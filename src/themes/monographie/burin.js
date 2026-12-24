import { GL_OPTIONS, linkSoon } from '../../core/gpu.js'

/**
 * Le burin : une gravure faite de lignes parallèles, en WebGL2.
 *
 * C'est le procédé des médailles et des billets de banque du XIXe siècle. Une machine trace
 * des lignes régulières au-dessus d'un relief : là où il monte, elles s'écartent ; là où il
 * se détourne de la lumière, elles s'épaississent. L'image n'est faite de rien d'autre.
 *
 * Toutes les mesures sont en pixels CSS. La toile est transparente entre les lignes.
 */
const VERTEX = `#version 300 es
uniform vec4 uZone;
uniform vec2 uView;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 at = (uZone.xy + corner * uZone.zw) / uView;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uOld, uNew, uGrain;
uniform vec4 uOldBox, uNewBox;  // place de chaque relief : x, y, largeur, hauteur
uniform vec2 uFeather;          // part du bord où chaque relief s'enfonce dans le papier
uniform vec4 uZone;             // zone à graver
uniform vec2 uView;
uniform float uDpr;
uniform float uPitch, uAngle, uAmp, uBump;    // écart et inclinaison des lignes, hauteur du relief
uniform float uBase, uSwell, uTone, uHatch;   // épaisseur : au repos, selon l'ombre, selon la teinte ; seuil des tailles croisées
uniform vec2 uSpread;           // à cette hauteur les lignes s'espacent, à celle-là elles s'arrêtent
uniform float uFront;           // la nouvelle planche a remplacé l'ancienne jusqu'ici
uniform float uCut;             // et les lignes sont gravées jusque-là
uniform vec4 uPress, uRing;     // doigt sous le papier, onde : x, y, rayon, hauteur
uniform vec3 uLight;            // place de la lampe : x, y, hauteur
uniform float uNoise;
uniform vec3 uInk, uHot;
uniform float uFade;
out vec4 color;

vec2 one(sampler2D plate, vec4 box, float feather, vec2 q) {
  vec2 uv = (q - box.xy) / box.zw;
  vec2 edge = smoothstep(vec2(0.0), vec2(feather), uv) * smoothstep(vec2(0.0), vec2(feather), 1.0 - uv);
  return edge.x * edge.y * texture(plate, uv).rg;
}
vec2 relief(vec2 q) {
  float done = smoothstep(uFront + 70.0, uFront - 70.0, q.x);
  vec2 r = mix(one(uOld, uOldBox, uFeather.x, q), one(uNew, uNewBox, uFeather.y, q), done);
  if (uPress.w != 0.0) {
    vec2 d = (q - uPress.xy) / uPress.z;
    r.r += uPress.w * exp(-dot(d, d));
  }
  if (uRing.w != 0.0) {
    float d = (length(q - uRing.xy) - uRing.z) / 26.0;
    r.r += uRing.w * exp(-d * d);
  }
  if (uNoise != 0.0) r.r += uNoise * (texture(uGrain, q / 900.0).r + 0.6 * texture(uGrain, q / 410.0 + 0.37).r);
  return r;
}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
/* Trait d'épaisseur « width » pixels, centré sur chaque entier et demi de v */
float line(float v, float grad, float width) {
  float away = abs(fract(v) - 0.5) / max(grad, 1e-5);
  return 1.0 - smoothstep(width * 0.5 - 0.55, width * 0.5 + 0.55, away);
}

void main() {
  vec2 q = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 r = relief(q);
  float e = 1.5;
  vec2 slope = vec2(relief(q + vec2(e, 0.0)).r - relief(q - vec2(e, 0.0)).r, relief(q + vec2(0.0, e)).r - relief(q - vec2(0.0, e)).r) / (2.0 * e);
  vec3 normal = normalize(vec3(-slope * uAmp * uBump, 1.0));
  vec3 lamp = normalize(vec3(uLight.xy - q, uLight.z));
  float shade = clamp((lamp.z - dot(normal, lamp)) * 1.15, -1.0, 1.0);

  float s = dot(q, vec2(-sin(uAngle), cos(uAngle))) - uAmp * r.r;
  float v = s / uPitch;
  float thin = 1.0;
  float alpha = uFade;
  if (uSpread.y > 0.0) {
    float k = max(0.0, s - uSpread.x) / uSpread.y;
    if (k > 0.0) v = (uSpread.x + uSpread.y * (1.0 - exp(-k * 4.2)) / 4.2) / uPitch;
    thin = mix(1.0, 0.45, clamp(k * 1.6, 0.0, 1.0));
    alpha *= 1.0 - smoothstep(0.82, 1.0, k);
  }
  float grad = length(vec2(dFdx(v), dFdy(v)));
  float load = uBase + uSwell * shade + uTone * r.g;
  float width = clamp(load, 0.02, 0.94) * thin * min(1.0 / max(grad, 1e-5), uPitch * uDpr * 1.6);
  float ink = line(v, grad, width);
  if (uHatch > 0.0) {
    float more = clamp((load - uHatch) * 1.6, 0.0, 0.7);
    float across = (dot(q, vec2(cos(uAngle + 0.55), sin(uAngle + 0.55))) + uAmp * r.r) / uPitch;
    float slant = length(vec2(dFdx(across), dFdy(across)));
    if (more > 0.02) ink = max(ink, line(across, slant, more / max(slant, 1e-5)));
  }

  /* Pendant que l'on grave, la pointe chauffe */
  float tip = uCut - hash(floor(v)) * 260.0;
  ink *= smoothstep(tip + 1.0, tip - 1.0, q.x);
  float hot = max(smoothstep(tip - 90.0, tip, q.x) * step(uCut, 1e5), exp(-pow((q.x - uFront) / 46.0, 2.0)));
  alpha *= ink;
  color = vec4(mix(uInk, uHot, hot) * alpha, alpha);
}`

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const FAR = 1e6
const NOTHING = { w: 1, h: 1, data: new Float32Array(2) }
const KEPT = 24 // reliefs gardés par la carte graphique

/** Réglages d'une planche, si `draw` n'en dit pas plus */
const DEFAULTS = {
  dpr: 1,
  pitch: 7,
  angle: 0,
  amp: 17,
  bump: 2.2,
  base: 0.17,
  swell: 0.62,
  tone: 0.24,
  hatch: 0,
  spread: [0, 0],
  front: FAR,
  cut: FAR,
  press: [0, 0, 1, 0],
  ring: [0, 0, 1, 0],
  light: [-3000, -4200, 4800],
  noise: 0,
  fade: 1,
}

/** Monte un burin sur une toile */
export function createBurin(canvas) {
  const gl = canvas.getContext('webgl2', GL_OPTIONS)
  if (!gl) return null
  let program = null
  let at = {}
  const ready = linkSoon(gl, VERTEX, FRAGMENT, 'burin').then((linked) => {
    ;({ program, at } = linked)
    gl.useProgram(program)
    gl.bindVertexArray(gl.createVertexArray())
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniform1i(at.uOld, 0)
    gl.uniform1i(at.uNew, 1)
    gl.uniform1i(at.uGrain, 2)
    pen.ready = null
  })

  const textures = new Map()
  /** Met un relief sur une unité ; la carte graphique garde les derniers servis */
  function load(unit, relief) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    const known = textures.get(relief)
    textures.delete(relief)
    if (known) {
      textures.set(relief, known)
      return gl.bindTexture(gl.TEXTURE_2D, known)
    }
    for (const [old, texture] of textures) {
      if (textures.size < KEPT) break
      gl.deleteTexture(texture)
      textures.delete(old)
    }
    const texture = gl.createTexture()
    textures.set(relief, texture)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    const wrap = relief.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, relief.w, relief.h, 0, gl.RG, gl.FLOAT, relief.data)
  }

  const pen = {
    gl,
    canvas,
    /** Le programme se compile encore ; null dès que l'on peut graver */
    ready,
    clear() {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    /**
     * Grave `relief` dans `box`. Pendant un changement de planche, `old` (et `oldBox`) reste
     * visible à droite de `front`. `zone` est la partie de la toile à couvrir.
     */
    draw({ relief, box, feather = 0, old = NOTHING, oldBox = box, oldFeather = feather, zone, grain = NOTHING, ink, hot = ink, ...rest }) {
      const o = { ...DEFAULTS }
      for (const key in rest) if (rest[key] !== undefined) o[key] = rest[key]
      const [w, h] = [canvas.width / o.dpr, canvas.height / o.dpr]
      load(0, old)
      load(1, relief ?? NOTHING)
      load(2, grain)
      gl.uniform2f(at.uView, w, h)
      gl.uniform4fv(at.uZone, zone ?? [0, 0, w, h])
      gl.uniform4fv(at.uOldBox, oldBox)
      gl.uniform4fv(at.uNewBox, box)
      gl.uniform2f(at.uFeather, oldFeather || 1e-4, feather || 1e-4)
      gl.uniform2fv(at.uSpread, o.spread)
      gl.uniform4fv(at.uPress, o.press)
      gl.uniform4fv(at.uRing, o.ring)
      gl.uniform3fv(at.uLight, o.light)
      gl.uniform3fv(at.uInk, rgb(ink))
      gl.uniform3fv(at.uHot, rgb(hot))
      for (const key of ['dpr', 'pitch', 'angle', 'amp', 'bump', 'base', 'swell', 'tone', 'hatch', 'front', 'cut', 'noise', 'fade']) {
        gl.uniform1f(at[`u${key[0].toUpperCase()}${key.slice(1)}`], o[key])
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    dispose() {
      for (const texture of textures.values()) gl.deleteTexture(texture)
      textures.clear()
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
  return pen
}
