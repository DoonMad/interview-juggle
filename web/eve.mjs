export async function openEveClient(address) {
  if (!address) return null
  const url = new URL(address)
  if (url.protocol !== 'http:' || !['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('EVE_AGENT_URL must be a loopback HTTP origin, such as http://127.0.0.1:2000.')
  }
  if (url.hostname === 'localhost') url.hostname = '127.0.0.1'
  const { Client } = await import('eve/client')
  return new Client({ baseUrl: url.origin, redirect: 'error', headers: { 'x-recruiter-mode': 'brief' } })
}

export async function askForEvidenceGaps(client, candidateId) {
  const signal = AbortSignal.timeout(45000)
  const message = 'Read the candidate brief for candidate ID ' + candidateId +
    '. Which evidence gaps should the hiring manager clarify? Cite the recorded sources and suggest one question. Use only read-only tools.'
  let session
  try {
    const turn = await client.sessions.create({ message, signal, reconnect: false })
    session = turn.session
    const result = await turn.delivery.result({ signal })
    if (result.status !== 'completed' || !result.reply?.trim()) throw new Error('Eve returned no completed answer.')
    return { answer: result.reply.trim().slice(0, 8000) }
  } catch {
    const error = new Error(signal.aborted ? 'Eve timed out. Your tracker brief is available below.' :
      'Eve could not answer. Your tracker brief is available below.')
    error.status = signal.aborted ? 504 : 503
    throw error
  } finally {
    if (session) {
      try { await session.end({ signal: AbortSignal.timeout(1500) }) }
      catch { console.warn('Eve session cleanup could not complete.') }
    }
  }
}
