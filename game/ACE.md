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

## 置き場所

- `game/ace.js`：窓口の本体（Node とブラウザの両方で使えます）
- `game/ace-cli.js`：コマンドラインから使う入口
- `game/ace-examples/minimal.js`：最小の使用例
- `game/ace-examples/two-rooms.json`：自分の地図の見本（部屋2つ）
- `.claude/skills/ace-squad/SKILL.md`：Claude にこの窓口を使わせるときの手順

`ace.js` は同じフォルダの `engine.js`・`levels.js`・`hazards.js`（妨害・車両・火砲などの追加要素）を使います。4つは一緒に置いてください。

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

最新を追うと、こちらで呼び出し方や決まりを変えたときに、あなたのゲームが動かなくなることがあります。公開や配布の前には、版を固定してください。版の名前は、窓口の版（`Ace.version`）に合わせて `ace-v1.1.0` のように付けます。

### ブラウザ（jsDelivr から読む）

最新を追う：

```html
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/hazards.js"></script>
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/engine.js"></script>
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/levels.js"></script>
<script src="https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/ace.js"></script>
<script>
  Ace.loadExp('https://cdn.jsdelivr.net/gh/Xyngwie/-xyngwie-squad-doctrine@main/game/exp.json').then(info => {
    console.log('覚えた値の日付', info.updated);
    const S = Ace.session('sq4', { seed: 1 });
    // ... 1コマずつ S.step() で進める
  });
</script>
```

版を固定する：上の `@main` を5か所とも `@ace-v1.1.0` に置き換えるだけです。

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

## エースと中堅の違い（2026-12-21、同じ場面で比べた倒れる割合）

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
- 自分のゲームの敵を、1コマごとに外から差し込む口はまだありません。地図と敵の配置はステージの形で渡し、敵の動きもゲーム本体が決めます。
- 毎晩の自動の微調整（`exp.json`）は、窓口では使いません（`learn: false`）。決まりどおりのエースの動きが返ります。
- `Ace.version` が窓口の版です。出力の形を変えるときは版を上げます。
