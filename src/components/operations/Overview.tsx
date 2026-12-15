import { useState, useEffect, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from '../../config/api';
import './operations.css';

export type Entry = {
  id: string;
  title: string;
  detail: string;
  category: string;
  severity: string;
  href: string;
  at?: string;
};
type Overview = {
  activities: Entry[];
  appointments: Entry[];
  classes: Entry[];
  metrics: Record<string, number>;
};
export const uk = (s?: string) =>
  s
    ? new Date(s).toLocaleString('en-GB', {
        timeZone: 'Europe/London',
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Not recorded';
export function useRecords<T>(path: string) {
  const [state, set] = useState<{ path: string; data?: T; error?: string }>({ path: '' });
  const [revision, reload] = useState(0);
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    set({ path });
    fetch(API_URL + '/operations/' + path, {
      headers: { Authorization: 'Bearer ' + localStorage.getItem('brit_token') },
      signal: abort.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok)
          throw Error(
            response.status === 403
              ? 'Access denied.'
              : response.status === 400
                ? 'Check your date range.'
                : 'Records unavailable.',
          );
        return response.json();
      })
      .then((data) => {
        if (!abort.signal.aborted) set({ path, data });
      })
      .catch((error) => {
        if (!abort.signal.aborted) set({ path, error: error.message });
      });
    return () => abort.abort();
  }, [path, revision]);
  return {
    data: state.path === path ? state.data : undefined,
    loading: state.error ? (
      <div role="alert">
        {state.error} <button onClick={() => reload((v) => v + 1)}>Retry</button>
      </div>
    ) : (
      <p role="status">Loading records…</p>
    ),
    refresh: () => reload((v) => v + 1),
  };
}
export function Entries({ rows, action }: { rows: Entry[]; action?: (row: Entry) => ReactNode }) {
  return rows.length ? (
    <ul>
      {rows.map((r) => (
        <li key={r.id}>
          <Link to={r.href}>{r.title}</Link>
          <div>{r.detail}</div>
          <small>
            {uk(r.at)} · {r.severity}
          </small>
          {action?.(r)}
        </li>
      ))}
    </ul>
  ) : (
    <p>No matching records.</p>
  );
}
export function Metrics({ values }: { values: Record<string, number | string> }) {
  return (
    <div className="bo-grid">
      {Object.entries(values).map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
export default function OverviewPanels({ superuser = false }: { superuser?: boolean }) {
  const { data, loading } = useRecords<Overview>('overview');
  if (!data) return <div className="brit-ops">{loading}</div>;
  return (
    <div className="brit-ops">
      {!superuser && (
        <section>
          <h2>Academic operations</h2>
          <Metrics values={data.metrics} />
          <div className="bo-tools">
            {[
              ['Attendance overview', '/admin/activity'],
              ['Assignments', '/admin/assignments'],
              ['Notifications', '/admin/notifications'],
            ].map(([label, path]) => (
              <Link key={path} to={path}>
                {label} →
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="bo-grid bo-columns">
        {[
          ['Upcoming live classes', data.classes, '/admin/live-classes'],
          ['Upcoming mentoring appointments', data.appointments, '/admin/appointments'],
          ['Recent administrative activities', data.activities, ''],
        ].map(([heading, rows, path]) => (
          <section key={String(heading)}>
            <h2>{String(heading)}</h2>
            <small>UK time</small>
            <Entries rows={rows as Entry[]} />
            {path && (
              <Link to={String(path)}>
                Manage {heading === 'Upcoming live classes' ? 'classes' : 'appointments'} →
              </Link>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
