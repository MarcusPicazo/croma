/**
 * GLSL ES 3.00 sources for FluidEngine (stable fluids, Stam 1999 / GPU Gems ch. 38).
 *
 * Every pass draws one full-screen triangle (no vertex buffers: gl_VertexID).
 * Simulation textures live in UV space [0,1]² with GL's bottom-left origin.
 * Velocity is stored in *simulation texels per second*.
 */

export const MAX_SPLATS = 16;
export const MAX_ACCENTS = 24;

export const BASE_VERTEX = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uTexel;
out vec2 vUv;
out vec2 vL;
out vec2 vR;
out vec2 vT;
out vec2 vB;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  vL = vUv - vec2(uTexel.x, 0.0);
  vR = vUv + vec2(uTexel.x, 0.0);
  vT = vUv + vec2(0.0, uTexel.y);
  vB = vUv - vec2(0.0, uTexel.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 o;
`;

/** Up to MAX_SPLATS gaussian splats in one pass (velocity: rgb = (vx, vy, 0)). */
export const SPLAT = /* glsl */ `${HEAD}
uniform sampler2D uTarget;
uniform float uAspect;
uniform int uCount;
uniform vec4 uA[${MAX_SPLATS}]; // x, y (uv), radius (uv-height units), unused
uniform vec4 uB[${MAX_SPLATS}]; // value rgb, unused
void main() {
  vec3 base = texture(uTarget, vUv).xyz;
  vec3 add = vec3(0.0);
  for (int i = 0; i < ${MAX_SPLATS}; i++) {
    if (i >= uCount) break;
    vec2 d = vUv - uA[i].xy;
    d.x *= uAspect;
    float r = uA[i].z;
    float q = dot(d, d) / (r * r);
    if (q < 9.0) add += exp(-q) * uB[i].xyz;
  }
  o = vec4(base + add, 1.0);
}`;

export const ADVECT = /* glsl */ `${HEAD}
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uVelTexel;
uniform float uDt;
uniform float uDissipation;
void main() {
  vec2 coord = vUv - uDt * texture(uVelocity, vUv).xy * uVelTexel;
  o = texture(uSource, coord) / (1.0 + uDissipation * uDt);
}`;

export const DIVERGENCE = /* glsl */ `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).x;
  float R = texture(uVelocity, vR).x;
  float T = texture(uVelocity, vT).y;
  float B = texture(uVelocity, vB).y;
  vec2 C = texture(uVelocity, vUv).xy;
  // Reflective walls: the light stays in the room.
  if (vL.x < 0.0) L = -C.x;
  if (vR.x > 1.0) R = -C.x;
  if (vT.y > 1.0) T = -C.y;
  if (vB.y < 0.0) B = -C.y;
  o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}`;

export const CURL = /* glsl */ `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).y;
  float R = texture(uVelocity, vR).y;
  float T = texture(uVelocity, vT).x;
  float B = texture(uVelocity, vB).x;
  o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}`;

/** Vorticity confinement (Fedkiw et al. 2001): pushes along ∇|ω| × ω. */
export const VORTICITY = /* glsl */ `${HEAD}
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform float uCurlStrength;
uniform float uDt;
void main() {
  float L = texture(uCurl, vL).x;
  float R = texture(uCurl, vR).x;
  float T = texture(uCurl, vT).x;
  float B = texture(uCurl, vB).x;
  float C = texture(uCurl, vUv).x;
  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + 0.0001;
  force *= uCurlStrength * C;
  force.y *= -1.0;
  vec2 vel = texture(uVelocity, vUv).xy + force * uDt;
  o = vec4(clamp(vel, -2000.0, 2000.0), 0.0, 1.0);
}`;

export const PRESSURE = /* glsl */ `${HEAD}
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
void main() {
  float L = texture(uPressure, vL).x;
  float R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x;
  float B = texture(uPressure, vB).x;
  float div = texture(uDivergence, vUv).x;
  o = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
}`;

export const GRADIENT_SUBTRACT = /* glsl */ `${HEAD}
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
void main() {
  float L = texture(uPressure, vL).x;
  float R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x;
  float B = texture(uPressure, vB).x;
  vec2 vel = texture(uVelocity, vUv).xy - vec2(R - L, T - B);
  o = vec4(vel, 0.0, 1.0);
}`;

/** Multiply (pressure warm start) or plain copy (value = 1, used when resizing). */
export const SCALE = /* glsl */ `${HEAD}
uniform sampler2D uSource;
uniform float uValue;
void main() {
  o = uValue * texture(uSource, vUv);
}`;

/** Bloom bright-pass with a soft knee. */
export const BLOOM_PREFILTER = /* glsl */ `${HEAD}
uniform sampler2D uSource;
uniform float uThreshold;
void main() {
  vec3 c = texture(uSource, vUv).rgb;
  float br = max(c.r, max(c.g, c.b));
  float knee = uThreshold * 0.6 + 0.0001;
  float soft = clamp(br - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee);
  float k = max(soft, br - uThreshold) / max(br, 0.0001);
  o = vec4(c * k, 1.0);
}`;

/** Separable 9-tap gaussian folded into 5 bilinear taps. */
export const BLUR = /* glsl */ `${HEAD}
uniform sampler2D uSource;
uniform vec2 uDir; // texel-sized direction
void main() {
  vec3 c = texture(uSource, vUv).rgb * 0.2270270;
  vec2 o1 = uDir * 1.3846154;
  vec2 o2 = uDir * 3.2307692;
  c += texture(uSource, vUv + o1).rgb * 0.3162162;
  c += texture(uSource, vUv - o1).rgb * 0.3162162;
  c += texture(uSource, vUv + o2).rgb * 0.0702703;
  c += texture(uSource, vUv - o2).rgb * 0.0702703;
  o = vec4(c, 1.0);
}`;

/**
 * Final image: B-spline bicubic upscale of the dye, bloom, ring/spark accents
 * (drawn analytically at full resolution, in CSS px so they stay round),
 * exposure, cinematic desaturation, filmic tone curve (ACES fit), vignette,
 * then grain + triangular dither that vanish on pure black.
 */
export const COMPOSITE = /* glsl */ `${HEAD}
uniform sampler2D uDye;
uniform sampler2D uBloom;
uniform vec2 uDyeSize;
uniform vec2 uCss;          // canvas size in CSS px
uniform float uPixelRatio;  // device px per CSS px (after quality scaling)
uniform float uExposure;
uniform float uSaturation;
uniform float uBloomIntensity;
uniform float uGrain;
uniform float uVignette;
uniform float uFade;
uniform float uRingWidth;
uniform int uFrame;
uniform int uAccCount;
uniform vec4 uAccA[${MAX_ACCENTS}]; // x, y (CSS px, GL y-up), radius px, kind (0 ring, 1 spark)
uniform vec4 uAccB[${MAX_ACCENTS}]; // linear rgb, envelope

vec4 cubicW(float v) {
  vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  float w = 6.0 - x - y - z;
  return vec4(x, y, z, w) * (1.0 / 6.0);
}

vec3 bicubic(sampler2D tex, vec2 uv, vec2 size) {
  vec2 inv = 1.0 / size;
  uv = uv * size - 0.5;
  vec2 fxy = fract(uv);
  uv -= fxy;
  vec4 xc = cubicW(fxy.x);
  vec4 yc = cubicW(fxy.y);
  vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 off = c + vec4(xc.yw, yc.yw) / s;
  off *= inv.xxyy;
  vec3 s0 = texture(tex, off.xz).rgb;
  vec3 s1 = texture(tex, off.yz).rgb;
  vec3 s2 = texture(tex, off.xw).rgb;
  vec3 s3 = texture(tex, off.yw).rgb;
  float sx = s.x / (s.x + s.y);
  float sy = s.z / (s.z + s.w);
  return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy);
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = vUv;
  vec3 c = max(bicubic(uDye, uv, uDyeSize), 0.0);
  c += texture(uBloom, uv).rgb * uBloomIntensity;

  vec2 px = gl_FragCoord.xy / uPixelRatio;
  for (int i = 0; i < ${MAX_ACCENTS}; i++) {
    if (i >= uAccCount) break;
    vec4 a = uAccA[i];
    vec4 b = uAccB[i];
    float dist = length(px - a.xy);
    if (a.w < 0.5) {
      float w = uRingWidth * (1.0 + a.z * 0.004);
      if (abs(dist - a.z) < 4.0 * w || dist < a.z * 0.6 + 6.0 * w) {
        float r1 = (dist - a.z) / w;
        float r2 = (dist - a.z * 0.58) / (w * 1.6);
        c += b.rgb * b.a * (exp(-r1 * r1) + 0.4 * exp(-r2 * r2));
      }
    } else if (dist < a.z * 4.0) {
      float q = dist / a.z;
      c += b.rgb * b.a * exp(-q * q);
    }
  }

  c *= uExposure * uFade;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, uSaturation), 0.0);
  c = aces(c);
  vec2 q = uv - 0.5;
  q.x *= uCss.x / uCss.y;
  c *= 1.0 - uVignette * smoothstep(0.35, 1.25, length(q));
  c = pow(c, vec3(1.0 / 2.2));

  float lum = max(c.r, max(c.g, c.b));
  if (lum > 0.0015) {
    vec2 seed = gl_FragCoord.xy + float(uFrame % 64) * 17.0;
    float g = hash(seed) - 0.5;
    c += g * uGrain * sqrt(lum);
    c += (hash(seed + 3.1) + hash(seed + 7.7) - 1.0) / 255.0;
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
