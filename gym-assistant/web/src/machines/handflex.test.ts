import { expect, it } from 'vitest'
import { handAxes } from '../three/skeleton'
it('flex bends toward the palm on both hands', () => { for (const S of ['L','R'] as const) { const h = handAxes(S,[0,0,1],[1,0,0],[0,1,0],50); expect(h.fingers[1]).toBeCloseTo(Math.sin(50*Math.PI/180),5); expect(h.fingers[2]).toBeCloseTo(Math.cos(50*Math.PI/180),5); expect(h.normal[1]).toBeGreaterThan(0) } })
