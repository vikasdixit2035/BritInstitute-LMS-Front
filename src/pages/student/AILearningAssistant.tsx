import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../../components/BrandLogo';
import { tutor, Dashboard, Chat, Source, Turn } from '../../api/aiAssistantApi';
import './AILearningAssistant.css';

import Answer from './TutorAnswer';

export default function AILearningAssistant() {
  const [state, setState] = useState<Dashboard>();
  const [chat, setChat] = useState<Chat>();
  const [batch, setBatch] = useState('');
  const [mode, setMode] = useState('');
  const [query, setQuery] = useState('');
  const [question, setQuestion] = useState('');
  const [notice, setNotice] = useState('');
  const [sources, setSources] = useState<Source[]>([]);
  const [consent, setConsent] = useState(false);
  const [includeContext, setIncludeContext] = useState(false);
  const [includeSources, setIncludeSources] = useState(false);
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController>();
  const follow = useRef(true);
  const [away, setAway] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  async function refresh() {
    const data = await tutor<Dashboard>('/');
    setState(data);
    setBatch((old) => (data.batches.some((v) => v._id === old) ? old : data.batches[0]?._id || ''));
    setMode((old) => (data.modes.includes(old) ? old : data.modes[0] || ''));
  }
  function report(err: unknown) {
    setNotice(
      err instanceof Error && err.name === 'AbortError'
        ? 'Request stopped. Reserved usage may still count.'
        : err instanceof Error
          ? err.message
          : 'Unable to connect.',
    );
  }
  useEffect(() => {
    refresh().catch(report);
    return () => controller.current?.abort();
  }, []);
  useEffect(() => {
    if (follow.current) bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [chat?._id, chat?.turns.length, busy]);
  function open(value?: Chat) {
    follow.current = true;
    setAway(false);
    setChat(value);
    setConsent(false);
    setIncludeContext(false);
    setIncludeSources(false);
    setSources([]);
    setNotice('');
    setQuestion('');
    if (value) setBatch(value.batch);
  }
  async function send() {
    if (
      !state?.enabled ||
      !state.remaining ||
      !mode ||
      busy ||
      controller.current ||
      !question.trim() ||
      !consent
    )
      return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setNotice('');
    setSources([]);
    try {
      const result = await tutor<{ chat: Chat; local: Source[] }>(
        '/ask',
        'POST',
        {
          question,
          mode,
          batch,
          chat: chat?._id,
          requestId: crypto.randomUUID(),
          consent,
          includeContext,
          includeSources,
        },
        current.signal,
      );
      setChat(result.chat);
      setIncludeSources(false);
      setIncludeContext(false);
      setSources(result.local);
      setQuestion('');
    } catch (e) {
      report(e);
    } finally {
      controller.current = undefined;
      setBusy(false);
      refresh().catch(report);
    }
  }
  async function rate(turn: Turn, feedback: boolean) {
    if (!chat) return;
    await tutor('/chat/' + chat._id, 'PUT', { turn: turn._id, feedback });
    setChat((old) =>
      old ? { ...old, turns: old.turns.map((t) => (t._id === turn._id ? { ...t, feedback } : t)) } : old,
    );
  }
  return (
    <main className="brit-tutor">
      <aside>
        <BrandLogo subtitle="Learning Studio" />
        <Link to="/dashboard">← Student Dashboard</Link>
        <button disabled={busy} onClick={() => open()}>
          ＋ New chat
        </button>
        <details open={window.innerWidth > 760}>
          <summary>Conversation history</summary>
          <input
            type="search"
            aria-label="Search history"
            placeholder="Search conversations"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="bt-history">
            {state &&
              !state.history.some((h) => h.title.toLowerCase().includes(query.toLowerCase())) && (
                <p>{query ? 'No matching conversations' : 'No saved conversations'}</p>
              )}
            {state?.history
              .filter((h) => h.title.toLowerCase().includes(query.toLowerCase()))
              .map((h) => (
                <div key={h._id}>
                  <button
                    disabled={busy}
                    aria-pressed={h._id === chat?._id}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        open(await tutor<Chat>('/chat/' + h._id));
                      } catch (e) {
                        report(e);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {h.title}
                  </button>
                  <button
                    disabled={busy}
                    aria-label={'Delete ' + h.title}
                    onClick={async () => {
                      if (!confirm('Delete this conversation?')) return;
                      try {
                        await tutor('/chat/' + h._id, 'DELETE');
                        if (chat?._id === h._id) open();
                        await refresh();
                      } catch (e) {
                        report(e);
                      }
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
          </div>
        </details>
      </aside>
      <section>
        <header>
          <div>
            <h1>Brit AI Tutor</h1>Your Personal AI Learning Companion
          </div>
          {state && (
            <b>
              {state.enabled ? state.remaining + ' questions left · 24h' : 'Tutor offline or restricted'}
            </b>
          )}
        </header>
        <div className="bt-controls">
          <select
            aria-label="Batch"
            value={batch}
            disabled={busy || !!chat}
            onChange={(e) => setBatch(e.target.value)}
          >
            {state?.batches.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Learning mode"
            value={mode}
            disabled={busy}
            onChange={(e) => setMode(e.target.value)}
          >
            {state?.modes.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <div
          className="bt-feed"
          tabIndex={0}
          onScroll={(e) => {
            const el = e.currentTarget;
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            setAway(!follow.current);
          }}
          aria-live="polite"
        >
          {!chat && !busy && state && (
            <div className="bt-welcome">
              <small>BRIT INSTITUTE</small>
              <h2>What would you like to learn?</h2>
              <p>Welcome! Choose a mode and ask a question. Try one of these starting points.</p>
              {[
                'Explain SQL joins with a small example',
                'Help me practise a Power BI interview',
                'Plan a week of Python revision',
              ].map((v) => (
                <button key={v} onClick={() => setQuestion(v)}>
                  {v} ↗
                </button>
              ))}
            </div>
          )}
          {!state && !notice && <p role="status">Loading tutor…</p>}
          {chat?.turns.map((t) => (
            <article key={t._id}>
              <p className="bt-question">{t.question}</p>
              <div className="bt-answer">
                <small>BRIT AI TUTOR · {t.mode}</small>
                <Answer text={t.answer} />
                {t.sources.map((v, i) => (
                  <p key={i}>
                    [{i + 1}] {v}
                  </p>
                ))}
                <button
                  onClick={() =>
                    navigator.clipboard
                      .writeText(t.answer)
                      .then(() => setNotice('Copied'))
                      .catch(report)
                  }
                >
                  Copy
                </button>
                {[true, false].map((v) => (
                  <button
                    disabled={busy}
                    key={String(v)}
                    aria-pressed={t.feedback === v}
                    onClick={() => rate(t, v).catch(report)}
                  >
                    {v ? 'Helpful' : 'Not Helpful'}
                  </button>
                ))}
              </div>
            </article>
          ))}
          {sources.length > 0 && (
            <details>
              <summary>Related course excerpts · local search</summary>
              {sources.map((v, i) => (
                <p key={i}>
                  <b>{v.title}</b> {v.text}
                </p>
              ))}
            </details>
          )}
          {busy && (
            <p role="status">
              ◌ {controller.current ? 'Preparing your answer…' : 'Loading conversation…'}
            </p>
          )}
          <div ref={bottom} />
        </div>
        {away && (
          <button
            className="bt-down"
            onClick={() => bottom.current?.scrollIntoView({ block: 'nearest' })}
          >
            Latest ↓
          </button>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {notice && <p role="status">{notice}</p>}
          {state?.enabled && !state.remaining && (
            <p>
              Today's free AI learning limit has been reached. Please try again when the quota resets.
            </p>
          )}
          <div className="bt-compose">
            <textarea
              aria-label="Question"
              rows={2}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (!e.repeat) e.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={3000}
              disabled={busy}
              placeholder="Ask a question · Shift + Enter for a new line"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            {busy && controller.current ? (
              <button
                key="stop"
                className="bt-stop"
                type="button"
                onClick={() => controller.current?.abort()}
              >
                Stop
              </button>
            ) : (
              <button
                key="send"
                type="submit"
                disabled={
                  busy || !state?.enabled || !state.remaining || !mode || !question.trim() || !consent
                }
              >
                Send ↑
              </button>
            )}
          </div>
          <div>
            <label>
              {chat && (
                <>
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={includeContext}
                    onChange={(e) => setIncludeContext(e.target.checked)}
                  />{' '}
                  Include the previous exchange if it has no course sources.{' '}
                </>
              )}
            </label>
            <label>
              <input
                type="checkbox"
                disabled={busy}
                checked={includeSources}
                onChange={(e) => setIncludeSources(e.target.checked)}
              />{' '}
              Include approved course excerpts for this question.
            </label>
          </div>
          <div className="bt-controls">
            <label>
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />{' '}
              I agree to send my question and selected extras to Groq. Use fictional examples only. Omit
              names, addresses, student IDs, contact details, passwords, financial and confidential
              information. Filters may miss them. Chats expire after 30 days of inactivity. Groq may
              retain safety logs for up to 30 days or longer if legally required. Verify AI answers.{' '}
              <a href="https://console.groq.com/docs/your-data" target="_blank" rel="noreferrer">
                Privacy
              </a>
            </label>
          </div>
        </form>
      </section>
    </main>
  );
}
