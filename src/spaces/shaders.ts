/**
 * GLSL for Synesthetic Spaces (three.js ShaderMaterial). Colors are handled in
 * display space: textures are sampled as-is and the light layer converts its
 * linear light to sRGB itself — no implicit color management surprises.
 */

/** Video sphere: dims / desaturates the footage as synesthesia takes over. */
export const SPHERE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SPHERE_FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uDim;        // 1 = untouched, ~0 = black
uniform float uDesat;      // 0 = full color, 1 = grey
varying vec2 vUv;
void main() {
  vec3 c = texture2D(map, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, vec3(l), uDesat) * uDim;
  gl_FragColor = vec4(c, 1.0);
}
`;

/**
 * One pulse (a quad floating at the sound's direction, facing the viewer).
 * Shapes mirror ChromaEngine's family: rings (ripples with chromatic
 * dispersion), glow (breathing orb), sparkle (small fast twinkles), burst (rays).
 */
export const PULSE_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const PULSE_FRAG = /* glsl */ `
uniform vec3 uColor;     // linear rgb
uniform float uAge;      // seconds since birth
uniform float uLife;     // seconds
uniform float uAmp;      // 0..1
uniform float uMix;      // synesthesia amount 0..1
uniform float uSeed;
uniform int uShape;      // 0 rings, 1 glow, 2 sparkle, 3 burst
uniform float uExposure;
varying vec2 vP;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.0) * 43758.5453); }

void main() {
  float a = clamp(uAge / uLife, 0.0, 1.0);
  float env = uAmp * smoothstep(0.0, 0.06, uAge) * exp(-2.6 * a) * (1.0 - smoothstep(0.75, 1.0, a));
  float r = length(vP);
  vec3 tint = mix(uColor, vec3(max(uColor.r, max(uColor.g, uColor.b))), 0.12);
  vec3 light = vec3(0.0);

  if (uShape == 0) {
    // Rings: three concentric gaussian ripples, R/B radii offset (dispersion).
    float radius = 0.92 * a * (1.0 - 0.2 * a);
    float w = 0.022 * (0.5 + 0.5 * exp(-1.5 * a));
    float disp = 0.008 + 0.02 * a;
    float k = 1.0;
    for (int i = 0; i < 3; i++) {
      float rk = radius - float(i) * 0.085;
      if (rk > 0.0) {
        vec3 x = (vec3(r) - vec3(rk + disp, rk, rk - disp)) / w;
        light += tint * exp(-x * x) * k * smoothstep(0.0, 0.05, rk);
      }
      k *= 0.55;
    }
    light += uColor * 0.5 * exp(-r * r / (0.01 + 0.04 * a)) * exp(-5.0 * a);
  } else if (uShape == 1) {
    // Glow: a soft orb that breathes with the sound.
    float s = 0.18 + 0.22 * a;
    light = uColor * exp(-r * r / (s * s)) * 1.2;
    env = uAmp * smoothstep(0.0, 0.25, uAge) * (1.0 - smoothstep(0.55, 1.0, a));
  } else if (uShape == 2) {
    // Sparkle: small, quick twinkles scattered around the source.
    vec2 g = vP * 7.0;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash(cell);
    vec2 o = vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5;
    float d = length(f - o * 0.6);
    float tw = smoothstep(0.0, 0.15, fract(h * 9.0 + uAge * (2.0 + 3.0 * h))) * step(0.55, h);
    light = tint * exp(-d * d * 260.0) * tw * 1.6 * smoothstep(1.0, 0.3, r);
  } else {
    // Burst: thin rays from the source, expanding and fading.
    float ang = atan(vP.y, vP.x);
    float rays = pow(abs(cos(ang * 6.0 + uSeed * 6.283)), 30.0);
    float front = exp(-pow((r - 0.75 * a) / 0.18, 2.0));
    light = tint * (rays * front * 1.4 + exp(-r * r / 0.02) * 0.6 * (1.0 - a));
  }

  vec3 mapped = 1.0 - exp(-light * env * uMix * uExposure);   // soft tone map
  gl_FragColor = vec4(pow(mapped, vec3(1.0 / 2.2)), 1.0);       // additive blending
}
`;

/** Background particles: one per point; band 0 = low (big, slow, deep), 2 = high (tiny, fast). */
export const PARTICLE_VERT = /* glsl */ `
attribute float aBand;
attribute float aSeed;
uniform float uTime;
uniform vec3 uEnergy;      // low, mid, high (0..1)
uniform float uPixelRatio;
uniform float uMotion;     // 1 normal, ~0.3 reduced motion
varying float vBand;
varying float vLevel;
void main() {
  vBand = aBand;
  float e = aBand < 0.5 ? uEnergy.x : (aBand < 1.5 ? uEnergy.y : uEnergy.z);
  float speed = (aBand < 0.5 ? 0.02 : (aBand < 1.5 ? 0.05 : 0.12)) * uMotion;
  // Slow orbit around the vertical axis, per-band speed.
  float ang = uTime * speed + aSeed * 6.283;
  float c = cos(ang * 0.15), s = sin(ang * 0.15);
  vec3 p = vec3(position.x * c - position.z * s, position.y + sin(uTime * speed * 4.0 + aSeed * 40.0) * 0.6, position.x * s + position.z * c);
  float tw = aBand > 1.5 ? (0.4 + 0.6 * abs(sin(uTime * (3.0 + 4.0 * aSeed) * uMotion + aSeed * 60.0))) : 1.0;
  vLevel = e * tw;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float base = aBand < 0.5 ? 22.0 : (aBand < 1.5 ? 9.0 : 4.0);
  gl_PointSize = base * (0.35 + e) * uPixelRatio * (30.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;

export const PARTICLE_FRAG = /* glsl */ `
uniform vec3 uColors[3];   // linear rgb per band
uniform float uMix;
varying float vBand;
varying float vLevel;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0) discard;
  int b = int(vBand + 0.5);
  vec3 col = b == 0 ? uColors[0] : (b == 1 ? uColors[1] : uColors[2]);
  float soft = b == 2 ? exp(-d * 6.0) : (b == 0 ? exp(-d * 4.0) : exp(-d * 3.0));
  vec3 light = col * soft * vLevel * uMix * (b == 0 ? 0.18 : 0.45);
  vec3 mapped = 1.0 - exp(-light * 1.4);
  gl_FragColor = vec4(pow(mapped, vec3(1.0 / 2.2)), 1.0);
}
`;
