'use strict';
// 閉じたコースでの1人の基礎訓練（2026-12-17 神宮さん了承）。
// 通路は壁に囲まれ、道すじは決まっている（L字角→T字路→ト字路→ホール→ゴール）。
// 撃ち合い・視線・当たりやすさの決まりは C1（bound.js）と同じ。
const F = (typeof FIELD !== 'undefined') ? FIELD : require('../field.js');
const DT = 0.05, D2R = Math.PI / 180;

// 体の丸と銃口（2026-12-17 神宮さん了承）：P.body が真なら、体は半径 bodyR の丸、目は体の前の縁、銃口は向きへ muzzleLen 先。
// 見える幅は、視線に直角な体の横幅を bodyPts 点で測る。P.body が偽なら今まで通り中心1点。
function eyeOf(P, u) { if (!P.body) return { x: u.x, y: u.y, face: u.face }; return { x: u.x + Math.cos(u.face) * P.bodyR, y: u.y + Math.sin(u.face) * P.bodyR, face: u.face }; }
function muzzleOf(W, P, u) {
  // 銃口は壁を突き抜けない：壁に当たるところまで縮める
  let L = P.muzzleLen;
  while (L > P.bodyR && !F.los(W, u.x, u.y, u.x + Math.cos(u.face) * L, u.y + Math.sin(u.face) * L)) L -= 0.05;
  return [u.x + Math.cos(u.face) * L, u.y + Math.sin(u.face) * L];
}
// viewer から target がどれだけ見えるか：{ frac: 見えている体の幅の割合(0..1), muzzle: 銃口だけでも見えるか }
function seeOf(W, P, viewer, target, fov, range) {
  const ey = eyeOf(P, viewer);
  if (!P.body) { const ok = F.inFov(ey, target.x, target.y, fov, range) && F.los(W, ey.x, ey.y, target.x, target.y); return { frac: ok ? 1 : 0, muzzle: false }; }
  const dx = target.x - ey.x, dy = target.y - ey.y, d = Math.hypot(dx, dy) || 1, px = -dy / d, py = dx / d, n = P.bodyPts;
  let vis = 0;
  for (let i = 0; i < n; i++) {
    const o = -P.bodyR + 2 * P.bodyR * i / (n - 1), x = target.x + px * o, y = target.y + py * o;
    if (F.inFov(ey, x, y, fov, range) && F.los(W, ey.x, ey.y, x, y)) vis++;
  }
  let muzzle = false;
  if (target.armed) { const [mx, my] = muzzleOf(W, P, target); muzzle = F.inFov(ey, mx, my, fov, range) && F.los(W, ey.x, ey.y, mx, my); }
  return { frac: vis / n, muzzle };
}

function buildCourse(sc) {
  const [bx0, by0, bx1, by1] = sc.bounds;
  const W = bx1 - bx0, H = by1 - by0, free = new Uint8Array(W * H);
  for (const [x0, y0, x1, y1] of sc.free) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) free[(y - by0) * W + (x - bx0)] = 1;
  // 通路でないところを固い長方形にまとめる（横に伸ばしてから縦に伸ばす）
  const used = new Uint8Array(W * H), huts = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (free[y * W + x] || used[y * W + x]) continue;
    let x1 = x; while (x1 + 1 < W && !free[y * W + x1 + 1] && !used[y * W + x1 + 1]) x1++;
    let y1 = y; outer: while (y1 + 1 < H) { for (let k = x; k <= x1; k++) if (free[(y1 + 1) * W + k] || used[(y1 + 1) * W + k]) break outer; y1++; }
    for (let yy = y; yy <= y1; yy++) for (let k = x; k <= x1; k++) used[yy * W + k] = 1;
    const r = [x + bx0, y + by0, x1 + 1 + bx0, y1 + 1 + by0];
    huts.push({ id: huts.length, x0: r[0], y0: r[1], x1: r[2], y1: r[3] });
  }
  for (const h of huts) h.walls = [[h.x0, h.y0, h.x1, h.y0], [h.x1, h.y0, h.x1, h.y1], [h.x1, h.y1, h.x0, h.y1], [h.x0, h.y1, h.x0, h.y0]];
  // 場の外周
  const edge = [[bx0, by0, bx1, by0], [bx1, by0, bx1, by1], [bx1, by1, bx0, by1], [bx0, by1, bx0, by0]];
  return { huts, walls: [...huts.flatMap((h) => h.walls), ...edge], sc };
}

// plan: { pace:'run'|'walk', look:'none'|'peek', turn:'hug'|'pie', react:'none'|'engage' }
function runCourse(sc, p, rnd, opt = {}) {
  const P = sc.params, W = opt.world || buildCourse(sc), EV = opt.onEvent || (() => {});
  const speed = p.pace === 'walk' ? P.allyQuietSpeed : P.allySpeed;
  // 敵：角ごとの死角に deadP の確率、ホールに hallMin〜hallMax 人
  const ens = [];
  if (sc.deadOne) ens.push({ ...sc.deadSpots[Math.floor(rnd() * sc.deadSpots.length)], dead: true }); else for (const s of sc.deadSpots) if (rnd() < P.deadP) ens.push({ ...s, dead: true });
  const hk = sc.hallMin + Math.floor(rnd() * (sc.hallMax - sc.hallMin + 1));
  const hi = sc.hallSpots.map((_, i) => i); for (let i = hi.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [hi[i], hi[j]] = [hi[j], hi[i]]; }
  for (let i = 0; i < hk; i++) { const s = sc.hallSpots[hi[i]]; ens.push({ ...s, face: P.hallFaceRandom ? rnd() * 360 - 180 : s.face, dead: false }); } // hallFaceRandom：ホールの見張りの向きはばらばら
  const enemies = ens.map((s) => ({ x: s.at[0], y: s.at[1], face: s.face * D2R, dead: s.dead, node: s.node, alive: true, tgt: false, acq: 0, shotT: 0, mem: null, saw: null, armed: true }));
  const a = { x: sc.start[0], y: sc.start[1], face: Math.PI / 2, alive: true, tgt: -1, acq: 0, movingAtAcq: false, observing: false, pie: false, deadPeek: false, armed: true };
  const known = [];
  const log = { c: 0, frac: [], efrac: [], t: 0, kills: 0, deadKills: 0, shotAt: 0, peeks: 0, timeout: 0, dist: 0, deadSeen: 0, hallSeen: 0, death: null, engage: 0 };
  // 道すじ：各点（turn に応じた位置）を順に、最後にゴール
  const pts = sc.nodes.map((n, i) => ({ at: n[p.turn] || n.hug, dirs: n.dirs.map((d) => d * D2R), turn: n.turn, i }));
  pts.push({ at: sc.goal, dirs: [], goal: true });
  let k = 0, t = 0, mode = 'move', until = 0, peekFrom = null, peekStart = 0, peekQ = [], preDone = -1, engageTries = 0;
  const startPeek = (dir, at) => {
    mode = 'peek'; peekFrom = [a.x, a.y]; a.x = at[0]; a.y = at[1]; a.face = dir;
    a.observing = true; a.deadPeek = true; until = t + P.peekExposure; peekStart = t; log.peeks++;
  };
  while (t < sc.timeLimit && a.alive) {
    t += DT;
    const shooting = a.tgt >= 0; // 止まって撃つ（敵味方共通）
    if (shooting || mode !== 'move') a.pie = false;
    if (!shooting) {
      if (mode === 'move') {
        const q = pts[k], [tx, ty] = q.at, dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        // 覗く作戦：点の手前 preStop で止まり、点まで体を出して隠れた側を0.2秒ずつ見て戻る
        if (p.look === 'peek' && !q.goal && preDone !== k && d <= P.preStop && d > 0.05) {
          preDone = k; peekQ = q.dirs.slice(); engageTries = 0; startPeek(peekQ.shift(), q.at); EV(t, 'dpeek', -1, null, q.i);
        } else {
          a.pie = p.turn === 'pie' && q.turn && d <= P.pieDist;
          const spd = a.pie ? Math.min(speed, P.allyQuietSpeed) : speed;
          if (a.pie) a.face = q.dirs[0]; else if (d > 1e-6) a.face = Math.atan2(dy, dx);
          if (d <= spd * DT) { log.dist += d; a.x = tx; a.y = ty; if (q.goal) { log.c = 1; break; } k++; }
          else { a.x += dx / d * spd * DT; a.y += dy / d * spd * DT; log.dist += spd * DT; }
        }
      } else if (mode === 'rest' && t >= until - 1e-9) {
        // 覗きの続き：まだ見ていない向き、または見つけた敵へもう一度覗いて「居る前提」で撃つ
        const q = pts[k];
        const tgt = p.react === 'engage' && engageTries < 3 ? known.filter((e) => e.alive && F.los(W, q.at[0], q.at[1], e.x, e.y)).sort((u, v) => Math.hypot(u.x - q.at[0], u.y - q.at[1]) - Math.hypot(v.x - q.at[0], v.y - q.at[1]))[0] : null;
        if (tgt) { engageTries++; log.engage++; startPeek(Math.atan2(tgt.y - q.at[1], tgt.x - q.at[0]), q.at); EV(t, 'engage', enemies.indexOf(tgt)); }
        else if (peekQ.length) { startPeek(peekQ.shift(), q.at); EV(t, 'dpeek', -1, null, q.i); }
        else mode = 'move';
      }
    }
    if (mode === 'peek' && t >= until - 1e-9) {
      a.observing = false; a.deadPeek = false; a.x = peekFrom[0]; a.y = peekFrom[1]; a.tgt = -1; a.acq = 0;
      mode = 'rest'; until = t + P.peekGap;
    }
    if (opt.trace) opt.trace(a, t, enemies, known, pts.slice(k).map((q) => q.at), mode);
    if (a.observing) for (const e of enemies) if (e.alive && !known.includes(e) && seeOf(W, P, a, e, P.allyFov, P.range).frac > 0) { known.push(e); e.knownAt = t; EV(t, 'seen', enemies.indexOf(e)); }
    // --- 味方が撃つ ---
    {
      let best = -1, bd = 1e9;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j]; if (!e.alive) continue;
        const sv = seeOf(W, P, a, e, P.allyFov, P.range); e.vis = sv.frac; if (sv.frac <= 0) continue;
        const dd = Math.hypot(e.x - a.x, e.y - a.y); if (j === a.tgt) { best = j; break; } if (dd < bd) { bd = dd; best = j; }
      }
      if (best !== a.tgt) { a.tgt = best; a.acq = 0; a.movingAtAcq = mode === 'move'; a.pieAtAcq = !!a.pie && best >= 0 && Math.hypot(enemies[best].x - a.x, enemies[best].y - a.y) <= P.pieRange; }
      if (best >= 0) {
        a.acq += DT;
        const e = enemies[best];
        let need = a.movingAtAcq && !(P.walkReady && p.pace === 'walk') ? P.allyKillTimeMoving : P.allyKillTime;
        if (known.includes(e)) need = P.allyKillTime;
        if (a.pieAtAcq) need = P.peekFirstShot; // パイで向けている先の敵は「居る前提」で撃つ
        if (a.observing) need = (known.includes(e) && e.knownAt < peekStart) || (a.deadPeek && e.dead && Math.hypot(e.x - a.x, e.y - a.y) <= P.pieRange && Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - a.y, e.x - a.x) - a.face), Math.cos(Math.atan2(e.y - a.y, e.x - a.x) - a.face))) < 0.6) ? P.peekFirstShot : P.allyKillTime;
        if (a.acq >= need && P.body && rnd() >= e.vis) { a.acq = need - P.enemyShotInterval; log.frac.push(e.vis); EV(t, 'amiss', best, [a.x, a.y, e.x, e.y], e.vis); } // 見えている幅が細いと外れる。次の弾は敵と同じ間隔
        else if (a.acq >= need) { if (P.body) log.frac.push(e.vis); e.alive = false; log.kills++; if (e.dead) log.deadKills++; a.tgt = -1; a.acq = 0; EV(t, 'kill', best, [a.x, a.y, e.x, e.y], need); }
      }
    }
    // --- 敵が撃つ ---
    for (const e of enemies) {
      if (!e.alive) continue;
      const sv = seeOf(W, P, e, a, e.dead ? P.deadFov : P.enemyFov, e.dead ? P.deadRange : P.range), sees = sv.frac > 0 || sv.muzzle;
      if (!sees) { if (e.tgt) { e.mem = e.saw; e.tgt = false; e.acq = 0; } continue; }
      if (!e.tgt) { e.tgt = true; e.acq = 0; e.shotT = 0; if (e.dead) log.deadSeen = 1; else log.hallSeen = 1; }
      e.saw = [a.x, a.y]; e.face = Math.atan2(a.y - e.y, a.x - e.x); e.acq += DT;
      let react = P.enemyReactAmbush;
      if (e.mem && Math.hypot(a.x - e.mem[0], a.y - e.mem[1]) <= P.knownRadius) react = Math.min(react, P.enemyMemReact);
      if (e.acq >= react && sv.frac > 0) { // 銃口だけ見えている間は反応を進めるが、撃てるのは体が見えてから
        e.shotT -= DT;
        if (e.shotT <= 0) {
          e.shotT = P.enemyShotInterval; log.shotAt++;
          const dd = Math.hypot(a.x - e.x, a.y - e.y);
          let ph = dd <= P.hitNearDist ? P.enemyHit : Math.max(P.hitFar, P.enemyHit - (P.enemyHit - P.hitFar) * (dd - P.hitNearDist) / (P.hitFarDist - P.hitNearDist));
          if (P.runHitMul && mode === 'move' && a.tgt < 0 && p.pace === 'run' && !a.pie) ph *= P.runHitMul;
          ph *= sv.frac; log.efrac.push(sv.frac);
          const hit = rnd() < ph; EV(t, hit ? 'hit' : 'miss', enemies.indexOf(e), [e.x, e.y, a.x, a.y], ph);
          if (hit) { a.alive = false; log.death = { dead: e.dead, node: e.node, dist: dd, mode, peeking: a.observing, ax: +a.x.toFixed(2), ay: +a.y.toFixed(2), ex: e.x, ey: e.y, k, tgt: a.tgt, acq: +a.acq.toFixed(2), eacq: +e.acq.toFixed(2) }; break; }
        }
      }
    }
  }
  if (!log.c && a.alive) log.timeout = 1;
  log.t = t;
  return log;
}
if (typeof module !== 'undefined') module.exports = { buildCourse, runCourse, seeOf, eyeOf, muzzleOf };
