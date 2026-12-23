Before:

After:

## マージ前の点検

- [ ] `node game/check.js` が通った
- [ ] `node game/audit.js --base <前の版>` で、おかしい動きが増えていない（増えた所と、減った所）
- [ ] 動きを変えたときは、決まりの守り具合を前後で比べた（`Ace.conformance` か `ace-cli.js compare`）
- [ ] 新しい決まりは、ドクトリンか世界側の決まりかを分けた。前の動きに戻すフラグ：`global.OLD...`
- [ ] `node game/build.js` でページを作り直した
