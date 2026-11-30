import { useEffect, useState } from 'react';
import { adminApi } from '../../api';
import { formatUkDateTime } from '../../utils/ukTime';

interface ClassReportRow {
  classId: string;
  batchId: string;
  classNumber: string;
  topic: string;
  scheduledAt: string;
  scheduledDurationMinutes: number;
  classStatus: string;

  attendance: {
    status: 'present' | 'absent' | 'unresolved';
    storedStatus: 'present' | 'absent' | null;
    source: 'live' | 'recorded' | 'legacy' | null;
    markedAt: string | null;
    credit: 0 | 1;
    zoomSyncStatus: 'pending' | 'completed' | 'unknown';
  };

  live: {
    verifiedDurationSeconds: number | null;
  };

  recording: {
    lectureId: string;
    title: string;
    status: 'pending' | 'available';
    reportedWatchSeconds: number | null;
    lastPositionSeconds: number | null;
    isCompleted: boolean | null;
    progressUpdatedAt: string | null;
  } | null;
}

interface ClassReport {
  studentId: string;
  scope: string;

  summary: {
    totalClasses: number;
    creditedClasses: number;
    liveCredits: number;
    recordedCredits: number;
    legacyCredits: number;
    absentClasses: number;
    unresolvedClasses: number;
  };

  classes: ClassReportRow[];
}

interface Props {
  studentId: string;
}

const formatDuration = (seconds: number | null): string => {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return 'Not recorded';
  }

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remaining = total % 60;

  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m ${remaining}s`;
  return `${remaining}s`;
};

const formatDate = (value: string | null): string =>
  value ? formatUkDateTime(value) : 'Not recorded';

const attendanceLabel = (
  attendance: ClassReportRow['attendance']
): string => {
  if (attendance.status === 'absent') return 'Absent';
  if (attendance.status === 'unresolved') return 'Unresolved';

  switch (attendance.source) {
    case 'live':
      return 'Present — Live';
    case 'recorded':
      return 'Present — Recording';
    default:
      return 'Present — Legacy';
  }
};

export default function StudentClassReport({ studentId }: Props) {
  const [report, setReport] = useState<ClassReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadReport = async () => {
      setLoading(true);
      setError('');
      setReport(null);

      try {
        const res = await adminApi.getStudentClassReport(studentId);
        const data = res.data?.report as ClassReport | undefined;

        if (
          !data ||
          data.studentId !== studentId ||
          !data.summary ||
          !Array.isArray(data.classes)
        ) {
          throw new Error('Invalid class-report response');
        }

        if (!cancelled) {
          setReport(data);
        }
      } catch (err: unknown) {
        if (cancelled) return;

        const apiError = err as {
          response?: {
            status?: number;
            data?: { message?: string };
          };
          message?: string;
        };

        const status = apiError.response?.status;

        setError(
          apiError.response?.data?.message ||
            (status === 401
              ? 'Your session has expired. Please log in again.'
              : status === 403
                ? 'You do not have permission to view this report.'
                : apiError.message || 'Unable to load class report')
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadReport();

    return () => {
      cancelled = true;
    };
  }, [studentId, refreshCount]);

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading student class report...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <div className="alert alert-error">{error}</div>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: '12px' }}
          onClick={() => setRefreshCount((count) => count + 1)}
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!report) return null;

  const { summary, classes } = report;

  const cards = [
    { label: 'Weekend Classes', value: summary.totalClasses },
    { label: 'Attendance Credits', value: summary.creditedClasses },
    { label: 'Live Credits', value: summary.liveCredits },
    { label: 'Recording Credits', value: summary.recordedCredits },
    { label: 'Legacy Credits', value: summary.legacyCredits },
    { label: 'Absent', value: summary.absentClasses },
    { label: 'Unresolved', value: summary.unresolvedClasses },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h3>Weekend Classes &amp; Recordings</h3>
          <p className="page-subtitle">
            Current batches · Saturday and Sunday in UK time
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setRefreshCount((count) => count + 1)}
        >
          Refresh Report
        </button>
      </div>

      <div className="grid-4" style={{ marginBottom: '20px' }}>
        {cards.map((card) => (
          <div className="stat-card" key={card.label}>
            <div>
              <div className="stat-label">{card.label}</div>
              <div className="stat-value">{card.value}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Class</th>
              <th>Scheduled Date</th>
              <th>Class Status</th>
              <th>Attendance</th>
              <th>Live Duration</th>
              <th>Recording</th>
              <th>Reported Watch Time</th>
              <th>Progress Updated</th>
              <th>Credit</th>
            </tr>
          </thead>

          <tbody>
            {classes.map((cls) => (
              <tr key={cls.classId}>
                <td>
                  <strong>{cls.topic}</strong>
                  <div className="text-muted">
                    Class {cls.classNumber}
                  </div>
                </td>

                <td>{formatDate(cls.scheduledAt)}</td>

                <td>{cls.classStatus}</td>

                <td>
                  {attendanceLabel(cls.attendance)}
                  {cls.attendance.status === 'unresolved' && (
                    <div className="text-muted">
                      Zoom sync: {cls.attendance.zoomSyncStatus}
                    </div>
                  )}
                </td>

                <td>
                  {formatDuration(cls.live.verifiedDurationSeconds)}
                </td>

                <td>
                  {cls.recording ? (
                    <>
                      <strong>{cls.recording.title}</strong>
                      <div className="text-muted">
                        {cls.recording.status}
                      </div>
                      <div className="text-muted">
                        {cls.recording.isCompleted === true
                          ? 'Progress: Completed'
                          : cls.recording.isCompleted === false
                            ? 'Progress: Incomplete'
                            : 'Progress: Not recorded'}
                      </div>
                    </>
                  ) : (
                    'No linked recording'
                  )}
                </td>

                <td>
                  {cls.recording
                    ? formatDuration(cls.recording.reportedWatchSeconds)
                    : '—'}
                </td>

                <td>
                  {cls.recording
                    ? formatDate(cls.recording.progressUpdatedAt)
                    : '—'}
                </td>

                <td>{cls.attendance.credit}</td>
              </tr>
            ))}

            {!classes.length && (
              <tr>
                <td
                  colSpan={9}
                  style={{ textAlign: 'center', padding: '24px' }}
                >
                  No weekend classes found in this student's current
                  batches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-muted" style={{ marginTop: '14px' }}>
        Each class contributes at most one attendance credit. Recording
        watch time is reported progress, not independently verified
        viewing time. Progress Updated is not an exact watch date.
        Unresolved attendance is not counted as an absence.
      </p>
    </div>
  );
}