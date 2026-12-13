import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer, createConnection } from 'node:net'
import { dirname, delimiter } from 'node:path'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { openEveClient } from '../web/eve.mjs'

const host = '127.0.0.1'
const key = createHash('sha256').update(process.cwd().toLowerCase()).digest('hex').slice(0,24)
const pipe = '\\\\.\\pipe\\interview-juggle-' + key
const children = []
const control = createServer(socket => {
  socket.setTimeout(2000, () => socket.destroy())
  socket.on('error', () => {})
  socket.once('data', async data => {
    if (data.toString() !== 'stop') return socket.destroy()
    await shutdown()
    socket.end('Stopped Interview Juggle.\n')
  })
})
let stopping
function shutdown(error) {
  if (stopping) return stopping
  if (error) {
    console.error(error.message)
    process.exitCode = 1
  }
  stopping = Promise.resolve().then(async () => {
    if (control.listening) control.close()
    for (const child of children.reverse()) {
      if (child.exitCode !== null || child.signalCode !== null || !child.pid) continue
      const closed = once(child,'exit')
      child.kill()
      await closed
    }
  })
  return stopping
}

function node26() {
  if (process.versions.node.startsWith('26.')) return process.execPath
  // Ask npm for the pinned cached runtime without changing PATH globally or downloading.
  try {
    const path = execFileSync(process.execPath, [process.env.npm_execpath, 'exec', '--offline',
      '--yes', '--package=node@26.15.0', '--', 'node', '-p', 'process.execPath'],
      {encoding:'utf8', windowsHide:true, timeout:30000}).trim()
    if (execFileSync(path, ['-v'], {encoding:'utf8'}).startsWith('v26.')) return path
  } catch {}
  throw Error('Install Node 26 or cache it once with npm exec --yes --package=node@26.15.0 -- node -v')
}

async function checkPort(port) {
  const probe = createServer()
  probe.listen(port, host)
  try { await once(probe,'listening') }
  catch { throw Error('Cannot bind port ' + port + '. Check running services and .env.') }
  probe.close()
  await once(probe,'close')
}

async function launch(name, file, args, env, ready) {
  if (stopping) return
  console.log('Starting ' + name + '…')
  const child = spawn(file, args, {env, windowsHide:true, stdio:['ignore','inherit','inherit']})
  children.push(child)
  child.once('error', err => shutdown(Error(name + ': ' + err.message)))
  child.once('exit', code => shutdown(Error(name + ' exited unexpectedly (' + code + '). See output above.')))
  const seconds = name === 'Qwen' ? 360 : 120
  const deadline = Date.now() + seconds * 1000
  let update = Date.now() + 20000
  while (!stopping && Date.now() < deadline) {
    if (Date.now() >= update) {
      console.log('Still waiting for ' + name + ' to finish loading…')
      update = Date.now() + 20000
    }
    try {
      if (await ready(AbortSignal.timeout(2000))) return
    } catch { /* Listening and loading are separate stages. */ }
    await delay(500)
  }
  if (!stopping) throw Error(name + ' failed its health check after ' + seconds + ' seconds.')
}

async function start() {
  if (process.platform !== 'win32') throw Error('The bundled launcher requires Windows. Use npm run dev on other platforms.')
  const hosted = process.argv.includes('--chatgpt')
  const reuse = process.argv.includes('--reuse-model')
  if (hosted && reuse) throw Error('Choose either ChatGPT or an existing local model.')
  if (existsSync('.env')) process.loadEnvFile('.env')
  const env = process.env
  const port = Number(env.PORT ?? 4173)
  const address = env.EVE_AGENT_URL ?? 'http://127.0.0.1:2000'
  if (!/^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/?$/.test(address))
    throw Error('Use a local EVE_AGENT_URL such as http://127.0.0.1:2000.')
  const evePort = Number(address.split(':').pop().replace('/',''))
  const modelPort = Number(env.RECRUITER_MODEL_PORT ?? 8097)
  const ports = hosted ? [port, evePort] : [port, evePort, modelPort]
  if (new Set(ports).size !== ports.length || ports.some(n => !Number.isInteger(n) || n < 1 || n > 65535))
    throw Error('Services need distinct ports between 1 and 65535.')
  if (!hosted && env.RECRUITER_LOCAL_MODEL && env.RECRUITER_LOCAL_MODEL !== '1')
    throw Error('Use RECRUITER_LOCAL_MODEL=1 for start:local.')
  const mode = env.RECRUITER_MODE || 'demo'
  if (!['demo','pilot'].includes(mode) || env.RECRUITER_DB === ':memory:')
    throw Error('Select demo or pilot and a shared SQLite file.')
  if (!existsSync('node_modules/eve/bin/eve.js')) throw Error('Install dependencies with npm ci first.')
  control.listen(pipe)
  try { await once(control,'listening') }
  catch { throw Error('Local launcher already active. Use npm run stop:local first.') }
  process.on('SIGINT', () => shutdown())
  process.on('SIGTERM', () => shutdown())
  for (const p of reuse ? [port,evePort] : ports) await checkPort(p)
  const node = node26()
  const common = {...env, RECRUITER_MODEL_PORT:String(modelPort), RECRUITER_LOCAL_MODEL:hosted ? '0' : '1',
    RECRUITER_MODE:mode, EVE_AGENT_URL:address}
  const pathKey = Object.keys(common).find(k => k.toLowerCase() === 'path') || 'PATH'
  common[pathKey] = dirname(node) + delimiter + env.PATH
  delete common.GOOGLE_CALENDAR_ACCESS_TOKEN
  const eve = await openEveClient(address)
  const url = 'http://' + host + ':' + port
  const modelUrl = 'http://' + host + ':' + modelPort
  if (hosted) {
    console.log('ChatGPT via Eve. AI requests use your subscription and send context to the provider. Use fictional data.')
    console.log('If sign-in is needed, stop this launcher and use /login in npm run dev.')
  } else if (reuse) {
    const options = {signal:AbortSignal.timeout(5000),redirect:'error'}
    const models = await (await fetch(modelUrl + '/v1/models',options)).json()
    if (!models.data?.some(m => m.id === 'qwen3-4b') || !(await fetch(modelUrl + '/health',options)).ok)
      throw Error('Expected a ready qwen3-4b at ' + modelUrl)
    console.log('Using existing Qwen. It will stay running after shutdown.')
  } else {
    const [binary,...args] = JSON.parse(execFileSync('powershell.exe',
      ['-NoProfile','-File','scripts/start-local-model.ps1','-PrintCommand'], {env:common,encoding:'utf8',windowsHide:true}))
    await launch('Qwen', binary,args,common, async signal =>
      (await fetch(modelUrl + '/health',{signal,redirect:'error'})).ok)
  }
  await launch('Eve', node,['node_modules/eve/bin/eve.js','dev','--host',host,'--port',String(evePort),
    '--no-ui','--no-default-extensions'], {...common,PORT:String(evePort)}, async signal => {
      await eve.health({signal})
      return true
    })
  await launch('Dashboard',node,['web/server.mjs','--connected'],{...common,PORT:String(port)},async signal =>
    (await (await fetch(url + '/api/snapshot',{signal,redirect:'error'})).json()).eveEnabled === true)
  if (!stopping) console.log('\nReady (' + mode + ' · ' + (hosted ? 'ChatGPT' : 'Qwen') + ')  ' + url + '\nStop with Ctrl+C or npm run stop:local')
}

if (process.argv.includes('--stop')) {
  const socket = createConnection(pipe, () => socket.write('stop'))
  socket.on('data', data => process.stdout.write(data))
  socket.on('error', err => {
    if (err.code === 'ENOENT') console.log('No local launcher running.')
    else { console.error(err.message); process.exitCode = 1 }
  })
} else {
  await start().catch(shutdown)
}
