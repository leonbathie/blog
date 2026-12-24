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

/** Compile un programme : { program, at }, où `at` donne l'emplacement de chaque variable */
export function link(gl, vertex, fragment, name) {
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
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
