const key = s => s.replace(/[\u00ad\u200b\u2060\ufeff]/gu,'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ')
const words = s => key(s).split(/[^\p{L}\p{M}\p{N}-]+/u).filter(Boolean)

// Local search only. Model requests are explicitly scoped to a selected risk.
export function findWork({ interviews, risks, actions }, question) {
  const terms = words(question)
  const has = (...choices) => choices.some(w => terms.includes(w))
  const cards = risks.map(risk => ({risk, item: interviews.find(i => i.id === risk.interviewId)}))
    .filter(c => c.item && c.item.status !== 'cancelled')
  const ids = interviews.filter(i => key(question) === i.candidateId)
  const named = ids.length ? ids : interviews.filter(i => words(i.candidate).every(w => terms.includes(w)))
  const matches = named.length ? named : interviews.filter(i =>
    words(i.candidate).some(w => w.length >= 3 && terms.includes(w)))
  const preset = ['who is waiting?', 'missing feedback', 'high priority', 'pending drafts'].includes(key(question))
  if (matches.length && !preset) {
    const multiple = new Set(matches.map(i => i.candidateId)).size > 1
    return [multiple ? 'Several candidates match. Choose a round.' : 'Matching rounds',
      matches.flatMap(item => {
        const open = cards.filter(c => c.item.id === item.id)
        return open.length ? open : [{item}]
      })]
  }
  if (has('waiting','reply','replies','offers','offer','deadline','deadlines'))
    return ['Waiting on us · candidate messages and offer deadlines', cards.filter(c => ['repair-link','offer-deadline','candidate-message'].includes(c.risk.kind))]
  if (has('feedback','notes','panelists'))
    return ['Panel feedback to clarify', cards.filter(c => c.risk.kind.includes('feedback') || c.risk.kind === 'follow-up')]
  if (has('approvals','approval','drafts','review'))
    return ['Drafts awaiting review', actions.filter(a => a.status === 'pending')
      .map(action => ({action, item: interviews.find(i => i.id === action.interviewId)})).filter(c => c.item)]
  if (has('urgent','high','priority')) return ['High priority', cards.filter(c => c.risk.severity === 'high')]
  if (has('risks','risk','attention','queue')) return ['Open risks', cards]
  return ['Try a candidate name, exact ID, or a suggested question.', []]
}

// Suggestions only. The store checks the slot and revision again on save.
export function alternatives({interviews, now}, item) {
  const hour = 3600000
  const busy = interviews.filter(i => i.id !== item.id && i.status !== 'cancelled' &&
    (i.candidateId === item.candidateId || i.panelists.some(p => item.panelists.some(q => key(p) === key(q)))))
  const options = []
  const clock = new Date(Math.max(Date.parse(now), Date.parse(item.startsAt)) + 330 * 60000)
  clock.setUTCMinutes(0, 0, 0)
  for (let n = 0; n < 168 && options.length < 3; n++) {
    clock.setUTCHours(clock.getUTCHours() + 1)
    if ([0,6].includes(clock.getUTCDay()) || clock.getUTCHours() < 10 || clock.getUTCHours() >= 17) continue
    const start = clock.getTime() - 330 * 60000
    if (!busy.some(i => Math.abs(Date.parse(i.startsAt) - start) < hour)) options.push(clock.toISOString().slice(0,16))
  }
  return options
}
