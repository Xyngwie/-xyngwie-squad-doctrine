'use strict';
// 3部屋のコースで部屋ごとに採点（2026-12-19 神宮さん「クリア宣言をしないと、次に進めないのはやりすぎなので、自由に進めるけど、減点はその度に採点します」）。envc5.js からの変更：
//  ・床の点（部屋1つの練習と同じ）：50cmのます、どちらかの目に初めて入ったますに2人とも点。ふつう0.003、死角（その部屋のドアの手前1mから見えない）0.01
//  ・5つ目の手を 撃つ／待つ／クリア に。宣言しなくても次の部屋へ進める
//  ・部屋の採点：宣言したとき、または宣言せずに次の部屋へ入ったときに、その部屋を1度だけ採点。正しい宣言+0.5、死角の見落とし−0.5、敵が残っている−1。宣言せずに進んで見落としも敵もなければ0
//  ・3部屋目で宣言するか45秒で終わり。成功は3部屋目の宣言で終わり、全員倒し、2人とも無事のとき
//  ・道すじはドアの外と内側1mだけ（部屋の中央へは引っぱらない）。観測に、今いる部屋の見た死角の割合と、いちばん近い見ていない死角の方向・距離を足す
// 以下は envc5.js の説明：
// 任意の射撃と旋回の遅さ（2026-12-19 神宮さん「自動射撃ではなく任意に。それから振り向き旋回にも時間がかかるように」「両方に入れる」）。envc4.js からの変更：
//  ・手に「撃つ／待つ」を足す（HEADS の5つ目）。狙いを合わせる時間は待つ間も進み、「撃つ」を選んだときだけ弾が出る
//  ・旋回は味方も敵も1秒に180度まで。「敵の方を向く」もその速さで回る。撃てるのは狙う相手が向きの20度以内のときだけ
// 以下は envc4.js の説明：
// 連続3部屋のコース、2人で協力する版（2026-12-19 神宮さん）。envc3.js からの変更：
//  ・部屋どうしのドアを真ん中寄りに（y=2.5 と 1.5、両側に1m以上の壁）
//  ・味方どうしも体がぶつかる（体の丸が重ならない）
//  ・相方の情報を観測に足す（相方の位置・向き・倒れたか・撃っているか）。相方が見た敵は自分の知っている敵に入る
//  ・報酬の共有：どちらがやられても2人とも減点
//  ・フレンドリーファイア（FF=1 のときだけ）：撃った弾は銃口から狙った敵へまっすぐ飛び、敵より手前に相方の体があれば相方に当たって倒れる。撃つのは自動のまま
// 元の説明：連続3部屋のコース（2026-12-19 神宮さん「この形で作って」）。
//  ・4m四方の部屋を横に3つ。壁20cm、ドア90cm。入口は1つ目の部屋の左の壁。部屋どうしのドアは上寄り・下寄りを交互に（奥まで見通せない）
//  ・敵は部屋ごとに0〜2人をでたらめ、全体で最低1人。銃声で家じゅうの敵が警戒する（今の決まりのまま）。詰める敵・隠れる敵は自分の部屋のドアに対して動く
//  ・家具は部屋ごとに1つ（棚0.4×1.6かタンス0.6×1.0、壁ぎわか隅、ドアの前1.2mはあける、視線も弾も通さない）
//  ・45秒以内に全員倒し2人とも無事なら成功。道すじ＝ドアの外→ドアの内側→部屋の中央→次のドアの手前…。部屋を1つ片づけるごとに点
// 体の丸・銃口・初弾・敵の反応・当たりやすさ・ドアの開き方は envr.js と同じ。観測の並びも同じ（頭をそのまま持ち込める）。
const F = require('../field.js');
const C = require('./body.js');
const SC = require('../../scenarios/c1-course.json');
const DT = 0.02, SUB = 5, D2R = Math.PI / 180;
const P = Object.assign({}, SC.params, {
  bodyR: 0.25, muzzleLen: 0.6, bodyPts: 5, body: true, aimTol: 20,
  shape: 0.03, walk: 1.2, run: 2.5, turnStep: 30, lean: 0.2, timeLimit: 45, timeCost: 0.01, timeoutPen: 1,
  reactUnaware: 0.4, reactAlert: 0.25, openTime: 1.2, openR: 1.0, hearP: 1, hearDelay: 0.5, // hearP: ドアを開けたとき、その部屋の敵が気づく割合（2026-12-20 神宮さんの案で 0.2 から 1 に）
  pushP: 0.4, pushDelay: [3, 7], pushSpeed: 1.1, coverP: +(process.env.COVER ?? 0.5), coverSpeed: 1.4, alertTurn: 2.6, clearReward: 1,
});
const add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const RS = 4, T = 0.2, HALF = 0.45, NR = 3;
const ROOMS = []; for (let k = 0; k < NR; k++) ROOMS.push([k * (RS + T), 0, k * (RS + T) + RS, RS]);
const RW = ROOMS[NR - 1][2], RH = RS;
// ドア k は部屋 k へ入るドア。c＝部屋 k 側の面の真ん中、n＝部屋の内向き、o＝手前側の面の真ん中
const DY = [2, 2.5, 1.5];
const DOORS = {}; for (let k = 0; k < NR; k++) { const x = ROOMS[k][0]; DOORS[k] = { k, c: [x, DY[k]], n: [1, 0], o: [x - T, DY[k]] }; DOORS[k].l = [DOORS[k].n[1], -DOORS[k].n[0]]; }
const DSEG = {}; for (const k in DOORS) { const d = DOORS[k]; DSEG[k] = [d.c[0], d.c[1] - HALF, d.c[0], d.c[1] + HALF]; }
// 壁：外の壁（内側の面と外側の面）と、部屋どうしの仕切り（両面）。ドアのところは開けて、枠でつなぐ
const BASE = [];
const vwall = (x, gapY) => { if (gapY == null) { BASE.push([x, -T, x, RH + T]); return; } BASE.push([x, -T, x, gapY - HALF], [x, gapY + HALF, x, RH + T]); };
BASE.push([-T, -T, RW + T, -T], [-T, RH + T, RW + T, RH + T], [0, 0, RW, 0], [0, RH, RW, RH]);
vwall(-T, DY[0]); vwall(0, DY[0]); BASE.push([-T, DY[0] - HALF, 0, DY[0] - HALF], [-T, DY[0] + HALF, 0, DY[0] + HALF]);
for (let k = 1; k < NR; k++) { const x = ROOMS[k][0]; vwall(x - T, DY[k]); vwall(x, DY[k]); BASE.push([x - T, DY[k] - HALF, x, DY[k] - HALF], [x - T, DY[k] + HALF, x, DY[k] + HALF]); }
vwall(RW, null); vwall(RW + T, null);
const BOUND = [-3, -3, RW + 3, RH + 3];
const roomOf = (x, y) => { for (let k = 0; k < NR; k++) { const r = ROOMS[k]; if (x > r[0] && x < r[2] && y > r[1] && y < r[3]) return k; } return -1; };
const inRoom = (x, y) => roomOf(x, y) >= 0;
const CI = 0.6;
const DIRS = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].map(([x, y]) => { const n = Math.hypot(x, y); return [x / n, y / n]; });
const RAY = 6, NE = 2, NOBS = 2 + 2 + 3 + 8 + 3 + 4 + 4 * NE + 6 + 4, HEADS = [9, 2, 4, 3, 3];
const CELL = 0.5, PT_N = 0.003, PT_B = 0.01, COVER_OK = 0.95, SC_OK = 0.5, SC_MISS = -0.5, SC_ENEMY = -1;
const TURN = Math.PI; // 1秒に180度
const FF = process.env.FF !== '0'; // フレンドリーファイアは入れたまま（FF=0 で外せる）
function dseg(x, y, s) { const [ax, ay, bx, by] = s, vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - ax - vx * t, y - ay - vy * t); }
function stackPos(side = 1) { const d = DOORS[0]; return add(d.o, add(mul(d.n, -0.35), mul(d.l, side * 0.9))); }
// 道すじの点：ドア0の外 → 内側1m → 部屋0の中央 → ドア1の手前0.5m → 内側1m → 部屋1の中央 → …
const ROUTE = []; for (let k = 0; k < NR; k++) { const d = DOORS[k], r = ROOMS[k]; ROUTE.push(add(d.o, mul(d.n, -0.5)), add(d.c, mul(d.n, 1.0))); }
const plen = (p, pts) => { let s = 0, x = p; for (const q of pts) { s += Math.hypot(q[0] - x[0], q[1] - x[1]); x = q; } return s; };

class Env {
  constructor(rnd, opt = {}) { this.rnd = rnd; this.opt = opt; this.W = { walls: [] }; }
  setWalls() { this.W.walls = BASE.concat(Object.keys(DOORS).filter((k) => !this.open[k]).map((k) => DSEG[k]), this.fseg); }
  clear(x, y, r) {
    if (x < BOUND[0] + r || y < BOUND[1] + r || x > BOUND[2] - r || y > BOUND[3] - r) return false;
    for (const s of this.W.walls) if (dseg(x, y, s) < r) return false;
    return true;
  }
  ray(x, y, d) { for (let s = 0.1; s <= RAY; s += 0.1) if (!this.clear(x + d[0] * s, y + d[1] * s, 0.01)) return s; return RAY; }
  placeFurn() {
    const rnd = this.rnd, out = [];
    for (let k = 0; k < NR; k++) {
      const R = ROOMS[k], ds = [DOORS[k].c, DOORS[k + 1] ? DOORS[k + 1].o : null].filter(Boolean);
      for (let g = 0; g < 300; g++) {
        const shelf = rnd() < 0.5, wall = Math.floor(rnd() * 4), along = shelf ? 0.4 : 1.0, deep = shelf ? 1.6 : 0.6;
        const len = wall % 2 === 0 ? R[2] - R[0] : R[3] - R[1];
        const u = rnd() < 0.4 ? (rnd() < 0.5 ? 0 : len - along) : rnd() * (len - along);
        let r;
        if (wall === 0) r = [R[0] + u, R[1], R[0] + u + along, R[1] + deep]; else if (wall === 2) r = [R[0] + u, R[3] - deep, R[0] + u + along, R[3]];
        else if (wall === 1) r = [R[2] - deep, R[1] + u, R[2], R[1] + u + along]; else r = [R[0], R[1] + u, R[0] + deep, R[1] + u + along];
        const near = (x, y, m) => x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m;
        if (ds.some((c) => near(c[0], c[1], 1.2))) continue;
        if (near((R[0] + R[2]) / 2, (R[1] + R[3]) / 2, 0.5)) continue;
        out.push(r); break;
      }
    }
    this.furn = out;
    this.fseg = []; for (const [x0, y0, x1, y1] of out) this.fseg.push([x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]);
  }
  inFurn(x, y, m) { return this.furn.some((r) => x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m); }
  freeSeg(p, q) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 0.1)); for (let i = 0; i <= n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, y = p[1] + (q[1] - p[1]) * i / n; if (this.inFurn(x, y, 0.24)) return false; } return true; }
  // 敵の道すじ：自分の部屋の中だけで、家具をよけて0.2mの格子で探す
  ePath(rm, p, q) {
    if (this.freeSeg(p, q)) return [q];
    const R = ROOMS[rm], S = 0.2, nx = Math.round((R[2] - R[0]) / S), ny = Math.round((R[3] - R[1]) / S), id = (i, j) => j * nx + i;
    const cx = (i) => R[0] + (i + 0.5) * S, cy = (j) => R[1] + (j + 0.5) * S;
    const ok = (i, j) => i >= 1 && j >= 1 && i < nx - 1 && j < ny - 1 && !this.inFurn(cx(i), cy(j), 0.26);
    const cell = (x, y) => [Math.min(nx - 2, Math.max(1, Math.floor((x - R[0]) / S))), Math.min(ny - 2, Math.max(1, Math.floor((y - R[1]) / S)))];
    const [si, sj] = cell(p[0], p[1]), [ti, tj] = cell(q[0], q[1]); const prev = new Int32Array(nx * ny).fill(-2); prev[id(si, sj)] = -1; const Q = [[si, sj]];
    for (let h = 0; h < Q.length; h++) { const [i, j] = Q[h]; if (i === ti && j === tj) break; for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) { const a = i + di, b = j + dj; if (ok(a, b) && prev[id(a, b)] === -2 && (di === 0 || dj === 0 || (ok(i + di, j) && ok(i, j + dj)))) { prev[id(a, b)] = id(i, j); Q.push([a, b]); } } }
    if (prev[id(ti, tj)] === -2) return null;
    const pts = []; for (let k = id(ti, tj); k >= 0; k = prev[k]) pts.push([cx(k % nx), cy(Math.floor(k / nx))]); pts.reverse(); pts[pts.length - 1] = q;
    const out = []; let cur = p, k = 0; while (k < pts.length) { let far = k; for (let m = pts.length - 1; m > k; m--) if (this.freeSeg(cur, pts[m])) { far = m; break; } out.push(pts[far]); cur = pts[far]; k = far + 1; }
    return out;
  }
  eMove(e, to, sp, turn) {
    const key = to[0].toFixed(2) + ',' + to[1].toFixed(2);
    if (e.pk !== key) { e.pk = key; e.wp = this.ePath(e.rm, [e.x, e.y], to) || [to]; }
    while (e.wp.length > 1 && Math.hypot(e.wp[0][0] - e.x, e.wp[0][1] - e.y) < 0.05) e.wp.shift();
    const w = e.wp[0], vx = w[0] - e.x, vy = w[1] - e.y, L = Math.hypot(vx, vy);
    if (L > 0.05) { const st = Math.min(L, sp * DT); e.x += vx / L * st; e.y += vy / L * st; e.face = turnTo(e.face, Math.atan2(vy, vx), turn * DT); }
    return e.wp.length === 1 && Math.hypot(to[0] - e.x, to[1] - e.y) < 0.05;
  }
  reset() {
    const rnd = this.rnd;
    this.open = {}; for (const k in DOORS) this.open[k] = false;
    this.placeFurn(); this.setWalls();
    { const Wd = { walls: BASE.concat(this.fseg) }; this.cells = []; this.nBlind = ROOMS.map(() => 0); this.seenBlind = ROOMS.map(() => 0); this.scored = ROOMS.map(() => null);
      ROOMS.forEach((R, k) => { const d = DOORS[k], from = add(d.c, mul(d.n, -1)); for (let x = R[0] + CELL / 2; x < R[2]; x += CELL) for (let y = R[1] + CELL / 2; y < R[3]; y += CELL) { if (this.inFurn(x, y, 0.05)) continue; const blind = !F.los(Wd, from[0], from[1], x, y); this.cells.push({ x, y, rm: k, blind, seen: false }); if (blind) this.nBlind[k]++; } }); }
    let cnt; do { cnt = ROOMS.map(() => Math.floor(rnd() * 3)); } while (cnt.every((c) => c === 0));
    if (this.opt.counts) cnt = this.opt.counts.slice();
    const es = [];
    for (let k = 0; k < NR; k++) {
      const R = ROOMS[k], ds = [DOORS[k].c, DOORS[k + 1] ? DOORS[k + 1].o : null].filter(Boolean); let g = 0, n = 0;
      while (n < cnt[k] && g++ < 999) {
        const p = [R[0] + 0.5 + rnd() * (RS - 1), R[1] + 0.5 + rnd() * (RS - 1)];
        if (ds.some((c) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 1.4) || this.inFurn(p[0], p[1], 0.35) || es.some((e) => Math.hypot(e.x - p[0], e.y - p[1]) < 0.9)) continue;
        const pusher = rnd() < P.pushP, pd = P.pushDelay[0] + rnd() * (P.pushDelay[1] - P.pushDelay[0]), cv = rnd();
        es.push({ x: p[0], y: p[1], rm: k, face: rnd() * 2 * Math.PI - Math.PI, pusher, pd, coverer: !pusher && cv < P.coverP }); n++;
      }
    }
    this.counts = ROOMS.map((_, k) => es.filter((e) => e.rm === k).length);
    this.es = es.map((s, j) => ({ ...s, j, alive: true, alert: false, alertAt: 1e9, apt: null, pushAt: 1e9, acq: 0, shotT: 0, react: 0, mem: null, saw: null, tgt: -1 }));
    this.as = [1, -1].map((side, i) => { const p = stackPos(side), d = DOORS[0]; return { i, side, x: p[0], y: p[1], face: Math.atan2(d.c[1] - p[1], d.c[0] - p[0]), lean: 0, tgt: -1, acq: 0, need: 0, moving: 0, runFlag: 0, alive: true, shotRecent: 0, cool: 0, known: new Map(), openT: 0, firedT: -9, ff: 0, flag: 0, room: -1, wp: 0, hist: [], ent: null, maxRoom: -1 }; });
    this.roomDone = ROOMS.map((_, k) => this.counts[k] === 0);
    this.t = 0; this.done = false;
    this.info = { rooms: [], decl: null, c: 0, cleared: 0, kills: 0, deaths: 0, death: [], opened: {}, entered: [0, 0], timeout: 0, t: 0, counts: this.counts.slice(), entries: [], reach: [-1, -1], roomsCleared: 0, ready: 0, held: 0, blk: 0, blkHeld: 0, ff: 0, ffKill: [], flagT: [0, 0], aliveT: [0, 0] };
    return this.as.map((a) => this.obs(a));
  }
  body(a) { const nx = -Math.sin(a.face), ny = Math.cos(a.face); return { x: a.x + nx * a.lean * P.lean, y: a.y + ny * a.lean * P.lean, face: a.face }; }
  // 道すじ：まだ着いていない点から先（点に0.9m以内まで来たら次へ）
  advance(a) { while (a.wp < ROUTE.length - 1 && Math.hypot(ROUTE[a.wp][0] - a.x, ROUTE[a.wp][1] - a.y) < 0.9) a.wp++; }
  path(a) { return ROUTE.slice(a.wp); }
  togo(a) { return plen([a.x, a.y], this.path(a)); }
  obs(a) {
    const o = new Float64Array(NOBS); let i = 0;
    o[i++] = (a.x - 4) / 9; o[i++] = (a.y - 3) / 17; o[i++] = Math.cos(a.face); o[i++] = Math.sin(a.face); o[i++] = a.lean; o[i++] = a.moving; o[i++] = a.runFlag;
    for (const d of DIRS) o[i++] = this.ray(a.x, a.y, d) / RAY;
    const w = this.path(a)[0], dw = Math.hypot(w[0] - a.x, w[1] - a.y) || 1; o[i++] = (w[0] - a.x) / dw; o[i++] = (w[1] - a.y) / dw; o[i++] = Math.min(1, dw / 10);
    o[i++] = a.shotRecent > 0 ? 1 : 0; o[i++] = this.t / P.timeLimit; o[i++] = a.tgt >= 0 ? 1 : 0; o[i++] = this.togo(a) / 60;
    const kn = this.es.filter((e) => e.alive && a.known.has(e.j)).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
    for (let j = 0; j < NE; j++) { const e = kn[j]; if (e) { const m = a.known.get(e.j); o[i++] = m.vis ? 1 : 0.5; o[i++] = (m.x - a.x) / 6; o[i++] = (m.y - a.y) / 6; o[i++] = Math.min(1, (this.t - m.t) / 5); } else i += 4; }
    const b = this.as[1 - a.i]; if (b) { o[i++] = b.alive ? 1 : 0; o[i++] = (b.x - a.x) / 6; o[i++] = (b.y - a.y) / 6; o[i++] = Math.cos(b.face); o[i++] = Math.sin(b.face); o[i++] = b.firedT > this.t - 0.3 ? 1 : 0; }
    const rk = Math.max(0, a.room); o[i++] = this.nBlind[rk] ? this.seenBlind[rk] / this.nBlind[rk] : 1;
    let nb = null, nd = 1e9; for (const c of this.cells) if (c.rm === rk && c.blind && !c.seen) { const L = Math.hypot(c.x - a.x, c.y - a.y); if (L < nd) { nd = L; nb = c; } }
    if (nb) { o[i++] = (nb.x - a.x) / (nd || 1); o[i++] = (nb.y - a.y) / (nd || 1); o[i++] = Math.min(1, nd / 6); } else i += 3;
    return o;
  }
  // 入り方の見分け（envr.js と同じ）。どのドアか、入ったときにその部屋に何人残っていたかも残す
  entryStart(a, k) {
    const d = DOORS[k], rel = (p) => [(p[0] - d.c[0]) * d.n[0] + (p[1] - d.c[1]) * d.n[1], (p[0] - d.c[0]) * d.l[0] + (p[1] - d.c[1]) * d.l[1]];
    let came = 0; for (let i = a.hist.length - 1; i >= 0; i--) { const [dp, lt] = rel(a.hist[i]); if (dp <= -0.3 - T) { came = Math.abs(lt) > 0.3 ? Math.sign(lt) : 0; break; } }
    const remain = this.es.filter((e) => e.alive && e.rm === k).length;
    a.ent = { door: k, t: +this.t.toFixed(2), came, went: 0, depth: 0, kind: null, done: false, rel, remain };
  }
  entryWatch(a) {
    const e = a.ent, [dp, lt] = e.rel([a.x, a.y]);
    if (!a.alive) { e.done = true; e.kind = '途中で倒れた'; }
    else if (Math.abs(lt) >= 1.0) { e.done = true; e.went = Math.sign(lt); e.depth = +dp.toFixed(2); e.kind = e.came === 0 ? 'まっすぐ' : e.went === e.came ? (dp < 1.5 ? 'ボタンフック' : '同じ側へ奥から') : (dp < 2.5 ? '反対側へ' : 'まっすぐ'); }
    else if (dp >= 2.5) { e.done = true; e.depth = +dp.toFixed(2); e.kind = 'まっすぐ'; }
    if (e.done) { delete e.rel; this.info.entries.push({ who: a.i, ...e }); }
  }
  coverPoint(e) {
    const d = DOORS[e.rm], from = add(d.c, mul(d.n, -1)), R = ROOMS[e.rm];
    const cand = [[R[0] + CI, R[1] + CI], [R[2] - CI, R[1] + CI], [R[2] - CI, R[3] - CI], [R[0] + CI, R[3] - CI]].filter((q) => !this.inFurn(q[0], q[1], 0.26));
    for (const r of this.furn) { const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, m = 0.4; for (const q of [[r[0] - m, cy], [r[2] + m, cy], [cx, r[1] - m], [cx, r[3] + m]]) if (q[0] > R[0] + 0.3 && q[1] > R[1] + 0.3 && q[0] < R[2] - 0.3 && q[1] < R[3] - 0.3 && !this.inFurn(q[0], q[1], 0.26)) cand.push(q); }
    let best = null, bs = -1e9;
    for (const q of cand) { if (!this.ePath(e.rm, [e.x, e.y], q)) continue; const hidden = !F.los({ walls: BASE.concat(this.fseg) }, from[0], from[1], q[0], q[1]); const sc = (hidden ? 20 : 0) + Math.hypot(q[0] - from[0], q[1] - from[1]) - 0.6 * Math.hypot(q[0] - e.x, q[1] - e.y); if (sc > bs) { bs = sc; best = q; } }
    return best || [e.x, e.y];
  }
  // 銃口から狙った敵への線分に、敵より手前で相方の体（半径 bodyR）がかかるか
  inLine(a, B, e, mate) {
    const mx = B.x + Math.cos(a.face) * Math.min(P.muzzleLen, 0.3), my = B.y + Math.sin(a.face) * Math.min(P.muzzleLen, 0.3);
    const vx = e.x - mx, vy = e.y - my, L2 = vx * vx + vy * vy; if (L2 < 1e-6) return false;
    const t = ((mate.x - mx) * vx + (mate.y - my) * vy) / L2; if (t <= 0 || t >= 1) return false;
    const d = Math.hypot(mate.x - mx - vx * t, mate.y - my - vy * t);
    return d < P.bodyR && F.los(this.W, B.x, B.y, mate.x, mate.y);
  }
  // 部屋を1度だけ採点する（宣言したとき、または宣言せずに次の部屋へ入ったとき）
  scoreRoom(k, declared, rs, trace) {
    if (this.scored[k]) return;
    const alive = this.es.filter((e) => e.alive && e.rm === k).length, cov = this.nBlind[k] ? this.seenBlind[k] / this.nBlind[k] : 1;
    const kind = alive > 0 ? '敵が残っていた' : cov < COVER_OK ? '死角の見落とし' : declared ? '正しい宣言' : '宣言せずに進んだ（問題なし）';
    const r = kind === '敵が残っていた' ? SC_ENEMY : kind === '死角の見落とし' ? SC_MISS : declared ? SC_OK : 0;
    for (const a of this.as) rs[a.i] += r;
    this.scored[k] = kind; this.info.rooms[k] = { kind, declared, cover: +cov.toFixed(2), alive, t: +this.t.toFixed(2) };
    trace && trace.ev(this.t, 'score', k, kind);
  }
  alertAll(pt, delay) { for (const e of this.es) if (e.alive && this.t + delay < e.alertAt) { e.alertAt = this.t + delay; e.pushAt = e.alertAt + e.pd; e.apt = pt; } }
  openDoor(k, trace) {
    this.open[k] = true; this.setWalls(); this.info.opened[k] = +this.t.toFixed(2);
    for (const e of this.es) if (e.alive && e.rm === +k && this.rnd() < P.hearP && this.t + P.hearDelay < e.alertAt) { e.alertAt = this.t + P.hearDelay; e.pushAt = e.alertAt + e.pd; e.apt = DOORS[k].c; }
    trace && trace.ev(this.t, 'open', k);
  }
  step(acts, trace) {
    const es = this.es, rs = this.as.map(() => 0), was = this.as.map((a) => a.alive);
    const phi0 = this.as.map((a) => a.alive ? -P.shape * this.togo(a) : 0);
    for (const a of this.as) {
      if (!a.alive) continue;
      const [mv, sp, tn, ln, fr] = acts[a.i];
      a.fire = fr === 0; a.declare = fr === 2;
      a.turnGoal = null; a.turnDir = 0;
      if (tn === 0) a.turnDir = 1; else if (tn === 1) a.turnDir = -1;
      else if (tn === 3) { const kn = es.filter((e) => e.alive && a.known.has(e.j)).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0]; if (kn) { const m = a.known.get(kn.j); a.turnGoal = Math.atan2(m.y - a.y, m.x - a.x); } }
      const want = ln === 0 ? 1 : ln === 1 ? -1 : 0;
      { const old = a.lean; a.lean = want; let b = this.body(a); if (!this.clear(b.x, b.y, P.bodyR)) a.lean = old; b = this.body(a); if (!this.clear(b.x, b.y, P.bodyR)) a.lean = 0; }
      a.mv = mv; a.spd = sp === 1 ? P.run : P.walk; a.moving = mv < 8 ? 1 : 0; a.runFlag = a.moving && sp === 1 ? 1 : 0;
    }
    // クリア宣言：宣言した子が今いる部屋を採点。3部屋目なら終わり
    for (const a of this.as) if (a.alive && a.declare && a.room >= 0 && !this.scored[a.room] && roomOf(a.x, a.y) === a.room) {
      const k = a.room; this.scoreRoom(k, true, rs, trace);
      if (k === NR - 1) { this.done = true; this.info.decl = this.scored[k]; if (es.every((e) => !e.alive) && this.as.every((b) => b.alive)) this.info.c = 1; }
    }
    for (let s = 0; s < SUB && !this.done; s++) {
      this.t += DT;
      for (const a of this.as) {
        if (!a.alive) continue;
        if (a.turnDir) a.face = ang(a.face + a.turnDir * TURN * DT); else if (a.turnGoal != null) a.face = turnTo(a.face, a.turnGoal, TURN * DT);
        if (a.mv < 8) {
          const [dx, dy] = DIRS[a.mv], nx = a.x + dx * a.spd * DT, ny = a.y + dy * a.spd * DT;
          const pb = this.as[1 - a.i], lb = (x, y) => { const nxl = -Math.sin(a.face), nyl = Math.cos(a.face); if (pb.alive && Math.hypot(x - pb.x, y - pb.y) < 2 * P.bodyR && Math.hypot(x - pb.x, y - pb.y) < Math.hypot(a.x - pb.x, a.y - pb.y)) return false; return this.clear(x, y, P.bodyR) && this.clear(x + nxl * a.lean * P.lean, y + nyl * a.lean * P.lean, P.bodyR); };
          if (lb(nx, ny)) { a.x = nx; a.y = ny; } else if (lb(nx, a.y)) a.x = nx; else if (lb(a.x, ny)) a.y = ny;
        }
        const rm = roomOf(a.x, a.y);
        // 前へ進んで新しい部屋に入ったとき（部屋0は外から）だけ、入り方を見分ける
        if (rm >= 0 && rm > a.room) { for (let q = 0; q < rm; q++) this.scoreRoom(q, false, rs, trace); this.entryStart(a, rm); if (rm > a.maxRoom) { a.maxRoom = rm; this.info.reach[a.i] = rm; } }
        if (rm >= 0) a.room = rm; else if (a.x < -T) a.room = -1;
        this.advance(a);
        a.hist.push([a.x, a.y]); if (a.hist.length > 60) a.hist.shift();
        if (a.ent && !a.ent.done) this.entryWatch(a);
        if (!this.info.entered[a.i] && rm === 0) this.info.entered[a.i] = 1;
        if (a.shotRecent > 0) a.shotRecent -= DT;
        // ドアの手前側に立つと静かに開く（手前の面の中心から1m以内に1.2秒）
        let near = null; for (const k in DOORS) { const d = DOORS[k]; if (!this.open[k] && (a.x - d.c[0]) * d.n[0] + (a.y - d.c[1]) * d.n[1] < 0 && Math.hypot(a.x - d.o[0], a.y - d.o[1]) <= P.openR) near = k; }
        if (near != null) { a.openT += DT; if (a.openT >= P.openTime - 1e-9) { this.openDoor(near, trace); a.openT = 0; } } else a.openT = 0;
      }
      // 味方が撃つ
      for (const a of this.as) {
        if (!a.alive) continue;
        const B = this.body(a);
        let best = -1, bd = 1e9, bf = 0;
        for (const e of es) {
          if (!e.alive) continue;
          const sv = C.seeOf(this.W, P, B, e, P.allyFov, P.range);
          const m = a.known.get(e.j); if (m) m.vis = false;
          if (sv.frac <= 0) continue;
          a.known.set(e.j, { x: e.x, y: e.y, t: this.t, vis: true });
          const dd = Math.hypot(e.x - B.x, e.y - B.y);
          if (e.j === a.tgt) { best = e.j; bf = sv.frac; bd = -1; } else if (bd >= 0 && dd < bd) { bd = dd; best = e.j; bf = sv.frac; }
        }
        if (best !== a.tgt) {
          a.tgt = best; a.acq = 0;
          if (best >= 0) { const e = es[best], off = Math.abs(ang(Math.atan2(e.y - B.y, e.x - B.x) - a.face)) / D2R; a.need = off <= P.aimTol ? (a.runFlag ? P.allyKillTimeMoving : 0) : (a.moving ? P.allyKillTimeMoving : P.allyKillTime); }
        }
        if (best >= 0) {
          a.acq += DT;
          const eT = es[best], offT = Math.abs(ang(Math.atan2(eT.y - B.y, eT.x - B.x) - a.face));
          if (a.acq >= a.need - 1e-9 && this.t >= a.cool - 1e-9 && offT <= P.aimTol * D2R) { this.info.ready++; if (!a.fire) this.info.held++; const mt = this.as[1 - a.i]; if (mt.alive && this.inLine(a, B, eT, mt)) { this.info.blk++; if (!a.fire) this.info.blkHeld++; } }
          if (a.acq >= a.need - 1e-9 && this.t >= a.cool - 1e-9 && offT <= P.aimTol * D2R && a.fire) {
            a.cool = this.t + P.enemyShotInterval; a.firedT = this.t;
            const e = es[best];
            this.alertAll([B.x, B.y], 0);
            const mate = this.as[1 - a.i];
            if (FF && mate.alive && this.inLine(a, B, e, mate)) {
              mate.alive = false; this.info.ff++; this.info.deaths++; this.info.ffKill.push({ by: a.i, t: +this.t.toFixed(2), room: roomOf(mate.x, mate.y) }); for (const q of this.as) rs[q.i] -= 1;
              this.info.death.push({ who: mate.i, by: -1, ff: 1, inRoom: roomOf(mate.x, mate.y), t: +this.t.toFixed(2) }); trace && trace.ev(this.t, 'ff', a.i, mate.i);
            } else if (this.rnd() < bf) {
              e.alive = false; this.info.kills++; a.tgt = -1; a.acq = 0; trace && trace.ev(this.t, 'kill', a.i, best);
              const k = e.rm; if (!this.roomDone[k] && es.every((x) => x.rm !== k || !x.alive)) { this.roomDone[k] = true; this.info.roomsCleared++; for (const b of this.as) if (b.alive) rs[b.i] += P.clearReward / NR; }
            } else { a.acq = a.need - P.enemyShotInterval; trace && trace.ev(this.t, 'amiss', a.i, best); }
          }
        }
      }
      // 相方が見ている敵は、自分の知っている敵に入る（声かけ）
      for (const a of this.as) { if (!a.alive) continue; const b = this.as[1 - a.i]; if (!b.alive) continue; for (const [j, m] of b.known) { if (!m.vis) continue; const mine = a.known.get(j); if (!mine || (!mine.vis && mine.t < m.t)) a.known.set(j, { x: m.x, y: m.y, t: m.t, vis: false }); } }
      // 銃口管理の目安：相方が自分の向きの20度以内で、間に壁がないとき
      for (const a of this.as) { if (!a.alive) continue; const b = this.as[1 - a.i]; this.info.aliveT[a.i] += DT; if (!b.alive) continue; const B = this.body(a), dx = b.x - B.x, dy = b.y - B.y, L = Math.hypot(dx, dy); if (L > 0.05 && L < P.range && Math.abs(ang(Math.atan2(dy, dx) - a.face)) <= 20 * D2R && F.los(this.W, B.x, B.y, b.x, b.y)) this.info.flagT[a.i] += DT; }
      // 敵
      for (const e of es) {
        if (!e.alive) continue;
        if (!e.alert && this.t >= e.alertAt) e.alert = true;
        let best = -1, bd = 1e9, bsv = null;
        for (const a of this.as) {
          if (!a.alive) continue;
          const B = this.body(a), sv = C.seeOf(this.W, P, e, B, P.enemyFov, P.range);
          if (!(sv.frac > 0 || sv.muzzle)) continue;
          const dd = Math.hypot(B.x - e.x, B.y - e.y);
          if (a.i === e.tgt) { best = a.i; bsv = sv; break; }
          if (dd < bd) { bd = dd; best = a.i; bsv = sv; }
        }
        if (best < 0) {
          if (e.tgt >= 0) { e.mem = e.saw; e.tgt = -1; }
          e.acq = 0; e.shotT = 0;
          if (e.alert) {
            if (e.pusher && this.t >= e.pushAt && this.open[e.rm]) { const d = DOORS[e.rm]; this.eMove(e, add(d.c, mul(d.n, 0.8)), P.pushSpeed, Math.min(3, TURN)); }
            else if (e.coverer && !e.inCover) { if (!e.cp) e.cp = this.coverPoint(e); if (this.eMove(e, e.cp, P.coverSpeed, Math.min(4, TURN))) e.inCover = true; }
            else if (e.apt) e.face = turnTo(e.face, Math.atan2(e.apt[1] - e.y, e.apt[0] - e.x), P.alertTurn * DT);
          }
          continue;
        }
        const a = this.as[best], B = this.body(a);
        if (e.tgt !== best) { e.tgt = best; e.acq = 0; e.shotT = 0; e.react = e.alert ? P.reactAlert : P.reactUnaware; if (e.mem && Math.hypot(B.x - e.mem[0], B.y - e.mem[1]) <= P.knownRadius) e.react = Math.min(e.react, P.enemyMemReact); }
        if (!e.alert) { e.alert = true; e.alertAt = this.t; e.pushAt = this.t + e.pd; e.apt = [B.x, B.y]; }
        e.saw = [B.x, B.y]; e.face = turnTo(e.face, Math.atan2(B.y - e.y, B.x - e.x), TURN * DT); e.acq += DT;
        if (e.acq >= e.react - 1e-9 && bsv.frac > 0 && Math.abs(ang(Math.atan2(B.y - e.y, B.x - e.x) - e.face)) <= P.aimTol * D2R) {
          e.shotT -= DT;
          if (e.shotT <= 0) {
            e.shotT = P.enemyShotInterval; a.shotRecent = 1; this.alertAll([e.x, e.y], 0);
            let ph = P.enemyHit * bsv.frac; if (a.runFlag && a.tgt < 0) ph *= P.runHitMul;
            if (this.rnd() < ph) {
              a.alive = false; this.info.deaths++; for (const q of this.as) rs[q.i] -= 1; this.info.death.push({ who: a.i, by: e.j, byRoom: e.rm, inRoom: roomOf(a.x, a.y), t: +this.t.toFixed(2), alert0: e.react === P.reactUnaware ? 0 : 1 });
              trace && trace.ev(this.t, 'hit', a.i, e.j);
            } else trace && trace.ev(this.t, 'miss', a.i, e.j);
          }
        }
      }
      if (trace) trace.fr(this);
      if (es.every((e) => !e.alive)) this.info.cleared = 1;
      if (this.as.every((a) => !a.alive)) this.done = true;
    }
    // 床の点
    if (!this.done) {
      let gain = 0;
      for (const a of this.as) { if (!a.alive) continue; const B = this.body(a), ey = C.eyeOf(P, B); for (const c of this.cells) { if (c.seen) continue; if (F.inFov(ey, c.x, c.y, P.allyFov, P.range) && F.los(this.W, ey.x, ey.y, c.x, c.y)) { c.seen = true; gain += c.blind ? PT_B : PT_N; if (c.blind) this.seenBlind[c.rm]++; } } }
      if (gain) for (const a of this.as) if (a.alive) rs[a.i] += gain;
    }
    if (!this.done && this.t >= P.timeLimit - 1e-9) { this.done = true; this.info.timeout = 1; for (const a of this.as) if (a.alive) rs[a.i] -= P.timeoutPen; }
    this.info.t = this.t;
    return this.as.map((a, i) => {
      if (!was[i]) return null;
      let r = rs[i] - P.timeCost * DT * SUB;
      if (a.alive) r += -P.shape * this.togo(a) - phi0[i];
      return { obs: this.obs(a), r, done: this.done || !a.alive };
    });
  }
}
function turnTo(c, g, m) { const d = ang(g - c); return Math.abs(d) <= m ? g : c + Math.sign(d) * m; }
module.exports = { Env, P, DOORS, ROOMS, ROUTE, NOBS, HEADS, BASE, DSEG, RW, RH, roomOf, inRoom, stackPos, NR, T };
