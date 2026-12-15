import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Entries, Entry, useRecords } from './Overview';
export default function Notifications() {
  const { user } = useAuth();
  const key =
    'brit.operations.read.' + (user?.id || (user as { _id?: string } | null)?._id || user?.username);
  const [read, setRead] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  });
  const [warning, warn] = useState(false);
  const [search, find] = useState('');
  const [category, choose] = useState('');
  const [severity, filter] = useState('');
  const [status, select] = useState('');
  const { data, loading, refresh } = useRecords<Entry[]>('notifications');
  function save(ids: string[]) {
    setRead(ids);
    try {
      localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      warn(true);
    }
  }
  if (!data) return <div className="brit-ops">{loading}</div>;
  const rows = data.filter(
    (v) =>
      (!category || category === v.category) &&
      (!severity || severity === v.severity) &&
      (!status || read.includes(v.id) === (status === 'Read')) &&
      (v.title + ' ' + v.detail).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="brit-ops">
      <header>
        <small>{data.filter((v) => !read.includes(v.id)).length} UNREAD · UK TIME</small>
        <h1>Notification Centre</h1>
        <p>Current alerts and recent records. Read status is private to this account in this browser.</p>
        <button onClick={refresh}>Refresh</button>{' '}
        <button onClick={() => save(data.map((v) => v.id))}>Mark all as read</button>
      </header>
      <section>
        <div className="bo-tools">
          <input
            aria-label="Search notifications"
            type="search"
            value={search}
            onChange={(e) => find(e.target.value)}
            placeholder="Search alerts"
          />
          <select aria-label="Category" value={category} onChange={(e) => choose(e.target.value)}>
            <option value="">All categories</option>
            {[...new Set(data.map((r) => r.category))].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <select aria-label="Severity" value={severity} onChange={(e) => filter(e.target.value)}>
            <option value="">All severity levels</option>
            {['Info', 'Action', 'Warning'].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <select aria-label="Read status" value={status} onChange={(e) => select(e.target.value)}>
            <option value="">All statuses</option>
            <option>Unread</option>
            <option>Read</option>
          </select>
        </div>
        {warning && <p role="alert">Browser storage unavailable. Changes are temporary.</p>}
        <Entries
          rows={rows}
          action={(r) => (
            <div>
              <b>
                {r.category} · {read.includes(r.id) ? 'Read' : 'Unread'}
              </b>{' '}
              <button
                onClick={() =>
                  save(read.includes(r.id) ? read.filter((id) => id !== r.id) : [...read, r.id])
                }
              >
                {read.includes(r.id) ? 'Mark unread' : 'Mark read'}
              </button>
            </div>
          )}
        />
      </section>
    </div>
  );
}
