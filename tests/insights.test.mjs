import assert from 'node:assert/strict';
import test from 'node:test';
import {openStore} from '../core/store.mjs';
import {assessNote} from '../core/assessment.mjs';
import {panelInsights, renderInsights} from '../web/insights.js';

const start = '2026-12-10T10:00:00+05:30';
const note = (text, panelist = 'Mira', at = '2026-12-10T05:30Z') => ({text, panelist, at});
const scored = score => note('Explained SQL joins. ' + score + '/5. Recommend advancing.');
function interview(id, feedback = [], patch = {}) {
  return {id, round:'Case study', panelists:['Mira'], startsAt:start, status:'completed',
    feedback, feedbackAssessment:feedback.map(assessNote), ...patch};
}
test('a conflicting decision counts as a gap until a clear panelist update', () => {
  const notes = [note('Explained SQL joins. Recommend advancing but recommend holding.')]
  const gaps = () => panelInsights([interview('case',notes)])[0].rounds[0].gaps
  assert.deepEqual(gaps(),['Conflicting recommendations'])
  notes.push(note('Recommend holding.'))
  assert.deepEqual(gaps(),[])
})

function element() {
  let children = [];
  return {
    ownerDocument:{createElement:element},
    set innerHTML(_) { assert.fail('Do not interpret source text as HTML'); },
    set textContent(value) { children = [String(value)]; },
    get textContent() { return children.map(x => typeof x === 'string' ? x : x.textContent).join(' '); },
    append(...nodes) { children.push(...nodes); },
    replaceChildren(...nodes) { children = nodes; }
  };
}

test('the public demo snapshot has one missing submission and two incomplete assessments', t => {
  const store = openStore();
  t.after(() => store.close());
  const groups = panelInsights(store.snapshot().interviews);
  const sum = key => groups.reduce((total,g) => total + g[key],0);
  assert.equal(sum('submitted'), 12);
  assert.equal(sum('assessed'), 12);
  assert.equal(sum('incomplete'), 2);
  assert.equal(sum('timed'), 12);
  assert.ok(groups.every(g => !g.timed || g.medianMinutes === 60));
  const gaps = groups.flatMap(g => g.rounds.filter(r => r.gaps.length).map(r => [g.panelist,r.id,...r.gaps]));
  assert.deepEqual(gaps, [
    ['Arjun Mehta','i-rohit','Observation missing'],
    ['Farhan Qureshi','i-sneha','No note recorded'],
    ['Karan Malhotra','i-ananya','Recommendation missing']
  ]);
  assert.equal(sum('scored'), 1);
});

test('multiple notes resolve a gap only for that assigned panelist and round', () => {
  const a = interview('a',[note('Explained SQL joins.'),note('Go ahead.', 'Lee'),note('Go ahead.'),
    note('Strong SQL.', 'Unassigned')],{panelists:['Mira','Lee','Lee']});
  const b = interview('b',[note('Go ahead.')]);
  const [lee,mira] = panelInsights([a,a,b]);
  assert.equal(lee.panelist,'Lee');
  assert.equal(lee.rounds.length,1);
  assert.deepEqual(lee.rounds[0].gaps,['Observation missing']);
  assert.equal(mira.submitted,2);
  assert.equal(mira.incomplete,1);
  assert.deepEqual(mira.rounds[0].gaps,[]);
  assert.deepEqual(mira.rounds[1].gaps,['Observation missing']);
});

test('cancelled, scheduled and unconfirmed elapsed slots do not inflate missing counts', () => {
  assert.deepEqual(panelInsights([interview('a',[scored(4)],{status:'cancelled'}),
    interview('b',[],{status:'scheduled'}), interview('c',[],{status:'elapsed'})]),[]);
  const [g] = panelInsights([interview('d',[],{panelists:['Mira','Mira']})]);
  assert.deepEqual([g.rounds.length,g.submitted,g.incomplete,g.assessed],[1,0,0,0]);
});

test('scores count distinct rounds and exclude conflicts, agenda fractions and other speakers', () => {
  const [g] = panelInsights([interview('a',[scored(3),scored(3)]),interview('b',[scored(3)]),
    interview('c',[scored(2),scored(3)]),interview('d',[note('Covered 3/5 agenda items.')]),
    interview('e',[scored(4),note('3/5','Other')])]);
  assert.equal(g.scored,3);
  assert.deepEqual(g.repeated,[[3,2]]);
  assert.equal(g.rounds[2].conflictingScores,true);
});

test('missing or mismatched assessments stay unknown instead of counting against a panelist', () => {
  const [g] = panelInsights([interview('a',[scored(5)],{feedbackAssessment:[]}),
    interview('b',[scored(5)],{feedbackAssessment:[assessNote(note('Go ahead.'))]})]);
  assert.deepEqual([g.assessed,g.submitted,g.incomplete,g.scored],[0,2,0,0]);
  assert.deepEqual(g.rounds[0].gaps,['Assessment unavailable']);
});

test('first recorded note uses offsets and valid timestamps, not the last edit or a guessed end time', () => {
  const at = time => note('Strong SQL.','Mira',time);
  const [g] = panelInsights([
    interview('a',[at('2026-12-10T07:00Z'),at('2026-12-10T05:00Z')]),
    interview('b',[at('2026-12-10T12:00+05:30')]),
    interview('early',[at('2026-12-10T04:29Z')]),
    interview('local',[at('2026-12-10T12:10')]),
    interview('invalid',[at('2027-02-29T12:00Z')]),
    interview('missing',[at(null),at('2026-12-11T02:00Z')]),
    interview('bad-start',[scored(4)],{startsAt:'unknown'})
  ]);
  assert.equal(g.timed,2);
  assert.equal(g.medianMinutes,75);
  assert.deepEqual(g.rounds.map(r => r.minutes),[30,120,null,null,null,null,null]);
});

test('the private view attributes counts without displaying feedback, candidate data or private notes', () => {
  const panelist = '<b>Mira</b>';
  const rows = [interview('r-123',[note('MARKER-ONE. Strong SQL. 3/5.',panelist)],
    {panelists:[panelist],candidate:'MARKER-TWO',recruiterNotes:[{text:'MARKER-THREE'}]})];
  const root = element();
  const before = structuredClone(rows);
  renderInsights(root,rows);
  assert.deepEqual(rows,before);
  assert.match(root.textContent, /<b>Mira<\/b>/);
  assert.match(root.textContent, /Small sample/);
  assert.match(root.textContent, /r-123.*Recommendation missing.*3\/5/);
  assert.doesNotMatch(root.textContent + JSON.stringify(panelInsights(rows)), /MARKER|rank|personality|late\b/i);
  renderInsights(root,[]);
  assert.match(root.textContent, /No completed rounds/);
  assert.doesNotMatch(root.textContent, /Mira|r-123/);
});

test('an assessed topic cannot hide a second uncovered skill in the panel view', t => {
  const store = openStore();
  t.after(() => store.close());
  const record = text => store.feedback({interviewId:'i-rohit', panelist:'Arjun Mehta', text});
  const gaps = () => panelInsights(store.snapshot().interviews).find(p => p.panelist === 'Arjun Mehta')
    .rounds.find(r => r.id === 'i-rohit').gaps;
  record('Explained SQL joins. Concurrency was not assessed.');
  assert.deepEqual(gaps(), ['Skill not assessed']);
  record('Update. Demonstrated concurrency.');
  assert.deepEqual(gaps(), []);
});
