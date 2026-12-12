const workspace = document.querySelector('#workspace')
const review = document.querySelector('#review')
const dialogContent = document.querySelector('#dialog-content')
const notice = document.querySelector('#feedback-message')
let data
let view = 'queue'
let selectedRiskId
let selectedInterviewId
let detailTab = 'signal'
let brief
let briefError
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
const day = value => date(value, { weekday: 'short', day: 'numeric', month: 'short' })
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
  if (!data.risks.some(r => r.id === selectedRiskId)) {
    selectedRiskId = data.risks.find(r => severity === 'all' || r.severity === severity)?.id
    if (view === 'queue') detailOpen = false
  }
  if (!data.interviews.some(i => i.id === selectedInterviewId)) selectedInterviewId = data.interviews[0]?.id
  if (detailTab === 'brief' && view !== 'actions') await loadBrief()
  render()
}
function selection() {
  const risk = data.risks.find(r => r.id === selectedRiskId)
  const interview = data.interviews.find(i => i.id === (view === 'queue' ? risk?.interviewId : selectedInterviewId))
  return { interview, risk: view === 'queue' ? risk : null }
}
async function loadBrief() {
  eveTurn = undefined
  const candidate = selection().interview?.candidateId
  brief = undefined
  briefError = undefined
  if (!candidate) return
  try {
    const result = await api('/api/brief/' + encodeURIComponent(candidate))
    if (selection().interview?.candidateId === candidate) brief = result
  } catch (err) {
    if (selection().interview?.candidateId === candidate) briefError = err.message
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
        esc(person.candidate + ' · ' + person.round) + '</small></button>'
    }).join('') || '<p class="empty">' + (severity === 'all' ? 'No current risks.' : 'No risks at this severity.') + '</p>') + '</div></section>'
}
function interviewRows() {
  const matches = data.interviews.filter(i => (i.candidate + ' ' + i.role + ' ' + i.round).toLowerCase().includes(query.toLowerCase()))
  return matches.map(i => '<button class="row ' + (i.id === selectedInterviewId ? 'selected' : '') +
    '" data-person="' + esc(i.id) + '" aria-pressed="' + (i.id === selectedInterviewId) + '"><span class="row-top"><small>' +
    esc(day(i.startsAt) + ' · ' + time(i.startsAt)) + '</small>' + chip(i.status, '') + '</span><strong>' +
    esc(i.candidate) + '</strong><small>' + esc(i.role + ' · ' + i.round) + '</small></button>').join('') ||
    '<p class="empty">No interviews match this search.</p>'
}
function interviewList() {
  return '<section class="lane panel" aria-label="Interviews"><div class="section-head"><h2>Weekly roster</h2><small>' + data.interviews.length +
    ' interviews</small></div><label class="search">Find an interview<input id="search" type="search" value="' +
    esc(query) + '" placeholder="Candidate, role or round"></label><div id="roster" class="list">' + interviewRows() + '</div></section>'
}
function clarification(risk) {
  if (!risk) return '<p>No open tracker risk needs clarification.</p>'
  return '<section class="eve" aria-label="Risk clarification"><div class="eyebrow">Tracker follow-up</div><h3>' +
    esc(risk.title) + '</h3><p>Owner · ' + esc(risk.owner) + '</p><p>' + esc(risk.nextStep) +
    '</p><details><summary>Source evidence (' + risk.evidence.length + ')</summary>' + evidence(risk.evidence) +
    '</details><p class="tracker-question"><b>Tracker question</b><br>' + esc(risk.clarificationQuestion) +
    '</p><button type="button" class="secondary" data-ask-eve="' + esc(risk.id) + '"' +
    (data.eveEnabled ? '' : ' disabled') + '>Ask Eve</button>' + (data.eveEnabled ? '' : '<small>Agent connection is off.</small>') +
    '<div id="eve-answer" aria-live="polite"></div></section>'
}
function briefBody(b, selected) {
  if (briefError) return '<div class="empty"><h3>Manager brief unavailable</h3><p>' +
    esc(briefError) + '</p><button class="secondary" data-tab="brief">Retry brief</button></div>'
  if (!b) return '<p class="loading" role="status">Loading manager brief…</p>'
  const risk = b.risks.find(r => r.id === selected?.id) ?? b.risks[0]
  return '<h3>Manager brief</h3><p>' + esc(b.summary) + '</p>' +
    '<h3>Interview history</h3><ul class="history">' + [...b.interviews].reverse().map(i =>
      '<li><div class="eyebrow">' + esc(day(i.startsAt) + ' · ' + i.status) + '</div><strong>' + esc(i.round) +
      '</strong><small>' + esc(i.panelists.join(', ')) + '</small>' + (i.feedback.map(f =>
        '<blockquote><b>' + esc(f.panelist) + '</b><p>' + esc(f.text) + '</p></blockquote>').join('') ||
        '<p class="muted">No feedback recorded.</p>') + '</li>').join('') + '</ul>' + clarification(risk) +
    (b.risks.length > 1 ? '<h3>Other next steps</h3><ul class="steps">' + b.risks.filter(r => r.id !== risk.id)
      .map(r => '<li>' + esc(r.nextStep) + '</li>').join('') + '</ul>' : '') +
    '<details><summary>Brief evidence (' + b.evidence.length + ')</summary>' + evidence(b.evidence) + '</details>'
}
function noteForm(i) {
  if (i.status === 'cancelled' || Date.parse(i.startsAt) > Date.parse(data.now)) return ''
  return '<details class="note"><summary>Record panel feedback</summary><form id="note-form" data-id="' + esc(i.id) +
    '"><label>Panelist<select name="panelist">' + i.panelists.map(p => '<option>' + esc(p) + '</option>').join('') +
    '</select></label><label>Feedback<textarea name="text" required maxlength="4000" rows="3"></textarea></label><button class="secondary">Save feedback</button></form></details>'
}
function signalBody(r) {
  const actions = data.actions.filter(a => a.kind === r.kind && a.interviewId === r.interviewId)
  const pending = actions.find(a => a.status === 'pending')
  const label = actions.some(a => a.status === 'approved') ? 'Review follow-up' : 'Prepare draft'
  const button = pending
    ? '<button class="primary" data-review="' + esc(pending.id) + '">Review draft <span>→</span></button>'
    : '<button class="primary" data-propose="' + esc(r.id) + '">' + label + ' <span>→</span></button>'
  return '<h3>' + esc(r.title) + '</h3><p>' + esc(r.reason) + '</p><h3>Evidence</h3>' +
    evidence(r.evidence) + '<div class="next"><div><div class="eyebrow">Next action · ' +
    esc(r.owner) + '</div><p>' + esc(r.nextStep) + '</p></div>' + button + '</div>'
}
function inspector() {
  const { interview: i, risk: r } = selection()
  if (!i) return '<section class="panel"><p class="empty">Select an interview to see its details.</p></section>'
  return '<section class="panel inspector" aria-label="Candidate details">' +
    '<button class="back secondary" data-back type="button">← Back to list</button><header class="person"><span class="avatar" aria-hidden="true">' +
    esc(initials(i.candidate)) + '</span><div><h2>' + esc(i.candidate) + '</h2><small>' + esc(i.role + ' · ' + i.round) +
    '</small></div>' + (r ? chip(r.severity, r.severity) : '') + '</header><div class="tabs" aria-label="Interview views">' +
    (r ? '<button data-tab="signal" aria-pressed="' + (detailTab === 'signal') + '">Signal detail</button>' : '') +
    '<button data-tab="brief" aria-pressed="' + (detailTab === 'brief') + '">Manager brief</button></div><div class="panel-body">' +
    (r && detailTab === 'signal' ? signalBody(r) : briefBody(brief, r)) + noteForm(i) + '</div></section>'
}
function actionLog() {
  if (!data.actions.length) return '<section class="panel empty"><h2>No actions yet</h2><p>Open a queue signal and prepare a draft to start a review.</p></section>'
  return '<section aria-label="Action log" class="log panel">' + [...data.actions].sort((a,b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))).map(a => {
      const i = data.interviews.find(i => i.id === a.interviewId)
      return '<button class="log-row" data-review="' + esc(a.id) + '"><span><strong>' + esc(a.title) +
        '</strong><small>' + esc((i?.candidate || '') + ' · To ' + a.recipient) + '</small></span>' + chip(a.status, a.status) + '</button>'
    }).join('') + '</section>'
}
function render() {
  const titles = { queue: 'Wednesday queue', interviews: 'Interviews', actions: 'Action log' }
  document.querySelectorAll('[data-view]').forEach(b => { if (b.dataset.view === view) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current') })
  const counts = [
    [data.interviews.length, 'Interviews this week', 'week', new Set(data.interviews.map(i => i.role)).size + ' roles'],
    [data.risks.length, 'Risk signals', 'signals', data.risks.filter(r => r.severity === 'high').length + ' high severity'],
    [data.actions.filter(a => a.status === 'pending').length, 'Drafts awaiting review', 'drafts', 'Recruiter sign-off']
  ]
  workspace.innerHTML = '<div class="mast"><div class="eyebrow">' + esc(date(data.now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) +
    '</div><div class="mast-title"><h1>' + titles[view] + '</h1><span class="local">Local simulation</span></div><p>' +
    esc(time(data.now)) + ' IST · Fictional interview data</p></div>' +
    (view === 'queue' ? '<div class="metrics">' + counts.map(([count,label,style,description]) => '<div class="metric ' + style +
      '"><span>' + esc(label) + '</span><strong>' + count + '</strong><small>' + esc(description) +
      '</small></div>').join('') + '</div>' : '') +
    (view === 'actions' ? actionLog() : '<div class="split' + (detailOpen ? ' detail-open' : '') + '">' +
      (view === 'queue' ? signalList() : interviewList()) + inspector() + '</div>')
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
async function handleClick(e) {
  const b = e.target.closest('button')
  if (!b || busy) return
  if (b.hasAttribute('data-retry')) { await loadWorkspace(); return }
  if (b.hasAttribute('data-close')) { review.close(); return }
  if (b.hasAttribute('data-back')) {
    detailOpen = false
    render()
    workspace.querySelector('.row.selected')?.focus()
    return
  }
  if (!data) return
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
      render()
      await pending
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
  if (e.target.id === 'search') { query = e.target.value; document.querySelector('#roster').innerHTML = interviewRows() }
})
document.addEventListener('submit', async e => {
  if (e.target.id !== 'note-form') return
  e.preventDefault()
  if (busy) return
  busy = true
  const form = e.target
  const button = form.querySelector('button')
  button.disabled = true
  try {
    const fields = new FormData(form)
    await api('/api/feedback', { interviewId: form.dataset.id, panelist: fields.get('panelist'), text: fields.get('text') })
    await refresh()
    showNotice('Panel feedback recorded. The queue and manager brief now reflect the new evidence.')
  } catch (err) { showNotice(err.message, true) }
  finally { busy = false; button.disabled = false }
})
loadWorkspace()
