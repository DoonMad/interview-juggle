// Internal print view. Never serialize the dashboard payload or render private notes.
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const time = new Intl.DateTimeFormat('en-IN', {dateStyle:'medium', timeStyle:'short', timeZone:'Asia/Kolkata'})

export function managerPage({candidate, role, interviews, risks}) {
  const rounds = interviews.map(item => {
    const notes = item.panelists.map(panelist => {
      const attributed = item.feedback.filter(note => note.panelist === panelist)
      return '<h3>' + esc(panelist) + '</h3>' +
        (attributed.map(note => '<blockquote>' + esc(note.text) + '</blockquote><small>Recorded ' +
          time.format(new Date(note.at)) + ' IST</small>').join('') || '<p>No panel note recorded.</p>')
    })
    return '<article class="panel"><span class="eyebrow">' + esc(item.status) + '</span><h2>' +
      esc(item.round) + '</h2><p>' + time.format(new Date(item.startsAt)) + ' IST</p>' + notes.join('') + '</article>'
  })
  const questions = risks.filter(r => r.kind.includes('feedback') || r.kind === 'follow-up')
  const agenda = questions.map(r => {
    const item = interviews.find(i => i.id === r.interviewId)
    return '<li><strong>' + esc(item.round) + ' · ' + esc(r.owner) + '</strong><p>' +
      esc(r.reason) + '</p><p>' + esc(r.clarificationQuestion) + '</p></li>'
  })
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Internal hiring review</title><link rel="stylesheet" href="/styles.css"><script type="module" src="/print.js"></script>' +
    '<main id="report"><header><div class="eyebrow">Confidential · Hiring team only</div>' +
    '<button class="primary">Print / Save PDF</button><h1>' + esc(candidate) + '</h1><p>' + esc(role) +
    ' · ' + interviews.length + (interviews.length === 1 ? ' round' : ' rounds') + '</p></header>' +
    '<section><h2>Open feedback questions</h2>' +
    (agenda.length ? '<ol>' + agenda.join('') + '</ol>' : '<p>No open feedback questions flagged. Review the original notes before deciding.</p>') +
    '</section><div class="rounds">' + rounds.join('') + '</div></main></html>'
}
