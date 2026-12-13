// Classify only the recruiter's instruction before the first payload marker.
// A quoted request to record, delegate, or save feedback has no authority.
function instructionHeader(request) {
  const first = request.trim().split(/\r?\n|["“]|(?:message|text) begins here\b/i, 1)[0];
  return first.split(/:(?!\d)/, 1)[0];
}

export function incomingMode(request) {
  const instruction = instructionHeader(request);
  if (!/\b(?:candidate(?:'s|’s| ka| ke)? (?:message|email|mail|reply|text|msg)|(?:message|email|reply|text) from (?:a |the )?candidate|(?:review|record)_incoming|verified (?:link problem|message)|(?:update|add to) (?:the )?risk queue)\b/i.test(instruction)) return null;
  const write = /^(?:(?:please|can you|could you|kindly)\s+)*(?:record_incoming|record|save|log|update|add to)\b/i.test(instruction) ||
    /\b(?:record|save)\s+kar(?:o| do)\b/i.test(instruction);
  return write && !/\b(?:preview|review only|do not|don't|don’t|mat|nahi|without)\b/i.test(instruction) ? 'record' : 'preview';
}

// Free-form panel notes also need source isolation when no packet can be parsed.
export function panelFeedback(request) {
  if (incomingMode(request)) return false;
  const header = instructionHeader(request);
  if (/\bfeedback (?:about|on) (?:my |the )?(?:meeting|interview|video) link\b/i.test(header)) return false;
  return /\b(?:panel(?:ist)?s?|interviewer|feedback|scorecard|debrief|interview notes?)\b/i.test(header) ||
    /\bround\s+\d+\b/i.test(header) && /\b[1-5]\s*\/\s*5\b/.test(header);
}

export function inlineReview(request) {
  const header = instructionHeader(request);
  return panelFeedback(request) && header.length < request.trim().length &&
    /\b(?:review|compare|check|feedback|scorecard|debrief)\b/i.test(header) &&
    !/\b(?:save|record|log|store|schedule|book|cancel|reschedule|dispatch|prepare|tracker|stored|saved)\b/i.test(header);
}

export function blockTrackerActions(request) {
  return !!incomingMode(request) || reviewRoute(request).pasted || storedReview(request) || inlineReview(request);
}

// Reduce the choices on clearly attributed pasted reviews. This is a routing
// hint. Every write still needs its own validation and approval policy.
export function reviewRoute(request) {
  if (incomingMode(request)) return {pasted:false, second:false};
  const [header, ...body] = request.trim().split(/\r?\n/);
  // Only the request can choose tools. Text inside the notes is evidence.
  const instruction = instructionHeader(header)
    .replace(/\b(?:do not|don't|don’t|never|no|without|avoid|skip|mat)\s+(?:please\s+)?(?:save|record|store|log|book|schedule|reschedule|cancel|dispatch)\b/gi, '')
    .replace(/\b(?:save|record|store|log|book|schedule|reschedule|cancel|dispatch)\s+(?:mat|nahi|nahin|nhi)\b/gi, '');
  const pasted = body.some(line => /^\s*[^|\n]+\|[^|\n]+\|[^|\n]+/.test(line)) &&
    /\b(?:review|check|compare|analy[sz]e|assess|summari[sz]e|notes?|feedback|debrief|scorecard|panel|pooch\w*|sawaal)\b/i.test(header) &&
    !/\b(?:save|record|store|log|book|schedule|reschedule|cancel|dispatch)\b/i.test(instruction);
  const second = /\b(?:(?:second|independent|another|2nd)\s+(?:review|opinion|look|check|reviewer)|feedback[_ ]reviewer|doosr[ai]\s+(?:rai|review)|double[- ]check with)\b/i.test(instruction) &&
    !/\b(?:no|without|skip|do not|don't|don’t|avoid|mat)\b[^.,!?\n]*\b(?:second|2nd|independent|another|feedback[_ ]reviewer|doosr[ai]|double[- ]check)\b|\b(?:rai|review|opinion|reviewer)\s+(?:nahi|nahin|nhi|mat)\b/i.test(instruction);
  return {pasted, second};
}

// Gate only explicit stored feedback reviews. Normal lookups, dashboard
// requests, and note writes must remain able to read a brief directly.
export function storedReview(request) {
  if (incomingMode(request) || inlineReview(request)) return false;
  return /\b(?:stored|tracker|on file|saved)\b/i.test(request) &&
    /\b(?:panel notes?|feedback)\b/i.test(request) && /\bcandidate id\b/i.test(request) &&
    !/\b(?:save|prepare|record|dispatch|cancel|reschedule|trackerQuestion|openQuestions|review_incoming)\b/i.test(request);
}

// llama.cpp can skip a required read and generate plausible evidence.
// Constrain only tools explicitly offered by Eve for this review step.
// Never force a write, choose an ID here, or retry a failed tool.
export function localReviewRequest(body) {
  if (!Array.isArray(body.tools) || !Array.isArray(body.messages) ||
      (body.tool_choice && body.tool_choice !== 'auto')) return body;
  // After the packet has returned, only a final reply is needed. A pasted
  // instruction cannot fake a completed tool call in the message history.
  const last = body.messages.at(-1);
  if (last?.role === 'tool' && last.tool_call_id && typeof last.content === 'string' &&
      last.content.startsWith('Status | ') && body.messages.at(-2)?.role === 'assistant' &&
      body.messages.at(-2).tool_calls?.some(call => call.id === last.tool_call_id && call.function?.name === 'review_packet')) {
    return {...body, tool_choice:'none'};
  }
  const functions = body.tools.map(tool => tool.function);
  const packet = functions.find(fn => fn?.name === 'review_packet');
  const brief = functions.find(fn => fn?.name === 'candidate_brief');
  const id = brief?.parameters?.properties?.candidateId;
  const read = packet ?? (typeof id?.const === 'string' || id?.enum?.length === 1 ? brief : null);
  if (!read) return body;
  for (const message of body.messages.toReversed()) {
    if (message.role === 'user') break;
    if (message.role === 'assistant' && message.tool_calls?.some(call => call.function?.name === read.name)) return body;
  }
  return {...body, tool_choice:{type:'function', function:{name:read.name}}};
}
