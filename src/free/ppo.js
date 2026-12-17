'use strict';
// 小さなMLP（tanh、64×2層）とPPO。手書きの逆伝播とAdam。
function mlp(sizes, rnd, outScale = 1) {
  const L = [];
  for (let i = 0; i < sizes.length - 1; i++) {
    const n = sizes[i], m = sizes[i + 1], W = new Float64Array(n * m), b = new Float64Array(m);
    const sc = (i === sizes.length - 2 ? outScale : 1) * Math.sqrt(2 / n);
    for (let k = 0; k < W.length; k++) { // 正規乱数（Box-Muller）
      const u = Math.max(1e-12, rnd()), v = rnd(); W[k] = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * sc * 0.7;
    }
    L.push({ n, m, W, b, gW: new Float64Array(n * m), gb: new Float64Array(m), mW: new Float64Array(n * m), vW: new Float64Array(n * m), mb: new Float64Array(m), vb: new Float64Array(m) });
  }
  return { L, t: 0 };
}
function forward(net, x) {
  const acts = [x];
  let h = x;
  for (let i = 0; i < net.L.length; i++) {
    const { n, m, W, b } = net.L[i], o = new Float64Array(m);
    for (let j = 0; j < m; j++) { let s = b[j]; for (let k = 0; k < n; k++) s += h[k] * W[k * m + j]; o[j] = i < net.L.length - 1 ? Math.tanh(s) : s; }
    acts.push(o); h = o;
  }
  return acts;
}
function backward(net, acts, gout) { // 勾配を足し込む
  let g = gout;
  for (let i = net.L.length - 1; i >= 0; i--) {
    const { n, m, W, gW, gb } = net.L[i], h = acts[i], gi = new Float64Array(n);
    for (let j = 0; j < m; j++) { const gj = g[j]; if (gj === 0) continue; gb[j] += gj; for (let k = 0; k < n; k++) { gW[k * m + j] += h[k] * gj; gi[k] += W[k * m + j] * gj; } }
    if (i > 0) for (let k = 0; k < n; k++) gi[k] *= 1 - h[k] * h[k];
    g = gi;
  }
}
function adam(net, lr, scale, maxNorm = 0.5) {
  net.t++;
  let nrm = 0; for (const l of net.L) { for (const v of l.gW) nrm += (v * scale) ** 2; for (const v of l.gb) nrm += (v * scale) ** 2; }
  nrm = Math.sqrt(nrm); const c = nrm > maxNorm ? maxNorm / nrm : 1;
  const b1 = 0.9, b2 = 0.999, bc1 = 1 - b1 ** net.t, bc2 = 1 - b2 ** net.t;
  for (const l of net.L) for (const [P, G, M, V] of [[l.W, l.gW, l.mW, l.vW], [l.b, l.gb, l.mb, l.vb]]) {
    for (let k = 0; k < P.length; k++) {
      const g = G[k] * scale * c; M[k] = b1 * M[k] + (1 - b1) * g; V[k] = b2 * V[k] + (1 - b2) * g * g;
      P[k] -= lr * (M[k] / bc1) / (Math.sqrt(V[k] / bc2) + 1e-8); G[k] = 0;
    }
  }
}
function softmaxHeads(z, heads) {
  const out = []; let off = 0;
  for (const h of heads) {
    let mx = -1e9; for (let i = 0; i < h; i++) mx = Math.max(mx, z[off + i]);
    const p = new Float64Array(h); let s = 0; for (let i = 0; i < h; i++) { p[i] = Math.exp(z[off + i] - mx); s += p[i]; }
    for (let i = 0; i < h; i++) p[i] /= s;
    out.push(p); off += h;
  }
  return out;
}
function sample(ps, rnd, greedy) {
  return ps.map((p) => { if (greedy) { let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; return b; } let u = rnd(), i = 0; for (; i < p.length - 1; i++) { u -= p[i]; if (u <= 0) break; } return i; });
}
function logp(ps, a) { let s = 0; for (let h = 0; h < ps.length; h++) s += Math.log(Math.max(1e-12, ps[h][a[h]])); return s; }

function makeAgent(nobs, heads, rnd) {
  const nout = heads.reduce((a, b) => a + b, 0);
  return { pi: mlp([nobs, 64, 64, nout], rnd, 0.01), vf: mlp([nobs, 64, 64, 1], rnd, 1), heads };
}
function act(agent, obs, rnd, greedy) { const z = forward(agent.pi, obs).at(-1), ps = softmaxHeads(z, agent.heads), a = sample(ps, rnd, greedy); return { a, lp: logp(ps, a), ps }; }
function value(agent, obs) { return forward(agent.vf, obs).at(-1)[0]; }

// 1回の更新：buf = {obs, act, lp, adv, ret}
function update(agent, buf, rnd, cfg) {
  const N = buf.obs.length, idx = [...Array(N).keys()];
  let am = 0, as = 0; for (const v of buf.adv) am += v; am /= N; for (const v of buf.adv) as += (v - am) ** 2; as = Math.sqrt(as / N) + 1e-8;
  const adv = buf.adv.map((v) => (v - am) / as);
  let stats = { kl: 0, clip: 0, ent: 0, n: 0 };
  for (let ep = 0; ep < cfg.epochs; ep++) {
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for (let s = 0; s < N; s += cfg.mb) {
      const bi = idx.slice(s, s + cfg.mb), B = bi.length;
      for (const i of bi) {
        const acts = forward(agent.pi, buf.obs[i]), z = acts.at(-1), ps = softmaxHeads(z, agent.heads), a = buf.act[i];
        const lpn = logp(ps, a), r = Math.exp(lpn - buf.lp[i]), A = adv[i];
        const clipped = (A >= 0 && r > 1 + cfg.clip) || (A < 0 && r < 1 - cfg.clip);
        const g = clipped ? 0 : -A * r; // dL/dlogp
        const gz = new Float64Array(z.length); let off = 0, H = 0;
        for (let h = 0; h < ps.length; h++) {
          const p = ps[h]; let Hh = 0; for (let k = 0; k < p.length; k++) Hh -= p[k] * Math.log(Math.max(1e-12, p[k]));
          H += Hh;
          for (let k = 0; k < p.length; k++) gz[off + k] = g * ((k === a[h] ? 1 : 0) - p[k]) + cfg.ent * p[k] * (Math.log(Math.max(1e-12, p[k])) + Hh);
          off += p.length;
        }
        backward(agent.pi, acts, gz);
        const va = forward(agent.vf, buf.obs[i]); backward(agent.vf, va, [va.at(-1)[0] - buf.ret[i]]);
        stats.kl += buf.lp[i] - lpn; stats.clip += clipped ? 1 : 0; stats.ent += H; stats.n++;
      }
      adam(agent.pi, cfg.lr, 1 / B); adam(agent.vf, cfg.lr, 1 / B, 5);
    }
  }
  return { kl: stats.kl / stats.n, clip: stats.clip / stats.n, ent: stats.ent / stats.n };
}
function save(agent) { return JSON.stringify({ heads: agent.heads, pi: agent.pi.L.map((l) => ({ n: l.n, m: l.m, W: Array.from(l.W, (v) => +v.toFixed(5)), b: Array.from(l.b, (v) => +v.toFixed(5)) })) }); }
module.exports = { mlp, forward, backward, adam, softmaxHeads, sample, logp, makeAgent, act, value, update, save };
