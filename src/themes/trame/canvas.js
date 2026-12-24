import { useCanvas as useBase, warmUp } from '../../core/canvas.js'
import { hasGpu } from '../../core/gpu.js'
import { createChart } from './chart.js'
import { createCloth } from './cloth.js'
import { dye, threads } from './dyes.js'

export { warmUp }

const LOOM = {
  gpu: true,
  open: (el) => (hasGpu() ? createCloth(el) : createChart(el)),
  begin(cloth) {
    cloth.setPalette(threads.value)
    cloth.clear()
  },
}

/**
 * Toile de la forme (voir core/canvas.js), redessinée quand le bain change.
 * Avec `cloth`, on y tisse : `draw` reçoit un métier, cloth.js, ou chart.js sans carte graphique.
 */
export const useCanvas = (canvas, draw, { cloth = false, ...options } = {}) => useBase(canvas, draw, { ...options, ...(cloth && LOOM), repaint: [dye] })
