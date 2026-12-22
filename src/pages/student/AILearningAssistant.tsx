import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../../components/BrandLogo';
import {
  tutor,
  TutorSessionError,
  tutorPreview,
  Dashboard,
  Chat,
  Source,
  Turn,
} from '../../api/aiAssistantApi';
import './AILearningAssistant.css';

import Answer from './TutorAnswer';

export default function AILearningAssistant() {
  const [preview, setPreview] = useState(false);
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
  const historyPanel = useRef<HTMLDetailsElement>(null);
  const [away, setAway] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  async function refresh() {
    if (await tutorPreview()) {
      setPreview(true);
      setState(undefined);
      open();
      return;
    }
    setPreview(false);
    const data = await tutor<Dashboard>('/');
    if (!Array.isArray(data.batches) || !Array.isArray(data.modes) || !Array.isArray(data.history))
      throw new Error('Unable to load course options. Please retry.');
    if (chat && !data.history.some((item) => item._id === chat._id)) open();
    setState(data);
    setBatch((old) => (data.batches.some((v) => v._id === old) ? old : data.batches[0]?._id || ''));
    setMode((old) => (data.modes.includes(old) ? old : data.modes[0] || ''));
  }
  const selected = state?.batches.find((item) => item._id === batch);
  const topics = selected?.topics ?? [];
  const ready = !!state?.enabled && topics.length > 0 && !!mode;
  const suggestions = !topics.length
    ? []
    : [0, 1, 2].map(
        (i) => ['Explain ', 'Give a worked example of ', 'Quiz me on '][i] + topics[i % topics.length],
      );
  function report(err: unknown) {
    if (err instanceof TutorSessionError) {
      setState(undefined);
      open();
    }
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
    const desktop = window.matchMedia('(min-width: 761px)');
    const resize = () => {
      if (historyPanel.current) historyPanel.current.open = desktop.matches;
    };
    resize();
    desktop.addEventListener('change', resize);
    return () => {
      controller.current?.abort();
      desktop.removeEventListener('change', resize);
    };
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
    if (historyPanel.current && window.innerWidth <= 760) historyPanel.current.open = false;
  }
  async function send() {
    if (
      !ready ||
      !state ||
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
        <details ref={historyPanel}>
          <summary>Conversation history</summary>
          <input
            type="search"
            aria-label="Search history"
            placeholder="Search conversations"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="bt-history">
            {state && !state.history.some((h) => h.title.toLowerCase().includes(query.toLowerCase())) && (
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
            <b>{state.enabled ? state.remaining + ' questions left · 24h' : 'Tutor offline or restricted'}</b>
          )}
        </header>
        {state && (
          <div className="bt-controls bt-selectors">
            <label>
              Course and batch
              <select
                aria-label="Course and batch"
                value={batch}
                disabled={busy || !!chat}
                onChange={(e) => {
                  open();
                  setBatch(e.target.value);
                }}
              >
                {!selected && <option value="">{state ? 'No eligible courses' : 'Unavailable'}</option>}
                {state?.batches.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.courseTitle} · {v.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Learning mode
              <select
                aria-label="Learning mode"
                value={mode}
                disabled={busy || !mode}
                onChange={(e) => setMode(e.target.value)}
              >
                {!mode && <option value="">Unavailable</option>}
                {state?.modes.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
        )}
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
              <small>✦ &nbsp; BRIT INSTITUTE &nbsp; / &nbsp; LEARNING STUDIO</small>
              <h2>What would you like to learn?</h2>
              <p>
                {!selected
                  ? 'No eligible course is available. Check your enrollment with your tutor.'
                  : !topics.length
                    ? 'There are no supported topics in the approved materials for this course yet.'
                    : !state.modes.length
                      ? 'Your administrator has not enabled a learning mode.'
                      : !state.enabled
                        ? 'Your tutor is currently disabled. Contact your course administrator.'
                        : 'Explore a topic from ' + selected.courseTitle + ' or choose a starting question.'}
              </p>
              <div className="bt-suggestions">
                {ready &&
                  suggestions.map((v) => (
                    <button key={v} onClick={() => setQuestion(v)}>
                      {v} <span>↗</span>
                    </button>
                  ))}
              </div>
              {ready && (
                <details>
                  <summary>All approved topics ({topics.length})</summary>
                  {topics.map((topic) => (
                    <button key={topic} onClick={() => setQuestion('Explain ' + topic)}>
                      {topic}
                    </button>
                  ))}
                </details>
              )}
            </div>
          )}
          {preview && (
            <div className="bt-welcome">
              <small>READ-ONLY PREVIEW</small>
              <h2>Chat is unavailable in this preview</h2>
              <p>Sign in to a writable LMS environment to access your courses and saved conversations.</p>
            </div>
          )}
          {!preview && !state && !notice && <p role="status">Loading tutor…</p>}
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
              <summary>Course topics</summary>
              {sources.map((v, i) => (
                <p key={i}>
                  <b>{v.title}</b> {v.text}
                </p>
              ))}
            </details>
          )}
          {busy && (
            <p role="status">
              <span className="bt-spinner" />{' '}
              {controller.current ? 'Preparing your answer…' : 'Loading conversation…'}
            </p>
          )}
          <div ref={bottom} />
        </div>
        {away && (
          <button className="bt-down" onClick={() => bottom.current?.scrollIntoView({ block: 'nearest' })}>
            Latest ↓
          </button>
        )}
        {(ready || notice) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            {notice && (
              <p role="status">
                {notice}{' '}
                {notice !== 'Copied' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setNotice('');
                      refresh().catch(report);
                    }}
                  >
                    Reload tutor
                  </button>
                )}
              </p>
            )}
            {ready && (
              <>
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
                    placeholder="Ask about an approved topic · Shift + Enter for a new line"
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
                      disabled={busy || !ready || !state?.remaining || !mode || !question.trim() || !consent}
                    >
                      {notice && question ? 'Retry ↑' : 'Send ↑'}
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
                        Use the previous question label for the same topic.{' '}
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
                    Include an approved public topic label as a reference.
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
                    I agree to send a standardized question and selected public topic labels to Groq. Original
                    text stays local. Never enter personal or confidential details.{' '}
                  </label>
                </div>
                <details className="bt-privacy">
                  <summary>Privacy, data retention and safe use</summary>Use fictional examples only. Omit
                  names, addresses, student IDs, contact details, passwords, financial and confidential
                  information. Filters may miss them. Chats expire after 30 days of inactivity. Groq may
                  retain safety logs for up to 30 days or longer if legally required. Verify AI answers.{' '}
                  <a href="https://console.groq.com/docs/your-data" target="_blank" rel="noreferrer">
                    Privacy
                  </a>
                </details>
              </>
            )}
          </form>
        )}
      </section>
    </main>
  );
}
