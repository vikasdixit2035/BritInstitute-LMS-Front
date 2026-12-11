import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { attendanceLabel } from '../../utils/attendance';
import type { ClassAttendance } from '../../utils/attendance';
import { formatUkDateTime } from '../../utils/ukTime';

export const statuses: Record<string, string> = {
  active: 'Active', inactive: 'Inactive', highly_inactive: 'Highly Inactive', critical: 'Critical',
  pending_verification: 'Pending Verification',
};

type BatchRef = { id: string; name: string | null };
export interface Learner {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  currentBatches: BatchRef[];
  previousBatches: BatchRef[];
  lastTransferAt?: string;
  lastLoginAt?: string;
  lastLiveAt?: string;
  lastRecordingAt?: string;
  lastMentoringAt?: string;
  missedClasses: number;
  overallCoveragePercentage: number | null;
  liveAttendancePercentage?: number;
  recordedAttendancePercentage?: number;
  inactiveSince?: string;
  inactiveDays: number | null;
  status: string;
}

interface Recording {
  lectureId: string;
  classId: string | null;
  batchId: string;
  title: string;
  status: string;
  watchDuration?: number;
  uniqueWatchedSeconds?: number;
  completionPercentage?: number | null;
  lastProgressUpdate?: string | null;
}

export interface LearnerDetails {
  report: {
    attendanceRevision?: string;
    summary?: Pick<Learner, 'overallCoveragePercentage' | 'liveAttendancePercentage' | 'recordedAttendancePercentage'>;
    batches: { _id: string; name: string }[];
    classes: (ClassAttendance & { topic: string; classNumber?: string | number; batchName: string; scheduledAt: string;
      attendance?: { source?: string | null } })[];
    recordings: Recording[];
  };
  batches: { transfers: { from: BatchRef; to: BatchRef; transferredAt: string; actorId: string | null; actorName: string | null }[] };
  mentoring: { _id: string; topic: string; dateTime: string; mentor?: { name?: string }; duration?: number; status?: string }[];
  verified: { _id: string; attendedAt: string; source?: string }[];
}

export const date = (value?: string | null) => value && Number.isFinite(Date.parse(value))
  ? formatUkDateTime(value, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
  : '—';

export const initials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase() || '—';

export const batchNames = (batches: BatchRef[]) => batches.map(batch => batch.name ?? batch.id).join(', ');

const statusTones: Record<string, string> = {
  active: 'green', inactive: 'amber', highly_inactive: 'orange', critical: 'red', pending_verification: 'amber',
};

export function Badge({ tone = 'neutral', children }: { tone?: string; children: ReactNode }) {
  return <span className={`learner-badge learner-badge--${tone}`}>{children}</span>;
}

export function EngagementBadge({ status }: { status: string }) {
  return <Badge tone={statusTones[status]}>{statuses[status] ?? 'Unavailable'}</Badge>;
}

function percentage(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
}

function Progress({ value, label }: { value: number | null | undefined; label: string }) {
  const amount = percentage(value);
  return amount === null ? <span className="learner-muted">Unavailable</span> : (
    <div className="learner-progress">
      <strong>{amount}%</strong>
      <progress max={100} value={amount} aria-label={label} />
    </div>
  );
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return <div className="learner-empty"><strong>{title}</strong><p>{message}</p>{action}</div>;
}

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'attendance', label: 'Attendance History' },
  { id: 'recordings', label: 'Recorded Lectures' },
  { id: 'mentoring', label: '1:1 Mentoring' },
  { id: 'transfers', label: 'Batch Transfer History' },
] as const;
type Tab = typeof tabs[number]['id'];

function ReportTable({ columns, children, label }: { columns: string[]; children: ReactNode; label: string }) {
  return (
    <div className="learner-table-scroll learner-report-table" tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead><tr>{columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const creditLabels: Record<string, { label: string; tone: string }> = {
  live: { label: 'Live Credit', tone: 'green' },
  recorded: { label: 'Recorded Credit', tone: 'blue' },
  legacy: { label: 'Historical Credit', tone: 'neutral' },
};

const attendanceTones: Record<string, string> = { present: 'green', absent: 'red', unresolved: 'amber', pending: 'amber' };
const sourceLabels: Record<string, string> = { manual: 'Manual verification', live: 'Live', recorded: 'Recording', legacy: 'Historical' };
const recordingLabels: Record<string, string> = {
  completed: 'Completed', in_progress: 'In progress', not_available: 'Unavailable', not_watched: 'Not watched',
};

function elapsed(seconds?: number | null) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return '—';
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  return minutes ? `${minutes}m ${whole % 60}s` : `${whole}s`;
}

function Overview({ learner, details }: { learner: Learner; details?: LearnerDetails }) {
  const summary = details?.report.summary ?? learner;
  const metrics = [
    { title: 'Overall attendance', value: <Progress value={summary.overallCoveragePercentage} label="Overall attendance" />, featured: true },
    { title: 'Live attendance', value: <Progress value={summary.liveAttendancePercentage} label="Live attendance" /> },
    { title: 'Recorded attendance', value: <Progress value={summary.recordedAttendancePercentage} label="Recorded attendance" /> },
    { title: 'Engagement status', value: <EngagementBadge status={learner.status} /> },
    { title: 'Total inactive days', value: learner.inactiveDays ?? '—' },
    { title: 'Total classes missed', value: learner.missedClasses ?? '—' },
    { title: 'Last live class attended', value: date(learner.lastLiveAt) },
    { title: 'Last recorded lecture watched', value: date(learner.lastRecordingAt) },
    { title: 'Last attended 1:1 session', value: date(learner.lastMentoringAt) },
    { title: 'Last LMS login', value: date(learner.lastLoginAt) },
  ];
  return (
    <>
      <div className="learner-report-caption"><h3>Activity overview</h3><span>Dates and times in UK time</span></div>
      <div className="learner-overview-grid">
        {metrics.map(metric => <div className={`learner-overview-card${metric.featured ? ' learner-overview-card--featured' : ''}`} key={metric.title}>
          <span>{metric.title}</span><div>{metric.value}</div>
        </div>)}
      </div>
    </>
  );
}

function AttendanceHistory({ details }: { details: LearnerDetails }) {
  const rows = [...details.report.classes].sort((a, b) => Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt));
  if (!rows.length) return <EmptyState title="No attendance history" message="There are no class records available for this learner." />;
  return (
    <ReportTable columns={['Class date', 'Batch name', 'Class number', 'Class topic', 'Attendance status', 'Attendance source']} label="Attendance history">
      {rows.map(row => {
        const label = attendanceLabel(row);
        const tone = row.upcoming || row.historicalUnverified ? 'neutral' : attendanceTones[row.liveStatus];
        const credit = row.creditSource ? creditLabels[row.creditSource] : undefined;
        const source = row.attendance?.source;
        return (
          <tr key={row.classId}>
            <td className="learner-nowrap">{date(row.scheduledAt)}</td>
            <td>{row.batchName || '—'}</td><td>{row.classNumber ?? '—'}</td>
            <td><strong>{row.topic}</strong></td><td><Badge tone={tone}>{label}</Badge></td>
            <td><div className="learner-cell-stack">
              {credit && <Badge tone={credit.tone}>{credit.label}</Badge>}
              {row.recorded && row.creditSource === 'live' && <Badge tone="blue">Recorded Credit</Badge>}
              {source ? <span className="learner-muted">{sourceLabels[source] ?? source}</span> : !credit && '—'}
            </div></td>
          </tr>
        );
      })}
    </ReportTable>
  );
}

function RecordingHistory({ details }: { details: LearnerDetails }) {
  const rows = [...(details.report.recordings ?? [])].sort((a, b) =>
    (Date.parse(b.lastProgressUpdate ?? '') || 0) - (Date.parse(a.lastProgressUpdate ?? '') || 0));
  const batches = new Map(details.report.batches.map(batch => [batch._id, batch.name]));
  const recordedCredits = new Set(details.report.classes.filter(row => row.recorded).map(row => row.classId));
  if (!rows.length) return <EmptyState title="No recorded lectures" message="There are no recording records available for this learner." />;
  return (
    <ReportTable columns={['Lecture title', 'Batch', 'Watched duration', 'Completion', 'Last recorded activity', 'Attendance credit']} label="Recorded lecture history">
      {rows.map(row => (
        <tr key={row.lectureId}>
          <td><strong>{row.title}</strong><div className="learner-muted">{recordingLabels[row.status] ?? '—'}</div></td>
          <td>{batches.get(row.batchId) ?? '—'}</td>
          <td className="learner-nowrap">{elapsed(row.uniqueWatchedSeconds || (row.watchDuration ?? row.uniqueWatchedSeconds))}</td>
          <td><Progress value={row.completionPercentage} label={`Completion for ${row.title}`} /></td>
          <td className="learner-nowrap">{date(row.lastProgressUpdate)}</td>
          <td>{row.classId && recordedCredits.has(row.classId)
            ? <Badge tone="blue">Recorded Credit</Badge> : '—'}</td>
        </tr>
      ))}
    </ReportTable>
  );
}

function MentoringHistory({ details, verifying, onVerify }: Pick<ReportProps, 'verifying' | 'onVerify'> & { details: LearnerDetails }) {
  const verified = new Map(details.verified.map(item => [item._id, item]));
  if (!details.mentoring.length) return <EmptyState title="No mentoring sessions" message="No completed 1:1 sessions are available for this learner." />;
  return (
    <ReportTable columns={['Session date', 'Session', 'Mentor', 'Duration', 'Booking status', 'Attendance verification']} label="Mentoring history">
      {details.mentoring.map(row => {
        const evidence = verified.get(row._id);
        return (
          <tr key={row._id}>
            <td className="learner-nowrap">{date(row.dateTime)}</td><td><strong>{row.topic}</strong></td>
            <td>{row.mentor?.name ?? 'Unavailable'}</td>
            <td className="learner-nowrap">{typeof row.duration === 'number' ? `${row.duration} min` : 'Unavailable'}</td>
            <td><Badge>{row.status ?? 'Completed'}</Badge></td>
            <td>
              {evidence ? <div className="learner-cell-stack">
                <Badge tone="green">Verified attendance</Badge>
                <span className="learner-muted">{date(evidence.attendedAt)}</span>
              </div> : <div className="learner-cell-stack">
                <Badge tone="amber">Pending Verification</Badge>
                <details className="learner-verification">
                  <summary>Verify attendance</summary>
                  <form onSubmit={event => {
                    event.preventDefault();
                    const time = new FormData(event.currentTarget).get('attendedAt');
                    if (typeof time === 'string') onVerify(row._id, time);
                  }}>
                    <label>Verified time with UTC offset
                      <input className="learner-input" name="attendedAt" required />
                    </label>
                    <button className="learner-button learner-button--primary" disabled={!!verifying}>
                      {verifying === row._id ? 'Verifying…' : 'Confirm attendance'}
                    </button>
                  </form>
                </details>
              </div>}
            </td>
          </tr>
        );
      })}
    </ReportTable>
  );
}

function TransferHistory({ details }: { details: LearnerDetails }) {
  const transfers = [...details.batches.transfers].sort((a, b) => Date.parse(b.transferredAt) - Date.parse(a.transferredAt));
  if (!transfers.length) return <EmptyState title="No batch transfers recorded" message="Transfers will appear here when they are recorded for this learner." />;
  return (
    <ol className="learner-timeline">{transfers.map(item => (
      <li key={item.transferredAt + item.from.id + item.to.id}>
        <div className="learner-transfer">
          <time dateTime={item.transferredAt}>{date(item.transferredAt)}</time>
          <div className="learner-transfer-batches">
            <div><span>Previous batch</span><strong>{item.from.name ?? item.from.id}</strong></div>
            <span aria-hidden="true">→</span>
            <div><span>New batch</span><strong>{item.to.name ?? item.to.id}</strong></div>
          </div>
          <p>Transferred by <strong>{item.actorName ?? (item.actorId ? `Staff ID ${item.actorId}` : 'Unavailable')}</strong></p>
        </div>
      </li>
    ))}</ol>
  );
}

interface ReportProps {
  learner: Learner;
  details?: LearnerDetails;
  error: string;
  verifyError: string;
  verifying: string;
  onClose: () => void;
  onRetry: () => void;
  onVerify: (bookingId: string, time: string) => void;
}

export default function LearnerReport({ learner, details, error, verifyError, verifying, onClose, onRetry, onVerify }: ReportProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>('overview');

  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const trigger = document.activeElement;
    const bodyOverflow = document.body.style.overflow;
    const rootOverflow = document.documentElement.style.overflow;
    modal.showModal();
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      modal.close();
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = rootOverflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  const selectTab = (next: Tab) => {
    setTab(next);
    if (panel.current) panel.current.scrollTop = 0;
  };

  const moveTab = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const destination = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0, End: tabs.length - 1 }[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    const next = tabs[destination].id;
    selectTab(next);
    dialog.current?.querySelector<HTMLButtonElement>(`#learner-tab-${next}`)?.focus();
  };

  return (
    <dialog className="learner-dialog" ref={dialog} aria-labelledby="learner-report-title"
      onCancel={event => { event.preventDefault(); if (!verifying) onClose(); }}>
      <div className="learner-dialog-content">
        <header className="learner-report-header">
          <div className="learner-avatar learner-avatar--report" aria-hidden="true">{initials(learner.name)}</div>
          <div className="learner-report-identity">
            <div className="learner-report-kicker">Learner report</div>
            <h2 id="learner-report-title">{learner.name}</h2>
            <div className="learner-report-meta">
              <span>{learner.email || 'Email unavailable'}</span><span>{batchNames(learner.currentBatches) || 'Not Assigned'}</span>
            </div>
          </div>
          <EngagementBadge status={learner.status} />
          <button className="learner-close" type="button" onClick={onClose} disabled={!!verifying}
            aria-label="Close learner report" autoFocus>×</button>
        </header>
        <div className="learner-tabs" role="tablist" aria-label="Learner report sections">
          {tabs.map(({ id, label }, index) => (
            <button key={id} id={`learner-tab-${id}`} type="button" role="tab" aria-selected={id === tab}
              aria-controls="learner-tab-panel" tabIndex={id === tab ? 0 : -1}
              onClick={() => selectTab(id)} onKeyDown={event => moveTab(event, index)}>{label}</button>
          ))}
        </div>
        <div ref={panel} className="learner-report-body" role="tabpanel" id="learner-tab-panel"
          aria-labelledby={`learner-tab-${tab}`} tabIndex={0}>
          {tab === 'overview' && <Overview learner={learner} details={details} />}
          {error && <div className="learner-alert" role="alert">{error}
            <button className="learner-button" type="button" onClick={onRetry}>Retry</button>
          </div>}
          {tab !== 'overview' && !details && !error && <div className="learner-report-skeleton" role="status">
            <span className="learner-sr-only">Loading learner report</span>
            {[1, 2, 3].map(row => <div key={row} className="learner-skeleton" />)}
          </div>}
          {tab === 'attendance' && details && <AttendanceHistory details={details} />}
          {tab === 'recordings' && details && <RecordingHistory details={details} />}
          {tab === 'mentoring' && details && <>
            {verifyError && <div className="learner-alert" role="alert">{verifyError}</div>}
            <MentoringHistory details={details} verifying={verifying} onVerify={onVerify} />
          </>}
          {tab === 'transfers' && details && <TransferHistory details={details} />}
        </div>
      </div>
    </dialog>
  );
}
