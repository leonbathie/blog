/**
 * Le tissu, dessiné fil par fil en WebGL2.
 *
 * Une étoffe est une grille de croisements : à chacun, soit la chaîne (verticale), soit la
 * trame (horizontale) passe dessus. Cette grille arrive dans une texture, un texel par
 * croisement, et le programme en déduit le relief, l'ombre et le brillant de chaque fil.
 *
 *   r  couleur du fil de chaîne (rang dans la palette)
 *   g  couleur du fil de trame
 *   b  bits : OVER trame dessus, RAISED fil broché en relief, LIT allumé par la recherche
 *   a  lettre portée par le croisement (rang dans la planche de lettres, 0 = rien)
 *
 * Un rang de plus, tout en bas, garde la couleur de la chaîne nue : franges et fils pas encore tissés.
 */
export const OVER = 1
export const RAISED = 2
export const LIT = 4

/** Côté d'une case de la planche de lettres (16 × 8 cases) */
export const SHEET = 96

/* Les plis varient lentement : ils se calculent aux sommets d'un maillage, pas à chaque pixel. */
const VERTEX = `#version 300 es
precision highp float;
uniform sampler2D uWaves;
uniform vec4 uBox;      // zone dessinée, en pixels
uniform vec2 uGrid;     // mailles
uniform vec2 uView;     // taille de la toile
uniform vec2 uFocus;    // point fixe de l'écran
uniform vec2 uOrigin;   // croisement qui s'y trouve
uniform vec2 uSize;     // colonnes, rangs
uniform float uThread;  // pixels par fil
uniform float uFold;    // ampleur des plis
uniform float uSway;    // balancement d'une bande suspendue, en colonnes
uniform float uTime;
out vec2 vAt;
out vec2 vSlope;
out float vFold;

/* Le tombé : de longs plis verticaux, qui se balancent */
float drape(vec2 p) {
  float t = uTime;
  float sway = sin(p.y * 0.021 + t * 0.43) * 1.1 + sin(p.y * 0.047 - t * 0.31) * 0.5;
  return sin(p.x * 0.083 + sway + t * 0.27) * 2.5
       + sin(p.x * 0.037 - p.y * 0.017 - t * 0.21 + 1.7) * 3.4
       + sin(p.x * 0.171 + p.y * 0.029 + sway * 1.6 - t * 0.36) * 0.75;
}

void main() {
  int cell = gl_VertexID / 6;
  int k = gl_VertexID % 6;
  int gx = int(uGrid.x);
  vec2 corner = vec2(k == 1 || k == 4 || k == 5, k == 2 || k == 3 || k == 5);
  vec2 px = uBox.xy + (vec2(cell % gx, cell / gx) + corner) / uGrid * uBox.zw;
  vec2 p = uOrigin + (px - uFocus) / uThread;
  // Tenue par le haut, l'étoffe ne plisse et ne bouge que plus bas
  float free = smoothstep(-6.0, 46.0, p.y);
  float h = drape(p) * uFold * free;
  vec2 slope = vec2(drape(p + vec2(1.0, 0.0)), drape(p + vec2(0.0, 1.0))) * uFold * free - h;
  slope += textureLod(uWaves, px / uView, 0.0).yz;
  float hang = clamp(p.y / uSize.y, 0.0, 1.3);
  p.x -= uSway * hang * hang;
  vAt = p + slope * vec2(4.2, 3.0) + vec2(0.0, h * 0.16);
  vSlope = slope;
  vFold = h;
  gl_Position = vec4(px / uView * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uCells;
uniform sampler2D uLetters;
uniform vec3 uPalette[16];
uniform vec2 uSize;
uniform float uThread;
uniform float uWoven;   // rangs déjà tissés
uniform float uFringe;  // longueur des franges, en rangs
uniform float uStrip;   // colonnes par bande cousue, 0 = une seule pièce
uniform float uInk;     // largeur de fil, en pixels, où les lettres se lisent ; 0 = sans lettres
uniform vec2 uCalm;     // rangs sans surjet : le nom broché s'y lit d'un trait
uniform vec4 uMelt;     // couleur de fin de plongée, et sa part
uniform vec2 uLight;
in vec2 vAt;
in vec2 vSlope;
in float vFold;
out vec4 color;

const float TURN = 6.2831853;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
int byte_(float v) { return int(v * 255.0 + 0.5); }
vec4 cell(ivec2 c) { return texelFetch(uCells, clamp(c, ivec2(0), ivec2(uSize) - 1), 0); }

/* La chaîne seule : avant que la trame n'arrive, et dans les franges */
vec4 bare(int column, float x, float s) {
  float r = abs(x) / 0.3;
  float cover = 1.0 - smoothstep(1.0 - s * 3.4, 1.0 + s * 3.4, r);
  vec3 dye = uPalette[byte_(texelFetch(uCells, ivec2(column, int(uSize.y)), 0).r)];
  return vec4(dye * (0.5 + 0.5 * sqrt(max(0.0, 1.0 - r * r * 0.9))), cover);
}

/* Un croisement, vu à la position p (en fils) ; s : fils par pixel */
vec4 weave(vec2 p, float s, vec2 slope) {
  ivec2 c = ivec2(floor(p));
  if (c.x < 0 || c.y < 0 || c.x >= int(uSize.x)) return vec4(0.0);
  vec2 f = fract(p) - 0.5;
  if (c.y >= int(uSize.y)) {
    float end = uSize.y + uFringe * (0.62 + 0.38 * hash(float(c.x) + 5.0));
    return p.y < end ? bare(c.x, f.x, s) : vec4(0.0);
  }
  float row = floor(uWoven);
  float run = (float(c.x) + 0.5) / uSize.x;
  bool woven = float(c.y) < row || (float(c.y) == row && (int(row) % 2 == 0 ? run : 1.0 - run) < uWoven - row);
  if (!woven) return bare(c.x, f.x, s);

  vec4 t = cell(c);
  int b = byte_(t.b);
  bool over = (b & 1) == 1;
  float across = over ? f.y : f.x;
  float along = over ? f.x : f.y;
  ivec2 dir = over ? ivec2(1, 0) : ivec2(0, 1);
  // Le fil reste-t-il dessus chez son voisin ? Sinon il plonge au bord.
  bool goes = ((byte_(cell(c + (along < 0.0 ? -dir : dir)).b) & 1) == 1) == over;
  float dip = goes ? 0.0 : smoothstep(0.08, 0.5, abs(along));
  float radius = mix((b & 2) == 2 ? 0.54 : 0.495, 0.43, dip);
  float n = across / radius;
  float dome = sqrt(max(0.0, 1.0 - n * n));
  float cover = 1.0 - smoothstep(radius - s * 0.7, radius + s * 0.7, abs(across));

  float id = over ? float(c.y) + 311.0 : float(c.x);
  vec3 dye = uPalette[byte_(over ? t.g : t.r)];
  vec3 base = dye * (0.93 + 0.14 * hash(id));

  // Torsion du fil, puis fibres : elles n'existent que de près
  if (s < 0.1) {
    float helix = (along + across * 0.75) * TURN;
    float twist = sin(helix * 3.0 + hash(id) * TURN);
    base *= 1.0 + twist * 0.085 * smoothstep(0.1, 0.03, s) + sin(helix * 17.0 + twist * 1.5) * 0.05 * smoothstep(0.03, 0.006, s);
  }

  // Relief : bombé en travers, courbé là où le fil plonge
  float fall = goes ? 0.0 : sign(along) * dip * 0.95;
  vec3 normal = normalize(vec3((over ? vec2(fall, n * 0.92) : vec2(n * 0.92, fall)) + slope, 0.42 + dome * 0.62));
  vec3 tangent = normalize(over ? vec3(1.0, slope.y * 0.2, -fall * 0.7 - slope.x) : vec3(slope.x * 0.2, 1.0, -fall * 0.7 - slope.y));
  vec3 light = normalize(vec3(uLight, 0.74));
  float glide = dot(tangent, normalize(light + vec3(0.0, 0.0, 1.0)));
  float diffuse = max(dot(normal, light), 0.0);
  float shade = mix(0.46, 1.0, dome) * mix(1.0, 0.62, dip);
  float sheen = pow(max(0.0, 1.0 - glide * glide), 22.0) * (0.35 + 0.65 * dome) * 0.62 * shade;
  vec3 lit = base * (0.32 + 0.98 * diffuse) * shade + (base * 0.55 + 0.05) * sheen;

  // La lettre portée par ce croisement
  int letter = byte_(t.a);
  if (letter > 0 && uInk > 0.0 && uThread > uInk) {
    vec2 uv = (vec2(letter % 16, letter / 16) + f * 0.98 + 0.5) / vec2(16.0, 8.0);
    float ink = textureLod(uLetters, uv, max(0.0, log2(${SHEET}.0 * s))).r * smoothstep(uInk, uInk * 1.6, uThread);
    vec3 pen = dot(dye, vec3(0.3, 0.55, 0.15)) > 0.2 ? base * 0.09 : mix(base * 5.0, vec3(0.92, 0.9, 0.84), 0.72);
    lit = mix(lit, pen * (0.5 + 0.6 * diffuse), ink * 0.94 * shade);
  }
  if ((b & 4) == 4) lit = mix(lit, uPalette[7] * (0.55 + 0.75 * diffuse) * shade, 0.92);

  // Sous le fil : l'autre fil, dans l'ombre
  vec3 under = uPalette[byte_(over ? t.r : t.g)] * 0.13;
  return vec4(mix(under, lit, cover), 1.0);
}

void main() {
  vec2 p = vAt;
  float s = 1.0 / uThread;
  vec4 thread = weave(p, s, vSlope * 2.6);
  vec3 lit = thread.rgb * clamp(1.0 + vFold * 0.075 - dot(vSlope, uLight) * 1.5, 0.35, 1.7);
  // Les blancs saturent en douceur : les fibres du coton restent visibles
  lit = mix(lit, 0.55 + 0.42 * (1.0 - exp(-(lit - 0.55) / 0.42)), step(0.55, lit));

  // Coutures entre les bandes : un creux, et un point de surjet tous les trois rangs
  if (uStrip > 0.0 && p.y < uWoven) {
    float edge = floor(p.x / uStrip + 0.5);
    float x = p.x - edge * uStrip;
    if (abs(x) < 1.4 && edge > 0.5 && p.x < uSize.x - uStrip * 0.5) {
      bool calm = p.y > uCalm.x && p.y < uCalm.y;
      lit *= mix(calm ? 0.78 : 0.42, 1.0, smoothstep(0.05, 0.95, abs(x)));
      vec2 q = vec2(x + 0.86, mod(p.y, 3.0) - 0.95);
      vec2 d = vec2(1.72, 1.1);
      float k = clamp(dot(q, d) / dot(d, d), 0.0, 1.0);
      float away = length(q - d * k);
      float dome = sqrt(max(0.0, 1.0 - away * away / 0.0576));
      if (!calm) lit = mix(lit, uPalette[1] * (0.45 + 0.5 * dome) * (0.92 + 0.08 * sin(k * 30.0)), 1.0 - smoothstep(0.24 - s * 0.7, 0.24 + s * 0.7, away));
    }
  }
  float alpha = mix(thread.a, 1.0, uMelt.a);
  lit = pow(clamp(mix(lit, uMelt.rgb, uMelt.a), 0.0, 1.0), vec3(1.0 / 2.2));
  color = vec4(lit * alpha, alpha);
}`

/** '#rrggbb' → [r, v, b] en lumière, de 0 à 1 */
export const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)

function link(gl) {
  const made = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(made, shader)
  }
  gl.linkProgram(made)
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    const log = gl.getAttachedShaders(made).map((s) => gl.getShaderInfoLog(s)).join('\n')
    throw new Error(`tissu : ${gl.getProgramInfoLog(made)} ${log}`)
  }
  return made
}

const OPTIONS = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }

/** Toile hors écran : elle dit ce que vaut la machine, puis sert de métier aux petits tissus (swatch.js) */
export const bench = document.createElement('canvas')
let able = null
/**
 * Vrai si WebGL2 tourne sur une carte graphique. Simulé par le processeur, il ne ferait pas
 * dix images par seconde : on tisse alors à plat, avec chart.js.
 */
export function hasGpu() {
  if (able !== null) return able
  const gl = bench.getContext('webgl2', OPTIONS)
  let name = gl?.getParameter(gl.RENDERER) ?? ''
  // Chrome et Safari cachent le vrai nom derrière une extension que Firefox déconseille
  if (/^webkit/i.test(name)) name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  return (able = !!gl && !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name))
}

/** Monte un métier sur une toile */
export function createCloth(canvas) {
  const gl = canvas.getContext('webgl2', OPTIONS)
  if (!gl) return null
  const program = link(gl)
  const at = {}
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i)
    at[name.replace('[0]', '')] = gl.getUniformLocation(program, name)
  }
  gl.useProgram(program)
  gl.bindVertexArray(gl.createVertexArray())
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)

  /** Une texture par rôle, chacune sur sa propre unité */
  function slot(unit, name, min, mag) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.uniform1i(at[name], unit)
    return () => gl.activeTexture(gl.TEXTURE0 + unit)
  }
  const cellsSlot = slot(0, 'uCells', gl.NEAREST, gl.NEAREST)
  const lettersSlot = slot(1, 'uLetters', gl.LINEAR_MIPMAP_NEAREST, gl.LINEAR)
  const wavesSlot = slot(2, 'uWaves', gl.LINEAR, gl.LINEAR)
  lettersSlot()
  gl.generateMipmap(gl.TEXTURE_2D)

  return {
    gl,
    canvas,
    /** Grille de croisements : { cols, rows, data }, avec le rang de chaîne nue en plus */
    setCells({ cols, rows, data }) {
      cellsSlot()
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows + 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
      gl.uniform2f(at.uSize, cols, rows)
    },
    setLetters(source) {
      lettersSlot()
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    /** Ondes laissées par le pointeur : grille de [hauteur, pente x, pente y, 0] */
    setWaves(cols, rows, data) {
      wavesSlot()
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, cols, rows, 0, gl.RGBA, gl.FLOAT, data)
    },
    setPalette(colors) {
      const flat = new Float32Array(48)
      colors.forEach((hex, i) => flat.set(linear(hex), i * 3))
      gl.uniform3fv(at.uPalette, flat)
    },
    clear() {
      gl.disable(gl.SCISSOR_TEST)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    /**
     * Dessine l'étoffe dans `box` (pixels) : le croisement `origin` tombe sur le point `focus`,
     * et un fil mesure `thread` pixels. Les dessins s'empilent jusqu'au prochain clear().
     */
    draw({ box = [0, 0, canvas.width, canvas.height], thread, focus, origin, mesh = 1, fold = 0, sway = 0, time = 0, woven = 1e6, fringe = 0, strip = 0, calm = [0, 0], ink = 0, melt = null, light = [-0.42, -0.5] }) {
      const [x, y, w, h] = box
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(Math.floor(x), Math.floor(canvas.height - y - h), Math.ceil(w), Math.ceil(h))
      gl.uniform4f(at.uBox, x, y, w, h)
      gl.uniform2f(at.uView, canvas.width, canvas.height)
      gl.uniform2f(at.uFocus, ...focus)
      gl.uniform2f(at.uOrigin, ...origin)
      gl.uniform1f(at.uThread, thread)
      gl.uniform1f(at.uFold, fold)
      gl.uniform1f(at.uSway, sway)
      gl.uniform1f(at.uTime, time)
      gl.uniform1f(at.uWoven, woven)
      gl.uniform1f(at.uFringe, fringe)
      gl.uniform1f(at.uStrip, strip)
      gl.uniform2f(at.uCalm, ...calm)
      gl.uniform1f(at.uInk, ink)
      gl.uniform4f(at.uMelt, ...(melt ? [...linear(melt.color), melt.part] : [0, 0, 0, 0]))
      gl.uniform2f(at.uLight, ...light)
      const grid = mesh > 1 ? [mesh, Math.max(1, Math.round((mesh * h) / w))] : [1, 1]
      gl.uniform2f(at.uGrid, ...grid)
      gl.drawArrays(gl.TRIANGLES, 0, grid[0] * grid[1] * 6)
    },
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  }
}
