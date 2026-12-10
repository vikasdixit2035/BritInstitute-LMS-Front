import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { API_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import './ClassFeedbackPopup.css';
import { useFloatingDrag } from './useFloatingDrag';

type Item = {
  _id: string;
  topic: string;
  classNumber?: string;
  classDate?: string;
  duration?: number;
  instructor?: { name: string };
  batch?: { name: string };
};

const teacherQuestions = ['Teacher explanation', 'Practical demonstrations', 'Doubt resolution', 'Teaching pace'];

async function request(path: string, body?: unknown) {
  const response = await fetch(`${API_URL}/class-feedback${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('brit_token')}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Request failed');
  return data;
}

function Rating({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <fieldset className="class-feedback-rating">
      <legend>{label}</legend>
      <div className="class-feedback-stars">
        {[1, 2, 3, 4, 5].map(stars => (
          <button
            key={stars}
            type="button"
            aria-label={`${stars} out of 5`}
            aria-pressed={stars === value}
            data-filled={stars <= value}
            onClick={() => onChange(stars)}
          >
            <span aria-hidden="true">★</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function ClassFeedbackPopup() {
  const floatingDrag = useFloatingDrag<HTMLElement>();
  const { user } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [rating, setRating] = useState(0);
  const [extra, setExtra] = useState([0, 0, 0, 0]);
  const [additional, setAdditional] = useState('');
  const [difficulties, setDifficulties] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setItems([]);
    setDismissed([]);
    if (user?.role !== 'student') return;
    let active = true;
    const load = async () => {
      try {
        const data = await request('/me');
        if (active) setItems(data.feedback);
      } catch (error) {
        console.error(error);
      }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  const item = items.find(candidate => !dismissed.includes(candidate._id));
  const hasItem = user?.role === 'student' && Boolean(item);
  useEffect(() => {
    setRating(0);
    setExtra([0, 0, 0, 0]);
    setAdditional('');
    setDifficulties('');
    setSuggestions('');
    setError('');
    dialog.current?.scrollTo({ top: 0 });
  }, [item?._id]);

  useEffect(() => {
    const modal = dialog.current;
    if (!hasItem || !modal) return;
    modal.showModal();
    return () => modal.close();
  }, [hasItem]);

  if (user?.role !== 'student') return null;

  if (!item) return (
    <aside className="feedback-access-panel" {...floatingDrag}>
      <strong>Class &amp; Teacher Feedback</strong>
      <p>{items.length} pending feedback {items.length === 1 ? 'form' : 'forms'}</p>
      <button
        className="class-feedback-submit"
        type="button"
        onClick={() => setDismissed([])}
        disabled={!items.length}
      >
        {items.length ? 'Fill Feedback' : 'No Pending Feedback'}
      </button>
    </aside>
  );

  const canSubmit = !busy && rating > 0 && extra.every(value => value > 0);
  const dismiss = () => setDismissed(previous => [...previous, item._id]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError('');
    try {
      await request('/' + item._id, {
        rating,
        teacherRating: extra[0],
        practicalRating: extra[1],
        doubtsRating: extra[2],
        paceRating: extra[3],
        additional,
        difficulties,
        suggestions,
      });
      setItems(previous => previous.filter(candidate => candidate._id !== item._id));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Submission failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="class-feedback-dialog"
      aria-labelledby="class-feedback-title"
      onCancel={event => {
        event.preventDefault();
        if (!busy) dismiss();
      }}
    >
      <form onSubmit={submit} aria-busy={busy}>
        <header className="class-feedback-header">
          <h2 id="class-feedback-title">Class &amp; Teacher Feedback</h2>
          <p>{item.classNumber && `Class ${item.classNumber} · `}{item.topic}</p>
          <dl className="class-feedback-details">
            <div><dt>Teacher</dt><dd>{item.instructor?.name || 'Not assigned'}</dd></div>
            <div><dt>Batch</dt><dd>{item.batch?.name || '—'}</dd></div>
            <div><dt>Class date (UK)</dt><dd>{item.classDate
              ? new Date(item.classDate).toLocaleString('en-GB', { timeZone: 'Europe/London' })
              : 'Unavailable'}</dd></div>
            <div><dt>Duration</dt><dd>{item.duration ?? '—'} minutes</dd></div>
          </dl>
        </header>
        <div className="class-feedback-body">
          <div className="class-feedback-main-rating">
            <Rating label="How was today’s class?" value={rating} onChange={setRating} />
          </div>
          <div className="class-feedback-teacher-ratings">
            {teacherQuestions.map((question, index) => (
              <Rating key={question} label={question} value={extra[index]} onChange={value =>
                setExtra(previous => previous.map((rating, position) => position === index ? value : rating))} />
            ))}
          </div>
          <label>Any difficulties?
            <textarea maxLength={2000} rows={3} value={difficulties} onChange={event => setDifficulties(event.target.value)}
              placeholder="Tell us what difficulties you faced today…" />
          </label>
          <label>Suggestions for your teacher
            <textarea maxLength={2000} rows={2} value={suggestions} onChange={event => setSuggestions(event.target.value)}
              placeholder="What could your teacher improve?" />
          </label>
          <label>Additional comments
            <textarea maxLength={2000} rows={2} value={additional} onChange={event => setAdditional(event.target.value)}
              placeholder="Any other feedback?" />
          </label>
          {error && <p className="class-feedback-error" role="alert">{error}</p>}
        </div>
        <footer className="class-feedback-actions">
          <button className="class-feedback-later" type="button" disabled={busy} onClick={dismiss}>Maybe later</button>
          <button className="class-feedback-submit" type="submit" disabled={!canSubmit}>
            {busy ? 'Submitting…' : 'Submit Feedback'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
