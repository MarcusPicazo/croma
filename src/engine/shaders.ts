/**
 * GLSL ES 3.00 shaders for ChromaEngine.
 *
 * Coordinate space: CSS pixels, origin bottom-left (gl_FragCoord / pixelRatio).
 * Working in CSS px keeps waves perfectly circular at any aspect ratio and
 * makes HERO_TUNING values resolution-independent.
 */

export const MAX_DROPS = 64;
export const MAX_RINGS = 4;

/** Fullscreen triangle generated from gl_VertexID — no vertex buffers. */
export const VERTEX_SHADER = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

#define MAX_DROPS ${MAX_DROPS}
#define MAX_RINGS ${MAX_RINGS}

uniform float uPixelRatio;
uniform float uTime;
uniform int   uCount;
// Per-drop values depending only on age are precomputed on the CPU once per
// drop per frame (not once per pixel):
// xy: center (CSS px, y-up) · z: ring radius · w: ring width (CSS px)
uniform vec4  uDrops[MAX_DROPS];
// rgb: linear color · a: amplitude envelope (attack · decay · tail)
uniform vec4  uColors[MAX_DROPS];
// x: age fraction 0..1 · y: wave scale (octave) · z: core amplitude · w: dispersion (CSS px)
uniform vec4  uParams[MAX_DROPS];

uniform float uRingSpacing;
uniform int   uRings;
uniform float uExposure;
uniform float uInterference;
uniform float uGrain;
uniform uint  uFrame;

out vec4 outColor;

// PCG3D integer hash — high quality, branchless, stable across GPUs.
uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}

void main() {
  vec2 p = gl_FragCoord.xy / uPixelRatio;

  vec3  light = vec3(0.0);
  float field = 0.0;   // signed wave height (sum)
  float energy = 0.0;  // sum of squared heights

  for (int i = 0; i < MAX_DROPS; i++) {
    if (i >= uCount) break;
    vec4 d = uDrops[i];
    vec4 c = uColors[i];
    vec4 q = uParams[i];

    float radius  = d.z;
    float width   = d.w;
    float a       = q.x;
    float sc      = q.y;
    float disp    = q.w;
    float spacing = uRingSpacing * sc;
    float coreR   = (9.0 + 26.0 * a) * sc;

    // Early out with squared distances (no sqrt for pixels the drop can't reach).
    vec2 dp = p - d.xy;
    float dd = dot(dp, dp);
    float reach = max(radius + 3.5 * width + disp, 3.0 * coreR);
    if (dd > reach * reach) continue;
    float dist = sqrt(dd);
    float env = c.a;

    // Slight desaturation in the rings gives every channel energy, so the
    // R/G/B radius offsets read as subtle prismatic fringes.
    vec3 ringTint = mix(c.rgb, vec3(max(c.r, max(c.g, c.b))), 0.1);

    vec3  rings = vec3(0.0);
    float height = 0.0;
    float inner = radius - float(uRings - 1) * spacing - 3.5 * width - disp;
    if (dist > inner) {
      float k_amp = 1.0;
      float iw = 1.0 / width;
      for (int k = 0; k < MAX_RINGS; k++) {
        if (k >= uRings) break;
        float rk = radius - float(k) * spacing;
        // Only evaluate this ring's gaussians near its band (beyond 3.5 widths
        // the contribution is < e^-12 — invisible).
        if (rk > 0.0 && abs(dist - rk) < 3.5 * width + disp) {
          vec3 x = (vec3(dist) - vec3(rk + disp, rk, rk - disp)) * iw;
          vec3 g = exp(-x * x);
          float grow = smoothstep(0.0, 2.5 * width, rk);
          rings  += g * (k_amp * grow);
          // Alternate crest/trough so neighbouring drops can interfere.
          height += (k == 1 ? -0.7 : 1.0) * g.g * k_amp * grow;
        }
        k_amp *= 0.56;
      }
    }

    float core = q.z * exp(-dd / (coreR * coreR));

    light += env * (ringTint * rings + c.rgb * core);

    float h = height * env;
    field  += h;
    energy += h * h;
  }

  // Interference: only the cross terms (field² − Σh²) — zero for a lone drop,
  // positive where crests meet, negative where a crest meets a trough.
  float cross = (field * field - energy) / (energy + 1e-3);
  light *= max(0.0, 1.0 + uInterference * clamp(cross, -1.0, 1.0));

  // Soft tone mapping: crossings blend like light and never clip to white.
  vec3 mapped = 1.0 - exp(-light * uExposure);
  vec3 col = pow(mapped, vec3(1.0 / 2.2));

  // Film grain (only on lit areas) + triangular dither to kill banding.
  // Pure black stays #000.
  uvec3 n = pcg3d(uvec3(uvec2(gl_FragCoord.xy), uFrame));
  vec3 r = vec3(n) * (1.0 / 4294967295.0);
  float lum = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
  float lit = smoothstep(0.0, 0.002, lum);
  col += (r.x - 0.5) * uGrain * sqrt(lum);
  col += (r.y + r.z - 1.0) * (1.0 / 255.0) * lit;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
