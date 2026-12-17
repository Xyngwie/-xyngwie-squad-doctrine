'use strict';
// 1人のカバー間移動（C1）。2026-12-17 神宮さん了承
// 屋外の遮蔽物（壁や小屋を固い長方形として扱う）を伝って、出発点からゴールまで移る。
// 敵は候補地点のどこかで見張っていて、本人は位置を知らない。この段の敵は探しに来ない。
// 新しい数値は足さず、長尺シナリオ（field.js）の撃ち合い・視線・角・速さの条件をそのまま使う。
const F = require('./field');

const DT = 0.05;

function buildCovers(sc) {
  const huts = sc.covers.map(([x0, y0, x1, y1], i) => ({ id: i, x0, y0, x1, y1, walls: [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]] }));
  return { huts, walls: huts.flatMap((h) => h.walls), sc };
}

// 角の点（壁から g だけ外）を結ぶ最短の道。
// corner：区間の長さの2乗で比べ、短い区間をつなぐ（角から角へ）。straight：長さで比べ、角は少し大きく回る（field.js と同じ1.2m）。
// avoid：知っている敵の視線に入る区間を避ける（覗いて得た情報）。見える区間には長さの penalty 倍を足す
function plan(W, ax, ay, bx, by, mode, g, known, P) {
  const m = mode === 'corner' ? g : 1.2;
  const nodes = [[ax, ay]];
  for (const h of W.huts) nodes.push([h.x0 - m, h.y0 - m], [h.x1 + m, h.y0 - m], [h.x1 + m, h.y1 + m], [h.x0 - m, h.y1 + m]);
  nodes.push([bx, by]);
  const n = nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  dist[0] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity || u === n - 1) break;
    done[u] = 1;
    for (let v = 0; v < n; v++) {
      if (done[v]) continue;
      const [x0, y0] = nodes[u], [x1, y1] = nodes[v];
      if (outOfBounds(W, x1, y1) || F.blocked(W, x0, y0, x1, y1)) continue;
      const L = Math.hypot(x1 - x0, y1 - y0);
      let c = mode === 'corner' ? L * L : L;
      if (known && known.length) c += c * 20 * exposedFrac(W, x0, y0, x1, y1, known, P);
      if (dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prev[v] = u; }
    }
  }
  if (dist[n - 1] === Infinity) return null;
  const r = []; for (let v = n - 1; v > 0; v = prev[v]) r.unshift([nodes[v][0], nodes[v][1]]);
  return r;
}
function outOfBounds(W, x, y) { const b = W.sc.bounds; return x < b[0] || y < b[1] || x > b[2] || y > b[3]; }
function exposedFrac(W, x0, y0, x1, y1, known, P) {
  let k = 0; const N = 6;
  for (let i = 0; i <= N; i++) {
    const x = x0 + (x1 - x0) * i / N, y = y0 + (y1 - y0) * i / N;
    if (known.some((e) => e.alive && Math.hypot(x - e.x, y - e.y) <= P.range && F.los(W, e.x, e.y, x, y))) k++;
  }
  return k / (N + 1);
}

// 一度に走る距離：skip なら、1つおきの角を飛ばしてまっすぐ結ぶ（遮蔽物に当たらないときだけ）
function hopPath(W, pts, from, hop) {
  if (hop !== 'skip') return pts;
  const out = []; let px = from[0], py = from[1];
  for (let i = 0; i < pts.length; i++) {
    const nx = pts[i + 1];
    if (nx && i % 2 === 0 && !F.blocked(W, px, py, nx[0], nx[1])) continue; // この角は止まらず飛ばす
    out.push(pts[i]); px = pts[i][0]; py = pts[i][1];
  }
  return out;
}

// plan: { hop:'each'|'skip', pace:'run'|'walk', look:'none'|'peek', side:'same'|'other', route:'straight'|'corner' }
function runBound(sc, p, rnd, opt = {}) {
  const P = sc.params, W = opt.world || buildCovers(sc);
  const memReact = P.enemyMemReact; // 覚えた位置に出てきたときの初弾（敵の覚え）
  const knownR = P.knownRadius;
  const speed = p.pace === 'walk' ? P.allyQuietSpeed : P.allySpeed;
  const g = P.cornerGap;
  // 敵の数と位置
  const k = sc.enemiesMin + Math.floor(rnd() * (sc.enemiesMax - sc.enemiesMin + 1));
  const idx = sc.spots.map((_, i) => i); for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const enemies = idx.slice(0, k).map((i) => { const s = sc.spots[i]; return { x: s.at[0], y: s.at[1], face: s.face * Math.PI / 180, alive: true, tgt: false, acq: 0, shotT: 0, mem: null, saw: null }; });
  const a = { x: sc.start[0], y: sc.start[1], face: 0, alive: true, tgt: -1, acq: 0, movingAtAcq: false, observing: false };
  const known = []; // 覗いて見つけた敵
  const log = { c: 0, t: 0, kills: 0, shotAt: 0, peeks: 0, timeout: 0, sideSwitch: 0, replan: 0, seenLegs: 0 };
  let t = 0;
  let path = hopPath(W, plan(W, a.x, a.y, sc.goal[0], sc.goal[1], p.route, g, null, P) || [[sc.goal[0], sc.goal[1]]], [a.x, a.y], p.hop);
  // 移動の状態：'move'（次の点へ）、'peek'（覗いて戻る）、'rest'
  let mode = 'move', until = 0, peekFrom = null, firedOnLeg = false, peekStart = 0;
  const goalR = 0.3;

  const isStop = () => path.length > 1; // ゴール以外の点は止まる点（遮蔽物のそば）

  while (t < sc.timeLimit && a.alive) {
    t += DT;
    // --- 味方の動き ---
    const shooting = a.tgt >= 0; // 止まって撃つ（敵味方共通）
    if (!shooting) {
      if (mode === 'move') {
        const [tx, ty] = path[0];
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        if (d > 1e-6) a.face = Math.atan2(dy, dx);
        if (d <= speed * DT) {
          a.x = tx; a.y = ty; path.shift();
          if (!path.length) { log.c = 1; break; }
          // 止まる点に着いた
          if (p.side === 'other' && firedOnLeg) {
            // 撃たれた（敵が撃った）ら、同じ遮蔽物の隣の角へ回ってから出る
            const h = nearestCover(W, a.x, a.y);
            if (h) {
              const cs = [[h.x0 - g, h.y0 - g], [h.x1 + g, h.y0 - g], [h.x1 + g, h.y1 + g], [h.x0 - g, h.y1 + g]];
              let bi = 0, bd = 1e9; cs.forEach((c, i) => { const dd = Math.hypot(c[0] - a.x, c[1] - a.y); if (dd < bd) { bd = dd; bi = i; } });
              const nb = [cs[(bi + 1) % 4], cs[(bi + 3) % 4]].filter((c) => !outOfBounds(W, c[0], c[1]));
              // ゴールに近いほうの隣の角
              nb.sort((u, v) => Math.hypot(u[0] - sc.goal[0], u[1] - sc.goal[1]) - Math.hypot(v[0] - sc.goal[0], v[1] - sc.goal[1]));
              if (nb.length) {
                const rest = plan(W, nb[0][0], nb[0][1], sc.goal[0], sc.goal[1], p.route, g, known, P);
                if (rest) { path = [nb[0], ...hopPath(W, rest, nb[0], p.hop)]; log.sideSwitch++; }
              }
            }
          }
          firedOnLeg = false;
          if (p.look === 'peek' && path.length) {
            mode = 'peek'; peekFrom = [a.x, a.y];
            const [nx, ny] = path[0], L = Math.hypot(nx - a.x, ny - a.y) || 1;
            a.face = Math.atan2(ny - a.y, nx - a.x);
            a.x += (nx - a.x) / L * P.peekGap; a.y += (ny - a.y) / L * P.peekGap; // 先へ体を出す
            a.observing = true; until = t + P.peekExposure; peekStart = t; log.peeks++;
          }
        } else { a.x += dx / d * speed * DT; a.y += dy / d * speed * DT; }
      } else if (mode === 'rest' && t >= until) mode = 'move';
    }
    // 覗きは決めた時間で戻る（撃ち合いになっても出たままにはしない）
    if (mode === 'peek' && t >= until) {
      {
        a.observing = false; a.x = peekFrom[0]; a.y = peekFrom[1]; a.tgt = -1; a.acq = 0;
        mode = 'rest'; until = t + P.peekGap;
        // 見つけた敵がいれば、その視線に入らない道を選び直す
        if (known.some((e) => e.alive)) {
          const rest = plan(W, a.x, a.y, sc.goal[0], sc.goal[1], p.route, g, known, P);
          if (rest) { path = hopPath(W, rest, [a.x, a.y], p.hop); log.replan++; }
        }
      }
    }
    if (opt.trace) opt.trace(a, t);
    // 覗いて見えた敵を覚える
    if (a.observing) for (const e of enemies) if (e.alive && !known.includes(e) && F.inFov(a, e.x, e.y, P.allyFov, P.range) && F.los(W, a.x, a.y, e.x, e.y)) { known.push(e); e.knownAt = t; }

    // --- 味方が撃つ ---
    {
      let best = -1, bd = 1e9;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j]; if (!e.alive) continue;
        if (!F.inFov(a, e.x, e.y, P.allyFov, P.range) || !F.los(W, a.x, a.y, e.x, e.y)) continue;
        const d = Math.hypot(e.x - a.x, e.y - a.y); if (j === a.tgt) { best = j; break; } if (d < bd) { bd = d; best = j; }
      }
      if (best !== a.tgt) { a.tgt = best; a.acq = 0; a.movingAtAcq = mode === 'move'; }
      if (best >= 0) {
        a.acq += DT;
        const e = enemies[best];
        // 歩いているときは構えたままなので、動きながらでも止まったときと同じ時間で撃ち返せる（2026-12-17 神宮さん了承）
        let need = a.movingAtAcq && !(P.walkReady && p.pace === 'walk') ? P.allyKillTimeMoving : P.allyKillTime;
        if (known.includes(e)) need = P.allyKillTime; // 位置を知っている敵は、構えて待つのと同じ
        if (a.observing) need = known.includes(e) && e.knownAt < peekStart ? P.peekFirstShot : P.allyKillTime; // 覗きの初弾0秒は「居る前提」のとき（この覗きより前に見つけていた敵）だけ
        if (a.acq >= need) { e.alive = false; log.kills++; a.tgt = -1; a.acq = 0; }
      }
    }
    // --- 敵が撃つ ---
    for (const e of enemies) {
      if (!e.alive) continue;
      const sees = F.inFov(e, a.x, a.y, P.enemyFov, P.range) && F.los(W, e.x, e.y, a.x, a.y);
      if (!sees) {
        if (e.tgt) { e.mem = e.saw; e.tgt = false; e.acq = 0; } // 見失った場所を覚える
        continue;
      }
      if (!e.tgt) { e.tgt = true; e.acq = 0; e.shotT = 0; }
      e.saw = [a.x, a.y];
      e.face = Math.atan2(a.y - e.y, a.x - e.x);
      e.acq += DT;
      let react = P.enemyReactAmbush; // 構えて見張っている
      if (e.mem && Math.hypot(a.x - e.mem[0], a.y - e.mem[1]) <= knownR) react = Math.min(react, memReact);
      if (e.acq >= react) {
        e.shotT -= DT;
        if (e.shotT <= 0) {
          e.shotT = P.enemyShotInterval; log.shotAt++; firedOnLeg = true;
          // 距離と走りで当たりにくくなる（2026-12-17 神宮さん了承）：hitNearDist までは enemyHit のまま、hitFarDist で hitFar まで下がる。走っている相手には runHitMul 倍
          const dd = Math.hypot(a.x - e.x, a.y - e.y);
          let ph = P.enemyHit;
          if (P.hitFarDist) ph = dd <= P.hitNearDist ? P.enemyHit : Math.max(P.hitFar, P.enemyHit - (P.enemyHit - P.hitFar) * (dd - P.hitNearDist) / (P.hitFarDist - P.hitNearDist));
          if (P.runHitMul && mode === 'move' && a.tgt < 0 && p.pace === 'run') ph *= P.runHitMul;
          if (rnd() < ph) { a.alive = false; log.death = { dist: Math.hypot(a.x - e.x, a.y - e.y), allySees: F.inFov(a, e.x, e.y, P.allyFov, P.range), moving: mode === 'move' && a.tgt < 0, peeking: a.observing, exposed: e.acq }; break; }
        }
      }
    }
  }
  if (!log.c && a.alive && t >= sc.timeLimit) log.timeout = 1;
  log.t = t;
  return log;
}
function nearestCover(W, x, y) {
  let b = null, bd = 1e9;
  for (const h of W.huts) { const d = Math.hypot(Math.max(h.x0 - x, 0, x - h.x1), Math.max(h.y0 - y, 0, y - h.y1)); if (d < bd) { bd = d; b = h; } }
  return bd < 2 ? b : null;
}

module.exports = { buildCovers, runBound, plan };
