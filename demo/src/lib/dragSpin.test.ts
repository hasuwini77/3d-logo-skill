import { describe, expect, it } from 'vitest'
import { HOVER_TILT, HOVER_YAW, MAX_FLING, MAX_TILT, RAD_PER_PX, stepSpin, type SpinState } from './dragSpin'

const rest: SpinState = { angle: 0, velocity: 0, tilt: 0 }
const idle = { dragging: false, dx: 0, dyTotal: 0, baseSpeed: 0.35 }

describe('stepSpin', () => {
  it('auto-spins at the base speed when untouched', () => {
    expect(stepSpin(rest, idle, 0.05).angle).toBeCloseTo(0.35 * 0.05)
  })

  it('follows the pointer 1:1 while held, with auto-spin suspended', () => {
    const s = stepSpin(rest, { ...idle, dragging: true, dx: 50 }, 0.016)
    expect(s.angle).toBeCloseTo(50 * RAD_PER_PX)
  })

  it('a flick keeps spinning after release, then decays back to auto-spin', () => {
    let s = rest
    for (let i = 0; i < 5; i++) s = stepSpin(s, { ...idle, dragging: true, dx: 20 }, 0.016)
    expect(s.velocity).toBeGreaterThan(5)
    const released = stepSpin(s, idle, 0.016)
    expect(released.angle - s.angle).toBeGreaterThan(0.35 * 0.016 * 5)
    let later = released
    for (let i = 0; i < 300; i++) later = stepSpin(later, idle, 0.016)
    expect(Math.abs(later.velocity)).toBeLessThan(0.05)
  })

  it('holding still before release does not fling', () => {
    let s = stepSpin(rest, { ...idle, dragging: true, dx: 40 }, 0.016)
    for (let i = 0; i < 20; i++) s = stepSpin(s, { ...idle, dragging: true, dx: 0 }, 0.016)
    expect(Math.abs(s.velocity)).toBeLessThan(0.1)
  })

  it('clamps fling speed and tilt', () => {
    const s = stepSpin(rest, { ...idle, dragging: true, dx: 5000, dyTotal: 5000 }, 0.1)
    expect(s.velocity).toBeLessThanOrEqual(MAX_FLING)
    let t = s
    for (let i = 0; i < 100; i++) t = stepSpin(t, { ...idle, dragging: true, dx: 0, dyTotal: 5000 }, 0.016)
    expect(t.tilt).toBeCloseTo(MAX_TILT, 2)
  })

  it('tilt springs back to flat after release', () => {
    let s: SpinState = { ...rest, tilt: MAX_TILT }
    for (let i = 0; i < 100; i++) s = stepSpin(s, idle, 0.016)
    expect(Math.abs(s.tilt)).toBeLessThan(0.001)
  })

  describe('hover (issue #76)', () => {
    const run = (from: SpinState, hover: { x: number; y: number } | null, frames = 200) => {
      let s = from
      for (let i = 0; i < frames; i++) s = stepSpin(s, { ...idle, hover }, 1 / 60)
      return s
    }

    it('stops the auto-spin and leans toward the cursor', () => {
      const s = run(rest, { x: 1, y: 1 })
      expect(s.angle).toBeCloseTo(HOVER_YAW, 3)
      expect(s.tilt).toBeCloseTo(-HOVER_TILT, 3)
    })

    it('settles on the nearest face, back included', () => {
      const s = run({ ...rest, angle: Math.PI + 0.4 }, { x: 0, y: 0 })
      expect(s.angle).toBeCloseTo(Math.PI, 3)
    })

    it('does not jitter once settled: tiny steps, no flip to another face', () => {
      const settled = run({ ...rest, angle: 0.2 }, { x: -0.5, y: 0.3 })
      const next = stepSpin(settled, { ...idle, hover: { x: -0.5, y: 0.3 } }, 1 / 60)
      expect(Math.abs(next.angle - settled.angle)).toBeLessThan(1e-4)
      expect(next.angle).toBeCloseTo(-0.5 * HOVER_YAW, 3)
    })

    it('lets a fling play out before settling', () => {
      const flung = stepSpin({ ...rest, velocity: 8 }, { ...idle, hover: { x: 0, y: 0 } }, 1 / 60)
      expect(flung.angle).toBeGreaterThan(0.1)
      const s = run(flung, { x: 0, y: 0 }, 400)
      expect(Math.abs(s.angle / Math.PI - Math.round(s.angle / Math.PI))).toBeLessThan(0.01)
    })

    it('spins on from where it stopped when the cursor leaves', () => {
      const hovered = run(rest, { x: 1, y: 0 })
      const left = stepSpin(hovered, idle, 0.05)
      expect(left.angle - hovered.angle).toBeCloseTo(0.35 * 0.05, 4)
    })
  })
})
