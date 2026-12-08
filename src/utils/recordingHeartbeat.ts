export type PlaybackEventType = 'play' | 'tick' | 'pause' | 'seek' | 'end';

export interface PlaybackEvent {
  sequence: number;
  sampledAtMs: number;
  position: number;
  rate: number;
  type: PlaybackEventType;
}

export interface RecordingCoverage {
  durationSeconds: number | null;
  uniqueWatchedSeconds: number;
  completionPercentage: number | null;
  fullVideoCompleted: boolean;
  historicalCompletion: boolean;
  nextUnwatchedSeconds: number | null;
}

export const formatCoveragePercentage = (percent: number | null | undefined) =>
  typeof percent === 'number' ? `${percent}%` : '—';

export const formatRecordingTime = (seconds: number) => {
  const rounded = Math.max(0, Math.floor(seconds));
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
};

export interface VerifiedPlaybackProgress extends RecordingCoverage {
  verifiedWatchSeconds: number;
  isCompleted: boolean;
  lastPosition: number;
  recordingAttendanceEarnedAt?: string;
}

export interface PlaybackAcknowledgement {
  acknowledgedSequence: number;
  progress: VerifiedPlaybackProgress;
}

const heartbeatMs = 4_000;
const maxPending = 24;

export class RecordingHeartbeat {
  private events: PlaybackEvent[] = [];
  private sequence = 0;
  private lastSentAt = -Infinity;
  private lastAcknowledged = 0;
  private inFlight = false;
  private disposed = false;
  private retry?: ReturnType<typeof setTimeout>;
  private consecutiveFailures = 0;

  constructor(
    private readonly origin: number,
    private readonly send: (events: PlaybackEvent[], keepalive?: boolean) => Promise<PlaybackAcknowledgement>,
    private readonly saved: (progress: VerifiedPlaybackProgress) => void,
    private readonly onError: (error: unknown, recoverable: boolean) => void,
    private readonly now: () => number = () => performance.now(),
  ) {}

  sample = (type: PlaybackEventType, position: number, rate: number) => {
    const time = this.now();
    if (this.disposed || !Number.isFinite(position) || (type === 'tick' && time - this.lastSentAt < heartbeatMs)) return;
    if (this.events.length >= maxPending) {
      this.dispose();
      this.onError(new Error('Playback tracking lost its connection. Reconnect to continue earning watch time.'), false);
      return;
    }
    this.lastSentAt = time;
    this.events.push({ sequence: ++this.sequence, sampledAtMs: Math.max(0, time - this.origin), position, rate, type });
    void this.drain();
  };

  private drain = async (): Promise<void> => {
    if (this.disposed || this.inFlight || this.retry || !this.events.length) return;
    this.inFlight = true;
    try {
      const batch = this.events.slice();
      const acknowledgement = await this.send(batch);
      if (!Number.isSafeInteger(acknowledgement.acknowledgedSequence) ||
          acknowledgement.acknowledgedSequence < batch[0].sequence) {
        throw new Error('Playback acknowledgement did not advance');
      }
      this.accept(acknowledgement);
      this.consecutiveFailures = 0;
    } catch (error) {
      if (!this.disposed) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        const recoverable = (!status || status >= 500 || status === 429) && this.consecutiveFailures < 7;
        this.onError(error, recoverable);
        if (recoverable) {
          const wait = Math.min(8_000, 500 * 2 ** this.consecutiveFailures++);
          this.retry = setTimeout(() => {
            this.retry = undefined;
            void this.drain();
          }, wait);
        } else {
          this.dispose(false);
        }
      }
    } finally {
      this.inFlight = false;
      if (!this.retry) void this.drain();
    }
  };

  private accept(acknowledgement: PlaybackAcknowledgement) {
    if (acknowledgement.acknowledgedSequence <= this.lastAcknowledged) return;
    this.lastAcknowledged = acknowledgement.acknowledgedSequence;
    this.events = this.events.filter(event => event.sequence > this.lastAcknowledged);
    this.saved(acknowledgement.progress);
  }

  reconnect = () => {
    clearTimeout(this.retry);
    this.retry = undefined;
    void this.drain();
  };

  flush = () => {
    if (this.events.length) {
      void this.send(this.events.slice(), true).then(result => this.accept(result)).catch(() => {
        // The regular retry queue is still used while the player is mounted.
      });
    }
  };

  dispose = (flush = true) => {
    this.disposed = true;
    clearTimeout(this.retry);
    if (flush) this.flush();
  };
}
