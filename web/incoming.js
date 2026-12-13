const labels = {
  'broken-link': ['Meeting link problem', 'Verify the invite and confirm access with the candidate.'],
  reschedule: ['Reschedule request', 'Confirm a time with the panel before moving the interview.'],
  offer: ['Competing offer', 'Check the deadline and flag it to the hiring manager.'],
  withdrawal: ['Possible withdrawal', 'Confirm the candidate’s intent before changing any round.']
}

export function reviewMessage(interview, now, api, move, saved, tracked) {
  const dialog = document.createElement('dialog')
  dialog.id = 'incoming'
  dialog.setAttribute('aria-labelledby','incoming-title')
  // Static markup only. Evidence and all tracker fields are inserted as text.
  dialog.innerHTML = `<div class="dialog-head"><span class="eyebrow">Candidate message · Local review</span>
    <button class="close" aria-label="Close message review">×</button></div>
    <h2 id="incoming-title">Review message</h2><p class="context"></p>
    <form><label>Received · IST<input name="stamp" type="datetime-local" required></label>
    <label>Message in English or Hinglish<textarea autofocus required name="message" rows="4" maxlength="4000"
      placeholder="Paste the candidate’s message here"></textarea></label>
    <small>Check the sender and round. Analysis is private until you record a message.</small>
    <button class="primary">Analyse message</button></form>
    <div role="status" aria-live="polite"></div><section class="findings"></section>`
  document.body.append(dialog)
  const form = dialog.querySelector('form')
  const result = dialog.querySelector('.findings')
  const status = dialog.querySelector('[role=status]')
  const close = dialog.querySelector('.close')
  const submit = form.querySelector('button')
  dialog.querySelector('.context').textContent = [interview.candidate,interview.candidateId,interview.round].join(' · ')
  form.elements.stamp.value = new Date(Date.parse(now) + 330 * 60000).toISOString().slice(0,16)
  close.onclick = () => dialog.close()
  dialog.onclose = () => dialog.remove()
  dialog.oncancel = event => { if (close.disabled) event.preventDefault() }
  function add(parent, tag, text, style) {
    const el = document.createElement(tag)
    el.textContent = text
    if (style) el.className = style
    parent.append(el)
    return el
  }
  function clear() {
    result.replaceChildren()
    status.textContent = ''
  }
  form.oninput = clear
  function lock(value) {
    for (const field of dialog.querySelectorAll('input,textarea,button')) field.disabled = value
  }
  form.onsubmit = async event => {
    event.preventDefault()
    clear()
    const text = form.elements.message.value
    const stamp = form.elements.stamp.value
    if (!text.trim()) { status.textContent = 'Paste a message first.'; return }
    lock(true)
    status.textContent = 'Checking the message…'
    try {
      const { signals, questions } = await api('/api/incoming',{text,receivedAt:stamp + '+05:30'})
      status.textContent = signals.length ? 'Check the evidence before acting.' : 'No clear request detected. Review the original wording.'
      for (const {kind,quote,date} of signals) {
        const card = add(result,'article','')
        add(card,'strong',labels[kind][0])
        if (kind === 'offer' || kind === 'reschedule')
          add(card,'small',(kind === 'offer' ? 'Response deadline' : 'Requested day') + ' · ' + (date ? date + ' IST' : 'Unconfirmed'))
        add(card,'blockquote',quote)
        add(card,'p',labels[kind][1])
      }
      if (questions.length) {
        add(result,'strong','Clarify with the candidate')
        for (const q of questions) add(result,'p',q)
      }
      if (!signals.length) return
      add(result,'small','Recording shares the quoted evidence with Eve and the manager brief. Risks update automatically. No message is sent or slot changed.')
      const actions = add(result,'div','','dialog-buttons')
      if (interview.status !== 'cancelled') {
        add(actions,'button','Record message & update queue','primary').onclick = async () => {
          lock(true)
          try {
            const {updated} = await api('/api/record-incoming',{interviewId:interview.id,
              candidateId:interview.candidateId,text,receivedAt:stamp + '+05:30'})
            await tracked(updated)
            dialog.close()
          } catch (err) { status.textContent = err.message; lock(false) }
        }
      }
      const change = signals.find(s => s.kind === 'reschedule')
      if (move && change && !signals.some(s => s.kind === 'withdrawal')) {
        add(actions,'button','Review new slot','secondary').onclick = () => {
          dialog.close()
          move(change.date)
        }
      }
      const note = ['Candidate message · ' + stamp.replace('T',' ') + ' IST',
        ...signals.map(s => labels[s.kind][0] + (s.date ? ' · ' + s.date : '') + ' — “' + s.quote + '”'),
        ...questions].join('\n')
      if (note.length > 2000) add(result,'small','Evidence exceeds the private note limit. Shorten the input to save.')
      else add(actions,'button','Save evidence privately','secondary').onclick = async () => {
        lock(true)
        try {
          await api('/api/recruiter-note',{interviewId:interview.id,text:note})
          dialog.close()
          await saved()
        } catch (err) { status.textContent = err.message; lock(false) }
      }
    } catch (err) { status.textContent = err.message }
    finally {
      lock(false)
      submit.focus({preventScroll:true})
      status.scrollIntoView({block:'start'})
    }
  }
  dialog.showModal()
}
