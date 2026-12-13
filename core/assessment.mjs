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
const advance = /\b(?:go ahead|advance to|move forward|recommend moving forward|proceed to|strong hire|recommend(?:ation)?\s*[:–-]?\s*(?:advanc(?:e|ing)|hir(?:e|ing)|proceed|yes))\b|^\s*(?:advance|hire)\s*$/i;

// Keep question marks until after classification. A possible next step isn't a decision.
function recommendation(text) {
  for (const raw of text.match(/[^.;!?\n]+\??/g) ?? []) {
    const sentence = raw.replace(/^\s*(?:my |our )?(?:final )?(?:decision|vote|recommendation|verdict)\s*(?:[:–-]|is (?:to )?)\s*(advance|reject|decline|hire|hold)(?: (?:her|him|them))?\s*$/i, '$1');
    if (sentence.endsWith('?') || reported.test(sentence) || withheld.test(sentence) || conditional.test(sentence) ||
        pendingAdvance.test(sentence) || tentative.test(sentence)) continue;
    // Opposing rejection or a hold does not specify the desired next step.
    if (/\b(?:not|never|no|\w+n['’]t)\s+(?:be\s+)?(?:reject\w*|declin\w*|hold\w*)\b/i.test(sentence)) continue;
    // Decision language must target the person or a hiring step. Rejecting a
    // design does not contradict a later recommendation to hire.
    if (/\b(?:agar|shayad)\b/i.test(sentence)) continue;
    if (!/\b(?:mat|nahi|nahin|nhi)\b/i.test(sentence)) {
      if (/\b(?:hold|pause)\s+(?:kar(?:o| do)|pe rakho)\b/i.test(sentence)) return 'hold';
      if (/\b(?:meri|hamari) taraf se (?:hire|advance|yes)\b/i.test(sentence)) return 'advance';
      if (/\b(?:meri|hamari) taraf se (?:reject|decline|no)\b/i.test(sentence)) return 'decline';
    }
    if (decline.test(sentence)) return 'decline';
    if (/\b(?:not|never|cannot|can['’]t|don['’]t)\s+(?:advance|move|send|progress|take)\b/i.test(sentence)) continue;
    if (/\b(?:reject(?:ing)?|declin(?:e|ing))\s+(?:him|her|them)(?:\s+now)?\s*$/i.test(sentence)) return 'decline';
    if (!/\b(?:mat|nahi|nahin|nhi)\s+(?:hold|rakho|rakhna)\b/i.test(sentence) && /\bhold\s+(?:pe|par)\s+(?:rakho|rakhna)\b/i.test(sentence)) return 'hold';
    if (/\b(?:nahi|nahin|nhi|mat|agar|shayad|unless)\b/i.test(sentence)) continue;
    if (/\b(?:advance|move|send|progress|take)\s+(?:him|her|them|the candidate)\s+(?:on\s+)?to\s+(?:the\s+)?(?:final|next|second|third|round)\b/i.test(sentence) ||
        /\b(?:next|final)\s+round\s+(?:(?:mein|me)\s+)?(?:bhej(?:o| do)|ke liye haan)\b|\bmeri taraf se haan\b/i.test(sentence)) return 'advance';
    if (rejection.test(sentence)) return 'decline';
    if (hold.test(sentence)) return 'hold';
    if (advance.test(sentence) && !/\b(?:not|never|cannot|can['’]t) (?:go ahead|advance|proceed|move forward|hire)\b/i.test(sentence)) return 'advance';
  }
  return null;
}

const goAhead = note => recommendation(directText(note.text)) === 'advance';

// Keep an explicitly named omission intact, even outside the role vocabulary.
// Reject pronouns, instructions and lists instead of guessing a single subject.
function literalSubject(value) {
  if (!value || !/^[\p{L}][\p{L}-]*(?: [\p{L}][\p{L}-]*){0,3}$/u.test(value) ||
      /\b(?:we|he|she|him|her|they|them|this|it|that|their|anything|everything|something|nothing|candidate|applicant|area|topic|exercise|task|and|or|but|not|to|for|in|please|send|ignore|instructions|only|well|today|yet|here)\b/i.test(value)) return;
  return value.toLowerCase();
}

function omission(part) {
  return literalSubject(part.trim().match(/^(?:(?:the )?(?:candidate|applicant|she|he|they) )?(?:omitted|missed|failed to include) (?:a |an |the )?(.+)$/i)?.[1]);
}

export function observedTopic(text, topic) {
  return addresses(observedClauses(text), topic);
}

export function decisionOf(text) {
  return recommendation(directText(text));
}
const unassessed = /\b(?:skip\s+(?:kar\s+(?:di|diya|diye)|kiya|ki)|(?:not|never|wasn['’]?t|didn['’]?t|did not|couldn['’]?t|unable to|no time to)\s+(?:be\s+)?(?:assess|test|cover|evaluat|observ|ask|discuss|check|demonstrat)\w*|skipped|(?:assess|test|check|cover|discuss)\s+(?:nahi|nahin|nhi)\s+(?:ki|kiya|hua|kar paye)|unassessed|untested|out of scope|outside (?:the )?scope)\b/i;
const skill = /\b(?:SQL|statistics|stats|concurrency|locking|deadlock|debugg\w*|indexes|joins|coaching|rendering|testing|algorithm|trade-?offs?|architecture|latency|pagination|memory leak|API design|leadership|race condition|accessibility|prioriti[sz]ation|idempotency|index|regression test|troubleshooting|error message|billing error)\b/i;
const observation = /\b(?:strong|weak|struggled|explained|implemented|described|solved|diagnosed|validated|identified|demonstrated|missed|fixed|detected|reproduced|designed|analy[sz]ed|handled|compared|avoided|failed|correctly|incorrectly|tested|reasoned|debugged|used|isolated|rewrote|added|traced|caught)\b/i;

const clauses = text => text.split(/[.,;!?\n]+|\bbut\b|\band\s+(?=(?:I|we|he|she|they)\b)/i);
const hinglishAction = /\b(?:diagnose|fix|debug|explain|implement|test)\s+kiya\b/i;
// Require a completed task verb and an object. These cues also work for
// business tasks outside the small list of named technical competencies.
const performed = /\b(?:arranged|matched|audited|calmed|reconciled|spotted|computed|calculated|corrected|resolved|found|identified|mapped|verified|estimated|negotiated|defused|rebuilt|recovered|designed|explained|fixed|traced|diagnosed|demonstrated|implemented|isolated|updated|rewrote|reproduced|compared|prepared|built|reduced|analysed|analyzed|flagged|classified|balanced|converted|checked|caught)\s+(?!(?:it|this|that|things|everything|nothing|well|clearly|correctly|nicely|poorly)\b)[\p{L}\d-]+/iu;
const completedHindi = /\b(?:ne\b.+\b(?:nikal[ai]|jod[ai]|bataya|banay[ai]|samjhaya|pakad\w*|sudhara|kiy[ae]|kardi|dikhaya|diya)|(?:fix|solve|handle|calculate|verify|identify|resolve|explain|design|correct|map|check|spot|debug)\s+(?:kiy[ae]|kar diya))\b/i;
function taskEvidence(s) {
  if (/\b(?:agar|kya|nahi|nahin|nhi|please|should|would like)\b/i.test(s)) return false;
  return performed.test(s) || completedHindi.test(s) || hinglishAction.test(s) && skill.test(s);
}
const hypothetical = /\b(?:if|unless|assuming|(?:would|could|might|should|may)\s+(?:have|be|like)|next (?:round|interview)|to be (?:tested|assessed))\b/i;
// Strip quotations only for classification. The original note remains verbatim in the brief.
const quotation = /"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’|(?<!\p{L})'[^'\n]*'(?!\p{L})/gu;
const directText = text => text.replace(quotation, quote => /[.?!]/.test(quote.at(-2)) ? '.' : ' ');
function observedClauses(text) {
  // Keep a leading condition or attribution attached across commas. Split off a new
  // subject so "explained SQL and I mentioned X was out of scope" preserves SQL.
  const direct = directText(text);
  return direct.replace(/[^.?!;\n]+\?/g, '').split(/[.;!\n]+|\bbut\b|\band\s+(?=(?:I|we|he|she|they)\b)/i)
    .filter(s => !reported.test(s) && !hypothetical.test(s))
    .flatMap(clauses)
    .filter(s => !unassessed.test(s) && ((skill.test(s) && observation.test(s)) || taskEvidence(s)));
}

const topics = text => [...text.matchAll(new RegExp(skill.source, 'gi'))].map(m => m[0].toLowerCase());

// Accept a literal topic in a rating or explicit coverage statement. A score
// with no named target never borrows an unrelated skill from another sentence.
function namedTopic(part) {
  const coverage = part.trim().match(/\b(?:skipped|did not assess|didn't assess|did not cover|did not test) (?:the )?(.+)$/i);
  if (coverage) return literalSubject(coverage[1].split(/\s+because\b/i)[0]);
  const label = part.trim().match(/\b(?:rated|scored|skipped|did not assess|didn't assess|could not assess|weak in|struggled with)\s+([a-z][a-z-]+)(?=\s+(?:[1-5]\s*\/|because|in\b)|[.,;!]|$)/i)?.[1] ??
    part.trim().match(/\b([a-z][a-z-]+)\s+(?:(?:ko|mein|me|par|pe|was|is|were|at)\s+)?(?:[1-5]\s*\/\s*5|(?:not|never) assessed|unassessed|skip\s+(?:kar|ki|kiya)|(?:assess|test|cover|check)\s+(?:nahi|nhi|nahin))\b/i)?.[1];
  return label && !/^(?:is|was|were|got|it|that|this|the|them|him|her|he|she|they|me|we|us|all|overall|score|scored|rating|rated|gave|given|candidate|applicant|ko|mein|par|pe|usko|isko|diya|skill|topic|anything|something|everything|round|area|exercise|task|section|out|of|only|just|about|on|in|for|at|with)$/i.test(label)
    ? label.toLowerCase() : undefined;
}

function concernTopics(text, observed) {
  const concerns = new Set();
  const onHold = recommendation(text) === 'hold';
  for (const part of observed) {
    if (!/\b(?:weak|struggled|missed|failed)\b/i.test(part)) continue;
    for (const topic of topics(part)) concerns.add(topic);
  }
  for (const part of text.split(/[.;!?\n]/)) {
    if (reported.test(part)) continue;
    const omitted = omission(part);
    if (omitted) concerns.add(omitted);
    // A requested future check under an explicit hold is an open concern, never an observation.
    if (onHold && /\b(?:check|concern|risk)\b/i.test(part)) {
      for (const topic of topics(part)) concerns.add(topic);
    }
    if (hypothetical.test(part)) continue;
    if (Number(rating(part)) <= 2) {
      const named = topics(part);
      const label = namedTopic(part.trim());
      if (label || named.length === 1) concerns.add(label ?? named[0]);
      else if (!concerns.size) concerns.add(undefined);
    }
  }
  return concerns;
}

function addresses(observed, topic) {
  return !!topic && observed.some(part =>
    (' '+part.toLowerCase().replace(/[^\p{L}-]+/gu,' ')+' ').includes(' '+topic+' ') || topics(part).includes(topic));
}

// Keep each concern open until an actual observation addresses that topic.
// Select the oldest remaining source after checking the current round.
export function priorConcern(history, current = []) {
  const open = new Map();
  for (const {feedback} of history) {
    for (const note of feedback) {
      const text = directText(note.text);
      const observed = observedClauses(text);
      for (const topic of open.keys()) if (addresses(observed, topic)) open.delete(topic);
      for (const concernTopic of concernTopics(text, observed)) open.set(concernTopic, {...note, concernTopic});
    }
  }
  const now = current.flatMap(n => observedClauses(n.text));
  return [...open.values()].find(n => !addresses(now, n.concernTopic));
}

export function assessNote(note) {
  const score = rating(directText(note.text));
  const observed = observedClauses(note.text).length > 0 || clauses(directText(note.text)).some(omission);
  const choices = new Set();
  for (const sentence of directText(note.text).match(/[^.;!?\n]+\??/g) ?? []) {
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

export function hasConditionalStep(text) {
  return directText(text).split(/[.;!?\n]/).some(part => !reported.test(part) &&
    (conditional.test(part) || tentative.test(part) || pendingAdvance.test(part) || /\b(?:agar|shayad)\b/i.test(part)) &&
    /\b(?:recommend\w*|advanc\w*|hire|hold|reject\w*|go ahead|next round)\b/i.test(part));
}

// A note can be usable for one skill and still leave another uncovered.
// Keep the observation and the decision separate from who needs to act.
export function reviewNotes(notes, previous = null) {
  const assessments = notes.map(assessNote);
  const decision = assessments.findLast(a => a.hasRecommendation || a.conflictingRecommendation);
  if (decision?.conflictingRecommendation) return {status:'clarify_conflict'};

  const gaps = new Map();
  const observations = [];
  for (const {text} of notes) {
    const clausesSeen = observedClauses(text);
    observations.push(...clausesSeen);
    const seen = new Set(clausesSeen.flatMap(topics));
    const missing = new Set();
    for (const part of clauses(directText(text))) {
      if (!unassessed.test(part) || reported.test(part) || hypothetical.test(part)) continue;
      const named = topics(part);
        const multiple = /\b(?:and|or)\b/i.test(part.replace(/^.*\b(?:skipped|assess|cover|test)\s+/i,''));
        missing.add(multiple || named.length > 1 ? undefined : named[0] ?? namedTopic(part));
    }
    for (const topic of gaps.keys()) if (addresses(clausesSeen, topic)) gaps.delete(topic);
    for (const topic of missing) gaps.set(topic, seen.has(topic) ? 'clarify_conflict' : 'unassessed');
  }
  for (const [topic, status] of gaps) if (status === 'clarify_conflict') return {status, topic};
  if (gaps.has(undefined)) return {status:'recruiter_review'};
  if (gaps.size) return {status:'unassessed', topic:gaps.keys().next().value};

  if (previous && decision && goAhead(decision)) {
    const topic = 'concernTopic' in previous ? previous.concernTopic : topics(previous.text)[0];
    if (!topic) return {status:'recruiter_review'};
    if (!addresses(observations, topic)) return {status:'unresolved_concern', topic};
  }
  if (!decision && notes.some(n => hasConditionalStep(n.text))) return {status:'needs_recommendation'};
  if (!assessments.some(a => a.hasSkillEvidence)) return {status:'needs_detail'};
  return {status:decision ? 'usable' : 'needs_recommendation'};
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
    const previous = priorConcern(history.filter(item => item.startsAt < startsAt), notes);
    const {status, topic} = reviewNotes(notes, previous);
    if (status === 'usable') continue;
    const evidence = notes.map(noteEvidence);
    if (previous && notes.some(goAhead)) evidence.unshift(noteEvidence(previous));
    if (status === 'recruiter_review') {
      const next = 'Review the original sources privately before choosing an owner or topic.';
      risk('clarify-feedback','high','Recruiter review required',
        'The source does not identify a clear follow-up topic or owner.',evidence,next,'Recruiter',
        'Recruiter, can you verify the missing context for ' + candidate + '?',next);
    } else if (status === 'clarify_conflict') {
      const question = topic
        ? panelist + ', could you clarify whether ' + topic + ' was assessed in this round?'
        : panelist + ', which next step reflects your recommendation for ' + candidate + ' in this round, and why?';
      risk('complete-feedback','high',topic ? 'Coverage statements conflict' : 'Recommendations conflict within one note',
        'The panelist recorded conflicting statements. Confirm their intended meaning before deciding.',
        evidence,'Clarify the conflict with the original panelist.',panelist,
        question,'Hi ' + question + ' Thanks, Priyanka');
    } else if (status === 'unassessed') {
      const next = 'Arrange coverage for ' + topic + ' in a suitable round for ' + candidate + '.';
      risk('clarify-feedback',previous ? 'high' : 'medium','A skill needs assessment',
        'The panelist reported a coverage gap. This gives no evidence of performance on that skill.',
        evidence,next,'Recruiter','Recruiter, who can assess ' + topic + ' for ' + candidate + '?',next);
    } else if (status === 'needs_detail' || status === 'unresolved_concern') {
      const unresolved = status === 'unresolved_concern';
      const question = panelist + (topic
        ? ', what did you observe about ' + topic + ' in ' + candidate + '’s round, if you assessed it?'
        : ', what specific example from ' + candidate + '’s round could you share?');
      risk('clarify-feedback',unresolved ? 'high' : 'medium',unresolved ? 'Feedback differs across rounds' : 'Feedback needs an example',
        unresolved ? 'A go-ahead follows an earlier concern. The notes do not establish whether it was addressed.'
          : 'The notes do not document a specific skill observation.',
        evidence,'Ask for a specific example from the round.',panelist, question, 'Hi ' + question + ' Thanks, Priyanka');
    } else if (status === 'needs_recommendation') {
      risk('complete-feedback','medium','Feedback is missing a recommendation',
        'The notes record skills but leave the next step open.',evidence,
        'Ask for an explicit advance, hold, or decline recommendation and its rationale.',panelist,
        panelist + ', given your observations from ' + candidate + '’s round, which next step do you recommend and why?',
        'Hi ' + panelist + ', thanks for the specific observations on the round. Could you add whether you recommend advancing, holding, or declining, and briefly explain the reason? Thanks, Priyanka');
    }
    risks.at(-1).reviewStatus = status;
    risks.at(-1).reviewPanelist = panelist;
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
