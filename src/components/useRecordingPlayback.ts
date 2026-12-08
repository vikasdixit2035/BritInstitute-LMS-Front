import { useEffect, useRef, useState } from 'react';
import { recordedApi } from '../api';
import { PlaybackEventType, RecordingHeartbeat, VerifiedPlaybackProgress } from '../utils/recordingHeartbeat';

export function useRecordingPlayback(
  lectureId: string | undefined,
  enabled: boolean,
  onSaved?: (progress: VerifiedPlaybackProgress) => void,
) {
  const tracker = useRef<RecordingHeartbeat>();
  const video = useRef<HTMLVideoElement>();
  const saved = useRef(onSaved);
  saved.current = onSaved;
  const mounting = useRef({ active: false });
  const acquiring = useRef(false);
  const playing = useRef(false);
  const [status, setStatus] = useState('');
  const [canSwitch, setCanSwitch] = useState(false);
  const [eligible, setEligible] = useState<boolean>();
  const [durationVerified, setDurationVerified] = useState<boolean>();
  const lastSavedAt = useRef(0);
  const lastAck = useRef(0);

  useEffect(() => {
    const mount = { active: true };
    mounting.current = mount;
    setStatus('');
    setCanSwitch(false);
    setEligible(undefined);
    setDurationVerified(undefined);
    const closeSegment = (target?: HTMLVideoElement) => {
      if (target && playing.current) tracker.current?.sample(
        target.seeking ? 'seek' : 'pause', target.currentTime, target.playbackRate
      );
      playing.current = false;
    };
    const hide = () => {
      if (document.visibilityState !== 'hidden') return;
      closeSegment(video.current);
      video.current?.pause();
      tracker.current?.flush();
    };
    const pagehide = () => {
      closeSegment(video.current);
      tracker.current?.flush();
    };
    const online = () => tracker.current?.reconnect();
    if (enabled) {
      document.addEventListener('visibilitychange', hide);
      window.addEventListener('pagehide', pagehide);
      window.addEventListener('online', online);
    }
    return () => {
      closeSegment(video.current);
      mount.active = false;
      tracker.current?.dispose();
      tracker.current = undefined;
      acquiring.current = false;
      video.current = undefined;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', pagehide);
      window.removeEventListener('online', online);
    };
  }, [lectureId, enabled]);

  const acquire = async (target: HTMLVideoElement, takeOver = false) => {
    if (!enabled || !lectureId || acquiring.current) return;
    const mount = mounting.current;
    acquiring.current = true;
    const startPosition = target.currentTime;
    target.pause();
    setStatus('Connecting attendance tracking…');
    setCanSwitch(false);
    try {
      const { data } = await recordedApi.startPlayback(lectureId, takeOver);
      if (!mount.active) return;
      setEligible(data.attendanceEligible);
      setDurationVerified(typeof data.progress?.durationSeconds === 'number');
      setStatus('');
      lastSavedAt.current = performance.now();
      lastAck.current = 0;
      const playbackToken = data.playbackToken;
      tracker.current = new RecordingHeartbeat(
        lastSavedAt.current,
        (events, keepalive) => recordedApi.savePlayback(lectureId, playbackToken, events, keepalive).then(result => {
          // A keepalive and the serial request may succeed in either order.
          if (result.acknowledgedSequence >= lastAck.current) {
            lastAck.current = result.acknowledgedSequence;
            lastSavedAt.current = performance.now();
          }
          return result;
        }),
        progress => {
          if (mount.active) setStatus('');
          saved.current?.(progress);
        },
        (error, retrying) => {
          if (!mount.active) return;
          const response = (error as { response?: { data?: { message?: string; code?: string } } }).response;
          if (retrying) {
            setStatus('Connection interrupted. Retrying playback progress…');
            return;
          }
          playing.current = false;
          tracker.current = undefined;
          target.pause();
          setStatus(response?.data?.message ?? 'Playback progress could not be saved. Play again to reconnect.');
          setCanSwitch(response?.data?.code === 'SESSION_EXPIRED');
        },
      );
      saved.current?.(data.progress);
      if (document.visibilityState !== 'hidden') {
        if (target.currentTime !== startPosition) target.currentTime = startPosition;
        try { await target.play(); } catch { setStatus('Press Play to begin tracking.'); }
      }
    } catch (error) {
      if (!mount.active) return;
      const response = (error as { response?: { data?: { message?: string; code?: string } } }).response;
      setStatus(response?.data?.message ?? 'Unable to start attendance tracking. Press Play to retry.');
      setCanSwitch(response?.data?.code === 'SESSION_ACTIVE');
    } finally {
      if (mount.active) acquiring.current = false;
    }
  };

  const sample = (type: PlaybackEventType, target: HTMLVideoElement) => {
    video.current = target;
    tracker.current?.sample(type, target.currentTime, target.playbackRate);
  };

  return {
    status,
    eligible,
    durationVerified,
    canSwitch,
    switchTracking: () => { if (video.current) void acquire(video.current, true); },
    play: (target: HTMLVideoElement) => {
      if (!enabled || target.seeking || target.paused || document.visibilityState === 'hidden') return;
      video.current = target;
      // A long idle pause can outlive the session lease. Start a new one before counting.
      if (!tracker.current || performance.now() - lastSavedAt.current > 75_000) {
        playing.current = false;
        tracker.current?.dispose();
        tracker.current = undefined;
        void acquire(target);
      } else if (!playing.current) {
        playing.current = true;
        sample('play', target);
      }
    },
    tick: (target: HTMLVideoElement) => {
      if (playing.current && !target.paused && !target.seeking && !target.ended) sample('tick', target);
    },
    stop: (target: HTMLVideoElement, type: 'pause' | 'end' = 'pause', previousRate?: number) => {
      if (!playing.current) return;
      playing.current = false;
      if (previousRate !== undefined) {
        tracker.current?.sample(target.seeking ? 'seek' : type, target.currentTime, previousRate);
      } else sample(target.seeking ? 'seek' : type, target);
    },
    seek: (target: HTMLVideoElement, settled = true) => {
      const wasPlaying = playing.current;
      playing.current = false;
      if (settled || wasPlaying) sample('seek', target);
    },
  };
}
