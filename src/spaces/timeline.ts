/** A playable clock: the 360 video, or the procedural placeholder soundscape. */
export interface Timeline {
  readonly duration: number;
  readonly currentTime: number;
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
  seek(t: number): void;
}

export class VideoTimeline implements Timeline {
  constructor(private video: HTMLVideoElement, private fallbackDuration: number) {}
  get duration() {
    return Number.isFinite(this.video.duration) && this.video.duration > 0 ? this.video.duration : this.fallbackDuration;
  }
  get currentTime() {
    return this.video.currentTime;
  }
  get paused() {
    return this.video.paused;
  }
  play() {
    return this.video.play();
  }
  pause() {
    this.video.pause();
  }
  seek(t: number) {
    this.video.currentTime = Math.max(0, Math.min(this.duration - 0.05, t));
  }
}
