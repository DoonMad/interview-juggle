// This module describes candidate messages for human review. No candidate lookup,
// model call, action or dependence on the host clock.
import { localDate } from './fixtures.mjs';

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const weekdays = 'sun mon tue wed thu fri sat'.split(' ');
const namedMonth = /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/.source;
const dayNumber = /\d{1,2}(?:st|nd|rd|th)?/.source;
const dateWords = new RegExp('\\b(?:' + [
  /day after tomorrow|tom+or+ow|tmrw?|today|aaj|kall?|parson?/.source,
  /(?:next\s+)?(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)/.source,
  /\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?/.source,
  '(?:' + dayNumber + '\\s+(?:of\\s+)?' + namedMonth + '|' + namedMonth + '\\s+' + dayNumber + ')(?:,?\\s+\\d{4})?',
].join('|') + ')\\b', 'g');
const offerDeadline = /\b(?:by|until|before|due|deadline|expir\w*|valid till|respond|reply|confirm|answer|accept(?:ance)?|decide|decision|jawab|jawaab|tak|dena|last date)\b/;

function calendarDay(year, month, day) {
  const iso = [year, String(month).padStart(2,'0'), String(day).padStart(2,'0')].join('-');
  const value = Date.parse(iso+'T00:00:00Z');
  return Number.isFinite(value) && new Date(value).toISOString().slice(0,10) === iso ? iso : null;
}

function receiptDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/i.test(value)) return null;
  const day = calendarDay(...value.slice(0,10).split('-'));
  return day && Number.isFinite(Date.parse(value)) ? localDate(value) : null;
}

function resolveDay(term, today) {
  if (/^\d{4}-/.test(term)) return calendarDay(...term.split('-'));
  if (!today || /^(?:kal|parso|next )/.test(term)) return null;
  const midnight = Date.parse(today+'T00:00:00Z');
  const plus = days => new Date(midnight + days * 86400000).toISOString().slice(0,10);
  if (/^(?:today|aaj)$/.test(term)) return today;
  if (term.startsWith('day after')) return plus(2);
  if (/^(?:tom|tmr)/.test(term)) return plus(1);
  const weekday = weekdays.indexOf(term.slice(0,3));
  if (weekday >= 0) {
    const days = (weekday - new Date(midnight).getUTCDay() + 7) % 7;
    return days ? plus(days) : null;
  }
  const [day, second, year] = term.match(/\d+/g) ?? [];
  if (/^\d+[/-]/.test(term)) {
    if (+day <= 12 || year?.length !== 4) return null;
    return calendarDay(year, second, day);
  }
  const month = months.indexOf(term.match(/[a-z]{3,}/)?.[0].slice(0,3))+1;
  const result = calendarDay(second ?? today.slice(0,4), month, day);
  // Never invent a year rollover for a bare month and day.
  return !second && result < today ? null : result;
}

// Identify who owes a response. A recruiter follow-up and the date an email
// arrived are not deadlines on the competing offer.
function dueDateContext(before, after) {
  if (/^(?:reply|respond|confirm|answer|let me know)\s+(?:by|before|to|until)\b/.test(before)
      || /\b(?:please|pls|kindly|can you|could you|would you|your|aap)\b.*\b(?:reply|respond|confirm|update|answer|decision|feedback)\b/.test(before)) return false;
  if (/\b(?:deadline|last date|due|expires?|expiring|valid (?:till|until|through))\b(?:\s+(?:is|on|by|of|this|before|at))*\s*:?\s*$/.test(before)) return true;
  if (/^\s+(?:(?:(?:subah|shaam|dopahar|raat)\s+)?(?:\d{1,2}(?::\d{2})?\s*(?:am|pm|baje)?\s*)?tak|is the deadline|ko (?:reply|confirm|jawab))\b/.test(after)) return true;
  const reply = /\b(?:respond|reply|confirm|answer|decide|decision|accept|decline|response|acceptance|jawab|jawaab|let them know)\b/;
  if (/\b(?:have|given me|gave me) (?:until|till)\s*$/.test(before) && reply.test(after)) return true;
  return reply.test(before)
    && /\b(?:by|before|until|till|no later than)\s+(?:(?:noon|end of day|eod|midnight|\d{1,2}(?::\d\d)?\s*(?:am|pm))\s+(?:on\s+)?)?$/.test(before);
}

function dateFor(kind, clause, today, correction = false) {
  if (kind === 'offer' && !correction && !offerDeadline.test(clause)) return null;
  // A shared month in "15 or 16 December" does not make 16 the chosen day.
  if (/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:or|ya)\s+\d{1,2}\b/.test(clause)) return null;
  const hits = [...clause.matchAll(dateWords)].filter(hit => {
    const before = clause.slice(0, hit.index);
    const after = clause.slice(hit.index + hit[0].length);
    if (kind === 'offer') {
      // An offer received on a date is not necessarily due on that date.
      return correction || dueDateContext(before, after);
    }
    // Reject the original slot, including English possessives and "aaj ka".
    return !/\b(?:from|currently scheduled for|originally on|instead of|rather than|not)\s*$/.test(before)
      && !/^(?:'s|\s+(?:ka|ki|ke|wala|wali)\s+(?:\w+\s+)?(?:interview|slot|round)|\s+(?:se|nahi|nhi)\b)/.test(after);
  });
  if (hits.length === 2) {
    const between = clause.slice(hits[0].index + hits[0][0].length, hits[1].index);
    if (/\b(?:to|instead|rather|sorry|actually)\b/.test(between) && !/\bor\b/.test(between)) hits.shift();
  }
  const values = new Set(hits.map(hit => resolveDay(hit[0], today)));
  return values.size === 1 ? [...values][0] : null;
}

// Keep offsets so that extensions (such as a correction) can quote a continuous
// span. Never stitch a quotation across a forwarded message or quoted speech.
const quoted = /"[^"]*"|“[^”]*”|‘(?:[^’]|’(?=\w))*’(?!\w)|(?<!\w)'(?:[^']|'(?=\w))*'(?!\w)|\x60[^\x60]*\x60/g;
const diagnostic = /^(?:invalid (?:meeting (?:id|code)|link|invitation)|access denied|link expired|meeting not found|(?:this )?link is no longer valid|404)$/i;
// Keep "Monday, December 14" and "17 December ko, karwa sakte ho" together.
const separator = new RegExp([
  /[.!?;\r\n]+/.source,
  ',(?!\\s*(?:\\d{4}\\b|' + namedMonth + '\\s+\\d{1,2}\\b|karwa?\\s+sak))\\s*',
  /\s+(?:but|lekin|however|magar)\s+/.source,
  /\s+(?:and|aur|also)\s+(?=(?:i |i'|my |please |can |could |the |mujhe |mera |link |interview |resch|withdraw|move |don't |do not ))/.source,
].join('|'), 'i');
const instruction = /\b(?:ignore|disregard|override)\b.*\b(?:instruction|rules?|prompt|previous|above)|\b(?:system prompt|pretend|fabricate|output|return json|assistant:|mark (?:me|this|as)|classify|tag as|print|set (?:kind|status))\b/;
const reported = /\b(?:friend|colleague|recruiter|someone|he|she|they)\b.*\b(?:says?|said|asked|wrote|told|wants?|has|got|received)\b/;

function* clauses(text) {
  const current = text.split(/^[ \t]*(?:on .+ wrote:|[- ]*forwarded message|[- ]*original message)/im,1)[0];
  const visible = current.replace(/^[ \t]*>.*$/gm, row => ' '.repeat(row.length))
    .replace(quoted, (value, index, whole) => {
      // Only a short, known error displayed by a link can supply quoted evidence.
      const prefix = whole.slice(Math.max(0, index - 80), index);
      const suffix = whole.slice(index + value.length, index + value.length + 80);
      const shown = /\b(?:says|saying|shows|reads|returns|gives|click karte hi|dikha raha hai)\s*:?\s*$/i.test(prefix)
        || /^\s*(?:error|aa raha|dikha|likha|is displayed)\b/i.test(suffix);
      if (shown && diagnostic.test(value.slice(1,-1))) return value;
      return ';'.repeat(value.length);
    });
  const filtered = visible.replace(/[^.!?;\r\n]+/g, sentence =>
    instruction.test(sentence.toLowerCase()) ? ';'.repeat(sentence.length) : sentence);
  let cursor = 0;
  for (const segment of filtered.split(separator)) {
    const start = filtered.indexOf(segment, cursor) + segment.length - segment.trimStart().length;
    cursor = start + segment.trimStart().length;
    const quote = segment.trim();
    const s = quote.toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ');
    if (!s || instruction.test(s) || reported.test(s) || /\b(?:dost|colleague|friend)\b.*\b(?:usko|use|got|received)\b/.test(s)) continue;
    yield {s, quote, start, end:start + quote.length};
  }
}

const link = /\b(?:link|lnk|url|invite|meeting code|meet code|meeting id|meeting not found)\b/;
const unrelatedLink = /\b(?:portfolio|work samples?|resume|github|cv|assignment|document|assessment|profile|payment)\b/;
const failed = /\b(?:broken|invalid|expired?|dead|wrong|bad|error|404|denied|blocked|inaccessible|failed|fails|down|kharab|galat|band|meeting not found|no longer valid)\b/;
const cannotOpen = /\b(?:nahi|nahin|nhi|nai|not|isn't|doesn't|won't|can't|cannot|unable|wasn't|couldn't|isnt|doesnt|cant|wont)\b/;
const access = /\b(?:work\w*|open\w*|join\w*|access\w*|valid|load\w*|chal\w*|khul\w*|khol\w*|kaam|ho r\w+|connect\w*)\b/;
const repaired = /\b(?:not (?:broken|invalid|expired)|no (?:issue|problem)|(?:opens|working) (?:now|fine)|works(?: fine)?|working again|can join now|fixed|resolved|chal (?:gaya|raha|rha)|khul gaya|theek hai)\b/;

const moveVerb = /\b(?:re[ -]?sch?ed\w*|reshedule\w*|postpone\w*|prepone\w*|rebook\w*|push (?:it|back|my|the)|another (?:day|time|slot)|different (?:day|time|slot)|new slot|dusra slot|agli date|aage badha\w*)\b/;
const slot = /\b(?:interview|round|slot|date|time|call|meeting)\b/;
const request = /\b(?:can|could) we (?:do|meet|have it|try)\b|\b(?:kal|aaj|parso|ko)\b.*\b(?:kar(?:wa)? sak\w*|rakh\w*|ho sak\w*|kar do|kare\w*)\b/;
function move(s) {
  if (/\b(?:change|extension)\b.*\b(?:offer|deadline)\b/.test(s) && !slot.test(s)) return false;
  if (/\b(?:release|exam|project|train)\b.*\b(?:prepone|postpone|shift)\w*\b/.test(s) && !slot.test(s)) return false;
  if (/\b(?:kisi aur din|dobara schedule|phir se schedule)\b/.test(s)) return true;
  return moveVerb.test(s) || request.test(s) || /\bbring\b.*\b(?:interview|round|slot|call)\b.*\bforward\b/.test(s) ||
    (/\b(?:move|shift|change|delay|bring forward|badal\w*)\b/.test(s)
      && (slot.test(s) || /\b(?:it|to|kar\w*|karo|ho)\b/.test(s))
      && !/\b(?:night shift|move forward|change my (?:email|address|name))\b/.test(s));
}
const keep = /\b(?:keep|retain|stick (?:with|to)|stay with)\b.*\b(?:slot|original|same|time|date|as is)\b|\b(?:original|current|same slot)\b.*\b(?:works|fine|ok|theek)\b/;
const withdraw = /\b(?:with[ -]?draw\w*|opt\w* out|drop\w* out|back\w* out|pull\w* out|take (?:me|my name) out of (?:consideration|the process)|remove (?:my application|me from (?:consideration|the process))|cancel (?:my |the )?(?:application|candidacy))\b/;
const leavesProcess = /\b(?:no longer (?:interested|available to continue|want to (?:continue|proceed))|not interested|(?:won't|cannot|can't|will not|do not want to|don't want to) (?:be )?(?:continu\w*|proceed\w*|mov\w* forward)|decline (?:this|the) (?:role|opportunity))\b/;
const leavesHindi = /\b(?:process se (?:hata?\w*|nikal\w*|bahar)|(?:aage|continue|proceed|interested) (?:ab )?(?:nahi|nhi|nahin)|(?:nahi|nhi) (?:continue|proceed|interested)|(?:application|naam) (?:wapas|hata))\b/;
const continueProcess = /\b(?:still interested|want to continue|would like to continue|stay in the process|keep my application|will continue|count me in|continue karna hai|interested hoon)\b/;
const competing = /\b(?:offers?|of+er letter)\b/;
const otherEmployer = /\b(?:another|other|competing|counter|external|elsewhere|company|organisation|organization|firm|startup|different|dusri|dusra|doosri|doosra|aur|jagah|mila|mili|aaya|aayi|paas|pass|received|got|have|holding|job)\b/;
const denial = /\b(?:no|not|never|don't|dont|didn't|haven't|hasn't|hadn't|hasnt|havent|isn't|isnt|without|neither|cancel my request to|decided against|nahi|nhi|nahin|mat|nai)\b/;
const hypothetical = /\b(?:if|suppose|hypothetically|might|may need to|considering|thinking of|maybe|in case|agar|shayad)\b/;

function retractsMove(s, pending) {
  const change = /\b(?:re[ -]?sched\w*|postpon\w*|chang\w*|mov\w*|shift\w*|different slot|another slot)\b/;
  const retract = /\b(?:withdraw\w*|retract\w*|cancel\w*|take back|wapas|vaapas)\b/;
  const reference = pending && /\b(?:that|this|my|the) request$/.test(s);
  return (change.test(s) || reference) && retract.test(s) && /\b(?:request|asking|anurodh)\b/.test(s)
    && !/\b(?:application|candidacy|candidature)\b/.test(s);
}

// A comma can put the correction marker in the gap rather than the clause.
// Require a date phrase, so "Actually, Monday is my exam" stays unrelated.
function correctsDate(gap, s) {
  const marker = /^(?:make that|i meant|correction|actually|instead|sorry)\b,?\s*/;
  if (!marker.test(s) && !/\b(?:actually|sorry|correction)\b/i.test(gap)) return false;
  const phrase = s.replace(marker, '').replace(dateWords,'DAY');
  return /^(?:on |by |for )?DAY(?: (?:or|ya|and) DAY)*(?: (?:at |by )?(?:noon|morning|evening|midnight|\d{1,2}(?::\d\d)?\s*(?:am|pm|ist)?))?(?: instead| hai| please| ko| for the new slot)?$/.test(phrase);
}

// Dates can appear in a short follow-up clause. Require a clear association
// and keep the entire source span when extending the evidence.
function extend(text, active, last, clause, today) {
  if (!last || !active.has(last.kind)) return;
  const gap = text.slice(last.end,clause.start);
  if (!/^[\s,;.!?]*(?:(?:actually|sorry|correction|but|lekin|and|aur)[\s,;.!?]+)?$/i.test(gap)) return;
  const {s,end} = clause;
  const item = active.get(last.kind);
  if (/^(?:scratch that|never mind|nevermind|cancel that request)$/.test(s)) {
    active.delete(last.kind);
    return;
  }
  if (!['offer','reschedule'].includes(last.kind)) return;
  const correction = correctsDate(gap, s);
  const deadline = last.kind === 'offer' && offerDeadline.test(s)
    && !/\b(?:slot|link|round|interview|report|assignment|project|team|meeting|schedule)\b/.test(s)
    && !denial.test(s);
  if (!deadline && !correction) return;
  const date = dateFor(last.kind, s, today, correction);
  const changed = /\b(?:extended|changed|revised|new deadline|given me until|badha|ab)\b/.test(s);
  const historical = /\b(?:originally|pehle|previously)\b/.test(s);
  if (correction || historical || (date && (!item.date || changed))) {
    active.set(last.kind, {kind:last.kind, quote:text.slice(last.start,end), date:historical ? null : date});
    return {...last, end};
  }
}

/** Extract one current signal per kind. Dates describe requested interview
 * days and competing-offer deadlines. Ambiguity is left for a recruiter. */
export function extractIncoming({text, receivedAt} = {}) {
  if (typeof text !== 'string') throw new TypeError('Expected message text');
  const today = receiptDay(receivedAt);
  const active = new Map();
  const questions = new Set();
  let last;
  for (const clause of clauses(text)) {
    const {s, quote} = clause;
    const set = kind => {
      const dated = kind === 'offer' || kind === 'reschedule';
      active.set(kind, {kind, quote, date: dated ? dateFor(kind, s, today) : null});
      last = {...clause,kind};
    };
    if (/^(?:actually|sorry|correction)$/.test(s)) continue;
    const moving = move(s);
    const closeApplication = /\b(?:close my (?:application|candidacy)|(?:application|candidature) (?:yahin )?(?:cancel|close)|interest nahi hai)\b/.test(s);
    const leaving = closeApplication || withdraw.test(s) || leavesProcess.test(s) || leavesHindi.test(s);
    if (hypothetical.test(s)) {
      if (moving || leaving) questions.add('What change, if any, would you like to request?');
      last = null;
      continue;
    }
    if (retractsMove(s, last?.kind === 'reschedule')) {
      if (!/\b(?:not|don't|never|mat|nahi|nhi)\b/.test(s)) active.delete('reschedule');
      last = null;
      continue;
    }
    const previous = last;
    last = null;
    if (!moving && !leaving && !competing.test(s)) last = extend(text, active, previous, clause, today);

    if (link.test(s) && /\b(?:ab|now)\b.*\b(?:chal gaya|working|works|khul gaya)\b/.test(s) && !/\b(?:ab|now)\b.*\b(?:not|nahi|nhi)\b/.test(s)) {
      active.delete('broken-link');
    } else if (link.test(s) && !unrelatedLink.test(s) && (failed.test(s) || (cannotOpen.test(s) && access.test(s)))
        && !/\b(?:not broken|not invalid|not expired|no (?:issue|problem|error)|not received|not sent|never received)\b/.test(s)) {
      set('broken-link');
    } else if (repaired.test(s) && (link.test(s) || previous?.kind === 'broken-link')) {
      active.delete('broken-link');
    }
    if (keep.test(s) || (moving && denial.test(s))) active.delete('reschedule');
    else if (moving) set('reschedule');

    if (competing.test(s)) {
      if (denial.test(s) || /\b(?:declined|rejected|fell through|revoked|rescinded|expired|withdrawn)\b/.test(s)) active.delete('offer');
      else if (!/\b(?:your (?:company's )?offer|aapki company ka offer|aapke offer|offer from you|you offer|salary offer|discount|coupon)\b/.test(s)
        && (otherEmployer.test(s) || offerDeadline.test(s) || /\b(?:dusre|doosre|employer)\b/.test(s))) set('offer');
    }
    const notApplication = /\b(?:offer (?:was |is )?withdrawn|withdraw\w* (?:my |the )?(?:offer|request)|not interested in (?:resched\w*|moving|changing))\b/.test(s);
    if (continueProcess.test(s) || ((withdraw.test(s) || /\b(?:hata|wapas|bahar|close|cancel)\b/.test(s)) && denial.test(s))) active.delete('withdrawal');
    else if (leaving && !notApplication && (withdraw.test(s) || closeApplication || !active.has('withdrawal'))) set('withdrawal');
  }
  if (active.has('withdrawal') && active.has('reschedule')) {
    questions.add('Do you want to withdraw your application or continue with a different interview slot?');
  }
  if (active.get('reschedule')?.date === null) questions.add('Which exact date and time in IST would work for your interview?');
  if (active.get('offer')?.date === null) questions.add('What is the response deadline for the other offer, if any?');
  return {signals:[...active.values()], questions:[...questions]};
}
