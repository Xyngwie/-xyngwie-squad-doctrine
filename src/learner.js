'use strict';
// まとめて学ぶ学習器（共同バンディット）
// 「人数をドアにどう分けるか」と「全員の入り方の組み合わせ 6^人数 通り」を合わせた全部の手を、
// 1つのUCBで選ぶ。まだ試していない手を先に試し、そのあとは成績の良い手と試し足りない手を多めに試す。
module.exports = function ({ sim, getLayout, simOptions, reward, makeRng, wilson, ACTS }) {
  const NACT = ACTS.length;

  // ドアへの人数の分け方（順序なし）。例：ドアABC・4人 → AAAA, AAAB, ... 15通り
  function splitsFor(doors, members) {
    const out = [];
    const rec = (start, cur) => {
      if (cur.length === members) return out.push(cur.join(''));
      for (let i = start; i < doors.length; i++) rec(i, cur.concat(doors[i]));
    };
    rec(0, []);
    return out;
  }

  const decode = (x, m) => { const o = []; for (let i = m - 1; i >= 0; i--) { o[i] = x % NACT; x = Math.floor(x / NACT); } return o; };

  // 分け方と入り方の番号から、人が読める形にする
  function describeTeam(split, acts) {
    const order = {};
    return [...split].map((d, i) => {
      order[d] = (order[d] || 0) + 1;
      return { member: i + 1, door: d, position: order[d], act: acts[i], entry: ACTS[acts[i]].label };
    });
  }

  class JointLearner {
    constructor({ layout, members, K = 25, state = null }) {
      this.L = getLayout(layout);
      this.layoutId = this.L.layout;
      this.members = members;
      this.K = K;
      this.doors = Object.keys(this.L.doors).sort();
      this.splits = splitsFor(this.doors, members);
      this.nArms = Math.pow(NACT, members);
      if (state) this.load(state);
      else {
        this.episodes = 0;
        this.tab = this.splits.map(() => ({ n: new Array(this.nArms).fill(0), sr: new Array(this.nArms).fill(0), w: new Array(this.nArms).fill(0) }));
      }
      this.splitN = this.tab.map((t) => t.n.reduce((a, b) => a + b, 0));
      this.splitSR = this.tab.map((t) => t.sr.reduce((a, b) => a + b, 0));
    }

    load(s) {
      if (s.layout !== this.layoutId || s.members !== this.members) throw new Error('学習データの部屋か人数が合いません');
      if (JSON.stringify(s.splits) !== JSON.stringify(this.splits)) throw new Error('学習データの分け方の並びが合いません');
      this.episodes = s.episodes;
      this.K = s.K || this.K;
      this.tab = s.table.map((t) => ({ n: t.n.slice(), sr: t.sr.slice(), w: t.w.slice() }));
    }

    toJSON() {
      return {
        format: 'squad-doctrine/joint-ucb/v1',
        layout: this.layoutId, members: this.members, K: this.K, splits: this.splits, episodes: this.episodes,
        table: this.tab.map((t) => ({ n: t.n, sr: t.sr.map((v) => Math.round(v * 10) / 10), w: t.w })),
      };
    }

    _ucb(nArr, mean, total, rng) {
      const un = [];
      for (let a = 0; a < nArr.length; a++) if (!nArr[a]) un.push(a);
      if (un.length) return un[(rng() * un.length) | 0];
      const lg = Math.log(Math.max(2, total));
      let b = -1, bv = -Infinity;
      for (let a = 0; a < nArr.length; a++) {
        const v = mean(a) + this.K * Math.sqrt((2 * lg) / nArr[a]);
        if (v > bv) { bv = v; b = a; }
      }
      return b;
    }

    // 全部の手（分け方×入り方）から1つをUCBで選ぶ。まだ試していない手があれば先にそれを試す
    _select(rng) {
      if (!this._unv) {
        this._unv = [];
        for (let s = 0; s < this.tab.length; s++) for (let a = 0; a < this.nArms; a++) if (!this.tab[s].n[a]) this._unv.push(s * this.nArms + a);
      }
      while (this._unv.length) {
        const i = (rng() * this._unv.length) | 0, x = this._unv[i];
        this._unv[i] = this._unv[this._unv.length - 1]; this._unv.pop();
        const s = Math.floor(x / this.nArms), a = x % this.nArms;
        if (!this.tab[s].n[a]) return [s, a];
      }
      const lg = 2 * Math.log(Math.max(2, this.episodes));
      let bs = 0, ba = 0, bv = -Infinity;
      for (let s = 0; s < this.tab.length; s++) {
        const { n, sr } = this.tab[s];
        for (let a = 0; a < this.nArms; a++) {
          const v = sr[a] / n[a] + this.K * Math.sqrt(lg / n[a]);
          if (v > bv) { bv = v; bs = s; ba = a; }
        }
      }
      return [bs, ba];
    }

    // 1回分の突入を選んで回し、表を更新する
    episode(rng) {
      const [s, a] = this._select(rng);
      const t = this.tab[s];
      const acts = decode(a, this.members);
      const split = this.splits[s];
      const st = sim.newSt('AB', 0, simOptions(this.L, { team: [...split].map((d, i) => ({ d, a: acts[i] })) }));
      while (!st.done) sim.step(st);
      const v = reward(st.res);
      t.n[a]++; t.sr[a] += v; t.w[a] += st.res.c;
      this.splitN[s]++; this.splitSR[s] += v; this.episodes++;
      return st.res.c;
    }

    // episodes 回、または seconds 秒たつまで学習する
    train({ episodes = Infinity, seconds = Infinity, seed = Date.now() } = {}) {
      const rng = makeRng(seed);
      sim.setRandom(rng);
      const t0 = Date.now();
      let e = 0, wins = 0;
      try {
        while (e < episodes && (e % 200 || (Date.now() - t0) / 1000 < seconds)) { wins += this.episode(rng); e++; }
      } finally { sim.setRandom(null); }
      return { episodes: e, wins, successRate: e ? wins / e : 0, seconds: (Date.now() - t0) / 1000 };
    }

    // 分け方ごとの最善手（よく試された手の中で平均報酬が最大のもの）
    bestPerSplit() {
      return this.splits.map((split, s) => {
        const t = this.tab[s];
        const maxN = Math.max(...t.n);
        let b = -1, bv = -Infinity;
        for (let a = 0; a < this.nArms; a++) {
          if (t.n[a] && t.n[a] >= 0.2 * maxN) { const v = t.sr[a] / t.n[a]; if (v > bv) { bv = v; b = a; } }
        }
        if (b < 0) return { split, tried: 0 };
        const acts = decode(b, this.members);
        return {
          split, tried: this.splitN[s], acts, team: describeTeam(split, acts),
          n: t.n[b], successRate: t.w[b] / t.n[b], ci95: wilson(t.w[b], t.n[b]), avgReward: bv,
        };
      });
    }

    // 学習が今いちばん良いと考えている分け方と入り方
    best() {
      const all = this.bestPerSplit().filter((x) => x.n);
      const maxN = Math.max(...all.map((x) => x.n));
      const cand = all.filter((x) => x.n >= 0.2 * maxN);
      cand.sort((a, b) => b.avgReward - a.avgReward);
      return cand[0] || null;
    }
  }

  return { JointLearner, splitsFor, describeTeam, decode };
};
