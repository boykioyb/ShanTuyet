const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

// world-anchored value noise from a small repeating texture
const NOISE = `
uniform sampler2D uNoise;
float noise(vec2 p) { return textureLod(uNoise, p / 256.0, 0.0).r; }
float fbm(vec2 p) { return noise(p) * 0.57 + noise(p * 2.13 + 17.0) * 0.29 + noise(p * 4.37 + 41.0) * 0.14; }
`;

export const SPRITE_VS = HEAD + `
layout(location = 0) in vec2 aPos;
uniform vec4 uRect;    // world x, y, w, h
uniform vec2 uCam;
uniform float uK;      // canvas px per world unit
uniform vec2 uRes;
uniform vec3 uSway;    // pivot.xy, angle (rad)
uniform vec2 uOffset;  // drift over the paper; the brush order stays where it was painted
out vec2 vUv;
out vec2 vWorld;
void main() {
  vec2 world = uRect.xy + aPos * uRect.zw;
  vUv = aPos;
  vWorld = world;
  if (uSway.z != 0.0) {
    float c = cos(uSway.z), s = sin(uSway.z);
    vec2 q = world - uSway.xy;
    world = uSway.xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  }
  vec2 screen = (world + uOffset - uCam) * uK + uRes * 0.5;
  gl_Position = vec4(screen.x / uRes.x * 2.0 - 1.0, 1.0 - screen.y / uRes.y * 2.0, 0.0, 1.0);
}`;

export const SPRITE_FS = HEAD + NOISE + `
in vec2 vUv;
in vec2 vWorld;
uniform sampler2D uD;
uniform sampler2D uT;
uniform float uReveal;
uniform float uSoft;
uniform vec3 uTint;
uniform float uWorldW;
uniform bool uKnock;
uniform vec3 uPaperColor;
out vec4 frag;
void main() {
  float D = texture(uD, vUv).r;
  if (D < 0.004) discard;
  // bilinear time over inked texels only, so "no ink" (1.0) never bleeds into a stroke edge
  ivec2 size = textureSize(uT, 0);
  vec2 p = vUv * vec2(size) - 0.5;
  ivec2 i = ivec2(floor(p));
  vec2 f = p - floor(p);
  ivec2 hi = size - 1;
  vec4 t = vec4(
    texelFetch(uT, clamp(i, ivec2(0), hi), 0).r,
    texelFetch(uT, clamp(i + ivec2(1, 0), ivec2(0), hi), 0).r,
    texelFetch(uT, clamp(i + ivec2(0, 1), ivec2(0), hi), 0).r,
    texelFetch(uT, clamp(i + ivec2(1, 1), ivec2(0), hi), 0).r);
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y)
    * (1.0 - step(0.999, t));
  float ws = dot(w, vec4(1.0));
  if (ws < 1e-4) discard;
  float T = dot(t, w) / ws;

  float a = D;
  if (uReveal < 1.0) {
    float live = clamp(min(uReveal, 1.0 - uReveal) * 8.0, 0.0, 1.0);
    float jitter = ((noise(vWorld / 19.0) - 0.5) * 0.11 + (noise(vWorld / 4.0 + 90.0) - 0.5) * 0.04) * live;
    float soft = max(uSoft, 0.01);
    float r = uReveal * (1.0 + soft);
    float x = T + jitter;
    a *= 1.0 - smoothstep(r - soft, r, x);
    // fresh wet ink just behind the front, settling as it passes
    float front = smoothstep(r - soft - 0.09, r - soft * 0.6, x) * (1.0 - smoothstep(0.86, 1.0, uReveal));
    if (!uKnock) a = min(a * (1.0 + 0.3 * front), 1.0);
  }
  // wide screens can see past the world: ink thins into bare paper, never a hard cut
  float ex = vWorld.x + (noise(vWorld / 46.0 + 7.0) - 0.5) * 220.0;
  a *= smoothstep(0.0, 180.0, ex) * (1.0 - smoothstep(uWorldW - 340.0, uWorldW - 20.0, ex));
  if (a < 0.002) discard;
  // knock: normal alpha blending of paper. ink: multiply.
  frag = uKnock ? vec4(uPaperColor, a) : vec4(mix(vec3(1.0), uTint, a), 1.0);
}`;

export const QUAD_VS = HEAD + `
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0); }`;

// shared by the full-screen passes: world position under a given layer
const WORLD = `
uniform vec2 uCam;
uniform float uK;
uniform vec2 uRes;
vec2 worldAt() { return (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uRes * 0.5) / uK + uCam; }
`;

export const MIST_FS = HEAD + NOISE + WORLD + `
uniform float uDensity;
uniform float uTime;
uniform vec3 uBand;   // centre y, half thickness, drift speed (world units / s)
uniform float uSeed;
uniform vec3 uColor;
out vec4 frag;
void main() {
  vec2 w = worldAt();
  vec2 q = vec2((w.x + uTime * uBand.z) / 90.0, w.y / 26.0) + uSeed;
  float cloud = fbm(q * 0.55);
  float y = (w.y - uBand.x - (noise(vec2(q.x * 0.35, uSeed)) - 0.5) * uBand.y * 1.2) / uBand.y;
  float a = uDensity * exp(-y * y) * smoothstep(0.22, 0.68, cloud);
  if (a < 0.003) discard;
  frag = vec4(uColor, a);
}`;

// Ink rain: short dry flicks, tapered towards the tail, in loose drifting sheets.
// Measured in screen heights, so a flick stays a flick at any zoom. A function of (p, t) only.
export const RAIN_FS = HEAD + NOISE + `
uniform vec2 uRes;
uniform float uStrength;
uniform float uTime;
uniform vec3 uColor;
out vec4 frag;
float h(vec2 p, float salt) {
  vec3 q = fract(vec3(p.xyx) * 0.1031 + salt * 0.137);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 s = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes.y;
  float fade = 1.0 - smoothstep(0.56, 0.93, s.y);
  if (fade <= 0.0) discard;
  float px = 1.0 / uRes.y;
  float a = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 cell = vec2(0.050 + 0.026 * fk, 0.130 + 0.050 * fk);
    float u = s.x + s.y * 0.20 + fk * 3.71;
    float col = floor(u / cell.x);
    float v = s.y - uTime * (0.55 + 0.25 * h(vec2(col, fk), 1.0)) + h(vec2(col, fk), 2.0) * 9.0;
    vec2 id = vec2(col, floor(v / cell.y));
    // sheets: whole patches of the sky stay dry, and the patches wander
    float sheet = smoothstep(0.40, 0.66, fbm(vec2(s.x * 3.2 + s.y * 0.9 - uTime * 0.22, s.y * 1.6 - uTime * 0.30) + fk * 19.0));
    if (h(id, 3.0 + fk) > 0.62 * sheet) continue;
    float len = 0.020 + 0.040 * h(id, 5.0);
    float slant = (h(id, 7.0) - 0.5) * 0.16; // jitter around the common angle
    float half_w = 0.0006 + 0.0012 * h(id, 11.0);
    float reach = abs(slant) * len * 0.5 + half_w * 2.0;
    vec2 c = vec2(
      mix(reach, cell.x - reach, h(id, 13.0)),
      mix(len * 0.55, cell.y - len * 0.55, h(id, 17.0)));
    vec2 d = vec2(u - col * cell.x, v - id.y * cell.y) - c;
    float q = d.y / len + 0.5; // 0 tail, 1 head
    if (q <= 0.0 || q >= 1.0) continue;
    float w = half_w * (0.2 + 0.8 * q);
    float across = 1.0 - smoothstep(max(w - px, 0.0), w + px, abs(d.x + slant * d.y));
    float taper = smoothstep(0.0, 0.55, q) * (1.0 - smoothstep(0.82, 1.0, q));
    float dry = 0.55 + 0.45 * smoothstep(0.25, 0.75, noise(s * 230.0 + fk * 31.0));
    a += across * taper * dry * (0.55 + 0.45 * h(id, 19.0));
  }
  a = min(a, 1.0) * uStrength * fade * 0.42;
  if (a < 0.003) discard;
  frag = vec4(uColor, a);
}`;

export const STEAM_FS = HEAD + NOISE + WORLD + `
uniform float uStrength;
uniform float uTime;
uniform vec2 uAnchor;
uniform float uHeight;
uniform vec3 uColor;
out vec4 frag;
void main() {
  vec2 w = worldAt();
  float h = (uAnchor.y - w.y) / uHeight;
  if (h <= 0.0 || h >= 1.0) discard;
  float wob = sin(h * 7.0 - uTime * 0.55) * 16.0 * h + (noise(vec2(h * 5.0 - uTime * 0.12, 3.0)) - 0.5) * 70.0 * h;
  float x = (w.x - uAnchor.x - wob) / (20.0 + 120.0 * h);
  // widen around the anchor: scaling absolute x would shear the noise into stripes
  vec2 q = vec2((w.x - uAnchor.x - wob) / (13.0 + 26.0 * h) + uAnchor.x / 97.0, (w.y + uTime * 26.0) / 38.0);
  float wisp = smoothstep(0.42, 0.78, fbm(q * 0.7));
  float a = uStrength * 0.62 * exp(-x * x * 1.6) * smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.45, 1.0, h)) * wisp;
  if (a < 0.003) discard;
  frag = vec4(mix(vec3(1.0), uColor, a), 1.0);
}`;

// Paper grain, vignette and light, composited as the art pipeline does (art/preview.mjs).
// Blended as 2 * src * dst so values may exceed 1.
export const PAPER_FS = HEAD + WORLD + `
uniform sampler2D uPaper;
uniform float uTexels;   // tile repeats per world unit
uniform float uGrain;
uniform float uVignette;
uniform vec3 uLight;
out vec4 frag;
void main() {
  // a slight negative bias keeps the tooth the pipeline preview has when the tile is minified
  float tile = texture(uPaper, worldAt() * uTexels, -1.0).r;
  float r = length((gl_FragCoord.xy / uRes - 0.5) * 2.0);
  vec3 col = (1.0 + (tile - 0.5) * uGrain) * (1.0 - uVignette * smoothstep(0.55, 1.35, r)) * uLight;
  frag = vec4(col * 0.5, 1.0);
}`;
