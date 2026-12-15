import { Link } from 'react-router-dom';
import { formatUkDateTime } from '../../utils/ukTime';
import './operations.css';
type Props = {
  bookings: { status: string; topic: string; dateTime: string }[];
  pending: number;
  materials: number;
  open: (page: 'sessions' | 'study-materials') => void;
  assignments: () => void;
};
export default function LearningFocus({ bookings, pending, materials, open, assignments }: Props) {
  const soon = bookings
    .filter((b) => ['accepted', 'pending'].includes(b.status) && Date.parse(b.dateTime) > Date.now())
    .sort((a, b) => Date.parse(a.dateTime) - Date.parse(b.dateTime));
  return (
    <div className="brit-ops">
      <section>
        <h2>Learning notifications</h2>
        <div className="bo-grid">
          <button onClick={assignments}>Assignments · {pending} pending</button>
          <button onClick={() => open('study-materials')}>Study materials · {materials}</button>
          <button onClick={() => open('sessions')}>Upcoming 1:1 sessions · {soon.length}</button>
          <Link to="/dashboard/ai-tutor">Ask Brit AI Tutor →</Link>
        </div>
        {soon.slice(0, 3).map((v, i) => (
          <p key={i}>
            {v.topic} · {formatUkDateTime(v.dateTime)} UK · {v.status}
          </p>
        ))}
      </section>
    </div>
  );
}
