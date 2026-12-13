import {assessNote} from './assessment.mjs';

// The coach reviews one draft. Cross-round comparison belongs to the manager brief.
const coverage = /\b(?:(?:not|never|didn['’]t|couldn['’]t|no time to|unable to)\s+(?:be\s+)?(?:assess|test|check|cover|ask|discuss|evaluat|observ)\w*|unassessed|untested|out of scope|outside (?:the )?scope|(?:assess|test|check|cover|discuss)\s+(?:nahi|nahin|nhi)\s+(?:kiya|hua|kar paye))\b/i;
const decisionWords = /\b(?:recommend\w*|advanc\w*|go ahead|move forward|hire|hold|decline|reject|proceed|[1-5]\s*\/\s*5)\b/i;
const topics = /\b(?:concurrency|locking|SQL|joins?|statistics|stats|rendering|testing|accessibility|coaching|leadership|prioriti[sz]ation|debugging|architecture|race condition)\b/i;

function example(role, round) {
  if (/\bHR\b/i.test(round)) return 'what specific example did the candidate give of handling a workplace situation?';
  if (/back[ -]?end/i.test(role)) return 'what backend design choice or trade-off did the candidate explain, if any?';
  if (/front[ -]?end/i.test(role)) return 'what did the candidate do to investigate or explain a UI issue, if one came up?';
  if (/data analyst/i.test(role)) return 'what check did the candidate describe or perform on the data, if any?';
  if (/engineering manager/i.test(role)) return 'what team decision or coaching example did the candidate describe, if any?';
  return 'what is one specific thing you saw or heard the candidate do on a role-related task?';
}

// Only compare statements the tracker has identified as explicit recommendations.
// Never infer a recommendation from a rating or a skill description.
function direction(statement) {
  if (/\b(?:no hire|(?:do not|don['’]t) (?:advance|go ahead|move forward|proceed|hire)|declin\w*|reject\w*|recommend(?:ation)?\s*[:–-]?\s*no)\b/i.test(statement)) return 'decline';
  if (/\bhold(?:ing)?\b/i.test(statement)) return 'hold';
  return 'advance';
}

export function coach({text = '', role = '', round = '', panelist = ''} = {}) {
  const raw = typeof text === 'string' ? text : '';
  const owner = typeof panelist === 'string' ? panelist.trim() : '';
  const prefix = owner && !/[?\r\n]/.test(owner) ? owner + ', ' : '';
  const quotes = new Set();
  const decisions = new Set();
  const observedTopics = new Set();
  const uncoveredTopics = new Set();
  let gap = '';
  const observed = assessNote({text:raw, panelist:owner}).hasSkillEvidence;
  for (const part of raw.match(/[^.!?;\r\n]+[.!?;]*/g) ?? []) {
    const sentence = part.trim();
    const check = assessNote({text:sentence, panelist:owner});
    const uncovered = coverage.test(sentence);
    if (uncovered) gap ||= sentence;
    if (check.hasSkillEvidence || check.hasRecommendation || uncovered || decisionWords.test(sentence)) {
      quotes.add(sentence);
    }
    for (const clause of sentence.split(/,|\bbut\b/i)) {
      const topic = clause.match(topics)?.[0].toLowerCase();
      if (!topic) continue;
      if (coverage.test(clause)) uncoveredTopics.add(topic);
      else if (check.hasSkillEvidence && assessNote({text:clause}).hasSkillEvidence) observedTopics.add(topic);
    }
    if (!check.hasRecommendation) continue;
    // A change of mind can occur within one sentence. Keep both sides for review.
    for (const statement of sentence.split(/,|\b(?:but|and|however)\b/i)) {
      if (assessNote({text:statement}).hasRecommendation) decisions.add(direction(statement));
    }
  }
  const evidenceQuotes = [...quotes];
  const ask = (status, question) => ({status, question:prefix + question, evidenceQuotes});
  for (const topic of uncoveredTopics) {
    if (observedTopics.has(topic)) return ask('needs_detail', 'could you clarify whether ' + topic + ' was assessed in this round?');
  }
  if (!observed) {
    if (gap) {
      const topic = gap.match(topics)?.[0] ?? 'the unassessed skill';
      return ask('unassessed', 'where should the team arrange coverage for ' + topic + '?');
    }
    return ask('needs_detail', example(role, round));
  }
  if (decisions.size > 1) {
    return ask('needs_recommendation', 'which of the conflicting next steps reflects your recommendation for this round?');
  }
  if (!decisions.size) {
    return ask('needs_recommendation', 'what next step, if any, do you recommend based on that observation?');
  }
  return {status:'usable', question:null, evidenceQuotes};
}
