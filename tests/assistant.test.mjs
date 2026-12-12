import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore } from '../core/store.mjs'
import { alternatives, findWork } from '../web/assistant.js'

test('waiting view separates candidate delays from panel follow-ups and reads only public data', t => {
  const store = openStore()
  t.after(() => store.close())
  store.addRecruiterNote({interviewId:'i-imran',text:'private example'})
  const data = store.snapshot()
  const [,waiting] = findWork(data,'Who is waiting?')
  assert.deepEqual(waiting.map(c => c.risk.kind).sort(), ['offer-deadline','repair-link'])
  assert.doesNotMatch(JSON.stringify(waiting), /private example/)
  assert.equal(findWork(data,'Missing feedback')[1].length,3)
  assert.equal(findWork(data,'Why is Rohit at risk?')[1][0].risk.owner,'Arjun Mehta')
  assert.equal(findWork(data,'High priority')[1].length,4)
  assert.deepEqual(findWork(data,'unknown person')[1],[])
  assert.deepEqual(store.snapshot().actions,[])
})

test('draft shortcuts disappear after a decision and new snapshots reflect the update', t => {
  const store = openStore()
  t.after(() => store.close())
  const action = store.propose({interviewId:'i-imran',kind:'repair-link'})
  const pending = () => findWork(store.snapshot(),'Pending drafts')[1]
  assert.equal(pending()[0].action.id,action.id)
  store.decide({actionId:action.id,approve:false})
  assert.deepEqual(pending(),[])
})

test('ambiguous names show separate rounds and IDs narrow the search', () => {
  const data = {interviews: ['x','y'].map(candidateId => ({id:candidateId,candidateId,candidate:'Mina Das'})), risks:[],actions:[]}
  assert.match(findWork(data,'Mina')[0], /Several/)
  assert.deepEqual(findWork(data,'x')[1].map(c => c.item.id),['x'])
  assert.deepEqual(findWork({...data,interviews:[]},'Who is waiting?')[1],[])
})

test('later roster slots skip partial overlaps, normalized panel names and weekends', () => {
  const item = {id:'1',candidateId:'x',panelists:['Dev Kale'],startsAt:'2026-12-11T15:00:00+05:30'}
  const data = {now:'2026-12-09T10:00Z',interviews:[item,
    {...item,id:'2',candidateId:'y',panelists:['DEV   kale'],startsAt:'2026-12-11T10:45Z'},
    {...item,id:'3',panelists:['Z'],startsAt:'2026-12-14T04:30Z'},
    {...item,id:'4',status:'cancelled',startsAt:'2026-12-14T05:30Z'}]}
  assert.deepEqual(alternatives(data,item), ['2026-12-14T11:00','2026-12-14T12:00','2026-12-14T13:00'])
})
