import { FormEvent, useEffect, useState } from 'react';
import { superAdminApi } from '../../api';
import { classLabel } from '../../utils/attendance';
import { formatUkDateTime } from '../../utils/ukTime';

interface QueueClass { id: string; batch: string; classNumber: string; topic: string; scheduledAt: string; reason: string }
interface LearnerCase { id: string; name: string; email?: string; reason: string; storedStatus?: string; storedSource?: string; possibleSeconds?: number }
interface CaseDetails {
  cases: LearnerCase[];
  participants: { name: string; reason: string }[];
  auditTrail: { learner: string; studentId: string; status: string; markedAt: string; markedBy: string; reason: string; evidence?: string }[];
}
interface Queue { classes: QueueClass[]; batches: { _id: string; name: string }[]; total: number }
interface Decision { status: string; reason: string; evidence: string }

const describe = (reason: string) => reason.replace(/_/g, ' ');
const blankDecision = { status: '', reason: '', evidence: '' };

export default function AttendanceReconciliation() {
  const [queue, setQueue] = useState<Queue>();
  const [batch, setBatch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<QueueClass>();
  const [details, setDetails] = useState<CaseDetails>();
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void superAdminApi.getAttendanceReconciliation({ page, batch }, controller.signal).then(({ data }) => {
      if (controller.signal.aborted) return;
      setQueue(data);
      setPage(Math.min(page, Math.max(1, Math.ceil(data.total / 25))));
    }).catch(() => {
      if (!controller.signal.aborted) setError('Unable to load the reconciliation queue.');
    });
    return () => controller.abort();
  }, [page, batch, revision]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    void superAdminApi.getAttendanceCases(selected.id, controller.signal).then(({ data }) => {
      if (!controller.signal.aborted) setDetails(data);
    }).catch((requestError: { response?: { status?: number } }) => {
      if (controller.signal.aborted) return;
      if (requestError.response?.status === 404) {
        setSelected(undefined);
        setDetails(undefined);
      } else setError('Unable to load learner cases.');
    });
    return () => controller.abort();
  }, [selected, revision]);

  const openClass = (cls: QueueClass) => {
    setDetails(undefined);
    setDecisions({});
    setError('');
    setNotice('');
    setSelected(cls);
  };

  const updateDecision = (studentId: string, field: keyof Decision, value: string) =>
    setDecisions(previous => ({ ...previous, [studentId]: { ...(previous[studentId] ?? blankDecision), [field]: value } }));

  const selectedDecisions = (details?.cases ?? []).flatMap(row => {
    const decision = decisions[row.id];
    return decision?.status ? [{ ...decision, studentId: row.id }] : [];
  });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || busy || !selectedDecisions.length || selectedDecisions.length > 100 ||
        selectedDecisions.some(row => !row.reason.trim() || !row.evidence.trim())) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { data } = await superAdminApi.reconcileAttendance(selected.id, selectedDecisions);
      const outcomes = data.outcomes as { studentId: string; saved: boolean; reason?: string }[];
      const saved = new Set(outcomes.filter(result => result.saved).map(result => result.studentId));
      setDecisions(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !saved.has(id))));
      setNotice(`${saved.size} saved.`);
      const failures = outcomes.filter(result => !result.saved).map(result =>
        `${details?.cases.find(row => row.id === result.studentId)?.name ?? 'Learner'} (${describe(result.reason ?? 'write_failed')})`);
      if (failures.length) setError(`Review these decisions before retrying: ${failures.join(', ')}.`);
      setRevision(value => value + 1);
    } catch {
      setError('Unable to save attendance decisions. Refresh the queue to check the latest records.');
    } finally {
      setBusy(false);
    }
  };

  const retryReport = async () => {
    if (!selected || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await superAdminApi.retryZoomAttendance(selected.id);
      setNotice('One Zoom report check is queued.');
    } catch {
      setError('Unable to queue a report check. The class may already be processing or resolved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h1>Attendance Reconciliation</h1>
      <p>Review ended classes with outstanding live attendance. Save an individual decision or several decisions backed by learner-specific evidence.</p>
      <div className="form-group">
        <label>Batch
          <select className="form-control" value={batch} disabled={busy}
            onChange={event => { setBatch(event.target.value); setPage(1); setSelected(undefined); setError(''); }}>
            <option value="">All batches</option>
            {queue?.batches.map(row => <option value={row._id} key={row._id}>{row.name}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!queue && !error && <p role="status">Loading classes…</p>}
      {queue?.total === 0 && <p>No classes in the reconciliation queue.</p>}
      {!!queue?.classes.length && (
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Class</th><th>Batch</th><th>Date (UK)</th><th>Reason</th><th>Review</th></tr></thead>
            <tbody>{queue.classes.map(cls => (
              <tr key={cls.id}>
                <th scope="row">{classLabel(cls.classNumber)} · {cls.topic}</th>
                <td>{queue.batches.find(row => row._id === cls.batch)?.name ?? 'Unknown batch'}</td>
                <td>{formatUkDateTime(cls.scheduledAt)}</td><td>{describe(cls.reason)}</td>
                <td><button type="button" className="btn btn-secondary btn-sm" disabled={busy}
                  onClick={() => openClass(cls)}>Review learners</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {!!queue && queue.total > 25 && (
        <nav aria-label="Reconciliation pages">
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy || page === 1}
            onClick={() => setPage(page - 1)}>Previous</button>
          <span> Page {page} of {Math.ceil(queue.total / 25)} </span>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy || page * 25 >= queue.total}
            onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
      {selected && (
        <section aria-label="Learner reconciliation cases">
          <h2>{classLabel(selected.classNumber)} · {selected.topic}</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void retryReport()} disabled={busy}>
            Check Zoom report again
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
            onClick={() => { setError(''); setRevision(value => value + 1); }}>Refresh cases</button>
          {!details && !error && <p role="status">Loading learner cases…</p>}
          {!!details?.participants.length && <details>
            <summary>Unmatched participant evidence</summary>
            <ul>{details.participants.map(row => <li key={`${row.name}-${row.reason}`}>{row.name} · {describe(row.reason)}</li>)}</ul>
          </details>}
          {!!details?.auditTrail.length && <details>
            <summary>Saved attendance decisions</summary>
            <div className="table-wrapper">
              <table>
                <thead><tr><th>Learner</th><th>Decision</th><th>Verified (UK)</th><th>Staff ID</th><th>Reason</th><th>Evidence</th></tr></thead>
                <tbody>{details.auditTrail.map(row => (
                  <tr key={`${row.studentId}-${row.markedAt}`}>
                    <th scope="row">{row.learner}</th><td>{row.status === 'present' ? 'Present' : 'Absent'}</td>
                    <td>{formatUkDateTime(row.markedAt)}</td><td>{row.markedBy}</td>
                    <td>{row.reason}</td><td>{row.evidence ?? '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </details>}
          {details?.cases.length === 0 && <p>All learner results for this class have been verified.</p>}
          {!!details?.cases.length && (
            <form onSubmit={event => void save(event)}>
              <div className="table-wrapper">
                <table>
                  <thead><tr><th>Learner</th><th>Reason and stored evidence</th><th>Decision</th><th>Correction reason</th><th>Evidence reference</th></tr></thead>
                  <tbody>{details.cases.map(row => {
                    const decision = decisions[row.id] ?? blankDecision;
                    return (
                      <tr key={row.id}>
                        <th scope="row">{row.name}<br /><small>{row.email}</small></th>
                        <td>{describe(row.reason)}{row.storedStatus && <div>Stored {row.storedStatus} · {row.storedSource ?? 'source unknown'}</div>}
                          {row.possibleSeconds !== undefined && <div>Possible participation in the report: up to {Math.round(row.possibleSeconds)} seconds</div>}
                        </td>
                        <td><select className="form-control" aria-label={`Decision for ${row.name}`} value={decision.status} disabled={busy}
                          onChange={event => updateDecision(row.id, 'status', event.target.value)}>
                          <option value="">Leave for review</option><option value="present">Present</option><option value="absent">Absent</option>
                        </select></td>
                        <td><input className="form-control" aria-label={`Reason for ${row.name}`} value={decision.reason} maxLength={500}
                          disabled={busy || !decision.status} required={!!decision.status}
                          onChange={event => updateDecision(row.id, 'reason', event.target.value)} /></td>
                        <td><input className="form-control" aria-label={`Evidence for ${row.name}`} value={decision.evidence} maxLength={500}
                          disabled={busy || !decision.status} required={!!decision.status}
                          onChange={event => updateDecision(row.id, 'evidence', event.target.value)} /></td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
              <button className="btn btn-primary" type="submit" disabled={busy || !selectedDecisions.length || selectedDecisions.length > 100}>
                Save {selectedDecisions.length || ''} {selectedDecisions.length === 1 ? 'decision' : 'decisions'}
              </button>
              {selectedDecisions.length > 100 && <p>Save up to 100 decisions at a time.</p>}
            </form>
          )}
        </section>
      )}
    </section>
  );
}
