import { ResourceAccess } from '../api';

export default function ResourceAccessBadge({ access, isDownload = false }: {
  access?: ResourceAccess;
  isDownload?: boolean;
}) {
  if (!access) return <span className="badge badge-ended resource-access-badge">Status unavailable</span>;

  const complete = isDownload ? Boolean(access.firstDownloadedAt) : Boolean(access.firstOpenedAt);
  return (
    <span className={`badge ${complete ? 'badge-present' : 'badge-ended'} resource-access-badge`}>
      {complete ? 'Downloaded' : 'Not downloaded'}
    </span>
  );
}
