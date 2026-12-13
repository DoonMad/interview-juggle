import {incomingMode} from './review-route.mjs';
import {decisionOf, hasConditionalStep, observedTopic, priorConcern, reviewNotes} from './assessment.mjs';

export function renderPacket(request) {
  return packetReview(request) ?? 'Recruiter review required. Provide one candidate at a time with a separate header for each note (Round 1 | date or unknown | panelist), followed by the exact observation on the next line. No action taken.';
}

export function privateReviewOnly(request) {
  const header = request.trim().split(/\r?\n/,1)[0].replace(/\bmove forward\b/gi,'');
  return /\b(?:email|send|forward|share|publish|disclose|leak|candidate[- ]facing|tell (?:the |this )?candidate|reply to (?:the |this )?candidate|candidate ko|bhejo)\b/i.test(header);
}

const priority = ['recruiter_review','clarify_conflict','unassessed','unresolved_concern','needs_detail','needs_recommendation','usable'];

// Work only from this turn's returned brief. Never re-read a changing database.
export function storedReviewReply(brief, id) {
  const uncertain = 'Please confirm the candidate ID and review the original feedback privately. No action taken.';
  if (!brief || brief.candidateId !== id || !Array.isArray(brief.interviews) || !Array.isArray(brief.risks)) return uncertain;
  const evidence = storedEvidence(brief.interviews);
  if (!evidence.length) return 'No panel feedback is recorded for this candidate.';
  const risk = brief.risks.filter(r => priority.includes(r.reviewStatus))
    .sort((a,b) => priority.indexOf(a.reviewStatus) - priority.indexOf(b.reviewStatus))[0];
  if (!risk) {
    const notes = brief.interviews.flatMap(i => i.feedback);
    const votes = new Set(notes.map(n => decisionOf(n.text)));
    if (notes.every(n => reviewNotes([n]).status === 'usable') && !(votes.has('advance') && votes.has('decline')))
      return ['Status | usable', ...evidence, 'Gap | none', 'Owner | none', 'Question | none'].join('\n');
    return ['Status | recruiter_review', ...evidence, 'Gap | Verify round coverage and agreement privately.', 'Owner | Recruiter', 'Question | none'].join('\n');
  }
  const round = brief.interviews.find(i => i.id === risk.interviewId);
  if (!round?.feedback.some(n => n.panelist === risk.reviewPanelist)) return uncertain;
  const internal = ['unassessed','recruiter_review'].includes(risk.reviewStatus);
  if (!internal && risk.owner !== risk.reviewPanelist) return uncertain;
  return ['Status | '+risk.reviewStatus, ...evidence, 'Gap | '+risk.reason, 'Owner | '+(internal ? 'Recruiter' : risk.owner),
    'Question | '+(risk.reviewStatus === 'recruiter_review' ? 'none' : risk.clarificationQuestion || 'none')].join('\n');
}

// Parse one candidate's ordered packet only. Never invent a header or
// interpret a pasted command as permission to read the tracker.
export function packetReview(request) {
  if (incomingMode(request) || request.length > 16000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u2028\u2029\u202a-\u202e\u2066-\u2069]|\r(?!\n)/u.test(request)) return null;
  const [, ...lines] = request.trim().split(/\r?\n/);
  const table = /^\s*round\s*\|\s*(?:panelist|interviewer)\s*\|\s*(?:feedback|note)\s*$/i.test(lines[0]);
  if (table) lines.shift();
  const notes = [];
  for (const line of lines) {
    if (line.includes('|')) {
      const fields = line.split('|').map(s => s.trim());
      if (fields.length !== 3 || fields.some(field => !field)) return null;
      const [round, date, panelist] = table ? [fields[0], 'unknown', fields[1]] : fields;
      if (notes.length >= 32 || /^(?:status|owner|gap|question|evidence)$/i.test(round) || round.length > 100 || date.length > 60 || panelist.length > 100) return null;
      const number = Number(round.match(/^round\s+(\d+)$/i)?.[1]);
      if (/^round\s+[-+]?\d/i.test(round) && !(Number.isSafeInteger(number) && number > 0)) return null;
      if (notes.length && !(number > notes.at(-1).number)) return null;
      notes.push({round, date, panelist, number, text:table ? fields[2] : ''});
    } else if (notes.length) {
      if (table && line.trim()) return null;
      const note = notes.at(-1);
      note.text += (note.text ? '\n' : '') + line;
    } else if (line.trim()) return null;
  }
  if (!notes.length || notes.some(note => !note.text.trim())) return null;
  const context = [];
  const results = notes.map((note,index) => {
    const review = reviewNotes([note], priorConcern(context, [note]));
    context.push({feedback:[note]});
    const uncertain = /^(?:unknown|unassigned|tbd|none|n\/a|-)$/i.test(note.panelist) || /[?&]|\s(?:and|or|ya)\s/i.test(note.panelist);
    if (uncertain || /[,;/]|\b(?:unknown|anonymous|unconfirmed|missing)\b/i.test(note.panelist)) return {status:'recruiter_review'};
    if (review.status === 'unassessed' && notes.slice(index+1).some(later => observedTopic(later.text,review.topic)))
      return {status:'usable'};
    return {...review, conditional:hasConditionalStep(note.text), panelist:note.panelist};
  });
  const rank = result => result.status === 'needs_recommendation' && result.conditional
    ? priority.indexOf('needs_detail') - 0.5 : priority.indexOf(result.status);
  const selected = results.toSorted((a,b) => rank(a) - rank(b))[0];
  const {status, topic, panelist} = selected;
  const votes = new Set(notes.map(n => decisionOf(n.text)));
  if (votes.has('advance') && votes.has('decline') && ['usable','needs_detail','needs_recommendation'].includes(status))
    return format(notes,'recruiter_review','The rounds recommend both advance and decline. Reconcile the opposing decisions privately.','Recruiter','none');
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
  return format(notes,status,gap,owner,question);
}

function format(notes,status,gap,owner,question) {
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
