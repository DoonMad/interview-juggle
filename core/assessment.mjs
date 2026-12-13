import {TIMEZONE, localDate} from './fixtures.mjs';

const when = instant => new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TIMEZONE
}).format(new Date(instant));
const source = (source, detail) => ({source, detail});
const noteEvidence = note => source('Panel feedback · ' + note.panelist, '“' + note.text + '” · ' + when(note.at) + ' IST');
const calendarEvidence = item => source('Calendar import · ' + item.calendar.eventId,
  'Calendar marked the interview ' + item.status + ' for ' + when(item.startsAt) + ' IST. Source updated ' + when(item.calendar.updatedAt) + ' IST.');
const rating = text => text.match(/\b([1-5])\s*\/\s*5\b(?!\s+(?:of\s+)?(?:the\s+)?(?:agenda|items?|questions?|tasks?|topics?|rounds?)\b)/i)?.[1];
const withheld = /\b(?:no recommendation|(?:not|never|cannot|\w+n['’]t)\s+(?:yet |ready to |able to )?recommend\w*|yet to recommend|recommendation pending)\b/i;
const conditional = /^\s*(?:pending|once|assuming)\b|\b(?:if|unless|provided that|subject to|contingent on|maybe|perhaps)\b/i;
// A reported decision belongs to its original speaker. Keep looking for the author's own statement.
const reported = /^\s*(?!(?:I|we)\b)(?:[\p{L}'’\-]+\s+){1,5}(?:said|wrote|reported)\b|['’]s\s+recommendation\b/iu;
const pendingAdvance = /\b(?:advanc(?:e|ing)|go ahead|move forward|proceed|hire|hiring)\b.*\b(?:pending|once|assuming)\b/i;
// “Would recommend” states a preference. “Would advance” alone is hypothetical.
const tentative = /\b(?:(?:could|might|may)\s+(?:we |I |still )?recommend|(?:could|might|may|would)\s+(?:we |I |still )?(?:go ahead|advance|move forward|proceed|hire|decline|hold|reject))\b/i;
const decline = /\b(?:no hire|(?:do not|don['’]t) (?:hire|advance|proceed|go ahead|move forward)|recommend(?:ation)?\s*[:–-]?\s*(?:declin(?:e|ing)|no))\b|^\s*decline\s*$/i;
// A rejected design or approach is evidence about the task, not a hiring verdict.
const rejection = /^\s*(?:(?:I |we )?recommend(?:ation)?\s*[:–-]?\s*)?reject(?:ed|ing)?\s*$|\breject(?:ed|ing)?\s+(?:the |this )?(?:candidate|applicant|candidacy)\b(?!['’]s)/i;
const hold = /\b(?:hold for|recommend(?:ation)?\s*[:–-]?\s*hold(?:ing)?)\b|^\s*hold\s*$/i;
const advance = /\b(?:go ahead|advance to|move forward|proceed to|strong hire|recommend(?:ation)?\s*[:–-]?\s*(?:advanc(?:e|ing)|hir(?:e|ing)|proceed|yes))\b|^\s*(?:advance|hire)\s*$/i;

// Keep question marks until after classification. A possible next step isn't a decision.
function recommendation(text) {
  for (const sentence of text.match(/[^.;!?\n]+\??/g) ?? []) {
    if (sentence.endsWith('?') || reported.test(sentence) || withheld.test(sentence) || conditional.test(sentence) ||
        pendingAdvance.test(sentence) || tentative.test(sentence)) continue;
    // Opposing rejection or a hold does not specify the desired next step.
    if (/\b(?:not|never|no|\w+n['’]t)\s+(?:be\s+)?(?:reject\w*|declin\w*|hold\w*)\b/i.test(sentence)) continue;
    if (decline.test(sentence) || rejection.test(sentence)) return 'decline';
    if (hold.test(sentence)) return 'hold';
    if (advance.test(sentence) && !/\b(?:not|never|cannot|can['’]t) (?:go ahead|advance|proceed|move forward|hire)\b/i.test(sentence)) return 'advance';
  }
  return null;
}

const goAhead = note => recommendation(note.text) === 'advance';
const priorConcern = history => history.flatMap(item => item.feedback).findLast(n => Number(rating(n.text)) <= 2);
const unassessed = /\b(?:(?:not|never|wasn['’]?t|didn['’]?t|did not|couldn['’]?t|unable to|no time to)\s+(?:be\s+)?(?:assess|test|cover|evaluat|observ|ask|discuss|check|demonstrat)\w*|unassessed|untested|out of scope|outside (?:the )?scope)\b/i;
const skill = /\b(?:SQL|statistics|stats|concurrency|locking|deadlock|debugg\w*|indexes|joins|coaching|rendering|testing|algorithm|trade-?offs?|architecture|latency|leadership|race condition)\b/i;
const observation = /\b(?:strong|weak|struggled|explained|implemented|described|solved|diagnosed|validated|identified|demonstrated|missed|fixed|detected|reproduced|designed|analy[sz]ed|handled|compared|avoided|failed|correctly|incorrectly|tested|reasoned|debugged|used)\b/i;

const clauses = text => text.split(/[.,;!?\n]+|\bbut\b/i);
const hinglishAction = /\b(?:diagnose|fix|debug|explain|implement|test)\s+kiya\b/i;
const hypothetical = /\b(?:if|unless|assuming|(?:would|could|might|should|may)\s+(?:have|be|like)|next (?:round|interview)|to be (?:tested|assessed))\b/i;
// Strip quotations only for classification. The original note remains verbatim in the brief.
const quotation = /"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’|(?<!\p{L})'[^'\n]*'(?!\p{L})/gu;
function observedClauses(text) {
  // Keep a leading condition or attribution attached across commas. Split off a new
  // subject so "explained SQL and I mentioned X was out of scope" preserves SQL.
  const direct = text.replace(quotation, quote => /[.?!]/.test(quote.at(-2)) ? '.' : ' ');
  return direct.replace(/[^.?!;\n]+\?/g, '').split(/[.;!\n]+|\bbut\b|\band\s+(?=(?:I|we|he|she|they)\b)/i)
    .filter(s => !reported.test(s) && !hypothetical.test(s))
    .flatMap(clauses)
    .filter(s => !unassessed.test(s) && skill.test(s) &&
      (observation.test(s) || (hinglishAction.test(s) && !/\b(?:agar|kya|nahi|nahin)\b/i.test(s))));
}

export function assessNote(note) {
  const score = rating(note.text);
  const observed = observedClauses(note.text).length > 0;
  const choices = new Set();
  for (const sentence of note.text.match(/[^.;!?\n]+\??/g) ?? []) {
    // Keep negation, conditions and reported speech attached before splitting a sentence.
    const choice = recommendation(sentence);
    if (!choice) continue;
    choices.add(choice);
    for (const clause of sentence.split(/,|\b(?:but|and|however)\b/i)) {
      const direction = recommendation(clause);
      if (direction) choices.add(direction);
    }
  }
  return {panelist: note.panelist, text: note.text, rating: score ? Number(score) : null,
    ...(choices.size > 1 && {conflictingRecommendation:true}),
    hasRecommendation: choices.size === 1, hasSkillEvidence: observed};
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
  if (interview.source === 'manual' && !feedback.length && Date.parse(now) - Date.parse(startsAt) >= 86_400_000) {
    const panelist = panelists[0];
    const slot = when(startsAt) + ' IST';
    risk('follow-up','medium','Check whether feedback is due',
      'The scheduled start was at least 24 hours ago. No feedback is on file. Confirm the interview took place.',
      [source('Recruiter schedule',interview.round + ' scheduled for ' + slot + '.'),
        source('Feedback register','No feedback recorded from ' + panelist + '.')],
      'Confirm the round took place before requesting feedback.',panelist,
      panelist + ', if the round took place, what observation and next step can you share for ' + candidate + '?',
      'Hi ' + panelist + ', if the ' + interview.round + ' with ' + candidate + ' scheduled for ' + slot +
        ' went ahead, could you share one example and the next step you recommend? Thanks');
  }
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
  const incoming = signals.incoming ?? {};
  const active = Object.values(incoming).filter(record => !record.resolved);
  const evidenceFor = record => source('Candidate message', '“' + record.quote + '” · ' + when(record.received) + ' IST.');
  // Combine logistics in one acknowledgement. Never quote the message in a draft.
  const logistics = active.filter(record => record.kind !== 'offer');
  if (logistics.length) {
    const version = logistics.map(record => record.version).join('.');
    const move = logistics.find(record => record.kind === 'reschedule');
    const exit = logistics.some(record => record.kind === 'withdrawal');
    const reportedLink = logistics.some(record => record.kind === 'broken-link');
    const priorLink = !incoming['broken-link'] && signals.linkIssue;
    const link = reportedLink || priorLink;
    const messages = logistics.map(evidenceFor);
    if (priorLink) messages.push(source('Earlier candidate email','“' + priorLink.quote + '”'));
    const title = exit ? (move ? 'Conflicting requests · confirm intent' : 'Confirm possible withdrawal')
      : link ? (move ? 'Broken link and reschedule request' : 'Meeting link reported broken') : 'Reschedule requested';
    const question = exit ? 'Would you like to withdraw your application or continue with the interview process?'
      : move ? (move.date ? 'Would ' + move.date + ' still work for you, and at what time in IST?' :
        'Which date and time in IST would work for your interview?') : 'Could you confirm whether you can now open the meeting link?';
    const reason = [exit && 'Withdrawal needs confirmation.',link && 'The candidate reported an access problem.',
      move && (move.date ? 'Requested day: ' + move.date + ' IST. The time is unconfirmed.' : 'The requested day is unclear.')].filter(Boolean).join(' ');
    risk('candidate-message','high',title,reason,messages,
      exit ? 'Clarify intent before changing any round.' : link ? 'Verify the link and confirm access with the candidate.' : 'Check availability before agreeing to a time.',
      candidate, question, 'Hi ' + candidate + ', thank you for letting us know. ' +
      (link ? 'We’ll check the meeting link. ' : '') + question + ' Thanks, Priyanka',version);
    risks.at(-1).messageVersion = version;
  }
  if (signals.linkIssue && !incoming['broken-link'] && !logistics.length) {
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
  const offer = incoming.offer;
  if (offer && !offer.resolved) {
    const due = offer.date;
    const original = interview.offerDue ?? (signals.deadline && localDate(signals.deadline.at));
    const conflict = original && due && original !== due;
    const timing = !due ? 'unconfirmed' : due < localDate(now) ? 'passed' : due === localDate(now) ? 'today' : 'upcoming';
    const reason = (due ? 'Reported response deadline ' + due + ' IST.' : 'The message gives no clear response deadline.') +
      (original ? ' Previously recorded deadline ' + original + ' IST.' : '') +
      (due && localDate(startsAt) > due ? ' The round falls after the deadline.' : '');
    risk('offer-deadline','high',conflict ? 'Competing offer dates disagree' : 'Competing offer · deadline ' + timing,
      reason,[evidenceFor(offer)],'Verify the deadline and agree on an update owner.','HR team',
      'Who can confirm the offer deadline and coordinate the next update?',
      'Hi team, ' + candidate + ' reported a competing offer. ' + reason +
      ' Could you verify timing and agree on the next update? Thanks, Priyanka',offer.version);
    risks.at(-1).messageVersion = offer.version;
  } else if (interview.offerDue) {
    const due = interview.offerDue;
    const day = localDate(now);
    const overdue = day > due;
    const timing = overdue ? 'has passed' : day === due ? 'is today' : 'is approaching';
    const slot = localDate(startsAt) > due ? ' The scheduled round falls after that date.' : '';
    risk('offer-deadline','high','Competing offer deadline ' + timing,
      'The recorded offer deadline ' + timing + ' (' + due + ' IST).' + slot,
      [source('Recruiter entry','Offer response due ' + due + ' IST. No time of day was supplied.'),
        source('Interview schedule',interview.round + ' on ' + when(startsAt) + ' IST.')],
      overdue ? 'Check the current offer status with HR.' : 'Agree on an owner for the next update with HR.',
      'HR team','Who on the HR team can coordinate ' + candidate + '’s update about the ' + due + ' offer deadline?',
      'Hi team, the recorded offer deadline for ' + candidate + ' (' + due + ' IST) ' + timing + '.' + slot +
        (overdue ? ' Could you confirm the current status and who will follow up?' : ' Could you confirm who will own the next update?'));
  } else if (signals.deadline) {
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
    const latestDecision = assessments.findLast(a => a.hasRecommendation || a.conflictingRecommendation);
    const previous = notes.some(goAhead) ? priorConcern(history.filter(item => item.startsAt < startsAt)) : null;
    const previousSkill = previous?.text.match(skill)?.[0]?.toLowerCase();
    const priorConcernOpen = previous && (!previousSkill || !notes.some(n =>
      observedClauses(n.text).some(s => s.toLowerCase().includes(previousSkill))));
    if (!hasEvidence || priorConcernOpen) {
      const gap = notes.flatMap(n => clauses(n.text)).find(s =>
        unassessed.test(s) && (!previousSkill || s.toLowerCase().includes(previousSkill)));
      const topic = previousSkill ?? gap?.match(skill)?.[0] ?? 'the unassessed skill';
      const question = panelist + (gap
        ? ', how should we document the need to assess ' + topic + ' for ' + candidate + '?'
        : previousSkill
          ? ', what did you observe about ' + previousSkill + ' in ' + candidate + '’s round, if you assessed it?'
          : ', what specific example from ' + candidate + '’s round could you share?');
      risk('clarify-feedback',previous ? 'high' : 'medium',previous ? 'Feedback differs across rounds' :
        gap ? 'A skill needs assessment' : 'Feedback needs an example',
        previous ? 'A go-ahead follows a low-scoring earlier round. The notes do not establish whether the earlier concern was addressed.'
          : gap ? 'The panelist reported that a skill was not assessed in this round.'
          : 'The notes do not document a specific skill observation.',
        [...(previous ? [noteEvidence(previous)] : []), ...notes.map(noteEvidence)],
        gap ? 'Document which skill still needs assessment.' : 'Ask for a specific example from the round.',
        panelist, question, 'Hi ' + question + ' Thanks, Priyanka');
    } else if (latestDecision?.conflictingRecommendation) {
      const question = panelist + ', which next step reflects your recommendation for ' + candidate + ' in this round, and why?';
      risk('complete-feedback','high','Recommendations conflict within one note',
        'The panelist recorded different next steps. Confirm their intended recommendation before deciding.',
        notes.map(noteEvidence),'Confirm the intended next step with the original panelist.',panelist,
        question,'Hi ' + question + ' Thanks, Priyanka');
    } else if (!latestDecision) {
      risk('complete-feedback','medium','Feedback is missing a recommendation',
        'The notes record skills but leave the next step open.',notes.map(noteEvidence),
        'Ask for an explicit advance, hold, or decline recommendation and its rationale.',panelist,
        panelist + ', given your observations from ' + candidate + '’s round, which next step do you recommend and why?',
        'Hi ' + panelist + ', thanks for the specific observations on ' + candidate + '. Could you add whether you recommend advancing, holding, or declining, and briefly explain the reason? Thanks, Priyanka');
    }
  }
  if (interview.source === 'manual') {
    for (const r of risks) r.draft = r.draft.replace(/Thanks, Priyanka$/, 'Thanks');
  }
  return risks;
}

export function publicRisk({recipient, draft, deliveryKey, ...risk}) {
  return {...risk, owner:recipient};
}

export function makeBrief(history, risks) {
  const interview = history.at(-1);
  const reasons = risks.map(risk => {
    const item = history.find(i => i.id === risk.interviewId);
    if (history.length === 1 || !item) return risk.reason;
    return item.round + ' (' + when(item.startsAt) + ' IST) — ' + risk.reason;
  });
  const cancellation = interview.calendar ? 'Calendar status is cancelled. ' : 'This round was cancelled in the tracker. ';
  const notes = history.flatMap(i => i.feedback);
  const unique = new Map();
  const previous = priorConcern(history.slice(0,-1));
  const historicalContext = previous && interview.feedback.some(goAhead) ?
    ' ' + previous.panelist + ' previously recorded “' + previous.text + '”. Compare both rounds before a decision.' : '';
  for (const item of [...notes.map(noteEvidence), ...history.filter(i => i.calendar).map(calendarEvidence), ...risks.flatMap(r => r.evidence)]) {
    unique.set(JSON.stringify(item), item);
  }
  return {
    candidateId: interview.candidateId, candidate: interview.candidate, role: interview.role,
    summary: interview.candidate + ' · ' + interview.role + '. ' + interview.round + ' on ' +
      when(interview.startsAt) + ' IST with ' + interview.panelists.join(' and ') + '. ' + (interview.status === 'cancelled' ? cancellation : '') +
      (reasons.length ? reasons.join(' ') : notes.length ? 'Panel feedback is on file.' : 'No feedback is recorded yet.') + historicalContext,
    interviews: history, risks: risks.map(publicRisk), evidence: [...unique.values()],
    nextSteps: [...new Set(risks.map(r => r.nextStep))]
  };
}
