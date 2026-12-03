export const world = { width: 960, height: 540, start: { x: 158, y: 350 } };

export const places = [
  { id:'home', name:'自宅', icon:'家', x:156, y:354, lot:[65,302,185,165], building:[90,367,135,81], color:'#bf785a' },
  { id:'book', name:'書店', icon:'本', x:157, y:174, lot:[65,69,185,139], building:[87,92,140,68], color:'#7b7397' },
  { id:'cafe', name:'カフェ', icon:'茶', x:435, y:174, lot:[341,69,187,139], building:[364,92,140,68], color:'#c18751' },
  { id:'clothes', name:'服屋', icon:'服', x:701, y:174, lot:[602,69,199,139], building:[629,92,144,68], color:'#63888e' },
  { id:'plaza', name:'広場', icon:'広', x:437, y:357, lot:[340,302,195,165], color:'#a18d60' },
  { id:'park', name:'公園', icon:'緑', x:713, y:357, lot:[600,302,212,165], color:'#648c63' },
  { id:'alley', name:'路地の掲示板', icon:'？', x:875, y:259, lot:[825,220,105,86], hidden:true, color:'#63827c' },
];

export const obstacles = [
  ...places.filter(place => place.building).map(place => place.building),
  [678,396,80,25], [412,399,53,35], [850,310,45,120],
];

export const events = {
  home: { trigger:'place', format:'choice', title:'玄関先のひと息', text:'窓から通りが見える。今日はどんなふうに始めよう。', category:'休息',
    choices:[['窓を開けて空気を入れる','窓を開け、街の音を聞いた。'],['椅子に座って休む','玄関先で少し休んだ。']] },
  book: { trigger:'place', format:'shop', title:'街角の書店', text:'小さな書棚に、今日手に取れる本が並んでいる。', category:'読書',
    goods:[['小さな庭の図鑑','園芸','定番の薄い図鑑。庭の植物を紹介する。'],['夜空の地図','天文学','星を見つけるための案内書。'],['街の昔話','郷土史','聞き書きで集めた街の物語。']] },
  cafe: { trigger:'place', format:'shop', title:'カフェで一休み', text:'カウンターにメニューがある。気になる品を見てみよう。', category:'飲食',
    goods:[['トースト','食事','バターを添えた焼きたてのトースト。'],['ブレンドコーヒー','飲料','香ばしい中煎りのコーヒー。'],['レモンソーダ','飲料','柑橘の香りがする炭酸飲料。']] },
  clothes: { trigger:'place', format:'shop', title:'服屋の試着台', text:'同じ形のシャツが三色並んでいる。', category:'買い物',
    goods:[['赤いシャツ','赤','綿のシャツ。ゆったりした無地のデザイン。'],['青いシャツ','青','綿のシャツ。ゆったりした無地のデザイン。'],['緑のシャツ','緑','綿のシャツ。ゆったりした無地のデザイン。']] },
  plaza: { trigger:'place', format:'choice', title:'広場で準備中', text:'掲示板の前で係の人が、飾りつけを手伝ってくれる人を探している。', category:'交流',
    choices:[['一緒に飾りを並べる','広場の係の人と飾りを並べた。','m20'],['一人で掲示を見る','広場で掲示を見た。']] },
  park: { trigger:'place', format:'direct', title:'ベンチのそばにて', text:'ベンチに落ち葉が三枚。気になる葉をクリックして動かせる。', category:'散策' },
  alley: { trigger:'place', format:'choice', title:'路地で見つけた地図', text:'掲示板に、見慣れた並木道と、まだ歩いたことのない小径の記録がある。', category:'調査',
    choices:[['未知の小径の記録を読む','路地で小径の記録を読んだ。','m23'],['知っている並木道の記録を読む','路地で並木道の記録を読んだ。','m24']] },
  common: { trigger:'place', format:'choice', repeat:true, title:'この場所で過ごす', text:'ここで少し時間を使える。', category:'休息',
    choices:[['その場でしばらく休む','ここでしばらく休んだ。'],['周りの様子を眺める','辺りの様子を眺めた。',null,'観察']] },
  rain: { trigger:'random', format:'rain', title:'通りに落ちる雨粒', text:'雨粒が石畳を打ちはじめた。続ける予定があれば、この場で決められる。', category:'天候' },
  revisit: { trigger:'history', format:'choice', title:'さっきのことを思い出す', text:'以前の立ち寄りを思い出した。記録を見返しても、そのまま過ごしてもいい。', category:'回顧',
    choices:[['さっきの記録を見返す','以前の出来事を振り返った。'],['今いる場所で過ごす','今いる場所でひと息ついた。']] },
};
