import {coach} from '../core/coach.mjs';

const headings = {
  recruiter_review: 'Recruiter to verify the source and topic privately',
  needs_detail: 'Add one specific example',
  unassessed: 'Recruiter to arrange coverage',
  needs_recommendation: 'Clarify the next step',
  usable: 'Observation and next step recorded'
};

// Accept either the current form fields or a result already computed by the tracker.
export function renderCoach(container, input) {
  const result = input && Object.hasOwn(headings, input.status) && Array.isArray(input.evidenceQuotes)
    ? input : coach(input);
  const doc = container.ownerDocument;
  const block = doc.createElement('section');
  block.className = 'feedback-coach';
  function line(tag, text) {
    const node = doc.createElement(tag);
    node.textContent = text;
    block.append(node);
  }
  line('h3', headings[result.status]);
  if (result.question) line('p', result.question);
  if (result.evidenceQuotes.length) {
    line('small', 'From the panel note');
    for (const quote of result.evidenceQuotes) line('blockquote', quote);
  }
  container.replaceChildren(block);
  return result;
}
