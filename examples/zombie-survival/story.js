// 幕間の会話（5場面）。仲間のせりふは種類（voices.js の K2）だけを書き、画面ではその人の言葉で出す。
// me=自分、m=仲間（0〜2）、k=せりふの種類、guess=自分の当てずっぽう（たぶん「…」）、cap=ト書き、snd=音、act=押すボタン。truth=幕間の終わりの「実は」
(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.STORY=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
const CH=['第1章　住宅街','第2章　大型スーパー','第3章　病院','第4章　軍施設'];
const INTRO=[{t:CH[0],s:'無線の音の主を探して、家を1軒ずつ確かめる'},{t:CH[1],s:'白い丸のしるしを追って、奥の搬入口へ'},{t:CH[2],s:'しるしは病院へ続いている。中庭を抜けよう'},{t:CH[3],s:'明かりのついた門が見える。4人で着こう'}];
const S={
 shelter:{next:'第1章　住宅街へ',lines:[
  {snd:'コン、コン、コン。……',from:'無線機'},
  {me:'まただ。毎晩「だれか、いますか」って呼んでも、返ってくるのはこの音だけ'},
  {m:0,k:'atlast',guess:'いい無線機だね',at:'me'},
  {me:'でしょ。拾いものだけど'},
  {m:2,k:'shoelace',guess:'靴もいいね',at:'me'},
  {m:1,k:'gohome',guess:'いっしょに行こう'},
  {me:'うん、音の主を探そう。ついてきて！',cap:'（つまずいた）',trip:1}],
  truth:[{m:2,k:'shoelace'}]},
 street:{next:'第2章　大型スーパーへ',lines:[
  {me:'うわ、手が白くなった。この丸、まだ乾いてない'},
  {me:'三つ塗って、一つ空けてある。……描いた人、すぐ近くにいるよ！'},
  {m:1,k:'notthere',guess:'そっちもあやしい',cap:'（となりの家の戸に手をかけた）'},
  {me:'だよね。じゃあ、この家も見ておこう'},
  {m:2,k:'hungry',guess:'気を引きしめて',at:'sign'},
  {me:'了解。次は、あの大きいスーパーだ'}],
  truth:[{m:1,k:'notthere'}]},
 market:{next:'第3章　病院へ',lines:[
  {me:'寝袋が四つ。……一つだけ、値札がついたままだ'},
  {m:2,k:'hurtq',guess:'けがはない？'},
  {me:'ないよ。塀の上、ひとりだと広かったな'},
  {m:1,k:'yours',guess:'早い者勝ち',at:'bag'},
  {me:'新品だよ？　じゃんけんとか、しないの？'},
  {m:0,k:'gohome',guess:'少し休もう'},
  {me:'うん、五分だけ……',cap:'（もう寝ている）'}],
  truth:[{m:1,k:'yours'}]},
 hospital:{next:'第4章　軍施設へ',lines:[
  {me:'この壁、丸が四つずつ。……ひと組だけ、一つ空いてる'},
  {me:'三人しか、着けなかったのかな'},
  {m:1,k:'yours',guess:'缶詰、あなたの分',at:'dot',cap:'（片手に缶詰。もう片方の手は、空いた丸へ）'},
  {me:'その言葉、覚えたよ。寝袋のときのだ。いただきます'},
  {m:0,k:'cold',guess:'弾は足りる？'},
  {m:2,k:'soon',guess:'まだまだある'},
  {me:'さすが、息ぴったり'},
  {me:'四人で着こう。あの丸みたいには、しない'}],
  truth:[{m:0,k:'cold'},{m:2,k:'soon'}],note:'3人どうしも、通じていなかった'},
 ending:{next:'迎えの夜へ',lines:[
  {snd:'だれか、いますか',from:'録音機'},
  {me:'……これ、自分の声だ',cap:'（壁の地図。何本もの線が、あの避難所で交わっている）'},
  {m:0,k:'atlast',at:'map'},
  {me:'無線機のことじゃ、なかったんだ'},
  {m:1,k:'yours',at:'dot',cap:'（白いはけを、差し出している）'},
  {me:'……うん。もらうね',act:'丸をぬる'},
  {m:2,k:'shoelace',at:'me'},
  {me:'あ、ほんとだ。……最初の夜も、それ？'},
  {all:'welcome'},
  {me:'ただいま'},
  {snd:'anyone',from:'無線機',foreign:1},
  {me:'コン、コン、コン。……',cap:'（机を三つ、たたいて返した）'}],
  roll:1}};
return {S,CH,INTRO};
});
