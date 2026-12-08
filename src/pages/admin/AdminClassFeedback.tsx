import { useEffect, useState } from 'react';
import './AdminClassFeedback.css';
const base = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
type Item = {
  _id: string;
  topic: string;
  classNumber?: string | number;
  classDate?: string;
  duration?: number;
  instructor?: {
    name: string;
  };
  student?: {
    name: string;
  };
  batch?: {
    name: string;
  };
  rating: number;
  teacherRating?: number;
  practicalRating?: number;
  doubtsRating?: number;
  paceRating?: number;
  difficulties?: string;
  suggestions?: string;
  additional?: string;
  submittedAt: string;
};
const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const date = (s?: string) => s ? new Date(s).toLocaleString('en-GB', { timeZone: 'Europe/London' }) : '—';
const metrics = [['Teacher explanation', 'teacherRating'], ['Practical learning', 'practicalRating'], ['Doubt resolution', 'doubtsRating'], ['Teaching pace', 'paceRating']] as const;
export default function AdminClassFeedback() {
  const [items, setItems] = useState<Item[]>([]), [stats, setStats] = useState({ today: 0, total: 0, pending: 0, average: 0 });
  const [period, setPeriod] = useState('all'), [teacher, setTeacher] = useState(''), [batch, setBatch] = useState(''), [search, setSearch] = useState(''), [custom, setCustom] = useState(''), [error, setError] = useState(''), [page, setPage] = useState(1), [loading, setLoading] = useState(true), [selected, setSelected] = useState<Item | null>(null), [updated, setUpdated] = useState('');
  useEffect(() => {
    let active = true, busy = false; const controller = new AbortController(); const load = async () => {
      if (busy)
        return; busy = true; try {
          const r = await fetch(`${base}/class-feedback/admin/report`, { headers: { Authorization: `Bearer ${localStorage.getItem('brit_token')}` }, cache: 'no-store', signal: controller.signal });
          const d = await r.json();
          if (!r.ok || !d.success)
            throw new Error('Unable to load feedback');
          if (active) {
            setItems(d.feedback || []);
            setStats({ today: d.today || 0, total: d.total || 0, pending: d.pending || 0, average: d.average || 0 });
            setError('');
            setUpdated(new Date().toISOString());
          }
        }
      catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : 'Request failed');
      }
      finally {
        busy = false;
        if (active)
          setLoading(false);
      }
    }; void load(); const t = window.setInterval(load, 15000); return () => { active = false; controller.abort(); window.clearInterval(t); };
  }, []);
  useEffect(() => setPage(1), [period, teacher, batch, search, custom]);
  useEffect(() => {
    if (!selected)
      return; const close = (e: KeyboardEvent) => {
        if (e.key === 'Escape')
          setSelected(null);
      }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close);
  }, [selected]);
  const today = day(new Date());
  const yesterday = day(new Date(Date.parse(today + 'T12:00:00Z') - 86400000));
  const filtered = items.filter(i => (period === 'all' || day(new Date(i.submittedAt)) === (period === 'today' ? today : period === 'yesterday' ? yesterday : custom)) && (!teacher || i.instructor?.name === teacher) && (!batch || i.batch?.name === batch) && [i.student?.name, i.topic, i.classNumber, i.instructor?.name].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  const pages = Math.max(1, Math.ceil(filtered.length / 15)), current = Math.min(page, pages);
  const headers = ['Submitted (UK)', 'Class date (UK)', 'Class', 'Topic', 'Teacher', 'Batch', 'Student', 'Overall', 'Explanation', 'Practical', 'Doubts', 'Pace', 'Difficulties', 'Suggestions', 'Additional'];
  const cells = (i: Item) => [date(i.submittedAt), date(i.classDate), i.classNumber, i.topic, i.instructor?.name, i.batch?.name, i.student?.name, i.rating, i.teacherRating, i.practicalRating, i.doubtsRating, i.paceRating, i.difficulties, i.suggestions, i.additional];
  const exportCsv = () => {
    const safe = (v: unknown) => {
      let s = String(v ?? ''); if (/^[\s]*[=+@-]/.test(s))
        s = "'" + s; return '"' + s.replace(/"/g, '""') + '"';
    }; const url = URL.createObjectURL(new Blob(['\uFEFF' + [headers, ...filtered.map(cells)].map(row => row.map(safe).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'class-feedback.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const reset = () => { setPeriod('all'); setTeacher(''); setBatch(''); setSearch(''); setCustom(''); };
  return <section className="cf-dashboard">
    <header className="cf-hero">
      <div>
        <small>BRIT INSTITUTE / QUALITY ASSURANCE</small>
        <h1>Class &amp; Teacher Feedback</h1>
        <p>Monitor teaching quality and the learner experience.</p>
        <span className="cf-live">
          {updated ? '● Auto-refresh · ' + date(updated) + ' UK' : 'Connecting to feedback service'}
        </span>
      </div>
      <button onClick={exportCsv} disabled={!filtered.length}>↓ Export CSV</button>
    </header>

    <div className="cf-kpis">
      {[['Total responses', stats.total, '▤'], ["Today's feedback", stats.today, '◷'], ['Average teacher rating', stats.total ? stats.average.toFixed(1) + ' / 5' : '—', '★'], ['Pending requests', stats.pending, '◴']].map(([label, value, icon]) => <article key={label}>
        <span className="cf-kpi-icon">
          {icon}
        </span>
        <small>
          {label}
        </small>
        <strong>
          {loading ? '—' : value}
        </strong>
        <span>All batches · UK time</span>
      </article>)}
    </div>

    {error && <div className="cf-error" role="alert">
      {error}.
      {updated ? 'Showing last successful results.' : 'Waiting for data.'}
    </div>}

    <div className="cf-panel">
      <h2>Teaching performance</h2>
      <p>Average ratings for matching responses</p>
      <div className="cf-metrics">
        {metrics.map(([label, key]) => {
          const values = filtered.map(i => i[key]).filter((v): v is number => typeof v === 'number' && v >= 1 && v <= 5);
          const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
          return <div key={key}>
            <div className="cf-metric-label">
              <span>
                {label}
              </span>
              <strong>
                {values.length ? avg.toFixed(1) + ' / 5' : '—'}
              </strong>
            </div>
            <div className="cf-track">
              <div style={{ width: `${avg * 20}%` }} />
            </div>
            <small>
              {values.length} ratings
            </small>
          </div>;
        })}
      </div>
    </div>

    <div className="cf-panel">
      <h2>Student responses</h2>
      <p>Search, filter and review individual feedback.</p>
      <div className="cf-filters">
        <label>Search
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Student, topic or class" />
        </label>
        <label>Submitted date
          <select value={period} onChange={e => setPeriod(e.target.value)}>
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="custom">Specific date</option>
          </select>
        </label>
        {period === 'custom' && <label>Choose date
          <input type="date" value={custom} onChange={e => setCustom(e.target.value)} />
        </label>}
        <label>Teacher
          <select value={teacher} onChange={e => setTeacher(e.target.value)}>
            <option value="">All teachers</option>
            {Array.from(new Set(items.map(i => i.instructor?.name).filter(Boolean))).sort().map(n => <option key={n}>
              {n}
            </option>)}
          </select>
        </label>
        <label>Batch
          <select value={batch} onChange={e => setBatch(e.target.value)}>
            <option value="">All batches</option>
            {Array.from(new Set(items.map(i => i.batch?.name).filter(Boolean))).sort().map(n => <option key={n}>
              {n}
            </option>)}
          </select>
        </label>
        <button onClick={reset}>Reset filters</button>
      </div>
      <div className="cf-count">
        {filtered.length} matching responses
      </div>

      <div className="cf-table-wrap">
        <table>
          <thead>
            <tr>
              {['Student', 'Class / Topic', 'Teacher', 'Batch', 'Rating', 'Submitted (UK)', 'Details'].map(h => <th key={h}>
                {h}
              </th>)}
            </tr>
          </thead>
          <tbody>
            {filtered.slice((current - 1) * 15, current * 15).map(i => <tr key={i._id}>
              <td>
                <strong>
                  {i.student?.name || '—'}
                </strong>
              </td>
              <td>
                <strong>
                  {i.topic}
                </strong>
                <small>Class
                  {i.classNumber ?? '—'}
                </small>
              </td>
              <td>
                {i.instructor?.name || '—'}
              </td>
              <td>
                {i.batch?.name || '—'}
              </td>
              <td>
                <span className="cf-rating">★
                  {i.teacherRating ?? i.rating ?? '—'}/5
                </span>
              </td>
              <td>
                {date(i.submittedAt)}
              </td>
              <td>
                <button onClick={() => setSelected(i)}>View feedback</button>
              </td>
            </tr>)}
          </tbody>
        </table>
        {!filtered.length && <div className="cf-empty">
          <strong>
            {loading ? 'Loading feedback…' : error && !updated ? 'Feedback unavailable' : 'No matching feedback'}
          </strong>
          <p>
            {loading ? 'Please wait.' : 'Submitted responses will appear here when available.'}
          </p>
        </div>}
      </div>
      <footer className="cf-pagination">
        <span>Page
          {current} of
          {pages}
        </span>
        <button disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
        <button disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
      </footer>
    </div>

    {selected && <div className="cf-overlay" onClick={e => {
      if (e.target === e.currentTarget)
        setSelected(null);
    }}>
      <section className="cf-detail" role="dialog" aria-modal="true" aria-label="Student feedback details">
        <button className="cf-close" onClick={() => setSelected(null)} aria-label="Close feedback">×</button>
        <h2>
          {selected.topic}
        </h2>
        <p>
          {selected.student?.name || 'Student'} ·
          {selected.batch?.name || '—'}
        </p>
        <p>Teacher:
          {selected.instructor?.name || '—'} · Class
          {selected.classNumber ?? '—'}
        </p>
        <p>Class date:
          {date(selected.classDate)} ·
          {selected.duration ?? '—'} minutes
        </p>
        <p>Submitted:
          {date(selected.submittedAt)} UK
        </p>
        <div className="cf-detail-ratings">
          {[['Overall', selected.rating], ...metrics.map(([label, key]) => [label, selected[key]])].map(([label, value]) => <div key={label}>
            <span>
              {label}
            </span>
            <strong>★
              {value ?? '—'}/5
            </strong>
          </div>)}
        </div>
        {[['Difficulties', selected.difficulties], ['Teacher suggestions', selected.suggestions], ['Additional comments', selected.additional]].map(([label, value]) => <div className="cf-comment" key={label}>
          <h3>
            {label}
          </h3>
          <p>
            {value || 'No comments provided.'}
          </p>
        </div>)}
      </section>
    </div>}

  </section>;
}