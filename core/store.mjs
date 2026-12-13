import {createHash, randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {DEMO_NOW, TIMEZONE, localDate, seedInterviews} from './fixtures.mjs';
import {assessNote, reviewNotes, evaluate, makeBrief, publicRisk} from './assessment.mjs';
import {extractIncoming} from './incoming.mjs';

export {DEMO_NOW};

function failure(status, code, message) {
  return Object.assign(new Error(message), {status, code});
}
function requiredText(value, field, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) {
    throw failure(400, 'invalid_input', 'Provide a valid ' + field + ' (up to ' + limit + ' characters).');
  }
  return value.trim();
}
function zonedInstant(value, field) {
  const match = typeof value === 'string' && value.match(/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/);
  if (!match || !Number.isFinite(Date.parse(value)) ||
      new Date(match[1] + 'T00:00:00Z').toISOString().slice(0,10) !== match[1]) {
    throw failure(400,'invalid_timestamp',field + ' must be an ISO timestamp with an explicit timezone.');
  }
  return new Date(value).toISOString();
}
const hour = 3_600_000;
const bySeverity = (a,b) => Number(b.severity === 'high') - Number(a.severity === 'high');
// Ignore invisible copy/paste artifacts while preserving language-specific joiners.
const cleanLabel = text => text.replace(/[\u00ad\u200b\u2060\ufeff]/gu,'').trim().replace(/\s+/gu,' ');
function label(value, field) {
  const text = requiredText(value,field,100);
  if (/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value) || !/[\p{L}\p{N}]/u.test(text)) {
    throw failure(400,'invalid_input','Enter a single line for ' + field + '.');
  }
  return cleanLabel(text).normalize('NFC');
}
const key = text => cleanLabel(text).normalize('NFKC').toLowerCase();
function moveSlot(item, next) {
  if (item.startsAt === next) return;
  if (item.source === 'manual') {
    (item.signals.previousStarts ??= []).push(item.startsAt);
    item.scheduleRevision = (item.scheduleRevision ?? 0) + 1;
  }
  item.startsAt = next;
}
function publicInterview({signals, ...interview}, at) {
  if (interview.source === 'manual') interview.scheduleRevision ??= 0;
  if (interview.source === 'manual' && interview.status === 'scheduled' && Date.parse(at) >= Date.parse(interview.startsAt) + hour) {
    interview.status = interview.feedback.length ? 'completed' : 'elapsed';
  }
  const feedbackAssessment = interview.feedback.map(assessNote);
  for (const panelist of interview.panelists) {
    const notes = feedbackAssessment.filter(a => a.panelist === panelist);
    if (!notes.length) continue;
    const {status, topic} = reviewNotes(notes);
    if (status === 'unassessed' || (status === 'clarify_conflict' && topic)) {
      notes.at(-1).coverage = status;
    }
  }
  return {...interview, feedbackAssessment};
}
function unpackAction(row) {
  if (!row) throw failure(404, 'action_not_found', 'Action not found.');
  const {deliveryKey, ...action} = JSON.parse(row.payload);
  return {...action, status: row.status, decidedAt: row.decided_at};
}

export function openRecruiterStore() {
  const mode = process.env.RECRUITER_MODE || 'demo';
  const file = process.env.RECRUITER_DB || (mode === 'pilot' ? '.local/pilot.sqlite' : '.local/recruiter.sqlite');
  return openStore({mode, filename: file === ':memory:' ? file : resolve(file)});
}

export function openStore({filename = ':memory:', mode = 'demo', now = mode === 'pilot' ? Date.now : DEMO_NOW} = {}) {
  if (mode !== 'demo' && mode !== 'pilot') throw failure(400,'invalid_mode','Choose demo or pilot mode.');
  const clock = () => {
    const instant = new Date(typeof now === 'function' ? now() : now);
    if (!Number.isFinite(instant.getTime())) throw failure(400, 'invalid_clock', 'Invalid clock.');
    return instant.toISOString();
  };
  const start = clock();
  if (filename !== ':memory:') mkdirSync(dirname(filename), {recursive: true});
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1), mode TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS interviews(id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, payload TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS interviews_candidate ON interviews(candidate_id);
    CREATE TABLE IF NOT EXISTS recruiter_notes(
      interview_id TEXT NOT NULL REFERENCES interviews(id), text TEXT NOT NULL, recorded_at TEXT NOT NULL,
      UNIQUE(interview_id,text)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS interviews_calendar_event ON interviews(json_extract(payload,'$.calendar.eventId'));
    CREATE TABLE IF NOT EXISTS actions(
      id TEXT PRIMARY KEY, interview_id TEXT NOT NULL REFERENCES interviews(id), kind TEXT NOT NULL,
      fingerprint TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL, decided_at TEXT
    );
    CREATE TABLE IF NOT EXISTS outbox(
      action_id TEXT PRIMARY KEY REFERENCES actions(id), recipient TEXT NOT NULL, draft TEXT NOT NULL, recorded_at TEXT NOT NULL
    );`);
  function transaction(callback, write = true) {
    db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const result = callback();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  try {
    transaction(() => {
      const saved = db.prepare('SELECT mode FROM workspace WHERE id=1').get();
      const populated = db.prepare('SELECT id FROM interviews LIMIT 1').get();
      // Databases predating workspace modes always contained the demo fixtures.
      if ((saved?.mode ?? (populated ? 'demo' : mode)) !== mode) {
        throw failure(409,'mode_conflict','This database belongs to another mode. Use a separate RECRUITER_DB.');
      }
      if (saved) return;
      db.prepare('INSERT INTO workspace(id,mode) VALUES(1,?)').run(mode);
      if (mode === 'pilot' || populated) return;
      const insert = db.prepare('INSERT INTO interviews(id,candidate_id,payload) VALUES (?,?,?)');
      for (const item of seedInterviews(start)) insert.run(item.id, item.candidateId, JSON.stringify(item));
    });
  } catch (error) {
    db.close();
    throw error;
  }
  function allInterviews() {
    return db.prepare('SELECT payload FROM interviews').all().map(row => JSON.parse(row.payload));
  }
  // Check and write inside the same BEGIN IMMEDIATE, including across connections.
  function checkSlot(item, others) {
    const startMs = Date.parse(item.startsAt);
    for (const other of others) {
      if (other.id === item.id || other.status === 'cancelled') continue;
      if (Math.abs(Date.parse(other.startsAt) - startMs) >= hour) continue;
      if (other.candidateId === item.candidateId) throw failure(409,'candidate_busy','This candidate already has an overlapping interview.');
      if (other.panelists.some(p => item.panelists.some(name => key(p) === key(name)))) {
        throw failure(409,'panelist_busy','This panelist already has an overlapping interview.');
      }
    }
  }
  function readInterview(id) {
    const row = db.prepare('SELECT payload FROM interviews WHERE id=?').get(requiredText(id, 'interview ID', 100));
    if (!row) throw failure(404,'interview_not_found','Interview not found.');
    return JSON.parse(row.payload);
  }
  function historyFor(id) {
    const rows = db.prepare('SELECT payload FROM interviews WHERE candidate_id=?').all(requiredText(id, 'candidate ID', 100));
    if (!rows.length) throw failure(404,'candidate_not_found','Candidate not found.');
    return rows.map(row => JSON.parse(row.payload)).sort((a,b) => a.startsAt.localeCompare(b.startsAt));
  }
  function findDraft(interview, kind, at) {
    const history = historyFor(interview.candidateId);
    const risk = evaluate(interview, history, at).find(r => r.kind === kind);
    if (!risk) return null;
    // Bind approval to the observed evidence, intended recipient, exact draft and current local day.
    const fingerprint = createHash('sha256').update(JSON.stringify([history, risk, localDate(at)])).digest('hex');
    return {risk, fingerprint};
  }
  function actionRow(id) {
    return db.prepare('SELECT * FROM actions WHERE id=?').get(id);
  }
  function stale(id, at) {
    db.prepare("UPDATE actions SET status='stale', decided_at=? WHERE id=? AND status='pending'").run(at, id);
  }
  function invalidateDrafts(item, at) {
    db.prepare("UPDATE actions SET status='stale',decided_at=? WHERE status='pending' AND interview_id IN (SELECT id FROM interviews WHERE candidate_id=?)")
      .run(at,item.candidateId);
  }
  function saveInterview(item, at) {
    db.prepare('UPDATE interviews SET payload=? WHERE id=?').run(JSON.stringify(item),item.id);
    invalidateDrafts(item,at);
    return publicInterview(item, at);
  }
  function stillCurrent(row, at) {
    const item = readInterview(row.interview_id);
    const proposedAt = JSON.parse(row.payload).createdAt;
    if (item.startsAt > proposedAt && item.startsAt <= at) return false;
    return findDraft(item,row.kind,at)?.fingerprint === row.fingerprint;
  }
  return {
    // Read identities without running snapshot's pending-action expiry logic.
    /** @param {{candidateId?: string, interviewId?: string}} lookup */
    bookingIdentity({candidateId, interviewId}) {
      const all = allInterviews();
      const target = all.find(item => interviewId ? item.id === interviewId : item.candidateId === candidateId);
      if (!target) return null;
      return {
        candidateId: target.candidateId, candidate: target.candidate, role: target.role,
        rosterIds: [...new Set(all.map(item => item.candidateId))],
        sameNameIds: [...new Set(all.filter(item => key(item.candidate) === key(target.candidate)).map(item => item.candidateId))],
      };
    },
    snapshot() {
      return transaction(() => {
        const at = clock();
        const all = allInterviews().sort((a,b) => a.startsAt.localeCompare(b.startsAt));
        const byCandidate = Map.groupBy(all, item => item.candidateId);
        const current = all.filter(i => i.week === 'current');
        const risks = current.flatMap(i => evaluate(i,byCandidate.get(i.candidateId),at).map(publicRisk))
          .sort(bySeverity);
        const rowsOfActions = db.prepare('SELECT * FROM actions ORDER BY rowid DESC').all();
        for (const row of rowsOfActions) {
          if (row.status === 'pending' && !stillCurrent(row,at)) {
            stale(row.id,at);
            row.status = 'stale';
            row.decided_at = at;
          }
        }
        return {mode, now: at, timezone: TIMEZONE, interviews: current.map(i => publicInterview(i,at)), risks, actions: rowsOfActions.map(unpackAction)};
      });
    },
    /** @param {{candidateId:string, candidate:string, role:string, round:string, panelist:string, startsAt:string, offerDue?:string}} input */
    createInterview(input) {
      const {candidateId, offerDue} = input;
      if (offerDue !== undefined) {
        if (typeof offerDue !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(offerDue)) {
          throw failure(400,'invalid_deadline','Use a calendar date for the offer deadline.');
        }
        zonedInstant(offerDue + 'T00:00:00Z','offer deadline');
      }
      if (typeof candidateId !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(candidateId)) {
        throw failure(400,'invalid_candidate_id','Use a candidate reference of 1–64 lowercase letters, digits or hyphens, starting with a letter or digit.');
      }
      const candidate = label(input.candidate,'candidate');
      const role = label(input.role,'role');
      const round = label(input.round,'round');
      const panelist = label(input.panelist,'panelist');
      const startsAt = zonedInstant(input.startsAt,'startsAt');
      return transaction(() => {
        const all = allInterviews();
        const existing = all.filter(i => i.candidateId === candidateId);
        if (existing.some(i => key(i.candidate) !== key(candidate) || key(i.role) !== key(role))) {
          throw failure(409,'identity_conflict','That reference belongs to a different candidate or role. Check the roster or use a new reference.');
        }
        const at = clock();
        const matches = existing.filter(i => i.source === 'manual' &&
          key(i.round) === key(round) && key(i.panelists[0]) === key(panelist));
        const same = matches.find(i => i.startsAt === startsAt && i.status !== 'cancelled');
        if (same) {
          if (same.offerDue !== offerDue) throw failure(409,'deadline_conflict','This interview already exists with a different deadline. Review the original record.');
          return publicInterview(same, at);
        }
        if (matches.some(i => i.signals.originalStart === startsAt || i.startsAt === startsAt ||
            i.signals.previousStarts?.includes(startsAt))) {
          throw failure(409,'stale_interview','This booking was moved or cancelled. Check the roster before booking a different time.');
        }
        const item = {id: 'i-' + randomUUID(), candidateId, candidate: existing[0]?.candidate ?? candidate,
          role: existing[0]?.role ?? role, round, panelists:[panelist], startsAt, source:'manual',
          status:'scheduled', week:'current', feedback:[], signals:{originalStart:startsAt},
          ...(offerDue && {offerDue})};
        checkSlot(item,all);
        db.prepare('INSERT INTO interviews(id,candidate_id,payload) VALUES(?,?,?)')
          .run(item.id,candidateId,JSON.stringify(item));
        invalidateDrafts(item,at);
        return publicInterview(item, at);
      });
    },
    /** @param {{interviewId:string, expectedStart:string, expectedRevision?:number, startsAt?:string, status?:string}} input */
    changeInterview({interviewId,expectedStart,expectedRevision,startsAt,status}) {
      if (expectedRevision !== undefined && (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)) {
        throw failure(400,'invalid_revision','Expected revision must be a non-negative integer.');
      }
      if ((status !== undefined && status !== 'cancelled') || (startsAt === undefined) !== (status === 'cancelled')) {
        throw failure(400,'invalid_change','Choose either a new start time or cancellation.');
      }
      const expected = zonedInstant(expectedStart,'expectedStart');
      const next = startsAt === undefined ? null : zonedInstant(startsAt,'startsAt');
      return transaction(() => {
        const item = readInterview(interviewId);
        const at = clock();
        if (item.source !== 'manual' || item.calendar || item.startsAt <= at || item.feedback.length) {
          throw failure(409,'locked_interview','Only future, manually entered interviews can be changed here.');
        }
        // A time alone is ambiguous if this booking has already left and returned to it.
        const revisited = item.signals.previousStarts?.includes(expected) ||
          (item.scheduleRevision > 0 && item.signals.originalStart === expected);
        if (item.startsAt !== expected || item.status === 'cancelled' ||
            ((expectedRevision !== undefined || revisited) && expectedRevision !== (item.scheduleRevision ?? 0))) {
          throw failure(409,'stale_interview','This interview has changed. Refresh the roster before retrying.');
        }
        if (next) {
          if (next <= at) throw failure(409,'past_slot','Choose a time in the future.');
          if (item.startsAt === next) return publicInterview(item,at);
          moveSlot(item,next);
          checkSlot(item,allInterviews());
        } else item.status = 'cancelled';
        return saveInterview(item,at);
      });
    },
    recordIncoming({interviewId, candidateId, text, receivedAt}) {
      requiredText(text,'candidate message',4000);
      const received = zonedInstant(receivedAt,'Message receipt');
      const review = extractIncoming({text,receivedAt:received});
      return transaction(() => {
        const item = readInterview(interviewId);
        const at = clock();
        if (item.candidateId !== candidateId || item.week !== 'current' || item.status === 'cancelled')
          throw failure(409,'wrong_round','Check the candidate and choose an active round.');
        if (received > at) throw failure(400,'future_receipt','Receipt time cannot be after the tracker clock.');
        const records = item.signals.incoming ??= {};
        const updated = [];
        for (const signal of review.signals) {
          const prior = records[signal.kind];
          if (prior?.received === received && prior.quote === signal.quote && prior.date === signal.date) continue;
          if (prior && received < prior.received)
            throw failure(409,'old_message','Newer evidence is already recorded. Check the receipt time.');
          if (prior && received === prior.received)
            throw failure(409,'same_time','Different evidence has this receipt time. Verify which message came later.');
          records[signal.kind] = {...signal,received,version:randomUUID()};
          updated.push(signal.kind);
        }
        if (updated.length) saveInterview(item,at);
        return {...review, updated};
      });
    },
    resolveIncoming({interviewId,kind,version}) {
      return transaction(() => {
        const item = readInterview(interviewId);
        const at = clock();
        const risk = evaluate(item,historyFor(item.candidateId),at).find(r => r.kind === kind);
        if (!risk?.messageVersion || risk.messageVersion !== version)
          throw failure(409,'stale_message','The message changed. Refresh before resolving.');
        for (const record of Object.values(item.signals.incoming)) {
          if ((record.kind === 'offer') === (kind === 'offer-deadline')) record.resolved = true;
        }
        return saveInterview(item,at);
      });
    },
    // These rows are deliberately separate from interview payloads, prompts and drafts.
    addRecruiterNote({interviewId,text}) {
      const note = requiredText(text,'recruiter note',2000);
      return transaction(() => {
        const item = readInterview(interviewId);
        db.prepare('INSERT INTO recruiter_notes(interview_id,text,recorded_at) VALUES(?,?,?) ON CONFLICT(interview_id,text) DO NOTHING')
          .run(item.id,note,clock());
        const {recorded_at:at} = db.prepare('SELECT recorded_at FROM recruiter_notes WHERE interview_id=? AND text=?').get(item.id,note);
        return {interviewId:item.id,text:note,at};
      });
    },
    recruiterNotes(candidateId) {
      return db.prepare(`SELECT n.interview_id AS interviewId, n.text, n.recorded_at AS at
        FROM recruiter_notes n JOIN interviews i ON n.interview_id=i.id
        WHERE i.candidate_id=? ORDER BY n.rowid`).all(requiredText(candidateId,'candidate ID',100)).map(row=>({...row}));
    },
    brief(candidateId) {
      return transaction(() => {
        const history = historyFor(candidateId);
        const at = clock();
        const risks = history.filter(i => i.week === 'current').flatMap(i => evaluate(i,history,at));
        return makeBrief(history.map(i => publicInterview(i,at)),risks.sort(bySeverity));
      }, false);
    },
    /** @param {{interviewId: string, kind: string, scheduled?: boolean}} input */
    propose({interviewId, kind, scheduled = false}) {
      if (typeof scheduled !== 'boolean') throw failure(400,'invalid_input','Scheduled must be true or false.');
      return transaction(() => {
        const at = clock();
        const item = readInterview(interviewId);
        const candidateDraft = findDraft(item,requiredText(kind,'risk kind',80),at);
        if (!candidateDraft || item.week !== 'current') throw failure(409,'risk_unavailable','This issue no longer needs that action.');
        const {risk, fingerprint} = candidateDraft;
        const existing = db.prepare("SELECT * FROM actions WHERE interview_id=? AND kind=? AND status IN ('approved','pending','rejected') ORDER BY rowid DESC")
          .all(item.id,kind);
        for (const row of existing) {
          const action = unpackAction(row);
          // A changed confirmed calendar slot can require a new link check; unchanged reminders stay capped.
          if (row.status === 'approved' && action.recipient === risk.recipient &&
              (JSON.parse(row.payload).deliveryKey ?? null) === risk.deliveryKey) return action;
          // Re-evaluate at the original clock: only a change in source evidence should reopen a scheduled rejection.
          if (scheduled && row.status === 'rejected' && findDraft(item,kind,action.createdAt)?.fingerprint === row.fingerprint) return action;
          if (row.status === 'pending' && row.fingerprint === fingerprint && stillCurrent(row,at)) return action;
          if (row.status === 'pending') stale(row.id,at);
        }
        const action = {id: randomUUID(), interviewId: item.id, candidateId: item.candidateId, kind,
          title: risk.title, recipient: risk.recipient, draft: risk.draft, deliveryKey:risk.deliveryKey, createdAt: at};
        db.prepare("INSERT INTO actions(id,interview_id,kind,fingerprint,payload,status) VALUES(?,?,?,?,?,'pending')")
          .run(action.id,item.id,kind,fingerprint,JSON.stringify(action));
        return unpackAction(actionRow(action.id));
      });
    },
    decide({actionId, approve} = {}) {
      if (typeof approve !== 'boolean') throw failure(400,'invalid_input','Approval must be true or false.');
      const action = transaction(() => {
        const at = clock();
        const row = actionRow(requiredText(actionId,'action ID',100));
        const previous = unpackAction(row);
        const status = approve ? 'approved' : 'rejected';
        if (row.status === status || row.status === 'stale') return previous;
        if (row.status !== 'pending') throw failure(409,'already_decided','The recorded decision cannot be changed.');
        if (approve && !stillCurrent(row,at)) {
          stale(row.id,at);
        } else {
          if (approve) db.prepare('INSERT INTO outbox(action_id,recipient,draft,recorded_at) VALUES(?,?,?,?)')
            .run(row.id,previous.recipient,previous.draft,at);
          db.prepare('UPDATE actions SET status=?, decided_at=? WHERE id=?').run(status,at,row.id);
        }
        return unpackAction(actionRow(row.id));
      });
      if (action.status === 'stale') throw failure(409,'stale_action','Evidence or timing changed. Review the current issue and prepare a new draft.');
      return action;
    },
    feedback({interviewId,panelist,text} = {}) {
      return transaction(() => {
        const at = clock();
        const item = readInterview(interviewId);
        const name = requiredText(panelist,'panelist',100);
        if (!item.panelists.includes(name)) throw failure(400,'invalid_panelist','Choose a panelist assigned to this interview.');
        const note = requiredText(text,'feedback',4000);
        if (item.status === 'cancelled') throw failure(409,'interview_cancelled','Feedback is closed for a cancelled interview.');
        if (Date.parse(item.startsAt) > Date.parse(at)) throw failure(409,'interview_upcoming','Feedback opens when the interview starts.');
        if (item.feedback.some(n => n.panelist === name && n.text === note)) return publicInterview(item,at);
        item.feedback.push({panelist: name, text: note, at});
        return saveInterview(item,at);
      });
    },
    syncCalendar({interviewId,eventId,startsAt,status,updatedAt} = {}) {
      return transaction(() => {
        const item = readInterview(interviewId);
        const event = requiredText(eventId,'calendar event ID',256);
        const startTime = zonedInstant(startsAt,'startsAt');
        const revision = zonedInstant(updatedAt,'updatedAt');
        if (!['scheduled','cancelled'].includes(status)) throw failure(400,'invalid_status','Calendar status must be scheduled or cancelled.');
        const bound = db.prepare("SELECT id FROM interviews WHERE json_extract(payload,'$.calendar.eventId')=?").get(event);
        if ((bound && bound.id !== item.id) || (item.calendar && item.calendar.eventId !== event)) {
          throw failure(409,'calendar_event_conflict','This calendar event or interview is already bound to another record.');
        }
        if (item.calendar && revision <= item.calendar.updatedAt) {
          if (revision === item.calendar.updatedAt && (status !== item.status || startTime !== item.startsAt)) {
            throw failure(409,'calendar_revision_conflict','The same calendar revision contains conflicting changes.');
          }
          return publicInterview(item,clock());
        }
        if (item.source === 'manual') {
          if ((!item.calendar && item.status === 'cancelled') ||
              (item.feedback.length && (startTime !== item.startsAt || status !== item.status))) {
            throw failure(409,'locked_interview','Review the cancellation or recorded feedback before importing this event.');
          }
          if (status === 'scheduled') checkSlot({...item, startsAt:startTime},allInterviews());
        }
        moveSlot(item,startTime);
        item.status = status;
        item.calendar = {eventId:event, updatedAt:revision};
        return saveInterview(item,clock());
      });
    },
    close() { db.close(); }
  };
}
