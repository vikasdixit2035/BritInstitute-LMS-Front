import { useState } from 'react';
import { Named, tutor } from '../../api/aiAssistantApi';
type Source = { _id: string; title: string; kind: string };
export default function KnowledgeImport({
  batches,
  refresh,
}: {
  batches: Named[];
  refresh: () => Promise<void>;
}) {
  const [batch, select] = useState('');
  const [sources, set] = useState<Source[]>([]);
  const [message, info] = useState('');
  const [busy, wait] = useState(false);
  async function load(id: string) {
    select(id);
    set([]);
    info('');
    if (!id) return;
    wait(true);
    try {
      const rows = await tutor<Source[]>('/admin/sources/' + id);
      set(rows);
      if (!rows.length) info('No eligible stored sources.');
    } catch {
      info('Could not load sources.');
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Index approved LMS content</summary>
      <p>
        Imports curriculum titles, material descriptions or stored Foundation transcript text only. No
        links or recordings are downloaded. Check Foundation access for the target batch. New copies are
        disabled and local only.
      </p>
      <select
        aria-label="Target batch"
        disabled={busy}
        value={batch}
        onChange={(e) => load(e.target.value)}
      >
        <option value="">Choose target batch</option>
        {batches.map((b) => (
          <option key={b._id} value={b._id}>
            {b.name}
          </option>
        ))}
      </select>
      <p role="status">{busy ? 'Working…' : message}</p>
      {sources.map((s) => (
        <div key={s._id}>
          {s.kind} · {s.title}
          <button
            disabled={busy}
            onClick={async () => {
              if (!confirm('Confirm you have reviewed and approved this source for the selected batch.'))
                return;
              wait(true);
              try {
                await tutor('/admin/sources/' + batch, 'POST', {
                  approved: true,
                  source: s._id,
                  kind: s.kind,
                });
                info('Indexed. Review permissions before enabling.');
              } catch {
                info('Import failed. Check the source and indexing status.');
              } finally {
                wait(false);
                refresh().catch(() => info('Refresh to check indexing status.'));
              }
            }}
          >
            Index a copy
          </button>
        </div>
      ))}
    </details>
  );
}
