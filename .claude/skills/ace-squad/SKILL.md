---
name: ace-squad
description: ゲーム「ツーマンセル突入」のエース隊員の動き（直列チェーン＝タクティカルリンクの役割、突入、ピーク、閃光弾、交代）を、ゲームの外から取り出す。エースのドクトリンを値で知りたいとき、人数ごとの役の割り振りを知りたいとき、地図を渡してエースの動きを記録・比較したいとき、自分のゲームにエースの動きを1コマずつ写したいときに使う。
---

# エースの窓口を使う

窓口の本体は、リポジトリ Xyngwie/-xyngwie-squad-doctrine の `game/ace.js` です。解説は `game/ACE.md` にあります。

## 手順

1. リポジトリの `game/` で作業する。`ace.js`・`engine.js`・`levels.js` が同じフォルダにあることを確かめる。
2. 頼まれたことに合わせて、コマンドラインの入口を使う。
   - ドクトリンの値：`node game/ace-cli.js doctrine`
   - 人数ごとの役：`node game/ace-cli.js roles <人数>`
   - ステージの一覧：`node game/ace-cli.js stages`
   - 1回の記録：`node game/ace-cli.js run <ステージのキーか地図のJSON> --seed <数> --every <秒> --out <ファイル>`
   - 比べる：`node game/ace-cli.js eval <ステージ> --runs <回数> --skill ace|vet|rookie`
3. 地図を渡されたら、先に `node game/ace-cli.js validate <地図のJSON>` で形を確かめる。誤りが出たら、`game/ace-examples/two-rooms.json` を見本に直す。
4. 自分のゲームに写したいと言われたら、`Ace.session()` を1コマずつ進めて `members` の `pos`・`face`・`role` を使う例を書く（`game/ACE.md` の「ブラウザ」の例）。
5. 比べるときは `--seed` を同じにして、熟練度や地図だけを変える。結果は倒れる割合（`downRate`）と平均時間（`avgSeconds`）で伝える。
6. 外のゲームの地図は World v1 の形で渡せる（`game/ACE.md` の「外のゲームとの窓口」）。敵を外のゲームが動かすときは `hostEnemies: true`。
7. 動きの理由を知りたいと言われたら `node game/ace-cli.js why <ステージ>`、決まりの守り具合は `check <ステージ>`、前の版との違いは `compare <ステージ> --old <フォルダ>` を使う。

## 守ること

- 返る動きはゲーム本体の決まりそのもの。窓口の結果を伝えるとき、決まりを自分で書き足さない。
- ゲームの決まり（`engine.js`）を変えるのは、この手順の仕事ではない。直したいところが見つかったら、変えずに伝える。
- 回す回数が多いと時間がかかる（16人は1回約1秒、32人は約2秒）。
