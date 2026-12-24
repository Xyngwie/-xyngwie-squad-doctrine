# エースの窓口（Ace API）

ゲーム「ツーマンセル突入」の隊員を熟練度エースで動かし、その動きをゲームの外から取り出すための窓口です。中身はゲーム本体（`engine.js`）そのものです。ゲームで見える動きと同じものが返ってきます。

## できること

| 呼び出し | 返すもの | 使いどころ |
|---|---|---|
| `Ace.doctrine()` | エースの値と、直列チェーン（タクティカルリンク）の決まりの一覧 | 自分のゲームのAIに同じ決まりを書き写すとき |
| `Ace.roles(n)` | n人のときの役の割り振り（本隊・予備・2人組） | 人数ごとの編成を決めるとき |
| `Ace.stages()` | 入っているステージの一覧 | 試す地図を選ぶとき |
| `Ace.validate(level)` | 自分の地図の形の誤り（なければ空） | 地図を作ったとき |
| `Ace.run(level, opts)` | 1回まるごと回した結果・一定間隔の全員の位置・出来事の記録 | 動きを記録して再生・分析するとき |
| `Ace.session(level, opts)` | 1コマずつ進める操作口 | 自分のゲームの画面にエースの動きを写すとき |
| `Ace.evaluate(level, opts)` | 何回も回したときの倒れる割合と平均時間 | 地図や熟練度を比べるとき |
| `Ace.explain(level, opts)` | だれが何をなぜしたかを、読んで分かる日本語で並べた説明（Markdown） | 動きの理由を人が読んで確かめるとき |
| `Ace.conformance(level, opts)` | ドクトリンの決まりごとに、守れた割合 | 成績ではなく「意図どおりに動いたか」を確かめるとき |
| `Ace.compare(level, {seed, other})` | 同じ場面で前の版と回し、判断が最初に分かれた所と守り具合の差 | 版を上げたときに何が変わったか確かめるとき |

## 置き場所

- `game/ace.js`：窓口の本体（Node とブラウザの両方で使えます）
- `game/ace-cli.js`：コマンドラインから使う入口
- `game/ace-examples/minimal.js`：最小の使用例
- `game/ace-examples/two-rooms.json`：自分の地図の見本（部屋2つ）
- `game/world.js`：外のゲームの地図（World v1）をゲーム本体の地図に変える
- `game/ace-examples/host-world.js`：外のゲームが敵を動かす使い方の見本
- `game/reports/`：判断の説明の見本（`why` で書き出したもの）
- `.claude/skills/ace-squad/SKILL.md`：Claude にこの窓口を使わせるときの手順

`ace.js` は同じフォルダの `engine.js`・`levels.js`・`hazards.js`（妨害・車両・火砲などの追加要素）・`world.js` を使います。一緒に置いてください。ブラウザでは `world.js` も `ace.js` より先に読みます。

## 呼び出し方

### Node

```js
const Ace = require('./game/ace.js');
const run = Ace.run('sq4', { seed: 1 });
console.log(run.result);   // { kind:'clear', seconds:19.2, members:4, down:0, ... }
```

### ブラウザ

```html
<script src="hazards.js"></script>
<script src="engine.js"></script>
<script src="levels.js"></script>
<script src="ace.js"></script>
<script>
  const S = Ace.session('sq4', { seed: 1 });
  function tick() {
    const f = S.step(1/60);          // 1コマ進めて、全員の今の状態を受け取る
    draw(f.members, f.enemies);      // ここは自分のゲームの描画
    if (!S.done) requestAnimationFrame(tick);
  }
  tick();
</script>
```

### コマンドライン

```
node game/ace-cli.js doctrine                         エースのドクトリンを JSON で出す
node game/ace-cli.js roles 8                          8人の役の割り振り
node game/ace-cli.js stages                           ステージの一覧
node game/ace-cli.js validate my-map.json             自分の地図の形を確かめる
node game/ace-cli.js run sq4 --seed 1 --every 0.25 --out run.json
node game/ace-cli.js run my-map.json --seed 1         自分の地図で回す
node game/ace-cli.js eval sq8 --runs 30 --skill vet   中堅で30回回して比べる
```

## 読み込み方：最新を追うか、版を固定するか

エースは毎晩3:17の微調整で少しずつ動きが変わります。覚えた値は `exp.json` にあり、`ace.js` はそれを読んで動きます（Node は同じフォルダの `exp.json` を自動で読みます）。外のゲームから使うときは、次のどちらかを選んでください。

| 読み方 | 置き場所 | 強さ | 向いている使い方 |
|---|---|---|---|
| 最新を追う | `@main` | 毎晩の微調整が入るたびに変わる | 遊びや見せ物で、いちばん新しいエースを見せたいとき |
| 版を固定する | `@ace-v1.1.0` のような版の名前 | 変わらない | 自分のゲームの難易度を決めたあと、勝手に変わってほしくないとき |

最新を追うと、こちらで呼び出し方や決まりを変えたときに、あなたのゲームが動かなくなることがあります。公開や配布の前には、版を固定してください。版の名前は、窓口の版（`Ace.version`）に合わせて `ace-v1.1.0` のように付けます。版の名前は、持ち主がリポジトリに付けたものだけがあります。今ある版の名前は GitHub の Tags の一覧で確かめてください。

### ブラウザ（jsDelivr から読む）

最新を追う：

```html
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/hazards.js"></script>
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/engine.js"></script>
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/levels.js"></script>
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/world.js"></script>
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/ace.js"></script>
<script>
  Ace.loadExp('https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/exp.json').then(info => {
    console.log('覚えた値の日付', info.updated);
    const S = Ace.session('sq4', { seed: 1 });
    // ... 1コマずつ S.step() で進める
  });
</script>
```

版を固定する：上の `@main` を6か所とも `@ace-v1.1.0` のような版の名前に置き換えるだけです。

- jsDelivr は `@main` をしばらく覚えておくので、毎晩の微調整が届くまで数時間〜半日ほど遅れることがあります。
- `Ace.loadExp` を呼ばないと、覚えた値なし（`engine.js` の既定値）で動きます。先に `window.ACE_EXP` に値を入れてから `ace.js` を読んでも同じです。
- 今どの値で動いているかは `Ace.expInfo()`（`{ loaded, updated, mode }`）で分かります。`Ace.run` の結果の `learned` にも同じものが入ります。

### Node（git で取り込む）

```
# 最新を追う
git clone https://github.com/Xyngwie/-xyngwie-squad-doctrine.git
git -C -xyngwie-squad-doctrine pull        # 取り込み直すたびに最新になる

# 版を固定する
git clone --branch ace-v1.1.0 --depth 1 https://github.com/Xyngwie/-xyngwie-squad-doctrine.git
```

```js
const Ace = require('./-xyngwie-squad-doctrine/game/ace.js');   // exp.json も自動で読む
Ace.run('sq4', { seed: 1 });                  // 覚えた値で動かす
Ace.run('sq4', { seed: 1, learned: false });  // 覚えた値を使わない
Ace.run('sq4', { seed: 1, hard: true });      // 高難度（敵が多い）
```

コマンドラインでは `--base` で覚えた値を使わず、`--hard` で高難度になります。

## 外のゲームとの窓口（World v1、1.2.0から）

特定のステージや画面に頼らずに、外のゲームの地形・遮蔽・入口・隊員・敵を渡すための形です。`Ace.session`・`run`・`explain`・`conformance` は、ステージのキーやステージの形の代わりに、この形をそのまま受け取ります。

```js
const world = {
  version: 1,
  size: [14, 10],                                  // 幅・奥行き（メートル、y は下向き）
  rooms: { R1: { name: '小屋', rect: [4, 1, 12, 7] } },   // 部屋は長方形 [x0, y0, x1, y1]
  corridors: [[.5, .5, 4, 9.5], [.5, 7, 13.5, 9.5]],      // 部屋でない歩ける所。外壁は自動で作る
  doors: { A: { at: [4, 4], into: 'R1' },                 // ドアは部屋の壁の上。向きは自動で決まる
           B: { at: [9, 7], into: 'R1', from: 'corridor' } },
  obstacles: [[10.3, 3.3, 11.0, 4.9]],                    // 家具・遮蔽物
  squad: { start: [[1.4, 9], [2.1, 9], [1.4, 8.3], [2.1, 8.3]] },  // 隊員の出発点（2人ずつ組になる）
  threats: [ { kind: 'guard', door: 'A' } ],              // こちらで動かす敵（省略可）
  hostEnemies: false                                      // true なら敵は外のゲームが動かす
};
```

| 項目 | 中身 |
|---|---|
| `size` | 地図の幅と奥行き（メートル） |
| `rooms` | 部屋の長方形と名前 |
| `corridors` | 部屋でない歩ける所（通路）の長方形。部屋とつながらない辺は自動で壁になる |
| `walls` | 自動の壁で足りないときの壁（線分）。`autoWalls: false` なら自動の壁は作らない |
| `doors` | `at`（ドアの真ん中）、`into`（入る部屋）、`from`（出てくる部屋。通路なら `corridor`）、`open: true`（扉のない入口）、`width` |
| `obstacles` | 家具・遮蔽物の長方形 |
| `squad.start` | 隊員の出発点。2人ずつ組になり、名前は 1α・1β・2α… |
| `threats` | こちらで動かす敵。形はステージの `enemies` と同じ（guard / cover / patrol） |
| `hostEnemies` | true なら、こちらは敵を動かさず、増援も出さない |
| `rules` | 世界側の決まり。`doorPass`（既定 true）は「戸口で2人が重なっても抜けられる」。載せる先のゲームで戸口に引っかかるなら false にして、引っかかった隊員を下の `disable` で知らせる |

`World.check(world)` で形の誤りを、`World.fromLevel(ステージ)` で入っているステージを World v1 の形に直したものを確かめられます。

### 敵を外のゲームが動かすとき

`hostEnemies: true` にすると、敵の位置・生死・当たり判定は外のゲームが持ちます。こちらは隊員の判断だけを返します。

```js
const S = Ace.session(world, { seed: 1 });
function tick(dt) {
  S.setEnemies(myEnemies.map(e => ({ id: e.id, pos: e.pos, alive: e.alive })));  // 敵の今の状態を入れる
  S.step(dt);
  for (const shot of S.shots()) myGame.resolveShot(shot);   // {by: 隊員, at: 敵のid, p: こちらの見立ての命中率}。当たったかは外のゲームが決める
  for (const o of S.orders()) myGame.drive(o);              // {moveTo, dest, face, fireAt, role, roleLabel, why}
}
myGame.onMemberHit = id => S.hit(id);                       // 外のゲームで隊員が撃たれたら知らせる
myGame.onReload = id => S.disable(id, { seconds: 2.2, what: ['fire'], why: 'リロード中' });  // 少しの間戦えないときに知らせる
```

### 少しの間戦えないとき（`disable`）

リロード、弾詰まり、戸口で引っかかった、などは載せる先のゲームの決まりです。ドクトリンはそれに頼りません。外のゲームは `S.disable(隊員のid, { seconds, what, why })` で「この隊員は今◯秒、撃てない（fire）・動けない（move）・見られない（look）」を知らせます。`what` を省くと3つ全部です。

ドクトリン側の決まりは1つだけです。代わりの隊員がその持ち場に着くまでの時間より、止まる時間が長いときだけ役を引き継ぎ、止まった隊員が戻ったら交代します（予備がいれば予備から）。短ければ誰も動かず、8m以内の仲間（突入と先端なら相方）がその隊員の向いていた方を代わりに見ます。突入の直前の2人なら、相方はそのまま待ちます。

`why` に理由（「リロード！」「弾詰まり、処置する」など）を渡すと、隊員の言葉と判断の記録にそのまま出ます。

デモ（入っているステージ）では、世界側の決まりとして隊員がときどき止まります（World v1 の `rules.stops`）。短い止まり（約2秒）と長い止まり（5〜10秒、全体の約4分の1）があり、撃ち合いの最中とドアを通るときに起きやすく、新人ほど起きやすい（エースの約2.5倍）。理由はシミュレーションでは決めず、起きた隊員が長さに合う理由を付けて申告します。World v1 の地図では、`rules.stops` を書いたときだけ起きます。知らせが来なければ何も起きないので、何でもスムーズに行えるゲームでは、そのまま動きが成り立ちます。`orders()` の `cannot`（戦えない中身と終わる時刻）と `coversFor`（代わりに見ている相手のid）で、外のゲームからも分かります。

`orders()` の `why` は、その隊員が今の動きをしている理由です（下の「判断の記録」と同じ文）。

## 判断の記録（1.2.0から）

`run` の `decisions`、`session` の `decisions()`（前に読んだ所から先）・`allDecisions()`（全部）で、だれが何をなぜしたかを返します。

```
0:00  1αは退路になった。来た道（帰り道）を確保し、後ろから来る増援を止めるため（チェーン1）
0:00  1α（退路）は背中に壁を置き、増援の入口が見える所に立つ
0:05  2βと2αがA1ドアからほぼ同時に部屋1へ入る
0:13  1βは衛生から突入になった。部屋に最初に入り、入口から見えない隅を先に確かめるため（チェーン1）
```

ひとつずつは `{t, who, id, role, kind, text}` です。`kind` は 役・動き・向き・状態・出来事 のどれか。役が変わったとき、行き先が変わったとき、撤退や帰り道で見る向きが決まったとき、負傷・倒れたとき、それにゲーム本体の出来事（撤退の開始、道に迷った、手当てなど）を記録します。

コマンドラインでは `node game/ace-cli.js why sq4 --seed 1` で Markdown の説明を出します。

## ドクトリンどおりに動いたか（1.2.0から）

成績（制圧できたか）ではなく、決まりを守れたかを数えます。`Ace.conformance(level, {runs, seed, skill})` は決まりごとに、確かめた回数・守れた回数・割合と、その平均（`score`）を返します。確かめる場面が一度もなかった決まりは、平均に入れません。`Ace.checks()` で決まりの一覧が読めます。

| 決まり | 守れたと数える条件 |
|---|---|
| 突入は2人で入る | 1人目が部屋に入ってから2.5秒以内に、2人目が同じ部屋に入る |
| 部屋は中から見て確かめる | 部屋を片づけたと言うとき、部屋の9割以上を部屋の中から見ている |
| 穂先は元気な隊員 | 突入・先端として部屋に入る隊員は、元気な隊員がいるかぎり負傷していない |
| 突入中は戸口を押さえる | 2人が部屋の中にいる間、戸口役がそのドアから4m以内にいる |
| 退路役は増援の来る方を見る | 止まっている退路役が、来た道か増援の入口の方を向いている |
| 退路役は背中に壁 | 4人の組で、止まっている退路役の背中側に壁や遮蔽物がある |
| 壁を抜けない | 隊員の歩いた区間が壁を横切らない |
| 負傷者は槍から離さない | 攻めている間の負傷者が、穂先の4人から10m以内にいる |
| 柄は穂先を支える | 攻めている間の予備が、穂先の4人から7m以内にいる |
| 下がるときは後ろを見る | 撤退中・帰り道で、誰かが後ろを見ている |
| 戦えない仲間の向きを代わりに見る | 少しの間戦えない隊員がいるとき、8m以内の仲間がその隊員の向いていた方を見ている（外のゲームから知らせが来たときだけ数える） |

コマンドラインでは `node game/ace-cli.js check sq8 --runs 20`。

## 同じ場面で前の版と比べる（1.2.0から）

```js
const Old = require('./old/game/ace.js');           // 前の版
const r = Ace.compare('sq4', { seed: 1, other: Old });
// r.splitAt = { t, before: '前の版の判断', now: '今の版の判断' }  判断が最初に分かれた所
// r.doctrine = [{ name, before, now }]                              決まりごとの守れた割合の差
```

前の版が判断の記録を持たない（1.1.0以前）ときも、こちらの記録係を付けて比べます。コマンドラインでは `node game/ace-cli.js compare sq4 --seed 1 --old 前の版のgameフォルダ`。

## 周りの物を使う判断（案、`env-tactics.js`）

敵が多すぎる・弾が少ないなど押されているときに、銃のかわりに周りの物（爆弾・車・シャンデリア・外階段など）を使うかを決める窓口の案です。`engine.js` には触れず、外のゲームが数コマごとに呼びます。物は名前や見た目ではなく「効果範囲（半径）」と「使い方（撃つ・投げる・近づいて使う）」だけで渡します。

```js
const Env = EnvTactics.create();                 // しきい値は create({ pressure, minHit, lowAmmo, ... }) で変えられる
const D = Env.decide({ t, members, friends, enemies, devices, carried, ammo, los });
// D = [{ memberId, label, use, at, radius, hits, why }]   なければ空。実行（爆発・巻き込み）は外のゲームの決まりで
```

- 押されている：近くの敵が4体以上、撃てる隊員1人あたり2体以上、または予備の弾が15発未満
- 使う物：敵を3体以上（弾が少なければ2体以上）巻き込めて、味方（プレイヤーも渡す）が全員その範囲の外にいる物
- `why` は「1βは車を撃ってまとめて倒す。近くに敵が5体いて、銃だけでは押し切られそう。その車の半径3.5mに敵が3体まとまっていて、味方は全員その外にいる」のような説明です

使っている例は `examples/zombie-survival/` です。

## 入力

### level（ステージ）

ステージのキー（`'house'`、`'sq4'`、`'sq32'` など。一覧は `Ace.stages()`）か、ステージの形のオブジェクトです。渡したオブジェクトは書き換えません。

ステージの形の主な項目です（座標はメートル、原点は左上、y は下向き）。見本は `ace-examples/two-rooms.json` です。

| 項目 | 中身 |
|---|---|
| `key`・`name` | 地図の名前 |
| `W`・`H` | 地図の幅と高さ |
| `tmax` | 制限時間（秒） |
| `rooms` | 部屋。`{ "R1": { "name": "西の部屋", "r": [x0, y0, x1, y1] } }` |
| `halls` | 通路の四角 `[x0, y0, x1, y1]` の並び |
| `doors` | ドア。`c` は中心、`n` は部屋へ向かう向き、`to` は入る部屋、`from` は出る側。扉のない入口は `"leaf": false` |
| `obst` | 家具・バリケードの四角（遮蔽になります） |
| `extra` | 足したい壁の線 `[[x, y], [x, y]]` |
| `teams` | 隊員の組。`spawn` は出発位置、`plan` は回るドアの順番。直列チェーンでは全員が1本（9人以上は複数本）にまとまります |
| `enemies` | 敵。`kind` は `guard`（ドアの見張り）、`cover`（部屋の中の遮蔽で待つ）、`patrol`（巡回）など |

### opts（設定）

| 項目 | 既定 | 中身 |
|---|---|---|
| `seed` | なし（毎回ちがう） | 乱数の種。同じ種なら同じ動きになります |
| `skill` | `'ace'` | `'ace'`・`'vet'`（中堅）・`'rookie'`（新人） |
| `chain` | `true` | `false` でペアの形（直列チェーンの前の形）で動かします |
| `flash` | `true` | `false` で閃光弾を使いません |
| `every` | `0.25` | `run` で全員の位置を残す間隔（秒）。`0` なら最後だけ |
| `maxSeconds` | `600` | 打ち切りの秒数 |
| `runs` | `20` | `evaluate` で回す回数 |
| `autoSignal` | `true` | `session` で突入の合図を自動で出します。`false` なら `S.ready()` を見て `S.signal()` を呼びます |

## 出力

### コマ（`session` の `step()`・`snapshot()`、`run` の `frames`）

```js
{
  t: 12.5,                 // 経過秒
  started: true,           // 突入の合図が出たか
  members: [{
    id: 0, name: '1α',
    role: 'doorway_watch', // 退路 retreat_guard ／ 通路 corridor_hold ／ 戸口 door_watch ／ 先端 doorway_watch ／ 突入 room_clear ／ 予備 reserve ／ 衛生兵 medic ／ 負傷 wounded
    state: 'entry',        // ゲーム内の状態（cx＝チェーンで移動・待機、entry＝突入中、pod＝隅の確認、clearing＝部屋の見回し など）
    pos: [5.2, 6.3],       // 位置（m）
    face: -1.57,           // 向き（ラジアン。0 が右、-π/2 が上）
    hp: 2, alive: true, wounded: false,
    moving: true, dest: [6.0, 6.3],   // 動いていれば行き先
    target: 3              // 撃っている敵の id（なければ null）
  }],
  enemies: [{ id: 3, kind: 'guard', pos: [7.1, 4.0], face: 1.2, alive: true, reinf: false }],
  chains: [{ name: 'チェーン1', status: 'ACTIVE', phase: 'open', members: [0,1,2,3], task: { type: 'room', door: 'A1' } }]
}
```

`chains[].phase` は、`stack`（ドアの前に並ぶ）、`open`（閃光弾と突入）、`clear`（部屋の確認）、`medic`（手当て）、`hold`（持ち場）などです。

### 1回まるごと（`run`）

```js
{ version, stage: { key, name }, skill, seed,
  result: { kind: 'clear', seconds, members, down, hurt, enemies, enemiesDown, win },
  members: [{ id, name, start }],
  frames: [ /* コマ */ ],
  events: [{ t: 9.1, kind: 'info', msg: '2βと1βがA1ドアからほぼ同時に部屋1へ入る' }] }
```

`result.kind` は `clear`（全部屋制圧）、`fail`（全滅など）、`missed`（敵を取り残した）、`timeout` などです。`events.kind` は `info`・`good`・`bad` です。

### 比べる（`evaluate`）

```js
{ runs: 30, skill: 'ace', downRate: 0.017, avgSeconds: 46.2, results: { clear: 30 } }
```

`seed` を渡すと、`seed`、`seed+1`… の場面で回すので、熟練度や地図を同じ場面で比べられます。

## 最小の例

```
node game/ace-examples/minimal.js
```

ドクトリンの値、4人の役、自分の地図での1回、`sq4` を1コマずつ進めたときの隊員の位置と役が出ます。

## エースと中堅の違い（2026-12-21に同じ場面で比べた倒れる割合。その後の決まりの追加と敵の数の見直しで今の数字は違う。今の数字は `node game/ace-cli.js eval <ステージ> --skill ace` で測れる）

| ステージ | エース | 中堅 |
|---|---|---|
| 3連の部屋（2人） | 2.5% | 7.1% |
| T字（2人） | 0.0% | 5.8% |
| ト字（2人） | 3.8% | 15.0% |
| ホール（2人） | 4.2% | 22.1% |
| 4人 | 1.0% | 2.5% |
| 8人 | 1.7% | 4.2% |
| 16人 | 4.5% | 約7% |

## 注意

- 返る動きはゲーム本体の決まりそのままです。ゲームの決まりを直すと、窓口の動きも同じように変わります。
- 敵を外のゲームが動かすときは、World v1 の `hostEnemies: true` と `setEnemies`・`shots`・`hit` を使います（上の「敵を外のゲームが動かすとき」）。
- Node では同じフォルダの `exp.json`（毎晩の位置取りの微調整で覚えた値）を自動で読みます。使わないときは `learned: false`（コマンドラインでは `--base`）です。
- `Ace.version` が窓口の版です。出力の形を変えるときは版を上げます。
- 決まりを直したときに、おかしい動きが増えていないかは `node game/audit.js --base <前の版>` で確かめます（[README の「おかしい動きの点検」](README.md#おかしい動きの点検)）。
