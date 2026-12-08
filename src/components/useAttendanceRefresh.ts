import { useEffect, useRef } from 'react';
import { attendanceApi } from '../api';
import { attendanceChanged } from '../utils/attendance';

const checkIntervalMs = 30_000;

export function useAttendanceRefresh(
  reportKey: string | undefined,
  revision: string | undefined,
  refresh: () => void | Promise<void>,
  studentId?: string,
) {
  const current = useRef({ revision, refresh });
  current.current = { revision, refresh };

  useEffect(() => {
    if (!reportKey) return;
    const controller = new AbortController();
    let checking = false;
    let lastCheck = 0;
    const check = async () => {
      if (checking || controller.signal.aborted || document.visibilityState === 'hidden' ||
          Date.now() - lastCheck < 2_000) return;
      checking = true;
      lastCheck = Date.now();
      try {
        const latest = await attendanceApi.getRevision(studentId, controller.signal);
        if (!controller.signal.aborted && attendanceChanged(current.current.revision, latest)) {
          await current.current.refresh();
        }
      } catch {
        // Keep the current snapshot and check again on the next interval or reconnection.
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(check, checkIntervalMs);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [reportKey, studentId]);
}
