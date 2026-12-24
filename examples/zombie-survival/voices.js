// 仲間の言葉：各国語の短いせりふ（裏テーマ「CQBも共通語」）。せりふはネイティブ未確認。
// ゲームの中の言葉（日本語）を「何をするつもりか」の種類（intent）に分け、話す人の言葉の短いせりふに置き換える。
// 日本語のもとの言葉は、夜明けの種明かしで見せるために残す。国民性をからかう言い回しは入れない。
(function(root,factory){if(typeof module!=='undefined'&&module.exports)module.exports=factory();else root.Voice=factory()})(typeof self!=='undefined'?self:this,function(){
'use strict';
// 種類ごとの日本語の意味（種明かしと「通訳」に使う）
const MEANING={contact:'敵だ！',reload:'リロードする',cover:'こっち側は任せろ',shoot_car:'車を撃つ、離れろ',shoot_obj:'あれを撃つ、離れろ',bomb:'爆弾を投げる！',
  move:'行くぞ！',entry:'ここから入るぞ！',clear:'片付いた！',regroup:'離れるな！',horde:'群れが来る！',hurt:'やられた！',concern:'大丈夫か？',heal:'手当てしろ！',
  praise:'ナイス！',ammo:'弾があるぞ！',med:'救急キットがあるぞ！',back:'下がれ！',ok:'了解！',chat:'静かすぎるな……',chat2:'気を抜くな',hello:'よろしく！',
  you_go:'お前なら通れる、そこを行け！',open_door:'扉を開けてくれ！',defend:'ここで食い止める！'};
const K=Object.keys(MEANING);
// 言葉ごとのせりふ（K と同じ順）。reload・cover・shoot_car は役者の候補一覧のせりふがあればそちらを使う
const T={
 en:['Contact!','Reloading!',"I've got this side.",'Shooting the car, get clear!','Shooting it, get clear!','Frag out!','Move, move!','We go in here!','Clear!','Stay close!','Here they come!',"I'm hit!",'You OK?','Patch yourself up!','Nice shot!','Ammo here!','Medkit here!','Fall back!','Copy!','Too quiet...','Stay sharp.',"Hey, I'm new!",'You fit, go through there!','Open the door!','Hold here!'],
 fr:['Contact\u00a0!','Je recharge\u00a0!','Je couvre ce côté.','Je tire sur la voiture, dégagez\u00a0!','Je tire dessus, dégagez\u00a0!','Grenade\u00a0!','On y va\u00a0!','On entre par ici\u00a0!','Dégagé\u00a0!','Restez groupés\u00a0!','Ils arrivent\u00a0!','Je suis touché\u00a0!','Ça va\u00a0?','Soigne-toi\u00a0!','Beau tir\u00a0!','Des munitions ici\u00a0!','Une trousse ici\u00a0!','Repliez-vous\u00a0!','Reçu\u00a0!','Trop calme...','Reste vigilant.','Salut, enchanté\u00a0!','Tu passes, vas-y par là\u00a0!','Ouvre la porte\u00a0!','On tient ici\u00a0!'],
 de:['Kontakt!','Lade nach!','Ich übernehme diese Seite.','Ich schieße aufs Auto, weg da!','Ich schieße drauf, weg da!','Granate!','Los, los!','Hier rein!','Gesichert!','Bleibt zusammen!','Da kommen sie!','Ich bin getroffen!','Alles okay?','Verarzte dich!','Guter Schuss!','Hier ist Munition!','Hier ist ein Medikit!','Zurück!','Verstanden!','Zu ruhig hier...','Bleib wachsam.','Hallo, ich bin neu!','Du passt durch, los da lang!','Mach die Tür auf!','Hier halten wir!'],
 it:['Contatto!','Ricarico!','Copro questo lato.','Sparo alla macchina, via di lì!','Ci sparo, via di lì!','Granata!','Andiamo!','Entriamo da qui!','Libero!','Restate uniti!','Eccoli che arrivano!','Mi hanno colpito!','Tutto bene?','Medicati!','Bel colpo!','Munizioni qui!','Kit medico qui!','Indietro!','Ricevuto!','Troppo silenzio...',"Stai all'erta.",'Ciao, piacere!','Tu ci passi, vai di là!','Apri la porta!','Teniamo qui!'],
 es:['¡Contacto!','¡Recargando!','Yo cubro este lado.','¡Disparo al coche, apártense!','¡Le disparo, apártense!','¡Granada!','¡Vamos, vamos!','¡Entramos por aquí!','¡Despejado!','¡No se separen!','¡Ahí vienen!','¡Me han dado!','¿Estás bien?','¡Cúrate!','¡Buen tiro!','¡Munición aquí!','¡Botiquín aquí!','¡Atrás!','¡Recibido!','Demasiado tranquilo...','Mantente alerta.','¡Hola, mucho gusto!','¡Tú cabes, pasa por ahí!','¡Abre la puerta!','¡Aguantamos aquí!'],
 nl:['Contact!','Herladen!','Ik dek deze kant.','Ik schiet op de auto, wegwezen!','Ik schiet erop, wegwezen!','Granaat!','Gaan, gaan!','Hier naar binnen!','Veilig!','Blijf bij elkaar!','Daar komen ze!','Ik ben geraakt!','Gaat het?','Verbind jezelf!','Mooi schot!','Hier is munitie!','Hier is een EHBO-kit!','Terug!','Begrepen!','Te stil hier...','Blijf alert.','Hoi, ik ben nieuw!','Jij past erdoor, ga daar!','Doe de deur open!','Hier houden we stand!'],
 sv:['Kontakt!','Laddar om!','Jag tar den här sidan.','Jag skjuter på bilen, undan!','Jag skjuter på den, undan!','Granat!','Framåt!','Vi går in här!','Säkrat!','Håll ihop!','Här kommer de!','Jag är träffad!','Är du okej?','Plåstra om dig!','Snyggt skott!','Ammo här!','Förband här!','Backa!','Uppfattat!','För tyst...','Var på din vakt.','Hej, jag är ny!','Du får plats, gå där!','Öppna dörren!','Vi håller här!'],
 no:['Kontakt!','Lader om!','Jeg tar denne siden.','Jeg skyter på bilen, unna!','Jeg skyter på den, unna!','Granat!','Fremover!','Vi går inn her!','Klart!','Hold sammen!','Her kommer de!','Jeg er truffet!','Går det bra?','Bruk førstehjelpen!','Godt skudd!','Ammo her!','Førstehjelp her!','Trekk tilbake!','Oppfattet!','For stille...','Vær på vakt.','Hei, jeg er ny!','Du passer, gå der!','Åpne døra!','Vi holder her!'],
 fi:['Kontakti!','Lataan!','Minä hoidan tämän puolen.','Ammun autoa, pois alta!','Ammun sitä, pois alta!','Kranaatti!','Mennään!','Tästä sisään!','Tyhjä!','Pysykää yhdessä!','Sieltä ne tulevat!','Minuun osui!','Oletko kunnossa?','Paikkaa itsesi!','Hyvä laukaus!','Ammuksia täällä!','Ensiapua täällä!','Perääntykää!','Kuitti!','Liian hiljaista...','Pysy valppaana.','Moi, olen uusi!','Sinä mahdut, mene tuosta!','Avaa ovi!','Pidetään tämä!'],
 pl:['Kontakt!','Przeładowuję!','Biorę tę stronę.','Strzelam w samochód, odsuńcie się!','Strzelam w to, odsuńcie się!','Granat!','Naprzód!','Wchodzimy tędy!','Czysto!','Trzymajcie się razem!','Nadchodzą!','Oberwałem!','Wszystko w porządku?','Opatrz się!','Dobry strzał!','Tu jest amunicja!','Tu jest apteczka!','Wycofać się!','Przyjąłem!','Za cicho...','Bądź czujny.','Cześć, jestem nowy!','Zmieścisz się, idź tędy!','Otwórz drzwi!','Trzymamy się tutaj!'],
 cs:['Kontakt!','Přebíjím!','Beru tuhle stranu.','Střílím na auto, uhněte!','Střílím na to, uhněte!','Granát!','Jdeme!','Jdeme dovnitř tudy!','Čisto!','Držte se spolu!','Jdou sem!','Jsem zasažen!','Jsi v pořádku?','Ošetři se!','Dobrá rána!','Tady je munice!','Tady je lékárnička!','Ustupte!','Rozumím!','Až moc ticho...','Buď ve střehu.','Ahoj, jsem nový!','Vejdeš se tam, jdi tudy!','Otevři dveře!','Tady to udržíme!'],
 ru:['Контакт!','Перезаряжаю!','Эту сторону беру я.','Стреляю по машине, отойдите!','Стреляю по нему, отойдите!','Граната!','Пошли, пошли!','Заходим здесь!','Чисто!','Держитесь вместе!','Идут!','Я ранен!','Ты цел?','Подлатайся!','Отличный выстрел!','Здесь патроны!','Здесь аптечка!','Отходим!','Понял!','Слишком тихо...','Не расслабляйся.','Привет, я новенький!','Ты пролезешь, иди туда!','Открой дверь!','Держим здесь!'],
 fil:['Kalaban!','Nagre-reload!','Ako na sa panig na ito.','Babarilin ko ang kotse, lumayo kayo!','Babarilin ko iyan, lumayo kayo!','Granada!','Tara, bilis!','Dito tayo papasok!','Malinis na!','Huwag maghiwa-hiwalay!','Nandiyan na sila!','Tinamaan ako!','Ayos ka lang?','Gamutin mo ang sugat mo!','Galing ng tira!','May bala dito!','May medkit dito!','Atras!','Sige, kopya!','Masyadong tahimik...','Mag-ingat ka.','Hi, bago ako dito!','Kasya ka, dumaan ka diyan!','Buksan mo ang pinto!','Dito tayo lalaban!'],
 ko:['적 발견!','재장전!','이쪽은 내가 맡는다.','차를 쏜다, 물러나!','저걸 쏜다, 물러나!','수류탄!','가자, 가!','여기로 들어간다!','클리어!','흩어지지 마!','몰려온다!','맞았다!','괜찮아?','치료해!','나이스 샷!','여기 탄약 있다!','여기 구급상자 있다!','물러나!','알았다!','너무 조용해...','긴장 풀지 마.','안녕, 새로 왔어!','넌 지나갈 수 있어, 저리로 가!','문 열어!','여기서 막는다!'],
 zh:['发现敌人！','换弹！','这边交给我。','我打车，快躲开！','我打那个，快躲开！','手雷！','走，走！','从这里进去！','安全！','别散开！','它们来了！','我中招了！','你没事吧？','快治疗！','好枪法！','这里有弹药！','这里有急救包！','后撤！','收到！','太安静了……','别松懈。','你好，我是新来的！','你钻得过去，从那里走！','把门打开！','在这里守住！'],
 hi:['दुश्मन!','रीलोड कर रहा हूँ!','यह तरफ़ मैं संभालूँगा।','गाड़ी पर गोली चला रहा हूँ, हट जाओ!','उस पर गोली चला रहा हूँ, हट जाओ!','ग्रेनेड!','चलो, चलो!','यहाँ से अंदर चलो!','साफ़ है!','साथ रहो!','वे आ रहे हैं!','मुझे लग गई!','ठीक हो?','पट्टी कर लो!','बढ़िया निशाना!','यहाँ गोलियाँ हैं!','यहाँ दवा की किट है!','पीछे हटो!','समझ गया!','बहुत सन्नाटा है...','चौकन्ने रहो।','नमस्ते, मैं नया हूँ!','तुम निकल सकते हो, वहाँ से जाओ!','दरवाज़ा खोलो!','यहीं रोकेंगे!'],
 he:['מגע!','מחליף מחסנית!','את הצד הזה אני לוקח.','יורה על המכונית, תתרחקו!','יורה על זה, תתרחקו!','רימון!','קדימה, קדימה!','נכנסים מפה!','נקי!','תישארו ביחד!','הם באים!','נפגעתי!','אתה בסדר?','תטפל בעצמך!','יריה יפה!','יש פה תחמושת!','יש פה ערכת עזרה ראשונה!','לסגת!','קיבלתי!','שקט מדי...','תישאר ערני.','שלום, אני חדש!','אתה עובר שם, לך!','תפתח את הדלת!','מחזיקים פה!']};
const LANG={en:'英語',fr:'フランス語',de:'ドイツ語',it:'イタリア語',es:'スペイン語',nl:'オランダ語',sv:'スウェーデン語',no:'ノルウェー語',fi:'フィンランド語',pl:'ポーランド語',cs:'チェコ語',ru:'ロシア語',fil:'フィリピノ語',ko:'韓国語',zh:'中国語',hi:'ヒンディー語',he:'ヘブライ語'};
const base=l=>String(l||'').toLowerCase().split('-')[0];
const rtl=l=>/^(he|ar|fa|ur)$/.test(base(l));
// 日本語の言葉から、何をするつもりかを分ける（上から順に当てる）
const RULES=[
 ['bomb',/閃光弾|手榴弾|爆弾を投げる/],['horde',/群れ|数が多い|うじゃうじゃ|足音が多い|きりがない/],
 ['contact',/^ゾンビ、|敵だ|敵、|音！/],['reload',/リロード|弾切れ|弾が少ない|補充/],
 ['hurt',/痛っ|やられた|被弾|かまれた！/],['concern',/しっかりしろ|大丈夫か|動けるか/],
 ['back',/無理するな|下がれ|下がる|下がりながら|後ろへ|離れろ|回収中止|射線から出ろ|伏せ/],['heal',/救急キットを使え/],
 ['med',/救急だ|薬/],['ammo',/弾だ|弾がある|弾をやる|弾を持って|弾を取って/],
 ['clear',/片付いた|クリア|安全|制圧|取った|しのいだ|よし$|確保|開いた|仕留めた/],
 ['praise',/ナイス|助かっ|助かる|いいぞ|やるな|すごい|その調子|見たか|吹っ飛んだ|ははっ|やめられない|いい判断|いい物|ついてる|使えそう|頼りになる/],
 ['open_door',/扉を開けて/],['you_go',/ここを通って|お前なら|通れる/],
 ['entry',/入れそう|開きそう|突入口|先に入る|中を片付ける/],
 ['defend',/迎え撃つ|食い止める|守る|渡さない/],
 ['cover',/任せろ|見張る|見てる|見る|見て|援護|カバー|押さえ|穴は俺|ドア警戒|確認/],
 ['regroup',/離れるな|固まれ|集まれ|置いていく|どこだ|組もう|組むぞ|1人で/],
 ['move',/行く|行こう|続く|追いかけ|進も|進む|突っ込|押し上げ|攻める|前進|走る|帰る|取りに|追いつ|片付ける|夜は長い/],
 ['hello',/よろしく/],['ok',/./]];
let CHAT=null;
function classify(ja){const s=String(ja||'');if(CHAT){if(CHAT.a.has(s))return 'chat';if(CHAT.b.has(s))return 'chat2'}for(const[k,re]of RULES)if(re.test(s))return k;return 'ok'}
function setChat(pairs){CHAT={a:new Set(pairs.map(p=>p[0])),b:new Set(pairs.map(p=>p[1]))}}
// 話す人（役者）の言葉で、その種類のせりふ。役者の候補一覧にせりふがあればそれを使う
function line(actor,intent){const L=base(actor&&actor.lang),own=actor&&actor.lines&&actor.lines[intent];if(own)return own;const t=T[L];const i=K.indexOf(intent);return t&&i>=0?t[i]:MEANING[intent]||''}
return {MEANING,K,T,LANG,classify,setChat,line,rtl,base,langName:l=>LANG[base(l)]||l};
});
