import { analyze, axes } from './analysis.js';
import { el, inspectReport } from './ui.js';

const settingsKey = 'stigma-prototype-settings-v1';

function requireValue(condition,message) {
  if (!condition) throw new Error(message);
}

function finite(value,min,max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function validateSettings(candidate, defaults) {
  requireValue(finite(candidate.speed,30,900) && finite(candidate.regionSize,60,480) && finite(candidate.reach,28,90),'移動速度、区画サイズ、調べる距離を確認してください。');
  const { day, costs, triggers, analysis, animals, npcs } = candidate;
  requireValue(Number.isInteger(day.budget) && finite(day.budget,1,80)
    && finite(day.start,0,1438) && finite(day.end,day.start+1,1439)
    && day.phases.length > 0 && day.phases.every(([at,name],index) =>
      finite(at,0,1439) && typeof name === 'string' && (!index || at > day.phases[index-1][0])), '一日の設定を確認してください。');
  requireValue(Object.keys(defaults.costs).every(id => finite(costs[id],1,80) && Number.isInteger(costs[id])), '行動コストは1〜80の整数です。');
  const { rain, revisit } = triggers;
  requireValue(finite(rain.after,0,80) && finite(rain.guaranteedAfter,rain.after,81) && finite(rain.chance,0,1)
    && [1,2,3].includes(rain.strength),'天候イベントの条件を確認してください。');
  requireValue(finite(revisit.after,0,80) && finite(revisit.priorCompletions,1,80)
    && Object.hasOwn(defaults.costs,revisit.priorEvent) && Object.hasOwn(defaults.costs,revisit.fallbackEvent),
    '行動履歴イベントの条件を確認してください。');
  const ids = new Set(axes.flatMap(axis=>axis.components.map(component=>component.id)));
  const codeValid = code => typeof code === 'string' && /^A[123]-N[123]-S[12]-E[12]$/.test(code);
  requireValue(finite(analysis.prior,-10,10) && finite(analysis.temperature,0.2,10)
    && finite(analysis.fitPower,0.2,4) && finite(analysis.minimumOpportunities,1,80), '評価の初期値・正規化設定を確認してください。');
  requireValue(Object.entries(analysis.componentPriors ?? {}).every(([id,value]) => ids.has(id) && finite(value,-10,10)), '成分別の初期値を確認してください。');
  requireValue(Object.values(analysis.connections).every(rule => typeof rule.enabled === 'boolean'
    && Object.entries(rule.targets).every(([id, weight]) => ids.has(id) && finite(weight,-10,10))), '評価の接続先・重みを確認してください。');
  requireValue(Object.entries(animals).every(([code,name]) => codeValid(code) && typeof name === 'string'), '動物対応のAAコードを確認してください。');
  requireValue(Array.isArray(npcs) && npcs.every(npc => typeof npc.name === 'string' && typeof npc.faculty === 'string'
    && codeValid(npc.code) && npc.profile.length === 10 && npc.profile.every(value => finite(value,0,1))
    && [[0,3],[3,6],[6,8],[8,10]].every(([start,end]) =>
      Math.abs(npc.profile.slice(start,end).reduce((sum,value)=>sum+value,0)-1) < 0.01)),
    'NPCの特徴量は10成分で、各軸の合計を1にしてください。');
}

export function readSettings(defaults) {
  try {
    const serialized=localStorage.getItem(settingsKey);
    if (serialized) {
      const parsed=JSON.parse(serialized);
      validateSettings(parsed,defaults);
      return parsed;
    }
  } catch { /* Use the bundled defaults when storage is unavailable or stale. */ }
  return structuredClone(defaults);
}

function download(name,value) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{ type:'application/json' }));
  const link = document.createElement('a');
  link.href=url;
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function setupDebug(defaults,getDay,getSettings,setSettings,onOpen) {
  let imported = null;
  const dialog=el('debug');
  const input=el('config-edit');
  const message=text=>{ el('debug-message').textContent=text; };
  const render=()=>{
    const log=imported ?? getDay();
    inspectReport(log,analyze(log,getSettings()),Boolean(imported));
  };
  function apply(next) {
    validateSettings(next,defaults);
    setSettings(next);
    input.value=JSON.stringify(next,null,2);
    let storageMessage='このブラウザに保存しました。';
    try { localStorage.setItem(settingsKey,JSON.stringify(next)); }
    catch { storageMessage='設定JSONを保存して次回読み込めます。'; }
    render();
    message(`同じログで再計算しました。行動枠・時刻・区画サイズは次の日から反映されます。${storageMessage}`);
  }
  async function loadFile(id,handle) {
    const control=el(id);
    try {
      if (control.files[0]) handle(JSON.parse(await control.files[0].text()));
    } catch (error) { message(`読み込めませんでした。 ${error.message}`); }
    finally { control.value=''; }
  }

  el('open-debug').addEventListener('click',()=>{
    onOpen();
    input.value=JSON.stringify(getSettings(),null,2);
    message('');
    render();
    dialog.showModal();
  });
  el('close-debug').addEventListener('click',()=>dialog.close());
  el('apply-config').addEventListener('click',()=>{
    try { apply(JSON.parse(input.value)); }
    catch (error) { message(`設定を適用できませんでした。 ${error.message}`); }
  });
  el('reset-config').addEventListener('click',()=>apply(structuredClone(defaults)));
  el('save-log').addEventListener('click',()=>download('STIGMA-play-log.json',imported ?? getDay()));
  el('save-config').addEventListener('click',()=>download('STIGMA-settings.json',getSettings()));
  el('use-current').addEventListener('click',()=>{ imported=null; render(); message('今回のログを表示しています。'); });
  el('load-config').addEventListener('change',()=>loadFile('load-config',apply));
  el('load-log').addEventListener('change',()=>loadFile('load-log',candidate=>{
    requireValue(candidate.version===1 && Array.isArray(candidate.route) && candidate.route.length > 0
      && Array.isArray(candidate.timeline) && Array.isArray(candidate.sessions) && Array.isArray(candidate.preferences)
      && Array.isArray(candidate.visits) && finite(candidate.spatial?.regionSize,1,960)
      && finite(candidate.spatial?.totalRegions,1,1000) && Number.isFinite(candidate.distance),'プロトタイプ1号で保存したログを選んでください。');
    const report=analyze(candidate,getSettings());
    imported=candidate;
    inspectReport(imported,report,true);
    message('保存したログを読み込み、現在の設定で再計算しました。');
  }));
}
