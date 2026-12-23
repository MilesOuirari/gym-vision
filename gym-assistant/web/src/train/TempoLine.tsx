/**
 * The road ahead: one hill for each repetition, drawn from the figure's own movement. The bead
 * stays in place and the road runs under it, so its height is where in the movement to be now and
 * the hills in front of it are what is left.
 */
import { useEffect, useId, useMemo, useRef } from 'react'
import type { MachineDemo } from '../machines/demo'
import type { Workout } from './engine'

const HILL = 132
const TOP = 9
const BOTTOM = 59
const BEAD = 84
const STEPS = 36

export function TempoLine({ demo, workout, reps, label }: { demo: MachineDemo; workout: Workout; reps: number; label: string }) {
  const id = useId()
  const road = useRef<SVGGElement>(null)
  const roadDone = useRef<SVGGElement>(null)
  const bead = useRef<SVGCircleElement>(null)
  const y = (t: number): number => BOTTOM - demo.drive(t) * (BOTTOM - TOP)
  const path = useMemo(() => {
    let d = `M -400 ${BOTTOM}`
    for (let r = 0; r < reps; r++) for (let i = 0; i <= STEPS; i++) d += ` L ${((r + i / STEPS) * HILL).toFixed(1)} ${y(i / STEPS).toFixed(2)}`
    return `${d} H ${reps * HILL + 26}`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, reps])

  useEffect(() => {
    let frame = 0
    const run = (): void => {
      frame = requestAnimationFrame(run)
      const x = BEAD - (workout.rep + workout.moment) * HILL
      road.current?.setAttribute('transform', `translate(${x.toFixed(1)} 0)`)
      roadDone.current?.setAttribute('transform', `translate(${x.toFixed(1)} 0)`)
      bead.current?.setAttribute('cy', y(workout.moment).toFixed(1))
    }
    run()
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout, demo])

  return (
    <svg className="tempo" height="68" role="img" aria-label={label}>
      <defs>
        <clipPath id={`${id}a`}><rect x="0" y="0" width={BEAD} height="68" /></clipPath>
        <clipPath id={`${id}b`}><rect x={BEAD} y="0" width="2000" height="68" /></clipPath>
      </defs>
      <g clipPath={`url(#${id}b)`}><g ref={road}><path d={path} className="ahead" /><path d={`M ${reps * HILL + 26} ${BOTTOM - 12} v 24`} className="ahead" /></g></g>
      <g clipPath={`url(#${id}a)`}><g ref={roadDone}><path d={path} className="behind" /></g></g>
      <circle ref={bead} cx={BEAD} cy={BOTTOM} r="8.5" className="bead" />
    </svg>
  )
}

const PER_SECOND = 24
/** For what is done by the clock: the same road, flat, with a mark every five seconds and a post at the end. */
export function SecondsLine({ workout, label }: { workout: Workout; label: string }) {
  const id = useId()
  const road = useRef<SVGGElement>(null)
  const roadDone = useRef<SVGGElement>(null)
  const secs = workout.now.reps
  const y = 34
  const path = useMemo(() => {
    let d = `M -400 ${y} H ${secs * PER_SECOND}`
    for (let s = 5; s < secs; s += 5) d += ` M ${s * PER_SECOND} ${y - (s % 10 ? 5 : 10)} V ${y + (s % 10 ? 5 : 10)}`
    return `${d} M ${secs * PER_SECOND} ${y - 20} V ${y + 20}`
  }, [secs])
  useEffect(() => {
    let frame = 0
    const run = (): void => {
      frame = requestAnimationFrame(run)
      const done = workout.stage === 'set' ? workout.now.reps - workout.left / 1000 : 0
      const x = BEAD - done * PER_SECOND
      road.current?.setAttribute('transform', `translate(${x.toFixed(1)} 0)`)
      roadDone.current?.setAttribute('transform', `translate(${x.toFixed(1)} 0)`)
    }
    run()
    return () => cancelAnimationFrame(frame)
  }, [workout])
  return (
    <svg className="tempo" height="68" role="img" aria-label={label}>
      <defs>
        <clipPath id={`${id}a`}><rect x="0" y="0" width={BEAD} height="68" /></clipPath>
        <clipPath id={`${id}b`}><rect x={BEAD} y="0" width="2000" height="68" /></clipPath>
      </defs>
      <g clipPath={`url(#${id}b)`}><g ref={road}><path d={path} className="ahead" /></g></g>
      <g clipPath={`url(#${id}a)`}><g ref={roadDone}><path d={path} className="behind" /></g></g>
      <circle cx={BEAD} cy={y} r="8.5" className="bead" />
    </svg>
  )
}
