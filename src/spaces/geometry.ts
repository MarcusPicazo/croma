/** Degrees ↔ radians and the yaw/pitch ↔ unit-vector convention used everywhere in Spaces. */
export const DEG = Math.PI / 180;

/**
 * yaw 0 = initial forward (−Z), + = right (+X); pitch + = up (+Y).
 * Writes into `out` (allocation-free).
 */
export function dirFromYawPitch(yawDeg: number, pitchDeg: number, out: { x: number; y: number; z: number }) {
  const y = yawDeg * DEG;
  const p = pitchDeg * DEG;
  out.x = Math.sin(y) * Math.cos(p);
  out.y = Math.sin(p);
  out.z = -Math.cos(y) * Math.cos(p);
  return out;
}

export function yawPitchFromDir(x: number, y: number, z: number): { yaw: number; pitch: number } {
  const len = Math.hypot(x, y, z) || 1;
  return {
    yaw: Math.atan2(x / len, -z / len) / DEG,
    pitch: Math.asin(Math.max(-1, Math.min(1, y / len))) / DEG,
  };
}

/** Wraps an angle to (−180, 180]. */
export function wrap180(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

export type Relative = 'ahead' | 'right' | 'left' | 'behind' | 'above' | 'below';

/** Where a sound is relative to the current view (for captions). */
export function relativeDirection(eventYaw: number, eventPitch: number, viewYaw: number): Relative {
  if (eventPitch > 40) return 'above';
  if (eventPitch < -50) return 'below';
  const d = wrap180(eventYaw - viewYaw);
  if (Math.abs(d) <= 45) return 'ahead';
  if (Math.abs(d) >= 135) return 'behind';
  return d > 0 ? 'right' : 'left';
}
