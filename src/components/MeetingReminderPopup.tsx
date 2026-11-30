// import React, { useEffect, useMemo, useState } from 'react';
// import { liveClassApi } from '../api';
// import { useAuth } from '../context/AuthContext';
// import { formatUkDateTime, formatUkTime } from '../utils/ukTime';

// interface Batch {
//   _id: string;
//   name: string;
// }

// interface LiveClass {
//   _id: string;
//   classNumber: string;
//   topic: string;
//   meetingLink: string;
//   zoomStartUrl?: string;
//   scheduledAt: string;
//   duration: number;
//   status: string;
//   batch?: Batch;
// }

// const REMINDER_BEFORE_MINUTES = 10;
// const DISMISSED_KEY = 'brit_dismissed_meeting_reminders';

// const readDismissed = (): string[] => {
//   try {
//     return JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]');
//   } catch {
//     return [];
//   }
// };

// export default function MeetingReminderPopup() {
//   const { user, loading } = useAuth();
//   const [classes, setClasses] = useState<LiveClass[]>([]);
//   const [dismissed, setDismissed] = useState<string[]>(readDismissed);
//   const [now, setNow] = useState(new Date());

//   const isStaff = user ? ['admin', 'teacher', 'superadmin'].includes(user.role) : false;

//   useEffect(() => {
//     if (!user || loading) return;

//     let cancelled = false;
//     const fetchClasses = async () => {
//       try {
//         const res = isStaff ? await liveClassApi.getAll() : await liveClassApi.getMine();
//         if (!cancelled) setClasses(res.data.liveClasses || []);
//       } catch (err) {
//         console.error('Failed to load meeting reminders', err);
//       }
//     };

//     fetchClasses();
//     const interval = window.setInterval(fetchClasses, 30_000);

//     return () => {
//       cancelled = true;
//       window.clearInterval(interval);
//     };
//   }, [isStaff, loading, user]);

//   useEffect(() => {
//     const interval = window.setInterval(() => setNow(new Date()), 30_000);
//     return () => window.clearInterval(interval);
//   }, []);

//   const reminderClass = useMemo(() => {
//     return classes
//       .filter((cls) => {
//         if (dismissed.includes(cls._id) || cls.status === 'ended') return false;

//         const startsAt = new Date(cls.scheduledAt);
//         const endsAt = new Date(startsAt.getTime() + cls.duration * 60 * 1000);
//         if (cls.status !== 'live' && endsAt < now) return false;
//         const reminderAt = new Date(startsAt.getTime() - REMINDER_BEFORE_MINUTES * 60 * 1000);
//         return now >= reminderAt;
//       })
//       .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];
//   }, [classes, dismissed, now]);

//   if (!user || loading || !reminderClass) return null;

//   const startsAt = new Date(reminderClass.scheduledAt);
//   const endsAt = new Date(startsAt.getTime() + reminderClass.duration * 60 * 1000);
//   const isOngoing = reminderClass.status === 'live' || (startsAt <= now && endsAt >= now);
//   const meetingUrl = isStaff && reminderClass.zoomStartUrl ? reminderClass.zoomStartUrl : reminderClass.meetingLink;

//   const closeReminder = () => {
//     const next = Array.from(new Set([...dismissed, reminderClass._id]));
//     setDismissed(next);
//     localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
//   };

//   const openMeeting = async () => {
//     if (!isStaff) {
//       try {
//         await liveClassApi.attend(reminderClass._id);
//       } catch (err) {
//         console.error('Failed to mark attendance from reminder', err);
//       }
//     }
//     window.open(meetingUrl, '_blank', 'noopener,noreferrer');
//   };

//   return (
//     <div className="meeting-reminder-overlay" role="dialog" aria-modal="true" aria-labelledby="meeting-reminder-title">
//       <div className="meeting-reminder">
//         <button className="modal-close meeting-reminder-close" aria-label="Close meeting reminder" onClick={closeReminder}>✕</button>
//         <div className="meeting-reminder-status">
//           <span className={`badge ${isOngoing ? 'badge-live' : 'badge-overdue'}`}>
//             {isOngoing ? 'Going on' : 'Starting soon'}
//           </span>
//         </div>
//         <h2 id="meeting-reminder-title">{reminderClass.topic}</h2>
//         <p className="meeting-reminder-meta">
//           {reminderClass.classNumber}
//           {reminderClass.batch?.name ? ` • ${reminderClass.batch.name}` : ''}
//         </p>
//         <div className="meeting-reminder-time">
//           <div>
//             <span>Starts</span>
//             <strong>{formatUkDateTime(startsAt)}</strong>
//           </div>
//           <div>
//             <span>Ends</span>
//             <strong>{reminderClass.status === 'ended' ? 'Closed' : formatUkTime(endsAt)}</strong>
//           </div>
//         </div>
//         <button className="btn btn-zoom meeting-reminder-action" onClick={openMeeting}>
//           {isStaff ? 'Start Zoom Meeting' : isOngoing ? 'Rejoin Class' : 'Join Class'}
//         </button>
//       </div>
//     </div>
//   );
// }



import crypto from 'crypto';
import { Request, Response } from 'express';
import { config } from '../config/env';
import { LiveClass } from '../models/LiveClass.model';

import {
  syncZoomRecordingForLiveClass,
} from '../services/recordedLectureSync.service';

import {
  ZoomRecordingsResponse,
} from '../services/zoom.service';

import {
  autoMarkAbsent,
} from './liveClass.controller';

interface ZoomMeetingEvent {
  id?: string | number;
  uuid?: string;
  start_time?: string;
  end_time?: string;
}

interface ZoomWebhookBody {
  event?: string;
  payload?: {
    plainToken?: string;
    object?: ZoomMeetingEvent;
  };
}

// Get raw webhook body
const getRawBody = (req: Request): Buffer => {
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }

  return Buffer.from(
    JSON.stringify(req.body || {})
  );
};

// Parse webhook body
const getBody = (
  req: Request
): ZoomWebhookBody => {
  return JSON.parse(
    getRawBody(req).toString('utf8')
  ) as ZoomWebhookBody;
};

// Generate webhook signature
const createZoomSignature = (
  message: string
): string => {
  return crypto
    .createHmac(
      'sha256',
      config.zoom.webhookSecretToken
    )
    .update(message)
    .digest('hex');
};

// Verify incoming Zoom webhook
const verifyZoomWebhook = (
  req: Request
): boolean => {

  if (!config.zoom.webhookSecretToken) {
    return false;
  }

  const timestamp = String(
    req.headers['x-zm-request-timestamp'] || ''
  );

  const signature = String(
    req.headers['x-zm-signature'] || ''
  );

  if (!timestamp || !signature) {
    return false;
  }

  const ageSeconds = Math.abs(
    Date.now() / 1000 - Number(timestamp)
  );

  if (
    !Number.isFinite(ageSeconds) ||
    ageSeconds > 300
  ) {
    return false;
  }

  const message =
    `v0:${timestamp}:` +
    getRawBody(req).toString('utf8');

  const expected =
    `v0=${createZoomSignature(message)}`;

  const expectedBuffer = Buffer.from(expected);
  const signatureBuffer = Buffer.from(signature);

  if (
    expectedBuffer.length !==
    signatureBuffer.length
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    expectedBuffer,
    signatureBuffer
  );
};

// Main webhook controller
export const handleZoomWebhook = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const body = getBody(req);

    if (!config.zoom.webhookSecretToken) {
      res.status(503).json({
        success: false,
        message: 'Zoom webhook is not configured',
      });
      return;
    }

    // ======================================
    // 1. ZOOM URL VALIDATION
    // ======================================

    if (
      body.event === 'endpoint.url_validation'
    ) {

      const plainToken =
        body.payload?.plainToken || '';

      const encryptedToken =
        createZoomSignature(plainToken);

      res.json({
        plainToken,
        encryptedToken,
      });

      return;
    }

    // Verify Zoom signature
    if (!verifyZoomWebhook(req)) {

      res.status(401).json({
        success: false,
        message: 'Invalid Zoom webhook signature',
      });

      return;
    }

    const meeting = body.payload?.object;

    const meetingId = meeting?.id
      ? String(meeting.id)
      : '';

    const meetingUuid = meeting?.uuid
      ? String(meeting.uuid)
      : '';

    if (!meetingId && !meetingUuid) {

      res.json({
        success: true,
      });

      return;
    }

    // Find matching LMS class
    const liveClass = await LiveClass.findOne({
      $or: [
        ...(meetingId
          ? [{ zoomMeetingId: meetingId }]
          : []),

        ...(meetingUuid
          ? [{ zoomMeetingUuid: meetingUuid }]
          : []),
      ],
    });

    if (!liveClass) {

      res.json({
        success: true,
        message: 'No matching LMS class found',
      });

      return;
    }

    // ======================================
    // 2. ZOOM MEETING STARTED
    // ======================================

    if (body.event === 'meeting.started') {

      const startedAt = meeting?.start_time
        ? new Date(meeting.start_time)
        : new Date();

      await LiveClass.updateOne(
        {
          _id: liveClass._id,
          status: 'scheduled',
        },
        {
          $set: {
            status: 'live',
            startedAt: Number.isNaN(
              startedAt.getTime()
            )
              ? new Date()
              : startedAt,

            ...(meetingUuid
              ? { zoomMeetingUuid: meetingUuid }
              : {}),
          },

          $unset: {
            endedAt: 1,
          },
        }
      );

      console.log(
        `🟢 Zoom meeting started: ${liveClass.topic}`
      );
    }

    // ======================================
    // 3. ZOOM MEETING ENDED
    // ======================================

    if (body.event === 'meeting.ended') {

      if (liveClass.status !== 'ended') {

        await autoMarkAbsent(
          String(liveClass._id)
        );

        const endedAt = meeting?.end_time
          ? new Date(meeting.end_time)
          : new Date();

        await LiveClass.updateOne(
          { _id: liveClass._id },
          {
            $set: {
              status: 'ended',
              endedAt: Number.isNaN(
                endedAt.getTime()
              )
                ? new Date()
                : endedAt,
            },
          }
        );
      }

      console.log(
        `🔴 Zoom meeting ended: ${liveClass.topic}`
      );
    }

    // ======================================
    // 4. RECORDING COMPLETED
    // ======================================

    if (
      body.event === 'recording.completed' &&
      meeting
    ) {

      const recording =
        meeting as unknown as ZoomRecordingsResponse;

      await syncZoomRecordingForLiveClass(
        liveClass,
        recording
      );

      console.log(
        `🎥 Zoom recording synced: ${liveClass.topic}`
      );
    }

    res.json({
      success: true,
    });

  } catch (err) {

    console.error(
      'Zoom webhook error:',
      err
    );

    res.status(500).json({
      success: false,
      message: 'Unable to process Zoom webhook',
    });

  }
};
