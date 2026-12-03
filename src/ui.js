export const el = id => document.getElementById(id);
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
}[char]));
const pct = value => `${Math.round(value * 100)}%`;

export function gameClock(used, day) {
  const minute = Math.round(day.start + (day.end - day.start) * Math.min(used / day.budget,1));
  const clock = `${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
  return { clock, phase:day.phases.findLast(([at]) => minute >= at)?.[1] ?? day.phases[0][1] };
}

export function showResults(day, report, settings, replay) {
  const title = report.animal ? `${report.animal}タイプ` : report.tied > 1 ? '今日の適応傾向' : '今日のAAタイプ';
  const usedAxes = report.axes.filter(axis => axis.leader);
  const summary = usedAxes.length ? usedAxes.map(axis => axis.leader.name).join('・') : '今回は方向を示す行動の観測が少なめでした。';
  const process = day.timeline.filter(item => item.kind === 'action'
    && ['inspect','compare','consult','pause','resume'].includes(item.action));
  const processLines = day.sessions.filter(session => process.some(item => item.session === session.id)).slice(0,4).map(session =>
    `<li><strong>${escapeHtml(session.title)}</strong>　${process.filter(item => item.session === session.id).slice(0,8)
      .map(item => escapeHtml(item.label)).join(' → ')}</li>`).join('');
  const journal = day.timeline.filter(item => ['visit','complete','interrupt'].includes(item.kind))
    .map(item => `<li><time>${escapeHtml(item.gameTime ?? gameClock(item.clock,settings.day).clock)}</time><span>${escapeHtml(item.kind==='visit'?`${item.label}を訪れた。`:item.label)}</span></li>`).join('');
  const uniqueReason = axis => [...new Map(axis.contributions.flatMap(item => item.evidence).map(item => [item.id,item.text])).values()];
  const npcs = report.npcs.slice(0,3).map(npc => `<li><strong>${escapeHtml(npc.name)} <span class="muted">${escapeHtml(npc.faculty)}</span></strong>
    <span>${pct(npc.similarity)}</span><small>${escapeHtml([settings.animals[npc.code],npc.code,...npc.matches].filter(Boolean).join(' ・ '))}</small></li>`).join('');
  el('results').innerHTML = `
    <header class="result-hero"><p class="kicker">一日の振り返り</p><h1>${escapeHtml(title)}</h1>
      <p class="hero-code">${escapeHtml(report.code.replaceAll('-',' ・ '))}</p><p>${escapeHtml(summary)}</p>
      <p class="muted">今日のゲーム内行動から見えた傾向です。${report.tied > 1 ? '「?」は候補が並んだ軸です。' : ''}</p>
      <button id="replay">もう一日過ごす</button>
    </header>
    <div class="result-grid">
      <article class="sheet report"><h2>行動分析レポート</h2>
      ${report.axes.map(axis => `<section class="axis"><h3>${axis.id}　${axis.title}</h3><p class="muted">${axis.description}</p>
        <div class="bars">${axis.components.map(component => `<div><span>${component.name}</span><progress value="${component.share}" max="1"></progress><b>${pct(component.share)}</b></div>`).join('')}</div>
        ${axis.leader ? `<p>今回の解釈は「${axis.leader.name}」寄りです。</p>` : '<p class="muted">この軸は傾向を絞れませんでした。</p>'}
        ${axis.observations < settings.analysis.minimumOpportunities ? '<p class="muted">評価に使える観測機会が少ない軸です。</p>' : ''}
        ${uniqueReason(axis).length ? `<ul>${uniqueReason(axis).map(reason => `<li>${escapeHtml(reason)}</li>`).join('')}</ul>` : ''}
      </section>`).join('')}
      ${processLines ? `<section class="axis"><h3>選択までの行動</h3><ul>${processLines}</ul></section>` : ''}
      </article>
      <div class="result-side">
        <article class="sheet"><h2>今日の生活記録</h2><ol class="journal">${journal}</ol>
        ${day.preferences.length ? `<h3>今日選んだもの</h3><p>${escapeHtml([...new Set(day.preferences.filter(item => ['P03','P04','P05','P06'].includes(item.id)).map(item => item.label))].join(' ・ '))}</p>` : ''}</article>
        <article class="sheet"><h2>相性のいい人物</h2><p class="muted">観測から傾向が出た軸を使い、仮の学生と比べたAAモデル上の類似度です。</p>
          ${npcs ? `<ul class="matches">${npcs}</ul>` : '<p>比較できる軸の観測がありませんでした。</p>'}</article>
      </div>
    </div>`;
  el('play').hidden = true;
  el('results').hidden = false;
  el('replay').addEventListener('click', replay);
  el('replay').focus();
  window.scrollTo(0,0);
}

export function inspectReport(day, report, imported) {
  el('debug-source').textContent = imported ? '読み込んだログ' : '今回のログ';
  const panel = el('debug-data');
  const steps = [...panel.querySelectorAll('details')].map(section => section.open);
  const items = Object.values(report.inputs);
  const json = value => escapeHtml(JSON.stringify(value,null,2));
  panel.innerHTML = `
    <p><strong>${escapeHtml(report.animal ?? report.code)}</strong>　36類型中の同率首位 ${report.tied}件</p>
    <details><summary>入力値・観測機会・観測回数</summary><table><thead><tr><th>入力</th><th>機会</th><th>回数</th><th>値</th></tr></thead>
    <tbody>${items.map(item => `<tr><td>${item.id} ${item.label}</td><td>${item.opportunities}</td><td>${item.count}</td>
      <td>${item.value === null ? '未観測' : Array.isArray(item.value) ? '時系列' : +item.value.toFixed(3)}</td></tr>`).join('')}</tbody></table></details>
    <details><summary>4軸・10成分と入力の寄与</summary><pre>${json(report.axes.map(axis => ({ axis:axis.id, observations:axis.observations,
       components:axis.components, contributions:axis.contributions })))}</pre></details>
    <details><summary>36類型の適合度</summary><pre>${json(report.combinations)}</pre></details>
    <details><summary>NPCとの類似度</summary><pre>${json(report.npcs)}</pre></details>
    <details><summary>生ログ・経路・イベント履歴</summary><pre>${json(day)}</pre></details>`;
  [...panel.querySelectorAll('details')].forEach((section,index) => { section.open = steps[index] ?? index === 0; });
}
