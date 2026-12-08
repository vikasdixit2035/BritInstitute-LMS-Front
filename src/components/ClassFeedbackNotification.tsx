import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const base =
  import.meta.env.VITE_API_URL ||
  'http://localhost:5001/api';

interface FeedbackItem {
  _id: string;
  student?: { name: string };
  topic: string;
  rating?: number;
  teacherRating?: number;
  submittedAt: string;
}

export default function ClassFeedbackNotification() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const allowed =
    user?.role === 'admin' ||
    user?.role === 'superadmin';

  const storageKey =
    `brit_feedback_seen_${user?.username}`;

  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setItems([]);
    setCount(0);
    setOpen(false);

    if (!allowed) return;

    let active = true;
    let fetching = false;

    const load = async () => {
      if (fetching) return;
      fetching = true;

      try {
        const since =
          localStorage.getItem(storageKey) ||
          '2026-12-07T00:00:00Z';

        const response = await fetch(
          `${base}/class-feedback/admin/notifications?since=${encodeURIComponent(since)}`,
          {
            headers: {
              Authorization:
                `Bearer ${localStorage.getItem('brit_token')}`,
            },
            cache: 'no-store',
          }
        );

        const data = await response.json();

        if (
          active &&
          response.ok &&
          data.success &&
          since === (
            localStorage.getItem(storageKey) ||
            '2026-12-07T00:00:00Z'
          )
        ) {
          setItems(data.notifications || []);
          setCount(data.count || 0);
        }
      } catch (error) {
        console.error(
          'Feedback notification failed',
          error
        );
      } finally {
        fetching = false;
      }
    };

    void load();

    const timer = window.setInterval(load, 15000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [allowed, storageKey]);

  const markRead = () => {
    if (!items.length) return;

    localStorage.setItem(
      storageKey,
      items[0].submittedAt
    );

    setItems([]);
    setCount(0);
  };

  if (!allowed) return null;

  return (
    <div style={{
      position: 'relative',
      display: 'flex',
      justifyContent: 'flex-end',
      marginBottom: 16,
      zIndex: 30,
    }}>
      <button
        type="button"
        aria-label={`${count} unread feedback notifications`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{
          background: '#fff',
          border: '1px solid #dbe5ef',
          borderRadius: 12,
          padding: '10px 15px',
          cursor: 'pointer',
          color: '#17365d',
          fontWeight: 600,
        }}
      >
        🔔 Feedback
        {count > 0 && (
          <span style={{
            background: '#dc2626',
            color: '#fff',
            borderRadius: 20,
            padding: '3px 8px',
            marginLeft: 8,
          }}>
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute',
          top: '100%',
          right: 0,
          width: 360,
          maxWidth: '90vw',
          background: '#fff',
          color: '#17365d',
          border: '1px solid #dbe5ef',
          borderRadius: 14,
          padding: 16,
          boxShadow: '0 10px 35px #0002',
          marginTop: 8,
        }}>
          <h3 style={{ marginTop: 0 }}>
            Class & Teacher Feedback
          </h3>

          <p>{count} unread feedback responses</p>

          <div style={{
            maxHeight: 340,
            overflowY: 'auto',
          }}>
            {items.length === 0 && (
              <p>No new feedback</p>
            )}

            {items.map(item => (
              <div key={item._id} style={{
                borderBottom: '1px solid #eee',
                padding: '12px 0',
              }}>
                <strong>
                  {item.student?.name || 'Student'}
                </strong>

                <div>{item.topic}</div>

                <div style={{ color: '#b58a24' }}>
                  Teacher rating: {item.teacherRating ?? item.rating ?? '—'}/5
                </div>

                <small>
                  {new Date(item.submittedAt)
                    .toLocaleString('en-GB', {
                      timeZone: 'Europe/London',
                    })} UK
                </small>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={markRead}
            disabled={!count}
            style={{
              marginTop: 12,
              padding: 8,
              width: '100%',
              cursor: 'pointer',
            }}
          >
            Mark all as read
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate(
                user?.role === 'superadmin'
                  ? '/superadmin/class-feedback'
                  : '/admin/class-feedback'
              );
            }}
            style={{
              background: '#17365d',
              color: '#fff',
              border: 0,
              borderRadius: 8,
              padding: 10,
              marginTop: 8,
              width: '100%',
              cursor: 'pointer',
            }}
          >
            View All Feedback
          </button>
        </div>
      )}
    </div>
  );
}
