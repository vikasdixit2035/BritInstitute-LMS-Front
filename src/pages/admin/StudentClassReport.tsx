import { formatCoveragePercentage } from '../../utils/recordingHeartbeat';
import { useAttendanceRefresh } from '../../components/useAttendanceRefresh';
import type { AttendanceSummary, AttendanceStatus, ClassAttendance } from '../../utils/attendance';
import ZoomAttendanceReview from './ZoomAttendanceReview';

import { useEffect, useState } from 'react';
import { adminApi, superAdminApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { formatUkDateTime } from '../../utils/ukTime';

type LiveStatus = AttendanceStatus;

type RecordingStatus =
  | 'completed'
  | 'in_progress'
  | 'not_watched'
  | 'not_available';

interface ClassReportRow extends ClassAttendance {
  classId: string;
  batchId: string;
  batchName: string;
  classNumber: string;
  topic: string;
  scheduledAt: string;
  scheduledDurationMinutes: number;
  classStatus: string;
  isUpcoming: boolean;

  attendance: {
    status: LiveStatus;
    storedStatus: 'present' | 'absent' | null;
    source: 'live' | 'recorded' | 'legacy' | 'manual' | null;
    markedAt: string | null;
    credit: number;
    zoomSyncStatus: string;
    isManualOverride: boolean;
    manualReason: string | null;
    manualMarkedAt: string | null;
  };

  live: {
    status: LiveStatus;
    verifiedDurationSeconds: number | null;
    canEdit: boolean;
  };

  recording: {
    lectureId: string;
    title: string;
    status: string;
    viewingStatus: RecordingStatus;
    reportedWatchSeconds: number;
    completionPercentage: number | null;
    historicalCompletion: boolean;
    lastPositionSeconds: number;
    isCompleted: boolean;
    progressUpdatedAt: string | null;
  } | null;

  overallCoverage: 'completed' | 'incomplete' | 'pending' | 'cancelled';
}

interface RecordingRow {
  lectureId: string;
  classId: string | null;
  batchId: string;
  title: string;
  status: RecordingStatus;
  watchDuration: number;
  completionPercentage: number | null;
  historicalCompletion: boolean;
  lastPosition: number;
  lastProgressUpdate: string | null;
}

interface ClassReport {
  studentId: string;
  attendanceRevision?: string;

  student: {
    _id: string;
    name: string;
    username: string;
  };

  batches: {
    _id: string;
    name: string;
  }[];
  currentBatches?: { _id: string; name: string }[];

  summary: AttendanceSummary & {
    totalClasses: number;
    totalConductedClasses: number;
    upcomingClasses: number;
    liveAttended: number;
    liveAbsent: number;
    liveAttendancePercentage: number;
    totalRecordedLectures: number;
    availableRecordedLectures: number;
    recordedCompleted: number;
    recordedInProgress: number;
    recordedNotWatched: number;
    totalUniqueWatchedSeconds: number;
    coveredClasses: number;
    overallCoveragePercentage: number;
    manualAttendanceCount: number;
    unresolvedClasses: number;
  };

  classes: ClassReportRow[];
  recordings: RecordingRow[];
}

interface Props {
  studentId: string;
}

const formatDuration = (
  seconds: number | null
): string => {
  if (
    seconds === null ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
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
  value ? formatUkDateTime(value) : '—';

const statusLabels: Record<string, string> = {
  present: 'Present',
  absent: 'Absent',
  pending: 'Attendance Verification Pending',
  upcoming: 'Upcoming',
  cancelled: 'Cancelled',
  recorded: 'Recorded',
  live: 'Live',
  unresolved: 'Attendance Verification Pending',
  historical_unverified: 'Historical · verification pending',
  completed: 'Completed',
  in_progress: 'In Progress',
  not_watched: 'Not Watched',
  not_available: 'Not Available',
  incomplete: 'Incomplete',
};

const getStatusStyle = (
  status: string
): React.CSSProperties => {
  let background = '#f1f5f9';
  let color = '#475569';

  if (status === 'present' || status === 'completed') {
    background = '#dcfce7';
    color = '#166534';
  }

  if (status === 'absent' || status === 'not_watched') {
    background = '#fee2e2';
    color = '#991b1b';
  }

  if (
    status === 'in_progress' ||
    status === 'unresolved' ||
    status === 'incomplete'
  ) {
    background = '#fef3c7';
    color = '#92400e';
  }

  if (status === 'pending') {
    background = '#dbeafe';
    color = '#1e40af';
  }

  return {
    display: 'inline-block',
    padding: '5px 10px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    background,
    color,
  };
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span style={getStatusStyle(status)}>
      {statusLabels[status] || status}
    </span>
  );
}

export default function StudentClassReport({
  studentId,
}: Props) {
  const { user } = useAuth();

  const isSuperAdmin = user?.role === 'superadmin';

  const [report, setReport] =
    useState<ClassReport | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  const [activeTab, setActiveTab] = useState<
    'classes' | 'recordings'
  >('classes');

  const [classFilter, setClassFilter] = useState('all');
  const [recordingFilter, setRecordingFilter] =
    useState('all');

  const [search, setSearch] = useState('');

  const [editingClass, setEditingClass] =
    useState<ClassReportRow | null>(null);

  const [selectedStatus, setSelectedStatus] =
    useState<'present' | 'absent'>('present');

  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    setReport(null);
    setLoading(true);
    setEditingClass(null);
    setReason('');
    setSaveError('');
    setSuccess('');
  }, [studentId]);

  useEffect(() => {
    let cancelled = false;

    const loadReport = async () => {
      setError('');

      try {
        const res =
          await adminApi.getStudentClassReport(studentId);

        const data = res.data?.report as
          | ClassReport
          | undefined;

        if (
          !data ||
          data.studentId !== studentId ||
          !data.summary ||
          !Array.isArray(data.classes) ||
          !Array.isArray(data.recordings)
        ) {
          throw new Error('Invalid class report response');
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

        setError(
          apiError.response?.data?.message ||
            apiError.message ||
            'Unable to load student report'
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

  useAttendanceRefresh(studentId, report?.attendanceRevision, () => setRefreshCount(count => count + 1), studentId);

  const openAttendanceEditor = (
    cls: ClassReportRow
  ) => {
    if (!isSuperAdmin || !cls.live.canEdit) return;

    setEditingClass(cls);

    setSelectedStatus(
      cls.live.status === 'absent'
        ? 'absent'
        : 'present'
    );

    setReason('');
    setSaveError('');
    setSuccess('');
  };

  const closeAttendanceEditor = () => {
    if (saving) return;

    setEditingClass(null);
    setReason('');
    setSaveError('');
  };

  const saveAttendance = async () => {
    if (!editingClass || !isSuperAdmin || saving) return;

    if (!reason.trim()) {
      setSaveError(
        'Please enter a reason for the attendance correction.'
      );
      return;
    }

    setSaving(true);
    setSaveError('');

    try {
      await superAdminApi.updateStudentAttendance(
        studentId,
        editingClass.classId,
        {
          status: selectedStatus,
          reason: reason.trim(),
        }
      );

      setSuccess(
        `Class ${editingClass.classNumber} attendance updated successfully.`
      );

      setEditingClass(null);
      setReason('');

      setRefreshCount(count => count + 1);

    } catch (err: unknown) {
      const apiError = err as {
        response?: {
          data?: { message?: string };
        };
        message?: string;
      };

      setSaveError(
        apiError.response?.data?.message ||
          apiError.message ||
          'Unable to update attendance'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading || (report && report.studentId !== studentId)) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading student attendance report...</span>
      </div>
    );
  }

  if (error && !report) {
    return (
      <div>
        <div className="alert alert-error">
          {error}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: '12px' }}
          onClick={() =>
            setRefreshCount(count => count + 1)
          }
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!report) return null;

  const { summary, classes, recordings } = report;

  const cards = [
    {
      label: 'Classes Conducted',
      value: summary.totalConductedClasses,
      color: '#1e293b',
    },
    {
      label: 'Live Attended',
      value: summary.liveAttended,
      color: '#16a34a',
    },
    {
      label: 'Live Absent',
      value: summary.liveAbsent,
      color: '#dc2626',
    },
    {
      label: 'Live Attendance',
      value: `${summary.liveAttendancePercentage}%`,
      color: '#2563eb',
    },
    {
      label: 'Available Recordings',
      value: summary.availableRecordedLectures,
      color: '#1e293b',
    },
    {
      label: 'Recordings Completed',
      value: summary.recordedCompleted,
      color: '#16a34a',
    },
    {
      label: 'Recordings In Progress',
      value: summary.recordedInProgress,
      color: '#d97706',
    },
    {
      label: 'Recordings Not Watched',
      value: summary.recordedNotWatched,
      color: '#dc2626',
    },
    {
      label: 'Recorded Attendance',
      value: `${summary.recordedAttendancePercentage}%`,
      color: '#16a34a',
    },
    {
      label: 'Pending Verification',
      value: summary.pendingVerificationClasses,
      color: '#2563eb',
    },
    {
      label: 'Overall Class Coverage',
      value: `${summary.overallCoveragePercentage}% (${summary.coveredClasses}/${summary.overallCoverageClasses})`,
      color: '#2563eb',
    },
    {
      label: 'Unique Recording Time',
      value: formatDuration(summary.totalUniqueWatchedSeconds),
      color: '#1e293b',
    },
    {
      label: 'Upcoming Classes',
      value: summary.upcomingClasses,
      color: '#2563eb',
    },
    {
      label: 'Manual Corrections',
      value: summary.manualAttendanceCount,
      color: '#7c3aed',
    },
    {
      label: 'Historical Unverified',
      value: summary.historicalUnverifiedClasses,
      color: '#d97706',
    },
  ];

  const searchText = search.trim().toLowerCase();

  const filteredClasses = classes.filter(cls => {
    const matchesSearch =
      !searchText ||
      `${cls.classNumber} ${cls.topic} ${cls.batchName}`
        .toLowerCase()
        .includes(searchText);

    if (!matchesSearch) return false;

    if (classFilter === 'upcoming') {
      return cls.isUpcoming;
    }

    if (classFilter === 'cancelled') return cls.cancelled;
    if (classFilter === 'pending') return cls.completed && !cls.creditSource && !cls.historicalUnverified &&
      (cls.live.status === 'pending' || cls.live.status === 'unresolved');
    if (classFilter === 'historical_unverified') return Boolean(cls.historicalUnverified);
    if (classFilter === 'recorded') return cls.recorded;
    if (classFilter === 'manual') {
      return cls.attendance.isManualOverride;
    }

    if (classFilter === 'previous') {
      return cls.classStatus === 'ended';
    }

    if (classFilter === 'all') return true;

    return cls.live.status === classFilter;
  });

  const filteredRecordings = recordings.filter(item => {
    const matchesSearch =
      !searchText ||
      item.title.toLowerCase().includes(searchText);

    const matchesStatus =
      recordingFilter === 'all' ||
      item.status === recordingFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div>

      {/* Student Information */}

      <div className="page-header">
        <div>
          <h3>Student Attendance &amp; Analytics</h3>
          {report.currentBatches && <p>Current batch: {report.currentBatches.map(batch => batch.name).join(', ') || 'Not Assigned'}</p>}

          <p className="page-subtitle">
            {report.student?.name} — @{report.student?.username}
          </p>

          <p className="text-muted">
            {report.batches?.map(batch => batch.name).join(', ')}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() =>
            setRefreshCount(count => count + 1)
          }
        >
          Refresh Report
        </button>
      </div>

      {success && (
        <div
          className="alert alert-success"
          style={{
            marginBottom: '16px',
            background: '#dcfce7',
            color: '#166534',
            padding: '12px',
            borderRadius: '8px',
          }}
        >
          {success}
        </div>
      )}

      {/* Analytics Summary */}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        {cards.map(card => (
          <div
            className="stat-card"
            key={card.label}
          >
            <div>
              <div className="stat-label">
                {card.label}
              </div>

              <div
                className="stat-value"
                style={{ color: card.color }}
              >
                {card.value}
              </div>
            </div>
          </div>
        ))}
      </div>

      {error && <div className="alert alert-error" role="status">{error} The last loaded results are shown.</div>}

      {/* Report Tabs */}

      <div
        style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '18px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          className={`btn ${
            activeTab === 'classes'
              ? 'btn-primary'
              : 'btn-secondary'
          }`}
          onClick={() => {
            setActiveTab('classes');
            setSearch('');
          }}
        >
          Live Class Attendance ({classes.length})
        </button>

        <button
          type="button"
          className={`btn ${
            activeTab === 'recordings'
              ? 'btn-primary'
              : 'btn-secondary'
          }`}
          onClick={() => {
            setActiveTab('recordings');
            setSearch('');
          }}
        >
          Recorded Lectures ({recordings.length})
        </button>
      </div>

      {/* Search and Filters */}

      <div
        style={{
          display: 'flex',
          gap: '12px',
          marginBottom: '18px',
          flexWrap: 'wrap',
        }}
      >
        <input
          className="form-input"
          placeholder="Search class or lecture..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ maxWidth: '300px' }}
        />

        {activeTab === 'classes' ? (
          <select
            className="form-select"
            value={classFilter}
            onChange={e => setClassFilter(e.target.value)}
            style={{ maxWidth: '220px' }}
          >
            <option value="all">All Classes</option>
            <option value="previous">Previous Classes</option>
            <option value="upcoming">Upcoming Classes</option>
            <option value="cancelled">Cancelled</option>
            <option value="pending">Pending Verification</option>
            <option value="historical_unverified">Historical Unverified</option>
            <option value="recorded">Recorded Attendance</option>
            <option value="present">Present</option>
            <option value="absent">Absent</option>
            <option value="unresolved">Awaiting evidence review</option>
            <option value="manual">Manually Corrected</option>
          </select>
        ) : (
          <select
            className="form-select"
            value={recordingFilter}
            onChange={e =>
              setRecordingFilter(e.target.value)
            }
            style={{ maxWidth: '220px' }}
          >
            <option value="all">All Recordings</option>
            <option value="completed">Completed</option>
            <option value="in_progress">In Progress</option>
            <option value="not_watched">Not Watched</option>
            <option value="not_available">Not Available</option>
          </select>
        )}
      </div>

      {/* Live Class Report */}

      {activeTab === 'classes' && (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Class</th>
                <th>Scheduled Date</th>
                <th>Live Attendance</th>
                <th>Recording Status</th>
                <th>Unique Content Watched</th>
                <th>Coverage</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredClasses.map(cls => (
                <tr key={cls.classId}>
                  <td>
                    <strong>
                      Class {cls.classNumber}
                    </strong>

                    <div>{cls.topic}</div>

                    <small className="text-muted">
                      {cls.batchName}
                    </small>
                  </td>

                  <td>
                    {formatDate(cls.scheduledAt)}

                    <div className="text-muted">
                      {cls.classStatus}
                    </div>
                  </td>

                  <td>
                    <StatusBadge
                      status={cls.historicalUnverified ? 'historical_unverified' : cls.isUpcoming ? 'upcoming' : cls.live.status}
                    />

                    {cls.attendance.isManualOverride && (
                      <div
                        style={{
                          color: '#7c3aed',
                          fontSize: '11px',
                          marginTop: '5px',
                        }}
                      >
                        Manually Corrected
                      </div>
                    )}

                    {cls.attendance.manualReason && (
                      <div
                        className="text-muted"
                        style={{ fontSize: '11px' }}
                      >
                        {cls.attendance.manualReason}
                      </div>
                    )}

                    {isSuperAdmin && cls.completed && (cls.live.status === 'unresolved' || cls.live.status === 'pending') && (
                      <div className="text-muted">
                        Zoom: {cls.attendance.zoomSyncStatus}
                      </div>
                    )}
                  </td>

                  <td>
                    <StatusBadge
                      status={
                        (cls.recorded ? 'recorded' : cls.recording?.viewingStatus) ||
                        'not_available'
                      }
                    />
                  </td>

                  <td>
                    {cls.recording
                      ? `${formatCoveragePercentage(cls.recording.completionPercentage)}${cls.recording.historicalCompletion ? ' · Prior completion' : ''}`
                      : '—'}
                  </td>

                  <td>
                    <StatusBadge
                      status={cls.historicalUnverified ? 'historical_unverified' :
                        cls.creditSource === 'legacy' ? 'completed' : cls.creditSource ?? cls.overallCoverage}
                    />
                  </td>

                  <td>
                    {isSuperAdmin && cls.live.canEdit ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          openAttendanceEditor(cls)
                        }
                      >
                        Edit Attendance
                      </button>
                    ) : (
                      <span className="text-muted">
                        {cls.isUpcoming
                          ? 'Upcoming'
                          : '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}

              {!filteredClasses.length && (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      textAlign: 'center',
                      padding: '24px',
                    }}
                  >
                    No classes found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Recorded Lecture Report */}

      {activeTab === 'recordings' && (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Recorded Lecture</th>
                <th>Viewing Status</th>
                <th>Unique Content Watched</th>
                <th>Last Position</th>
                <th>Last Progress Update</th>
              </tr>
            </thead>

            <tbody>
              {filteredRecordings.map(item => (
                <tr key={item.lectureId}>
                  <td>
                    <strong>{item.title}</strong>

                    {!item.classId && (
                      <div className="text-muted">
                        Additional Recording
                      </div>
                    )}
                  </td>

                  <td>
                    <StatusBadge status={item.status} />
                  </td>

                  <td>
                    {formatCoveragePercentage(item.completionPercentage)}{item.historicalCompletion ? ' · Prior completion' : ''}
                  </td>

                  <td>
                    {formatDuration(item.lastPosition)}
                  </td>

                  <td>
                    {formatDate(item.lastProgressUpdate)}
                  </td>
                </tr>
              ))}

              {!filteredRecordings.length && (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      textAlign: 'center',
                      padding: '24px',
                    }}
                  >
                    No recorded lectures found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Manual Attendance Modal */}

      {editingClass && (
        <div
          className="modal-overlay"
          onClick={e => {
            if (e.target === e.currentTarget) {
              closeAttendanceEditor();
            }
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Edit student attendance"
            style={{ maxWidth: '520px' }}
          >
            <div className="modal-header">
              <div>
                <h2>Edit Live Attendance</h2>

                <p className="text-muted">
                  {report.student?.name}
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                disabled={saving}
                onClick={closeAttendanceEditor}
              >
                X
              </button>
            </div>

            <div
              style={{
                background: '#f1f5f9',
                padding: '14px',
                borderRadius: '8px',
                marginBottom: '18px',
              }}
            >
              <strong>
                Class {editingClass.classNumber}
              </strong>

              <div>{editingClass.topic}</div>

              <div className="text-muted">
                {formatDate(editingClass.scheduledAt)}
              </div>

              <div style={{ marginTop: '8px' }}>
                Current status:{' '}
                <StatusBadge
                  status={editingClass.live.status}
                />
              </div>
            </div>

            <ZoomAttendanceReview key={editingClass.classId} classId={editingClass.classId} studentId={studentId} />

            {saveError && (
              <div className="alert alert-error">
                {saveError}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">
                Live Attendance Status
              </label>

              <select
                className="form-select"
                value={selectedStatus}
                disabled={saving}
                onChange={e =>
                  setSelectedStatus(
                    e.target.value as 'present' | 'absent'
                  )
                }
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                Reason for Correction *
              </label>

              <textarea
                className="form-textarea"
                rows={4}
                maxLength={500}
                value={reason}
                disabled={saving}
                onChange={e => setReason(e.target.value)}
                placeholder="Enter verified reason for changing attendance..."
              />
            </div>

            <div className="alert alert-info">
              This correction updates live attendance only.
              Recorded lecture progress will remain unchanged.
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={saving}
                onClick={closeAttendanceEditor}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn btn-primary"
                disabled={saving || !reason.trim()}
                onClick={() => void saveAttendance()}
              >
                {saving
                  ? 'Saving Attendance...'
                  : 'Save Attendance'}
              </button>
            </div>
          </div>
        </div>
      )}

      <p
        className="text-muted"
        style={{ marginTop: '18px', fontSize: '12px' }}
      >
        Report totals cover current and historical batches. Live attendance uses resolved live classes. Recorded attendance and overall coverage use all completed classes.
        Each covered class earns one overall credit. Pending and unresolved rows remain visible for review.
      </p>
    </div>
  );
}
