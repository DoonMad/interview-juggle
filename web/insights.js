// One observation per assigned panelist per round. Never include note text in the view.
function instant(value) {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  const ms = Date.parse(value);
  const day = new Date(value.slice(0,10) + 'T00:00Z');
  return Number.isFinite(ms) && Number.isFinite(+day) && day.toISOString().startsWith(value.slice(0,10)) ? ms : null;
}

function describeRound(item, panelist, notes) {
  const assessments = item.feedbackAssessment ?? [];
  const matches = notes.map(n => assessments.find(a => a.panelist === panelist && a.text === n.text));
  const gaps = [];
  if (!notes.length) gaps.push('No note recorded');
  else if (matches.includes(undefined)) gaps.push('Assessment unavailable');
  else {
    if (matches.at(-1).coverage === 'unassessed') gaps.push('Skill not assessed');
    else if (matches.at(-1).coverage === 'clarify_conflict') gaps.push('Conflicting assessment');
    else if (!matches.some(a => a.hasSkillEvidence)) gaps.push('Observation missing');
    const latest = matches.findLast(a => a.hasRecommendation || a.conflictingRecommendation);
    if (latest?.conflictingRecommendation) gaps.push('Conflicting recommendations');
    else if (!latest) gaps.push('Recommendation missing');
  }
  const scores = new Set(matches.map(a => a?.rating).filter(r => Number.isInteger(r) && r >= 1 && r <= 5));
  const start = instant(item.startsAt);
  const times = notes.map(n => instant(n.at));
  const measured = times.length > 0 && start !== null && times.every(at => at !== null && at >= start);
  return {
    id:item.id, round:item.round, submitted:notes.length > 0,
    assessed:notes.length > 0 && !matches.includes(undefined), gaps,
    score:scores.size === 1 && !matches.includes(undefined) ? [...scores][0] : null,
    conflictingScores:scores.size > 1,
    minutes:measured ? (Math.min(...times) - start) / 60000 : null
  };
}

export function panelInsights(interviews = []) {
  const groups = new Map();
  const seen = new Set();
  for (const item of interviews) {
    if (!item?.id || seen.has(item.id) || item.status === 'cancelled') continue;
    seen.add(item.id);
    for (const panelist of new Set(item.panelists ?? [])) {
      if (typeof panelist !== 'string' || !panelist.trim()) continue;
      const notes = (item.feedback ?? []).filter(n =>
        n.panelist === panelist && typeof n.text === 'string' && n.text.trim());
      // An elapsed slot alone does not establish that the interview happened.
      if (!notes.length && item.status !== 'completed') continue;
      if (!groups.has(panelist)) groups.set(panelist, []);
      groups.get(panelist).push(describeRound(item, panelist, notes));
    }
  }
  return [...groups].sort(([a],[b]) => a.localeCompare(b, 'en')).map(([panelist, rounds]) => {
    const counts = new Map();
    for (const {score} of rounds) {
      if (score !== null) counts.set(score, (counts.get(score) ?? 0) + 1);
    }
    const times = rounds.map(r => r.minutes).filter(m => m !== null).sort((a,b) => a-b);
    const mid = Math.floor(times.length / 2);
    return {
      panelist, rounds,
      submitted:rounds.filter(r => r.submitted).length,
      assessed:rounds.filter(r => r.assessed).length,
      incomplete:rounds.filter(r => r.assessed && r.gaps.length).length,
      scored:rounds.filter(r => r.score !== null).length,
      repeated:[...counts].filter(([,count]) => count > 1).sort(([a],[b]) => a-b),
      timed:times.length,
      medianMinutes:times.length ? (times[mid] + times[Math.floor((times.length - 1) / 2)]) / 2 : null
    };
  });
}

function duration(minutes) {
  const m = Math.round(minutes);
  if (m === 0 && minutes > 0) return 'under 1 min';
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + m % 60 + ' min' : '');
}

export function renderInsights(container, interviews) {
  const groups = panelInsights(interviews);
  const element = (tag, text) => {
    const node = container.ownerDocument.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const root = element('section');
  root.append(element('h2', 'Panel feedback insights'),
    element('p', 'Private recruiter view · Each panelist counts once per round. Only completed rounds or submitted notes are included.'));
  if (!groups.length) root.append(element('p', 'No completed rounds or panel feedback to review yet.'));
  else root.append(element('p', 'Small samples can be misleading. Repeated scores describe what was recorded. Timing measures the first logged note from the scheduled start, including interview time.'));

  for (const g of groups) {
    const card = element('article');
    card.className = 'panel';
    const n = g.rounds.length;
    const repeats = g.repeated.map(([score,count]) => score + '/5 in ' + count + ' rounds').join(', ');
    card.append(element('h3', g.panelist),
      element('p', n + (n === 1 ? ' round' : ' rounds') + ' · ' + g.submitted + ' with feedback · ' + (n - g.submitted) + ' without a note'),
      element('p', g.incomplete + ' incomplete out of ' + g.assessed + ' assessed · ' + (g.submitted - g.assessed) + ' unavailable'),
      element('p', (repeats || (g.scored ? 'No repeated scores' : 'No unambiguous scores')) + ' · ' + g.scored + ' scored'),
      element('p', g.timed ? 'Median time to first note · ' + duration(g.medianMinutes) + ' (n=' + g.timed + ')' : 'Time to first note unavailable'));
    if (n < 5) card.append(element('small', 'Small sample · Review the individual rounds before drawing conclusions.'));
    const details = element('details');
    details.append(element('summary', 'Review contributing rounds (' + n + ')'));
    const list = element('ul');
    for (const r of g.rounds) {
      const fields = [r.round, r.id, ...r.gaps];
      if (r.assessed && !r.gaps.length) fields.push('Observation and recommendation recorded');
      if (r.conflictingScores) fields.push('Multiple scores excluded');
      if (r.score !== null) fields.push(r.score + '/5');
      if (r.minutes !== null) fields.push(duration(r.minutes) + ' to first note');
      list.append(element('li', fields.filter(Boolean).join(' · ')));
    }
    details.append(list);
    card.append(details);
    root.append(card);
  }
  container.replaceChildren(root);
}
