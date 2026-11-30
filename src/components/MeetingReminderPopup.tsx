
import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { liveClassApi } from '../api';

interface LiveClass {
  _id: string;
  topic: string;
  classNumber: string;
  scheduledAt: string;
  duration: number;
  status: 'scheduled' | 'live' | 'ended';
  canJoin?: boolean;
  startedAt?: string;
  meetingLink?: string;
}

const MeetingReminderPopup = () => {
  const { user } = useAuth();

  const [liveClass, setLiveClass] =
    useState<LiveClass | null>(null);

  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const dismissedClasses = useRef<Set<string>>(
    new Set()
  );

  const joiningRef = useRef(false);

  // Reset when student changes or logs out
  useEffect(() => {
    dismissedClasses.current.clear();
    setLiveClass(null);
    setError('');
  }, [user?.username]);

  // Check ongoing classes
  useEffect(() => {
    if (!user || user.role !== 'student') {
      setLiveClass(null);
      return;
    }

    let cancelled = false;
    let checking = false;

    const checkLiveClasses = async () => {
      if (checking || joiningRef.current) return;

      checking = true;

      try {
        const response = await liveClassApi.getMine();

        if (cancelled) return;

        const classes: LiveClass[] = Array.isArray(
          response.data?.liveClasses
        )
          ? response.data.liveClasses
          : [];

        const activeClass = classes.find(
          (item) =>
            item.status === 'live' &&
            item.canJoin !== false &&
            !dismissedClasses.current.has(item._id)
        );

        setLiveClass(activeClass || null);
      } catch {
        if (!cancelled) {
          setLiveClass(null);
        }

        console.error(
          'Unable to check ongoing live classes'
        );
      } finally {
        checking = false;
      }
    };

    // Check immediately after student login
    void checkLiveClasses();

    // Check every 30 seconds
    const interval = window.setInterval(
      checkLiveClasses,
      30000
    );

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [user]);

  // Dismiss live class reminder
  const handleDismiss = () => {
    if (!liveClass || joiningRef.current) return;

    dismissedClasses.current.add(liveClass._id);

    setLiveClass(null);
    setError('');
  };

  // Join ongoing Zoom class
  const handleJoin = async () => {
    if (!liveClass || joiningRef.current) return;

    joiningRef.current = true;

    setJoining(true);
    setError('');

    const classId = liveClass._id;

    const zoomWindow = window.open(
      'about:blank',
      '_blank'
    );

    if (zoomWindow) {
      zoomWindow.opener = null;
    }

    try {
      const response = await liveClassApi.attend(
        classId
      );

      const meetingLink =
        response.data?.meetingLink;

      if (
        !response.data?.success ||
        typeof meetingLink !== 'string'
      ) {
        throw new Error(
          'Meeting link unavailable'
        );
      }

      const url = new URL(meetingLink);

      const isZoomHost =
        url.hostname === 'zoom.us' ||
        url.hostname.endsWith('.zoom.us') ||
        url.hostname === 'zoomgov.com' ||
        url.hostname.endsWith('.zoomgov.com');

      if (
        url.protocol !== 'https:' ||
        !isZoomHost
      ) {
        throw new Error(
          'Invalid Zoom meeting link'
        );
      }

      if (zoomWindow && !zoomWindow.closed) {
        zoomWindow.location.href = url.href;
      } else {
        window.location.assign(url.href);
      }

      dismissedClasses.current.add(classId);

      setLiveClass(null);
    } catch {
      zoomWindow?.close();

      setError(
        'Unable to join the class. Please try again or contact support.'
      );
    } finally {
      setJoining(false);
      joiningRef.current = false;
    }
  };

  // Only display for students
  if (
    !user ||
    user.role !== 'student' ||
    !liveClass
  ) {
    return null;
  }

  const startTime = new Date(
    liveClass.scheduledAt
  );

  const endTime = new Date(
    startTime.getTime() +
    liveClass.duration * 60 * 1000
  );

  const formatTime = (date: Date) =>
    date.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Europe/London',
    });

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000000,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bi-live-class-title"
        style={{
          width: '420px',
          maxWidth: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '28px',
          borderRadius: '20px',
          background: '#ffffff',
          boxShadow:
            '0 15px 50px rgba(0,0,0,0.25)',
          fontFamily: 'Arial, sans-serif',
          color: '#1f2937',
          textAlign: 'center',
          position: 'relative',
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          disabled={joining}
          onClick={handleDismiss}
          aria-label="Close reminder"
          style={{
            position: 'absolute',
            top: '12px',
            right: '15px',
            border: 'none',
            background: 'transparent',
            fontSize: '26px',
            color: '#64748b',
            cursor: 'pointer',
          }}
        >
          ×
        </button>

        {/* Live Status */}
        <div
          style={{
            display: 'inline-block',
            padding: '7px 15px',
            background: '#fee2e2',
            borderRadius: '30px',
            color: '#dc2626',
            fontSize: '13px',
            fontWeight: 700,
            marginBottom: '15px',
          }}
        >
          🔴 LIVE NOW
        </div>

        <div
          style={{
            fontSize: '45px',
            marginBottom: '10px',
          }}
        >
          🎥
        </div>

        <h2
          id="bi-live-class-title"
          style={{
            color: '#17365d',
            margin: '0 0 12px',
            fontSize: '24px',
          }}
        >
          Your Live Class Has Started!
        </h2>

        <p
          style={{
            color: '#64748b',
            fontSize: '14px',
          }}
        >
          Hello {user.name || 'Student'}!
          Your live class is currently ongoing.
          You can join the session now.
        </p>

        {/* Class Details */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '16px',
            margin: '20px 0',
            textAlign: 'left',
          }}
        >
          <p>
            <strong>Class:</strong>{' '}
            {liveClass.classNumber}
          </p>

          <p>
            <strong>Topic:</strong>{' '}
            {liveClass.topic}
          </p>

          <p>
            <strong>Scheduled start:</strong>{' '}
            {formatTime(startTime)} UK
          </p>

          <p>
            <strong>Scheduled end:</strong>{' '}
            {formatTime(endTime)} UK
          </p>

          <p>
            <strong>Status:</strong>{' '}
            <span
              style={{
                color: '#16a34a',
                fontWeight: 700,
              }}
            >
              Ongoing
            </span>
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <p
            role="alert"
            style={{
              color: '#dc2626',
              fontSize: '13px',
            }}
          >
            {error}
          </p>
        )}

        {/* Join Class Button */}
        <button
          type="button"
          disabled={joining}
          onClick={() => void handleJoin()}
          style={{
            width: '100%',
            padding: '15px',
            border: 'none',
            borderRadius: '10px',
            background: '#17365d',
            color: '#ffffff',
            fontSize: '15px',
            fontWeight: 700,
            cursor: joining
              ? 'not-allowed'
              : 'pointer',
            opacity: joining ? 0.7 : 1,
          }}
        >
          {joining
            ? 'Connecting to Zoom...'
            : 'Join Live Class Now'}
        </button>

        {/* Join Later */}
        <button
          type="button"
          disabled={joining}
          onClick={handleDismiss}
          style={{
            width: '100%',
            padding: '12px',
            border: 'none',
            background: 'transparent',
            color: '#64748b',
            cursor: 'pointer',
          }}
        >
          Join Later
        </button>

        <p
          style={{
            fontSize: '11px',
            color: '#94a3b8',
            marginBottom: 0,
          }}
        >
          Powered by Brit Institute
        </p>
      </div>
    </div>,
    document.body
  );
};

export default MeetingReminderPopup;
