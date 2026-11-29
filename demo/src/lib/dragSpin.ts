/**
 * Drag-to-spin physics for the coin, kept pure so it can be unit-tested.
 * While held, horizontal drag turns the coin 1:1 with the pointer and the
 * auto-spin stops; on release the fling velocity decays back into the
 * normal auto-spin. Vertical drag adds a small tilt that springs back.
 * Hover (optional, issue #76): the auto-spin pauses, the coin settles on its
 * nearest face and leans toward the cursor, then spins on when it leaves.
 */

export const RAD_PER_PX = 0.012
export const MAX_FLING = 12 // rad/s
export const FLING_FRICTION = 2.2 // 1/s — exponential decay of the fling
export const MAX_TILT = 0.26 // ~15°
export const TILT_PER_PX = 0.003
const TILT_STIFFNESS = 10
/** Hover lean: up to ~20° of yaw and ~15° of tilt toward the cursor. */
export const HOVER_YAW = 0.35
export const HOVER_TILT = MAX_TILT
const HOVER_STIFFNESS = 6
/** A fling plays out before the hover lean takes over (rad/s). */
export const HOVER_SETTLE_SPEED = 1
const VELOCITY_TRACKING = 20
const MAX_DELTA = 0.1

export interface SpinState {
  angle: number
  /** Extra angular velocity on top of the auto-spin (rad/s). */
  velocity: number
  tilt: number
}

export interface DragInput {
  dragging: boolean
  /** Horizontal pointer movement since the previous frame (px). */
  dx: number
  /** Vertical pointer offset since the drag started (px). */
  dyTotal: number
  /** Auto-spin speed (rad/s), already scaled by pause/reduced motion. */
  baseSpeed: number
  /** Cursor over the coin, -1..1 on each axis (y up), or null/absent when it is not. */
  hover?: { x: number; y: number } | null
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function stepSpin(state: SpinState, input: DragInput, rawDelta: number): SpinState {
  const delta = clamp(rawDelta, 0, MAX_DELTA)
  let { angle, velocity, tilt } = state

  if (input.dragging) {
    const dAngle = input.dx * RAD_PER_PX
    angle += dAngle
    // Track the pointer's recent speed so a quick flick flings and a
    // hold-still-then-release doesn't.
    const instant = delta > 0 ? dAngle / delta : 0
    velocity += (instant - velocity) * (1 - Math.exp(-VELOCITY_TRACKING * delta))
  } else if (input.hover) {
    // No auto-spin while hovered. A fling still plays out; once it is slow,
    // ease onto the nearest face (front or back, every PI) plus a lean
    // toward the cursor.
    angle += velocity * delta
    velocity *= Math.exp(-FLING_FRICTION * delta)
    if (Math.abs(velocity) < HOVER_SETTLE_SPEED) {
      const lean = clamp(input.hover.x, -1, 1) * HOVER_YAW
      const face = Math.round((angle - lean) / Math.PI) * Math.PI
      angle += (face + lean - angle) * (1 - Math.exp(-HOVER_STIFFNESS * delta))
    }
  } else {
    angle += (input.baseSpeed + velocity) * delta
    velocity *= Math.exp(-FLING_FRICTION * delta)
  }
  velocity = clamp(velocity, -MAX_FLING, MAX_FLING)

  // rotation.x > 0 turns the face down, so a cursor above (y > 0) needs a negative tilt.
  const tiltTarget = input.dragging
    ? clamp(input.dyTotal * TILT_PER_PX, -MAX_TILT, MAX_TILT)
    : input.hover
      ? -clamp(input.hover.y, -1, 1) * HOVER_TILT
      : 0
  tilt += (tiltTarget - tilt) * (1 - Math.exp(-TILT_STIFFNESS * delta))

  return { angle, velocity, tilt }
}
