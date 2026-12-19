import { useEffect, useState } from 'react';
import api, { adminApi, batchApi } from '../../api';
import './LearnerManagement.css';

const base = '/superadmin/learners';
const labels = {
  full: 'Full batch access',
  recordings: 'Recorded lectures',
  live: 'Live classes',
  assignments: 'Assignments',
  materials: 'Study materials',
  resources: 'Course resources',
};
type Feature = keyof typeof labels;
type Rights = Record<Feature, boolean>;
type Batch = { _id: string; name: string; isActive: boolean; archivedAt?: string };
type Link = { id: string; name: string };
type User = {
  _id: string;
  name: string;
  username: string;
  email?: string;
  currentBatches: Link[];
  previousBatches: Link[];
};
type Class = { _id: string; topic: string; scheduledAt: string; status: string };
type Row = { liveStatus: string; recorded: boolean; creditSource: string | null };
type Member = User & Row & { version: string | null; verifiedSeconds: number };
type Detail = {
  revision: number;
  needsMigration: boolean;
  rules: Record<string, Rights>;
  membership: {
    periods: { _id: string; batch: string; joinedAt?: string; leftAt?: string; isActive: boolean }[];
    transfers: { from: Link; to: Link; transferredAt: string; actorName: string; actorId: string }[];
  };
  report: {
    summary: {
      finishedClasses: number;
      liveAttended: number;
      recordedOnlyClasses: number;
      coveredClasses: number;
    };
    classes: (Row & {
      classId: string;
      topic: string;
      batchName: string;
      scheduledAt: string;
      completed: boolean;
      recording?: { completionPercentage: number; verifiedWatchSeconds: number };
    })[];
  };
  history: {
    liveClass: string;
    manualCorrections?: {
      markedBy?: { name: string };
      markedAt: string;
      reason: string;
      status: string;
      previousLiveStatus?: string;
      previous?: { status?: string };
    }[];
  }[];
  changes: {
    revision: number;
    batch: string;
    actor?: { name: string };
    createdAt: string;
    after: Rights;
    before?: Rights;
  }[];
};
const date = (value?: string) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Europe/London',
      })
    : 'Unknown';
const status = (value: string) =>
  value === 'unresolved' ? 'Under review' : value[0].toUpperCase() + value.slice(1);
const names = (items: Link[]) => items.map((b) => b.name).join(', ');
const keys = Object.keys(labels) as Feature[];
const message = (err: unknown) =>
  (err as { response?: { data?: { message?: string } } }).response?.data?.message ||
  'Request failed. Refresh and try again.';

export default function LearnerManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [query, setQuery] = useState('');
  const [batch, setBatch] = useState('');
  const [student, setStudent] = useState('');
  const [detail, setDetail] = useState<Detail>();
  const [mode, setMode] = useState<'learners' | 'attendance'>('learners');
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let current = true;
    Promise.all([adminApi.getUsers(), api.get(base + '/batches')])
      .then(([u, b]) => {
        if (current) {
          setUsers(u.data.users);
          setBatches(b.data.batches);
          setReady(true);
        }
      })
      .catch((e) => {
        if (current) setNotice(message(e));
      });
    return () => {
      current = false;
    };
  }, [version]);
  useEffect(() => {
    if (!student) return;
    let current = true;
    api
      .get(base + '/students/' + student)
      .then((r) => {
        if (current) setDetail(r.data);
      })
      .catch((e) => {
        if (current) setNotice(message(e));
      });
    return () => {
      current = false;
    };
  }, [student, version]);
  const selected = users.find((u) => u._id === student);
  const filtered = users.filter(
    (u) =>
      (!batch || [...u.currentBatches, ...u.previousBatches].some((b) => b.id === batch)) &&
      [u.name, u.username, u.email].some((s) => s?.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const reset = () => {
    setDetail(undefined);
    setStudent('');
    setNotice('');
  };
  const save = async (question: string, action: () => Promise<{ data: { reviewPending?: boolean } }>) => {
    if (busy || !window.confirm(question)) return;
    setBusy(true);
    try {
      const result = await action();
      setNotice(result.data.reviewPending ? 'Saved. Attendance review refresh pending.' : 'Changes saved.');
      setDetail(undefined);
      setVersion((v) => v + 1);
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="brit-lm">
      <header>
        <div>
          <small>SUPER ADMIN</small>
          <h1>Learner Management</h1>
        </div>
        <button
          className="ghost"
          onClick={() => {
            setDetail(undefined);
            setVersion((v) => v + 1);
            setNotice('');
          }}
        >
          Refresh
        </button>
      </header>
      <nav>
        {(['learners', 'attendance'] as const).map((m) => (
          <button
            key={m}
            disabled={busy}
            className={mode === m ? '' : 'ghost'}
            onClick={() => {
              reset();
              setMode(m);
            }}
          >
            {m === 'learners' ? 'Learner directory' : 'Class attendance'}
          </button>
        ))}
      </nav>
      {notice && <p role="status">{notice}</p>}
      <fieldset disabled={busy}>
        {mode === 'learners' && selected ? (
          <>
            <button className="ghost" onClick={reset}>
              ← All learners
            </button>
            <h2>{selected.name}</h2>
            <p>
              @{selected.username} · {selected.email || 'No email'} · London time
            </p>
            {detail ? (
              <Profile
                key={student + version}
                user={selected}
                detail={detail}
                batches={batches}
                save={save}
              />
            ) : (
              !notice && 'Loading learner…'
            )}
          </>
        ) : (
          <>
            <div className="filters">
              {mode === 'learners' && (
                <input
                  aria-label="Search learners"
                  placeholder="Search name, username or email"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                />
              )}
              <select
                aria-label="Filter batch"
                value={batch}
                onChange={(e) => {
                  setBatch(e.target.value);
                  setPage(0);
                  setNotice('');
                }}
              >
                <option value="">
                  {mode === 'learners' ? 'All batches · current and previous' : 'Select a batch'}
                </option>
                {batches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                    {!b.isActive ? ' (inactive)' : ''}
                  </option>
                ))}
              </select>
            </div>
            {mode === 'attendance' ? (
              batch ? (
                <Roster key={batch + version} batch={batch} save={save} />
              ) : (
                <p>Choose a batch to review a class or mark attendance.</p>
              )
            ) : (
              <section>
                <h2>{ready ? filtered.length + ' learners' : 'Loading learners…'}</h2>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Learner</th>
                        <th>Current batch</th>
                        <th>Previous batches</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.slice(page * 20, page * 20 + 20).map((u) => (
                        <tr key={u._id}>
                          <td>
                            <strong>{u.name}</strong>
                            <small>
                              @{u.username} · {u.email}
                            </small>
                          </td>
                          <td>{names(u.currentBatches) || 'Not assigned'}</td>
                          <td>{names(u.previousBatches) || '—'}</td>
                          <td>
                            <button
                              onClick={() => {
                                setStudent(u._id);
                                setNotice('');
                              }}
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <footer>
                  <button disabled={!page} onClick={() => setPage(page - 1)}>
                    Previous
                  </button>{' '}
                  Page {page + 1}{' '}
                  <button disabled={(page + 1) * 20 >= filtered.length} onClick={() => setPage(page + 1)}>
                    Next
                  </button>
                </footer>
              </section>
            )}
          </>
        )}
      </fieldset>
    </main>
  );
}

type Save = (question: string, action: () => Promise<{ data: { reviewPending?: boolean } }>) => Promise<void>;
function Profile({
  user,
  detail,
  batches,
  save,
}: {
  user: User;
  detail: Detail;
  batches: Batch[];
  save: Save;
}) {
  const active = batches.filter((b) => b.isActive && !b.archivedAt);
  const current = user.currentBatches;
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [batch, setBatch] = useState(current[0]?.id || active[0]?._id || '');
  const [rights, setRights] = useState(detail.rules[batch]);
  const name = (id: string) => batches.find((b) => b._id === id)?.name || id;
  const { summary, classes } = detail.report;
  return (
    <>
      <div className="metrics">
        {[
          ['Finished classes', summary.finishedClasses],
          ['Live credits', summary.liveAttended],
          ['Recording only', summary.recordedOnlyClasses],
          ['Total covered', summary.coveredClasses],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="split">
        <section>
          <h2>Batch membership</h2>
          <p>Current · {names(current) || 'Not assigned'}</p>
          <p>Previous · {names(user.previousBatches) || 'None'}</p>
          <label>
            Action
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">Add another batch · keep memberships</option>
              {current.map((b) => (
                <option key={b.id} value={b.id}>
                  Transfer from {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Destination
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Select an active batch</option>
              {active
                .filter((b) => !current.some((c) => c.id === b._id))
                .map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            disabled={!target}
            onClick={() =>
              save(
                (source
                  ? 'Transfer ' + user.name + ' from ' + name(source) + ' to '
                  : 'Add ' + user.name + ' to ') +
                  name(target) +
                  '?',
                () =>
                  source
                    ? batchApi.transferStudent(source, user._id, target)
                    : batchApi.addStudent(target, user._id),
              )
            }
          >
            {source ? 'Transfer learner' : 'Add to batch'}
          </button>
          <details>
            <summary>Enrollment and transfer history</summary>
            {detail.membership.periods.map((p) => (
              <p key={p._id}>
                {name(p.batch)} · {date(p.joinedAt)} –{' '}
                {p.leftAt ? date(p.leftAt) : current.some((b) => b.id === p.batch) ? 'Current' : 'Unknown'}
              </p>
            ))}
            {detail.membership.transfers.map((t, i) => (
              <p key={i}>
                {t.from.name || t.from.id} → {t.to.name || t.to.id}
                <small>
                  {date(t.transferredAt)} · {t.actorName || t.actorId || 'Unknown administrator'}
                </small>
              </p>
            ))}
            {!detail.membership.periods.length && 'No enrollment dates recorded.'}
          </details>
        </section>
        <section>
          <h2>Batch permissions</h2>
          <select
            aria-label="Permission batch"
            value={batch}
            onChange={(e) => {
              setBatch(e.target.value);
              setRights(detail.rules[e.target.value]);
            }}
          >
            {active.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
          {!current.some((b) => b.id === batch) && <p>Settings apply only during active membership.</p>}
          {detail.needsMigration && (
            <p>Legacy recording protection is active. Verify migration before editing.</p>
          )}
          {rights &&
            keys.map((k) => (
              <label className="switch" key={k}>
                {labels[k]}
                <input
                  type="checkbox"
                  role="switch"
                  disabled={detail.needsMigration || (!rights.full && k !== 'full')}
                  checked={rights.full && rights[k]}
                  onChange={() => setRights({ ...rights, [k]: !rights[k] })}
                />
              </label>
            ))}
          <button
            disabled={
              !rights || detail.needsMigration || !keys.some((k) => rights[k] !== detail.rules[batch][k])
            }
            onClick={() =>
              save('Save permissions for ' + user.name + ' in ' + name(batch) + '?', () =>
                api.put(base + '/students/' + user._id + '/access/' + batch, {
                  rights,
                  revision: detail.revision,
                }),
              )
            }
          >
            Save permissions
          </button>
          <details>
            <summary>Recent access changes</summary>
            {detail.changes.map((c) => (
              <p key={c.revision}>
                {name(c.batch)} · {c.actor?.name || 'Migration'}
                <small>
                  {date(c.createdAt)} ·{' '}
                  {keys
                    .filter((k) => c.before?.[k] !== c.after[k])
                    .map((k) => labels[k] + (c.after[k] ? ' on' : ' off'))
                    .join(', ')}
                </small>
              </p>
            ))}
          </details>
        </section>
      </div>
      <section>
        <h2>Attendance across batches</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Class</th>
                <th>Batch</th>
                <th>Live</th>
                <th>Recorded</th>
                <th>Credit</th>
                <th>History</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.classId}>
                  <td>
                    {c.topic}
                    <small>{date(c.scheduledAt)}</small>
                  </td>
                  <td>{c.batchName}</td>
                  <td>{status(c.liveStatus)}</td>
                  <td>
                    {c.recorded ? 'Credited' : '—'}
                    {c.recording && (
                      <small>
                        {c.recording.completionPercentage == null
                          ? 'Coverage unknown'
                          : c.recording.completionPercentage + '%'}{' '}
                        · {c.recording.verifiedWatchSeconds}s verified
                      </small>
                    )}
                  </td>
                  <td>{c.creditSource || '—'}</td>
                  <td>
                    {detail.history
                      .find((h) => h.liveClass === c.classId)
                      ?.manualCorrections?.map((m, i) => (
                        <p key={i}>
                          {m.previousLiveStatus
                            ? status(m.previousLiveStatus)
                            : m.previous?.status || 'No stored mark'}{' '}
                          → {m.status} · {m.reason}
                          <small>
                            {date(m.markedAt)} · {m.markedBy?.name || 'Unknown'}
                          </small>
                        </p>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Use Class attendance to correct one or more learners.</p>
      </section>
    </>
  );
}

function Roster({ batch, save }: { batch: string; save: Save }) {
  const [classes, setClasses] = useState<Class[]>([]);
  const [id, setId] = useState('');
  const [rows, setRows] = useState<Member[]>([]);
  const [editable, setEditable] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [mark, setMark] = useState('present');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    api
      .get(base + '/batches/' + batch + '/classes')
      .then((r) => {
        if (current) setClasses(r.data.classes);
      })
      .catch((e) => {
        if (current) setError(message(e));
      });
    return () => {
      current = false;
    };
  }, [batch]);
  useEffect(() => {
    if (!id) return;
    let current = true;
    api
      .get(base + '/classes/' + id)
      .then((r) => {
        if (current) {
          setRows(r.data.students);
          setEditable(r.data.editable);
        }
      })
      .catch((e) => {
        if (current) setError(message(e));
      });
    return () => {
      current = false;
    };
  }, [id]);
  return (
    <section>
      <h2>Class register</h2>
      <select
        aria-label="Class"
        value={id}
        onChange={(e) => {
          setId(e.target.value);
          setRows([]);
          setSelected([]);
          setReason('');
          setEditable(false);
          setError('');
        }}
      >
        <option value="">Choose a class · London time</option>
        {classes.map((c) => (
          <option value={c._id} key={c._id}>
            {date(c.scheduledAt)} · {c.topic} · {c.status}
          </option>
        ))}
      </select>
      {error && <p role="alert">{error}</p>}
      {id && (
        <>
          <p>
            {rows.length} learners · {rows.filter((r) => r.creditSource).length} credited · {selected.length}{' '}
            selected
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Select</th>
                  <th>Learner</th>
                  <th>Live</th>
                  <th>Recorded</th>
                  <th>Credit</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <input
                        aria-label={'Select ' + r.name}
                        type="checkbox"
                        disabled={!editable}
                        checked={selected.includes(r._id)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked ? [...selected, r._id] : selected.filter((v) => v !== r._id),
                          )
                        }
                      />
                    </td>
                    <td>
                      {r.name}
                      <small>@{r.username}</small>
                    </td>
                    <td>{status(r.liveStatus)}</td>
                    <td>
                      {r.recorded ? 'Credited' : '—'} · {r.verifiedSeconds}s verified
                    </td>
                    <td>{r.creditSource || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {editable && (
            <footer>
              <select aria-label="New live status" value={mark} onChange={(e) => setMark(e.target.value)}>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
              </select>
              <input
                placeholder="Required correction reason"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <button
                disabled={!selected.length || selected.length > 100 || !reason.trim()}
                onClick={() =>
                  save(
                    'Mark ' +
                      selected.length +
                      ' learner(s) ' +
                      mark +
                      ' for ' +
                      classes.find((c) => c._id === id)?.topic +
                      '?',
                    () =>
                      api.post(base + '/classes/' + id + '/corrections', {
                        reason,
                        status: mark,
                        students: rows
                          .filter((r) => selected.includes(r._id))
                          .map((r) => ({ id: r._id, version: r.version })),
                      }),
                  )
                }
              >
                Apply correction
              </button>
            </footer>
          )}
        </>
      )}
    </section>
  );
}
