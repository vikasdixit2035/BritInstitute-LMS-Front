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
const ratingLabels = ['Very poor', 'Poor', 'Average', 'Good', 'Excellent'];
const moods = ['😞', '🙁', '😐', '🙂', '🤩'];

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

function Rating({ label, value, onChange, overall = false, disabled = false }: { label: string; value: number; onChange: (value: number) => void; overall?: boolean; disabled?: boolean }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset className={`class-feedback-rating cf-rating${overall ? ' cf-overall' : ''}`} disabled={disabled}>
      <legend>{label}</legend>
      <div className="class-feedback-stars cf-options" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map(stars => (
          <button key={stars} type="button"
            aria-label={`${stars} out of 5 — ${ratingLabels[stars - 1]}`}
            aria-pressed={stars === value}
            data-filled={stars <= shown}
            data-selected={stars === value}
            onMouseEnter={() => setHover(stars)}
            onClick={() => onChange(stars)}>
            <span aria-hidden="true">{overall ? moods[stars - 1] : '★'}</span>
            {overall && <small>{ratingLabels[stars - 1]}</small>}
          </button>
        ))}
      </div>
      <p className="cf-rating-caption" aria-live="polite">{value ? `${value}/5 · ${ratingLabels[value - 1]}` : 'Select a rating'}</p>
    </fieldset>
  );
}

function Comment({ label, value, onChange, placeholder, disabled }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; disabled: boolean }) {
  return <label className="cf-comment">
    <span>{label} <small>Optional</small></span>
    <textarea maxLength={2000} rows={2} value={value} disabled={disabled} onChange={event => onChange(event.target.value)} placeholder={placeholder} />
    <span className="cf-counter">{value.length}/2000</span>
  </label>;
}

export default function ClassFeedbackPopup() {
  const { user } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const floatingDrag = useFloatingDrag<HTMLElement>();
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
    <aside className="feedback-access-panel cf-access" {...floatingDrag}>
      <div className="cf-access-title"><span aria-hidden="true">✦</span><strong>Class &amp; Teacher Feedback</strong></div>
      <p>{items.length} pending feedback {items.length === 1 ? 'form' : 'forms'}</p>
      <button className="class-feedback-submit" type="button" onClick={() => setDismissed([])} disabled={!items.length}>
        {items.length ? 'Fill Feedback' : 'No Pending Feedback'}
      </button>
    </aside>
  );

  const completed = Number(rating > 0) + extra.filter(value => value > 0).length;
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
    <dialog ref={dialog} className="class-feedback-dialog cf-premium" aria-labelledby="class-feedback-title" onCancel={event => { event.preventDefault(); if (!busy) dismiss(); }}>
      <form onSubmit={submit} aria-busy={busy}>
        <header className="class-feedback-header">
          <div className="cf-eyebrow">BRIT INSTITUTE · LEARNER EXPERIENCE</div>
          <h2 id="class-feedback-title">Your feedback matters.</h2>
          <p>{item.classNumber && `Class ${item.classNumber} · `}{item.topic}</p>
          <dl className="class-feedback-details">
            <div><dt>Teacher</dt><dd>{item.instructor?.name || 'Not assigned'}</dd></div>
            <div><dt>Batch</dt><dd>{item.batch?.name || '—'}</dd></div>
            <div><dt>Class date (UK)</dt><dd>{item.classDate ? new Date(item.classDate).toLocaleString('en-GB', { timeZone: 'Europe/London' }) : 'Unavailable'}</dd></div>
            <div><dt>Duration</dt><dd>{item.duration ?? '—'} minutes</dd></div>
          </dl>
        </header>
        <div className="class-feedback-body">
          <div className="cf-progress">
            <div><strong>{completed === 5 ? 'Ready to submit' : 'Your progress'}</strong><span>{completed}/5 ratings</span></div>
            <progress max={5} value={completed} aria-label="Required ratings completed" />
          </div>
          <section className="class-feedback-main-rating cf-section">
            <div className="cf-section-title"><span>01</span><h3>Class experience</h3></div>
            <Rating key={item._id + '-overall'} label="How was today’s class?" value={rating} onChange={setRating} overall disabled={busy} />
          </section>
          <section className="cf-section">
            <div className="cf-section-title"><span>02</span><h3>Teaching experience</h3></div>
            <div className="class-feedback-teacher-ratings">
              {teacherQuestions.map((question, index) => (
                <Rating key={item._id + question} label={question} value={extra[index]} disabled={busy} onChange={value => setExtra(previous => previous.map((rating, position) => position === index ? value : rating))} />
              ))}
            </div>
          </section>
          <section className="cf-section">
            <div className="cf-section-title"><span>03</span><h3>Tell us more</h3></div>
            <Comment label="Any difficulties?" value={difficulties} onChange={setDifficulties} disabled={busy} placeholder="What did you find challenging?" />
            <Comment label="Suggestions for your teacher" value={suggestions} onChange={setSuggestions} disabled={busy} placeholder="What could your teacher improve?" />
            <Comment label="Additional comments" value={additional} onChange={setAdditional} disabled={busy} placeholder="Anything else you would like to share?" />
          </section>
          {error && <p className="class-feedback-error" role="alert">{error}</p>}
        </div>
        <footer className="class-feedback-actions">
          <button className="class-feedback-later" type="button" disabled={busy} onClick={dismiss}>Maybe later</button>
          <button className="class-feedback-submit" type="submit" disabled={!canSubmit}>
            {busy ? 'Submitting…' : 'Submit Feedback →'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}