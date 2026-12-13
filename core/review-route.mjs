// Reduce the choices on clearly attributed pasted reviews. This is a routing
// hint. Every write still needs its own validation and approval policy.
export function reviewRoute(request) {
  const [header, ...body] = request.trim().split(/\r?\n/);
  // Only the request can choose tools. Text inside the notes is evidence.
  const instruction = header
    .replace(/\b(?:do not|don't|don’t|never|no|without|avoid|skip|mat)\s+(?:please\s+)?(?:save|record|store|log|book|schedule|reschedule|cancel|dispatch)\b/gi, '')
    .replace(/\b(?:save|record|store|log|book|schedule|reschedule|cancel|dispatch)\s+(?:mat|nahi|nahin|nhi)\b/gi, '');
  const pasted = !/\b(?:candidate message|message from (?:a |the )?candidate|review_incoming)\b/i.test(header) &&
    body.some(line => /^\s*[^|\n]+\|[^|\n]+\|[^|\n]+/.test(line)) &&
    /\b(?:review|check|compare|notes?|feedback|debrief|scorecard|panel|pooch\w*|sawaal)\b/i.test(header) &&
    !/\b(?:save|record|store|log|book|schedule|reschedule|cancel|dispatch)\b/i.test(instruction);
  const second = /\b(?:(?:second|independent|another|2nd)\s+(?:review|opinion|look|check|reviewer)|feedback[_ ]reviewer|doosr[ai]\s+(?:rai|review)|double[- ]check with)\b/i.test(instruction) &&
    !/\b(?:no|without|skip|do not|don't|don’t|avoid|mat)\b[^.,!?\n]*\b(?:second|2nd|independent|another|feedback[_ ]reviewer|doosr[ai]|double[- ]check)\b|\b(?:rai|review|opinion|reviewer)\s+(?:nahi|nahin|nhi|mat)\b/i.test(instruction);
  return {pasted, second};
}

// Gate only explicit stored feedback reviews. Normal lookups, dashboard
// requests, and note writes must remain able to read a brief directly.
export function storedReview(request) {
  return /\b(?:stored|tracker|on file|saved)\b/i.test(request) &&
    /\b(?:panel notes?|feedback)\b/i.test(request) && /\bcandidate id\b/i.test(request) &&
    !/\b(?:save|prepare|record|dispatch|cancel|reschedule|trackerQuestion|openQuestions|review_incoming)\b/i.test(request);
}
