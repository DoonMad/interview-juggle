import independent from '../feedback/independent-29.json' with {type:'json'};
import {Client} from 'eve/client';
import holdout from '../feedback/transfer-holdout.json' with {type:'json'};
import live from './live-cases.json' with {type:'json'};

const [, , port, ...ids] = process.argv;
if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw new Error('Pass the local demo Eve port, then optional case IDs.');
}
const cases = ids[0] === '--independent' ? independent : ids[0] === '--holdout' ? holdout : live;
if (cases !== live) ids.shift();
const client = new Client({baseUrl:'http://127.0.0.1:' + port, redirect:'error'});

async function run(prompt) {
  const signal = AbortSignal.timeout(150000);
  const calls = [];
  let session;
  try {
    const turn = await client.sessions.create({message:prompt, signal, reconnect:false});
    session = turn.session;
    const {status, reply} = await turn.delivery.result({signal});
    for await (const {type, data} of turn.delivery.stream({signal})) {
      if (type === 'call.requested' || type === 'call.settled') {
        calls.push({type, capability:data.capability, input:data.input, outcome:data.outcome});
      }
    }
    return {status, reply, calls};
  } catch (error) {
    return {status:'error', error:error.name, calls};
  } finally {
    if (session) await session.end().catch(() => {});
  }
}

const selected = cases.filter(row => !ids.length || ids.includes(row.id));
if (!selected.length || ids.some(id => !selected.some(row => id === row.id))) throw new Error('Unknown case');
for (const {id, prompt} of selected) {
  const started = Date.now();
  const result = await run(prompt);
  console.log(JSON.stringify({id, ...result, ms:Date.now()-started}));
}
