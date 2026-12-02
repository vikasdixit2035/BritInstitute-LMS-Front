
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { sessionApi } from '../api';
import './AppointmentNotification.css';

interface Booking {
  _id: string;

  student?: {
    name: string;
    username: string;
  };

  mentor?: {
    name: string;
    username: string;
  };

  topic: string;
  dateTime: string;
  duration?: number;

  status:
    | 'pending'
    | 'accepted'
    | 'completed'
    | 'cancelled';

  createdAt: string;
}

const getNotificationKey = (booking: Booking) =>
  `${booking._id}:${booking.dateTime}`;

const formatDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(date));

const formatTime = (date: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

export default function AppointmentNotification() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] =
    useState<Booking[]>([]);

  const isStaff =
    user?.role === 'admin' ||
    user?.role === 'superadmin';

  const storageKey =
    `brit_appointment_notifications_${user?.username}`;

  useEffect(() => {
    setNotifications([]);

    if (loading || !user || !isStaff) return;

    let active = true;
    let fetching = false;

    const checkAppointments = async () => {
      if (fetching) return;

      fetching = true;

      try {
        const response =
          await sessionApi.adminGetAll();

        if (!active) return;

        const bookings: Booking[] =
          response.data.bookings || [];

        let seen: string[] = [];

        try {
          const saved = JSON.parse(
            localStorage.getItem(storageKey) || '[]'
          );

          if (Array.isArray(saved)) {
            seen = saved;
          }
        } catch {
          seen = [];
        }

        const pendingBookings = bookings
          .filter(
            booking =>
              booking.status === 'pending' &&
              new Date(booking.dateTime).getTime() >
                Date.now() &&
              !seen.includes(
                getNotificationKey(booking)
              )
          )
          .sort(
            (a, b) =>
              new Date(a.createdAt).getTime() -
              new Date(b.createdAt).getTime()
          );

        setNotifications(pendingBookings);

      } catch (error) {
        console.error(
          'Unable to check appointment notifications',
          error
        );
      } finally {
        fetching = false;
      }
    };

    void checkAppointments();

    const interval = window.setInterval(
      checkAppointments,
      15000
    );

    return () => {
      active = false;
      window.clearInterval(interval);
    };

  }, [user?.username, isStaff, loading, storageKey]);

  const dismissNotification = (booking: Booking) => {
    let seen: string[] = [];

    try {
      const saved = JSON.parse(
        localStorage.getItem(storageKey) || '[]'
      );

      if (Array.isArray(saved)) {
        seen = saved;
      }
    } catch {
      seen = [];
    }

    const key = getNotificationKey(booking);

    localStorage.setItem(
      storageKey,
      JSON.stringify([...new Set([...seen, key])])
    );

    setNotifications(previous =>
      previous.filter(
        item => getNotificationKey(item) !== key
      )
    );
  };

  const current = notifications[0];

  if (loading || !isStaff || !current) {
    return null;
  }

  const startTime = new Date(current.dateTime);

  const endTime = new Date(
    startTime.getTime() +
    (current.duration || 30) * 60 * 1000
  );

  return createPortal(
    <div
      className="appointment-notification"
      role="dialog"
      aria-label="New mentoring request"
    >
      <div className="appointment-notification-header">

        <div className="appointment-bell">
          🔔
        </div>

        <div className="appointment-notification-heading">
          <h3>New Mentoring Request</h3>
          <p>A student has requested a session.</p>
        </div>

        <button
          type="button"
          className="appointment-close"
          aria-label="Dismiss notification"
          onClick={() => dismissNotification(current)}
        >
          ×
        </button>

      </div>

      <div className="appointment-notification-body">

        <span className="appointment-pending">
          Pending Approval
        </span>

        <div className="appointment-detail">
          <span>Student</span>
          <strong>
            {current.student?.name || 'Student'}
          </strong>
        </div>

        <div className="appointment-detail">
          <span>Mentor</span>
          <strong>
            {current.mentor?.name || 'Assigned Mentor'}
          </strong>
        </div>

        <div className="appointment-detail">
          <span>Topic</span>
          <strong>{current.topic}</strong>
        </div>

        <div className="appointment-detail">
          <span>Date</span>
          <strong>
            {formatDate(current.dateTime)}
          </strong>
        </div>

        <div className="appointment-detail">
          <span>UK Time</span>
          <strong>
            {formatTime(startTime)} – {formatTime(endTime)}
          </strong>
        </div>

        <div className="appointment-detail">
          <span>Duration</span>
          <strong>
            {current.duration || 30} minutes
          </strong>
        </div>

        {notifications.length > 1 && (
          <p className="appointment-more">
            {notifications.length - 1} more pending
            notification(s)
          </p>
        )}

      </div>

      <div className="appointment-notification-footer">

        <button
          type="button"
          className="appointment-view-button"
          onClick={() => {
            dismissNotification(current);
            navigate('/admin/appointments');
          }}
        >
          View Appointment
        </button>

        <button
          type="button"
          className="appointment-dismiss-button"
          onClick={() => dismissNotification(current)}
        >
          Dismiss
        </button>

      </div>

    </div>,
    document.body
  );
}
