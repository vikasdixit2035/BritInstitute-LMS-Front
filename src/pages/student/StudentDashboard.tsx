import './StudentHub.css';
import { getClassJoinError, joinClass } from '../../utils/joinClass';
import LearningFocus from '../../components/operations/LearningFocus';
import { downloadResume } from '../../utils/downloadResume';
import { formatCoveragePercentage, formatRecordingTime } from '../../utils/recordingHeartbeat';
import type { RecordingCoverage } from '../../utils/recordingHeartbeat';
import { useAttendanceRefresh } from '../../components/useAttendanceRefresh';
import { attendanceLabel, coverageLabel, formatAttendancePercentage } from '../../utils/attendance';
import type { AttendanceSummary, ClassAttendance } from '../../utils/attendance';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  liveClassApi,
  recordedApi,
  assignmentApi,
  sessionApi,
  curriculumApi,
  studentPortalApi,
  foundationApi,
  studyMaterialApi,
  resourceAccessApi,
  projectApi,
  placementDriveApi,
} from '../../api';
import BrandLogo from '../../components/BrandLogo';
import RecordedLecturePlayer from '../../components/RecordedLecturePlayer';
import ChangePasswordForm from '../../components/ChangePasswordForm';
import { formatUkDate, formatUkDateTime, formatUkTime, toUkDateInputValue } from '../../utils/ukTime';


type MainView =
  | 'dashboard'
  | 'curriculum'
  | 'sessions'
  | 'performance'
  | 'certificates'
  | 'foundation'
  | 'study-materials'
  | 'projects'
  | 'placement-drive'
  | 'settings';

type DashboardTab = 'live' | 'assignments' | 'recorded';

interface LiveClass {
  _id: string; classNumber: string; topic: string; meetingLink: string;
  scheduledAt: string; duration: number; status: string;
  attendance?: string | null;
  canJoin?: boolean;
  batchName?: string | null;
  classAttendance?: ClassAttendance;
}

interface Lecture extends Partial<RecordingCoverage> {
  attendanceThresholdPercent?: number;
  _id: string; title: string; description: string; videoUrl: string; videoType: string; order: number;
  recordingSource?: string; recordingStatus?: string;
  isPlayable?: boolean;
  isCompleted?: boolean; watchDuration?: number; lastPosition?: number;
  verifiedWatchSeconds?: number;
  attendanceTrackingSupported?: boolean; recordingAttendanceEarnedAt?: string;
}

interface FoundationResource {
  _id: string;
  title: string;
  description: string;
  videoUrl: string;
  videoType: string;
  playbackMode?: 'protected_stream' | 'blocked_external';
  zoomSummary?: string;
  zoomChapters?: { start: number; title: string; text: string }[];
  zoomTranscript?: { start: number; speaker?: string; text: string }[];
  zoomDownloadUrl?: string;
  zoomShareUrl?: string;
  zoomPlayUrl?: string;
  order: number;
}

interface StudyMaterial {
  _id: string;
  title: string;
  description: string;
  materialUrl: string;
  materialType: string;
  order: number;
  createdAt: string;
}

interface Project {
  _id: string;
  name: string;
  description: string;
  skills: string[];
  resourceType: 'drive' | 'github' | 'zip';
  resourceUrl?: string;
  originalFileName?: string;
  createdAt: string;
}

interface PlacementProfile {
  _id: string;
  resumeUrl: string;
  resumeFileName: string;
  linkedinUrl: string;
  githubUrl: string;
  status: 'pending' | 'in_review' | 'optimized';
  adminNotes?: string;
  optimizedResumeUrl?: string;
  updatedAt: string;
}

interface Assignment {
  _id: string; title: string; description: string; dueDate: string; attachmentUrl?: string;
  submission?: {
    _id: string;
    driveLink?: string;
    fileLink?: string;
    repoLink?: string;
    notes?: string;
    status: 'submitted' | 'late';
    submittedAt: string;
  } | null;
}

interface Mentor { _id: string; name: string; username: string }
interface Booking {
  _id: string;
  mentor: Mentor;
  topic: string;
  dateTime: string;
  status: 'pending' | 'accepted' | 'completed' | 'cancelled';
  meetingLink?: string;
  duration?: number;
  feedback?: {
  rating: number;
  queryResolved: 'yes' | 'partially' | 'no';
  comment: string;
  submittedAt: string;
};
}

interface MentorSlot {
  dateTime: string;
  label: string;
  status: 'available' | 'booked' | 'past' | 'unavailable';
  reason?: string;
  bookingId?: string;
}

interface CurriculumTopic {
  _id: string;
  title: string;
  duration: number;
  scheduledAt?: string;
  meetingLink?: string;
}

interface CurriculumModule {
  _id: string;
  title: string;
  topics: CurriculumTopic[];
}

interface Curriculum {
  _id: string;
  title: string;
  modules: CurriculumModule[];
}

interface StudentPortalSummary {
  currentBatches?: { id: string; name: string }[];
  activeBatch?: { course?: { title: string } | null } | null;
  attendanceRevision?: string;
  accessRevision?: number;
  classAttendance?: ClassAttendance[];
  metrics: AttendanceSummary & {
    learningProgress: number;
    recordingCompletion: number;
    eligibleOverallClasses: number;
    assignmentCompletion: number;
    totalLiveClasses: number;
    ongoingClasses: number;
    upcomingClasses: number;
    attendedClasses: number;
    missedClasses: number;
    finishedClasses: number;
    totalLectures: number;
    completedLectures: number;
    totalAssignments: number;
    submittedAssignments: number;
    pendingAssignments: number;
    curriculumTopics: number;
    scheduledTopics: number;
    mentoringSessions: number;
  };
  announcements: string[];
  recommendations: { title: string; action: string }[];
  certificate: {
    status: 'eligible' | 'locked';
    isEligible: boolean;
    requirements: { label: string; value: number; target: number; passed: boolean }[];
    request?: { id: string; status: 'pending' | 'approved' | 'rejected' | 'issued'; requestedAt: string } | null;
  };
}

const VIDEO_TYPE_INFO: Record<string, { icon: string; label: string; color: string }> = {
  youtube:     { icon: 'YT', label: 'YouTube', color: '#dc2626' },
  drive:       { icon: 'DR', label: 'Google Drive', color: '#059669' },
  google_meet: { icon: 'MR', label: 'Meet Recording', color: '#2563eb' },
  zoom:        { icon: 'CR', label: 'Class Recording', color: '#2457d3' },
  other:       { icon: 'LN', label: 'External Link', color: '#7c3aed' },
};

const MATERIAL_TYPE_INFO: Record<string, { icon: string; label: string; color: string }> = {
  drive:  { icon: 'DR', label: 'Google Drive', color: '#059669' },
  pdf:    { icon: 'PDF', label: 'PDF', color: '#dc2626' },
  doc:    { icon: 'DOC', label: 'Document', color: '#2563eb' },
  slides: { icon: 'SL', label: 'Slides', color: '#d97706' },
  sheet:  { icon: 'SH', label: 'Sheet', color: '#16a34a' },
  link:   { icon: 'LN', label: 'Link', color: '#7c3aed' },
  other:  { icon: 'OT', label: 'Other', color: '#64748b' },
};

const formatDateTime = (value: string) =>
  formatUkDateTime(value, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const formatShortDate = (value: string) =>
  formatUkDate(value, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const toDateInputValue = (value?: string | Date) => toUkDateInputValue(value);

// Mentoring dates use UK calendar days, independently of the browser timezone.
const mentoringDateKey = (date: Date): string => date.toISOString().slice(0, 10);

const isMentoringDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || mentoringDateKey(date) !== value) return false;
  const day = date.getUTCDay();
  return value >= toDateInputValue() && day >= 1 && day <= 4;
};

const getNextMentoringDate = (): string => {
  const date = new Date(`${toDateInputValue()}T00:00:00Z`);
  while (!isMentoringDate(mentoringDateKey(date))) date.setUTCDate(date.getUTCDate() + 1);
  return mentoringDateKey(date);
};

function MentoringDatePicker({ value, onChange }: {
  value: string;
  onChange: (date: string) => void;
}) {
  const today = toDateInputValue();
  const [month, setMonth] = useState((value || today).slice(0, 7));
  useEffect(() => { if (value) setMonth(value.slice(0, 7)); }, [value]);
  const first = new Date(`${month}-01T00:00:00Z`);
  const year = first.getUTCFullYear();
  const monthIndex = first.getUTCMonth();
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const moveMonth = (direction: number) => {
    setMonth(mentoringDateKey(new Date(Date.UTC(year, monthIndex + direction, 1))).slice(0, 7));
  };
  return (
    <div style={{ border: '1px solid #dbe2ea', borderRadius: 10, padding: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <button type="button" className="btn btn-secondary" aria-label="Previous month"
          disabled={month <= today.slice(0, 7)} onClick={() => moveMonth(-1)}>‹</button>
        <strong>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong>
        <button type="button" className="btn btn-secondary" aria-label="Next month" onClick={() => moveMonth(1)}>›</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5, textAlign: 'center' }}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
          <small key={day} style={{ fontWeight: 600, color: i >= 4 ? '#9ca3af' : 'inherit' }}>{day}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => <div key={`empty-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = mentoringDateKey(new Date(Date.UTC(year, monthIndex, i + 1)));
          const disabled = !isMentoringDate(date);
          const selected = date === value && !disabled;
          return <button key={date} type="button" disabled={disabled} aria-label={date} aria-pressed={selected}
            onClick={() => onChange(date)} title={disabled ? 'Booking unavailable on this date' : 'Select this date'}
            style={{ minHeight: 36, padding: 4, borderRadius: 6,
              border: selected ? '1px solid #174a91' : '1px solid #e2e8f0',
              background: disabled ? '#f1f5f9' : selected ? '#174a91' : '#fff',
              color: disabled ? '#a1a1aa' : selected ? '#fff' : '#1e293b',
              cursor: disabled ? 'not-allowed' : 'pointer', fontWeight: selected ? 700 : 500 }}>
            {i + 1}
          </button>;
        })}
      </div>
      <div style={{ marginTop: 10, fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
        Monday – Thursday only · 3:00 PM – 9:00 PM (UK time)<br />
        30-minute sessions · Maximum 2 bookings per mentor per day
      </div>
    </div>
  );
}

const isSelectableMentorSlot = (slot: MentorSlot, booking: Booking | null): boolean =>
  new Date(slot.dateTime).getTime() > Date.now() &&
  (slot.status === 'available' || (slot.status === 'booked' && !!booking && slot.bookingId === booking._id));

const formatTime = (date: Date) => formatUkTime(date);

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

export default function StudentDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState<MainView>('dashboard');
  const [dashTab, setDashTab] = useState<DashboardTab>('live');

  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [scheduleAttendance, setScheduleAttendance] = useState<AttendanceSummary>();
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [portalSummary, setPortalSummary] = useState<StudentPortalSummary | null>(null);
  const [foundationResources, setFoundationResources] = useState<FoundationResource[]>([]);
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [portalError, setPortalError] = useState('');
  const recordingsRevision = useRef<string>();

  // Placement Drive States
  const [placementProfile, setPlacementProfile] = useState<PlacementProfile | null>(null);
  const [placementForm, setPlacementForm] = useState({ linkedinUrl: '', githubUrl: '' });
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isDraggingResume, setIsDraggingResume] = useState(false);
  const [placementSaving, setPlacementSaving] = useState(false);
  const [placementMessage, setPlacementMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [placementToast, setPlacementToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [attendingId, setAttendingId] = useState<string | null>(null);
  const [expandedLecture, setExpandedLecture] = useState<string | null>(null);
  const [expandedFoundation, setExpandedFoundation] = useState<string | null>(null);

  const [showBookingModal, setShowBookingModal] = useState(false);
  const [reschedulingBooking, setReschedulingBooking] = useState<Booking | null>(null);
 const [bookingForm, setBookingForm] = useState({
  mentor: '',
  topic: '',
  date: getNextMentoringDate(),
  dateTime: ''
});
  const [mentorSlots, setMentorSlots] = useState<MentorSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [bookingSaving, setBookingSaving] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [feedbackBooking, setFeedbackBooking] =
  useState<Booking | null>(null);

const [feedbackRating, setFeedbackRating] =
  useState(0);

const [feedbackResolved, setFeedbackResolved] =
  useState<'yes' | 'partially' | 'no'>('yes');

const [feedbackComment, setFeedbackComment] =
  useState('');

const [feedbackSaving, setFeedbackSaving] =
  useState(false);

const [feedbackError, setFeedbackError] =
  useState('');
  const [submissionModal, setSubmissionModal] = useState<Assignment | null>(null);
  const [submissionSaving, setSubmissionSaving] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [submissionForm, setSubmissionForm] = useState({ driveLink: '', fileLink: '', repoLink: '', notes: '' });
  const [certificateRequesting, setCertificateRequesting] = useState(false);
  const [certificateMessage, setCertificateMessage] = useState('');
  const [downloadingProjectId, setDownloadingProjectId] = useState<string | null>(null);


  const courseId = (user?.enrolledCourse as { _id?: string } | undefined)?._id;
  const courseTitle = portalSummary?.activeBatch?.course?.title ||
    (user?.enrolledCourse as { title?: string } | undefined)?.title || 'Your programme';

  useEffect(() => {
    const savedToast = sessionStorage.getItem('placement_toast');
    if (savedToast) {
      sessionStorage.removeItem('placement_toast');
      try {
        setPlacementToast(JSON.parse(savedToast));
      } catch {
        // ignore invalid JSON
      }
    }
  }, []);

  useEffect(() => {
    if (!placementToast) return;
    const timeout = setTimeout(() => setPlacementToast(null), 4000);
    return () => clearTimeout(timeout);
  }, [placementToast]);

  const loadSchedule = useCallback(async () => {
    const { data } = await liveClassApi.getMine();
    setLiveClasses(data.liveClasses);
    setScheduleAttendance(data.summary);
  }, []);

  const fetchData = useCallback(async () => {
    if (!courseId) { setLoading(false); return; }
    setLoading(true);
    try {
      const summaryRequest = studentPortalApi.getSummary().catch(() => ({ data: { summary: null } }));
      const [summary, lv, as, bs, ms, curr, foundation, materials, projectRes] = await Promise.all([
        // Read the schedule after the revision so a class start cannot be missed between the two reads.
        summaryRequest.then(async summary => {
          await loadSchedule();
          return summary;
        }),
        recordedApi.getMine(),
        assignmentApi.getMine(),
        sessionApi.getAll(),
        sessionApi.getMentors(),
        curriculumApi.getMine().catch(() => ({ data: { curriculum: null } })),
        foundationApi.getAll().catch(() => ({ data: { resources: [] } })),
        studyMaterialApi.getAll().catch(() => ({ data: { materials: [] } })),
        projectApi.getAll().catch(() => ({ data: { projects: [] } })),
        placementDriveApi.getMine().catch(() => ({ data: { profile: null } })),
      ]);
      recordingsRevision.current = summary.data.summary?.attendanceRevision;
      setLectures(lv.data.lectures);
      setAssignments(as.data.assignments);
      setBookings(bs.data.bookings);
      setMentors(ms.data.mentors);
      setCurriculum(curr.data.curriculum);
      setPortalSummary(summary.data.summary);
      setFoundationResources(foundation.data.resources || []);
      setStudyMaterials(materials.data.materials || []);
      setProjects(projectRes.data.projects || []);
      setPortalError(summary.data.summary ? '' : 'Some student insight widgets could not load from the backend.');

      setPlacementProfile(null);
      setPlacementForm({ linkedinUrl: '', githubUrl: '' });
      setResumeFile(null);
      if (resumeInputRef.current) resumeInputRef.current.value = '';

    } catch (err) {
      console.error(err);
    } finally { setLoading(false); }
  }, [courseId, loadSchedule]);

  useEffect(() => { fetchData(); }, [fetchData]);
  const attendanceRefresh = useRef<Promise<void>>();
  const refreshAttendance = useCallback((includeRecordings = false): Promise<void> => {
    if (attendanceRefresh.current) {
      return includeRecordings
        ? attendanceRefresh.current.then(() => refreshAttendance(true))
        : attendanceRefresh.current;
    }
    const load = async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const summary = await studentPortalApi.getSummary();
          const [, recordings] = await Promise.all([
            loadSchedule(),
            includeRecordings ? recordedApi.getMine() : Promise.resolve(null),
          ]);
          setPortalSummary(summary.data.summary);
          if (recordings) {
            recordingsRevision.current = summary.data.summary?.attendanceRevision;
            setLectures(recordings.data.lectures);
          }
          setPortalError('');
          return;
        } catch {
          if (attempt === 0) await new Promise(resolve => window.setTimeout(resolve, 1000));
        }
      }
      setPortalError('Attendance could not be refreshed yet. The last loaded results are shown.');
    };
    attendanceRefresh.current = load().finally(() => { attendanceRefresh.current = undefined; });
    return attendanceRefresh.current;
  }, [loadSchedule]);

  const priorAccess = useRef<string>();
  useEffect(() => {
    if (!portalSummary) return;
    const key = JSON.stringify([portalSummary.accessRevision, portalSummary.currentBatches]);
    const changed = priorAccess.current !== undefined && priorAccess.current !== key;
    priorAccess.current = key;
    if (changed) {
      setExpandedLecture(null);
      setLectures([]); setAssignments([]); setProjects([]); setStudyMaterials([]); setCurriculum(null);
      void fetchData();
    }
  }, [portalSummary, fetchData]);

  const showingRecordings = view === 'dashboard' && dashTab === 'recorded';
  useAttendanceRefresh(user?.username, portalSummary?.attendanceRevision, () => refreshAttendance(showingRecordings));
  useEffect(() => {
    if (showingRecordings && portalSummary?.attendanceRevision &&
        recordingsRevision.current !== portalSummary.attendanceRevision) void refreshAttendance(true);
  }, [showingRecordings, portalSummary?.attendanceRevision, refreshAttendance]);


  useEffect(() => {
    if (!showBookingModal || !bookingForm.mentor || !isMentoringDate(bookingForm.date)) {
      setMentorSlots([]);
      setSlotsLoading(false);
      return;
    }

    let ignore = false;
    setSlotsLoading(true);
    setMentorSlots([]);
    setBookingError('');

    sessionApi.getAvailability(bookingForm.mentor, bookingForm.date)
      .then((res) => {
        if (!ignore) {
          const slots: MentorSlot[] = res.data.slots || [];
          // Rescheduling replaces an existing booking, rather than consuming a third place.
          const ownBookingOnDay = reschedulingBooking?.mentor?._id === bookingForm.mentor &&
            toDateInputValue(reschedulingBooking.dateTime) === bookingForm.date &&
            slots.some(slot => slot.bookingId === reschedulingBooking._id);
          setMentorSlots(ownBookingOnDay && res.data.bookedCount === 2
            ? slots.map(slot => slot.status === 'unavailable' && slot.reason === 'Daily booking limit reached'
              ? { ...slot, status: 'available' as const, reason: undefined }
              : slot)
            : slots);
        }
      })
      .catch((err: any) => {
        if (!ignore) {
          setMentorSlots([]);
          setBookingError(err.response?.data?.message || 'Unable to load available slots.');
        }
      })
      .finally(() => {
        if (!ignore) setSlotsLoading(false);
      });

    return () => { ignore = true; };
  }, [bookingForm.date, bookingForm.mentor, showBookingModal, reschedulingBooking]);

  const handleJoinMeet = async (cls: LiveClass) => {
    setAttendingId(cls._id);
    try {
      await joinClass(cls._id, liveClassApi.attend);
    } catch (err: unknown) {
      alert(getClassJoinError(err));
    } finally {
      setAttendingId(null);
    }
  };

  const closeBookingModal = () => {
    setShowBookingModal(false);
    setReschedulingBooking(null);
    setBookingError('');
    setMentorSlots([]);
   setBookingForm({
  mentor: '',
  topic: '',
  date: getNextMentoringDate(),
  dateTime: ''
});
  };

  const openBookingModal = (booking?: Booking) => {
    setBookingError('');
    setMentorSlots([]);
    setReschedulingBooking(booking || null);
    const existingDate = booking ? toDateInputValue(booking.dateTime) : '';
    const validExistingDate = isMentoringDate(existingDate);
    setSlotsLoading(Boolean(booking?.mentor?._id));
    setBookingForm({
      mentor: booking?.mentor?._id || '',
      topic: booking?.topic || '',
      date: validExistingDate ? existingDate : getNextMentoringDate(),
      dateTime: validExistingDate && booking && new Date(booking.dateTime).getTime() > Date.now() ? booking.dateTime : '',
    });
    setShowBookingModal(true);
  };

  const handleBookingFieldChange = (field: 'mentor' | 'topic' | 'date', value: string) => {
    if (field === 'date' && !isMentoringDate(value)) return;
    if (bookingForm[field] === value) return;
    setBookingError('');
    if (field !== 'topic') {
      setMentorSlots([]);
      setSlotsLoading(Boolean(field === 'mentor' ? value : bookingForm.mentor));
    }
    setBookingForm(prev => ({
      ...prev,
      [field]: value,
      dateTime: field === 'topic' ? prev.dateTime : '',
    }));
  };


const openFeedbackModal = (booking: Booking) => {
  setFeedbackBooking(booking);
  setFeedbackRating(0);
  setFeedbackResolved('yes');
  setFeedbackComment('');
  setFeedbackError('');
};

const closeFeedbackModal = () => {
  if (feedbackSaving) return;

  setFeedbackBooking(null);
  setFeedbackRating(0);
  setFeedbackResolved('yes');
  setFeedbackComment('');
  setFeedbackError('');
};

const handleSubmitFeedback = async () => {
  if (!feedbackBooking || feedbackSaving) return;

  if (feedbackRating < 1 || feedbackRating > 5) {
    setFeedbackError('Please select a rating.');
    return;
  }

  setFeedbackSaving(true);
  setFeedbackError('');

  try {
    const response = await sessionApi.submitFeedback(
      feedbackBooking._id,
      {
        rating: feedbackRating,
        queryResolved: feedbackResolved,
        comment: feedbackComment,
      }
    );

    setBookings(previous =>
      previous.map(booking =>
        booking._id === feedbackBooking._id
          ? {
              ...booking,
              feedback: response.data.feedback,
            }
          : booking
      )
    );

    setFeedbackBooking(null);

  } catch (error) {
    const apiError = error as {
      response?: {
        data?: {
          message?: string;
        };
      };
    };

    setFeedbackError(
      apiError.response?.data?.message ||
      'Unable to submit feedback.'
    );

  } finally {
    setFeedbackSaving(false);
  }
};


  const handleCreateBooking = async () => {
    if (bookingSaving || slotsLoading) return;
    const chosenSlot = mentorSlots.find(slot => slot.dateTime === bookingForm.dateTime);
    if (!bookingForm.mentor || !bookingForm.topic.trim() || !isMentoringDate(bookingForm.date) ||
        !chosenSlot || !isSelectableMentorSlot(chosenSlot, reschedulingBooking)) {
      setBookingError('Please choose a mentor, topic, date, and available time slot.');
      return;
    }
    setBookingSaving(true); setBookingError('');
    try {
      const payload = {
        mentor: bookingForm.mentor,
        topic: bookingForm.topic,
        dateTime: bookingForm.dateTime,
        duration: 30,
      };

      if (reschedulingBooking) {
        await sessionApi.reschedule(reschedulingBooking._id, payload);
      } else {
        await sessionApi.create(payload);
      }

      await fetchData();
      closeBookingModal();
    } catch (err: any) {
      setBookingError(err.response?.data?.message || 'Failed to book session');
    } finally {
      setBookingSaving(false);
    }
  };

  const handleCancelBooking = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this session?')) return;
    try {
      await sessionApi.cancel(id);
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to cancel session');
    }
  };

  const openSubmissionModal = (assignment: Assignment) => {
    setSubmissionModal(assignment);
    setSubmissionError('');
    setSubmissionForm({
      driveLink: assignment.submission?.driveLink || '',
      fileLink: assignment.submission?.fileLink || '',
      repoLink: assignment.submission?.repoLink || '',
      notes: assignment.submission?.notes || '',
    });
  };

  const handleSubmitAssignment = async () => {
    if (!submissionModal) return;
    if (!submissionForm.driveLink && !submissionForm.fileLink && !submissionForm.repoLink && !submissionForm.notes) {
      setSubmissionError('Add at least one link or note before submitting.');
      return;
    }
    setSubmissionSaving(true);
    setSubmissionError('');
    try {
      await assignmentApi.submit(submissionModal._id, submissionForm);
      await fetchData();
      setSubmissionModal(null);
    } catch (err: any) {
      setSubmissionError(err.response?.data?.message || 'Failed to submit assignment');
    } finally {
      setSubmissionSaving(false);
    }
  };

  // Recheck authorization before opening an external link from a stale tab.
  const openBatchLink = async (collection: 'projects' | 'study-materials', id: string, url?: string) => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      await resourceAccessApi.open(collection, id);
      if (tab) tab.location.replace(url);
      else window.location.assign(url);
    } catch {
      tab?.close();
      window.alert('This resource could not be opened. Refresh and check your batch access.');
    }
  };

  const handleProjectDownload = async (project: Project) => {
    setDownloadingProjectId(project._id);
    try {
      const response = await projectApi.download(project._id);
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = project.originalFileName || `${project.name}.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert('Unable to download this project ZIP. Please try again.');
    } finally {
      setDownloadingProjectId(null);
    }
  };

  const handleResumeSelection = (file: File | null) => {
    if (!file) return;
    const validExtensions = ['.pdf', '.doc', '.docx'];
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!validExtensions.includes(ext)) {
      const errText = 'Invalid file format. Please select a PDF, DOC, or DOCX file.';
      setPlacementMessage({ type: 'error', text: errText });
      setPlacementToast({ type: 'error', text: errText });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const errText = 'File size exceeds 5MB limit.';
      setPlacementMessage({ type: 'error', text: errText });
      setPlacementToast({ type: 'error', text: errText });
      return;
    }
    setPlacementMessage(null);
    setResumeFile(file);
  };

  const handleResumeDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingResume(false);
    const droppedFile = e.dataTransfer.files?.[0] || null;
    handleResumeSelection(droppedFile);
  };

  const handleSavePlacementProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setPlacementMessage(null);

    if (!placementForm.linkedinUrl.trim() || !placementForm.githubUrl.trim()) {
      const errText = 'Please enter both your LinkedIn and GitHub profile URLs.';
      setPlacementMessage({ type: 'error', text: errText });
      setPlacementToast({ type: 'error', text: errText });
      return;
    }

    if (!resumeFile && !placementProfile?.resumeUrl) {
      const errText = 'Please upload your resume (PDF, DOC, or DOCX).';
      setPlacementMessage({ type: 'error', text: errText });
      setPlacementToast({ type: 'error', text: errText });
      return;
    }

    setPlacementSaving(true);
    try {
      const formData = new FormData();
      formData.append('linkedinUrl', placementForm.linkedinUrl.trim());
      formData.append('githubUrl', placementForm.githubUrl.trim());
      if (resumeFile) {
        formData.append('resume', resumeFile);
      }

      await placementDriveApi.saveMine(formData);

      // Clear all filled fields & uploaded file card from UI after save
      setPlacementForm({ linkedinUrl: '', githubUrl: '' });
      setResumeFile(null);
      setPlacementProfile(null);
      if (resumeInputRef.current) resumeInputRef.current.value = '';

      const successText = 'Your details submitted successfully';
      setPlacementMessage({ type: 'success', text: successText });
      setPlacementToast({ type: 'success', text: successText });
      sessionStorage.setItem('placement_toast', JSON.stringify({ type: 'success', text: successText }));
    } catch (err: any) {
      console.error('Placement upload error:', err);
      const serverMsg =
        err.response?.data?.message ||
        (err.response?.status === 404
          ? 'Backend route /api/placement-drive/mine not found (404). Make sure backend routes are registered and server is restarted.'
          : err.message) ||
        'Failed to submit placement details.';
      setPlacementMessage({ type: 'error', text: serverMsg });
      setPlacementToast({ type: 'error', text: serverMsg });
    } finally {
      setPlacementSaving(false);
    }
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  const now = new Date();
  const getClassEndAt = (cls: LiveClass) => new Date(new Date(cls.scheduledAt).getTime() + cls.duration * 60 * 1000);
  const attendanceRows = new Map(portalSummary?.classAttendance?.map(row => [row.classId, row]));
  const classAttendance = (cls: LiveClass) => attendanceRows.get(cls._id) ?? cls.classAttendance;
  const isClassOngoing = (cls: LiveClass) => {
    const scheduledAt = new Date(cls.scheduledAt);
    return (cls.status === 'scheduled' || cls.status === 'live') && cls.canJoin !== false &&
      (cls.status === 'live' || (scheduledAt <= now && getClassEndAt(cls) >= now));
  };

  const ongoingClasses = liveClasses.filter(isClassOngoing)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const upcomingClasses = liveClasses.filter(cls => cls.status === 'scheduled' && new Date(cls.scheduledAt) > now)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    .slice(0, 5);
  const history = liveClasses.filter(cls => {
    const row = classAttendance(cls);
    return row?.completed || row?.cancelled;
  });
  const attendedClasses = history.filter(cls => classAttendance(cls)?.creditSource)
    .slice(0, 5);
  const missedClasses = history.filter(cls => {
    const row = classAttendance(cls);
    return row?.liveStatus === 'absent' && !row.recorded;
  }).slice(0, 5);
  const unverifiedClasses = history.filter(cls => {
    const row = classAttendance(cls);
    return row && !row.creditSource && !row.historicalUnverified &&
      (row.liveStatus === 'pending' || row.liveStatus === 'unresolved');
  }).slice(0, 5);

  const localSubmittedAssignments = assignments.filter(a => !!a.submission).length;
  const localPendingAssignments = assignments.length - localSubmittedAssignments;
const localCompletedLectures = lectures.filter(
  l => l.isCompleted === true
).length;
  const localCurriculumTopics = curriculum?.modules.reduce((sum, module) => sum + module.topics.length, 0) || 0;
  const localScheduledTopics = curriculum?.modules.reduce((sum, module) => sum + module.topics.filter(topic => !!topic.scheduledAt).length, 0) || 0;
  const totalTrackedItems = Math.max(1, liveClasses.length + lectures.length + assignments.length);
  const localLearningProgress = clampPercent(Math.round((((scheduleAttendance?.liveAttended ?? 0) + localCompletedLectures + localSubmittedAssignments) / totalTrackedItems) * 100));
  const metrics = portalSummary?.metrics;
  const attendance = metrics ?? scheduleAttendance;
  const attendanceRate = attendance?.liveAttendancePercentage;
  const overallAttendance = attendance?.overallCoveragePercentage;
  const recordedAttendance = attendance?.recordedAttendancePercentage;
  const submittedAssignments = metrics?.submittedAssignments ?? localSubmittedAssignments;
  const pendingAssignments = metrics?.pendingAssignments ?? localPendingAssignments;
  const completedLectures = metrics?.completedLectures ?? localCompletedLectures;
  const curriculumTopics = metrics?.curriculumTopics ?? localCurriculumTopics;
  const scheduledTopics = metrics?.scheduledTopics ?? localScheduledTopics;
  const learningProgress = metrics?.learningProgress ?? localLearningProgress;
  const recordingCompletion = metrics?.recordingCompletion ?? (lectures.length ? Math.round((completedLectures / lectures.length) * 100) : 0);
  const assignmentCompletion = metrics?.assignmentCompletion ?? (assignments.length ? Math.round((submittedAssignments / assignments.length) * 100) : 0);
  const totalLectures = metrics?.totalLectures ?? lectures.length;
  const totalAssignments = metrics?.totalAssignments ?? assignments.length;
  const mentoringSessions = metrics?.mentoringSessions ?? bookings.length;
  const nextClass = ongoingClasses[0] || upcomingClasses[0] || null;
  const certificateReady = portalSummary?.certificate.isEligible ?? false;
  const certificateRequest = portalSummary?.certificate.request || null;

  const sidebarItems: { id: MainView; code: string; label: string }[] = [
    { id: 'dashboard', code: 'DB', label: 'Dashboard' },
    { id: 'curriculum', code: 'RD', label: 'Roadmap' },
    { id: 'sessions', code: 'MT', label: 'Mentoring' },
    { id: 'performance', code: 'AN', label: 'Analytics' },
    { id: 'certificates', code: 'CF', label: 'Certificates' },
    { id: 'foundation', code: 'FB', label: 'Foundation & Build-Up' },
    { id: 'study-materials', code: 'SM', label: 'Study Material' },
    { id: 'projects', code: 'PJ', label: 'Projects' },
    { id: 'placement-drive', code: 'PD', label: 'Placement Drive' },
    { id: 'settings', code: 'ST', label: 'Settings' },
  ];

  const fallbackAnnouncements = [
    pendingAssignments > 0
      ? `${pendingAssignments} assignment${pendingAssignments === 1 ? '' : 's'} waiting for submission.`
      : 'All visible assignments are submitted.',
    nextClass
      ? `Next class: ${nextClass.topic} at ${formatDateTime(nextClass.scheduledAt)}.`
      : 'Your next class schedule will appear here once published.',
    totalLectures > 0
      ? `${totalLectures} class recording${totalLectures === 1 ? '' : 's'} available for revision.`
      : 'Class recordings will unlock after completed sessions.',
  ];
  const announcements = portalSummary?.announcements?.length ? portalSummary.announcements : fallbackAnnouncements;
  const recommendations = portalSummary?.recommendations?.length
    ? portalSummary.recommendations
    : [
      { title: 'Revision', action: totalLectures > completedLectures ? 'Continue recorded lectures' : 'Keep notes warm' },
      { title: 'Practice', action: pendingAssignments > 0 ? 'Submit pending assignment work' : 'Prepare portfolio evidence' },
      { title: 'Mentoring', action: mentoringSessions > 0 ? 'Review mentor feedback' : 'Book a doubt clearing session' },
      { title: 'Class readiness', action: nextClass ? `Prepare for ${nextClass.classNumber}` : 'Watch for the next schedule' },
    ];
  const selectedSlot = mentorSlots.find(slot => slot.dateTime === bookingForm.dateTime);

  const handleCertificateRequest = async () => {
    setCertificateRequesting(true);
    setCertificateMessage('');
    try {
      const res = await studentPortalApi.requestCertificate();
      setCertificateMessage(res.data.message || 'Certificate request submitted for review.');
      await fetchData();
    } catch (err: any) {
      setCertificateMessage(err.response?.data?.message || 'Unable to request certificate. Please try again.');
    } finally {
      setCertificateRequesting(false);
    }
  };

  if (!courseId && !loading) {
    return (
      <div className="student-shell student-shell-standalone">
        <section className="student-empty-card">
          <div className="student-empty-mark">NE</div>
          <h2>Not Enrolled</h2>
          <p>You have not been enrolled in a course yet. Contact your institute team to activate your workspace.</p>
          <button className="btn btn-secondary btn-sm" onClick={handleLogout}>Sign Out</button>
        </section>
      </div>
    );
  }

  const renderClassRow = (cls: LiveClass, state: 'live' | 'upcoming' | 'attended' | 'missed') => {
    const row = classAttendance(cls);
    const statusLabel = state === 'live' ? 'Going on' : state === 'upcoming' ? 'Upcoming' :
      row ? attendanceLabel(row) : 'Awaiting attendance';
    const canJoin = cls.canJoin !== false && (state === 'live' || state === 'upcoming');

    return (
      <article key={cls._id} className={`student-schedule-row ${state}`}>
        <div className="student-schedule-date">
          <span>{formatUkDate(cls.scheduledAt, { month: 'short' })}</span>
          <strong>{formatUkDate(cls.scheduledAt, { day: '2-digit' })}</strong>
        </div>
        <div className="student-schedule-body">
          <div className="student-row-meta">
            <span className="student-pill primary">{cls.classNumber}</span>
            <span className={`student-pill ${state}`}>{statusLabel}</span>
            {row?.recorded && <span className="student-pill success">Recorded</span>}
          </div>
          <h3>{cls.topic}</h3>
          <p>
            {state === 'live'
              ? `Started ${formatDateTime(cls.scheduledAt)} • Live until teacher ends the session`
              : `${formatDateTime(cls.scheduledAt)} • ${cls.duration} minutes`}
          </p>
        </div>
        {canJoin ? (
          <button className="btn btn-primary btn-sm student-action-btn" onClick={() => handleJoinMeet(cls)} disabled={!!attendingId}>
            {attendingId === cls._id ? 'Joining...' : state === 'live' ? 'Rejoin Class' : 'Join Class'}
          </button>
        ) : (
          <span className={`student-status-chip ${state === 'attended' ? 'success' : 'danger'}`}>
            {row?.creditSource === 'legacy' ? 'Historical credit' : row?.creditSource === 'recorded' ? 'Recorded credit' : statusLabel}
          </span>
        )}
      </article>
    );
  };

  const renderLiveClasses = () => (
    <div className="student-stack">
      <div className="student-kpi-grid">
        <div className="student-kpi-card urgent">
          <span>Going on</span>
          <strong>{ongoingClasses.length}</strong>
          <small>Classes currently live</small>
        </div>
        <div className="student-kpi-card">
          <span>Upcoming</span>
          <strong>{upcomingClasses.length}</strong>
          <small>Next scheduled classes</small>
        </div>
        <div className="student-kpi-card success">
          <span>Live Attendance</span>
          <strong>{formatAttendancePercentage(attendanceRate)}</strong>
          <small>{attendance ? `${attendance.liveAttended} of ${attendance.verifiedLiveClasses} resolved live classes` : 'Awaiting attendance data'}</small>
        </div>
      </div>

      {liveClasses.length === 0 ? (
        <div className="student-empty-panel">
          <div className="student-empty-mark">LC</div>
          <h3>No live classes yet</h3>
          <p>Your upcoming schedule will appear here once your batch timetable is published.</p>
        </div>
      ) : (
        <>
          {ongoingClasses.length > 0 && (
            <section className="student-section-panel">
              <div className="student-section-head">
                <div>
                  <span className="student-eyebrow">Now live</span>
                  <h2>Join your active class</h2>
                </div>
                <span className="student-live-dot">Live</span>
              </div>
              {ongoingClasses.map(cls => renderClassRow(cls, 'live'))}
            </section>
          )}

          <section className="student-section-panel">
            <div className="student-section-head">
              <div>
                <span className="student-eyebrow">Schedule</span>
                <h2>Upcoming classes</h2>
              </div>
              <span className="student-pill primary">Next 5</span>
            </div>
            {upcomingClasses.length === 0 ? (
              <div className="student-inline-empty">No upcoming classes scheduled.</div>
            ) : upcomingClasses.map(cls => renderClassRow(cls, 'upcoming'))}
          </section>

          <div className="student-two-column">
            <section className="student-section-panel">
              <div className="student-section-head compact">
                <h2>Attended</h2>
                <span className="student-pill success">Last 5</span>
              </div>
              {attendedClasses.length === 0 ? (
                <div className="student-inline-empty">No attended classes yet.</div>
              ) : attendedClasses.map(cls => renderClassRow(cls, 'attended'))}
            </section>

            <section className="student-section-panel">
              <div className="student-section-head compact">
                <h2>Missed</h2>
                <span className="student-pill danger">Last 5</span>
              </div>
              {missedClasses.length === 0 ? (
                <div className="student-inline-empty">No missed classes. Keep it steady.</div>
              ) : missedClasses.map(cls => renderClassRow(cls, 'missed'))}
            </section>
          </div>
          {unverifiedClasses.length > 0 && (
            <section className="student-section-panel">
              <div className="student-section-head compact"><h2>Attendance awaiting verification</h2></div>
              <ul>
                {unverifiedClasses.map(cls => {
                  const row = classAttendance(cls)!;
                  return <li key={cls._id}>{cls.classNumber} · {cls.topic} · {attendanceLabel(row)}</li>;
                })}
              </ul>
            </section>
          )}
          {history.length > 0 && (
            <details className="student-section-panel">
              <summary>Class attendance history ({history.length})</summary>
              <div className="table-wrapper">
                <table>
                  <thead><tr><th>Class</th><th>Batch</th><th>Date</th><th>Live</th><th>Recording Credit</th><th>Overall Coverage</th></tr></thead>
                  <tbody>
                    {history.map(cls => {
                      const row = classAttendance(cls)!;
                      return (
                        <tr key={cls._id}>
                          <td>{cls.classNumber} · {cls.topic}</td><td>{cls.batchName ?? '—'}</td><td>{formatDateTime(cls.scheduledAt)}</td>
                          <td>{attendanceLabel(row)}</td><td>{row.recorded ? 'Completed' : row.completed ? 'Not Completed' : '—'}</td>
                          <td>{coverageLabel(row)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );

  const renderRecordedLectures = () => (
    <div className="student-stack">
      <section className="student-section-panel">
        <div className="student-section-head">
          <div>
            <span className="student-eyebrow">Revision library</span>
            <h2>Recorded lectures</h2>
          </div>
          <span className="student-pill primary">{completedLectures}/{totalLectures || 0} completed</span>
        </div>

        {lectures.length === 0 ? (
          <div className="student-empty-panel embedded">
            <div className="student-empty-mark">RC</div>
            <h3>No recordings yet</h3>
            <p>Completed live classes will appear here for batch-only revision access.</p>
          </div>
        ) : lectures.map((lecture, idx) => {
          const typeInfo = VIDEO_TYPE_INFO[lecture.videoType] || VIDEO_TYPE_INFO.other;
          const isExpanded = expandedLecture === lecture._id;
          const isCompleted = lecture.isCompleted === true;
          const progress = lecture.completionPercentage;

          return (
            <article key={lecture._id} className={`student-recording-card${isCompleted ? ' completed' : ''}`}>
              <div className="student-recording-summary">
                <div className="student-type-mark" style={{ background: `${typeInfo.color}15`, color: typeInfo.color }}>
                  {isCompleted ? 'OK' : typeInfo.icon}
                </div>
                <div className="student-recording-copy">
                  <span>Lecture #{idx + 1} • {typeInfo.label}</span>
                  <h3>{lecture.title}</h3>
                  <div className="student-progress-track" role="progressbar" aria-label="Unique video content watched"
                    aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? undefined}>
                    <div style={{ width: `${progress ?? 0}%` }} />
                  </div>
                  <small>{formatCoveragePercentage(progress)} unique content watched
                    {lecture.durationSeconds != null && ` · ${formatRecordingTime(lecture.uniqueWatchedSeconds ?? 0)} / ${formatRecordingTime(lecture.durationSeconds)}`}
                  </small>
                  {lecture.recordingAttendanceEarnedAt && <small> · Recording attendance earned</small>}
                  {!lecture.recordingAttendanceEarnedAt && lecture.attendanceThresholdPercent &&
                    <small> · {lecture.attendanceThresholdPercent}% verified playback for attendance</small>}
                  {lecture.historicalCompletion && <small> · Prior completion preserved</small>}
                  {lecture.attendanceTrackingSupported === false && <small> · Attendance tracking unavailable for this player</small>}
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => setExpandedLecture(isExpanded ? null : lecture._id)}>
                  {isExpanded ? 'Collapse' : (lecture.lastPosition || 0) >= 2 ? 'Resume' : 'Watch'}
                </button>
              </div>
              {isExpanded && (
                <div className="student-player-wrap">
                  <RecordedLecturePlayer
                    key={lecture._id}
                    lecture={lecture}
                    initialPosition={lecture.lastPosition || 0}
                    onProgressSaved={() => refreshAttendance(true)}
                    onWatchProgress={progress => setLectures(current => current.map(item => item._id === lecture._id ? {
                      ...item,
                      verifiedWatchSeconds: Math.max(item.verifiedWatchSeconds ?? 0, progress.verifiedWatchSeconds),
                      isCompleted: item.isCompleted || progress.isCompleted,
                      lastPosition: progress.lastPosition,
                      durationSeconds: progress.durationSeconds,
                      uniqueWatchedSeconds: progress.uniqueWatchedSeconds,
                      completionPercentage: progress.completionPercentage,
                      fullVideoCompleted: progress.fullVideoCompleted,
                      historicalCompletion: progress.historicalCompletion,
                      nextUnwatchedSeconds: progress.nextUnwatchedSeconds,
                      recordingAttendanceEarnedAt: progress.recordingAttendanceEarnedAt ?? item.recordingAttendanceEarnedAt,
                    } : item))}
                  />
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );

  const renderAssignments = () => (
    <div className="student-stack">
      <div className="student-kpi-grid">
        <div className="student-kpi-card">
          <span>Total work</span>
          <strong>{totalAssignments}</strong>
          <small>Assignments assigned</small>
        </div>
        <div className="student-kpi-card success">
          <span>Submitted</span>
          <strong>{submittedAssignments}</strong>
          <small>Reviewed or awaiting review</small>
        </div>
        <div className="student-kpi-card warning">
          <span>Pending</span>
          <strong>{pendingAssignments}</strong>
          <small>Needs action</small>
        </div>
      </div>

      {assignments.length === 0 ? (
        <div className="student-empty-panel">
          <div className="student-empty-mark">AS</div>
          <h3>No assignments yet</h3>
          <p>Practice work and submissions will appear here once your teacher publishes them.</p>
        </div>
      ) : assignments.map(assignment => {
        const overdue = new Date(assignment.dueDate) < new Date();
        const status = assignment.submission ? assignment.submission.status : overdue ? 'overdue' : 'pending';

        return (
          <article key={assignment._id} className={`student-assignment-card ${status}`}>
            <div className="student-assignment-main">
              <div className="student-row-meta">
                {assignment.submission ? (
                  <span className={`student-pill ${assignment.submission.status === 'late' ? 'danger' : 'success'}`}>
                    {assignment.submission.status === 'late' ? 'Submitted late' : 'Submitted'}
                  </span>
                ) : overdue ? (
                  <span className="student-pill danger">Overdue</span>
                ) : (
                  <span className="student-pill warning">Pending</span>
                )}
                <span className="student-pill neutral">Due {formatShortDate(assignment.dueDate)}</span>
              </div>
              <h3>{assignment.title}</h3>
              <p>{assignment.description}</p>
              {assignment.submission && (
                <div className="student-submission-note">
                  <strong>Last submitted:</strong> {formatUkDateTime(assignment.submission.submittedAt)}
                  {assignment.submission.notes && <span>{assignment.submission.notes}</span>}
                </div>
              )}
            </div>
            <div className="student-card-actions">
              <button className="btn btn-primary btn-sm" onClick={() => openSubmissionModal(assignment)}>
                {assignment.submission ? 'Update Submission' : 'Submit Work'}
              </button>
              {assignment.attachmentUrl && <a href={assignment.attachmentUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">View Attachment</a>}
              {assignment.submission?.driveLink && <a href={assignment.submission.driveLink} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Your Drive Link</a>}
            </div>
          </article>
        );
      })}
    </div>
  );

  const renderDashboard = () => (
    <div className="student-hub">
      <section className="student-hero-panel">
        <div className="student-hero-copy">
          <span className="student-eyebrow">Brit Institute · My learning</span>
          <h1>Welcome back, {user?.name || 'learner'}</h1>
          <p>{courseTitle}</p>
          <p>Batch · {portalSummary?.currentBatches?.map(batch => batch.name).join(', ') || 'Unavailable'}</p>
          <div className="student-hero-actions">
            <button className="btn btn-primary" onClick={() => { setDashTab('live'); setView('dashboard'); document.getElementById('class-work')?.scrollIntoView(); }}>View Schedule</button>
            <button className="hub-ai" onClick={() => navigate('/dashboard/ai-tutor')}>Ask Brit AI Tutor ↗</button>
          </div>
        </div>
        <div className="student-readiness-card">
          <div
            className="student-readiness-ring"
            style={{ background: `conic-gradient(#d4af37 ${learningProgress}%, #e7eef8 0)` }}
          >
            <div>{metrics || liveClasses.length || lectures.length || assignments.length ? learningProgress+'%' : '—'}</div>
          </div>
          <span>Course progress</span>
          <small>Based on classes, recordings, and submissions</small>
        </div>
      </section>

      {portalError && <div className="alert alert-error">{portalError}</div>}
      <LearningFocus bookings={bookings} pending={pendingAssignments} materials={studyMaterials.length}
        open={setView} assignments={() => { setDashTab('assignments'); document.getElementById('class-work')?.scrollIntoView(); }} />

      <div className="student-overview-grid">
        <div className="student-overview-card">
          <span>Overall Attendance</span>
          <strong>{formatAttendancePercentage(overallAttendance)}</strong>
          <small>{attendance ? `${attendance.coveredClasses} / ${attendance.overallCoverageClasses} completed classes covered` : 'Awaiting attendance data'}</small>
          {attendance && <small>Awaiting evidence: {attendance.pendingVerificationClasses}</small>}
          {!!attendance?.historicalUnverifiedClasses && <small>Historical classes excluded from coverage: {attendance.historicalUnverifiedClasses}</small>}
          <small>Live Attendance: {formatAttendancePercentage(attendanceRate)}</small>
          <small>Recorded Attendance: {formatAttendancePercentage(recordedAttendance)} · {attendance?.recordedAttended ?? '—'} classes</small>
        </div>
        <div className="student-overview-card">
          <span>Recorded Lectures</span>
          <strong>{totalLectures}</strong>
          <small>{completedLectures} completed</small>
        </div>
        <div className="student-overview-card">
          <span>Assignments</span>
          <strong>{submittedAssignments}/{totalAssignments}</strong>
          <small>{pendingAssignments} pending</small>
        </div>
        <div className="student-overview-card gold">
          <span>Curriculum</span>
          <strong>{scheduledTopics}/{curriculumTopics}</strong>
          <small>Classes scheduled</small>
        </div>
      </div>

      <div className="student-dashboard-grid">
        <section id="class-work" className="student-learning-panel">
          <div className="tabs student-tabs">
            {[
              { key: 'live', label: 'Live Classes' },
              { key: 'recorded', label: 'Recorded Lectures' },
              { key: 'assignments', label: 'Assignments' },
            ].map(tab => (
              <button key={tab.key} className={`tab-btn${dashTab === tab.key ? ' active' : ''}`} onClick={() => setDashTab(tab.key as DashboardTab)}>
                {tab.label}
              </button>
            ))}
          </div>

          {dashTab === 'live' && renderLiveClasses()}
          {dashTab === 'recorded' && renderRecordedLectures()}
          {dashTab === 'assignments' && renderAssignments()}
        </section>

        <aside className="student-insight-rail">
          <section className="student-next-card">
            <span className="student-eyebrow">{ongoingClasses.length > 0 ? 'Class in progress' : 'Next up'}</span>
            {nextClass ? (
              <>
                <h2>{nextClass.topic}</h2>
                <p>{formatDateTime(nextClass.scheduledAt)}</p>
                <button className="btn btn-primary btn-sm" onClick={() => handleJoinMeet(nextClass)} disabled={!!attendingId}>
                  {ongoingClasses.length > 0 ? 'Join Class' : 'Open Class'}
                </button>
              </>
            ) : (
              <>
                <h2>No class scheduled</h2>
                <p>Your timetable will update once your teacher schedules the next session.</p>
              </>
            )}
          </section>

          <section className="student-side-panel">
            <div className="student-section-head compact">
              <h2>Announcements</h2>
            </div>
            {announcements.map((item, index) => (
              <div key={item} className="student-announcement">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <p>{item}</p>
              </div>
            ))}
          </section>

          <section className="student-side-panel">
            <div className="student-section-head compact">
              <h2>Study focus</h2>
            </div>
            <button className="student-focus-row" onClick={() => setView('curriculum')}>
              <span>Roadmap</span>
              <strong>{curriculumTopics || 0} classes</strong>
            </button>
            <button className="student-focus-row" onClick={() => setView('performance')}>
              <span>Performance</span>
              <strong>{learningProgress}%</strong>
            </button>
            <button className="student-focus-row" onClick={() => setView('sessions')}>
              <span>Mentoring</span>
              <strong>{mentoringSessions} sessions</strong>
            </button>
          </section>
        </aside>
      </div>
    </div>
  );

  const renderCurriculum = () => (
    <>
      <section className="student-page-hero">
        <span className="student-eyebrow">Learning roadmap</span>
        <h1>Your batch curriculum</h1>
        <p>Follow each module, scheduled class, and practical milestone from one clean roadmap.</p>
      </section>

      {!curriculum || curriculum.modules.length === 0 ? (
        <div className="student-empty-panel">
          <div className="student-empty-mark">CR</div>
          <h3>No curriculum available yet</h3>
          <p>Your batch roadmap will appear here once assigned by the institute team.</p>
        </div>
      ) : (
        <div className="student-stack">
          <div className="student-kpi-grid">
            <div className="student-kpi-card"><span>Modules</span><strong>{curriculum.modules.length}</strong><small>Structured learning blocks</small></div>
            <div className="student-kpi-card"><span>Classes</span><strong>{curriculumTopics}</strong><small>Total curriculum topics</small></div>
            <div className="student-kpi-card success"><span>Scheduled</span><strong>{scheduledTopics}</strong><small>Classes with dates</small></div>
          </div>

          {curriculum.modules.map((module, moduleIndex) => (
            <section key={module._id || moduleIndex} className="student-roadmap-module">
              <div className="student-module-head">
                <div>
                  <span>Module {moduleIndex + 1}</span>
                  <h2>{module.title}</h2>
                </div>
                <strong>{module.topics.length} classes</strong>
              </div>
              <div className="student-roadmap-list">
                {module.topics.map((topic, topicIndex) => (
                  <article key={topic._id || topicIndex} className="student-roadmap-item">
                    <div className="student-roadmap-index">{String(topicIndex + 1).padStart(2, '0')}</div>
                    <div>
                      <h3>{topic.title}</h3>
                      <p>{topic.scheduledAt ? `Scheduled ${formatDateTime(topic.scheduledAt)}` : 'Schedule will be updated by your teacher'}</p>
                    </div>
                    <div className="student-roadmap-tags">
                      <span className="student-pill neutral">{topic.duration} mins</span>
                      {topic.meetingLink ? <span className="student-pill success">Class Ready</span> : <span className="student-pill neutral">Class Pending</span>}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );

 
const renderSessions = () => (
  <>
    <section className="student-page-hero split">
      <div>
        <span className="student-eyebrow">
          Mentor support
        </span>

        <h1>One-to-one sessions</h1>

        <p>
          Book personal guidance for doubts, projects,
          interview prep, and portfolio feedback.
        </p>
      </div>

      <button
        className="btn btn-primary"
        onClick={() => openBookingModal()}
      >
        Book New Session
      </button>
    </section>

    <div className="student-stack">
      {bookings.length === 0 ? (
        <div className="student-empty-panel">
          <div className="student-empty-mark">MT</div>

          <h3>No sessions scheduled</h3>

          <p>
            Request a focused mentor session whenever
            you need help with a concept or project.
          </p>

          <button
            className="btn btn-primary btn-sm"
            onClick={() => openBookingModal()}
          >
            Book First Session
          </button>
        </div>
      ) : bookings.map(booking => (
        <article
          key={booking._id}
          className={`student-session-card ${booking.status}`}
        >
          <div>
            <div className="student-row-meta">
              <span
                className={`student-pill ${
                  booking.status === 'accepted' ||
                  booking.status === 'completed'
                    ? 'success'
                    : booking.status === 'pending'
                      ? 'warning'
                      : 'neutral'
                }`}
              >
                {booking.status}
              </span>

              <span className="student-pill neutral">
                ID {booking._id.slice(-6)}
              </span>
            </div>

            <h3>{booking.topic}</h3>

            <p>
              Mentor: <strong>{booking.mentor.name}</strong>
              {' • '}
              {formatDateTime(booking.dateTime)}
            </p>

            {booking.status === 'completed' &&
              booking.feedback && (
                <div
                  style={{
                    marginTop: '10px',
                    fontSize: '13px',
                    color: '#d4a017',
                  }}
                >
                  {'★'.repeat(booking.feedback.rating)}
                  {'☆'.repeat(5 - booking.feedback.rating)}
                  {' '}
                  ({booking.feedback.rating}/5)
                </div>
              )}
          </div>

          <div className="student-card-actions">

            {booking.status === 'accepted' &&
              booking.meetingLink && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    window.open(
                      booking.meetingLink,
                      '_blank'
                    )
                  }
                >
                  Join Session
                </button>
              )}

            {(booking.status === 'pending' ||
              booking.status === 'accepted') && (
                <>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      openBookingModal(booking)
                    }
                  >
                    Reschedule
                  </button>

                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() =>
                      handleCancelBooking(booking._id)
                    }
                  >
                    Cancel
                  </button>
                </>
              )}

            {/* Feedback button for completed sessions */}
            {booking.status === 'completed' &&
              !booking.feedback && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    openFeedbackModal(booking)
                  }
                >
                  Give Feedback
                </button>
              )}

            {/* Feedback already submitted */}
            {booking.status === 'completed' &&
              booking.feedback && (
                <span
                  className="student-pill success"
                  style={{
                    padding: '8px 12px',
                  }}
                >
                  ✓ Feedback Submitted
                </span>
              )}

          </div>
        </article>
      ))}
    </div>
  </>
);


  const renderPerformance = () => (
    <>
      <section className="student-page-hero">
        <span className="student-eyebrow">Performance analytics</span>
        <h1>Your learning signal</h1>
        <p>Track attendance, revision habits, submissions, and readiness in a simple performance cockpit.</p>
      </section>

      <div className="student-analytics-grid">
        {[
          { label: 'Overall progress', value: learningProgress, help: 'Combined class, recording, and assignment activity' },
          { label: 'Overall attendance', value: overallAttendance, help: attendance
            ? `${attendance.coveredClasses} / ${attendance.overallCoverageClasses} classes covered · ${attendance.pendingVerificationClasses} awaiting evidence`
            : 'Awaiting attendance data' },
          { label: 'Recording completion', value: recordingCompletion, help: 'Recorded lectures marked complete' },
          { label: 'Assignment completion', value: assignmentCompletion, help: 'Submitted work versus assigned work' },
        ].map(item => (
          <section key={item.label} className="student-analytics-card">
            <div className="student-section-head compact">
              <h2>{item.label}</h2>
              <strong>{formatAttendancePercentage(item.value)}</strong>
            </div>
            <div className="student-progress-track large"><div style={{ width: `${item.value ?? 0}%` }} /></div>
            <p>{item.help}</p>
          </section>
        ))}
      </div>

      <section className="student-section-panel">
        <div className="student-section-head">
          <div>
            <span className="student-eyebrow">Skill habits</span>
            <h2>Recommended focus</h2>
          </div>
        </div>
        <div className="student-focus-grid">
          {recommendations.map((recommendation) => (
            <div key={recommendation.title}>
              <strong>{recommendation.title}</strong>
              <span>{recommendation.action}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );

  const renderCertificates = () => (
    <>
      <section className="student-page-hero">
        <span className="student-eyebrow">Certificates</span>
        <h1>Achievement and completion</h1>
        <p>Your certificate status is calculated from attendance, learning activity, and assignment progress.</p>
      </section>

      <section className="student-certificate-card">
        <div>
          <span className="student-eyebrow">Brit Institute</span>
          <h2>{courseTitle}</h2>
          <p>
            {certificateRequest
              ? `Certificate request status: ${certificateRequest.status}.`
              : certificateReady ? 'You are ready for certificate review.' : 'Keep progressing to unlock certificate review.'}
          </p>
          <div className="student-certificate-grid">
            <div><span>Progress</span><strong>{learningProgress}%</strong></div>
            <div><span>Certificate attendance</span><strong>{formatAttendancePercentage(attendance?.certificateAttendancePercentage)}</strong></div>
            <div><span>Assignments</span><strong>{submittedAssignments}/{totalAssignments}</strong></div>
          </div>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleCertificateRequest}
          disabled={!certificateReady || certificateRequesting || Boolean(certificateRequest && ['pending', 'approved', 'issued'].includes(certificateRequest.status))}
        >
          {certificateRequesting
            ? 'Submitting...'
            : certificateRequest?.status === 'pending'
              ? 'Request Sent'
              : certificateRequest?.status === 'approved'
                ? 'Approved'
                : certificateRequest?.status === 'issued'
                  ? 'Issued'
                  : certificateReady ? 'Request Certificate' : 'Certificate Locked'}
        </button>
      </section>

      {certificateMessage && (
        <div className={`alert ${certificateMessage.toLowerCase().includes('unable') || certificateMessage.toLowerCase().includes('not completed') ? 'alert-error' : 'alert-success'}`}>
          {certificateMessage}
        </div>
      )}

      <div className="student-two-column">
        <section className="student-section-panel">
          <div className="student-section-head compact"><h2>Requirements</h2></div>
          {!portalSummary && <p className="student-panel-copy">Certificate eligibility is unavailable while attendance loads.</p>}
          {(portalSummary?.certificate.requirements ?? []).map((requirement) => (
            <div key={requirement.label} className={`student-check-row${requirement.passed ? ' complete' : ''}`}>
              <span>{requirement.label}</span>
              <strong>{requirement.label.includes('Assignments') ? `${submittedAssignments}/${totalAssignments}` : `${requirement.value}%`}</strong>
            </div>
          ))}
        </section>
        <section className="student-section-panel">
          <div className="student-section-head compact"><h2>Portfolio proof</h2></div>
          <p className="student-panel-copy">Keep your projects, notes, and submissions complete so your certificate review has strong evidence.</p>
        </section>
      </div>
    </>
  );

  const renderFoundationBuildUp = () => (
    <>
      <section className="student-page-hero">
        <span className="student-eyebrow">Foundation & Build-Up</span>
        <h1>Extra learning library</h1>
        <p>Build core concepts with shared recordings and resources from the institute team.</p>
      </section>

      <section className="student-section-panel">
        <div className="student-section-head">
          <div>
            <span className="student-eyebrow">Shared resources</span>
            <h2>Foundation videos</h2>
          </div>
          <span className="student-pill primary">{foundationResources.length} available</span>
        </div>

        {foundationResources.length === 0 ? (
          <div className="student-empty-panel embedded">
            <div className="student-empty-mark">FB</div>
            <h3>No Foundation & Build-Up videos yet</h3>
            <p>Shared foundation videos will appear here once your institute team uploads them.</p>
          </div>
        ) : foundationResources.map((resource, idx) => {
          const typeInfo = VIDEO_TYPE_INFO[resource.videoType] || VIDEO_TYPE_INFO.other;
          const isExpanded = expandedFoundation === resource._id;

          return (
            <article key={resource._id} className="student-recording-card">
              <div className="student-recording-summary">
                <div className="student-type-mark" style={{ background: `${typeInfo.color}15`, color: typeInfo.color }}>
                  {typeInfo.icon}
                </div>
                <div className="student-recording-copy">
                  <span>Foundation #{idx + 1} • {typeInfo.label}</span>
                  <h3>{resource.title}</h3>
                  {resource.description && <p>{resource.description}</p>}
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => setExpandedFoundation(isExpanded ? null : resource._id)}>
                  {isExpanded ? 'Collapse' : 'Watch'}
                </button>
              </div>
              {isExpanded && (
                <div className="student-player-wrap">
                  <RecordedLecturePlayer lecture={resource} streamKind="foundation" />
                </div>
              )}
            </article>
          );
        })}
      </section>
    </>
  );

  const renderStudyMaterials = () => (
    <>
      <section className="student-page-hero">
        <span className="student-eyebrow">Study Material</span>
        <h1>Shared learning resources</h1>
        <p>Open Drive files, documents, slides, sheets, and useful links shared by your institute team.</p>
      </section>

      <section className="student-section-panel">
        <div className="student-section-head">
          <div>
            <span className="student-eyebrow">Resources</span>
            <h2>Study material</h2>
          </div>
          <span className="student-pill primary">{studyMaterials.length} available</span>
        </div>

        {studyMaterials.length === 0 ? (
          <div className="student-empty-panel embedded">
            <div className="student-empty-mark">SM</div>
            <h3>No study material yet</h3>
            <p>Study links and files will appear here once your teacher or admin adds them.</p>
          </div>
        ) : (
          <div className="student-material-grid">
            {studyMaterials.map((material, idx) => {
              const typeInfo = MATERIAL_TYPE_INFO[material.materialType] || MATERIAL_TYPE_INFO.other;
              return (
                <article key={material._id} className="student-material-card">
                  <div className="student-type-mark" style={{ background: `${typeInfo.color}15`, color: typeInfo.color }}>
                    {typeInfo.icon}
                  </div>
                  <div className="student-material-copy">
                    <span>Material #{idx + 1} • {typeInfo.label}</span>
                    <h3>{material.title}</h3>
                    {material.description && <p>{material.description}</p>}
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={() => openBatchLink('study-materials', material._id, material.materialUrl)}>
                    Open
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );

  const renderProjects = () => (
    <>
      <section className="student-page-hero">
        <span className="student-eyebrow">Projects</span>
        <h1>Build your portfolio</h1>
        <p>Open the practical projects shared with your batch and see the skills each project will help you apply.</p>
      </section>

      <section className="student-section-panel">
        <div className="student-section-head">
          <div>
            <span className="student-eyebrow">Batch projects</span>
            <h2>Projects ready to start</h2>
          </div>
          <span className="student-pill primary">{projects.length} available</span>
        </div>

        {projects.length === 0 ? (
          <div className="student-empty-panel embedded">
            <div className="student-empty-mark">PJ</div>
            <h3>No projects yet</h3>
            <p>Projects will appear here once your teacher or mentor publishes them for your batch.</p>
          </div>
        ) : (
          <div className="student-material-grid">
            {projects.map((project, index) => (
              <article key={project._id} className="student-material-card student-project-card">
                <div className="student-type-mark" style={{ background: project.resourceType === 'zip' ? '#7c3aed15' : '#05966915', color: project.resourceType === 'zip' ? '#7c3aed' : '#059669' }}>
                  {project.resourceType === 'zip' ? 'ZIP' : project.resourceType === 'github' ? 'GH' : 'DR'}
                </div>
                <div className="student-material-copy">
                  <span>Project #{index + 1} • {project.resourceType === 'zip' ? 'ZIP download' : project.resourceType === 'github' ? 'GitHub' : 'Google Drive'}</span>
                  <h3>{project.name}</h3>
                  {project.description && <p>{project.description}</p>}
                  <div className="project-skill-list student-project-skills">
                    {(project.skills || []).map(skill => <span key={skill} className="project-skill">{skill}</span>)}
                  </div>
                </div>
                {project.resourceType !== 'zip' ? (
                  <button className="btn btn-primary btn-sm" onClick={() => openBatchLink('projects', project._id, project.resourceUrl)}>{project.resourceType === 'github' ? 'Open GitHub' : 'Open Project'}</button>
                ) : (
                  <button className="btn btn-primary btn-sm" onClick={() => handleProjectDownload(project)} disabled={downloadingProjectId === project._id}>
                    {downloadingProjectId === project._id ? 'Downloading...' : 'Download ZIP'}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );

  const renderPlacementDrive = () => {
    const formatFileSize = (bytes: number) => {
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const stepCount =
      (resumeFile || placementProfile?.resumeUrl ? 1 : 0) +
      (placementForm.linkedinUrl.trim() ? 1 : 0) +
      (placementForm.githubUrl.trim() ? 1 : 0);

    return (
      <div style={{ maxWidth: '640px', margin: '0 auto' }}>
        <section className="student-page-hero split" style={{ padding: '22px 26px', marginBottom: '18px' }}>
          <div>
            <span className="student-eyebrow">Placement Drive</span>
            <h1 style={{ fontSize: '22px' }}>Profile Optimization</h1>
            <p style={{ fontSize: '13px' }}>
              Upload your Resume, LinkedIn, and GitHub links so the admin team can review and optimize them.
            </p>
          </div>
          <span
            className={`student-pill ${
              placementProfile?.status === 'optimized'
                ? 'success'
                : placementProfile?.status === 'in_review'
                ? 'warning'
                : 'primary'
            }`}
          >
            {placementProfile?.status === 'optimized'
              ? 'Optimized'
              : placementProfile?.status === 'in_review'
              ? 'In Review'
              : `${stepCount}/3 Ready`}
          </span>
        </section>

        {placementProfile?.adminNotes && (
          <section
            className="student-section-panel"
            style={{ marginBottom: '18px', borderLeft: '4px solid #2457d3', padding: '16px 20px' }}
          >
            <div className="student-section-head compact">
              <h2 style={{ fontSize: '15px' }}>Admin Optimization Feedback</h2>
              {placementProfile.optimizedResumeUrl && (
                <a
                  href={placementProfile.optimizedResumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  Download Optimized Resume
                </a>
              )}
            </div>
            <p className="student-panel-copy" style={{ whiteSpace: 'pre-line', fontSize: '13px' }}>
              {placementProfile.adminNotes}
            </p>
          </section>
        )}

        <section className="student-section-panel" style={{ padding: '24px' }}>
          <div className="student-section-head" style={{ marginBottom: '14px' }}>
            <div>
              <span className="student-eyebrow">3-Step Submission</span>
              <h2 style={{ fontSize: '18px' }}>Your Placement Profile</h2>
            </div>
            {placementProfile?.updatedAt && (
              <span className="student-pill neutral" style={{ fontSize: '11px' }}>
                Updated {formatDateTime(placementProfile.updatedAt)}
              </span>
            )}
          </div>

          <div style={{ marginBottom: '20px' }}>
            <div className="student-progress-track">
              <div style={{ width: `${Math.round((stepCount / 3) * 100)}%`, transition: 'width 0.3s ease' }} />
            </div>
          </div>

          {placementMessage && (
            <div className={`alert ${placementMessage.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {placementMessage.text}
            </div>
          )}

          <form onSubmit={handleSavePlacementProfile} className="student-stack" style={{ gap: '16px' }}>
            {/* Field 1: Interactive Drag & Drop Resume Upload */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">1. Upload Resume</label>

              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.doc,.docx"
                style={{ display: 'none' }}
                onChange={(e) => handleResumeSelection(e.target.files?.[0] || null)}
              />

              <div
                onClick={() => resumeInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingResume(true);
                }}
                onDragLeave={() => setIsDraggingResume(false)}
                onDrop={handleResumeDrop}
                style={{
                  border: `2px dashed ${isDraggingResume ? '#4f46e5' : '#818cf8'}`,
                  borderRadius: '14px',
                  padding: '28px 20px',
                  textAlign: 'center',
                  backgroundColor: isDraggingResume ? '#eef2ff' : '#fafbff',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                <p style={{ margin: 0, fontSize: '15px', fontWeight: 500, color: '#334155', lineHeight: 1.5 }}>
                  Drag and drop your resume to upload
                  <br />
                  or
                </p>
                <span
                  style={{
                    display: 'inline-block',
                    marginTop: '6px',
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#4f46e5',
                  }}
                >
                  Select file
                </span>
                <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  PDF, DOC, DOCX • Max file size 5 MB
                </p>
              </div>

              {/* Selected New File Card */}
              {resumeFile && (
                <div
                  style={{
                    marginTop: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                    <span
                      style={{
                        padding: '4px 8px',
                        borderRadius: '6px',
                        backgroundColor: '#eef2ff',
                        color: '#4f46e5',
                        fontSize: '11px',
                        fontWeight: 700,
                      }}
                    >
                      NEW
                    </span>
                    <span
                      style={{
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#1e293b',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {resumeFile.name}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>{formatFileSize(resumeFile.size)}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setResumeFile(null);
                        if (resumeInputRef.current) resumeInputRef.current.value = '';
                      }}
                      style={{
                        border: 'none',
                        background: '#fee2e2',
                        color: '#dc2626',
                        borderRadius: '6px',
                        width: '24px',
                        height: '24px',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '12px',
                      }}
                      title="Remove file"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}

              {/* Existing Saved Resume Card */}
              {!resumeFile && placementProfile?.resumeUrl && (
                <div
                  style={{
                    marginTop: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f8fafc',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                    {placementProfile.resumeFileName}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void downloadResume(placementProfile._id, placementProfile.resumeFileName)
                      .catch(() => alert('Unable to download your resume. Please sign in again or retry.'))}
                  >
                    Download resume
                  </button>
                </div>
              )}
            </div>

            {/* Field 2: LinkedIn Link */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">2. LinkedIn Profile Link</label>
                {placementForm.linkedinUrl.trim() && (
                  <a
                    href={placementForm.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '12px', color: '#2457d3', fontWeight: 600 }}
                  >
                    Test Link ↗
                  </a>
                )}
              </div>
              <input
                type="url"
                className="form-input"
                placeholder="https://www.linkedin.com/in/your-username"
                value={placementForm.linkedinUrl}
                onChange={(e) => setPlacementForm((prev) => ({ ...prev, linkedinUrl: e.target.value }))}
                required
              />
            </div>

            {/* Field 3: GitHub Link */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">3. GitHub Profile Link</label>
                {placementForm.githubUrl.trim() && (
                  <a
                    href={placementForm.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '12px', color: '#2457d3', fontWeight: 600 }}
                  >
                    Test Link ↗
                  </a>
                )}
              </div>
              <input
                type="url"
                className="form-input"
                placeholder="https://github.com/your-username"
                value={placementForm.githubUrl}
                onChange={(e) => setPlacementForm((prev) => ({ ...prev, githubUrl: e.target.value }))}
                required
              />
            </div>

            <div className="modal-actions" style={{ justifyContent: 'space-between', marginTop: '6px' }}>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                {stepCount === 3 ? 'All 3 fields ready to submit' : `Complete ${3 - stepCount} more field(s)`}
              </span>
              <button type="submit" className="btn btn-primary" disabled={placementSaving}>
                {placementSaving
                  ? 'Uploading...'
                  : placementProfile
                  ? 'Update Placement Profile'
                  : 'Submit for Optimization'}
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  };

  const renderSettings = () => (
    <section className="student-settings-panel">
      <span className="student-eyebrow">Account</span>
      <h1>Profile settings</h1>
      <div className="student-form-grid">
        <div className="form-group">
          <label className="form-label">Full Name</label>
          <input className="form-input" value={user?.name || ''} disabled />
        </div>
        <div className="form-group">
          <label className="form-label">Username</label>
          <input className="form-input" value={user?.username || ''} disabled />
        </div>
        <div className="form-group">
          <label className="form-label">Programme</label>
          <input className="form-input" value={courseTitle} disabled />
        </div>
      </div>
      <div className="alert alert-info">Name, username, and programme are managed by your teacher or super admin.</div>
      <ChangePasswordForm />
    </section>
  );

  return (
    <div className="student-shell">
      <aside className="student-sidebar">
        <div className="student-brand-panel">
          <BrandLogo subtitle={'Student\nWorkspace'} />
        </div>

        <div className="student-sidebar-status">
          <span>Current programme</span>
          <strong>{courseTitle}</strong>
        </div>

        <nav className="student-nav">
          {sidebarItems.map(item => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`student-nav-item${view === item.id ? ' active' : ''}`}
            >
              <span className="student-nav-code">{item.code}</span>
              <span>{item.label}</span>
            </button>
          ))}
          <button className="student-nav-item" onClick={() => navigate('/dashboard/ai-tutor')}>
            <span className="student-nav-code">AI</span>
            <span>Brit AI Tutor</span>
          </button>
        </nav>

        <div className="student-account-card">
          <div className="student-avatar">{user?.name?.charAt(0) || 'S'}</div>
          <div>
            <strong>{user?.name}</strong>
            <span>Student Account</span>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={handleLogout}>Sign Out</button>
        </div>
      </aside>

      <main className="student-main">
        {loading ? (
          <div className="loading-center"><div className="spinner" /><span>Preparing your dashboard...</span></div>
        ) : (
          <div className="fade-in">
            {view === 'dashboard' && renderDashboard()}
            {view === 'curriculum' && renderCurriculum()}
            {view === 'sessions' && renderSessions()}
            {view === 'performance' && renderPerformance()}
            {view === 'certificates' && renderCertificates()}
            {view === 'foundation' && renderFoundationBuildUp()}
            {view === 'study-materials' && renderStudyMaterials()}
            {view === 'projects' && renderProjects()}
            {view === 'placement-drive' && renderPlacementDrive()}
            {view === 'settings' && renderSettings()}
          </div>
        )}
      </main>

      {placementToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            right: '24px',
            bottom: '24px',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor: placementToast.type === 'success' ? '#0f172a' : '#7f1d1d',
            color: '#ffffff',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.22)',
            border: `1px solid ${placementToast.type === 'success' ? '#10b981' : '#f87171'}`,
            fontSize: '14px',
            fontWeight: 600,
          }}
        >
          <span
            style={{
              width: '22px',
              height: '22px',
              borderRadius: '50%',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: placementToast.type === 'success' ? '#10b981' : '#ef4444',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            {placementToast.type === 'success' ? '✓' : '!'}
          </span>
          <span>{placementToast.text}</span>
          <button
            type="button"
            onClick={() => setPlacementToast(null)}
            aria-label="Close notification"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#cbd5e1',
              cursor: 'pointer',
              fontSize: '14px',
              padding: '0 2px',
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>
      )}



{feedbackBooking && (
  <div
    className="modal-overlay"
    onClick={e => {
      if (e.target === e.currentTarget) {
        closeFeedbackModal();
      }
    }}
  >
    <div
      className="modal student-booking-modal"
      style={{ maxWidth: '540px' }}
      role="dialog"
      aria-label="Mentoring Session Feedback"
    >
      <div className="modal-header">
        <div>
          <h2>Mentoring Session Feedback</h2>
          <p className="student-modal-subtitle">
            Share your one-to-one mentoring experience.
          </p>
        </div>

        <button
          className="modal-close"
          onClick={closeFeedbackModal}
          disabled={feedbackSaving}
        >
          X
        </button>
      </div>

      {feedbackError && (
        <div className="alert alert-error">
          {feedbackError}
        </div>
      )}

      <div
        style={{
          padding: '16px',
          background: 'var(--bg-secondary, #f8fafc)',
          borderRadius: '10px',
          marginBottom: '20px',
        }}
      >
        <p>
          <strong>Topic:</strong>{' '}
          {feedbackBooking.topic}
        </p>

        <p>
          <strong>Duration:</strong>{' '}
          {feedbackBooking.duration || 30} minutes
        </p>

        <p>
          <strong>Status:</strong>{' '}
          <span style={{ color: '#16a34a' }}>
            Completed
          </span>
        </p>
      </div>

      <div className="form-group">
        <label className="form-label">
          How would you rate your mentoring session?
        </label>

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '12px',
            padding: '15px 0',
          }}
        >
          {[1, 2, 3, 4, 5].map(star => (
            <button
              key={star}
              type="button"
              aria-label={`Rate ${star} out of 5`}
              aria-pressed={feedbackRating === star}
              disabled={feedbackSaving}
              onClick={() => setFeedbackRating(star)}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontSize: '36px',
                color:
                  feedbackRating >= star
                    ? '#d4a017'
                    : '#cbd5e1',
              }}
            >
              ★
            </button>
          ))}
        </div>

        <p
          style={{
            textAlign: 'center',
            fontSize: '13px',
            color: 'var(--text-muted)',
          }}
        >
          {[
            'Select your rating',
            'Poor',
            'Fair',
            'Good',
            'Very Good',
            'Excellent',
          ][feedbackRating]}
        </p>
      </div>

      <div className="form-group">
        <label className="form-label">
          Was your query resolved?
        </label>

        <select
          className="form-select"
          value={feedbackResolved}
          disabled={feedbackSaving}
          onChange={e =>
            setFeedbackResolved(
              e.target.value as
                | 'yes'
                | 'partially'
                | 'no'
            )
          }
        >
          <option value="yes">
            Yes, completely
          </option>

          <option value="partially">
            Partially
          </option>

          <option value="no">
            No
          </option>
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">
          Additional feedback (optional)
        </label>

        <textarea
          className="form-input"
          rows={4}
          maxLength={2000}
          placeholder="Tell us about your mentoring experience..."
          value={feedbackComment}
          disabled={feedbackSaving}
          onChange={e =>
            setFeedbackComment(e.target.value)
          }
          style={{
            resize: 'vertical',
            width: '100%',
          }}
        />

        <small
          style={{
            color: 'var(--text-muted)',
          }}
        >
          {feedbackComment.length}/2000 characters
        </small>
      </div>

      <div className="modal-footer">
        <button
          className="btn btn-secondary"
          onClick={closeFeedbackModal}
          disabled={feedbackSaving}
        >
          Cancel
        </button>

        <button
          className="btn btn-primary"
          onClick={handleSubmitFeedback}
          disabled={
            feedbackSaving ||
            feedbackRating === 0
          }
        >
          {feedbackSaving
            ? 'Submitting...'
            : 'Submit Feedback'}
        </button>
      </div>
    </div>
  </div>
)}

      {showBookingModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) closeBookingModal(); }}>
          <div className="modal student-booking-modal" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <div>
                <h2>{reschedulingBooking ? 'Reschedule 1:1 Session' : 'Book 1:1 Session'}</h2>
                <p className="student-modal-subtitle">Pick one available mentor slot. Booked slots are blocked automatically.</p>
              </div>
              <button className="modal-close" onClick={closeBookingModal}>X</button>
            </div>
            {bookingError && <div className="alert alert-error">{bookingError}</div>}
            <div className="form-group">
              <label className="form-label">Select Mentor</label>
              <select
                className="form-select"
                value={bookingForm.mentor}
                onChange={e => handleBookingFieldChange('mentor', e.target.value)}
              >
                <option value="">Select your mentor</option>
                {mentors.map(m => <option key={m._id} value={m._id}>{m.name} (@{m.username})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">What do you want to discuss?</label>
              <input
                className="form-input"
                placeholder="Example: Python basics doubt"
                value={bookingForm.topic}
                onChange={e => handleBookingFieldChange('topic', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Preferred Date</label>
              <MentoringDatePicker
                value={bookingForm.date}
                onChange={date => handleBookingFieldChange('date', date)}
              />
            </div>
            <div className="form-group">
              <div className="student-slot-header">
                <label className="form-label">Available Time Slots</label>
                <div className="student-slot-legend">
                  <span><i className="available" /> Available</span>
                  <span><i className="booked" /> Booked</span>
                </div>
              </div>
              {!bookingForm.mentor ? (
                <div className="student-slot-empty">Select a mentor to see availability.</div>
              ) : slotsLoading ? (
                <div className="student-slot-empty">Loading available slots...</div>
              ) : mentorSlots.length === 0 ? (
                <div className="student-slot-empty">No slots found for this date.</div>
              ) : (
                <div className="student-slot-grid">
                  {mentorSlots.map(slot => {
                    const selected = bookingForm.dateTime === slot.dateTime;
                    const ownSlot = Boolean(reschedulingBooking && slot.bookingId === reschedulingBooking._id);
                    const unavailable = !isSelectableMentorSlot(slot, reschedulingBooking);
                    return (
                      <button
                        key={slot.dateTime}
                        type="button"
                        className={`student-slot-btn ${ownSlot ? 'current' : slot.status}${selected ? ' selected' : ''}`}
                        disabled={unavailable}
                        onClick={() => setBookingForm(prev => ({ ...prev, dateTime: slot.dateTime }))}
                        title={ownSlot && !unavailable ? 'Your current session slot' : slot.reason || (slot.status === 'available' && !unavailable ? 'Book this time' : 'This slot is unavailable')}
                      >
                        <span>{slot.label}</span>
                        <small>{ownSlot && !unavailable ? 'Current' : slot.status === 'past' || new Date(slot.dateTime).getTime() <= Date.now() ? 'Past' : slot.status === 'available' ? 'Open' : slot.status === 'booked' ? 'Booked' : 'Unavailable'}</small>
                      </button>
                    );
                  })}
                </div>
              )}
              {mentorSlots.some(slot => slot.status === 'unavailable') && (
                <div className="student-slot-empty">Daily booking limit reached. Please select another day.</div>
              )}
              {selectedSlot && (
                <div className="student-slot-selection">
                  Selected slot: <strong>{selectedSlot.label}</strong> on {formatShortDate(bookingForm.dateTime)}
                </div>
              )}
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={closeBookingModal}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCreateBooking} disabled={bookingSaving || slotsLoading || !selectedSlot || !isSelectableMentorSlot(selectedSlot, reschedulingBooking)}>
                {bookingSaving ? (reschedulingBooking ? 'Rescheduling...' : 'Booking...') : (reschedulingBooking ? 'Confirm Reschedule' : 'Confirm Booking')}
              </button>
            </div>
          </div>
        </div>
      )}

      {submissionModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setSubmissionModal(null); }}>
          <div className="modal" style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <div>
                <h2>{submissionModal.submission ? 'Update Assignment Submission' : 'Submit Assignment'}</h2>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>{submissionModal.title}</p>
              </div>
              <button className="modal-close" onClick={() => setSubmissionModal(null)}>X</button>
            </div>

            {submissionError && <div className="alert alert-error">{submissionError}</div>}

            <div className="form-group">
              <label className="form-label">Google Drive Link</label>
              <input
                className="form-input"
                placeholder="https://drive.google.com/..."
                value={submissionForm.driveLink}
                onChange={e => setSubmissionForm(f => ({ ...f, driveLink: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">File Link</label>
              <input
                className="form-input"
                placeholder="PDF, Docs, OneDrive, Dropbox, etc."
                value={submissionForm.fileLink}
                onChange={e => setSubmissionForm(f => ({ ...f, fileLink: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Repository / Project Link</label>
              <input
                className="form-input"
                placeholder="GitHub, GitLab, deployed project link..."
                value={submissionForm.repoLink}
                onChange={e => setSubmissionForm(f => ({ ...f, repoLink: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Notes for Teacher</label>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="Explain what you submitted, blockers, or anything your teacher should review..."
                value={submissionForm.notes}
                onChange={e => setSubmissionForm(f => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <div className="alert alert-info">
              Submitting after the due date will automatically be marked as late. You can update your submission later.
            </div>

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setSubmissionModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSubmitAssignment} disabled={submissionSaving}>
                {submissionSaving ? 'Submitting...' : (submissionModal.submission ? 'Update Submission' : 'Submit Assignment')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}