import {assessNote, reviewNotes} from './assessment.mjs';

// The coach reviews one draft. Cross-round comparison belongs to the manager brief.
const decisionWords = /\b(?:recommend\w*|advanc\w*|go ahead|move forward|hire|hold|decline|reject|proceed|[1-5]\s*\/\s*5)\b/i;

function example(role, round) {
  if (/\bHR\b/i.test(round)) return 'what specific example did the candidate give of handling a workplace situation?';
  if (/back[ -]?end/i.test(role)) return 'what backend design choice or trade-off did the candidate explain, if any?';
  if (/front[ -]?end/i.test(role)) return 'what did the candidate do to investigate or explain a UI issue, if one came up?';
  if (/data analyst/i.test(role)) return 'what check did the candidate describe or perform on the data, if any?';
  if (/engineering manager/i.test(role)) return 'what team decision or coaching example did the candidate describe, if any?';
  return 'what is one specific thing you saw or heard the candidate do on a role-related task?';
}

export function coach({text = '', role = '', round = '', panelist = ''} = {}) {
  const raw = typeof text === 'string' ? text : '';
  const owner = typeof panelist === 'string' ? panelist.trim() : '';
  const prefix = owner && !/[?\r\n]/.test(owner) ? owner + ', ' : '';
  const quotes = new Set();
  const {status, topic} = reviewNotes([{text:raw, panelist:owner}]);
  for (const part of raw.match(/[^.!?;\r\n]+[.!?;]*/g) ?? []) {
    const sentence = part.trim();
    const check = assessNote({text:sentence, panelist:owner});
    const uncovered = reviewNotes([{text:sentence}]).status === 'unassessed';
    if (check.hasSkillEvidence || check.hasRecommendation || uncovered || decisionWords.test(sentence)) {
      quotes.add(sentence);
    }
  }
  const evidenceQuotes = [...quotes];
  const ask = (status, question) => ({status, question:prefix + question, evidenceQuotes});
  if (status === 'clarify_conflict') {
    if (topic) return ask('needs_detail', 'could you clarify whether ' + topic + ' was assessed in this round?');
    return ask('needs_recommendation', 'which of the conflicting next steps reflects your recommendation for this round?');
  }
  if (status === 'recruiter_review' || status === 'unassessed') return {status, question:null, evidenceQuotes};
  if (status === 'needs_detail') return ask(status, example(role, round));
  if (status === 'needs_recommendation') {
    return ask('needs_recommendation', 'what next step, if any, do you recommend based on that observation?');
  }
  return {status:'usable', question:null, evidenceQuotes};
}
