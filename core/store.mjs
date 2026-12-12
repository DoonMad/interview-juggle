import {createHash, randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {DEMO_NOW, TIMEZONE, localDate, seedInterviews} from './fixtures.mjs';
import {assessNote, evaluate, makeBrief, publicRisk} from './assessment.mjs';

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
function publicInterview({signals, ...interview}) {
  return {...interview, feedbackAssessment: interview.feedback.map(assessNote)};
}
function unpackAction(row) {
  if (!row) throw failure(404, 'action_not_found', 'Action not found.');
  const {deliveryKey, ...action} = JSON.parse(row.payload);
  return {...action, status: row.status, decidedAt: row.decided_at};
}

export function openStore({filename = ':memory:', now = DEMO_NOW} = {}) {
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
    CREATE TABLE IF NOT EXISTS interviews(id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, payload TEXT NOT NULL);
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
  transaction(() => {
    if (db.prepare('SELECT id FROM interviews LIMIT 1').get()) return;
    const insert = db.prepare('INSERT INTO interviews(id,candidate_id,payload) VALUES (?,?,?)');
    for (const item of seedInterviews(start)) insert.run(item.id, item.candidateId, JSON.stringify(item));
  });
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
  function saveInterview(item, at) {
    db.prepare('UPDATE interviews SET payload=? WHERE id=?').run(JSON.stringify(item),item.id);
    db.prepare("UPDATE actions SET status='stale',decided_at=? WHERE status='pending' AND interview_id IN (SELECT id FROM interviews WHERE candidate_id=?)")
      .run(at,item.candidateId);
    return publicInterview(item);
  }
  function stillCurrent(row, at) {
    const item = readInterview(row.interview_id);
    const proposedAt = JSON.parse(row.payload).createdAt;
    if (item.startsAt > proposedAt && item.startsAt <= at) return false;
    return findDraft(item,row.kind,at)?.fingerprint === row.fingerprint;
  }
  return {
    snapshot() {
      return transaction(() => {
        const at = clock();
        const rows = db.prepare('SELECT payload FROM interviews').all();
        const all = rows.map(row => JSON.parse(row.payload)).sort((a,b) => a.startsAt.localeCompare(b.startsAt));
        const current = all.filter(i => i.week === 'current');
        const risks = current.flatMap(i => evaluate(i,all.filter(h => h.candidateId === i.candidateId),at).map(publicRisk))
          .sort((a,b) => (a.severity === 'high' ? 0 : 1) - (b.severity === 'high' ? 0 : 1));
        const rowsOfActions = db.prepare('SELECT * FROM actions ORDER BY rowid DESC').all();
        for (const row of rowsOfActions) {
          if (row.status === 'pending' && !stillCurrent(row,at)) {
            stale(row.id,at);
            row.status = 'stale';
            row.decided_at = at;
          }
        }
        return {now: at, timezone: TIMEZONE, interviews: current.map(publicInterview), risks, actions: rowsOfActions.map(unpackAction)};
      });
    },
    brief(candidateId) {
      return transaction(() => {
        const history = historyFor(candidateId);
        const at = clock();
        const risks = history.filter(i => i.week === 'current').flatMap(i => evaluate(i,history,at));
        return makeBrief(history.map(publicInterview),risks);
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
        if (item.feedback.some(n => n.panelist === name && n.text === note)) return publicInterview(item);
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
          return publicInterview(item);
        }
        item.startsAt = startTime;
        item.status = status;
        item.calendar = {eventId:event, updatedAt:revision};
        return saveInterview(item,clock());
      });
    },
    close() { db.close(); }
  };
}
