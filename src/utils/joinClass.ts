export const parseClassJoinUrl = (value: unknown): string => {
  if (typeof value !== 'string') throw new Error('The LMS did not return a meeting link.');
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('The meeting link is invalid. Ask staff to check the class link.');
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('The meeting link must be a secure HTTPS URL.');
  }
  return url.href;
};

export const getClassJoinError = (error: unknown): string => {
  const request = error as { code?: string; response?: { data?: { message?: string } } } | undefined;
  if (request?.response?.data?.message) return request.response.data.message;
  if (request?.code === 'ERR_NETWORK' || request?.code === 'ECONNABORTED') {
    return 'The LMS server could not be reached. Check your connection or contact support.';
  }
  return error instanceof Error ? error.message : 'Unable to join the class. Please try again.';
};

export const joinClass = async (
  classId: string,
  attend: (id: string) => Promise<{ data: { success?: boolean; meetingLink?: unknown } }>,
  browser: Pick<Window, 'open' | 'location'> = window,
): Promise<void> => {
  const popup = browser.open('about:blank', '_blank');
  if (popup) popup.opener = null;
  try {
    const { data } = await attend(classId);
    const url = parseClassJoinUrl(data?.success ? data.meetingLink : undefined);
    if (popup && !popup.closed) popup.location.replace(url);
    else browser.location.assign(url);
  } catch (error) {
    if (popup && !popup.closed) popup.close();
    throw error;
  }
};
