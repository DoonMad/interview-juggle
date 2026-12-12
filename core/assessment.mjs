import {TIMEZONE, localDate} from './fixtures.mjs';

const when = instant => new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: TIMEZONE
}).format(new Date(instant));
const source = (source, detail) => ({source, detail});
const noteEvidence = note => source('Panel feedback · ' + note.panelist, '“' + note.text + '” · ' + when(note.at) + ' IST');
const calendarEvidence = item => source('Calendar import · ' + item.calendar.eventId,
  'Calendar marked the interview ' + item.status + ' for ' + when(item.startsAt) + ' IST. Source updated ' + when(item.calendar.updatedAt) + ' IST.');
const rating = text => text.match(/\b([1-5])\s*\/\s*5\b/)?.[1];
const advance = /\b(?:go ahead|recommend advancing|advance to|move forward|recommend hire|proceed to|strong hire)\b/i;
const disposition = /\b(?:recommend(?:ation)?\s*[:–-]?\s*(?:advance|advancing|hire|hiring|hold|holding|reject|passing|decline|proceed|yes|no)|no hire|do not (?:hire|advance|proceed)|hold for|reject(?:ed)?|go ahead|move forward|advance to|proceed to)\b/i;
const unassessed = /\b(?:(?:not|never|wasn['’]?t|didn['’]?t|did not|couldn['’]?t|unable to|no time to)\s+(?:be\s+)?(?:assess|test|cover|evaluat|observ|ask|discuss|check|demonstrat)\w*|unassessed|untested)\b/i;
const skill = /\b(?:SQL|statistics|stats|concurrency|locking|deadlock|debugg\w*|indexes|joins|coaching|rendering|testing|algorithm|trade-?offs?|architecture|latency|leadership|race condition)\b/i;
const observation = /\b(?:strong|weak|struggled|explained|implemented|described|solved|diagnosed|validated|identified|demonstrated|missed|fixed|detected|reproduced|designed|analy[sz]ed|handled|compared|avoided|failed|correctly|incorrectly|tested|reasoned|debugged|used)\b/i;

function observedClauses(text) {
  return text.split(/[.,;!?\n]+|\bbut\b/i).filter(s => !unassessed.test(s) && skill.test(s) && observation.test(s));
}

export function assessNote(note) {
  const score = rating(note.text);
  const recommendation = note.text.split(/[.;!?\n]+/).some(s =>
    !/\b(?:no recommendation|not (?:ready to |able to )?recommend|cannot recommend|can't recommend|yet to recommend|recommendation pending)\b/i.test(s) &&
    (disposition.test(s) || advance.test(s) || /^\s*(?:advance|hold|decline|hire)\s*$/i.test(s)));
  const observed = observedClauses(note.text).length > 0;
  return {panelist: note.panelist, text: note.text, rating: score ? Number(score) : null,
    hasRecommendation: recommendation, hasSkillEvidence: observed};
}

export function evaluate(interview, history, now) {
  const {id, candidateId, candidate, startsAt, panelists, feedback, signals} = interview;
  const risks = [];
  if (interview.status === 'cancelled') return risks;
  function risk(kind, severity, title, reason, evidence, nextStep, recipient, clarificationQuestion, draft, deliveryKey = null) {
    if (interview.calendar) evidence.push(calendarEvidence(interview));
    risks.push({id: id + ':' + kind, interviewId: id, candidateId, kind, severity, title, reason,
      evidence, nextStep, recipient, clarificationQuestion, draft, deliveryKey});
  }
  const promise = signals.promise;
  if (promise && startsAt <= promise.at && Date.parse(now) >= Date.parse(promise.dueAt) && !feedback.some(n => n.panelist === promise.panelist)) {
    risk('follow-up','medium','Promised feedback is overdue',
      promise.panelist + ' promised feedback by end of day. No note has arrived.',
      [source('Panelist message · ' + promise.panelist, '“' + promise.quote + '” · ' + when(promise.at) + ' IST.'),
        source('Feedback register', 'No feedback from ' + promise.panelist + ' for this round.')],
      'Ask for a short observation and a next-step recommendation.',promise.panelist,
      promise.panelist + ', could you share one observation from ' + candidate + '’s interview and the next step you recommend?',
      'Hi ' + promise.panelist + ', following up on ' + candidate + '’s interview. Could you share a specific example from the round and your recommended next step when you get a chance today? Thanks, Priyanka');
  }
  const avail = signals.availability;
  if (avail && panelists.includes(avail.panelist) && startsAt >= avail.start && startsAt < avail.end) {
    risk('panel-conflict','high','Reported leave conflicts with the panel',
      avail.panelist + ' reported leave covering the interview. Coverage needs confirmation.',
      [source('Calendar', avail.panelist + ' appeared ' + avail.calendar.toLowerCase() + ' at ' + when(avail.checkedSlot ?? startsAt) + ' IST.'),
        source('Team chat · ' + avail.panelist, avail.quote),
        source('Interview invite',panelists.join(' and ') + ' are assigned.')],
      'Check whether the remaining panelist can cover or suggest an alternate.',panelists.find(p => p !== avail.panelist) || 'Priyanka',
      'Who can cover ' + candidate + '’s panel on ' + when(startsAt) + ' IST if ' + avail.panelist + ' is unavailable?',
      'Hi ' + (panelists.find(p => p !== avail.panelist) || 'Priyanka') + ', ' + avail.panelist + ' mentioned leave during ' + candidate + '’s panel on ' + when(startsAt) + ' IST. Could you confirm coverage or suggest a replacement before we update the invite? Thanks, Priyanka');
  }
  if (signals.linkIssue) {
    const requestedInstant = new Date(Date.parse(signals.linkIssue.at) + 86400000).toISOString();
    const requestedDay = new Intl.DateTimeFormat('en-IN', {weekday:'long',month:'short',day:'numeric',timeZone:TIMEZONE})
      .format(new Date(requestedInstant));
    const askTime = localDate(requestedInstant) >= localDate(now) ? ' on ' + requestedDay : ' this week';
    const movedToRequestedDay = interview.calendar && localDate(startsAt) === localDate(requestedInstant);
    const recordedSlot = when(startsAt) + ' IST';
    const question = movedToRequestedDay
      ? candidate + ', does ' + recordedSlot + ' work for you, and can you open the meeting link in the updated invite?'
      : candidate + ', which times' + askTime + ' would work for you in IST?';
    risk('repair-link','high','Broken link and a reschedule request',
      candidate + ' reported a broken link and asked whether the interview could move to ' + requestedDay + '.' +
        (movedToRequestedDay ? ' The calendar now shows the requested day. Link access still needs confirmation.' : ''),
      [source('Candidate email', '“' + signals.linkIssue.quote + '” · ' + when(signals.linkIssue.at) + ' IST.'),
        source('Interview invite',when(startsAt) + ' IST with ' + panelists.join(', ') + '.')],
      movedToRequestedDay ? 'Confirm availability for the updated invite and check that the candidate can open its link.' :
        'Acknowledge the link issue and ask which times' + askTime + ' work before confirming a change.',candidate,question,
      movedToRequestedDay
        ? 'Hi ' + candidate + ', the calendar now shows ' + recordedSlot + ' for your interview. Does that time work for you, and can you open the meeting link in the updated invite? Thanks, Priyanka'
        : 'Hi ' + candidate + ', thanks for flagging the broken link. We’ll check it with the panel. Could you share a couple of times' + askTime + ' that work for you, in IST? I’ll confirm the slot and send a working link once the panel is available. Thanks, Priyanka',
      movedToRequestedDay ? startsAt : null);
  }
  if (signals.deadline) {
    const roundDay = new Intl.DateTimeFormat('en-IN',{weekday:'long',timeZone:TIMEZONE}).format(new Date(startsAt));
    risk('offer-deadline','high','Competing offer has a Monday deadline',
      'The candidate needs to answer a competing offer by Monday. The HR round is scheduled for ' + when(startsAt) + ' IST.',
      [source('Candidate message','“' + signals.deadline.quote + '”'),
        source('Interview invite', 'HR round at ' + when(startsAt) + ' IST.')],
      'Ask the HR team to review timing and name a decision owner.','HR team',
      'Who on the HR team can coordinate ' + candidate + '’s next update before the Monday offer deadline?',
      'Hi team, ' + candidate + ' has a Monday response deadline and the HR round is scheduled for ' + roundDay + '. Could you review the timing, reserve a debrief and confirm who can own the next update? Thanks, Priyanka');
  }
  for (const panelist of panelists) {
    const notes = feedback.filter(n => n.panelist === panelist);
    if (!notes.length) continue;
    const assessments = notes.map(assessNote);
    const hasEvidence = assessments.some(a => a.hasSkillEvidence);
    const earlier = history.filter(item => item.startsAt < startsAt).flatMap(item => item.feedback)
      .filter(n => rating(n.text) && Number(rating(n.text)) <= 2);
    const previous = earlier.at(-1);
    const previousSkill = previous?.text.match(skill)?.[0]?.toLowerCase();
    const goAhead = notes.some(n => advance.test(n.text) && assessNote(n).hasRecommendation);
    const priorConcernOpen = previous && goAhead && (!previousSkill || !notes.some(n =>
      observedClauses(n.text).some(s => s.toLowerCase().includes(previousSkill))));
    if (!hasEvidence || priorConcernOpen) {
      risk('clarify-feedback',previous ? 'high' : 'medium',previous ? 'Feedback differs across rounds' : 'Feedback needs an example',
        previous ? 'A go-ahead follows a low-scoring earlier round. The notes do not establish whether the earlier concern was addressed.'
          : 'The notes do not document a specific skill observation.',
        [...(previous ? [noteEvidence(previous)] : []), ...notes.map(noteEvidence)],
        'Ask for a specific example or record which skill still needs assessment.',panelist,
        previousSkill
          ? panelist + ', what did you observe about ' + previousSkill + ' in ' + candidate + '’s round, if you assessed it?'
          : panelist + ', what specific example from ' + candidate + '’s round could you share, or which skill still needs assessment?',
        'Hi ' + panelist + ', thanks for the feedback on ' + candidate + '. Could you share an example from the task, or let us know what still needs assessment' +
        (previous && /concurrency/i.test(previous.text) ? ', and whether you assessed concurrency in this round' : '') + '? This will help us compare the rounds fairly. Thanks, Priyanka');
    } else if (!assessments.some(n => n.hasRecommendation)) {
      risk('complete-feedback','medium','Feedback is missing a recommendation',
        'The notes record skills but leave the next step open.',notes.map(noteEvidence),
        'Ask for an explicit advance, hold, or decline recommendation and its rationale.',panelist,
        panelist + ', given your observations from ' + candidate + '’s round, which next step do you recommend and why?',
        'Hi ' + panelist + ', thanks for the specific observations on ' + candidate + '. Could you add whether you recommend advancing, holding, or declining, and briefly explain the reason? Thanks, Priyanka');
    }
  }
  return risks;
}

export function publicRisk({recipient, draft, deliveryKey, ...risk}) {
  return {...risk, owner:recipient};
}

export function makeBrief(history, risks) {
  const interview = history.at(-1);
  const notes = history.flatMap(i => i.feedback);
  const unique = new Map();
  const priorConcern = history.slice(0,-1).flatMap(i => i.feedback).find(n => rating(n.text) && Number(rating(n.text)) <= 2);
  const historicalContext = priorConcern && interview.feedback.some(n => advance.test(n.text)) ?
    ' ' + priorConcern.panelist + ' previously recorded “' + priorConcern.text + '”. Compare both rounds before a decision.' : '';
  for (const item of [...notes.map(noteEvidence), ...history.filter(i => i.calendar).map(calendarEvidence), ...risks.flatMap(r => r.evidence)]) {
    unique.set(JSON.stringify(item), item);
  }
  return {
    candidateId: interview.candidateId, candidate: interview.candidate, role: interview.role,
    summary: interview.candidate + ' · ' + interview.role + '. ' + interview.round + ' on ' +
      when(interview.startsAt) + ' IST with ' + interview.panelists.join(' and ') + '. ' + (interview.status === 'cancelled' ? 'Calendar status is cancelled. ' : '') +
      (risks.length ? risks.map(r => r.reason).join(' ') : notes.length ? 'Panel feedback is on file.' : 'No feedback is recorded yet.') + historicalContext,
    interviews: history, risks: risks.map(publicRisk), evidence: [...unique.values()],
    nextSteps: [...new Set(risks.map(r => r.nextStep))]
  };
}
