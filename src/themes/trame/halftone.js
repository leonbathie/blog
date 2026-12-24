import { onBeforeUnmount, onMounted, watch } from 'vue'
import { NIGHT, PAPER, ink, rgb01 } from './inks.js'
import { still } from './motion.js'

/**
 * Demi-teinte : une image en niveaux de gris recalculée en pastilles.
 * La trame part de grandes cellules et les divise en quatre à mesure que la
 * netteté monte ; sous le pointeur, elle se divise encore (loupe). La même toile
 * sait aussi faire de la neige, pour l'écran de télévision.
 *
 * WebGL 2 si possible ; sinon une image fixe est dessinée sur un canevas 2D.
 */
const VERTEX = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0., 1.); }`

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_img;
uniform vec2 u_res;
uniform vec4 u_crop;
uniform float u_cell, u_focus, u_time, u_snow, u_gain, u_pulse, u_lensR;
uniform vec3 u_lens, u_mark, u_bg, u_dot, u_accent;
out vec4 color;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  float size = u_cell;
  for (int i = 0; i < 5; i++) {
    vec2 b = floor(p / size);
    vec2 d = (b + .5) * size - u_lens.xy;
    float depth = u_focus * 3. + u_lens.z * exp(-dot(d, d) / (u_lensR * u_lensR)) * 1.4;
    if (float(i) + hash(b + float(i) * 7.1) * .95 >= depth) break;
    size *= .5;
  }
  vec2 b = floor(p / size);
  vec2 c = (b + .5) * size;
  vec2 uv = u_crop.xy + c / u_res * u_crop.zw;
  float tick = floor(u_time * 14.);
  uv.x += (hash(vec2(b.y, tick)) - .5) * .22 * u_snow * step(.35, u_snow);
  vec2 inside = step(vec2(0.), uv) * step(uv, vec2(1.));
  float lod = log2(max(1., size * u_crop.z / u_res.x * float(textureSize(u_img, 0).x)));
  float l = textureLod(u_img, uv, lod).r * inside.x * inside.y * u_gain;
  float roll = smoothstep(.0, .5, fract(c.y / u_res.y * 1.3 - u_time * .16));
  float snow = pow(hash(b + tick * 13.7), 2.2) * (.35 + .4 * roll);
  l = clamp(mix(l, snow, u_snow), 0., 1.);
  vec3 tone = u_dot;
  float m = distance(c, u_mark.xy);
  if (u_mark.z > 0.) {
    if (m < u_mark.z) { l = max(l, .92); tone = u_accent; }
    float ring = u_mark.z + u_pulse * u_mark.z * 9.;
    if (u_pulse > 0. && abs(m - ring) < size * .75) { l = max(l, .8 * (1. - u_pulse)); tone = u_accent; }
  }
  if (u_snow > .5 && hash(b * 1.7 + tick) > .9985) { l = .9; tone = u_accent; }
  float r = size * .56 * sqrt(l);
  float edge = 1. - smoothstep(r - .7, r + .7, distance(p, c));
  color = vec4(mix(u_bg, tone, edge * step(.35, r)), 1.);
}`

const NAMES = ['img', 'res', 'crop', 'cell', 'focus', 'time', 'snow', 'gain', 'pulse', 'lensR', 'lens', 'mark', 'bg', 'dot', 'accent']

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
  return shader
}

/** Cadrage « cover » : [décalage x, décalage y, largeur, hauteur] en fraction de l'image */
export function cover(image, w, h, fx = 0.5, fy = 0.5) {
  const scale = Math.max(w / image.width, h / image.height)
  const [cw, ch] = [w / scale / image.width, h / scale / image.height]
  return [(1 - cw) * fx, (1 - ch) * fy, cw, ch]
}

export function createHalftone(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  let program
  try {
    program = gl.createProgram()
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX))
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
  } catch (error) {
    console.warn('[trame] demi-teinte WebGL indisponible :', error.message)
    return null
  }
  gl.useProgram(program)
  const at = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(program, `u_${n}`)]))
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const a = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(a)
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  for (const [k, v] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.generateMipmap(gl.TEXTURE_2D)

  return {
    setImage(image) {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    /** Longueurs en pixels CSS ; `lens` et `mark` : [x, y, force ou rayon] */
    draw({ dpr, cell = 64, crop = [0, 0, 1, 1], focus = 1, time = 0, snow = 0, gain = 1, pulse = 0, lens = [0, 0, 0], lensR = 150, mark = [0, 0, 0], accent }) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform1i(at.img, 0)
      gl.uniform2f(at.res, canvas.width, canvas.height)
      gl.uniform4f(at.crop, ...crop)
      gl.uniform1f(at.cell, cell * dpr)
      gl.uniform1f(at.focus, focus)
      gl.uniform1f(at.time, time % 1000)
      gl.uniform1f(at.snow, snow)
      gl.uniform1f(at.gain, gain)
      gl.uniform1f(at.pulse, pulse)
      gl.uniform1f(at.lensR, lensR * dpr)
      gl.uniform3f(at.lens, lens[0] * dpr, lens[1] * dpr, lens[2])
      gl.uniform3f(at.mark, mark[0] * dpr, mark[1] * dpr, mark[2] * dpr)
      gl.uniform3f(at.bg, ...rgb01(NIGHT))
      gl.uniform3f(at.dot, ...rgb01(PAPER))
      gl.uniform3f(at.accent, ...rgb01(accent))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

/** L'image cadrée et réduite à `cols` × `rows` cellules : [{ light, cool }], luminance et ton froid ou non */
export function sample(image, cols, rows, crop) {
  const buffer = document.createElement('canvas')
  buffer.width = cols
  buffer.height = rows
  const ctx = buffer.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, crop[0] * image.width, crop[1] * image.height, crop[2] * image.width, crop[3] * image.height, 0, 0, cols, rows)
  const { data } = ctx.getImageData(0, 0, cols, rows)
  return Array.from({ length: cols * rows }, (_, i) => {
    const [r, g, b] = data.subarray(i * 4, i * 4 + 3)
    return { light: (0.3 * r + 0.59 * g + 0.11 * b) / 255, cool: Math.max(g, b) > r }
  })
}

/** Repli sans WebGL : la même trame, dessinée une fois */
export function drawFlat(canvas, image, { crop, dpr, cell = 8, gain = 1 }) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = cell * dpr
  const cols = Math.ceil(canvas.width / size)
  const rows = Math.ceil(canvas.height / size)
  ctx.fillStyle = NIGHT
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = PAPER
  ctx.beginPath()
  sample(image, cols, rows, crop).forEach(({ light }, i) => {
    const r = size * 0.56 * Math.sqrt(Math.min(1, light * gain))
    const [x, y] = [((i % cols) + 0.5) * size, (Math.floor(i / cols) + 0.5) * size]
    if (r < 0.35) return
    ctx.moveTo(x + r, y)
    ctx.arc(x, y, r, 0, Math.PI * 2)
  })
  ctx.fill()
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`image introuvable : ${src}`))
    image.src = src
  })
}

/**
 * Branche une demi-teinte sur un canevas : taille, netteté, visibilité et boucle de dessin.
 * `frame(view)` renvoie les réglages de draw(), avec `again` pour demander l'image suivante
 * et `skip` quand rien n'a changé depuis la dernière.
 */
export function useHalftone(canvas, frame, { maxDpr = 1.5, cell = 8 } = {}) {
  const view = { w: 0, h: 0, dpr: 1, now: 0, dt: 0, still: false, image: null }
  let press = null
  let flat = false
  let raf = 0
  let last = 0
  let visible = false
  let intersection = null
  let size = null

  function render(now) {
    raf = 0
    if (!press || !view.w) return
    view.dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    view.now = now
    view.still = still.value
    last = now
    const { again, skip, ...settings } = frame(view)
    if (!skip) press.draw({ dpr: view.dpr, accent: ink.value.signal, ...settings })
    if (again && visible && !view.still) raf = requestAnimationFrame(render)
    else last = 0
  }
  function wake() {
    if (!raf && visible && press) raf = requestAnimationFrame(render)
  }
  function plain() {
    if (flat && view.image && view.w) drawFlat(canvas.value, view.image, { dpr: view.dpr, cell, gain: 1.5, crop: cover(view.image, view.w, view.h) })
  }
  function start() {
    press = createHalftone(canvas.value)
    flat = !press
    if (press && view.image) press.setImage(view.image)
    plain()
    wake()
  }
  function fit() {
    const el = canvas.value
    if (!el) return
    const [w, h] = [el.clientWidth, el.clientHeight]
    const dpr = Math.min(maxDpr, window.devicePixelRatio || 1)
    if (w === view.w && h === view.h && dpr === view.dpr) return
    Object.assign(view, { w, h, dpr })
    el.width = Math.round(w * dpr)
    el.height = Math.round(h * dpr)
    plain()
    cancelAnimationFrame(raf)
    raf = 0
    if (visible) render(performance.now())
  }
  const lost = (event) => {
    event.preventDefault()
    press = null
  }
  onMounted(() => {
    fit()
    size = new ResizeObserver(fit)
    size.observe(canvas.value)
    canvas.value.addEventListener('webglcontextlost', lost)
    canvas.value.addEventListener('webglcontextrestored', start)
    // Le contexte WebGL n'est créé qu'à l'approche de l'image.
    intersection = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (!visible) return
        if (!press && !flat) start()
        wake()
      },
      { rootMargin: '200px 0px' },
    )
    intersection.observe(canvas.value)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    size?.disconnect()
    intersection?.disconnect()
    canvas.value?.removeEventListener('webglcontextlost', lost)
    canvas.value?.removeEventListener('webglcontextrestored', start)
    press?.dispose()
    press = null
  })
  watch([ink, still], wake)

  return {
    view,
    wake,
    setImage(image) {
      view.image = image
      press?.setImage(image)
      plain()
      wake()
    },
  }
}
