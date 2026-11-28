/**
 * Photosensitivity guard (WCAG 2.3.1 spirit): never more than 3 bright
 * "flashes" in any one-second window. A drop counts as a flash when it is
 * strong (velocity ≥ FLASH_VELOCITY). Over budget, drops are softened to a
 * dim ripple instead of flashing. A hard cap also limits total emissions.
 */
const FLASH_VELOCITY = 0.45;
const MAX_FLASHES_PER_SECOND = 3;
const MAX_DROPS_PER_SECOND = 14;
const SOFT_VELOCITY = 0.28;

export class FlashGuard {
  private flashes = new Float64Array(MAX_FLASHES_PER_SECOND);
  private flashHead = 0;
  private drops = new Float64Array(MAX_DROPS_PER_SECOND);
  private dropHead = 0;

  constructor() {
    this.flashes.fill(-Infinity);
    this.drops.fill(-Infinity);
  }

  /**
   * Returns the velocity to use (possibly softened), or −1 if the drop must be
   * skipped. `t` is in seconds. Allocation-free.
   */
  regulate(t: number, velocity: number): number {
    // Hard cap: the oldest of the last N drops must be > 1 s ago.
    if (t - this.drops[this.dropHead]! < 1) return -1;
    this.drops[this.dropHead] = t;
    this.dropHead = (this.dropHead + 1) % MAX_DROPS_PER_SECOND;

    if (velocity < FLASH_VELOCITY) return velocity;
    if (t - this.flashes[this.flashHead]! < 1) return Math.min(velocity, SOFT_VELOCITY);
    this.flashes[this.flashHead] = t;
    this.flashHead = (this.flashHead + 1) % MAX_FLASHES_PER_SECOND;
    return velocity;
  }
}
