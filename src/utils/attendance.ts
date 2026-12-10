export interface AttendanceSummary {
  finishedClasses: number;
  verifiedLiveClasses: number;
  liveAttended: number;
  liveAbsent: number;
  recordedAttended: number;
  recordedOnlyClasses: number;
  coveredClasses: number;
  pendingClasses: number;
  unresolvedClasses: number;
  cancelledClasses: number;
  liveAttendancePercentage: number;
  recordedAttendancePercentage: number;
  overallCoveragePercentage: number;
  overallCoverageClasses: number;
  pendingVerificationClasses: number;
  historicalUnverifiedClasses: number;
  certificateAttendancePercentage: number;
}

export type AttendanceStatus = 'present' | 'absent' | 'pending' | 'unresolved' | 'cancelled';

export interface ClassAttendance {
  classId: string;
  batchId: string;
  liveStatus: AttendanceStatus;
  recorded: boolean;
  creditSource: 'live' | 'recorded' | 'legacy' | null;
  completed: boolean;
  upcoming: boolean;
  cancelled: boolean;
  historicalUnverified?: boolean;
}

export const attendanceLabel = (row: Pick<ClassAttendance, 'liveStatus' | 'upcoming' | 'historicalUnverified'>): string => {
  if (row.historicalUnverified) return 'Historical · verification pending';
  if (row.upcoming) return 'Upcoming';
  return {
    present: 'Present', absent: 'Absent', pending: 'Attendance Verification Pending',
    unresolved: 'Attendance Verification Pending', cancelled: 'Cancelled',
  }[row.liveStatus];
};

export const formatAttendancePercentage = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? `${value}%` : '—';

export const attendanceChanged = (shown: string | undefined, latest: unknown): boolean =>
  typeof latest === 'string' && latest.length > 0 && latest !== shown;
