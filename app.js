const storageKey = 'aaronRileyRepairCompass.v2';
const $ = (id) => document.getElementById(id);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
let logs = loadLogs();
let currentAssessment = null;

const checkIds = [
  'storyNotImportant','storyRejected','storyUnfair','storySilenced','storyCaseBuilding','storyUrgentRelief',
  'riskNight','riskSleep','riskRecovery','riskFlooding','riskChildren',
  'regBreathing','regJournal','regWait','regSupport','regOneMessage'
];
const sliderIds = ['activation','urge','abandonment','fairness'];
const textIds = ['entryId','eventFact','draftMessage','privateNotes'];
const selectIds = ['agreementType','impactType','patternType','rileyResponse','bodySignal','needType','rileyLoad','askType'];

init();

function init() {
  $$('.tab').forEach(tab => tab.addEventListener('click', () => switchTab(tab.dataset.tab)));
  $('newEntryBtn').addEventListener('click', resetForm);
  sliderIds.forEach(id => $(id).addEventListener('input', () => $(id + 'Out').textContent = $(id).value));
  $('assessBtn').addEventListener('click', assessCurrent);
  $('triageForm').addEventListener('submit', saveEntry);
  $('searchLogs').addEventListener('input', renderLogs);
  $('filterDecision').addEventListener('change', renderLogs);
  $('printBtn').addEventListener('click', () => window.print());
  $('exportBtn').addEventListener('click', exportJson);
  $('importFile').addEventListener('change', importJson);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
  renderAll();
}

function switchTab(name) {
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === name));
  if (name === 'logs' || name === 'patterns') renderAll();
}

function loadLogs() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || []; } catch { return []; }
}
function persist() { localStorage.setItem(storageKey, JSON.stringify(logs)); }
function checked(id) { return !!$(id)?.checked; }
function val(id) { return $(id)?.value || ''; }
function num(id) { return Number(val(id)); }
function clamp(n, min = 0, max = 100) { return Math.max(min, Math.min(max, Math.round(n))); }
function countTrue(ids) { return ids.filter(checked).length; }
function wordCount(text) { return (text.trim().match(/\S+/g) || []).length; }

function getFormData() {
  const existing = logs.find(l => l.id === val('entryId'));
  return {
    id: val('entryId') || crypto.randomUUID(),
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    eventFact: val('eventFact').trim(),
    agreementType: val('agreementType'),
    impactType: val('impactType'),
    patternType: val('patternType'),
    rileyResponse: val('rileyResponse'),
    activation: num('activation'),
    urge: num('urge'),
    abandonment: num('abandonment'),
    fairness: num('fairness'),
    bodySignal: val('bodySignal'),
    needType: val('needType'),
    rileyLoad: val('rileyLoad'),
    askType: val('askType'),
    stories: {
      notImportant: checked('storyNotImportant'), rejected: checked('storyRejected'), unfair: checked('storyUnfair'),
      silenced: checked('storySilenced'), caseBuilding: checked('storyCaseBuilding'), urgentRelief: checked('storyUrgentRelief')
    },
    risks: {
      night: checked('riskNight'), sleep: checked('riskSleep'), recovery: checked('riskRecovery'),
      flooding: checked('riskFlooding'), children: checked('riskChildren')
    },
    regulation: {
      breathing: checked('regBreathing'), journal: checked('regJournal'), wait: checked('regWait'),
      support: checked('regSupport'), oneMessage: checked('regOneMessage')
    },
    draftMessage: val('draftMessage').trim(),
    privateNotes: val('privateNotes').trim(),
    assessment: currentAssessment
  };
}

function assessCurrent() {
  currentAssessment = assess(getFormData());
  renderDecision(currentAssessment);
}

function assess(d) {
  const regulationCount = Object.values(d.regulation).filter(Boolean).length;
  const storyCount = Object.values(d.stories).filter(Boolean).length;
  const riskCount = Object.values(d.risks).filter(Boolean).length;
  const words = wordCount(d.draftMessage);

  const agreementScore = {
    none: 0, soft: 8, clear: 22, boundary: 24, practical: 28, safety: 38
  }[d.agreementType] || 0;
  const impactScore = {
    emotional_only: 5, minor_practical: 12, today_logistics: 28, children_home: 32, recovery_safety: 40
  }[d.impactType] || 0;
  const patternScore = { isolated: 0, second: 10, repeated: 22, chronic: 30 }[d.patternType] || 0;
  const responseScore = { unknown: 0, explained: -4, apologised: -8, dismissed: 12, repaired: -14 }[d.rileyResponse] || 0;
  const askScore = { none: -8, one_answer: 12, clarify_expectation: 14, repair_acknowledgment: 10, change_behavior: 8, reassurance: -12 }[d.askType] || 0;
  const needScore = { logistics: 18, information: 12, boundary_clarity: 12, mutuality: 10, repair: 8, connection: -2, regulation: -10, support: -8 }[d.needType] || 0;

  const validity = clamp(18 + agreementScore + impactScore + patternScore + responseScore + askScore + needScore - (d.rileyLoad === 'work_kids' ? 4 : 0));

  const triggerLoad = clamp(
    d.activation * 5.5 + d.urge * 5.5 + d.abandonment * 6 + d.fairness * 3.5 + storyCount * 5 + riskCount * 6 - regulationCount * 6
  );

  const pressureRisk = clamp(
    d.urge * 7 + d.activation * 4 + d.abandonment * 4 +
    (d.askType === 'reassurance' ? 22 : 0) +
    (d.askType === 'change_behavior' && d.rileyLoad === 'safety_space' ? 12 : 0) +
    (d.risks.flooding ? 18 : 0) + (d.risks.night ? 10 : 0) +
    (words > 60 ? 12 : 0) + (words > 120 ? 14 : 0) -
    (d.regulation.oneMessage ? 10 : 0) - (regulationCount >= 3 ? 10 : 0)
  );

  const practicalNow = ['today_logistics', 'children_home', 'recovery_safety'].includes(d.impactType) || ['logistics', 'information'].includes(d.needType);
  const highActivation = d.activation >= 7 || d.urge >= 7 || d.abandonment >= 8;
  const supportFirst = d.risks.recovery || (d.activation >= 8 && d.urge >= 8) || (d.risks.flooding && d.risks.night && d.abandonment >= 7);

  const reasons = [];
  if (agreementScore >= 22) reasons.push('There was a clear, practical, boundary or safety agreement rather than only an internal expectation.');
  else reasons.push('The agreement appears soft or unclear, so the app treats part of the pain as expectation/meaning rather than proven relational failure.');
  if (impactScore >= 28) reasons.push('The impact is practical or safety-related, so some form of communication may be justified.');
  if (patternScore >= 22) reasons.push('This is showing up as a repeated pattern, which matters more than a single incident.');
  if (d.rileyResponse === 'explained' || d.rileyResponse === 'apologised' || d.rileyResponse === 'repaired') reasons.push('Riley gave some explanation, apology or repair, which lowers the need to escalate today.');
  if (highActivation) reasons.push('Aaron’s activation/urge is high enough that same-day emotional discussion is likely to land as pressure, pursuit or protest.');
  if (d.askType === 'reassurance') reasons.push('The current ask is reassurance, which usually means the first need is regulation, not Riley contact.');
  if (words > 120) reasons.push('The draft is long. Long messages are a known flooding risk in this repair period.');
  if (d.rileyLoad === 'safety_space') reasons.push('Riley’s safety/space boundary appears active, so emotional processing needs a higher threshold and cleaner timing.');

  let decision, kind, summary, nextSteps, suggestedMessage;

  if (supportFirst) {
    decision = 'Take to support first'; kind = 'support';
    summary = 'This is not a Riley conversation yet. It is a regulation and recovery-safety moment.';
    nextSteps = [
      'Do not send the emotional version to Riley.',
      'Contact ward/support/therapist/trusted person or use a recovery plan step first.',
      'Reassess after the body has come down below 5/10.',
      'If there is a true practical issue, send only one factual logistics sentence.'
    ];
    suggestedMessage = 'No emotional message yet. If practical clarity is required: “Hey Riley, just checking the practical bit: [one specific question]. No need to unpack anything else right now.”';
  } else if (practicalNow && (pressureRisk < 70 || d.impactType === 'recovery_safety')) {
    decision = 'Discuss now — clean and practical'; kind = 'now';
    summary = 'Communication is justified, but the message must be narrow, factual and non-processing.';
    nextSteps = [
      'Send one message only.',
      'Ask one practical question or name one practical fact.',
      'Do not add the disappointment, fairness argument or old story in the same message.',
      'After sending, stop and wait. No second-message correction.'
    ];
    suggestedMessage = 'Hey Riley, just checking the practical bit: [one specific thing]. No pressure to discuss the bigger feelings around it right now.';
  } else if (validity >= 62 && pressureRisk <= 52 && !highActivation) {
    decision = 'Discuss now — clean and practical'; kind = 'now';
    summary = 'The disappointment appears reasonably grounded and Aaron is regulated enough to raise it carefully.';
    nextSteps = [
      'Use a soft start-up: fact, feeling, no blame, one request.',
      'Do not ask for immediate reassurance.',
      'Keep the message under 70 words.',
      'Accept if Riley says now is not a good time.'
    ];
    suggestedMessage = 'I noticed I felt disappointed when [fact]. I’m not trying to make this heavy or put pressure on you. At some point, I’d like to understand what we should expect around things like this so it feels clear for both of us.';
  } else if (validity >= 55 && (pressureRisk > 52 || highActivation)) {
    decision = 'Discuss later — 24 hour hold'; kind = 'later';
    summary = 'There is a real issue here, but the timing is not clean. Treat it as a later mutuality/boundary conversation, not a same-day protest.';
    nextSteps = [
      'Save the log and wait at least 24 hours.',
      'Reassess when activation and urge are below 5/10.',
      'If it still matters tomorrow, raise it as a pattern or expectation question, not as evidence against Riley.',
      'Consider taking the wording to therapist/support before Riley.'
    ];
    suggestedMessage = 'Later version only: “I’ve been thinking about expectations and follow-through. I don’t want to pressure you, but I do want to understand how we handle small disappointments in a way that protects your space and still gives me clarity.”';
  } else if (triggerLoad >= 60 && validity < 58) {
    decision = 'Process internally first'; kind = 'self';
    summary = 'The feeling is real, but the app reads this as trigger-led rather than something Riley needs to carry today.';
    nextSteps = [
      'Do not send the emotional message.',
      'Write the uncensored version privately.',
      'Name the old story and the present fact separately.',
      'Reassess tomorrow. If the intensity drops, it belonged mainly to internal processing.'
    ];
    suggestedMessage = 'No Riley message. Adult stance: “I can feel let down without making Riley responsible for immediately removing the feeling.”';
  } else {
    decision = 'Log as data — do not raise yet'; kind = 'logonly';
    summary = 'This may be useful pattern data, but it does not yet justify a relationship conversation.';
    nextSteps = [
      'Save it as one data point.',
      'Watch for repetition across time rather than arguing from one incident.',
      'Use it to learn Aaron’s trigger sequence: disappointment → meaning → urge → regulation → choice.',
      'Bring it up only if it becomes repeated, practical or clearly actionable.'
    ];
    suggestedMessage = 'No message needed today.';
  }

  const adultStance = buildAdultStance(d, validity, triggerLoad, pressureRisk);
  const messageWarnings = buildMessageWarnings(d, words);

  return {
    assessedAt: new Date().toISOString(), decision, kind, summary, validity, triggerLoad, pressureRisk,
    reasons, nextSteps, suggestedMessage, adultStance, messageWarnings, wordCount: words
  };
}

function buildAdultStance(d, validity, triggerLoad, pressureRisk) {
  const oldStory = [];
  if (d.stories.notImportant) oldStory.push('not important');
  if (d.stories.rejected) oldStory.push('being rejected or losing Riley');
  if (d.stories.unfair) oldStory.push('one-way effort / unfairness');
  if (d.stories.silenced) oldStory.push('not allowed to have needs');
  if (!oldStory.length) oldStory.push('unclear threat story');
  return `Present fact: ${d.eventFact || '[not entered]'}\nOld story: ${oldStory.join(', ')}.\nAdult stance: My disappointment can be valid without becoming urgent. Validity ${validity}/100, trigger load ${triggerLoad}/100, pressure risk ${pressureRisk}/100. I will choose timing based on safety, clarity and regulation, not panic.`;
}

function buildMessageWarnings(d, words) {
  const warnings = [];
  if (words > 120) warnings.push('Draft is over 120 words: high flooding risk.');
  else if (words > 70) warnings.push('Draft is over 70 words: tighten before sending.');
  if (/\b(always|never|hypocritical|unfair|you need to|why can't you|you don't care|not important)\b/i.test(d.draftMessage)) warnings.push('Draft contains pressure/accusation language. Rewrite as fact + feeling + one request.');
  if (d.draftMessage.includes('?') && (d.askType === 'reassurance' || d.abandonment >= 7)) warnings.push('Question may be reassurance-seeking rather than information-seeking.');
  if (d.risks.flooding) warnings.push('You flagged flooding urge. No multi-message sequence.');
  if (!warnings.length) warnings.push('No major wording warning detected, but still apply the one-message rule.');
  return warnings;
}

function renderDecision(a) {
  const box = $('decisionBox');
  box.className = `decision ${a.kind}`;
  box.innerHTML = `
    <span class="verdict">${escapeHtml(a.decision)}</span>
    <h2>${escapeHtml(a.summary)}</h2>
    <div class="matrix">
      <div class="metric"><strong>${a.validity}</strong><span>present-day validity</span></div>
      <div class="metric"><strong>${a.triggerLoad}</strong><span>trigger load</span></div>
      <div class="metric"><strong>${a.pressureRisk}</strong><span>pressure risk</span></div>
    </div>
    <h3>Why this result</h3>
    <ul class="reasons">${a.reasons.map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
    <h3>Next move</h3>
    <ol class="nextSteps">${a.nextSteps.map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ol>
    <h3>Suggested wording / stance</h3>
    <div class="messageBox">${escapeHtml(a.suggestedMessage)}</div>
    <h3>Adult stance</h3>
    <div class="messageBox">${escapeHtml(a.adultStance)}</div>
    <h3>Message warnings</h3>
    <ul class="reasons warning">${a.messageWarnings.map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
  `;
  box.classList.remove('hidden');
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function saveEntry(e) {
  e.preventDefault();
  if (!val('eventFact').trim()) { alert('Add the fact map first.'); return; }
  const data = getFormData();
  if (!currentAssessment) data.assessment = assess(data);
  const idx = logs.findIndex(l => l.id === data.id);
  if (idx >= 0) logs[idx] = data; else logs.unshift(data);
  persist();
  renderAll();
  resetForm(false);
  switchTab('logs');
}

function resetForm(goToTriage = true) {
  [...textIds].forEach(id => { if ($(id)) $(id).value = ''; });
  sliderIds.forEach(id => { $(id).value = 5; $(id + 'Out').textContent = '5'; });
  checkIds.forEach(id => { if ($(id)) $(id).checked = false; });
  $('agreementType').value = 'none'; $('impactType').value = 'emotional_only'; $('patternType').value = 'isolated';
  $('rileyResponse').value = 'unknown'; $('bodySignal').value = 'tight chest'; $('needType').value = 'regulation';
  $('rileyLoad').value = 'unknown'; $('askType').value = 'none';
  currentAssessment = null;
  $('decisionBox').className = 'decision hidden'; $('decisionBox').innerHTML = '';
  if (goToTriage) switchTab('triage');
}

function editLog(id) {
  const l = logs.find(x => x.id === id); if (!l) return;
  $('entryId').value = l.id;
  $('eventFact').value = l.eventFact || '';
  $('agreementType').value = l.agreementType || 'none';
  $('impactType').value = l.impactType || 'emotional_only';
  $('patternType').value = l.patternType || 'isolated';
  $('rileyResponse').value = l.rileyResponse || 'unknown';
  sliderIds.forEach(id => { $(id).value = l[id] ?? 5; $(id + 'Out').textContent = l[id] ?? 5; });
  $('bodySignal').value = l.bodySignal || 'tight chest';
  $('needType').value = l.needType || 'regulation';
  $('rileyLoad').value = l.rileyLoad || 'unknown';
  $('askType').value = l.askType || 'none';
  const map = { storyNotImportant: l.stories?.notImportant, storyRejected: l.stories?.rejected, storyUnfair: l.stories?.unfair, storySilenced: l.stories?.silenced, storyCaseBuilding: l.stories?.caseBuilding, storyUrgentRelief: l.stories?.urgentRelief, riskNight: l.risks?.night, riskSleep: l.risks?.sleep, riskRecovery: l.risks?.recovery, riskFlooding: l.risks?.flooding, riskChildren: l.risks?.children, regBreathing: l.regulation?.breathing, regJournal: l.regulation?.journal, regWait: l.regulation?.wait, regSupport: l.regulation?.support, regOneMessage: l.regulation?.oneMessage };
  Object.entries(map).forEach(([id, v]) => { if ($(id)) $(id).checked = !!v; });
  $('draftMessage').value = l.draftMessage || '';
  $('privateNotes').value = l.privateNotes || '';
  currentAssessment = l.assessment || assess(l);
  renderDecision(currentAssessment);
  switchTab('triage');
}

function deleteLog(id) {
  if (!confirm('Delete this log from this device?')) return;
  logs = logs.filter(l => l.id !== id);
  persist(); renderAll();
}

function renderAll() { renderLogs(); renderDailyIndex(); renderPatterns(); }

function renderLogs() {
  const list = $('logList'); if (!list) return;
  const q = (val('searchLogs') || '').toLowerCase();
  const filter = val('filterDecision') || 'all';
  const filtered = logs.filter(l => {
    const a = l.assessment || {};
    const hay = JSON.stringify(l).toLowerCase();
    return hay.includes(q) && (filter === 'all' || a.decision === filter);
  });
  list.innerHTML = '';
  if (!filtered.length) { list.innerHTML = '<div class="card"><p>No logs yet.</p></div>'; return; }
  filtered.forEach(l => list.appendChild(logNode(l)));
}

function logNode(l) {
  const a = l.assessment || assess(l);
  const tpl = $('logTemplate').content.cloneNode(true);
  tpl.querySelector('.meta').textContent = `${formatDate(l.createdAt)} · ${l.patternType || 'pattern unknown'} · ${l.needType || 'need unknown'}`;
  tpl.querySelector('h3').textContent = a.decision || 'Not assessed';
  tpl.querySelector('.scoreBadge').textContent = `${a.validity}/${a.triggerLoad}/${a.pressureRisk}`;
  tpl.querySelector('.fact').textContent = l.eventFact || '—';
  tpl.querySelector('.scoreBars').innerHTML = bar('Validity', a.validity) + bar('Trigger', a.triggerLoad) + bar('Pressure', a.pressureRisk);
  const dl = tpl.querySelector('dl');
  const items = {
    'Adult stance': a.adultStance || '—',
    'Suggested action': (a.nextSteps || []).join(' '),
    'Agreement': readable(l.agreementType),
    'Impact': readable(l.impactType),
    'Riley response': readable(l.rileyResponse),
    'Body': l.bodySignal || '—',
    'Draft word count': String(a.wordCount ?? wordCount(l.draftMessage || '')),
    'Private notes': l.privateNotes || '—'
  };
  Object.entries(items).forEach(([k,v]) => {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    dl.append(dt, dd);
  });
  tpl.querySelector('.edit').addEventListener('click', () => editLog(l.id));
  tpl.querySelector('.delete').addEventListener('click', () => deleteLog(l.id));
  return tpl;
}

function bar(label, value) {
  return `<div class="barLine"><span>${label}</span><div class="barTrack"><div class="barFill" style="width:${clamp(value)}%"></div></div><strong>${clamp(value)}</strong></div>`;
}

function renderDailyIndex() {
  const wrap = $('dailyIndex'); if (!wrap) return;
  if (!logs.length) { wrap.innerHTML = ''; return; }
  const grouped = logs.reduce((acc, l) => {
    const key = new Date(l.createdAt).toISOString().slice(0,10);
    (acc[key] ||= []).push(l); return acc;
  }, {});
  wrap.innerHTML = Object.entries(grouped).slice(0, 18).map(([day, items]) => {
    const avgTrig = Math.round(items.reduce((s,l) => s + ((l.assessment || assess(l)).triggerLoad || 0), 0) / items.length);
    return `<div class="dayCard"><div><strong>${formatDay(day)}</strong><span>${items.length} log${items.length === 1 ? '' : 's'} · avg trigger ${avgTrig}/100</span></div><span>${topDecision(items)}</span></div>`;
  }).join('');
}

function topDecision(items) {
  const counts = {};
  items.forEach(l => { const d = (l.assessment || {}).decision || 'Not assessed'; counts[d] = (counts[d] || 0) + 1; });
  return Object.entries(counts).sort((a,b) => b[1]-a[1])[0]?.[0]?.replace(' — ', ': ') || '';
}

function renderPatterns() {
  const stats = $('statsGrid'); const insights = $('insightList'); if (!stats || !insights) return;
  if (!logs.length) { stats.innerHTML = '<div class="stat"><strong>0</strong><span>No logs yet</span></div>'; insights.innerHTML = ''; return; }
  const assessments = logs.map(l => l.assessment || assess(l));
  const avg = (key) => Math.round(assessments.reduce((s,a) => s + (a[key] || 0), 0) / assessments.length);
  const counts = countBy(assessments, 'decision');
  stats.innerHTML = `
    <div class="stat"><strong>${logs.length}</strong><span>Total logs</span></div>
    <div class="stat"><strong>${avg('validity')}</strong><span>Avg validity</span></div>
    <div class="stat"><strong>${avg('triggerLoad')}</strong><span>Avg trigger</span></div>
    <div class="stat"><strong>${avg('pressureRisk')}</strong><span>Avg pressure</span></div>
  `;
  const topStories = storyBreakdown();
  const highRisk = logs.filter(l => (l.assessment || assess(l)).pressureRisk >= 70).length;
  const practical = logs.filter(l => ['today_logistics','children_home','recovery_safety'].includes(l.impactType)).length;
  insights.innerHTML = `
    <div class="card"><h3>Decision distribution</h3><p>${Object.entries(counts).map(([k,v]) => `${k}: ${v}`).join(' · ')}</p></div>
    <div class="card"><h3>Most common trigger stories</h3><p>${topStories || 'No story themes logged yet.'}</p></div>
    <div class="card"><h3>Pressure risk read</h3><p>${highRisk} of ${logs.length} logs had pressure risk above 70. That means the main win is not better wording; it is delaying contact until the body has come down.</p></div>
    <div class="card"><h3>Practical versus emotional</h3><p>${practical} of ${logs.length} logs had practical, child/home or recovery impact. Those can justify narrow contact. The rest need a higher threshold before Riley is pulled into them.</p></div>
  `;
}

function countBy(items, key) { return items.reduce((acc, x) => { const k = x[key] || 'Unknown'; acc[k] = (acc[k] || 0) + 1; return acc; }, {}); }
function storyBreakdown() {
  const labels = { notImportant: 'not important', rejected: 'rejection/loss', unfair: 'unfairness', silenced: 'silenced needs', caseBuilding: 'case-building', urgentRelief: 'urgent relief' };
  const counts = {};
  logs.forEach(l => Object.entries(l.stories || {}).forEach(([k,v]) => { if (v) counts[labels[k]] = (counts[labels[k]] || 0) + 1; }));
  return Object.entries(counts).sort((a,b) => b[1]-a[1]).map(([k,v]) => `${k}: ${v}`).join(' · ');
}

function exportJson() {
  const blob = new Blob([JSON.stringify({ app: 'Aaron/Riley Repair Compass', version: 2, exportedAt: new Date().toISOString(), logs }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `aaron-riley-repair-compass-${new Date().toISOString().slice(0,10)}.json`; a.click();
  URL.revokeObjectURL(url);
}

async function importJson(e) {
  const file = e.target.files?.[0]; if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const incoming = Array.isArray(parsed) ? parsed : parsed.logs;
    if (!Array.isArray(incoming)) throw new Error('No logs array found');
    const byId = new Map(logs.map(l => [l.id, l]));
    incoming.forEach(l => { if (l.id) byId.set(l.id, l); });
    logs = Array.from(byId.values()).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    persist(); renderAll(); alert('Import complete.');
  } catch (err) { alert('Import failed: ' + err.message); }
  e.target.value = '';
}

function formatDate(iso) { return new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)); }
function formatDay(day) { return new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(day + 'T12:00:00')); }
function readable(s = '') { return s.replaceAll('_', ' ').replace(/\b\w/g, m => m.toUpperCase()); }
function escapeHtml(str = '') { return String(str).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
