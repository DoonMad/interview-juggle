import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openRecruiterStore } from '../core/store.mjs'
import { askForEvidenceGaps, openEveClient } from './eve.mjs'
import { managerPage } from './manager.mjs'
import { conversations } from './chat.mjs'
import { extractIncoming } from '../core/incoming.mjs'

const files = new Map([
  ['/incoming.js', ['incoming.js', 'text/javascript; charset=utf-8']],
  ['/voice.js', ['voice.js', 'text/javascript; charset=utf-8']],
  ['/print.js', ['print.js', 'text/javascript; charset=utf-8']],
  ['/coach.js', ['coach.js', 'text/javascript; charset=utf-8']],
  ['/insights.js', ['insights.js', 'text/javascript; charset=utf-8']],
  ...['coach','assessment','fixtures'].map(name => ['/core/' + name + '.mjs',
    ['../core/' + name + '.mjs', 'text/javascript; charset=utf-8']]),
  ['/assistant.js', ['assistant.js', 'text/javascript; charset=utf-8']],
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
])
const mutations = {
  '/api/record-incoming': ['recordIncoming', ['interviewId','candidateId','text','receivedAt']],
  '/api/resolve-incoming': ['resolveIncoming', ['interviewId','kind','version']],
  '/api/interviews': ['createInterview', ['candidateId', 'candidate', 'role', 'round', 'panelist', 'startsAt'], ['offerDue']],
  '/api/recruiter-note': ['addRecruiterNote', ['interviewId', 'text']],
  '/api/change-interview': ['changeInterview', ['interviewId', 'expectedStart'], ['startsAt', 'status', 'expectedRevision']],
  '/api/propose': ['propose', ['interviewId', 'kind']],
  '/api/decide': ['decide', ['actionId', 'approve']],
  '/api/feedback': ['feedback', ['interviewId', 'panelist', 'text']],
}
const badRequest = (message, status = 400) => Object.assign(new Error(message), { status })

async function readInput(req, keys, optional = []) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw badRequest('Use application/json.', 415)
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > 16384) {
      req.resume()
      throw badRequest('Request is too large.', 413)
    }
    chunks.push(chunk)
  }
  let input
  try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw badRequest('Expected a JSON object.') }
  if (!input || Array.isArray(input) || typeof input !== 'object' ||
      Object.keys(input).some(key => !keys.includes(key) && !optional.includes(key))) throw badRequest('Unexpected request fields.')
  for (const key of [...keys, ...optional.filter(key => Object.hasOwn(input, key))]) {
    const value = input[key]
    if (key === 'expectedRevision' && Number.isSafeInteger(value) && value >= 0) continue
    if (key === 'approve' ? typeof value !== 'boolean' :
        typeof value !== 'string' || !value.trim() || value.length > (key === 'text' ? 4000 : 200)) {
      throw badRequest('Invalid ' + key + '.')
    }
  }
  return input
}

export function createRecruiterServer(store, { eve = null } = {}) {
  const chat = conversations(eve,store)
  const server = createServer(async (req, res) => {
    res.setHeader('cache-control', 'no-store')
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('content-security-policy', "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    const json = (status, payload) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(payload))
    }
    try {
      const host = req.headers.host
      if (host !== '127.0.0.1:' + req.socket.localPort) throw badRequest('Use the local workspace address.', 403)
      const origin = 'http://' + host
      const path = new URL(req.url, origin).pathname
      if (req.method === 'GET' && path === '/favicon.ico') {
        res.writeHead(204)
        return res.end()
      }
      if (req.method === 'GET' && files.has(path)) {
        const [file, type] = files.get(path)
        const contents = readFileSync(new URL(file, import.meta.url))
        res.writeHead(200, { 'content-type': type })
        return res.end(contents)
      }
      if (req.method === 'GET' && path === '/api/snapshot') return json(200, { ...store.snapshot(), eveEnabled: !!eve })
      const report = /^\/manager\/([\w-]{1,100})$/.exec(path)
      if (req.method === 'GET' && report) {
        const html = managerPage(store.brief(report[1]))
        res.writeHead(200, {'content-type':'text/html; charset=utf-8','referrer-policy':'no-referrer'})
        return res.end(html)
      }
      const brief = /^\/api\/brief\/([\w-]{1,100})$/.exec(path)
      if (req.method === 'GET' && brief) {
        return json(200, {...store.brief(brief[1]), recruiterNotes:store.recruiterNotes(brief[1])})
      }
      if (Object.hasOwn(mutations, path) || ['/api/incoming','/api/ask-eve','/api/chat','/api/chat/end'].includes(path)) {
        if (req.method !== 'POST') throw badRequest('Use POST.', 405)
        if (req.headers.origin !== origin) throw badRequest('Open the local recruiter workspace to make changes.', 403)
        if (path === '/api/incoming') {
          const input = await readInput(req,['text','receivedAt'])
          const wall = input.receivedAt
          if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d\+05:30$/.test(wall) ||
              !Number.isFinite(Date.parse(wall)) ||
              new Date(Date.parse(wall) + 330 * 60000).toISOString().slice(0,16) !== wall.slice(0,16))
            throw badRequest('Choose a valid receipt date and time in IST.')
          return json(200, extractIncoming(input))
        }
        if (path === '/api/chat') return json(200, await chat.ask(await readInput(req,['candidateId','message'],['threadId'])))
        if (path === '/api/chat/end') {
          chat.end((await readInput(req,['threadId'])).threadId)
          return json(200,{closed:true})
        }
        if (path === '/api/ask-eve') {
          const { candidateId, riskId } = await readInput(req, ['candidateId'], ['riskId'])
          if (!/^[a-z0-9-]{1,100}$/.test(candidateId)) throw badRequest('Invalid candidate ID.')
          if (!eve) throw badRequest('The Eve connection is off.', 503)
          const brief = store.brief(candidateId)
          const risk = riskId ? brief.risks.find(r => r.id === riskId) : brief.risks[0]
          if (!risk) throw badRequest('This interview has no matching open risk. Reopen its manager brief.', 409)
          const result = await askForEvidenceGaps(eve, risk)
          const current = store.brief(candidateId).risks.find(r => r.id === risk.id)
          if (JSON.stringify(current) !== JSON.stringify(risk)) throw badRequest('The tracker changed. Reopen the manager brief.', 409)
          return json(200, result)
        }
        const [method, keys, optional] = mutations[path]
        return json(200, store[method](await readInput(req, keys, optional)))
      }
      throw badRequest('Page not found.', 404)
    } catch (err) {
      const status = Number.isInteger(err.status) && err.status >= 400 && err.status <= 599 ? err.status : 500
      if (status === 500) console.error(err)
      json(status, { error: status === 500 ? 'The workspace could not complete this request.' : err.message })
    }
  })
  server.on('close',chat.shutdown)
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.includes('--pilot')) process.env.RECRUITER_MODE = 'pilot'
  const connected = process.argv.includes('--connected')
  const eve = await openEveClient(process.env.EVE_AGENT_URL || (connected ? 'http://127.0.0.1:2000' : undefined))
  if (connected) {
    try {
      await eve.health({signal: AbortSignal.timeout(5000)})
      console.log('Eve runtime ready. Ask Eve is enabled.')
    } catch (cause) {
      throw new Error('Eve is not ready. Start npm run dev and check EVE_AGENT_URL before retrying.', {cause})
    }
  }
  const store = openRecruiterStore()
  const server = createRecruiterServer(store, { eve })
  server.on('close', () => store.close())
  server.on('error', err => { console.error(err.message); store.close(); process.exitCode = 1 })
  server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
    console.log('Recruiter workspace: http://127.0.0.1:' + server.address().port)
  })
}
