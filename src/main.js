import { config } from './config.js';
import { world, places, events } from './data.js';
import { newDay, record, recordVisit, recordMovement } from './log.js';
import { analyze } from './analysis.js';
import { canStand, findPlace, drawWorld } from './world.js';
import { el, escapeHtml, gameClock, showResults } from './ui.js';
import { setupDebug, readSettings } from './debug.js';

let settings = readSettings(config);
let day, point, currentPlace, active, ended, weather, history, frameTime;
let pending = new Map();
const keys = new Set();
const eventDialog = el('event');
const canvas = el('map');
const ctx = canvas.getContext('2d');
const movement = { w:[0,-1], a:[-1,0], s:[0,1], d:[1,0], arrowup:[0,-1], arrowleft:[-1,0], arrowdown:[0,1], arrowright:[1,0] };
const mode = { adopt:'提案に沿って変えた。', keep:'提案を聞いて、最初の選択を維持した。' };

function resetDay() {
  point = { ...world.start };
  currentPlace = findPlace(point);
  active = null;
  ended = false;
  weather = history = false;
  pending = new Map();
  keys.clear();
  day = newDay(point,settings.regionSize,Math.ceil(world.width/settings.regionSize)*Math.ceil(world.height/settings.regionSize));
  day.used = 0;
  day.calendar = structuredClone(settings.day);
  recordVisit(day,currentPlace);
  el('results').hidden = true;
  el('results').replaceChildren();
  el('play').hidden = false;
  updateHud();
  el('prompt').querySelector('button')?.focus();
}

function nearbyPlace() {
  return places.find(place => Math.hypot(point.x-place.x,point.y-place.y) <= settings.reach);
}

function available() {
  if (weather === 'ready') return { id:'rain', place:nearbyPlace() ?? currentPlace };
  if (history === 'ready') return { id:'revisit',place:nearbyPlace() ?? currentPlace };
  const place = nearbyPlace();
  return place ? { id:place.id, place } : null;
}

function updateHud() {
  const time = gameClock(day.used,day.calendar);
  el('clock').textContent = time.clock;
  el('phase').textContent = time.phase;
  el('day-progress').value = day.used;
  el('day-progress').max = day.calendar.budget;
  el('where').textContent = currentPlace?.name ?? '通り';
  const next = available();
  const label = next?.id === 'rain' ? '通りの様子を見る' : next?.id === 'revisit' ? 'さっきのことを振り返る'
    : next ? `${next.place.name}で過ごす` : '施設や掲示板に近づいて調べる';
  const prompt = el('prompt');
  const key = next?.id ?? 'walk';
  if (prompt.dataset.state === key) return;
  prompt.dataset.state = key;
  prompt.replaceChildren();
  if (!next) { prompt.textContent = label; return; }
  const button = document.createElement('button');
  button.className = 'map-action';
  button.innerHTML = `<kbd>E</kbd> ${escapeHtml(label)}`;
  button.addEventListener('click',interact);
  prompt.append(button);
}

function movePlayer(dt) {
  let dx=0,dy=0;
  for (const [name,[x,y]] of Object.entries(movement)) {
    if (keys.has(name)) { dx+=x; dy+=y; }
  }
  dx = Math.sign(dx);
  dy = Math.sign(dy);
  const length=Math.hypot(dx,dy);
  if (!length) return;
  const distance = settings.speed * dt / length;
  const before = { ...point };
  const steps = Math.max(1,Math.ceil(distance / 6));
  for (let step=0;step<steps;step++) {
    const x = point.x + dx*distance/steps;
    const y = point.y + dy*distance/steps;
    if (canStand(x,point.y)) point.x=x;
    if (canStand(point.x,y)) point.y=y;
  }
  if (point.x === before.x && point.y === before.y) return;
  recordMovement(day,before,point,day.spatial.regionSize);
  const place = findPlace(point);
  if (place && place !== currentPlace) recordVisit(day,place);
  currentPlace = place;
  updateHud();
}

function tick(time) {
  const dt = Math.min((time-(frameTime ?? time))/1000,.035);
  frameTime = time;
  if (!ended && !active && !el('debug').open) movePlayer(dt);
  if (!ended) drawWorld(ctx,point,time,day.used/day.calendar.budget,nearbyPlace());
  requestAnimationFrame(tick);
}

function closeEvent() {
  active = null;
  eventDialog.close();
  keys.clear();
}

function interact() {
  if (active || ended || el('debug').open) return;
  const next = available();
  if (!next) return;
  if (next.id === 'rain' || next.id === 'revisit') { startEvent(next.id,next.place); return; }
  active = { menu:true, place:next.place };
  keys.clear();
  eventDialog.showModal();
  const previous = pending.get(next.place.id);
  renderEvent(next.place.name,'この場所でできることを選ぶ。',[
    [previous ? '前の検討を再開する' : events[next.id].title,()=>startEvent(next.id,next.place)],
    ['この場所でひと息つく',()=>startEvent('common',next.place)],
    ['外に戻る',closeEvent,'quiet'],
  ]);
}

function renderEvent(title, description, actions, extra = '') {
  const body = el('event-body');
  body.innerHTML = `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(description)}</p>${extra}<div class="event-actions"></div>`;
  const menu = body.querySelector('.event-actions');
  for (const [label,run,style] of actions) {
    const button = document.createElement('button');
    button.textContent = label;
    if (style) button.className = style;
    button.addEventListener('click',run);
    menu.append(button);
  }
  body.setAttribute('aria-label',title);
  menu.querySelector('button')?.focus({ preventScroll:true });
}

function note(action,label,extra = {}) {
  return record(day,'action',{ event:active.id,session:active.session.id,place:active.place?.id ?? null,action,label,...extra });
}

function startEvent(id, place) {
  const resumed = pending.get(id);
  if (resumed) pending.delete(id);
  const definition=events[id];
  const session = resumed?.session ?? {
    id:day.sessions.length + 1, event:id, trigger:definition.trigger, place:place?.id ?? null,
    title:definition.title, start:day.used, category:definition.category,
  };
  if (!resumed) day.sessions.push(session);
  active = resumed ?? { id,place,session,selected:null, inspected:new Set(), consulted:false, suggested:null,
    initial:null, moves:0, leaves:[false,false,false] };
  if (id === 'rain') active.stimulus ??= settings.triggers.rain.strength;
  keys.clear();
  if (!eventDialog.open) eventDialog.showModal();
  if (resumed) {
    const interruptedAt = day.timeline.findLast(item => item.kind === 'interrupt' && item.session === session.id)?.sequence ?? 0;
    const workedElsewhere = day.timeline.some(item => item.sequence > interruptedAt
      && item.kind === 'complete' && item.session !== session.id);
    note('resume','検討を再開した',{ measurements:workedElsewhere ? { m39:1 } : undefined });
  } else {
    record(day,'trigger',{ event:id, trigger:definition.trigger, place:session.place, session:session.id,
      label:definition.title, format:definition.format, context:{ stimulus:active.stimulus ?? null,
        priorEvent:id === 'revisit' ? day.timeline.findLast(item => item.kind === 'complete')?.event : undefined } });
    if (place?.hidden) record(day,'stop',{ place:place.id,label:'路地の掲示板を調べた。' });
  }
  presentEvent();
}

function presentEvent() {
  const definition=events[active.id];
  if (definition.format === 'shop') { presentShop(); return; }
  if (definition.format === 'rain') { presentRain(); return; }
  if (definition.format === 'direct') { presentPark(); return; }
  renderEvent(definition.title,definition.text,definition.choices.map(([button,label,metric,category],index) => [
    button, () => {
      const measures={};
      if (active.id === 'alley') Object.assign(measures,{ m23:Number(metric==='m23'),m24:Number(metric==='m24') });
      if (active.id === 'plaza') measures.m20=Number(metric==='m20');
      note('choice',label,{ measurements:measures, context:active.id === 'alley'
        ? { offered:['unknown','known'], selection:metric==='m23'?'unknown':'known', basis:'scenario' } : undefined });
      complete(label,category ?? definition.category,index);
    },
  ]));
}

function presentShop() {
  const definition = events[active.id];
  const selected = definition.goods[active.selected];
  const suggestion = active.consulted ? definition.goods[active.suggested] : null;
  const goods = definition.goods.map(([name,kind],index) =>
    `<button type="button" class="good" data-product="${index}" aria-pressed="${index===active.selected}">
      <span class="product-mark product-${escapeHtml(active.id)} swatch-${index}" aria-hidden="true"></span>
      <strong>${escapeHtml(name)}</strong><small>${escapeHtml(kind)}</small></button>`).join('');
  const detail = active.detail !== undefined ? `<p class="event-note">${escapeHtml(definition.goods[active.detail][2])}</p>` : '';
  const proposal = suggestion ? `<p class="event-note">店員の候補は「${escapeHtml(suggestion[0])}」です。</p>` : '';
  const actions = [];
  if (selected) {
    actions.push([active.id === 'cafe' ? '注文する' : '購入する', buy]);
    actions.push(['詳細を見る', () => {
      const again = active.inspected.has(active.selected);
      active.inspected.add(active.selected);
      active.detail = active.selected;
      note('inspect',again?'詳細をもう一度確認した。':'商品の詳細を確認した。',{ product:active.selected, repeated:again });
      if (again) active.rechecked = true;
      presentShop();
      el('event-body').querySelectorAll('.event-actions button')[1].focus();
    },'quiet']);
  }
  if (!active.consulted) actions.push(['店員に相談する',()=>{
    active.consulted = true;
    active.initial = active.selected;
    // Offer a different choice when the player has already selected something.
    active.suggested = active.selected === null ? 0 : (active.selected + 1) % definition.goods.length;
    note('consult','店員に相談し、提案を聞いた。',{ context:{ prior:active.initial, suggested:active.suggested } });
    presentShop();
  },'quiet']);
  actions.push(['購入せずに外へ出る',pauseShop,'quiet']);
  renderEvent(definition.title,definition.text,actions,`<div class="goods">${goods}</div>${detail}${proposal}`);
  for (const button of el('event-body').querySelectorAll('[data-product]')) {
    button.addEventListener('click',()=>{
      const index=Number(button.dataset.product);
      const previous=active.selected;
      active.selected=index;
      active.detail=undefined;
      const comparing = previous !== null && previous !== index;
      note(comparing?'compare':'select',comparing?'別の商品も手に取った。':'商品を手に取った。',{ product:index,previous });
      presentShop();
      el('event-body').querySelector(`[data-product="${index}"]`).focus();
    });
  }
  if (!selected) el('event-body').querySelector('[data-product]').focus();
}

function shopMeasures(interrupted) {
  const data = { m17:Number(active.consulted),m35:Number(active.consulted),m38:Number(interrupted) };
  if (active.selected !== null || active.inspected.size) data.m32 = Math.min(active.inspected.size,2)/2;
  if (active.inspected.size) data.m33 = Number(Boolean(active.rechecked));
  const observedProposal = !interrupted && active.initial !== null && active.suggested !== null;
  if (observedProposal) {
    data.m15 = Number(active.selected === active.initial);
    data.m16 = Number(active.selected === active.suggested);
  }
  return data;
}

function buy() {
  const [name,kind] = events[active.id].goods[active.selected];
  const measurements = shopMeasures(false);
  const evidence = measurements.m16 ? mode.adopt : measurements.m15 ? mode.keep : '店頭で選択を確定した。';
  note('decision',evidence,{ measurements,evidence,context:{ prior:active.initial,suggested:active.suggested,final:active.selected } });
  const save = (id,label) => day.preferences.push({ id,label,session:active.session.id,clock:day.used });
  if (active.id === 'clothes') { save('P01',kind); save('P02','無地'); }
  if (active.id === 'book') save('P05',kind);
  if (active.id === 'cafe') save(kind === '食事' ? 'P03' : 'P04',name);
  else save('P06',name);
  complete(`${name}を${active.id === 'cafe'?'注文した。':'購入した。'}`,events[active.id].category,0);
}

function pauseShop() {
  note('pause','購入を見送り、検討を中断した。',{ measurements:shopMeasures(true) });
  record(day,'interrupt',{ event:active.id,session:active.session.id,place:active.place.id, label:`${active.place.name}を購入せずに出た。` });
  pending.set(active.id,active);
  consume(active.id);
}

function presentRain() {
  const definition = events.rain;
  if (!active.plan) {
    renderEvent('空模様が変わる前に','このあとこの辺りで過ごすなら、まず何をする？',[
      ['辺りを散歩する',()=>setPlan('散歩')],
      ['外で少し休む',()=>setPlan('休憩')],
      ['予定を決めずにいる',()=>setPlan('なし'),'quiet'],
    ]);
    return;
  }
  const plan = active.plan;
  const strength = active.stimulus;
  const text = strength === 1 ? definition.text : strength === 2 ? '石畳が濡れるほどの雨が降り始めた。' : '大きな雨音とともに、強い雨が降り始めた。';
  const actions = [
    [plan === 'なし'?'通りでそのまま過ごす':`${plan}を続ける`,()=>resolveRain(false,true,false)],
    [plan === 'なし'?'雨を確かめてからその場に戻る':`雨を確かめてから${plan}に戻る`,()=>resolveRain(true,true,false)],
    ['屋根の下へ移動する',()=>resolveRain(true,false,plan !== 'なし')],
  ];
  renderEvent(definition.title,text,actions);
}

function setPlan(plan) {
  active.plan=plan;
  note('plan',plan==='なし'?'予定を決めずにいた。':`${plan}をすることにした。`,{ context:{ plan } });
  presentRain();
}

function resolveRain(reacted,continued,changed) {
  const stimulus=active.stimulus;
  const plan=active.plan;
  const measurements = {};
  if (stimulus === 1) measurements.m08=Number(reacted);
  if (plan !== 'なし') {
    measurements.m01=Number(continued);
    measurements.m04=Number(changed);
    measurements.m11=Number(continued);
  }
  const label = continued
    ? `${reacted?'雨を確かめてから':''}${plan==='なし'?'通りで過ごした':`${plan}を続けた`}。`
    : '雨を受けて、屋根の下で過ごすことにした。';
  note('weather',label,{ stimulus,measurements,context:{ plan,reacted,continued,changed } });
  complete(label,events.rain.category,0);
}

function presentPark() {
  const extra = `<div class="leaves">${active.leaves.map((swept,index) => `<button aria-label="落ち葉 ${index+1}" data-leaf="${index}" ${swept?'disabled':''}>${swept?'·':'◆'}</button>`).join('')}</div>`;
  renderEvent(events.park.title,events.park.text,[
    ['公園で過ごし終える',()=>complete(active.moves ? `ベンチのそばで落ち葉を${active.moves}枚動かした。` : '公園のベンチのそばで過ごした。',events.park.category,0)],
  ],extra);
  for (const button of el('event-body').querySelectorAll('[data-leaf]')) button.addEventListener('click',()=>{
    active.leaves[Number(button.dataset.leaf)] = true;
    active.moves++;
    note('leaf','落ち葉を動かした。');
    presentPark();
    el('event-body').querySelector('[data-leaf]:enabled')?.focus();
  });
}

function complete(label,category,choice) {
  const { id,place,session } = active;
  const trigger=events[id].trigger;
  record(day,'complete',{ event:id, session:session.id, trigger, place:place?.id ?? null,
    location:place?.name ?? '通り', category,activity:`${id}:${choice}`,label });
  if (id==='rain') weather='used';
  if (id==='revisit') history='used';
  consume(id);
}

function consume(id) {
  day.used = Math.min(day.calendar.budget,day.used+settings.costs[id]);
  closeEvent();
  if (day.used >= day.calendar.budget) {
    ended = true;
    showResults(day,analyze(day,settings),settings,resetDay);
    return;
  }
  const rain=settings.triggers.rain;
  if (!weather && day.used >= rain.after &&
      (day.used >= rain.guaranteedAfter || Math.random() < rain.chance)) weather='ready';
  const revisit=settings.triggers.revisit;
  const completed=day.timeline.filter(item => item.kind==='complete');
  const hasPrior=completed.some(item=>item.event===revisit.priorEvent);
  const fallback=completed.filter(item=>item.event===revisit.fallbackEvent).length>=revisit.priorCompletions;
  if (!history && day.used>=revisit.after && (hasPrior || fallback)) history='ready';
  updateHud();
}

window.addEventListener('keydown',event=>{
  const name=event.key.toLowerCase();
  if (active || ended || el('debug').open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (name in movement) { event.preventDefault(); keys.add(name); }
  if (name==='e' && !event.repeat) { event.preventDefault(); interact(); }
});
window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
eventDialog.addEventListener('cancel',event=>{
  event.preventDefault();
  if (active?.menu) closeEvent();
  else if (active && events[active.id].format==='shop') pauseShop();
});

setupDebug(config,()=>day,()=>settings,(next)=>{
  settings=next;
  if (ended) showResults(day,analyze(day,settings),settings,resetDay);
},()=>keys.clear());
resetDay();
requestAnimationFrame(tick);
