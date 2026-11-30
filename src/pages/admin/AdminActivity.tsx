import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { adminApi } from '../../api';
import { formatUkDateTime } from '../../utils/ukTime';
import StudentClassReport from './StudentClassReport';

type ActivityRole = 'student' | 'teacher';
type RoleFilter = 'all' | ActivityRole;

interface ActivitySession {
  id: string;
  loginAt: string;
  logoutAt?: string;
  lastActiveAt?: string;
  durationSeconds: number;
  status: string;
  logoutReason?: string;
}

interface ActivityUser {
  id: string;
  name: string;
  username: string;
  role: ActivityRole;
  totalSeconds: number;
  averageSessionSeconds: number;
  loginCount: number;
  lastLoginAt?: string;
  lastLogoutAt?: string;
  lastActiveAt?: string;
  recentSessions: ActivitySession[];
}

interface ActivityRange {
  sessions: number;
  totalSeconds: number;
  averageSessionSeconds: number;
}

interface ActivityResponse {
  summary: {
    totalUsersTracked: number;
    totalSessions: number;
    totalSeconds: number;
    averageSessionSeconds: number;
    daily: ActivityRange;
    weekly: ActivityRange;
    monthly: ActivityRange;
  };
  mostActiveStudents: ActivityUser[];
  mostActiveTeachers: ActivityUser[];
  users: ActivityUser[];
}

const formatDuration = (seconds?: number): string => {
  if (
    seconds === undefined ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return 'Not recorded';
  }

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remaining = total % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remaining}s`;

  return `${remaining}s`;
};

const formatDate = (value?: string): string => {
  return value ? formatUkDateTime(value) : 'Not recorded';
};

const getErrorMessage = (error: unknown): string => {
  const apiError = error as {
    response?: {
      data?: {
        message?: string;
      };
    };
    message?: string;
  };

  return (
    apiError?.response?.data?.message ||
    apiError?.message ||
    'Unable to load activity analytics'
  );
};

export default function AdminActivity() {
  const [activity, setActivity] =
    useState<ActivityResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [roleFilter, setRoleFilter] =
    useState<RoleFilter>('all');

  const [search, setSearch] = useState('');

  const [selectedStudentId, setSelectedStudentId] =
    useState<string | null>(null);

  const [reportError, setReportError] = useState('');

  const reportRef = useRef<HTMLDivElement>(null);

  const loadActivity = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const res = await adminApi.getActivity();
      const data = res.data?.activity as
        | ActivityResponse
        | undefined;

      if (
        !data ||
        !data.summary ||
        !Array.isArray(data.users) ||
        !Array.isArray(data.mostActiveStudents) ||
        !Array.isArray(data.mostActiveTeachers)
      ) {
        throw new Error('Invalid activity response');
      }

      setActivity(data);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  const filteredUsers = useMemo(() => {
    if (!activity) return [];

    const query = search.trim().toLowerCase();

    return activity.users.filter((user) => {
      const matchesRole =
        roleFilter === 'all' || user.role === roleFilter;

      const matchesSearch =
        !query ||
        (user.name || '').toLowerCase().includes(query) ||
        (user.username || '').toLowerCase().includes(query);

      return matchesRole && matchesSearch;
    });
  }, [activity, roleFilter, search]);

  const selectedStudent = useMemo(() => {
    if (!activity || !selectedStudentId) return null;

    return (
      activity.users.find(
        (user) =>
          user.id === selectedStudentId &&
          user.role === 'student'
      ) ?? null
    );
  }, [activity, selectedStudentId]);

  const scrollToReport = useCallback(() => {
    reportRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });

    reportRef.current?.focus({
      preventScroll: true,
    });
  }, []);

  useEffect(() => {
    if (selectedStudent && !loading && !error) {
      scrollToReport();
    }
  }, [selectedStudent, loading, error, scrollToReport]);

  const openStudentReport = (student: ActivityUser) => {
    setReportError('');

    if (!student.id) {
      setSelectedStudentId(null);
      setReportError(
        'This student has no ID in the Activity API response. ' +
          'Check the id field returned by /api/admin/activity.'
      );
      return;
    }

    if (selectedStudentId === student.id) {
      scrollToReport();
      return;
    }

    setSelectedStudentId(student.id);
  };

  const closeStudentReport = () => {
    setSelectedStudentId(null);
    setReportError('');
  };

  const changeRoleFilter = (role: RoleFilter) => {
    setRoleFilter(role);
    closeStudentReport();
  };

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading activity...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="alert alert-error">
          {error}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: '12px' }}
          onClick={() => void loadActivity()}
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!activity) return null;

  const statCards = [
    {
      label: 'Tracked Users',
      value: String(activity.summary.totalUsersTracked),
      help: 'Students and teachers',
    },
    {
      label: 'Reported LMS Time',
      value: formatDuration(activity.summary.totalSeconds),
      help: `${activity.summary.totalSessions} sessions`,
    },
    {
      label: 'Average Session',
      value: formatDuration(
        activity.summary.averageSessionSeconds
      ),
      help: 'Across all sessions',
    },
    {
      label: 'Today',
      value: formatDuration(
        activity.summary.daily.totalSeconds
      ),
      help: `${activity.summary.daily.sessions} sessions`,
    },
  ];

  const rangeCards = [
    {
      label: 'Daily Usage',
      range: activity.summary.daily,
    },
    {
      label: 'Weekly Usage',
      range: activity.summary.weekly,
    },
    {
      label: 'Monthly Usage',
      range: activity.summary.monthly,
    },
  ];

  return (
    <div className="fade-in">
      {/* Page heading */}

      <div className="page-header">
        <div>
          <h1 className="page-title">
            Activity Analytics
          </h1>

          <p className="page-subtitle">
            Review user login activity, reported LMS time,
            and session history.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void loadActivity()}
        >
          Refresh
        </button>
      </div>

      {/* Overall statistics */}

      <div
        className="grid-4"
        style={{ marginBottom: '20px' }}
      >
        {statCards.map((card) => (
          <div className="stat-card" key={card.label}>
            <div>
              <div className="stat-label">
                {card.label}
              </div>

              <div className="stat-value">
                {card.value}
              </div>

              <div className="text-muted">
                {card.help}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Usage ranges */}

      <div
        className="grid-3"
        style={{ marginBottom: '20px' }}
      >
        {rangeCards.map((card) => (
          <div className="card" key={card.label}>
            <div className="metric-label">
              {card.label}
            </div>

            <div className="metric-value">
              {formatDuration(card.range.totalSeconds)}
            </div>

            <div className="metric-help">
              {card.range.sessions} sessions
              {' • '}
              Average{' '}
              {formatDuration(
                card.range.averageSessionSeconds
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Most active users */}

      <div
        className="grid-2"
        style={{ marginBottom: '20px' }}
      >
        <ActivityList
          title="Students by Reported LMS Time"
          users={activity.mostActiveStudents}
        />

        <ActivityList
          title="Teachers by Reported LMS Time"
          users={activity.mostActiveTeachers}
        />
      </div>

      {/* Report errors */}

      {reportError && (
        <div
          className="alert alert-error"
          role="alert"
          style={{ marginBottom: '20px' }}
        >
          {reportError}
        </div>
      )}

      {/* Selected student report opens ABOVE the user table */}

      {selectedStudent && (
        <div
          ref={reportRef}
          tabIndex={-1}
          aria-label={`Report for ${selectedStudent.name}`}
          style={{
            scrollMarginTop: '24px',
            marginBottom: '20px',
          }}
        >
          <StudentActivityReport
            key={selectedStudent.id}
            student={selectedStudent}
            onClose={closeStudentReport}
          />
        </div>
      )}

      {/* User activity table */}

      <div className="card">
        <div
          className="page-header"
          style={{ marginBottom: '18px' }}
        >
          <div>
            <h2 style={{ fontSize: '20px' }}>
              User Activity
            </h2>

            <p className="page-subtitle">
              Search users and open an individual
              student's report.
            </p>
          </div>

          <div
            className="tabs"
            style={{ marginBottom: 0 }}
          >
            {(
              ['all', 'student', 'teacher'] as const
            ).map((role) => (
              <button
                type="button"
                key={role}
                className={`tab-btn ${
                  roleFilter === role ? 'active' : ''
                }`}
                onClick={() => changeRoleFilter(role)}
              >
                {role === 'all'
                  ? 'All'
                  : role === 'student'
                    ? 'Students'
                    : 'Teachers'}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <input
            type="search"
            className="form-input"
            aria-label="Search users"
            placeholder="Search by name or username..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            style={{
              width: '100%',
              maxWidth: '380px',
            }}
          />
        </div>

        <div
          className="table-wrapper"
          style={{ overflowX: 'auto' }}
        >
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Reported LMS Time</th>
                <th>Average Session</th>
                <th>Logins</th>
                <th>Last Login</th>
                <th>Last Logout</th>
                <th>Last Activity</th>
                <th>Report</th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id || user.username}>
                  <td>
                    <strong>{user.name}</strong>

                    <div className="text-muted">
                      @{user.username}
                    </div>
                  </td>

                  <td>
                    <span className="badge badge-other">
                      {user.role}
                    </span>
                  </td>

                  <td>
                    {formatDuration(user.totalSeconds)}
                  </td>

                  <td>
                    {formatDuration(
                      user.averageSessionSeconds
                    )}
                  </td>

                  <td>{user.loginCount}</td>

                  <td>
                    {formatDate(user.lastLoginAt)}
                  </td>

                  <td>
                    {formatDate(user.lastLogoutAt)}
                  </td>

                  <td>
                    {formatDate(user.lastActiveAt)}
                  </td>

                  <td>
                    {user.role === 'student' ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() =>
                          openStudentReport(user)
                        }
                        aria-pressed={
                          selectedStudentId === user.id
                        }
                        style={{
                          whiteSpace: 'nowrap',
                        }}
                      >
                        View Report
                      </button>
                    ) : (
                      <span className="text-muted">
                        —
                      </span>
                    )}
                  </td>
                </tr>
              ))}

              {!filteredUsers.length && (
                <tr>
                  <td
                    colSpan={9}
                    style={{
                      textAlign: 'center',
                      padding: '28px',
                    }}
                  >
                    No matching users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* =========================================
   INDIVIDUAL STUDENT REPORT
========================================= */

function StudentActivityReport({
  student,
  onClose,
}: {
  student: ActivityUser;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<
    'sessions' | 'classes'
  >('sessions');

  const sessions = student.recentSessions ?? [];

  const studentCards = [
    {
      label: 'Login Count',
      value: String(student.loginCount),
    },
    {
      label: 'Reported LMS Time',
      value: formatDuration(student.totalSeconds),
    },
    {
      label: 'Average Session',
      value: formatDuration(
        student.averageSessionSeconds
      ),
    },
    {
      label: 'Last Activity',
      value: formatDate(student.lastActiveAt),
    },
  ];

  return (
    <section
      className="card"
      aria-label={`Activity report for ${student.name}`}
    >
      <div className="page-header">
        <div>
          <h2 style={{ fontSize: '22px' }}>
            Student Report: {student.name}
          </h2>

          <p className="page-subtitle">
            @{student.username}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClose}
        >
          Close Report
        </button>
      </div>

      {/* Student statistics */}

      <div
        className="grid-4"
        style={{ marginBottom: '20px' }}
      >
        {studentCards.map((card) => (
          <div
            className="soft-panel"
            key={card.label}
            style={{ padding: '14px' }}
          >
            <div className="metric-label">
              {card.label}
            </div>

            <div
              style={{
                fontSize: '20px',
                fontWeight: 700,
                marginTop: '8px',
              }}
            >
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Report tabs */}

      <div
        className="tabs"
        style={{ marginBottom: '18px' }}
      >
        <button
          type="button"
          className={`tab-btn ${
            tab === 'sessions' ? 'active' : ''
          }`}
          onClick={() => setTab('sessions')}
        >
          Login Sessions
        </button>

        <button
          type="button"
          className={`tab-btn ${
            tab === 'classes' ? 'active' : ''
          }`}
          onClick={() => setTab('classes')}
        >
          Weekend Classes &amp; Recordings
        </button>
      </div>

      {/* Login sessions */}

      {tab === 'sessions' && (
        <div>
          <h3 style={{ marginBottom: '8px' }}>
            Recent Login Sessions
          </h3>

          <p
            className="text-muted"
            style={{ marginBottom: '14px' }}
          >
            Times are displayed in UK time.
            Session duration is reported by the
            backend and does not necessarily
            represent active learning time.
          </p>

          <div
            className="table-wrapper"
            style={{ overflowX: 'auto' }}
          >
            <table>
              <thead>
                <tr>
                  <th>Login Time</th>
                  <th>Logout Time</th>
                  <th>Last Activity</th>
                  <th>Session Duration</th>
                  <th>Status</th>
                  <th>Logout Reason</th>
                </tr>
              </thead>

              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td>
                      {formatDate(session.loginAt)}
                    </td>

                    <td>
                      {formatDate(session.logoutAt)}
                    </td>

                    <td>
                      {formatDate(
                        session.lastActiveAt
                      )}
                    </td>

                    <td>
                      {formatDuration(
                        session.durationSeconds
                      )}
                    </td>

                    <td>
                      {session.status ||
                        'Not recorded'}
                    </td>

                    <td>
                      {session.logoutReason ||
                        'Not recorded'}
                    </td>
                  </tr>
                ))}

                {!sessions.length && (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ padding: '20px' }}
                    >
                      No recent sessions were
                      returned for this student.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Backend class-report integration */}

      {tab === 'classes' && (
        <StudentClassReport
          key={student.id}
          studentId={student.id}
        />
      )}
    </section>
  );
}

/* =========================================
   MOST ACTIVE USERS
========================================= */

function ActivityList({
  title,
  users,
}: {
  title: string;
  users: ActivityUser[];
}) {
  return (
    <div className="card">
      <h2
        style={{
          fontSize: '18px',
          marginBottom: '14px',
        }}
      >
        {title}
      </h2>

      <div
        style={{
          display: 'grid',
          gap: '10px',
        }}
      >
        {users.length ? (
          users.slice(0, 5).map((user) => (
            <div
              key={user.id || user.username}
              className="soft-panel"
              style={{
                padding: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div>
                <strong>{user.name}</strong>

                <div className="text-muted">
                  @{user.username}
                  {' • '}
                  {user.loginCount} logins
                </div>
              </div>

              <strong>
                {formatDuration(user.totalSeconds)}
              </strong>
            </div>
          ))
        ) : (
          <div className="text-muted">
            No activity recorded yet.
          </div>
        )}
      </div>
    </div>
  );
}