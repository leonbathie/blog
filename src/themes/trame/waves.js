/**
 * Ondes à la surface d'une étoffe : une grille de ressorts que le pointeur pousse.
 * `data` part telle quelle dans cloth.setWaves() : [hauteur, pente x, pente y, 0] par nœud.
 */
export function createWaves(cols = 56, rows = 36) {
  const height = new Float32Array(cols * rows)
  const speed = new Float32Array(cols * rows)
  const data = new Float32Array(cols * rows * 4)
  let alive = false

  function push(x, y, force, radius = 2.6) {
    const [cx, cy] = [x * (cols - 1), y * (rows - 1)]
    const reach = Math.ceil(radius * 2.5)
    for (let j = Math.max(1, Math.floor(cy) - reach); j < Math.min(rows - 1, cy + reach); j++) {
      for (let i = Math.max(1, Math.floor(cx) - reach); i < Math.min(cols - 1, cx + reach); i++) {
        height[j * cols + i] += force * Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / radius ** 2)
      }
    }
    alive = true
  }

  /** Avance de dt secondes ; false quand la surface est redevenue plate */
  function step(dt) {
    if (!alive) return false
    const d = Math.min(dt, 0.034) / 3
    for (let turn = 0; turn < 3; turn++) {
      for (let j = 1; j < rows - 1; j++) {
        for (let i = 1; i < cols - 1; i++) {
          const k = j * cols + i
          const pull = height[k - 1] + height[k + 1] + height[k - cols] + height[k + cols] - 4 * height[k]
          speed[k] = (speed[k] + (pull * 620 - height[k] * 9) * d) * (1 - 2.6 * d)
        }
      }
      for (let k = 0; k < height.length; k++) height[k] += speed[k] * d
    }
    let top = 0
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < cols - 1; i++) {
        const k = j * cols + i
        data[k * 4] = height[k]
        data[k * 4 + 1] = (height[k + 1] - height[k - 1]) / 2
        data[k * 4 + 2] = (height[k + cols] - height[k - cols]) / 2
        top = Math.max(top, Math.abs(height[k]))
      }
    }
    if (top < 0.004) {
      for (const list of [height, speed, data]) list.fill(0)
      alive = false
    }
    return true
  }

  return { cols, rows, data, push, step, isAlive: () => alive }
}
