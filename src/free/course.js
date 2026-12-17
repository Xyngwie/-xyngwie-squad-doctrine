'use strict';
// 練習コース（L字角→T字路→ト字路→ホール）を、作戦を渡さず自由に動いて学ぶ場面（2026-12-17 神宮さん了承）。
// 0.1秒ごとに 移動9×速さ2×向き4×左右20cmのずれ3 を学習が選ぶ。体の丸と銃口の判定（body.js）、
// 止まって構えた向き20°以内なら初弾0秒、待ち伏せの敵は0.25秒。敵の置き方：角ごと30%、ホールに1〜2人、
// そのうち半分は通路とホールを巡回する（歩く速さ1.2、反応0.4、出発点から8m以上離して置く）。
const F = (typeof FIELD !== 'undefined') ? FIELD : require('../field.js');
const C = (typeof CB !== 'undefined') ? CB : require('./body.js');
const SC = (typeof COURSE_SC !== 'undefined') ? COURSE_SC : require('../../scenarios/c1-course.json');
const DT = 0.02, SUB = 5, D2R = Math.PI / 180;
const P = Object.assign({}, SC.params, {
  bodyR: 0.25, muzzleLen: 0.6, bodyPts: 5, body: true,
  aimTol: 20, enemyReact: SC.params.enemyReactAmbush,
  shape: 0.03, walk: 1.2, run: 2.5, turnStep: 30, lean: 0.2, timeLimit: 90, timeCost: 0.01, timeoutPen: 1, // 時間切れも失敗として数える
  // 2026-12-17 神宮さん「この形で入れて」：敵の半分は通路を巡回する（危険がどの区間からも、どの向きからも来うる）
  patrolP: 0.5, patrolSpeed: 1.2, patrolReact: 0.4, patrolMinStart: 8,
 
});
const W = C.buildCourse(SC);
const [BX0, BY0, BX1, BY1] = SC.bounds;
function clear(x, y, r) {
  if (x < BX0 + r || y < BY0 + r || x > BX1 - r || y > BY1 - r) return false;
  for (const h of W.huts) { const qx = Math.max(h.x0, Math.min(x, h.x1)), qy = Math.max(h.y0, Math.min(y, h.y1)); if ((qx - x) ** 2 + (qy - y) ** 2 < r * r) return false; }
  return true;
}
const DIRS = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].map(([x, y]) => { const n = Math.hypot(x, y); return [x / n, y / n]; });
// 道すじ（人は道を知っている）：L字角→T字路→ホールの入口→ゴール
const WP = [[1, 9], [11, 9], [11, 24.5], SC.goal];
const SEG = WP.map((p, i) => i ? Math.hypot(p[0] - WP[i - 1][0], p[1] - WP[i - 1][1]) : 0);
const REST = WP.map((_, i) => SEG.slice(i + 1).reduce((s, v) => s + v, 0));
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// 巡回の道：通路と小部屋の中心線をつないだ網。巡回する敵は分かれ道で行き先をでたらめに選び、行き止まりで折り返す
const PN = [[1, 1.5], [1, 9], [11, 9], [11, 1.5], [11, 17], [3, 17], [11, 24.5], [7, 29], [15, 29], [11, 32.5]];
const PE = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [4, 6], [6, 7], [6, 8], [7, 9], [8, 9], [7, 8]];
const PADJ = PN.map((_, i) => PE.filter((e) => e.includes(i)).map((e) => e[0] === i ? e[1] : e[0]));
const PLEN = PE.map(([u, v]) => Math.hypot(PN[u][0] - PN[v][0], PN[u][1] - PN[v][1]));
function patrolStart(rnd) {
  for (let k = 0; k < 200; k++) {
    let r = rnd() * PLEN.reduce((a, b) => a + b, 0), i = 0; while (r > PLEN[i]) { r -= PLEN[i]; i++; }
    const [u, v] = rnd() < 0.5 ? PE[i] : [PE[i][1], PE[i][0]], f = r / PLEN[i], x = PN[u][0] + (PN[v][0] - PN[u][0]) * f, y = PN[u][1] + (PN[v][1] - PN[u][1]) * f;
    if (Math.hypot(x - SC.start[0], y - SC.start[1]) >= P.patrolMinStart) return { x, y, from: u, to: v };
  }
  return { x: PN[9][0], y: PN[9][1], from: 9, to: 7 };
}
const RAY = 6, NE = 2, NOBS = 2 + 2 + 3 + 8 + 3 + 4 + 4 * NE, HEADS = [9, 2, 4, 3];
function ray(x, y, d) { for (let s = 0.1; s <= RAY; s += 0.1) if (!clear(x + d[0] * s, y + d[1] * s, 0.01)) return s; return RAY; }

class Env {
  constructor(rnd) { this.rnd = rnd; }
  reset(fixed) {
    const rnd = this.rnd, ens = [];
    if (fixed) { for (const s of fixed) ens.push(s); }
    else {
      for (const s of SC.deadSpots) if (rnd() < P.deadP) ens.push({ at: s.at, face: s.face, dead: true, node: s.node });
      const hk = SC.hallMin + Math.floor(rnd() * (SC.hallMax - SC.hallMin + 1)), hi = SC.hallSpots.map((_, i) => i);
      for (let i = hi.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [hi[i], hi[j]] = [hi[j], hi[i]]; }
      for (let i = 0; i < hk; i++) { const s = SC.hallSpots[hi[i]]; ens.push({ at: s.at, face: s.face, dead: false, node: 4 }); }
    }
    if (!fixed && P.patrolP > 0) for (let i = 0; i < ens.length; i++) if (rnd() < P.patrolP) { const q = patrolStart(rnd); ens[i] = { at: [q.x, q.y], face: Math.atan2(PN[q.to][1] - q.y, PN[q.to][0] - q.x) / D2R, dead: false, node: 5, patrol: { from: q.from, to: q.to } }; }
    this.spec = ens;
    this.es = ens.map((s) => ({ x: s.at[0], y: s.at[1], face: s.face * D2R, dead: s.dead, node: s.node, pat: s.patrol ? { from: s.patrol.from, to: s.patrol.to } : null, alive: true, acq: 0, shotT: 0, mem: null, saw: null, known: null, seenT: -1, vis: false }));
    this.a = { x: SC.start[0], y: SC.start[1], face: Math.PI / 2, lean: 0, tgt: -1, acq: 0, need: 0, moving: 0, runFlag: 0 };
    this.t = 0; this.k = 0; this.done = false; this.shotRecent = 0;
    this.info = { c: 0, died: 0, kills: 0, deadKills: 0, n: ens.length, nDead: ens.filter((e) => e.dead).length, death: null, firstSee: [] };
    return this.obs();
  }
  body() { const a = this.a; const nx = -Math.sin(a.face), ny = Math.cos(a.face); return { x: a.x + nx * a.lean * P.lean, y: a.y + ny * a.lean * P.lean, face: a.face }; }
  togo() { const a = this.a, w = WP[this.k]; return Math.hypot(w[0] - a.x, w[1] - a.y) + REST[this.k]; }
  obs() {
    const a = this.a, o = new Float64Array(NOBS); let i = 0;
    o[i++] = (a.x - 9) / 9; o[i++] = (a.y - 17) / 17; o[i++] = Math.cos(a.face); o[i++] = Math.sin(a.face); o[i++] = a.lean; o[i++] = a.moving; o[i++] = a.runFlag;
    for (const d of DIRS) o[i++] = ray(a.x, a.y, d) / RAY;
    const w = WP[this.k], dw = Math.hypot(w[0] - a.x, w[1] - a.y) || 1; o[i++] = (w[0] - a.x) / dw; o[i++] = (w[1] - a.y) / dw; o[i++] = Math.min(1, dw / 10);
    o[i++] = this.shotRecent > 0 ? 1 : 0; o[i++] = this.t / P.timeLimit; o[i++] = a.tgt >= 0 ? 1 : 0; o[i++] = this.togo() / 60;
    const kn = this.es.filter((e) => e.alive && e.known).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
    for (let j = 0; j < NE; j++) { const e = kn[j]; if (e) { o[i++] = e.vis ? 1 : 0.5; o[i++] = (e.known[0] - a.x) / 6; o[i++] = (e.known[1] - a.y) / 6; o[i++] = Math.min(1, (this.t - e.seenT) / 5); } else i += 4; }
    return o;
  }
  step(act, trace) {
    const [mv, sp, tn, ln] = act, a = this.a, es = this.es;
    if (tn === 0) a.face += P.turnStep * D2R; else if (tn === 1) a.face -= P.turnStep * D2R;
    else if (tn === 3) { const kn = es.filter((e) => e.alive && e.known).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0]; if (kn) a.face = Math.atan2(kn.known[1] - a.y, kn.known[0] - a.x); }
    a.face = ang(a.face);
    const want = ln === 0 ? 1 : ln === 1 ? -1 : 0;
    { const old = a.lean; a.lean = want; const b = this.body(); if (!clear(b.x, b.y, P.bodyR)) a.lean = old; const b2 = this.body(); if (!clear(b2.x, b2.y, P.bodyR)) a.lean = 0; }
    const spd = sp === 1 ? P.run : P.walk;
    a.moving = mv < 8 ? 1 : 0; a.runFlag = a.moving && sp === 1 ? 1 : 0;
    const phi0 = -P.shape * this.togo();
    let r = -P.timeCost * DT * SUB;
    for (let s = 0; s < SUB && !this.done; s++) {
      this.t += DT;
      if (mv < 8) {
        const [dx, dy] = DIRS[mv], nx = a.x + dx * spd * DT, ny = a.y + dy * spd * DT;
        const lb = (x, y) => { const nxl = -Math.sin(a.face), nyl = Math.cos(a.face); return clear(x, y, P.bodyR) && clear(x + nxl * a.lean * P.lean, y + nyl * a.lean * P.lean, P.bodyR); };
        if (lb(nx, ny)) { a.x = nx; a.y = ny; } else if (lb(nx, a.y)) a.x = nx; else if (lb(a.x, ny)) a.y = ny;
      }
      while (this.k < WP.length - 1 && Math.hypot(WP[this.k][0] - a.x, WP[this.k][1] - a.y) < 0.9) this.k++;
      const B = this.body();
      if (this.shotRecent > 0) this.shotRecent -= DT;
      // 味方：見えた敵を覚え、1人ずつ撃つ
      let best = -1, bd = 1e9, bf = 0;
      for (let j = 0; j < es.length; j++) {
        const e = es[j]; e.vis = false; if (!e.alive) continue;
        const sv = C.seeOf(W, P, B, e, P.allyFov, P.range); if (sv.frac <= 0) continue;
        e.vis = true; if (!e.known) this.info.firstSee.push({ j, by: 'ally', t: this.t }); e.known = [e.x, e.y]; e.seenT = this.t;
        const dd = Math.hypot(e.x - B.x, e.y - B.y); if (j === a.tgt) { best = j; bf = sv.frac; bd = -1; } else if (bd >= 0 && dd < bd) { bd = dd; best = j; bf = sv.frac; }
      }
      if (best !== a.tgt) {
        a.tgt = best; a.acq = 0;
        if (best >= 0) { const e = es[best], off = Math.abs(ang(Math.atan2(e.y - B.y, e.x - B.x) - a.face)) / D2R; a.need = off <= P.aimTol ? (a.runFlag ? P.allyKillTimeMoving : 0) : (a.moving ? P.allyKillTimeMoving : P.allyKillTime); }
      }
      if (best >= 0) {
        a.acq += DT;
        if (a.acq >= a.need - 1e-9) {
          const e = es[best];
          if (this.rnd() < bf) { e.alive = false; this.info.kills++; if (e.dead) this.info.deadKills++; a.tgt = -1; a.acq = 0; trace && trace.ev(this.t, 'kill', best); }
          else { a.acq = a.need - P.enemyShotInterval; trace && trace.ev(this.t, 'amiss', best); }
        }
      }
      // 巡回する敵：味方が見えていない間は道を歩き、見えたら止まって撃ち合う
      for (const e of es) {
        if (!e.alive || !e.pat || e.saw) continue;
        let left = P.patrolSpeed * DT;
        while (left > 0) {
          const g = PN[e.pat.to], d = Math.hypot(g[0] - e.x, g[1] - e.y);
          if (d > left) { e.x += (g[0] - e.x) / d * left; e.y += (g[1] - e.y) / d * left; left = 0; }
          else { e.x = g[0]; e.y = g[1]; left -= d; const nb = PADJ[e.pat.to].filter((n) => n !== e.pat.from), nx = nb.length ? nb[Math.floor(this.rnd() * nb.length)] : e.pat.from; e.pat.from = e.pat.to; e.pat.to = nx; }
        }
        e.face = Math.atan2(PN[e.pat.to][1] - e.y, PN[e.pat.to][0] - e.x);
      }
      // 敵
      for (let j = 0; j < es.length && !this.done; j++) {
        const e = es[j]; if (!e.alive) continue;
        const sv = C.seeOf(W, P, e, B, e.dead ? P.deadFov : P.enemyFov, e.dead ? P.deadRange : P.range);
        if (!(sv.frac > 0 || sv.muzzle)) { if (e.saw) { e.mem = e.saw; e.saw = null; } e.acq = 0; e.shotT = 0; continue; }
        if (!e.saw && !e.seenAlly) { e.seenAlly = true; if (!e.known) this.info.firstSee.push({ j, by: 'enemy', t: this.t }); }
        e.saw = [B.x, B.y]; e.face = Math.atan2(B.y - e.y, B.x - e.x); e.acq += DT;
        let react = e.pat ? P.patrolReact : P.enemyReact; if (e.mem && Math.hypot(B.x - e.mem[0], B.y - e.mem[1]) <= P.knownRadius) react = Math.min(react, P.enemyMemReact);
        if (e.acq >= react - 1e-9 && sv.frac > 0) {
          e.shotT -= DT;
          if (e.shotT <= 0) {
            e.shotT = P.enemyShotInterval; this.shotRecent = 1;
            const dd = Math.hypot(B.x - e.x, B.y - e.y);
            let ph = dd <= P.hitNearDist ? P.enemyHit : Math.max(P.hitFar, P.enemyHit - (P.enemyHit - P.hitFar) * (dd - P.hitNearDist) / (P.hitFarDist - P.hitNearDist));
            ph *= sv.frac; if (a.runFlag && a.tgt < 0) ph *= P.runHitMul;
            if (this.rnd() < ph) { this.done = true; this.info.died = 1; this.info.death = { j, dead: e.dead, node: e.node, dist: +dd.toFixed(1) }; r -= 1; trace && trace.ev(this.t, 'hit', j); }
            else trace && trace.ev(this.t, 'miss', j);
          }
        }
      }
      if (!this.done && Math.hypot(a.x - SC.goal[0], a.y - SC.goal[1]) < 1) { this.done = true; this.info.c = 1; r += 1; }
      if (trace) trace.fr(this);
    }
    if (!this.done && this.t >= P.timeLimit - 1e-9) { this.done = true; r -= P.timeoutPen; }
    r += -P.shape * this.togo() - phi0;
    return { obs: this.obs(), r, done: this.done };
  }
}
module.exports = { Env, P, W, SC, WP, NOBS, HEADS, clear, PN, PE };
