import { alternatives, findWork } from './assistant.js'
import { renderCoach } from './coach.js'
import { renderInsights } from './insights.js'
import { mountVoice } from './voice.js'
let releaseVoice = () => {}

const workspace = document.querySelector('#workspace')
const review = document.querySelector('#review')
const dialogContent = document.querySelector('#dialog-content')
const notice = document.querySelector('#feedback-message')
const schedule = document.querySelector('#schedule')
const scheduleForm = document.querySelector('#schedule-form')
const picker = document.querySelector('#candidate-picker')
const saveInterview = document.querySelector('#save-interview')
const scheduleError = document.querySelector('#schedule-error')
let data
let view = 'queue'
let selectedRiskId
let selectedInterviewId
let detailTab = 'signal'
let brief
let briefError
let briefRequest = 0
let detailOpen = false
let eveTurn
let query = ''
let severity = 'all'
let busy = false

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}
function date(value, options) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: data.timezone, ...options }).format(new Date(value))
}
const day = value => date(value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const time = value => date(value, { hour: '2-digit', minute: '2-digit', hour12: true })
function initials(name) { return name.split(/\s+/).slice(0, 2).map(n => n[0]).join('') }
function showNotice(text, error = false) {
  notice.textContent = text
  notice.classList.toggle('error', error)
}
async function api(path, body) {
  const response = await fetch(path, body === undefined ? {} : {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || 'Unable to load the workspace.')
  return payload
}
async function refresh() {
  data = await api('/api/snapshot')
  document.querySelector('#calendar-refresh').hidden = true
  if (!data.risks.some(r => r.id === selectedRiskId)) {
    selectedRiskId = data.risks.find(r => severity === 'all' || r.severity === severity)?.id
    if (view === 'queue') detailOpen = false
  }
  // Only preselect on initial load. A search that clears selection requires a new click.
  if (selectedInterviewId === undefined) selectedInterviewId = data.interviews[0]?.id
  if (selectedInterviewId && !data.interviews.some(i => i.id === selectedInterviewId && matchesQuery(i))) {
    selectedInterviewId = null
    if (view === 'interviews') detailOpen = false
  }
  if (detailTab === 'brief' && view !== 'actions') await loadBrief()
  render()
}
function selection() {
  const risk = data.risks.find(r => r.id === selectedRiskId)
  const interview = data.interviews.find(i => i.id === (view === 'queue' ? risk?.interviewId : selectedInterviewId))
  return { interview, risk: view === 'queue' ? risk : null }
}
async function loadBrief() {
  const request = ++briefRequest
  eveTurn = undefined
  const candidate = selection().interview?.candidateId
  brief = undefined
  briefError = undefined
  if (!candidate) return
  try {
    const result = await api('/api/brief/' + encodeURIComponent(candidate))
    if (request === briefRequest && selection().interview?.candidateId === candidate) brief = result
  } catch (err) {
    if (request === briefRequest && selection().interview?.candidateId === candidate) briefError = err.message
  }
}
function chip(text, type) { return '<span class="chip ' + esc(type) + '">' + esc(text) + '</span>' }
function evidence(items) {
  if (!items.length) return '<p class="muted">No evidence recorded.</p>'
  return '<ul class="evidence">' + items.map(item => '<li><strong>' + esc(item.source) +
    '</strong><p>' + esc(item.detail) + '</p></li>').join('') + '</ul>'
}
function signalList() {
  const visible = data.risks.filter(r => severity === 'all' || r.severity === severity)
  const filters = ['all', 'high', 'medium'].map(value => '<button type="button" data-severity="' + value +
    '" aria-pressed="' + (severity === value) + '">' + ({all:'All',high:'High',medium:'Medium'})[value] + '</button>').join('')
  return '<section class="lane panel" aria-label="Risk queue"><div class="section-head"><h2>Risk queue <small>' +
    visible.length + '</small></h2><div class="filters" role="group" aria-label="Filter by severity">' +
    filters + '</div></div><div class="list">' + (visible.map(r => {
      const person = data.interviews.find(i => i.id === r.interviewId)
      return '<button class="row ' + (r.id === selectedRiskId ? 'selected' : '') + '" data-risk="' + esc(r.id) +
        '" aria-pressed="' + (r.id === selectedRiskId) + '"><span class="row-top">' + chip(r.severity, r.severity) +
        '<small class="owner">Owner · ' + esc(r.owner) + '</small></span><strong>' + esc(r.title) + '</strong><small>' +
        esc(person.candidate + ' · ' + person.candidateId + ' · ' + person.round) + '</small></button>'
    }).join('') || '<p class="empty">' + (severity === 'all' ? 'No current risks.' : 'No risks at this severity.') + '</p>') + '</div></section>'
}
function roundStatus(i) {
  if (i.status === 'cancelled' || i.source !== 'manual') return i.status
  const elapsed = Date.parse(data.now) - Date.parse(i.startsAt)
  return elapsed >= 0 && elapsed < 3600000 ? 'in progress' : i.status
}
function matchesQuery(i) {
  return [i.candidate, i.candidateId, i.role, i.round, ...i.panelists]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase())
}
function interviewRows() {
  const matches = data.interviews.filter(matchesQuery)
  return matches.map(i => '<button class="row ' + (i.id === selectedInterviewId ? 'selected' : '') +
    '" data-person="' + esc(i.id) + '" aria-pressed="' + (i.id === selectedInterviewId) + '"><span class="row-top"><small>' +
    esc(slot(i)) + '</small>' + chip(roundStatus(i), '') + '</span><strong>' +
    esc(i.candidate) + ' <small>· ' + esc(i.candidateId) + '</small></strong><small>' + esc(i.role + ' · ' + i.round) + '</small></button>').join('') ||
    '<p class="empty">No interviews match this search.</p>'
}
function interviewList() {
  return '<section class="lane panel" aria-label="Interviews"><div class="section-head"><h2>Interview roster</h2><small>' + data.interviews.length +
    (data.interviews.length === 1 ? ' interview' : ' interviews') + '</small></div><label class="search">Find an interview<input id="search" type="search" value="' +
    esc(query) + '" placeholder="Name, ID, role, round or panelist"></label><div id="roster" class="list">' + interviewRows() + '</div></section>'
}
function clarification(risk) {
  if (!risk) return '<p>No open risk for this round.</p>'
  return '<section class="eve" aria-label="Risk clarification"><div class="eyebrow">Tracker follow-up</div><h3>' +
    esc(risk.title) + '</h3><p>Owner · ' + esc(risk.owner) + '</p><p>' + esc(risk.nextStep) +
    '</p><details><summary>Source evidence (' + risk.evidence.length + ')</summary>' + evidence(risk.evidence) +
    '</details><p class="tracker-question"><b>Tracker question</b><br>' + esc(risk.clarificationQuestion) +
    '</p><button type="button" class="secondary" data-ask-eve="' + esc(risk.id) + '"' +
    (data.eveEnabled ? '' : ' disabled') + '>Ask Eve</button>' + (data.eveEnabled ? '' : '<small>Agent connection is off.</small>') +
    '<div id="eve-answer" aria-live="polite"></div></section>'
}
function briefBody(b, selected, interviewId) {
  if (briefError) return '<div class="empty"><h3>Manager brief unavailable</h3><p>' +
    esc(briefError) + '</p><button class="secondary" data-tab="brief">Retry brief</button></div>'
  if (!b) return '<p class="loading" role="status">Loading manager brief…</p>'
  const risk = b.risks.find(r => r.interviewId === interviewId && (!selected || r.id === selected.id))
  const others = b.risks.filter(r => r !== risk)
  return '<h3>Manager brief</h3><p>' + esc(b.summary) + '</p>' +
    '<a class="secondary report-link" target="_blank" rel="noopener noreferrer" href="/manager/' +
    encodeURIComponent(b.candidateId) + '">Open printable manager brief ↗</a>' +
    '<h3>Interview history</h3><ul class="history">' + [...b.interviews].reverse().map(i =>
      '<li><div class="eyebrow">' + esc(slot(i) + ' · ' + roundStatus(i)) + '</div><strong>' + esc(i.round) +
      '</strong><small>' + esc(i.panelists.join(', ')) + '</small>' + (i.feedback.map(f =>
        '<blockquote><b>' + esc(f.panelist) + '</b><p>' + esc(f.text) + '</p></blockquote>').join('') ||
        '<p class="muted">No feedback recorded.</p>') + '</li>').join('') + '</ul>' + clarification(risk) +
    (others.length ? '<h3>Other next steps</h3><ul class="steps">' + others.map(r => {
      const item = b.interviews.find(i => i.id === r.interviewId)
      return '<li><strong>' + esc(item.round + ' · ' + slot(item) + ' · ' + r.owner) + '</strong><br>' + esc(r.nextStep) + '</li>'
    }).join('') + '</ul>' : '') +
    '<details><summary>Brief evidence (' + b.evidence.length + ')</summary>' + evidence(b.evidence) + '</details>'
}
function privateNotes(i) {
  if (detailTab !== 'brief' || brief?.candidateId !== i.candidateId) return ''
  const notes = (brief.recruiterNotes ?? []).filter(n => n.interviewId === i.id)
  return '<section class="recruiter-notes"><h3>Private recruiter notes</h3><small>' + esc(i.round + ' · ' + slot(i)) +
    '</small><p>Saved locally for this round. Excluded from Eve and message drafts.</p>' +
    notes.map(n => '<article><time datetime="' + esc(n.at) + '">' + esc(day(n.at) + ' · ' + time(n.at) + ' IST') +
      '</time><p>' + esc(n.text) + '</p></article>').join('') +
    '<form id="recruiter-note-form" data-id="' + esc(i.id) + '"><label>Recruiter note' +
    '<textarea name="text" required maxlength="2000" rows="2"></textarea></label>' +
    '<button class="secondary">Save private note</button></form></section>'
}
function noteForm(i) {
  if (i.status === 'cancelled' || Date.parse(i.startsAt) > Date.parse(data.now)) return ''
  return '<details class="note"><summary>Record panel feedback</summary><form id="note-form" data-id="' + esc(i.id) +
    '"><label>Panelist<select name="panelist">' + i.panelists.map(p => '<option>' + esc(p) + '</option>').join('') +
    '</select></label><label>Feedback<textarea name="text" required maxlength="4000" rows="3" aria-describedby="coach-hint"></textarea></label>' +
    '<small id="coach-hint">Draft coach · Add the panelist’s exact words. Suggestions stay local.</small>' +
    '<div class="voice"><small>Use fictional feedback only. Your browser may send audio to its speech service.</small>' +
    '<div class="prompts"><select data-language aria-label="Dictation language"><option value="en-IN">English (India)</option><option value="hi-IN">Hindi (India)</option><option value="en-US">English (US)</option></select>' +
    '<button class="secondary" type="button" data-dictate>Dictate feedback</button></div><small data-voice-status role="status"></small></div>' +
    '<div id="coach" aria-live="polite"></div><button type="submit" class="primary">Save feedback</button></form></details>'
}
let coachTimer
document.addEventListener('input', e => {
  const form = e.target.closest('#note-form')
  if (!form) return
  clearTimeout(coachTimer)
  const output = form.querySelector('#coach')
  output.replaceChildren()
  const item = data.interviews.find(i => i.id === form.dataset.id)
  if (!item || !form.elements.text.value.trim()) return
  coachTimer = setTimeout(() => {
    if (!form.isConnected) return
    const result = renderCoach(output, {text:form.elements.text.value, panelist:form.elements.panelist.value,
      role:item.role, round:item.round})
    output.dataset.status = result.status
    if (result.status === 'usable') output.querySelector('h3').textContent = 'Draft includes an observation and a next step'
  }, 250)
})
function signalBody(r) {
  const actions = data.actions.filter(a => a.kind === r.kind && a.interviewId === r.interviewId)
  const pending = actions.find(a => a.status === 'pending')
  const label = actions.some(a => a.status === 'approved') ? 'Review follow-up' : 'Prepare draft'
  const button = pending
    ? '<button class="primary" data-review="' + esc(pending.id) + '">Review draft <span>→</span></button>'
    : '<button class="primary" data-propose="' + esc(r.id) + '">' + label + ' <span>→</span></button>'
  return '<h3>' + esc(r.title) + '</h3><p>' + esc(r.reason) + '</p><h3>Evidence</h3>' +
    evidence(r.evidence) + '<div class="next"><div><div class="eyebrow">Next action · ' +
    esc(r.owner) + '</div><p>' + esc(r.nextStep) + '</p></div>' + button + '</div>' +
    (r.messageVersion ? '<button class="secondary" data-resolve-message="' + esc(r.id) + '">Mark message resolved</button>' : '')
}
function editable(i) {
  return i?.source === 'manual' && !i.calendar && i.status === 'scheduled' && Date.parse(i.startsAt) > Date.parse(data.now)
}
function slot(i) {
  return day(i.startsAt) + ' · ' + time(i.startsAt) + ' IST'
}
function inspector() {
  const { interview: i, risk: r } = selection()
  if (!i && view === 'interviews') return '<section class="panel inspector empty"><h2>Select an interview</h2><p>Choose a round from the roster to see its details.</p></section>'
  if (!i) return '<section class="panel inspector empty"><h2>No signal selected</h2><p>Open the roster to review an interview or add feedback.</p>' +
    '<button class="secondary" data-view="interviews">View interviews</button></section>'
  return '<section class="panel inspector" aria-label="Candidate details">' +
    '<button class="back secondary" data-back type="button">← Back to list</button><header class="person"><span class="avatar" aria-hidden="true">' +
    esc(initials(i.candidate)) + '</span><div><h2>' + esc(i.candidate) + '</h2><small>' + esc(i.candidateId + ' · ' + i.role + ' · ' + i.round) +
    '</small></div>' + (r ? chip(r.severity, r.severity) : '') + '</header>' +
    '<div class="slot"><small>' + esc(slot(i) + ' · ' + i.panelists.join(', ')) + '</small>' +
    '<div class="slot-buttons"><button type="button" class="secondary" data-incoming>Review message</button>' +
    (editable(i) ? '<button class="secondary" data-schedule="move">Reschedule</button>' +
      '<button class="secondary danger" data-schedule="cancel">Cancel interview</button>' : '') + '</div></div>' +
    '<div class="tabs" aria-label="Interview views">' +
    (r ? '<button data-tab="signal" aria-pressed="' + (detailTab === 'signal') + '">Signal detail</button>' : '') +
    '<button data-tab="brief" aria-pressed="' + (detailTab === 'brief') + '">Manager brief</button>' +
    (data.eveEnabled ? '<button data-chat type="button">Chat with Eve</button>' : '') + '</div><div class="panel-body">' +
    (r && detailTab === 'signal' ? signalBody(r) : briefBody(brief, r, i.id)) + noteForm(i) + privateNotes(i) + '</div></section>'
}
function actionLog() {
  if (!data.actions.length) return '<section class="panel empty"><h2>No actions yet</h2><p>Open a queue signal and prepare a draft to start a review.</p></section>'
  return '<section aria-label="Action log" class="log panel">' + [...data.actions].sort((a,b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))).map(a => {
      const i = data.interviews.find(i => i.id === a.interviewId)
      return '<button class="log-row" data-review="' + esc(a.id) + '"><span><strong>' + esc(a.title) +
        '</strong><small>' + esc((i ? i.candidate + ' · ' + i.candidateId : '') + ' · To ' + a.recipient) + '</small></span>' + chip(a.status, a.status) + '</button>'
    }).join('') + '</section>'
}
function render() {
  releaseVoice()
  const pilot = data.mode === 'pilot'
  document.querySelector('.profile .avatar').textContent = pilot ? 'R' : 'P'
  document.querySelector('.profile strong').textContent = pilot ? 'Recruiter' : 'Priyanka'
  document.querySelector('.profile small').textContent = pilot ? 'Local workspace · IST' : 'Recruiter · Pune'
  const titles = { queue: date(data.now, { weekday: 'long' }) + ' queue', interviews: 'Interviews', actions: 'Action log', insights:'Insights' }
  document.querySelectorAll('#nav [data-view]').forEach(b => { if (b.dataset.view === view) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current') })
  const roles = new Set(data.interviews.map(i => i.role)).size
  const counts = [
    [data.interviews.length, 'Interviews tracked', 'week', roles + (roles === 1 ? ' role' : ' roles')],
    [data.risks.length, 'Risk signals', 'signals', data.risks.filter(r => r.severity === 'high').length + ' high severity'],
    [data.actions.filter(a => a.status === 'pending').length, 'Drafts awaiting review', 'drafts', 'Recruiter sign-off']
  ]
  workspace.innerHTML = '<div class="mast"><div class="eyebrow">' + esc(date(data.now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) +
    '</div><div class="mast-title"><h1>' + esc(titles[view]) + '</h1><span class="local">' +
    (pilot ? 'Local pilot' : 'Local simulation') + '</span>' +
    '<div class="mast-tools"><button class="secondary" data-assist>✦ Assistant</button>' +
    '<button class="primary" data-schedule="add"><span aria-hidden="true">+</span> New interview</button></div></div><p>' +
    esc(time(data.now)) + ' IST · ' + (pilot ? 'Simulated delivery' : 'Demo clock') + '</p></div>' +
    (view === 'queue' ? '<div class="metrics">' + counts.map(([count,label,style,description]) => '<div class="metric ' + style +
      '"><span>' + esc(label) + '</span><strong>' + count + '</strong><small>' + esc(description) +
      '</small></div>').join('') + '</div>' : '') +
    (view === 'insights' ? '<div id="insights"></div>' : view === 'actions' ? actionLog() : data.interviews.length ? '<div class="split' + (detailOpen ? ' detail-open' : '') + '">' +
      (view === 'queue' ? signalList() : interviewList()) + inspector() + '</div>' :
      '<section class="panel empty"><h2>Start your interview roster</h2><p>Choose New interview to schedule a round or log a past interview and record feedback.</p></section>')
  if (view === 'insights') renderInsights(document.querySelector('#insights'), data.interviews)
  releaseVoice = mountVoice(document.querySelector('#note-form'))
}
function focusDetail() {
  const title = workspace.querySelector('.person h2')
  if (title) {
    title.tabIndex = -1
    title.focus({ preventScroll: true })
    if (matchMedia('(max-width: 760px)').matches) title.closest('.inspector').scrollIntoView({ block: 'start' })
  }
}
async function loadWorkspace() {
  workspace.innerHTML = '<p class="loading" role="status">Loading recruiter workspace…</p>'
  showNotice('')
  try { await refresh() }
  catch (err) {
    workspace.innerHTML = '<section class="panel empty"><h2>Workspace unavailable</h2><p>' +
      esc(err.message) + '</p><button class="secondary" data-retry>Retry workspace</button></section>'
  }
}
function openDraft(a) {
  dialogContent.innerHTML = '<div class="dialog-head"><span class="eyebrow">Recruiter review</span><button class="close" aria-label="Close review" data-close>×</button></div><h2 id="review-title">' +
    esc(a.title) + '</h2>' + chip(a.status,a.status) + '<dl><dt>Recipient</dt><dd>' + esc(a.recipient) +
    '</dd><dt>Exact draft</dt><dd class="draft">' + esc(a.draft) + '</dd></dl><p class="sim-note">' +
    ({ pending: 'Approval records a simulated delivery in this workspace.', approved: 'Simulated delivery recorded in this workspace.', rejected: 'The recruiter rejected this draft.', stale: 'The interview evidence changed after this draft was prepared.' })[a.status] +
    '</p><div class="dialog-buttons">' + (a.status === 'pending' ? '<button class="secondary" data-decide="reject" data-id="' + esc(a.id) +
      '">Reject</button><button class="primary" data-decide="approve" data-id="' + esc(a.id) +
      '">Approve simulation</button>' : '<button class="secondary" data-close>Close</button>') + '</div><p id="dialog-error" role="alert"></p>'
  if (!review.open) review.showModal()
}

function showFields(id, visible) {
  const fields = document.getElementById(id)
  fields.hidden = fields.disabled = !visible
}
function suggestions(id, values) {
  document.getElementById(id).replaceChildren(...[...new Set(values)].sort().map(value => new Option(value, value)))
}
function openSchedule(action) {
  const adding = action === 'add'
  const cancelling = action === 'cancel'
  const { interview } = selection()
  if (!adding && !editable(interview)) return
  scheduleForm.reset()
  scheduleError.textContent = ''
  scheduleForm.dataset.action = action
  scheduleForm.dataset.id = adding ? '' : interview.id
  scheduleForm.dataset.expectedStart = adding ? '' : interview.startsAt
  scheduleForm.dataset.expectedRevision = adding ? '' : String(interview.scheduleRevision ?? 0)
  document.querySelector('#schedule-title').textContent = adding ? 'New interview' : cancelling ? 'Cancel this interview?' : 'Reschedule interview'
  document.querySelector('#schedule-context').textContent = adding ? '' :
    [interview.candidate, interview.candidateId, interview.round, ...interview.panelists, slot(interview)].join(' · ')
  saveInterview.textContent = adding ? 'Save interview' : cancelling ? 'Confirm cancellation' : 'Save new time'
  saveInterview.classList.toggle('destructive', cancelling)
  showFields('intake', adding)
  showFields('new-candidate', adding)
  showFields('timing', !cancelling)
  if (adding) {
    const people = [...new Map(data.interviews.map(i => [i.candidateId, i])).values()]
    people.sort((a, b) => a.candidate.localeCompare(b.candidate))
    picker.replaceChildren(new Option('New candidate', ''), ...people.map(i =>
      new Option([i.candidate, i.candidateId, i.role].join(' · '), i.candidateId)))
    suggestions('roles', people.map(i => i.role))
    suggestions('panelists', data.interviews.flatMap(i => i.panelists))
  }
  if (!cancelling) {
    // Date and time inputs contain wall time. Use IST even on machines in another zone.
    const wall = new Date(Date.parse(adding ? data.now : interview.startsAt) + 330 * 60000).toISOString()
    scheduleForm.elements.date.value = wall.slice(0, 10)
    scheduleForm.elements.time.value = adding ? '' : wall.slice(11, 16)
    document.querySelector('#time-hint').textContent = adding
      ? '60 minutes. Enter a past time to log a previous interview.'
      : 'Choose a future start for this 60-minute interview.'
  }
  const choices = document.querySelector('#alternatives')
  choices.innerHTML = ''
  if (action === 'move') {
    const slots = alternatives(data, interview)
    choices.innerHTML = slots.length ? '<small>Open in this roster · weekdays 10–17 IST. Confirm availability separately.</small>' +
      '<div class="prompts">' + slots.map(s => '<button type="button" class="secondary" data-slot="' + esc(s) + '">' +
        esc(date(s + ':00+05:30', {weekday:'short', day:'numeric', month:'short', hour:'numeric', minute:'2-digit'})) + '</button>').join('') +
      '</div>' : '<small>No later weekday slots found in the next seven days.</small>'
  }
  schedule.showModal()
  if (cancelling) scheduleForm.querySelector('[data-dismiss]').focus()
  else if (adding) picker.focus()
  else scheduleForm.elements.date.focus()
}
picker.addEventListener('change', () => {
  showFields('new-candidate', !picker.value)
  scheduleError.textContent = ''
})
schedule.addEventListener('cancel', e => { if (busy) e.preventDefault() })
function showScheduleError(message) {
  scheduleError.textContent = message
  scheduleError.scrollIntoView({ block: 'nearest' })
}
scheduleForm.addEventListener('submit', async e => {
  e.preventDefault()
  if (busy) return
  const { action, id, expectedStart, expectedRevision } = scheduleForm.dataset
  const fields = new FormData(scheduleForm)
  const startsAt = fields.get('date') + 'T' + fields.get('time') + ':00+05:30'
  const adding = action === 'add'
  const cancelling = action === 'cancel'
  const existing = data.interviews.find(i => i.candidateId === picker.value)
  if (adding && !existing && data.interviews.some(i => i.candidateId === fields.get('candidateId').trim())) {
    scheduleForm.elements.candidateId.focus({ preventScroll: true })
    showScheduleError('That ID is already in use. Choose the existing candidate or enter a different ID.')
    return
  }
  const payload = adding ? {
    candidateId: existing?.candidateId ?? fields.get('candidateId'),
    candidate: existing?.candidate ?? fields.get('candidate'),
    role: existing?.role ?? fields.get('role'),
    round: fields.get('round'), panelist: fields.get('panelist'), startsAt
  } : { interviewId: id, expectedStart, expectedRevision: Number(expectedRevision),
    ...(cancelling ? { status: 'cancelled' } : { startsAt }) }
  if (adding && fields.get('offerDue')) payload.offerDue = fields.get('offerDue')
  busy = true
  saveInterview.disabled = true
  scheduleError.textContent = ''
  try {
    const item = await api(adding ? '/api/interviews' : '/api/change-interview', payload)
    schedule.close()
    view = 'interviews'
    query = ''
    selectedInterviewId = item.id
    detailOpen = true
    detailTab = 'brief'
    await refresh()
    focusDetail()
    showNotice((cancelling ? 'Interview cancelled' : 'Interview saved') + ' for ' + item.candidate + '. No messages were sent.')
  } catch (err) {
    if (schedule.open) showScheduleError(err.message)
    else showNotice('The change was saved. Refresh to see the updated roster.', true)
  } finally {
    busy = false
    saveInterview.disabled = false
  }
})
const assistant = document.querySelector('#assistant')
const chat = document.querySelector('#chat')
const chatForm = document.querySelector('#chat-form')
const log = document.querySelector('#messages')
const chatStatus = document.querySelector('#chat-status')
let conversation
function forget(threadId) {
  if (threadId) api('/api/chat/end',{threadId}).catch(()=>{}) // server also expires idle sessions
}
chat.addEventListener('close', () => {
  forget(conversation?.threadId)
  conversation = undefined
  log.replaceChildren()
  chatStatus.textContent = ''
  chatForm.reset()
})
function line(speaker,text) {
  const bubble = document.createElement('p')
  bubble.className = speaker
  bubble.textContent = text
  log.append(bubble)
  log.scrollTop = log.scrollHeight
}
chatForm.addEventListener('submit', async e => {
  e.preventDefault()
  const current = conversation
  const message = chatForm.elements.message.value.trim()
  if (!message || !current || current.busy) return
  current.busy = true
  chat.querySelectorAll('[data-prompt],form button').forEach(b=>b.disabled=true)
  line('recruiter',message)
  chatForm.reset()
  chatStatus.textContent = 'Eve is checking the record…'
  try {
    const response = await api('/api/chat',{candidateId:current.candidateId,threadId:current.threadId,message})
    if (current !== conversation) return forget(response.threadId)
    current.threadId = response.threadId
    line('eve',response.source === 'tracker' ? 'Tracker fallback · Recorded notes\n'+response.answer : response.answer.replaceAll('**',''))
    if (!current.shownSources && response.sources?.length) {
      line('record','Tracker · verified follow-ups\n' + response.sources.map(s=>s.round + ' · ' + s.owner + '\n' + s.question).join('\n\n'))
      current.shownSources = true
    }
    chatStatus.textContent = response.source === 'tracker' ? 'Eve returned an unusable response. Showing source notes.' : 'Eve · Generated answer. No action taken.'
  } catch (err) {
    if (current !== conversation) return
    forget(current.threadId)
    current.threadId = undefined
    line('eve',err.message)
    chatStatus.textContent = 'The next question will start a new session.'
  } finally {
    if (current === conversation) {
      current.busy = false
      chat.querySelectorAll('[data-prompt],form button').forEach(b=>b.disabled=false)
      chatForm.elements.message.focus()
    }
  }
})
const question = document.querySelector('#question')
const answers = document.querySelector('#answers')
let searchVersion = 0
assistant.addEventListener('close', () => { searchVersion++; answers.replaceChildren() })
async function searchTracker(text) {
  const version = ++searchVersion
  question.elements.question.value = text
  answers.textContent = 'Checking the tracker…'
  try {
    const snapshot = await api('/api/snapshot')
    if (!assistant.open || version !== searchVersion) return
    const [title, rows] = findWork(snapshot, text)
    answers.innerHTML = '<h3>' + esc(title) + ' · ' + rows.length + '</h3>' +
      rows.map(({item, risk, action}) => '<article><strong>' + esc(item.candidate) + '</strong><small>' +
        esc(item.candidateId + ' · ' + item.round + ' · ' + slot(item)) + '</small><p>' +
        esc(risk?.reason ?? action?.title ?? roundStatus(item)) + '</p>' +
        (risk ? '<small>' + esc(risk.owner + ' · ' + risk.nextStep) + '</small>' : '') +
        '<div class="prompts"><button class="secondary" data-open-round="' + esc(item.id) + '" data-signal="' +
        esc(risk?.id) + '" data-draft="' + esc(action?.id) + '">' +
        (action ? 'Review draft' : risk ? 'Inspect evidence' : 'Open round') + '</button>' +
        (risk && snapshot.eveEnabled ? '<button class="primary" data-question="' + esc(risk.id) +
          '" data-candidate="' + esc(item.candidateId) + '">Ask Eve</button>' : '') +
        '</div><p class="response">' + (risk && !snapshot.eveEnabled ? 'Eve offline · Tracker question: ' +
          esc(risk.clarificationQuestion) : '') + '</p></article>').join('') +
      (rows.length ? '' : '<p>No matching records.</p>')
  } catch (err) { if (version === searchVersion) answers.textContent = err.message }
}
question.addEventListener('submit', e => { e.preventDefault(); searchTracker(question.elements.question.value) })
assistant.addEventListener('click', async e => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.hasAttribute('data-exit')) return assistant.close()
  if (b.matches('#assistant > .prompts > button')) return searchTracker(b.textContent)
  if (b.dataset.question) {
    const out = b.closest('article').querySelector('.response')
    b.disabled = true
    out.textContent = 'Asking Eve…'
    try {
      const result = await api('/api/ask-eve', {candidateId:b.dataset.candidate, riskId:b.dataset.question})
      out.textContent = (result.source === 'eve' ? 'Eve' : 'Tracker fallback') + ' · ' + result.answer
    } catch (err) { out.textContent = err.message }
    finally { b.disabled = false }
  }
  if (b.dataset.openRound) {
    const { openRound, signal, draft } = b.dataset
    assistant.close()
    try {
      const latest = await api('/api/snapshot')
      if (draft) {
        const action = latest.actions.find(a => a.id === draft && a.status === 'pending')
        if (!action) throw new Error('This draft is no longer pending. Check the action log.')
        data = latest
        openDraft(action)
        return
      }
      if (!latest.interviews.some(i => i.id === openRound) ||
          (signal && !latest.risks.some(r => r.id === signal && r.interviewId === openRound)))
        throw new Error('The tracker changed. Search again.')
      data = latest
      query = ''
      severity = 'all'
      view = signal ? 'queue' : 'interviews'
      selectedInterviewId = openRound
      if (signal) selectedRiskId = signal
      detailTab = signal ? 'signal' : 'brief'
      detailOpen = true
      if (!signal) await loadBrief()
      render()
      focusDetail()
    } catch (err) { showNotice(err.message, true) }
  }
})
async function handleClick(e) {
  const b = e.target.closest('button')
  if (!b || busy) return
  if (b.dataset.resolveMessage) {
    const risk = data.risks.find(r => r.id === b.dataset.resolveMessage)
    if (!risk?.messageVersion || !confirm('Close this message risk and retire pending drafts? Other recorded risks may still apply.')) return
    busy = true
    try {
      await api('/api/resolve-incoming',{interviewId:risk.interviewId,kind:risk.kind,version:risk.messageVersion})
      await refresh()
      showNotice('Message resolved. No reply was sent.')
    } finally { busy = false }
    return
  }
  if (b.hasAttribute('data-incoming')) {
    if (workspace.querySelector('#note-form textarea[readonly]')) {
      showNotice('Finish dictation before reviewing a message.',true)
      return
    }
    const { reviewMessage } = await import('./incoming.js')
    const { interview } = selection()
    if (!interview) return
    reviewMessage(interview, data.now, api, editable(interview) ? requestedDay => {
      if (selection().interview?.id !== interview.id) return
      openSchedule('move')
      scheduleForm.elements.date.value = requestedDay || ''
      scheduleForm.elements.time.value = ''
    } : null, async () => {
      showNotice('Saved as a private note for ' + interview.candidate + ' · ' + interview.round)
      if (selection().interview?.id !== interview.id || detailTab !== 'brief') return
      await loadBrief()
      const notes = workspace.querySelector('.recruiter-notes')
      if (notes && brief && detailTab === 'brief' && selection().interview?.id === interview.id) {
        const draft = notes.querySelector('textarea').value
        notes.outerHTML = privateNotes(interview)
        workspace.querySelector('.recruiter-notes textarea').value = draft
      }
    }, async updated => {
      const snapshot = await api('/api/snapshot')
      const kinds = updated.map(k => k === 'offer' ? 'offer-deadline' : 'candidate-message')
      const target = snapshot.risks.find(r => r.interviewId === interview.id && kinds.includes(r.kind))
      if (!target) { showNotice('No new risks. This message may already be recorded.'); return }
      const draft = workspace.querySelector('#recruiter-note-form textarea')?.value ||
        workspace.querySelector('#note-form textarea')?.value
      if (draft) {
        data = snapshot
        const lane = workspace.querySelector('.lane')
        if (view === 'queue' && lane) lane.outerHTML = signalList()
        showNotice('Risks updated. Save your unsaved notes before reopening the queue.')
        return
      }
      data = snapshot
      view = 'queue'
      severity = 'all'
      selectedRiskId = target.id
      detailOpen = true
      detailTab = 'signal'
      briefRequest++
      render()
      focusDetail()
      showNotice('Risk queue updated for ' + interview.candidate + '. Check the evidence before preparing a reply.')
    })
    return
  }
  if (b.hasAttribute('data-chat')) {
    const {interview} = selection()
    conversation = {candidateId:interview.candidateId}
    chat.querySelectorAll('[data-prompt],form button').forEach(b=>b.disabled=false)
    document.querySelector('#chat-title').textContent = interview.candidate + ' · ' + interview.candidateId
    chat.showModal()
    return
  }
  if (b.hasAttribute('data-end-chat')) return chat.close()
  if (b.hasAttribute('data-prompt')) {
    chatForm.elements.message.value = b.dataset.prompt || b.textContent
    return chatForm.requestSubmit()
  }
  if (b.hasAttribute('data-assist')) {
    assistant.showModal()
    searchTracker('Who is waiting?')
    question.elements.question.select()
    return
  }
  if (b.dataset.slot) {
    const [day, time] = b.dataset.slot.split('T')
    scheduleForm.elements.date.value = day
    scheduleForm.elements.time.value = time
    scheduleError.textContent = ''
    return
  }
  if (b.hasAttribute('data-retry')) { await loadWorkspace(); return }
  if (b.hasAttribute('data-close')) { review.close(); return }
  if (b.hasAttribute('data-back')) {
    detailOpen = false
    render()
    workspace.querySelector('.row.selected')?.focus()
    return
  }
  if (!data) return
  if (b.dataset.schedule) { openSchedule(b.dataset.schedule); return }
  if (b.hasAttribute('data-dismiss')) { schedule.close(); return }
  if (b.dataset.severity) {
    severity = b.dataset.severity
    if (!data.risks.some(r => r.id === selectedRiskId && (severity === 'all' || r.severity === severity))) {
      selectedRiskId = data.risks.find(r => severity === 'all' || r.severity === severity)?.id
    }
    detailTab = 'signal'
    render()
    workspace.querySelector('.filters [aria-pressed=true]')?.focus()
    return
  }
  if (b.hasAttribute('data-ask-eve')) {
    const turn = { candidateId: brief.candidateId, riskId: b.dataset.askEve }
    eveTurn = turn
    const answer = document.querySelector('#eve-answer')
    b.disabled = true
    answer.textContent = 'Eve is reviewing the recorded evidence…'
    try {
      const result = await api('/api/ask-eve', turn)
      if (eveTurn === turn) answer.textContent = result.source === 'eve'
        ? 'Eve’s question for ' + result.owner + '\n' + result.answer
        : 'Tracker fallback · Eve’s wording did not match the recorded risk. Use the tracker question above.'
    } catch (err) {
      if (eveTurn === turn) answer.textContent = err.message
    } finally { b.disabled = false }
    return
  }
  if (b.dataset.view || b.dataset.risk || b.dataset.person || b.dataset.tab) {
    showNotice('')
    if (b.dataset.view) {
      view = b.dataset.view
      detailOpen = false
      detailTab = view === 'interviews' ? 'brief' : 'signal'
      await refresh()
      return
    }
    if (b.dataset.risk || b.dataset.person) detailOpen = true
    if (b.dataset.risk) { selectedRiskId = b.dataset.risk; detailTab = 'signal' }
    if (b.dataset.person) { selectedInterviewId = b.dataset.person; detailTab = 'brief' }
    if (b.dataset.tab) detailTab = b.dataset.tab
    if (detailTab === 'brief') {
      const pending = loadBrief()
      const request = briefRequest
      render()
      await pending
      if (request !== briefRequest || detailTab !== 'brief') return
    }
    render()
    if (b.dataset.risk || b.dataset.person) {
      focusDetail()
    } else if (b.dataset.tab) {
      workspace.querySelector('.tabs button[aria-pressed=true]')?.focus()
    }
    return
  }
  if (b.dataset.review) { openDraft(data.actions.find(a => a.id === b.dataset.review)); return }
  if (!b.dataset.propose && !b.dataset.decide) return
  busy = true
  b.disabled = true
  try {
    if (b.dataset.propose) {
      const risk = data.risks.find(r => r.id === b.dataset.propose)
      const a = await api('/api/propose', { interviewId: risk.interviewId, kind: risk.kind })
      await refresh()
      openDraft(a)
    } else {
      const approve = b.dataset.decide === 'approve'
      await api('/api/decide', { actionId: b.dataset.id, approve })
      review.close()
      await refresh()
      showNotice(approve ? 'Approved. Simulated delivery recorded in the action log.' : 'Draft rejected. Decision recorded in the action log.')
    }
  } catch (err) {
    await refresh()
    if (review.open) {
      const current = data.actions.find(a => a.id === b.dataset.id)
      if (current) openDraft(current)
      document.querySelector('#dialog-error').textContent = err.message
    } else showNotice(err.message, true)
  } finally { busy = false; b.disabled = false }
}
document.addEventListener('click', e => handleClick(e).catch(err => showNotice(err.message, true)))
document.addEventListener('input', e => {
  if (e.target.id !== 'search' || view !== 'interviews') return
  query = e.target.value
  const { interview } = selection()
  if (interview && !matchesQuery(interview)) {
    selectedInterviewId = null
    detailOpen = false
    briefRequest++
    brief = briefError = eveTurn = undefined
    workspace.querySelector('.split').classList.remove('detail-open')
    releaseVoice()
    workspace.querySelector('.inspector').outerHTML = inspector()
  }
  document.querySelector('#roster').innerHTML = interviewRows()
})
document.addEventListener('submit', async e => {
  const recruiter = e.target.id === 'recruiter-note-form'
  if (!recruiter && e.target.id !== 'note-form') return
  e.preventDefault()
  if (!recruiter && e.target.elements.text.readOnly) return
  if (busy) return
  busy = true
  const form = e.target
  const button = form.querySelector('button:not([type=button])')
  const dictate = form.querySelector('[data-dictate]')
  const canDictate = dictate && !dictate.disabled
  if (dictate) dictate.disabled = true
  button.disabled = true
  try {
    const fields = new FormData(form)
    const payload = { interviewId: form.dataset.id, text: fields.get('text') }
    if (!recruiter) payload.panelist = fields.get('panelist')
    await api(recruiter ? '/api/recruiter-note' : '/api/feedback', payload)
    await refresh()
    showNotice(recruiter ? 'Private note saved for this round.' : 'Panel feedback recorded. The queue and manager brief now reflect the new evidence.')
  } catch (err) {
    showNotice(err.message, true)
    notice.scrollIntoView({ block: 'nearest' })
  }
  finally { busy = false; button.disabled = false; if (canDictate) dictate.disabled = false }
})
// Never replace a draft in progress when an external calendar changes.
function revisions(snapshot) {
  return JSON.stringify(snapshot.interviews.filter(i=>i.calendar).map(i=>[i.id,i.calendar.updatedAt]).sort())
}
const calendarRefresh = document.querySelector('#calendar-refresh')
calendarRefresh.onclick = () => {
  if (busy) return
  if ([...workspace.querySelectorAll('textarea')].some(t=>t.value) &&
      !confirm('Discard unsaved notes and refresh the tracker?')) return
  refresh().catch(err=>showNotice(err.message,true))
}
let checking = false
setInterval(async () => {
  if (!data || document.hidden || busy || checking || !calendarRefresh.hidden) return
  checking = true
  try {
    const latest = await api('/api/snapshot')
    if (revisions(latest) !== revisions(data)) calendarRefresh.hidden = false
  } catch { showNotice('Could not check the tracker for calendar changes.',true) }
  finally { checking = false }
},30000)
loadWorkspace()
