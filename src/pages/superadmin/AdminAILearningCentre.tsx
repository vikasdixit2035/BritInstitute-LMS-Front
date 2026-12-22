import { Choices, Changes, Entry, Quota } from './AIControls';
import { useEffect, useState } from 'react';
import { Named, tutor, TutorSessionError, tutorPreview } from '../../api/aiAssistantApi';
import './AdminAILearningCentre.css';
import KnowledgeImport from '../../components/operations/KnowledgeImport';

type Settings = {
  enabled: boolean;
  global: number;
  student: number;
  output: number;
  modes: string[];
  batches: string[];
  learners: string[];
  blocked: string[];
  audit?: { actor: string; time: string; action: string; changes: object }[];
};
type Count = { _id: string; count: number };
type DocumentRow = {
  _id: string;
  title: string;
  kind: string;
  createdAt?: string;
  status: string;
  batch?: string;
  course?: string;
  enabled: boolean;
  share: boolean;
};
type Data = {
  settings: Settings;
  available: string[];
  students: Named[];
  batches: Named[];
  model: string;
  docs: DocumentRow[];
  verified: boolean;
  configured: boolean;
  enabled: boolean;
  quota: { remaining: number; tokens: number; minute: number; pause: number };
  votes: Count[];
  stats: {
    totals: { total: number; tokens: number; active: string[] }[];
    today: Count[];
    month: Count[];
    topic: Count[];
    status: Count[];
    batch: Count[];
    learner: Count[];
    recent: Entry[];
    errors: Entry[];
  };
};

export default function AdminAILearningCentre() {
  const [preview, setPreview] = useState(true);
  const [data, setData] = useState<Data>();
  const [form, setForm] = useState<Settings>();
  const [info, setInfo] = useState('');
  const [pending, setPending] = useState(false);
  const [tab, show] = useState(0);
  const [search, find] = useState('');
  const [filter, setFilter] = useState('All');
  async function load(reset = false) {
    setPreview(await tutorPreview());
    const result = await tutor<Data>('/admin');
    setData(result);
    setForm((previous) => (reset ? result.settings : (previous ?? result.settings)));
  }
  function fail(e: unknown) {
    if (e instanceof TutorSessionError) {
      setData(undefined);
      setForm(undefined);
    }
    setInfo(e instanceof Error ? e.message : 'Request failed.');
  }
  useEffect(() => {
    load().catch(fail);
  }, []);
  async function change(path: string, method: string, body?: unknown) {
    if (preview) return;
    setPending(true);
    setInfo('');
    try {
      await tutor('/admin' + path, method, body);

      setInfo('Saved.');
    } catch (e) {
      fail(e);
    } finally {
      await load(!path).catch(fail);
      setPending(false);
    }
  }
  if (!data || !form)
    return (
      <p>
        {info || 'Loading AI Learning Centre…'}{' '}
        {info && <button onClick={() => load(true).catch(fail)}>Retry</button>}
      </p>
    );
  const { stats, batches, students, quota } = data;
  const total = stats.totals[0];
  const name = (v: string) => [...students, ...batches].find((n) => n._id === v)?.name || v;
  function list(key: 'modes' | 'batches' | 'learners' | 'blocked', label: string, items: Named[]) {
    return (
      <Choices
        key={key}
        label={label}
        items={items}
        selected={form![key]}
        modes={key === 'modes'}
        blocked={key === 'blocked'}
        onChange={(v) => setForm({ ...form!, [key]: v })}
      />
    );
  }
  const docs = data.docs.filter(
    (d) =>
      [d.title, d.kind, name(d.batch || d.course || ''), d.status]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === 'All' ||
        [d.enabled ? 'Enabled' : 'Disabled', d.share ? 'Shared' : 'Local only'].includes(filter)),
  );
  const valid =
    [form.global, form.student, form.output].every(Number.isInteger) &&
    form.global <= 80 &&
    form.student >= 1 &&
    form.student <= form.global &&
    form.output >= 128 &&
    form.output <= 1024;
  const tabs = [
    'Overview',
    'Access Settings',
    'Learning Modes',
    'Knowledge Base',
    'Usage Analytics',
    'Audit Logs',
  ];
  const latest = stats.recent[0];
  const effective =
    !data.enabled ||
    !data.settings.enabled ||
    quota.pause > Date.now() ||
    quota.tokens >= 190000 ||
    quota.minute >= 9
      ? 0
      : Math.min(quota.remaining, data.settings.student);
  return (
    <div className="brit-ai-admin">
      <h1>AI Learning Centre</h1>
      {preview && (
        <p role="status">
          Read-only Atlas preview. Activation, chat and material changes are unavailable here.
        </p>
      )}
      <p>
        Access setting · {data.settings.enabled ? 'Enabled' : 'Disabled'} &nbsp; / &nbsp; Environment ·{' '}
        {data.enabled
          ? 'Ready'
          : data.verified
            ? 'AI_ASSISTANT_ENABLED is off'
            : 'Provider verification required'}
      </p>
      <p>
        Students need an active enrollment and an enabled, indexed lesson with a supported topic. Only
        standardized educational requests leave the LMS.
      </p>
      <p>
        Groq · {data.model} ·{' '}
        {data.verified
          ? 'Local verification recorded'
          : data.configured
            ? 'Verification pending'
            : 'Not configured'}{' '}
        · Connection and billing not checked live
      </p>
      <p>
        Latest request ·{' '}
        {latest ? latest.status + ' · ' + new Date(latest.createdAt).toLocaleString() : 'No request history'}
      </p>
      <nav aria-label="AI management">
        {tabs.map((v, i) => (
          <button key={v} aria-pressed={tab === i} onClick={() => show(i)}>
            {v}
          </button>
        ))}
      </nav>
      <p role="status">{info}</p>
      <fieldset hidden={tab !== 1 && tab !== 2} disabled={preview || pending}>
        <legend>{tabs[tab]}</legend>
        <div hidden={tab !== 1}>
          <label>
            <input
              type="checkbox"
              role="switch"
              checked={form.enabled}
              onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            />{' '}
            Enable tutor after environment verification
          </label>
          <div className="ba-grid">
            {(['global', 'student', 'output'] as const).map((k, i) => (
              <label key={k}>
                {['Global questions / 24h', 'Learner questions / 24h', 'Model output tokens'][i]}
                <input
                  type="number"
                  value={form[k] || ''}
                  min={i === 2 ? 128 : 1}
                  max={i === 2 ? 1024 : i === 1 ? form.global : 80}
                  required
                  onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
          <p>
            Empty access lists allow all active enrollments. Selected batches and individuals are combined.
            Blocks take priority.{' '}
          </p>
          <p>
            Backend caps · 80 questions per rolling day across all learners, individual limit up to the global
            limit, 128–1,024 output tokens. 9 requests and 7,600 tokens per minute, 190,000 tokens per day.
            Raising LMS limits cannot increase Groq quota.
          </p>
          <Quota entry={latest} />
          <p>
            Global questions left · {quota.remaining}. Current upper bound per eligible learner · {effective}.
            Learners get the smaller of their remaining limit and this balance, subject to provider, token and
            rate limits.
          </p>
          <div className="ba-grid">
            {list('batches', 'Allowed batches', batches)}
            {list('learners', 'Allowed learners', students)}
            {list('blocked', 'Blocked learners', students)}
          </div>
        </div>
        <div hidden={tab !== 2}>
          {' '}
          {list(
            'modes',
            'Available modes',
            data.available.map((name) => ({ _id: name, name })),
          )}
        </div>
        {!valid && <p role="alert">Check the access limits. Use whole numbers within the backend caps.</p>}
        <button disabled={!valid} onClick={() => change('', 'PUT', form)}>
          Save settings
        </button>{' '}
        <small>Saves both access and learning modes.</small>
      </fieldset>
      <fieldset hidden={tab !== 3} disabled={preview || pending}>
        <legend>Knowledge base</legend>
        <KnowledgeImport batches={batches} refresh={() => load()} />
        <p>
          Upload approved UTF-8 text or a searchable PDF (first 100 pages, up to 3 MB). Put transcript
          timestamps and text on the same line. New documents start disabled and local only. Course access
          includes all enrolled batches.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const input = new FormData(e.currentTarget);
            const [key, value] = String(input.get('scope')).split('/');
            const file = input.get('file') as File;
            if (file.size > 3000000 || !file.size) return setInfo('Select a file up to 3 MB.');
            try {
              let content = '';
              if (input.get('kind') === 'PDF') {
                const bytes = new Uint8Array(await file.arrayBuffer());
                for (let i = 0; i < bytes.length; i += 8192)
                  content += String.fromCharCode(...bytes.slice(i, i + 8192));
                content = btoa(content);
              } else content = await file.text();
              await change('/docs', 'POST', {
                [key]: value,
                title: input.get('title'),
                kind: input.get('kind'),
                data: content,
              });
            } catch (err) {
              fail(err);
            }
          }}
        >
          <input name="title" required maxLength={120} placeholder="Source title" />
          <select name="scope" required aria-label="Scope">
            {batches.map((v) => (
              <option key={v._id} value={'batch/' + v._id}>
                Batch · {v.name}
              </option>
            ))}
            {[...new Set(batches.map((v) => v.course))].map((v) => (
              <option key={v} value={'course/' + v}>
                Course · {v}
              </option>
            ))}
          </select>
          <select name="kind" aria-label="Document type">
            {['Notes', 'Curriculum', 'PDF', 'Material', 'Assignment', 'Transcript'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <input type="file" required name="file" accept=".txt,.md,.srt,.vtt,.pdf" />
          <button>Upload and index</button>
        </form>
        <h3>Indexed sources · {docs.length}</h3>
        <input
          type="search"
          placeholder="Search documents"
          aria-label="Search documents"
          onChange={(e) => find(e.target.value)}
        />
        <select aria-label="Filter documents" onChange={(e) => setFilter(e.target.value)}>
          {['All', 'Enabled', 'Disabled', 'Shared', 'Local only'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {!docs.length && <p>No matching documents</p>}
        {docs.map((d) => (
          <div className="ba-doc" key={d._id}>
            <b>{d.title}</b> · {name(d.batch || d.course || '')} · {d.kind} · {d.status} ·{' '}
            {d.enabled ? 'Enabled' : 'Disabled'} · {d.share ? 'Groq approved' : 'Local only'}{' '}
            {d.createdAt && new Date(d.createdAt).toLocaleDateString()}
            <br />
            {d.status === 'Indexed' && (
              <>
                <button
                  onClick={() => change('/docs/' + d._id, 'PUT', { enabled: !d.enabled, share: !!d.share })}
                >
                  {d.enabled ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={() => {
                    if (
                      d.share ||
                      confirm(
                        'Allow a public topic label from this document as an optional Groq reference? Document text stays local.',
                      )
                    )
                      change('/docs/' + d._id, 'PUT', { enabled: d.enabled, share: !d.share });
                  }}
                >
                  {d.share ? 'Return to local only' : 'Approve Groq sharing'}
                </button>
              </>
            )}
            <button onClick={() => confirm('Remove indexed document?') && change('/docs/' + d._id, 'DELETE')}>
              Remove
            </button>
          </div>
        ))}
      </fieldset>
      <fieldset hidden={tab !== 0 && tab !== 4}>
        <legend>Usage · UTC · rolling year</legend>
        <button onClick={() => load().catch(fail)}>Refresh</button>
        <div className="ba-grid ba-metrics">
          {Object.entries({
            Tutor: preview
              ? 'Read-only preview'
              : data.enabled && data.settings.enabled
                ? 'Enabled'
                : 'Disabled',
            'Max left per eligible learner': effective,
            'Global / 24h': data.settings.global,
            'Individual / 24h': data.settings.student,
            Successful: stats.status.find((v) => v._id === 'Success')?.count,
            Failed: stats.status.find((v) => v._id === 'Failed')?.count,
            Questions: total?.total,
            Today: stats.today[0]?.count,
            'This month': stats.month[0]?.count,
            'Active learners': total?.active.length,
            'Reported tokens': total?.tokens,
            'Local questions left': quota.remaining,
            'Reserved and used tokens / 24h': quota.tokens,
            'Requests / minute': quota.minute,
          }).map(([label, value]) => (
            <div key={label}>
              {label}
              <h2>{value ?? 0}</h2>
            </div>
          ))}
        </div>
        {quota.pause > Date.now() && <p>Paused until {new Date(quota.pause).toISOString()}</p>}
        <div className="ba-grid">
          {tab === 4 &&
            (['status', 'topic', 'batch', 'learner'] as const).map((k) => (
              <div key={k}>
                <b>By {k}</b>
                {!stats[k].length && <p>No activity</p>}
                {stats[k].map((v) => (
                  <p key={v._id}>
                    {name(v._id)} · {v.count}
                    <br />
                    <meter min={0} max={total?.total || 1} value={v.count} />
                  </p>
                ))}
              </div>
            ))}
          <div>
            <b>Feedback on retained chats</b>
            {!data.votes.length && <p>No feedback yet</p>}
            {data.votes.map((v) => (
              <p key={String(v._id)}>
                {v._id ? 'Helpful' : 'Not Helpful'} · {v.count}
              </p>
            ))}
          </div>
        </div>
        {tab === 4 && (
          <table className="ba-summary">
            <caption>Question totals · UTC</caption>
            <thead>
              <tr>
                <th>Today</th>
                <th>This month</th>
                <th>Retained year</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{stats.today[0]?.count ?? 0}</td>
                <td>{stats.month[0]?.count ?? 0}</td>
                <td>{total?.total ?? 0}</td>
              </tr>
            </tbody>
          </table>
        )}
        <Quota entry={latest} />
      </fieldset>
      <fieldset hidden={tab !== 5}>
        <legend>Audit logs</legend>
        <h3>Latest request</h3>
        {latest ? new Date(latest.createdAt).toLocaleString() + ' · ' + latest.status : 'No requests'}
        <Quota entry={latest} />
        <h3>Recent failures</h3>
        {!stats.errors.length && 'No failures'}
        {stats.errors.map((e, i) => (
          <p key={i}>
            {new Date(e.createdAt).toLocaleString()} · Failed ({e.errorCode}) ·{' '}
            {e.errorCode === 429
              ? 'Rate or quota limit'
              : e.errorCode === 408
                ? 'Interrupted or timed out'
                : 'Request unsuccessful'}
          </p>
        ))}
        <h3>Administrative changes</h3>
        {!form.audit?.length && 'No changes recorded'}
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Administrator ID</th>
              <th>Action</th>
              <th>Settings</th>
            </tr>
          </thead>
          <tbody>
            {form.audit
              ?.slice()
              .reverse()
              .map((v, i) => (
                <tr key={i}>
                  <td>{new Date(v.time).toLocaleString()}</td>
                  <td>{v.actor}</td>
                  <td>{v.action}</td>
                  <td>
                    <Changes changes={v.changes} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </fieldset>
    </div>
  );
}
