/**
 * Ce que la machine sait dessiner. WebGL2 simulé par le processeur ne ferait pas dix images
 * par seconde : chaque forme a donc un dessin plus simple pour les machines sans carte graphique.
 */
export const GL_OPTIONS = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }

let able = null
let spare = null

/** Vrai si WebGL2 tourne sur une carte graphique */
export function hasGpu() {
  if (able !== null) return able
  spare = document.createElement('canvas')
  const gl = spare.getContext('webgl2', GL_OPTIONS)
  let name = gl?.getParameter(gl.RENDERER) ?? ''
  // Chrome et Safari cachent le vrai nom derrière une extension que Firefox déconseille
  if (/^webkit/i.test(name)) name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  return (able = !!gl && !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(name))
}

/** Une toile hors écran. La première est celle qui a servi au test : son contexte est déjà ouvert. */
export function takeBench() {
  const canvas = spare ?? document.createElement('canvas')
  spare = null
  return canvas
}

function compile(gl, vertex, fragment) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  return program
}
function finish(gl, program, name) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const log = gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join('\n')
    throw new Error(`${name} : ${gl.getProgramInfoLog(program)} ${log}`)
  }
  const at = {}
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < count; i++) {
    const { name: key } = gl.getActiveUniform(program, i)
    at[key.replace('[0]', '')] = gl.getUniformLocation(program, key)
  }
  return { program, at }
}

/** Compile un programme : { program, at }, où `at` donne l'emplacement de chaque variable */
export const link = (gl, vertex, fragment, name) => finish(gl, compile(gl, vertex, fragment), name)

/**
 * La même chose sans figer la page : la carte graphique compile pendant que le visiteur lit déjà.
 * Une toile de core/canvas.js patiente toute seule tant que la promesse est dans `pen.ready`.
 */
export async function linkSoon(gl, vertex, fragment, name) {
  const program = compile(gl, vertex, fragment)
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise(requestAnimationFrame)
  return finish(gl, program, name)
}
