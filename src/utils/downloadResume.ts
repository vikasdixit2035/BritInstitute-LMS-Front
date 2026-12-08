import { placementDriveApi } from '../api';

export const downloadResume = async (id: string, filename?: string): Promise<void> => {
  const { data } = await placementDriveApi.downloadResume(id);
  const blobUrl = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename || 'resume';
  try {
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
  }
};
