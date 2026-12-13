import {incomingMode} from './review-route.mjs';
import {hasConditionalStep, priorConcern, reviewNotes} from './assessment.mjs';

// Parse one candidate's ordered packet only. Never invent a header or
// interpret a pasted command as permission to read the tracker.
export function packetReview(request) {
  if (incomingMode(request)) return null;
  const [, ...lines] = request.trim().split(/\r?\n/);
  const notes = [];
  for (const line of lines) {
    if (line.includes('|')) {
      const fields = line.split('|').map(s => s.trim());
      if (fields.length !== 3 || fields.some(field => !field)) return null;
      const [round, date, panelist] = fields;
      const number = Number(round.match(/^round\s+(\d+)$/i)?.[1]);
      if (notes.length && !(number > notes.at(-1).number)) return null;
      notes.push({round, date, panelist, number, text:''});
    } else if (notes.length) {
      const note = notes.at(-1);
      note.text += (note.text ? '\n' : '') + line;
    } else if (line.trim()) return null;
  }
  if (!notes.length || notes.some(note => !note.text.trim())) return null;
  const context = [];
  const results = notes.map(note => {
    const review = reviewNotes([note], priorConcern(context, [note]));
    context.push({feedback:[note]});
    const uncertain = /^(?:unknown|unassigned|tbd|none|n\/a|-)$/i.test(note.panelist) || /[?&]|\s(?:and|or|ya)\s/i.test(note.panelist);
    if (uncertain) return {status:'recruiter_review'};
    return {...review, conditional:hasConditionalStep(note.text), panelist:note.panelist};
  });
  const priority = ['recruiter_review','clarify_conflict','unassessed','unresolved_concern','needs_detail','needs_recommendation','usable'];
  const rank = result => result.status === 'needs_recommendation' && result.conditional
    ? priority.indexOf('needs_detail') - 0.5 : priority.indexOf(result.status);
  const selected = results.toSorted((a,b) => rank(a) - rank(b))[0];
  const {status, topic, panelist} = selected;
  const owner = status === 'usable' ? 'none' : ['unassessed','recruiter_review'].includes(status) ? 'Recruiter' : panelist;
  const [gap, question] = {
    recruiter_review:['Confirm the source, owner and topic privately before any follow-up.', 'none'],
    clarify_conflict:topic
      ? ['The assessment of ' + topic + ' is contradictory.', 'Did you assess ' + topic + ' in this round?']
      : ['The note gives conflicting next steps.', 'Which recommendation stands for this round?'],
    unassessed:['The panelist did not assess ' + topic + '.', 'Who will assess ' + topic + '?'],
    unresolved_concern:['The later go-ahead leaves an earlier concern open.', topic
      ? 'What did you observe about ' + topic + ', if assessed?' : 'What specific example did you observe in this round?'],
    needs_detail:['No specific observation is recorded.', 'What is one example of what the candidate did during the task?'],
    needs_recommendation:['The next step is open.', 'What next step do you recommend based on that observation?'],
    usable:['none','none']
  }[status];
  const evidence = notes.map(n => ['Evidence', n.panelist, n.round, n.date, n.text.trim()].join(' | '));
  return ['Status | ' + status, ...evidence, 'Gap | ' + gap, 'Owner | ' + owner, 'Question | ' + question].join('\n');
}

export function storedEvidence(interviews) {
  const date = new Intl.DateTimeFormat('en-GB', {
    day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Kolkata'
  });
  return interviews.flatMap(({round, feedback}) => feedback.map(({panelist, text, at}) =>
    ['Evidence', panelist, round, at ? date.format(new Date(at)) : 'unknown', text].join(' | ')));
}
