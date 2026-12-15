import DashboardQuickActions from './DashboardQuickActions';
import OverviewPanels from '../../components/operations/Overview';
import EngagementCharts from './EngagementCharts';
import { useEffect, useState } from 'react';
import { superAdminApi } from '../../api';
import { useAttendanceRefresh } from '../../components/useAttendanceRefresh';
import { formatAttendancePercentage } from '../../utils/attendance';
import LearnerReport, { Badge, batchNames, date, EmptyState, EngagementBadge } from './LearnerReport';
import type { Learner, LearnerDetails } from './LearnerReport';
import './InactiveLearners.css';

const summaryCards = [
  ['total', 'Total Learners'], ['active', 'Active Learners'], ['inactive', 'Inactive Learners'],
] as const;
const columns = [
  'Student Name', 'Student Email', 'Current Batch', 'Live Attendance %', 'Recorded Attendance %',
  'Overall Attendance %', 'Last Live Class Attended', 'Last Recorded Lecture Watched', 'Inactive Reason',
];
const reasonLabels = {
  no_activity: 'No Activity for 14 Days',
  low_attendance: 'Attendance Below 40%',
  both: 'Both',
};
type InactiveLearner = Learner & { inactiveReason: keyof typeof reasonLabels };
const emptyFilters = { search: '', batch: '', reason: '' };
const number = new Intl.NumberFormat('en-GB');

interface Summary {
  counts: { _id: string; count: number }[];
  batches: { _id: string; name: string; inactive: number }[];
  notifications: { _id: string; name: string; notifications: { status: string; at: string } }[];
  evaluatedAt: string | null;
}

function LearnerSummary({ summary, loading }: { summary?: Summary; loading: boolean }) {
  const counts = new Map(summary?.counts.map(row => [row._id, row.count]));
  const total = summary?.counts.reduce((sum, row) => sum + row.count, 0);
  return (
    <div className="learner-kpis" aria-label="Engagement summary" aria-busy={loading}>
      {summaryCards.map(([key, label]) => (
        <div key={key} className="learner-kpi" data-category={key}>
          <span className="learner-kpi-label">{label}</span>
          {loading ? <span className="learner-skeleton learner-skeleton--number" /> :
            <strong>{summary ? number.format(key === 'total' ? total ?? 0 : counts.get(key) ?? 0) : '—'}</strong>}
        </div>
      ))}
    </div>
  );
}

function SummaryDetails({ summary }: { summary: Summary }) {
  return (
    <div className="learner-summary-details">
      <details>
        <summary>Inactive learners by batch <span>{summary.batches.length}</span></summary>
        {summary.batches.length ? (
          <div className="learner-breakdown">
            {summary.batches.map(batch => <div key={batch._id}><span>{batch.name}</span><strong>{number.format(batch.inactive)}</strong></div>)}
          </div>
        ) : <p className="learner-muted">No batches available.</p>}
      </details>
      <details>
        <summary>Recent engagement alerts <span>{summary.notifications.length}</span></summary>
        {summary.notifications.length ? (
          <div className="learner-alert-list">
            {summary.notifications.map(row => (
              <div key={row._id + row.notifications.at}>
                <strong>{row.name}</strong><EngagementBadge status={row.notifications.status} /><span>{date(row.notifications.at)}</span>
              </div>
            ))}
          </div>
        ) : <p className="learner-muted">No recent alerts.</p>}
      </details>
    </div>
  );
}

const percent = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const formatOverall = (value: number | null) => {
  if (value === null) return '—';
  // Keep the displayed value below the threshold even when it is less than 0.005 points away.
  return `${percent.format(value < 40 ? Math.min(value, 39.99) : value)}%`;
};

function LearnerTable({ rows, onSelect }: { rows: InactiveLearner[]; onSelect: (row: Learner) => void }) {
  return (
    <div className="learner-table-scroll learner-index-table" role="region" aria-label="Inactive learners" tabIndex={0}>
      <table>
        <thead><tr>{columns.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map(row => {
          const lowAttendance = row.overallCoveragePercentage !== null && row.overallCoveragePercentage < 40;
          return (
            <tr key={row._id}>
              <th scope="row"><button type="button" className="learner-student-link"
                aria-label={`View detailed report for ${row.name}`} onClick={() => onSelect(row)}>{row.name}</button></th>
              <td>{row.email || '—'}</td>
              <td>{batchNames(row.currentBatches) || 'Not Assigned'}</td>
              <td className="learner-number">{formatAttendancePercentage(row.liveAttendancePercentage)}</td>
              <td className="learner-number">{formatAttendancePercentage(row.recordedAttendancePercentage)}</td>
              <td className={lowAttendance ? 'learner-number learner-attendance-low' : 'learner-number'}>
                {formatOverall(row.overallCoveragePercentage)}
              </td>
              <td>{date(row.lastLiveAt)}</td>
              <td>{date(row.lastRecordingAt)}</td>
              <td><Badge tone="amber">{reasonLabels[row.inactiveReason]}</Badge></td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

export default function InactiveLearners({ dashboard = false }: { dashboard?: boolean }) {
  const [summary, setSummary] = useState<Summary>();
  const [summaryError, setSummaryError] = useState('');
  const [rows, setRows] = useState<InactiveLearner[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [inactiveTotal, setInactiveTotal] = useState<number>();
  const [loading, setLoading] = useState(!dashboard);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [listRetry, setListRetry] = useState(0);
  const [selected, setSelected] = useState<Learner>();
  const [details, setDetails] = useState<LearnerDetails>();
  const [detailsError, setDetailsError] = useState('');
  const [detailsRetry, setDetailsRetry] = useState(0);
  const [verifyError, setVerifyError] = useState('');
  const [verifying, setVerifying] = useState('');

  useEffect(() => {
    let active = true;
    const refresh = () => superAdminApi.getEngagementSummary().then(({ data }) => {
      if (active) { setSummary(data); setSummaryError(''); }
    }).catch(() => { if (active) setSummaryError('Unable to load engagement summary.'); });
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    if (dashboard) return;
    const controller = new AbortController();
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      void superAdminApi.getEngagement({ ...filters, page }, controller.signal).then(({ data }) => {
        if (controller.signal.aborted) return;
        setError('');
        setRows(data.rows);
        setTotal(data.total);
        setInactiveTotal(data.inactiveTotal);
        setPage(Math.min(page, Math.max(1, Math.ceil(data.total / 25))));
      }).catch(() => {
        if (!controller.signal.aborted) setError('Unable to load the engagement report.');
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    };
    const timer = window.setTimeout(refresh, 200);
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
      controller.abort();
    };
  }, [filters, page, dashboard, listRetry]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    void superAdminApi.getEngagementDetails(selected._id).then(({ data }) => {
      if (active) setDetails(data);
    }).catch(() => { if (active) setDetailsError('Unable to load learner details.'); });
    return () => { active = false; };
  }, [selected, detailsRetry]);
  useAttendanceRefresh(selected?._id, details?.report.attendanceRevision, () => {
    setDetailsRetry(previous => previous + 1);
  }, selected?._id);

  const updateFilters = (next: typeof filters) => {
    setPage(1);
    setFilters(next);
    setLoading(true);
    setError('');
  };
  const changePage = (next: number) => {
    setLoading(true);
    setError('');
    setPage(next);
  };
  const exportCsv = async () => {
    setExportError('');
    setExporting(true);
    try {
      const { data } = await superAdminApi.exportEngagement(filters);
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'inactive-learners.csv';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setExportError('Unable to export the engagement report.'); }
    finally { setExporting(false); }
  };
  const confirmAttendance = async (bookingId: string, time: string) => {
    if (!window.confirm('Confirm only if you have verified that this learner attended the session at the entered time.')) return;
    setVerifying(bookingId);
    setVerifyError('');
    try {
      await superAdminApi.verifyMentoringAttendance(bookingId, new Date(time).toISOString());
      if (selected) setDetails((await superAdminApi.getEngagementDetails(selected._id)).data);
      const [updatedReport, updatedSummary] = await Promise.all([
        superAdminApi.getEngagement({ ...filters, page }), superAdminApi.getEngagementSummary(),
      ]);
      setRows(updatedReport.data.rows);
      setTotal(updatedReport.data.total);
      setInactiveTotal(updatedReport.data.inactiveTotal);
      setSummary(updatedSummary.data);
    } catch { setVerifyError('Unable to save verification. Enter an attendance time within the session.'); }
    finally { setVerifying(''); }
  };

  const filtered = Object.values(filters).some(Boolean);
  const pageCount = Math.max(1, Math.ceil(total / 25));
  return (
    <section className="learner-workspace">
      <header className="learner-hero">
        <div>
          <h1>{dashboard ? 'Learner Engagement' : 'Inactive Learners'}</h1>
          <p>{dashboard ? 'Attendance and engagement across all batches.' : inactiveTotal !== undefined && `${number.format(inactiveTotal)} inactive ${inactiveTotal === 1 ? 'learner' : 'learners'}`}</p>
        </div>
        <div className="learner-hero-actions">
          {summary?.evaluatedAt && <span>Last evaluated {date(summary.evaluatedAt)} UK</span>}
          {!dashboard && <button className="learner-button learner-button--gold" type="button" onClick={() => void exportCsv()} disabled={exporting}>
            <span className="learner-download" aria-hidden="true">↓</span> {exporting ? 'Exporting…' : 'Export CSV'}
          </button>}
        </div>
      </header>
      {dashboard && <DashboardQuickActions />}
      {dashboard && summary && !summaryError && <EngagementCharts summary={summary} />}
      {summaryError && <div className="learner-alert" role="alert">{summaryError}</div>}
      {dashboard && <LearnerSummary summary={summary} loading={!summary && !summaryError} />}
      {dashboard && summary && <SummaryDetails summary={summary} />}
      {dashboard && <OverviewPanels superuser />}
      {!dashboard && <section className="learner-directory" aria-labelledby="learner-directory-title">
        <header className="learner-directory-header">
          <div><h2 id="learner-directory-title">Inactive learner results</h2>
            <p aria-live="polite">{loading ? 'Loading results…' : error ? 'Results unavailable' : `${number.format(total)} ${total === 1 ? 'learner' : 'learners'}`}</p></div>
          {filtered && <button type="button" className="learner-button learner-button--text" onClick={() => updateFilters(emptyFilters)}>Clear filters</button>}
        </header>
        <div className="learner-filters">
          <label>Student name or email<span className="learner-search">
            <input type="search" className="learner-input" placeholder="Search learners" value={filters.search}
              onChange={event => updateFilters({ ...filters, search: event.target.value })} />
          </span></label>
          <label>Batch<select className="learner-input" value={filters.batch} onChange={event => updateFilters({ ...filters, batch: event.target.value })}>
            <option value="">All batches</option>
            {summary?.batches.map(batch => <option key={batch._id} value={batch._id}>{batch.name}</option>)}
          </select></label>
          <label>Inactive reason<select className="learner-input" value={filters.reason} onChange={event => updateFilters({ ...filters, reason: event.target.value })}>
            <option value="">All reasons</option>
            {Object.entries(reasonLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>
        {exportError && <div className="learner-alert" role="alert">{exportError}</div>}
        {loading ? (
          <div className="learner-table-skeleton" role="status">
            <span className="learner-sr-only">Loading learner engagement</span>
            {[1, 2, 3, 4].map(row => <div key={row}>{[1, 2, 3, 4].map(cell => <span key={cell} className="learner-skeleton" />)}</div>)}
          </div>
        ) : error ? (
          <EmptyState title="Learners could not be loaded" message={error} action={<button type="button"
            className="learner-button" onClick={() => { setError(''); setLoading(true); setListRetry(listRetry + 1); }}>Retry</button>} />
        ) : rows.length ? (
          <LearnerTable rows={rows} onSelect={row => {
            setDetails(undefined); setDetailsError(''); setVerifyError(''); setSelected(row);
          }} />
        ) : (
          <EmptyState title={filtered ? 'No matching learners' : 'No inactive learners'}
            message={filtered ? 'Try a different search or clear the current filters.' : 'No learners currently meet either inactivity condition.'}
            action={filtered && <button type="button" className="learner-button" onClick={() => updateFilters(emptyFilters)}>Clear filters</button>} />
        )}
        <footer className="learner-pagination">
          <span>{!loading && !error && total > 0 ? `Showing ${number.format((page - 1) * 25 + 1)}–${number.format(Math.min(page * 25, total))} of ${number.format(total)}` : 'Learner results'}</span>
          <nav aria-label="Learner pagination">
            <button className="learner-button" type="button" disabled={page === 1 || loading}
              onClick={() => changePage(page - 1)}>‹ <span>Previous</span></button>
            <span>Page {page} of {pageCount}</span>
            <button className="learner-button" type="button" disabled={page * 25 >= total || loading}
              onClick={() => changePage(page + 1)}><span>Next</span> ›</button>
          </nav>
        </footer>
      </section>}
      {selected && <LearnerReport key={selected._id} learner={rows.find(row => row._id === selected._id) ?? selected}
        details={details} error={detailsError} verifyError={verifyError} verifying={verifying} onClose={() => setSelected(undefined)}
        onRetry={() => { setDetailsError(''); setDetailsRetry(detailsRetry + 1); }} onVerify={(id, time) => void confirmAttendance(id, time)} />}
    </section>
  );
}
