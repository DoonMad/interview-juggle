// Dictation is opt-in. Keep new speech separate from the signed panel note until review.
export function mountVoice(form, Recognition = window.SpeechRecognition || window.webkitSpeechRecognition) {
  if (!form) return () => {}
  const button = form.querySelector('[data-dictate]')
  const status = form.querySelector('[data-voice-status]')
  const draft = form.elements.text
  const owner = form.elements.panelist
  const save = form.querySelector('[type=submit]')
  let active, timer
  if (!Recognition) {
    button.disabled = true
    status.textContent = 'Dictation is unavailable in this browser. Type or paste the feedback.'
    return () => {}
  }
  function finish(message) {
    clearTimeout(timer)
    active = null
    owner.disabled = save.disabled = draft.readOnly = false
    button.disabled = false
    button.textContent = 'Dictate feedback'
    status.textContent = message
  }
  function abort() {
    if (!active) return
    const engine = active
    finish('Dictation discarded. Your original text is unchanged.')
    engine.abort()
  }
  function stop() {
    if (!active) return
    button.disabled = true
    status.textContent = 'Finishing transcript…'
    clearTimeout(timer)
    timer = setTimeout(abort, 8000)
    active.stop()
  }
  button.onclick = () => {
    if (active) return stop()
    const original = draft.value
    let transcript = ''
    try {
      const engine = active = new Recognition()
      engine.lang = form.querySelector('[data-language]').value
      engine.continuous = true
      engine.interimResults = true
      engine.onresult = event => {
        if (active !== engine) return
        const results = Array.from(event.results)
        transcript = results.filter(r => r.isFinal).map(r => r[0].transcript.trim()).join(' ')
        status.textContent = 'Listening · ' + results.map(r => r[0].transcript).join(' ')
      }
      engine.onerror = event => {
        if (active !== engine) return
        finish(event.error === 'not-allowed' ? 'Microphone permission denied. Type the note instead.' :
          'Speech recognition failed. Your typed text is unchanged. Try again or type the note.')
      }
      engine.onend = () => {
        if (active !== engine) return
        const text = [original,transcript.trim()].filter(Boolean).join(' ')
        if (!transcript.trim()) return finish('No speech recognized. Try again or type the note.')
        if (text.length > draft.maxLength) return finish('Transcript too long. Try a shorter recording.')
        finish('Review the transcript and panelist before saving. Nothing has been submitted.')
        draft.value = text
        draft.dispatchEvent(new Event('input',{bubbles:true}))
        draft.focus()
      }
      owner.disabled = save.disabled = draft.readOnly = true
      button.textContent = 'Stop dictation'
      status.textContent = 'Listening for up to 60 seconds…'
      timer = setTimeout(stop,60000)
      engine.start()
    } catch { finish('Could not start dictation. Type or paste feedback instead.') }
  }
  const details = form.closest('details')
  details.ontoggle = () => { if (!details.open) abort() }
  window.addEventListener('pagehide',abort)
  document.addEventListener('visibilitychange',hidden)
  function hidden() { if (document.hidden) abort() }
  return () => {
    window.removeEventListener('pagehide',abort)
    document.removeEventListener('visibilitychange',hidden)
    abort()
  }
}
