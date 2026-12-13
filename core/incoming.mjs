// This module describes candidate messages for human review. No candidate lookup,
// model call, action or dependence on the host clock.
import { localDate } from './fixtures.mjs';

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const weekdays = 'sun mon tue wed thu fri sat'.split(' ');
const dateWords = /\b(?:day after tomorrow|tomorrow|tom+or+ow|tmr[w]?|today|aaj|kal|kall|parso[n]?|next\s+(?:mon|tue|wed|thu|fri|sat|sun)\w*|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,?\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)\b/g;
const offerDeadline = /\b(?:by|until|before|due|deadline|expir\w*|valid till|respond|reply|confirm|answer|accept(?:ance)?|decide|decision|jawab|jawaab|tak|dena|last date)\b/;

function calendarDay(year, month, day) {
  const iso = [year, String(month).padStart(2,'0'), String(day).padStart(2,'0')].join('-');
  const value = Date.parse(iso+'T00:00:00Z');
  return Number.isFinite(value) && new Date(value).toISOString().slice(0,10) === iso ? iso : null;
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

function dateFor(kind, clause, today) {
  if (kind === 'offer' && !offerDeadline.test(clause)) return null;
  const hits = [...clause.matchAll(dateWords)];
  if (kind === 'reschedule' && hits.length === 2) {
    const between = clause.slice(hits[0].index+hits[0][0].length, hits[1].index);
    if (/\b(?:to|instead|se|rather|sorry|actually)\b/.test(between) && !/\bor\b/.test(between)) hits.shift();
  }
  const values = new Set(hits.map(hit => resolveDay(hit[0], today)));
  return values.size === 1 ? [...values][0] : null;
}

// Work on original spans, normalizing only a separate matching copy. Quoted
// replies and forwarded history are not new requests from this sender.
function* clauses(text) {
  const current = text.split(/^\s*(?:on .+ wrote:|[- ]*forwarded message|[- ]*original message)/im,1)[0];
  const split = /(?:[.!?;\r\n]+|,\s*(?!\d{4}\b)|\s+\b(?:but|lekin|however|magar)\b\s+|\s+(?:and|aur|also)\s+(?=(?:i |i'|my |please |can |could |the |mujhe |mera |link |interview |resch|withdraw|move |don't |do not )))/i;
  for (const line of current.split(/\r?\n/)) {
    if (/^\s*>/.test(line)) continue;
    for (const part of line.split(/"[^"]*"|“[^”]*”|‘[^’]*’|(?<!\w)'[^']*'(?!\w)|\x60[^\x60]*\x60/)) {
      for (const segment of part.split(split)) {
        const quote = segment.trim();
        const s = quote.toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ');
        if (!s || /\b(?:ignore|disregard|override)\b.*\b(?:instruction|rules?|prompt|previous|above)|\b(?:system prompt|pretend|fabricate|output|return json|assistant:|mark (?:me|this|as)|classify|tag as|print|set (?:kind|status))\b/.test(s)) continue;
        if (/\b(?:friend|colleague|recruiter|someone|he|she|they)\b.*\b(?:says?|said|asked|wrote|told|wants?|has|got|received)\b/.test(s)) continue;
        yield {s, quote};
      }
    }
  }
}

const link = /\b(?:link|lnk|url|invite|meeting code|meet code|meeting id)\b/;
const failed = /\b(?:broken|invalid|expired?|expir(?:ed|ing)|dead|wrong|bad|error|404|denied|blocked|inaccessible|failed|fails|malfunctioning|down|kharab|galat|band|nahi|nahin|nhi|nai|not|isn't|doesn't|won't|can't|cannot|unable|wasn't|couldn't|isnt|doesnt|cant|wont)\b/;
const repaired = /\b(?:not (?:broken|invalid|expired)|no (?:issue|problem)|working (?:now|fine)|works(?: fine)?|working again|can join now|fixed|resolved|chal (?:gaya|raha|rha)|khul gaya|ho gaya|theek hai)\b/;
const move = /\b(?:re[ -]?sched(?:ul|u?l|ul?l|ue?l)\w*|resched\w*|reshedule\w*|postpone\w*|prepone\w*|rebook\w*|push (?:it|back|my|the)|another (?:day|time|slot)|different (?:day|time|slot)|new slot|dusra slot|agli date|aage badha\w*)\b|\b(?:move|shift|change|delay|bring forward|badal\w*)\b.*\b(?:interview|slot|it|round|call|meeting|time|date|to|kar\w*|karo|ho)\b|\b(?:interview|slot|round|meeting|time|date)\b.*\b(?:move|shift|change|badal\w*|push)\b|\b(?:can|could) we (?:do|meet|have it|try)\b|\b(?:kal|aaj|parso|ko)\b.*\b(?:kar sak\w*|rakh\w*|ho sak\w*|kar do|kare\w*)\b/;
const keep = /\b(?:keep|retain|stick (?:with|to)|stay with)\b.*\b(?:slot|original|same|time|date|as is)\b|\b(?:original|current|same)\b.*\b(?:works|fine|ok|theek)\b/;
const exit = /\b(?:with[ -]?draw\w*|opt\w* out|drop\w* out|back\w* out|pull\w* out|remove (?:my|me)|cancel (?:my |the )?(?:application|candidacy)|no longer (?:interested|available to continue|want to (?:continue|proceed))|not interested|(?:won't|cannot|can't|will not|do not want to|don't want to) (?:be )?(?:continu\w*|proceed\w*|mov\w* forward)|decline (?:this|the) (?:role|opportunity)|process se (?:hat|nikal)|(?:aage|continue|proceed|interested) (?:ab )?(?:nahi|nhi|nahin)|(?:nahi|nhi) (?:continue|proceed|interested)|(?:application|naam) (?:wapas|hata))\b/;
const continueProcess = /\b(?:still interested|want to continue|would like to continue|keep my application|will continue|count me in|continue karna hai|interested hoon)\b/;
const competing = /\b(?:offer+s?|of+er letter)\b/;
const otherEmployer = /\b(?:another|other|competing|counter|external|elsewhere|company|organisation|organization|firm|startup|different|dusri|dusra|doosri|doosra|aur|jagah|mila|mili|aaya|aayi|paas|pass|received|got|have|holding|job)\b/;
const denial = /\b(?:no|not|never|don't|dont|didn't|haven't|isn't|isnt|without|neither|cancel my request to|decided against|nahi|nhi|nahin|mat|nai)\b/;
const hypothetical = /\b(?:if|suppose|hypothetically|might|may need to|considering|thinking of|maybe|in case|agar|shayad)\b/;

/** Extract at most one current signal per kind. A date is a requested new
 * interview day or competing-offer response deadline, never a booking. */
export function extractIncoming({text, receivedAt} = {}) {
  if (typeof text !== 'string') throw new TypeError('Expected message text');
  const today = typeof receivedAt === 'string' && /(?:Z|[+-]\d\d:\d\d)$/i.test(receivedAt)
    && Number.isFinite(Date.parse(receivedAt)) ? localDate(receivedAt) : null;
  const active = new Map();
  const questions = new Set();
  let previous;
  for (const {s, quote} of clauses(text)) {
    const set = kind => {
      const dated = kind === 'offer' || kind === 'reschedule';
      active.set(kind, {kind, quote, date: dated ? dateFor(kind, s, today) : null});
    };
    if (hypothetical.test(s)) {
      if (move.test(s) || exit.test(s)) questions.add('What change, if any, would you like to request?');
      continue;
    }
    if (link.test(s) && failed.test(s) && !/\b(?:not broken|not invalid|not expired|no (?:issue|problem)|not received|not sent|never received)\b/.test(s)) {
      set('broken-link');
    } else if (repaired.test(s) && (link.test(s) || previous === 'broken-link')) {
      active.delete('broken-link');
    }
    if (keep.test(s) || (move.test(s) && denial.test(s))) active.delete('reschedule');
    else if (move.test(s)) set('reschedule');

    if (competing.test(s)) {
      if (denial.test(s) || /\b(?:declined|rejected|fell through|revoked|rescinded|expired|withdrawn)\b/.test(s)) active.delete('offer');
      else if (!/\b(?:your offer|offer from you|you offer|salary offer|discount|coupon)\b/.test(s)
        && (otherEmployer.test(s) || offerDeadline.test(s))) set('offer');
    } else if (previous === 'offer' && offerDeadline.test(s) && !move.test(s) && !/\b(?:report|interview|assignment|project|team)\b/.test(s)) {
      const offer = active.get('offer');
      const date = dateFor('offer', s, today);
      if (date && !offer.date) {
        const start = text.indexOf(offer.quote);
        const end = text.indexOf(quote, start + offer.quote.length);
        if (end >= 0) active.set('offer', {kind:'offer', quote:text.slice(start,end+quote.length), date});
      }
    }

    const negatedExit = /\b(?:not|never|don't|dont|no|nahi|nhi|mat)\b.{0,25}\b(?:withdraw\w*|opt out|drop out)\b|\bwithdraw\w*\b.*\b(?:nahi|nhi|mat)\b/.test(s);
    if (continueProcess.test(s) || negatedExit) active.delete('withdrawal');
    else if (exit.test(s) && !/\b(?:offer (?:was |is )?withdrawn|withdraw (?:my |the )?(?:offer|request)|withdrawing (?:my |the )?request)\b/.test(s)) set('withdrawal');

    previous = [...active.values()].find(item => item.quote === quote)?.kind;
  }
  if (active.has('withdrawal') && active.has('reschedule')) {
    questions.add('Do you want to withdraw your application or continue with a different interview slot?');
  }
  if (active.get('reschedule')?.date === null) questions.add('Which exact date and time in IST would work for your interview?');
  if (active.get('offer')?.date === null) questions.add('What is the response deadline for the other offer, if any?');
  return {signals:[...active.values()], questions:[...questions]};
}
