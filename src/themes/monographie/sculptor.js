import { object } from './objects.js'
import { emboss, picture } from './relief.js'

/** Le fil séparé où les reliefs sont calculés : la page, elle, continue de défiler (workshop.js) */
export const JOBS = { object, emboss, picture }

if (typeof document === 'undefined') {
  self.onmessage = async ({ data: { id, job, order } }) => {
    try {
      const relief = await JOBS[job](order)
      self.postMessage({ id, relief }, [relief.data.buffer])
    } catch (error) {
      self.postMessage({ id, error: String(error) })
    }
  }
}
