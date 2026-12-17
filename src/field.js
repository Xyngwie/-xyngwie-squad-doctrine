'use strict';
// 屋外と複数の小屋を扱う長尺シナリオ用のシミュレーター（S1〜）。
// 個々の行動を書き込まず、次の抽象化した条件の組み合わせで表す（CONTRIBUTING.md の決まり）。
//   - 区画: 小屋＝壁と戸口を持つ長方形。屋外は開けた平面。
//   - 視線: 壁でさえぎられる。隊員は向いている方向の視野角と射程の中だけ見える。
//   - ダメージレース: 見つけてから倒すまでの時間（味方は確定、敵は反応時間のあと一定間隔で命中判定）。
//   - 効果範囲: 閃光は範囲内で視線が通る敵を一定秒数撃てなくする。
//   - 音と起床: 大きな音（発砲・閃光）で眠っている敵に起床タイマーが付く。音の出た小屋の敵はすぐ起きるが撃ち返すまで遅れる。
//   - 区画の危険タイマー: ある区画に味方が連続でいる時間を区画ごとに数え、予兆の後に区画ごと全滅させる。
//   - 作戦時計: 最初の大きな音から一定秒数で全体の負け。
//   - 止まって撃つ有利: 撃つ側が動いている間は、見つけてから最初の一発までが長い（敵・味方とも同じ条件）。
//   - 覗き（観測）: 撃ち合わずに一定秒数だけ身をさらして見る。その間に互いに見えた相手の位置を、見た側が覚える。
//     覚えた位置の近くに相手が現れたときは、動いていても止まって構えているときと同じ速さで撃てる（照準が先に済んでいる）。
//     味方の覚えた位置は分隊で共有する。敵も覗いた味方の位置を覚える（存在の露見）。
// 味方の作戦（どの順で、何人で、どれだけ待つか）は plan で与え、学習器が選ぶ。

const DEG = Math.PI / 180;

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 幾何 ----------
function segX(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-12) return false;
  const ux = cx - ax, uy = cy - ay;
  const t = (ux * d2y - uy * d2x) / den, u = (ux * d1y - uy * d1x) / den;
  return t > 1e-9 && t < 1 - 1e-9 && u >= 0 && u <= 1;
}

function buildWorld(sc) {
  const huts = sc.huts.map((h, i) => {
    const [x0, y0, x1, y1] = h.rect, dw = sc.doorWidth / 2, dx = h.doorX;
    // 戸口は南の壁（y0）にある。北向きに入る。
    const walls = [
      [x0, y0, dx - dw, y0], [dx + dw, y0, x1, y0],
      [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0],
    ];
    return { id: i, x0, y0, x1, y1, doorX: dx, doorY: y0, walls, door: [dx - dw, y0, dx + dw, y0] };
  });
  const walls = huts.flatMap((h) => h.walls);
  return { huts, walls, sc };
}

function los(W, ax, ay, bx, by) {
  const ws = W.walls;
  for (let i = 0; i < ws.length; i++) { const w = ws[i]; if (segX(ax, ay, bx, by, w[0], w[1], w[2], w[3])) return false; }
  // 閉じた扉は視線をさえぎる
  if (W.closed) for (const h of W.huts) if (W.closed[h.id]) { const d = h.door; if (segX(ax, ay, bx, by, d[0], d[1], d[2], d[3])) return false; }
  return true;
}

// どの小屋の区画（室内＋戸口のすぐ外）にいるか。いなければ -1
function zoneOf(W, x, y) {
  for (const h of W.huts) {
    if (x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1) return h.id;
    if (Math.abs(x - h.doorX) <= W.sc.doorZone.halfWidth && y <= h.y0 && y >= h.y0 - W.sc.doorZone.depth) return h.id;
  }
  return -1;
}

// (ax,ay) にいる味方の区画に (ex,ey) が入っているか。後方確保の計算と同じ定義：
// 小屋の区画（室内＋戸口のすぐ外）にいるならその区画、屋外なら compartmentRadius 以内の屋外
function sameCompartment(W, P, ax, ay, ex, ey) {
  const z = zoneOf(W, ax, ay);
  return z >= 0 ? zoneOf(W, ex, ey) === z : (insideHut(W, ex, ey) < 0 && Math.hypot(ex - ax, ey - ay) <= P.compartmentRadius);
}

function inFov(u, x, y, fovDeg, range) {
  const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
  if (d > range) return false;
  if (d < 1e-6) return true;
  let a = Math.atan2(dy, dx) - u.face;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) <= (fovDeg * DEG) / 2;
}

// 壁を回り込む経路（戸口を通る）。小屋の中と外を行き来するときは戸口の内外の点を経由する
function route(W, u, tx, ty) {
  const zf = insideHut(W, u.x, u.y), zt = insideHut(W, tx, ty);
  const pts = [];
  if (zf >= 0 && zf !== zt) { const h = W.huts[zf]; pts.push([h.doorX, h.y0 + 0.4], [h.doorX, h.y0 - 0.6]); }
  if (zt >= 0 && zt !== zf) { const h = W.huts[zt]; pts.push([h.doorX, h.y0 - 0.6], [h.doorX, h.y0 + 0.4]); }
  pts.push([tx, ty]);
  return pts;
}
function insideHut(W, x, y) {
  for (const h of W.huts) if (x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1) return h.id;
  return -1;
}
// 屋外で小屋に当たる直線は、小屋の南側を回る
function outdoorDetour(W, path, fx, fy) {
  const out = []; let px = fx, py = fy;
  for (const [x, y] of path) {
    if (!los(W, px, py, x, y) && insideHut(W, px, py) < 0 && insideHut(W, x, y) < 0) {
      for (const h of W.huts) {
        if (segX(px, py, x, y, h.x0, h.y0, h.x1, h.y0) || segX(px, py, x, y, h.x0, h.y1, h.x0, h.y0) || segX(px, py, x, y, h.x1, h.y0, h.x1, h.y1) || segX(px, py, x, y, h.x1, h.y1, h.x0, h.y1)) {
          const m = 1.2; const left = px < h.x0 || x < h.x0;
          out.push([px <= x ? h.x0 - m : h.x1 + m, h.y0 - m], [px <= x ? h.x1 + m : h.x0 - m, h.y0 - m]);
          if (!left) {}
          break;
        }
      }
    }
    out.push([x, y]); px = x; py = y;
  }
  return fixOutdoor(W, out, fx, fy);
}
// 小屋を固い長方形として扱い、屋外の区間がどれかの小屋を横切るなら、小屋の角（少し外側）を結ぶ最短の道に置き換える。
// 小屋が一列なら上の回り方で足り、ここは何もしない（S1・S2の結果は変わらない）。小屋3つ以上の配置のため。
function rectHit(h, ax, ay, bx, by) {
  return segX(ax, ay, bx, by, h.x0, h.y0, h.x1, h.y0) || segX(ax, ay, bx, by, h.x1, h.y0, h.x1, h.y1) || segX(ax, ay, bx, by, h.x1, h.y1, h.x0, h.y1) || segX(ax, ay, bx, by, h.x0, h.y1, h.x0, h.y0);
}
function blocked(W, ax, ay, bx, by) { for (const h of W.huts) if (rectHit(h, ax, ay, bx, by)) return true; return false; }
function fixOutdoor(W, path, fx, fy) {
  const out = []; let px = fx, py = fy;
  for (const [x, y] of path) {
    if (insideHut(W, px, py) < 0 && insideHut(W, x, y) < 0 && blocked(W, px, py, x, y)) for (const q of cornerRoute(W, px, py, x, y)) out.push(q);
    out.push([x, y]); px = x; py = y;
  }
  return out;
}
function cornerRoute(W, ax, ay, bx, by) {
  const m = 1.2, nodes = [[ax, ay]];
  for (const h of W.huts) nodes.push([h.x0 - m, h.y0 - m], [h.x1 + m, h.y0 - m], [h.x1 + m, h.y1 + m], [h.x0 - m, h.y1 + m]);
  nodes.push([bx, by]);
  const n = nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  dist[0] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity || u === n - 1) break;
    done[u] = 1;
    for (let v = 0; v < n; v++) {
      if (done[v] || blocked(W, nodes[u][0], nodes[u][1], nodes[v][0], nodes[v][1])) continue;
      const d = dist[u] + Math.hypot(nodes[v][0] - nodes[u][0], nodes[v][1] - nodes[u][1]);
      if (d < dist[v]) { dist[v] = d; prev[v] = u; }
    }
  }
  const r = []; for (let v = prev[n - 1]; v > 0; v = prev[v]) r.unshift(nodes[v]);
  return r;
}

// 角から角へ（2026-12-17 神宮さん了承）：屋外の区間を、小屋の角（壁から体の幅 g だけ外）を伝う道に置き換える。
// 一本の長い区間より短い区間をつなぐほうを選ぶよう、区間の長さの2乗で道を比べる。角ごとに止まって見る（pause 秒）
function boundRoute(W, ax, ay, bx, by, g, pause) {
  const nodes = [[ax, ay]];
  for (const h of W.huts) nodes.push([h.x0 - g, h.y0 - g], [h.x1 + g, h.y0 - g], [h.x1 + g, h.y1 + g], [h.x0 - g, h.y1 + g]);
  nodes.push([bx, by]);
  const n = nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  dist[0] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity || u === n - 1) break;
    done[u] = 1;
    for (let v = 0; v < n; v++) {
      if (done[v] || blocked(W, nodes[u][0], nodes[u][1], nodes[v][0], nodes[v][1])) continue;
      const d = dist[u] + (nodes[v][0] - nodes[u][0]) ** 2 + (nodes[v][1] - nodes[u][1]) ** 2;
      if (d < dist[v]) { dist[v] = d; prev[v] = u; }
    }
  }
  if (dist[n - 1] === Infinity) return null;
  const r = []; for (let v = prev[n - 1]; v > 0; v = prev[v]) r.unshift([nodes[v][0], nodes[v][1], pause]);
  return r;
}

// ---------- 1エピソード ----------
// plan: { entry1:'quiet'|'flash', split:4|3|2, hold:秒|'W'|'inf', watch:'door'|'mid'|'corner', entry2:'quiet'|'flash', peek?:回数, move?:'straight'|'corner' }
function runEpisode(sc, plan, rnd, opt = {}) {
  const W = opt.world || buildWorld(sc);
  const P = sc.params, DT = sc.dt;
  const hz = opt.hazard !== false; // 籠城・時間超過ペナルティの有無
  const U = (a, b) => a + (b - a) * rnd();
  const allies = [], enemies = [];
  const nIn = plan.split, nOut = 4 - nIn;
  const [sx, sy] = sc.allyStart;
  for (let i = 0; i < 4; i++) allies.push({ side: 'A', i, x: sx + i * 0.6, y: sy, face: Math.PI / 2, alive: true, role: i < nIn ? 'entry' : 'watch', path: null, tgt: -1, acq: 0, slot: i });
  for (const h of W.huts) {
    for (let k = 0; k < sc.enemiesPerHut; k++) {
      let x, y, ok;
      do { x = U(h.x0 + 0.6, h.x1 - 0.6); y = U(h.y0 + 1.2, h.y1 - 0.6); ok = enemies.every((e) => Math.hypot(e.x - x, e.y - y) > 1.2); } while (!ok);
      enemies.push({ side: 'E', hut: h.id, x, y, face: U(-Math.PI, Math.PI), alive: true, state: 'sleep', wakeAt: Infinity, canShootAt: Infinity, role: null, tgt: -1, acq: 0, shotT: 0, blindUntil: -1, path: null });
    }
  }
  W.closed = W.huts.map(() => true);
  let t = 0, t0 = null; // t0 = 最初の大きな音
  const dwell = W.huts.map(() => ({ run: 0, away: 0, warned: false }));
  const ev = opt.events ? [] : null; const E = (m) => { if (ev) ev.push(t.toFixed(1) + ' ' + m); if (opt.onEvent) opt.onEvent(t, m); };
  const log = { kills: 0, losses: 0, back: 0, backOther: 0, backOtherSeen: 0, front: 0, bomb: 0, timeout: false, warn: 0, rsNum: 0, rsDen: 0, holdUsed: 0, outsideKills: 0, peeks: 0, repeekNoInfo: 0, peekLoss: 0, decide: 0, decideN: 0, rejoin: 0 };
  const nH = W.huts.length;
  // 覗きで覚えた位置。味方は分隊で共有（敵の番号→位置）、敵は1人ずつ（覗いた味方のいた位置）
  const allyMem = new Map();
  const knownR = P.knownRadius || 0;
  // 撃ち合いで足を止める（敵味方共通）と、ばらばらに探しに来る敵の探す範囲。どちらも値がなければ今までどおり
  const minEntry = P.minEntry === undefined ? 2 : P.minEntry;
  const stopToShoot = !!P.stopToShoot, searchR = P.searchRadius || 0;

  function loud(hutId) {
    if (t0 === null) {
      t0 = t;
      for (const e of enemies) if (e.alive && e.state === 'sleep' && e.hut !== hutId) {
        // カンの良い敵（割合 sharpRate）は早く起きる。sharpRate が 0 なら乱数を引かない（S1の結果を変えない）
        e.sharp = P.sharpRate > 0 && rnd() < P.sharpRate;
        e.wakeAt = t + (e.sharp ? U(P.sharpWakeMin, P.sharpWakeMax) : U(P.wakeMin, P.wakeMax));
      }
    }
    for (const e of enemies) if (e.alive && e.hut === hutId && e.state === 'sleep') wakeNow(e, true);
  }
  function wakeNow(e, assaulted) {
    e.state = 'awake'; e.wakeT = t;
    if (assaulted) { e.role = 'react'; e.canShootAt = t + P.assaultReturnFire; e.face = Math.atan2(W.huts[e.hut].doorY - e.y, W.huts[e.hut].doorX - e.x); return; }
    e.canShootAt = t + P.grabWeapon;
    const r = rnd();
    const h = W.huts[e.hut];
    if (r < P.flank) e.role = 'flank';
    else if (r < P.flank + P.doorWait) { e.role = 'doorWait'; const p = [U(h.doorX - 1.5, h.doorX + 1.5), U(h.y0 + 2.2, h.y0 + 3.2)]; e.path = [p]; }
    else { e.role = 'hide'; const p = [rnd() < 0.5 ? h.x0 + 0.6 : h.x1 - 0.6, h.y1 - 0.6]; e.path = [p]; }
  }
  // 敵が狙う先: 最後に大きな音がした小屋の戸口付近
  let noiseHut = 0;
  // 音のした場所（ばらばらに探す敵が知っているのはこれだけ）。noiseVer は新しい音のたびに増える
  let noisePt = null, noiseVer = 0;
  const heard = (x, y) => { noisePt = [x, y]; noiseVer++; };

  // 味方の段取り
  const S = { phase: 'approach', hut: 0, doorOpenAt: null, flashAt: null, entered: 0, holdStart: null, hutCleared: W.huts.map(() => false) };
  const stackPts = (h) => [[h.doorX - 1.0, h.y0 - 0.5], [h.doorX - 1.6, h.y0 - 0.9], [h.doorX - 2.2, h.y0 - 1.3], [h.doorX - 2.8, h.y0 - 1.7]];
  const domPts = (h) => [[h.x0 + 0.9, h.y0 + 0.9], [h.x1 - 0.9, h.y0 + 0.9], [h.x0 + 1.6, h.y0 + 2.6], [h.x1 - 1.6, h.y0 + 2.6]];
  const holdPts = (h) => [[h.doorX - 0.9, h.y0 + 1.6], [h.doorX + 0.9, h.y0 + 1.6], [h.doorX - 1.6, h.y0 + 3.0], [h.doorX + 1.6, h.y0 + 3.0]];
  // 外の見張りの位置: いま攻めている小屋（hk）と次の小屋（hn）の間。小屋2つなら最後まで動かない
  function watchPt(k, hi = 0) {
    const h0 = W.huts[hi], h1 = W.huts[Math.min(hi + 1, nH - 1)];
    if (plan.watch === 'corner') {
      // 確保した小屋の、次の小屋の戸口にいちばん近い角。壁から体の幅ほど外に寄る。2人目はその角から壁ぞいに
      const cs = [[h0.x0, h0.y0, -1, -1], [h0.x1, h0.y0, 1, -1], [h0.x0, h0.y1, -1, 1], [h0.x1, h0.y1, 1, 1]];
      let b = cs[0], bd = Infinity; for (const c of cs) { const d = Math.hypot(c[0] - h1.doorX, c[1] - h1.doorY); if (d < bd) { bd = d; b = c; } }
      const g = P.cornerGap;
      return k === 0 ? [b[0] + b[2] * g, b[1] + b[3] * g] : [b[0] + b[2] * g, b[1] - b[3] * (0.6 + k)];
    }
    if (plan.watch === 'door') return [h0.doorX + 2.5 + k * 1.5, h0.y0 - 3.5 - k * 0.5];
    return [(h0.x1 + h1.x0) / 2 + k * 1.2, h0.y0 - 5 - k * 0.5];
  }
  function goTo(a, x, y) { a.path = outdoorDetour(W, route(W, a, x, y), a.x, a.y); }
  // 小屋から小屋への移りと見張りの移りは、作戦の動き方（まっすぐ／角から角へ）に従う
  function goToMove(a, x, y) {
    if (plan.move !== 'corner' || insideHut(W, x, y) >= 0) return goTo(a, x, y);
    const pre = route(W, a, x, y).slice(0, -1);
    const [fx, fy] = pre.length ? pre[pre.length - 1] : [a.x, a.y];
    const mid = boundRoute(W, fx, fy, x, y, P.cornerGap, P.peekExposure);
    if (!mid) return goTo(a, x, y);
    a.path = [...pre, ...mid, [x, y]];
  }
  const entryTeam = () => allies.filter((a) => a.alive && a.role === 'entry');
  // 1軒目へ寄る
  entryTeam().forEach((a, k) => { const p = stackPts(W.huts[0])[k]; goTo(a, p[0], p[1]); });
  allies.filter((a) => a.role === 'watch').forEach((a, k) => { const p = watchPt(k); goTo(a, p[0], p[1]); });

  function arrived(a) { return !a.path || a.path.length === 0; }
  function stepMove(u, spd) {
    if (!u.path || !u.path.length) return;
    const [tx, ty] = u.path[0]; const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy), s = spd * DT;
    if (u.side === 'A' && u.faceMove) u.face = Math.atan2(dy, dx);
    if (u.side === 'E' && u.role === 'flank') u.face = Math.atan2(dy, dx);
    if (u.side === 'E' && W.closed) { const zh = insideHut(W, u.x, u.y); if (zh >= 0 && Math.abs(u.x - W.huts[zh].doorX) < 0.6 && u.y - W.huts[zh].y0 < 0.6) W.closed[zh] = false; }
    if (d <= s) {
      const pz = u.path[0][2]; u.x = tx; u.y = ty; u.path.shift();
      // 角に着いたら止まって、次に進む向きを見る
      if (pz && u.path.length) { u.waitUntil = t + pz; u.face = Math.atan2(u.path[0][1] - u.y, u.path[0][0] - u.x); }
    } else { u.x += (dx / d) * s; u.y += (dy / d) * s; }
  }

  const enemyHutAlive = (h) => enemies.some((e) => e.alive && e.hut === h && insideHut(W, e.x, e.y) === h);
  const anyEnemy = () => enemies.some((e) => e.alive);
  const watchFace = () => { const h1 = W.huts[Math.min(S.hut + 1, nH - 1)]; return (a) => Math.atan2(h1.doorY - a.y, h1.doorX - a.x); };

  // 役割は人数で決まる（2026-12-17 神宮さん了承）：突入の最少単位はツーマンセルの2人。
  // 突入班が2人を割ったら、外の見張りが足りない分だけ突入班に加わる。見張りが減るのが代償
  function reinforce() {
    if (!minEntry || S.phase === 'sweep' || S.phase === 'peek') return;
    const team = entryTeam(); if (team.length >= minEntry) return;
    const ws = allies.filter((a) => a.alive && a.role === 'watch'); if (!ws.length) return;
    const join = ws.slice(0, minEntry - team.length); log.rejoin += join.length;
    join.forEach((a) => { a.role = 'entry'; a.path = null; a.moving = false; a.leaveAt = t; a.faceMove = true; a.entering = false; });
    const h = W.huts[S.hut];
    if (S.phase === 'approach' || S.phase === 'open') {
      S.phase = 'approach'; S.flashed = false;
      entryTeam().forEach((a, k) => { a.faceMove = true; const p = stackPts(h)[k]; goTo(a, p[0], p[1]); });
    } else if (S.phase === 'enter') {
      const dp = domPts(h);
      join.forEach((a) => { const k = Math.min(S.order.length, 3); S.order.push(a); goTo(a, h.doorX, h.y0 - 0.2); a.path.push([h.doorX, h.y0 + 0.5], dp[k]); a.entering = true; a.faceMove = false; S.entered = S.order.length; });
    }
    // hold と move では、次に動くときに突入班といっしょに動く
  }

  function planTick() {
    reinforce();
    const team = entryTeam();
    const h = W.huts[S.hut];
    if (S.phase === 'approach') {
      team.forEach((a) => { a.faceMove = true; });
      if (team.length && team.every(arrived) && allies.filter((a) => a.alive && a.role === 'watch').every(arrived)) {
        S.phase = 'open'; S.doorOpenAt = t; W.closed[S.hut] = false; S.method = S.hut === 0 ? plan.entry1 : plan.entry2; S.peeksLeft = plan.peek || 0; S.peeksHere = 0; S.fuseFrom = S.doorOpenAt + P.flashOpen; S.quietFrom = S.doorOpenAt + P.quietOpen;
        team.forEach((a) => { a.faceMove = false; a.face = Math.atan2(h.doorY - a.y, h.doorX - a.x); });
        if (S.method === 'quiet') {
          // 静かに開ける: 眠っている敵は一定の確率で気づく（大きな音は出ない）
          for (const e of enemies) if (e.alive && e.hut === S.hut && e.state === 'sleep' && rnd() < P.quietNotice) { wakeNow(e, true); e.canShootAt = t + P.quietOpen + P.assaultReturnFire; }
        } else { loud(S.hut); noiseHut = S.hut; heard(h.doorX, h.doorY); }
      }
    } else if (S.phase === 'open') {
      // 覗き: 扉が開いてから（フラッシュバンは投げる前に）、先頭の1人が一定秒数だけ戸口に身をさらして見る
      if (S.peeksLeft > 0 && t >= (S.method === 'quiet' ? S.quietFrom : S.fuseFrom) && t >= (S.peekRest || 0)) {
        const a = team[0];
        if (a) {
          S.phase = 'peek'; S.peeker = a; S.peekSeen = new Map(); S.peekEnd = t + P.peekExposure; S.peekNew = 0;
          a.home = [a.x, a.y]; a.path = null; a.observing = true;
          a.x = h.doorX + P.peekSide * 0.35; a.y = h.y0 - 0.15; a.face = Math.atan2(h.y0 + 2.5 - a.y, h.doorX - a.x);
          log.peeks++; S.peeksHere++;
          return;
        }
        S.peeksLeft = 0;
      }
      if (S.peeksLeft > 0) return; // 次の覗きを待つ間は突入しない
      const ready = S.method === 'quiet' ? S.quietFrom : S.fuseFrom + P.flashFuse;
      if (S.method === 'flash' && !S.flashed && t >= S.fuseFrom + P.flashFuse) {
        S.flashed = true; const fx = h.doorX, fy = h.y0 + P.flashDepth;
        for (const e of enemies) if (e.alive && Math.hypot(e.x - fx, e.y - fy) <= P.flashRadius && los(W, fx, fy, e.x, e.y)) e.blindUntil = t + P.flashBlind;
      }
      if (t >= ready) {
        S.phase = 'enter'; S.entered = 0; S.enterAt = t; S.order = team.slice();
        log.decide += t - S.doorOpenAt; log.decideN++;
      }
    } else if (S.phase === 'peek') {
      const a = S.peeker;
      if (!a.alive || t >= S.peekEnd - 1e-9) {
        a.observing = false;
        // 見たものは、身を隠した時点で覚えとして残る（さらしている最中の撃ち合いには使わない）
        for (const [j, q] of S.peekSeen || []) { const m = allyMem.get(j); if (!m || Math.hypot(q[0] - m[0], q[1] - m[1]) > knownR) S.peekNew++; allyMem.set(j, q); }
        for (const e of enemies) if (e.pend) { e.mem = e.pend; e.pend = null; }
        S.peekSeen = null;
        if (a.alive) { a.x = a.home[0]; a.y = a.home[1]; a.face = Math.atan2(h.doorY - a.y, h.doorX - a.x); }
        if (S.peeksHere > 1 && S.peekNew === 0) log.repeekNoInfo++;
        S.peeksLeft--; S.phase = 'open';
        // 身を隠し直す間をおいてから、次の覗きか突入の段取りに戻る
        S.peekRest = t + P.peekGap;
        if (S.peeksLeft <= 0) { S.fuseFrom = Math.max(S.fuseFrom, t + P.peekGap); S.quietFrom = Math.max(S.quietFrom, t + P.peekGap); }
      }
    } else if (S.phase === 'enter') {
      const dp = domPts(h);
      S.order.forEach((a, k) => {
        if (!a.alive) return;
        if (k >= S.entered && t >= S.enterAt + k * P.entryGap) {
          S.entered = k + 1; a.faceMove = false; a.entering = true; a.path = [[h.doorX, h.y0 - 0.2], [h.doorX, h.y0 + 0.5], dp[k]];
        }
        if (a.entering && !arrived(a)) a.face = Math.atan2(dp[k][1] - a.y, dp[k][0] - a.x);
        if (a.entering && arrived(a)) { a.entering = false; a.face = Math.atan2(h.y0 + 3 - a.y, (h.x0 + h.x1) / 2 - a.x); }
      });
      if (!enemyHutAlive(S.hut) && team.every((a) => arrived(a))) {
        S.hutCleared[S.hut] = true;
        if (S.hut < nH - 1) {
          S.phase = 'hold'; S.holdStart = t;
          team.forEach((a, k) => { const p = holdPts(h)[k]; goTo(a, p[0], p[1]); a.faceMove = false; a.face = -Math.PI / 2; });
        } else { S.phase = 'sweep'; }
      }
    } else if (S.phase === 'hold') {
      team.forEach((a) => { if (arrived(a)) a.face = Math.atan2(h.doorY - 1 - a.y, h.doorX - a.x); });
      let leave;
      if (plan.hold === 'W') leave = hz ? dwell[S.hut].warned : t - S.holdStart >= P.dwellLimit - P.dwellWarn;
      else if (plan.hold === 'inf') leave = !anyEnemy();
      else leave = t - S.holdStart >= plan.hold;
      if (!anyEnemy()) leave = true;
      if (leave) {
        log.holdUsed = t - S.holdStart;
        S.phase = 'move'; S.hut++; S.moveAt = t;
        team.forEach((a, k) => { a.faceMove = true; a.leaveAt = t + k * 0.5; a.path = null; a.moving = false; });
        // 小屋が3つ以上なら、外の見張りも次の小屋の間へ移る
        if (S.hut < nH - 1) allies.filter((a) => a.alive && a.role === 'watch').forEach((a, k) => { const p = watchPt(k, S.hut); goToMove(a, p[0], p[1]); });
      }
    } else if (S.phase === 'move') {
      const sp = stackPts(W.huts[S.hut]);
      team.forEach((a, k) => { if (!a.path && t >= a.leaveAt && !a.moving) { a.moving = true; goToMove(a, sp[k][0], sp[k][1]); } });
      if (team.every((a) => a.moving && arrived(a))) {
        if (enemyHutAlive(S.hut)) { S.phase = 'approach'; S.flashed = false; team.forEach((a) => { a.moving = false; }); }
        else if (S.hut < nH - 1 && anyEnemy()) { S.hutCleared[S.hut] = true; S.phase = 'hold'; S.holdStart = t - 1e9; }
        else { S.phase = 'sweep'; }
      }
    } else if (S.phase === 'sweep') {
      // 残りは外の敵。音のした方へ全員で探しに行く
      for (const a of allies) {
        if (!a.alive) continue;
        const live = enemies.filter((e) => e.alive);
        if (!live.length) break;
        let best = null, bd = 1e9; for (const e of live) { const d = Math.hypot(e.x - a.x, e.y - a.y); if (d < bd) { bd = d; best = e; } }
        if (!a.path || !a.path.length || (a.sweepRe || 0) <= t) { goTo(a, best.x, best.y); a.sweepRe = t + 1; }
        a.faceMove = true;
      }
    }
    // 外の見張り: 2軒目の戸口とその手前を向く
    for (const a of allies) if (a.alive && a.role === 'watch' && S.phase !== 'sweep') { a.faceMove = !arrived(a); if (arrived(a)) a.face = watchFace()(a); }
  }

  function enemyTick() {
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.state === 'sleep') { if (t >= e.wakeAt) wakeNow(e, false); else continue; }
      if (e.role === 'flank' && t >= e.canShootAt && searchR > 0) {
        // ばらばらに探しに来る敵（2026-12-16 神宮さん決定。S3の命題用）：連携しない。
        // 知っているのは音のした場所と、自分の目で最後に見た味方の位置だけ。そのまわり searchR の一点を探しに行き、
        // 着いて誰もいなければ次の一点へ。戸口での待ち伏せの位置取りや、そろっての押し入りはしない
        if (e.tgt >= 0) { const a = allies[e.tgt]; e.lastSeen = [a.x, a.y]; e.lostAt = null; }
        else if (e.lastSeen && e.lostAt === null) { e.lostAt = t; e.searchFrom = e.lastSeen; e.path = null; }
        const fresh = e.noiseSeen !== noiseVer && noisePt;
        if (fresh) { e.noiseSeen = noiseVer; e.searchFrom = noisePt; e.path = null; }
        if (!(stopToShoot && e.tgt >= 0) && (!e.path || !e.path.length) && e.searchFrom) {
          const r0 = searchR * Math.sqrt(rnd()), th = rnd() * 2 * Math.PI;
          const b = W.sc.bounds;
          const px = Math.min(b[2] - 0.5, Math.max(b[0] + 0.5, e.searchFrom[0] + r0 * Math.cos(th)));
          const py = Math.min(b[3] - 0.5, Math.max(b[1] + 0.5, e.searchFrom[1] + r0 * Math.sin(th)));
          goToE(e, px, py);
        }
        e.paused = stopToShoot && e.tgt >= 0;
        if (e.path && e.path.length && !e.paused) stepMove(e, P.enemySpeed);
      } else if (e.role === 'flank' && t >= e.canShootAt) {
        // 外に出て、音のした小屋の戸口の横へ回り込み、戸口を狙って待つ。味方が外にいればそちらへ向かう
        const h = W.huts[noiseHut];
        const outside = allies.filter((a) => a.alive && zoneOf(W, a.x, a.y) < 0);
        if (!e.path || !e.path.length) {
          if (!e.ambush) { e.ambushSide = rnd() < 0.5 ? -1 : 1; e.ambush = [h.doorX + e.ambushSide * U(3, 5), h.y0 - U(1, 2.2)]; goToE(e, e.ambush[0], e.ambush[1]); }
          else if (outside.length && (e.reT || 0) <= t) { let b = outside[0], bd = 1e9; for (const a of outside) { const d = Math.hypot(a.x - e.x, a.y - e.y); if (d < bd) { bd = d; b = a; } } if (bd > 3) goToE(e, b.x, b.y); e.reT = t + 1.5; }
          else if (!outside.length && !allies.some((a) => a.alive && zoneOf(W, a.x, a.y) === noiseHut)) {
            // 戸口の中に味方がいなければ、いる場所へ
            const in2 = allies.filter((a) => a.alive);
            if (in2.length && (e.reT || 0) <= t) { const a = in2[0]; const zh = zoneOf(W, a.x, a.y); if (zh >= 0) { const hh = W.huts[zh]; goToE(e, hh.doorX + e.ambushSide * U(3, 5), hh.y0 - U(1, 2.2)); } e.reT = t + 3; }
          } else {
            e.face = Math.atan2(h.doorY - e.y, h.doorX - e.x);
            // しばらく待っても出てこなければ、戸口から押し入る
            if (e.waitFrom === undefined) e.waitFrom = t;
            if (t - e.waitFrom >= P.flankPatience && allies.some((a) => a.alive && zoneOf(W, a.x, a.y) === noiseHut)) { e.assault = true; e.path = [[h.doorX, h.y0 - 0.6], [h.doorX, h.y0 + 1.0]]; }
          }
        }
        e.paused = stopToShoot && e.tgt >= 0;
        if (e.path && e.path.length && !e.paused) stepMove(e, P.enemySpeed);
      } else if ((e.role === 'doorWait' || e.role === 'hide') && t >= e.canShootAt) {
        e.paused = stopToShoot && e.tgt >= 0;
        if (e.path && e.path.length && !e.paused) stepMove(e, P.enemySpeed * 0.6);
        const h = W.huts[e.hut]; e.face = Math.atan2(h.doorY - e.y, h.doorX - e.x);
      }
    }
  }
  function goToE(e, x, y) { e.path = outdoorDetour(W, route(W, e, x, y), e.x, e.y); }

  function combat() {
    // 味方: 見つけてから killTime 秒で倒す
    for (const a of allies) {
      if (!a.alive) continue;
      // 覗いている人も撃てる（peekFirstShot があるシナリオだけ。2026-12-17 神宮さん）
      if (a.observing && P.peekFirstShot === undefined) { a.tgt = -1; a.acq = 0; continue; }
      let best = -1, bd = 1e9;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j]; if (!e.alive) continue;
        if (!inFov(a, e.x, e.y, P.allyFov, P.range) || !los(W, a.x, a.y, e.x, e.y)) continue;
        const d = Math.hypot(e.x - a.x, e.y - a.y); if (j === a.tgt) { best = j; break; } if (d < bd) { bd = d; best = j; }
      }
      if (best !== a.tgt) { a.tgt = best; a.acq = 0; }
      if (best >= 0) {
        a.acq += DT;
        // 止まって撃つ有利（ダメージレース）: 動いている間は、見つけてから倒すまでが長い。
        // 敵の enemyReactAimed / enemyReactMoving と同じ条件を味方にも当てる。値がなければ差なし（S1・S2のまま）
        const amoving = a.path && a.path.length && !a.paused && !(a.waitUntil > t);
        let need = amoving && P.allyKillTimeMoving !== undefined ? P.allyKillTimeMoving : P.allyKillTime;
        const m = allyMem.get(best);
        if (m && Math.hypot(enemies[best].x - m[0], enemies[best].y - m[1]) <= knownR) need = P.allyKillTime; // 覚えた位置なら、動いていても構えて待つのと同じ
        // 覗きの初弾0秒は「そこに居る前提で撃つ」から。待ち伏せの定位置（戸口わき・物陰）か覚えた位置にいる敵だけ。それ以外は構えて撃つのと同じ
        if (a.observing) need = (enemies[best].role === 'doorWait' || enemies[best].role === 'hide' || (m && Math.hypot(enemies[best].x - m[0], enemies[best].y - m[1]) <= knownR)) ? P.peekFirstShot : P.allyKillTime;
        if (a.acq >= need) {
          const e = enemies[best]; e.alive = false; log.kills++; E(`A${a.i}(${a.x.toFixed(1)},${a.y.toFixed(1)}) kills E${enemies.indexOf(e)}[${e.role}] at (${e.x.toFixed(1)},${e.y.toFixed(1)}) phase=${S.phase}`); if (zoneOf(W, e.x, e.y) < 0) log.outsideKills++; a.tgt = -1; a.acq = 0;
          if (t0 === null) { loud(insideHut(W, a.x, a.y) >= 0 ? insideHut(W, a.x, a.y) : S.hut); noiseHut = S.hut; } else noiseHut = Math.max(0, zoneOf(W, a.x, a.y));
          heard(a.x, a.y);
        }
      }
    }
    // 敵: 反応時間のあと一定間隔で命中判定
    for (const e of enemies) {
      if (!e.alive || e.state === 'sleep' || t < e.canShootAt || t < e.blindUntil) { e.tgt = -1; e.acq = 0; continue; }
      let best = -1, bd = 1e9;
      for (let j = 0; j < allies.length; j++) {
        const a = allies[j]; if (!a.alive) continue;
        if (!inFov(e, a.x, a.y, P.enemyFov, P.range) || !los(W, e.x, e.y, a.x, a.y)) continue;
        const d = Math.hypot(a.x - e.x, a.y - e.y); if (j === e.tgt) { best = j; break; } if (d < bd) { bd = d; best = j; }
      }
      if (best !== e.tgt) { e.tgt = best; e.acq = 0; e.shotT = 0; }
      if (best < 0) continue;
      const a = allies[best];
      e.face = Math.atan2(a.y - e.y, a.x - e.x);
      e.acq += DT;
      const moving = e.path && e.path.length && !e.paused;
      let react = moving ? P.enemyReactMoving : P.enemyReactAimed;
      if (e.mem && Math.hypot(a.x - e.mem[0], a.y - e.mem[1]) <= knownR) react = P.enemyReactAimed; // 同じ条件を敵にも
      // 探しに来た敵が止まって撃つときの初弾（searchReact があるシナリオだけ）。構えて待っていた敵の有利（enemyReactAimed）は、位置を知らない探し手にはない
      // 待ち伏せ（戸口や物陰で構えて待つ敵）の初弾（enemyReactAmbush があるシナリオだけ。2026-12-17 神宮さん）
      if (P.enemyReactAmbush !== undefined && (e.role === 'doorWait' || e.role === 'hide') && !moving) react = P.enemyReactAmbush;
      if (P.searchReact !== undefined && searchR > 0 && e.role === 'flank' && !moving && !(e.mem && Math.hypot(a.x - e.mem[0], a.y - e.mem[1]) <= knownR)) react = P.searchReact;
      if (e.acq >= react) {
        e.shotT -= DT;
        if (e.shotT <= 0) {
          e.shotT = P.enemyShotInterval;
          if (t0 === null) loud(e.hut);
          if (rnd() < P.enemyHit) {
            a.alive = false; log.losses++; E(`E${enemies.indexOf(e)}[${e.role}](${e.x.toFixed(1)},${e.y.toFixed(1)}) kills A${a.i}(${a.x.toFixed(1)},${a.y.toFixed(1)}) phase=${S.phase}`);
            const seen = inFov(a, e.x, e.y, P.allyFov, P.range);
            if (seen) log.front++; else log.back++;
            // 昇格判定の「背中被弾」（2026-12-16 神宮さん決定）：いま取り組んでいる小屋とは別の小屋から起きてきた敵に撃たれたもの。
            // 向き（視界の内外）は問わない。取り組んでいる小屋＝味方がいる小屋の区画、屋外なら今の目標の小屋
            const za = zoneOf(W, a.x, a.y), workHut = za >= 0 ? za : S.hut;
            const otherHut = e.hut !== workHut;
            if (otherHut) { log.backOther++; if (seen) log.backOtherSeen++; }
            if (a.observing) log.peekLoss++;
            if (opt.onLoss) opt.onLoss({ back: !seen, backOther: otherHut, workHut, t, t0, phase: S.phase, hut: S.hut, allyRole: a.role, allyZone: zoneOf(W, a.x, a.y), allyInside: insideHut(W, a.x, a.y), allyMoving: !!(a.path && a.path.length && !a.paused && !(a.waitUntil > t)), enemyRole: e.role, enemyHut: e.hut, enemyZone: zoneOf(W, e.x, e.y), enemyInside: insideHut(W, e.x, e.y), enemyMoving: !!moving, sharp: !!e.sharp,
              // 撃ち合いの中身（記録だけ。動きは変えない）
              allyTgtShooter: a.tgt === enemies.indexOf(e), allyTgtOther: a.tgt >= 0 && a.tgt !== enemies.indexOf(e), allyAcq: a.acq, enemyAcq: e.acq, dist: Math.hypot(a.x - e.x, a.y - e.y),
              aimers: enemies.filter((o) => o.alive && o.tgt === best && o.acq > 0).length, sinceWake: t - e.wakeT });
            e.tgt = -1; e.acq = 0;
          }
        }
      }
    }
  }

  // 覗いている味方と、それが見える敵は、互いの位置を覚える
  function observeTick() {
    for (const a of allies) {
      if (!a.alive || !a.observing) continue;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j]; if (!e.alive) continue;
        if (!los(W, a.x, a.y, e.x, e.y)) continue;
        if (P.peekInfo !== false && inFov(a, e.x, e.y, P.allyFov, P.range)) S.peekSeen.set(j, [e.x, e.y]);
        if (e.state !== 'sleep' && t >= e.blindUntil && inFov(e, a.x, a.y, P.enemyFov, P.range)) e.pend = [a.x, a.y];
      }
    }
  }

  function hazardTick() {
    if (t0 === null || !hz) return;
    for (const h of W.huts) {
      const d = dwell[h.id];
      const inside = allies.some((a) => a.alive && zoneOf(W, a.x, a.y) === h.id);
      if (inside) { d.away = 0; d.run += DT; } else { d.away += DT; if (d.away >= P.dwellResetOutside) { d.run = 0; d.warned = false; } }
      if (inside && !d.warned && d.run >= P.dwellLimit - P.dwellWarn) { d.warned = true; log.warn++; }
      if (inside && d.run >= P.dwellLimit) {
        for (const a of allies) if (a.alive && zoneOf(W, a.x, a.y) === h.id) { a.alive = false; log.losses++; log.bomb++; }
      }
    }
  }

  // 後方の守り（リアセキュリティ）の維持率。起きている敵がいる時間だけを分母にする
  const G = opt.measure ? (W.grid || (W.grid = grid(W))) : null;
  function measure() {
    const awake = enemies.filter((e) => e.alive && e.state !== 'sleep');
    if (!awake.length) return;
    log.rsDen++;
    const live = allies.filter((a) => a.alive);
    const covered = new Uint8Array(G.n);
    for (let c = 0; c < G.n; c++) for (const a of live) if (inFov(a, G.cx[c], G.cy[c], P.allyFov, P.range) && los(W, a.x, a.y, G.cx[c], G.cy[c])) { covered[c] = 1; break; }
    const comp = new Uint8Array(G.n);
    for (const a of live) {
      const z = zoneOf(W, a.x, a.y);
      for (let c = 0; c < G.n; c++) {
        if (sameCompartment(W, P, a.x, a.y, G.cx[c], G.cy[c])) comp[c] = 1;
      }
    }
    let ok = true;
    for (const e of awake) {
      const s = G.cell(e.x, e.y);
      if (s < 0 || covered[s] || inViewOfAny(e)) continue;
      const seen = new Uint8Array(G.n); const q = [s]; seen[s] = 1; let breach = comp[s] === 1;
      while (q.length && !breach) {
        const c = q.pop();
        for (const nb of G.adj[c]) {
          if (seen[nb]) continue; seen[nb] = 1;
          if (comp[nb]) { breach = true; break; }
          if (!covered[nb]) q.push(nb);
        }
      }
      if (breach) { ok = false; break; }
    }
    if (ok) log.rsNum++;
    function inViewOfAny(e) { return live.some((a) => inFov(a, e.x, e.y, P.allyFov, P.range) && los(W, a.x, a.y, e.x, e.y)); }
  }

  const sampleEvery = Math.round(0.5 / DT);
  let tick = 0;
  while (true) {
    planTick(); enemyTick();
    for (const a of allies) {
      if (!a.alive) continue;
      // 撃ち合いで足を止める（敵味方共通の決まり。stopToShoot があるシナリオだけ）：見えている敵を狙う間は動かない
      a.paused = stopToShoot && a.tgt >= 0;
      if (!a.paused && !(a.waitUntil > t)) stepMove(a, S.phase === 'enter' ? P.allyEnterSpeed : (S.phase === 'approach' && t0 === null ? P.allyQuietSpeed : P.allySpeed));
    }
    if (log.peeks) observeTick();
    combat(); hazardTick();
    if (opt.trace) opt.trace(allies, enemies, t);
    if (G && t0 !== null && tick % sampleEvery === 0) measure();
    t += DT; tick++;
    const alive = allies.filter((a) => a.alive).length;
    if (!anyEnemy() || alive === 0) break;
    if (t0 !== null && t - t0 >= P.missionPerHut * W.huts.length) { if (hz) { log.timeout = true; log.losses += alive; for (const a of allies) a.alive = false; } break; }
    if (t > sc.tmax) { log.timeout = true; log.losses += alive; break; }
  }
  const time = t0 === null ? t : t - t0;
  const clear = log.kills === enemies.length && log.losses <= P.clearMaxLosses;
  if (ev) console.log(ev.join('\n'), '\nend', t.toFixed(1), S.phase, 't0', t0);
  return { k: log.kills, l: log.losses, t: time, c: clear ? 1 : 0, flawless: log.kills === enemies.length && log.losses === 0 ? 1 : 0, back: log.back, backOther: log.backOther, backOtherSeen: log.backOtherSeen, front: log.front, bomb: log.bomb, timeout: log.timeout ? 1 : 0, warn: log.warn, rsNum: log.rsNum, rsDen: log.rsDen, hold: log.holdUsed, outsideKills: log.outsideKills, peeks: log.peeks, repeekNoInfo: log.repeekNoInfo, peekLoss: log.peekLoss, decide: log.decideN ? log.decide / log.decideN : 0, rejoin: log.rejoin, done: log.timeout ? 0 : 1 };
}

function grid(W) {
  const saved = W.closed; W.closed = null;
  const s = W.sc.metricCell, [x0, y0, x1, y1] = W.sc.bounds;
  const nx = Math.ceil((x1 - x0) / s), ny = Math.ceil((y1 - y0) / s), n = nx * ny;
  const cx = new Float64Array(n), cy = new Float64Array(n);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { cx[j * nx + i] = x0 + (i + 0.5) * s; cy[j * nx + i] = y0 + (j + 0.5) * s; }
  const adj = [];
  for (let c = 0; c < n; c++) {
    const i = c % nx, j = (c / nx) | 0, l = [];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
      const nb = jj * nx + ii; if (los(W, cx[c], cy[c], cx[nb], cy[nb])) l.push(nb);
    }
    adj.push(l);
  }
  W.closed = saved;
  const cell = (x, y) => { const i = Math.floor((x - x0) / s), j = Math.floor((y - y0) / s); return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i; };
  return { n, cx, cy, adj, cell };
}

module.exports = { makeRng, buildWorld, runEpisode, segX, los, inFov, blocked };
