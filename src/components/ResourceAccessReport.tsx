import { useEffect, useRef, useState } from 'react';
import { LearnerResourceAccess, ResourceCollection, resourceAccessApi } from '../api';
import { formatUkDateTime } from '../utils/ukTime';
import ResourceAccessBadge from './ResourceAccessBadge';

export interface ResourceAccessReportTarget {
  id: string;
  title: string;
  isDownload?: boolean;
}

export default function ResourceAccessReport({ collection, target, onClose }: {
  collection: ResourceCollection;
  target: ResourceAccessReportTarget;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [learners, setLearners] = useState<LearnerResourceAccess[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    resourceAccessApi.report(collection, target.id)
      .then(({ data }) => { if (active) setLearners(data.learners); })
      .catch(() => { if (active) setError('Unable to load learner access. Close this report and try again.'); });
    return () => { active = false; };
  }, [collection, target.id]);

  return (
    <dialog ref={dialog} className="modal resource-access-report" aria-labelledby="resource-access-title" onClose={onClose}>
      <div className="modal-header">
        <h2 id="resource-access-title">Learner access</h2>
        <button type="button" className="modal-close" aria-label="Close learner access report" onClick={() => dialog.current?.close()}>×</button>
      </div>
      <p className="resource-access-report-title">{target.title}</p>
      {error ? (
        <p className="alert alert-error" role="alert">{error}</p>
      ) : learners === null ? (
        <p role="status">Loading learner access…</p>
      ) : learners.length === 0 ? (
        <p>No learners are enrolled in this batch.</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Learner</th><th>Status</th><th>{target.isDownload ? 'First download (UK)' : 'First opened (UK)'}</th></tr></thead>
            <tbody>
              {learners.map((learner) => {
                const date = target.isDownload ? learner.firstDownloadedAt : learner.firstOpenedAt;
                return (
                  <tr key={learner._id}>
                    <td><strong>{learner.name}</strong><br /><small className="text-muted">{learner.username}</small></td>
                    <td><ResourceAccessBadge access={learner} isDownload={target.isDownload} /></td>
                    <td>{date ? <time dateTime={date}>{formatUkDateTime(date, { dateStyle: 'medium', timeStyle: 'short' })}</time> : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </dialog>
  );
}
