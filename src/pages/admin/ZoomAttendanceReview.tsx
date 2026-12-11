import { useState } from 'react';
import { superAdminApi } from '../../api';

interface Review {
  zoomAttendanceSyncStatus?: string;
  zoomAttendanceFailure?: string;
  zoomAttendanceUnresolvedCount?: number;
  zoomAttendanceReview?: Array<{ name: string; reason: string }>;
  zoomAttendanceLearnerReview?: Array<{ student: string; reason: string }>;
  zoomAttendancePolicyAttempts?: number;
  zoomAttendanceFinalizedAt?: string;
}

export default function ZoomAttendanceReview({ classId, studentId }: { classId: string; studentId: string }) {
  const [review, setReview] = useState<Review | null>(null);
  const [zoomName, setZoomName] = useState('');
  const [zoomEmail, setZoomEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch (error) {
      const response = error as { response?: { data?: { message?: string } } };
      setNotice(response.response?.data?.message ?? 'Zoom attendance request failed.');
    } finally {
      setBusy(false);
    }
  };

  const loadReview = async () => {
    const { data } = await superAdminApi.getZoomAttendanceReview(classId);
    setReview(data.review);
  };
  const saveIdentity = async () => {
    await superAdminApi.verifyZoomIdentity(classId, { studentId, zoomName, zoomEmail });
    setNotice('Identity verified. Queue a retry to recheck the class.');
  };
  const retry = async () => {
    await superAdminApi.retryZoomAttendance(classId);
    await loadReview();
    setNotice('Zoom attendance retry queued.');
  };

  return (
    <div className="form-group">
      <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void run(loadReview)}>
        {review ? 'Refresh Zoom review' : 'Load Zoom review'}
      </button>
      {review && (
        <>
          <p>{review.zoomAttendanceFinalizedAt ? 'Automatic reconciliation finished' : 'Automatic reconciliation in progress'}</p>
          {review.zoomAttendanceFailure && <p>{review.zoomAttendanceFailure.replace(/_/g, ' ')}</p>}
          {review.zoomAttendanceLearnerReview?.filter(row => row.student === studentId).map(row =>
            <p key={row.student}>Learner evidence: {row.reason.replace(/_/g, ' ')}</p>)}
          {review.zoomAttendancePolicyAttempts !== undefined && <p>Automatic attempts: {review.zoomAttendancePolicyAttempts} / 8</p>}
          {review.zoomAttendanceUnresolvedCount !== undefined && (
            <p>{review.zoomAttendanceUnresolvedCount} students awaiting verification</p>
          )}
          {!!review.zoomAttendanceReview?.length && (
            <ul aria-label="Unmatched Zoom participants">
              {review.zoomAttendanceReview.map(row => (
                <li key={JSON.stringify([row.name, row.reason])}>{row.name} · {row.reason.replace(/_/g, ' ')}</li>
              ))}
            </ul>
          )}
          <label className="form-label">
            Verified Zoom display name for this student
            <input className="form-control" value={zoomName} maxLength={120} onChange={event => setZoomName(event.target.value)} />
          </label>
          <label className="form-label">
            Verified Zoom account email
            <input className="form-control" type="email" value={zoomEmail} maxLength={254} onChange={event => setZoomEmail(event.target.value)} />
          </label>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !zoomName.trim() || !zoomEmail.trim()} onClick={() => void run(saveIdentity)}>
            Verify identity
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy || review.zoomAttendanceSyncStatus === 'completed'} onClick={() => void run(retry)}>
            Queue retry
          </button>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
