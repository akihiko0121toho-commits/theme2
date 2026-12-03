export const axes = [
  { id:'A', title:'適応戦略', description:'状況の変化に対する関わり方', names:['目標主導型','切替適応型','環境反応型'] },
  { id:'N', title:'神経反応スケール', description:'ゲーム内の環境刺激に対する行動', names:['高反応型','中間型','低反応型'] },
  { id:'S', title:'社会行動スタイル', description:'自分の判断や他者の提案を参照する傾向', names:['自己同期型','社会同期型'] },
  { id:'E', title:'エネルギー戦略', description:'未知の探索と、既知の活動の反復', names:['探索型','保存型'] },
].map(axis => ({ ...axis, components:axis.names.map((name,index) => ({ id:axis.id + (index + 1), name })) }));

const metrics = [
  ['M01','総移動距離','logged'], ['M02','探索範囲','simple'], ['M03','新規エリア探索','missing'],
  ['M05','移動経路の複雑さ','missing'], ['M06','立ち寄り','simple'],
  ['M12','活動の多様性','logged'], ['M13','活動の集中度','logged'], ['M14','活動の反復性','simple'],
  ['M15','活動の切り替え頻度','logged'], ['M16','活動の継続性','logged'], ['M19','行動の順序','logged'],
  ['m01','目標の維持','simple'], ['m04','目標の変更','simple'],
  ['m08','弱い刺激への反応','simple'], ['m09','刺激への反応閾値','missing'], ['m11','刺激下での活動継続','simple'],
  ['m15','自己判断の維持','simple'], ['m16','他者の提案の受容','simple'], ['m17','意見の参照','simple'],
  ['m18','集団規範への対応','missing'], ['m20','共同活動への参加','simple'],
  ['m23','未知の選択','simple'], ['m24','既知の選択','simple'], ['m26','リスクの受容','missing'], ['m27','確実性の優先','missing'],
  ['m32','情報確認の深さ','simple'], ['m33','同一情報の再確認','simple'], ['m35','他者への相談','simple'],
  ['m38','意思決定の中断','simple'], ['m39','意思決定の再開','simple'], ['m40','選択過程の順序','logged'],
];

function measure(day) {
  const measurements = Object.fromEntries(metrics.map(([id, label, status]) =>
    [id, { id,label,status,opportunities:0,count:0,value:null,evidence:[], contexts:[] }]));
  const put = (id, opportunities, count, value, evidence = [], contexts = []) => {
    Object.assign(measurements[id], { opportunities,count,value:opportunities ? value : null,evidence,contexts });
  };

  const spatialEnabled = day.route.length > 1;
  const regions = new Set(day.route.map(point => point.region ?? [
    Math.floor(point.x / day.spatial.regionSize),Math.floor(point.y / day.spatial.regionSize),
  ].join(',')));
  put('M01', spatialEnabled ? 1 : 0, day.route.length - 1, Math.round(day.distance));
  if (spatialEnabled) {
    put('M02', 1, regions.size, regions.size / day.spatial.totalRegions,
      [{ id:'regions', text:`街の ${regions.size} 区画を歩いた。` }]);
  }
  const stops = day.timeline.filter(item => item.kind === 'stop');
  put('M06', day.visits.length, stops.length, stops.length);
  const activities = day.timeline.filter(item => item.kind === 'complete');
  const activityCounts = new Map();
  const repeats = [];
  let switches = 0;
  let streak = 0;
  let longest = 0;
  activities.forEach((activity, index) => {
    const previous = activities[index - 1];
    if (index && previous.category !== activity.category) switches++;
    streak = previous?.event === activity.event && previous?.place === activity.place ? streak + 1 : 1;
    longest = Math.max(longest,streak);
    activityCounts.set(activity.category,(activityCounts.get(activity.category) ?? 0) + 1);
    if (activities.slice(0,index).some(item => item.activity === activity.activity && item.place === activity.place)
        && activity.trigger === 'place') repeats.push({ id:activity.sequence, text:`${activity.location}で同じ活動をもう一度選んだ。` });
  });
  const total = activities.length;
  const repeatOpportunities = activities.slice(1).filter(item => item.trigger === 'place').length;
  put('M12',total,activityCounts.size,activityCounts.size);
  put('M13',total,total,total ? [...activityCounts.values()].reduce((sum,count) => sum + (count / total) ** 2,0) : 0);
  put('M14',repeatOpportunities,repeats.length,repeatOpportunities ? repeats.length / repeatOpportunities : 0,repeats);
  put('M15',Math.max(0,total - 1),switches,total > 1 ? switches / (total - 1) : 0);
  put('M16',total,longest,longest);
  put('M19',total,total,activities.map(item => item.sequence));

  const samples = day.timeline.filter(item => item.measurements);
  for (const [id] of metrics.filter(([id]) => id.startsWith('m') && id !== 'm40' && id !== 'm09')) {
    const opportunities = samples.filter(item => Object.hasOwn(item.measurements,id));
    const acts = opportunities.filter(item => item.measurements[id] > 0);
    const value = opportunities.length ? opportunities.reduce((sum,item) => sum + item.measurements[id],0) / opportunities.length : 0;
    put(id,opportunities.length,acts.length,value,
      acts.map(item => ({ id:item.sequence,text:item.evidence ?? item.label })),opportunities.map(item => item.sequence));
  }
  const process = day.timeline.filter(item => item.kind === 'action');
  put('m40',day.sessions.length,process.length,process.map(item => item.sequence));
  return measurements;
}

export function analyze(day, settings) {
  const inputs = measure(day);
  const axisResults = axes.map(axis => {
    const contributions = [];
    const counts = new Set();
    const scores = axis.components.map(component => {
      let score = settings.analysis.componentPriors?.[component.id] ?? settings.analysis.prior;
      for (const [inputId, rule] of Object.entries(settings.analysis.connections)) {
        const input = inputs[inputId];
        const weight = rule.targets[component.id];
        if (!rule.enabled || typeof input?.value !== 'number' || !weight) continue;
        let evidence = input.evidence;
        let strength = input.value;
        let contexts = input.contexts;
        // A weak stimulus offers no evidence for the medium- or high-threshold components.
        if (inputId === 'm11' && ['N2','N3'].includes(component.id)) {
          const intensity = component.id === 'N3' ? 3 : 2;
          const matching = day.timeline.filter(item => contexts.includes(item.sequence) && item.stimulus === intensity);
          if (!matching.length) continue;
          contexts = matching.map(item => item.sequence);
          evidence = evidence.filter(item => contexts.includes(item.id));
          strength = evidence.length / matching.length;
        }
        const contextKeys = contexts.length ? contexts : [inputId];
        contextKeys.forEach(key => counts.add(key));
        const delta = strength * weight;
        score += delta;
        if (delta) contributions.push({ inputId,component:component.id,weight,delta,evidence });
      }
      return { ...component, score };
    });
    const max = Math.max(...scores.map(component => component.score));
    const exponentials = scores.map(component => Math.exp((component.score - max) / settings.analysis.temperature));
    const sum = exponentials.reduce((a,b) => a+b,0);
    const components = scores.map((component,index) => ({ ...component, share:exponentials[index] / sum }));
    const sorted = [...components].sort((a,b) => b.share - a.share);
    const leader = sorted[0].share - sorted[1].share > 1e-8 ? sorted[0] : null;
    return { ...axis, components, leader, observations:counts.size, contributions };
  });
  let combinations = [{ code:'',fit:1 }];
  for (const axis of axisResults) {
    combinations = combinations.flatMap(row => axis.components.map(component => ({
      code:[row.code,component.id].filter(Boolean).join('-'),
      fit:row.fit * component.share ** settings.analysis.fitPower,
    })));
  }
  const totalFit = combinations.reduce((sum,row) => sum + row.fit,0);
  combinations.forEach(row => { row.fit /= totalFit; });
  combinations.sort((a,b) => b.fit - a.fit);
  const top = combinations[0];
  const tied = combinations.filter(row => Math.abs(row.fit - top.fit) < 1e-9);
  const code = tied.length === 1 ? top.code : axisResults.map(axis => axis.leader?.id ?? `${axis.id}?`).join('-');
  const animal = tied.length === 1 ? settings.animals[code] ?? null : null;
  const observedAxes = axisResults.filter(axis => axis.leader);
  const npcs = observedAxes.length ? settings.npcs.map(npc => {
    let offset = 0;
    let distance = 0;
    for (const axis of axisResults) {
      if (axis.leader) axis.components.forEach((component,index) => { distance += Math.abs(component.share - npc.profile[offset + index]); });
      offset += axis.components.length;
    }
    return { ...npc, similarity:1 - distance / (2 * observedAxes.length),
      matches:observedAxes.filter(axis => npc.code.split('-').includes(axis.leader.id)).map(axis => axis.leader.name) };
  }).sort((a,b) => b.similarity - a.similarity) : [];
  return { inputs, axes:axisResults, combinations, code, animal, tied:tied.length, npcs };
}
