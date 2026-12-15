import { useState } from 'react';
import { Named } from '../../api/aiAssistantApi';

export function Choices({
  label,
  items,
  selected,
  onChange,
  modes,
  blocked,
}: {
  label: string;
  items: Named[];
  selected: string[];
  onChange: (v: string[]) => void;
  modes: boolean;
  blocked: boolean;
}) {
  const [query, search] = useState('');
  const matches = items.filter((v) =>
    (v.name + ' ' + v._id).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className={blocked ? 'ba-blocked' : ''}>
      <b>
        {label} · {selected.length}
      </b>
      {!modes && (
        <>
          <input
            type="search"
            aria-label={'Search ' + label}
            placeholder="Search name or ID"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div>
            {selected.map((id) => (
              <button key={id} onClick={() => onChange(selected.filter((i) => i !== id))}>
                {items.find((i) => i._id === id)?.name || id} ×
              </button>
            ))}
          </div>
        </>
      )}
      <div className={modes ? 'ba-modes' : 'ba-options'}>
        {!matches.length && 'No matches'}
        {matches.map(({ _id: id, name }) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={selected.includes(id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...selected, id] : selected.filter((i) => i !== id))
              }
            />{' '}
            {name} {!modes && id.slice(-6)}
          </label>
        ))}
      </div>
    </div>
  );
}

export type Entry = {
  createdAt: string;
  status?: string;
  errorCode?: number;
  hints?: Record<string, string>;
};
export function Quota({ entry }: { entry?: Entry }) {
  const hints = entry?.hints;
  return (
    <p>
      Groq ·{' '}
      {hints
        ? `Last reported ${new Date(entry!.createdAt).toLocaleString()} · requests left ${hints.requests ?? '—'} · tokens left ${hints.tokens ?? '—'} · resets in ${hints.resetRequests ?? '—'} / ${hints.resetTokens ?? '—'}`
        : 'No provider quota headers available'}
    </p>
  );
}
export function Changes({ changes }: { changes: object }) {
  const fields = Object.entries(changes).filter(([key]) =>
    [
      'global',
      'student',
      'output',
      'enabled',
      'share',
      'modes',
      'batches',
      'learners',
      'blocked',
      'batch',
      'course',
      'kind',
      'source',
      'id',
    ].includes(key),
  );
  const safe = fields.map(([k, v]) => [k, Array.isArray(v) ? v.length : String(v)]);
  return (
    <>
      {safe.map(([k, v]) => (
        <span key={k}>
          {k} · {String(v)}　
        </span>
      ))}
      <details>
        <summary>Technical details (list counts)</summary>
        <pre>{JSON.stringify(Object.fromEntries(safe), null, 2)}</pre>
      </details>
    </>
  );
}
