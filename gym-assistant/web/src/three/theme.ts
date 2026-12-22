/**
 * Every colour and light level of the 3D figure and its stage, in one place.
 * The values are the design tokens of the app (design/tokens.css); the token each one comes
 * from is named beside it, so a change of token is a change of one line here.
 * Pass a modified copy to <Stage theme> / <Figure theme> to restyle; nothing else in three/
 * hard-codes a colour.
 */
export interface FigureTheme {
  stage: {
    /** Canvas clear colour; null leaves the canvas transparent so the page shows through. */
    background: string | null
    /** Colour the floor fades into at its edge (normally the page background). */
    floorEdge: string
    /** The pool of light on the floor under the figure. */
    floor: string
    /** The turntable (goniometer) ring and its ticks. */
    mark: string
    markOpacity: number
    /** Radius of the turntable ring in metres; 0 hides it. */
    ring: number
    shadow: string
    shadowOpacity: number
    /** How strongly the figure is mirrored in the floor, 0 = not at all. */
    reflection: number
    /** No floor at all: only what stands on it. */
    plain?: boolean
  }
  light: {
    /** Soft light from the sky and its bounce from the floor. */
    sky: string
    ground: string
    ambient: number
    /** Warm main light, from the upper left in front. */
    key: string
    keyIntensity: number
    /** How dark the shadows it casts on things are, 0..1 (default 1). */
    shadowStrength?: number
    /** Cool light from behind right that draws the outline of the body. */
    rim: string
    rimIntensity: number
    /** Gentle fill from the other side. */
    fill: string
    fillIntensity: number
  }
  body: {
    /** The matte stone of the figure. */
    skin: string
    /** The fitted shorts. Set it equal to `skin` for a plain sculpture. */
    shorts: string
    roughness: number
    /** How strongly creases are darkened, 0..1. */
    occlusion: number
    /** Cool light wrapped around the edges of the body. */
    sheen: string
    sheenAmount: number
  }
  muscle: {
    /** Thermal ramp, intensity 0, 0.25, 0.5, 0.75, 1: each step is brighter than the last. */
    ramp: readonly [string, string, string, string, string]
    /** How much light a fully working muscle gives off. */
    glow: number
  }
  ghost: {
    /** The glass shell of the ideal figure. */
    color: string
    /** Opacity where the surface faces the viewer, and how much is added at grazing edges. */
    opacity: number
    edge: number
  }
  fault: { color: string }
  prop: {
    metal: string
    dark: string
    pad: string
    accent: string
    cable: string
    mat: string
  }
}

export const theme: FigureTheme = {
  stage: {
    background: '#15191b', // --c-stage-1
    floorEdge: '#15191b', // --c-stage-1
    floor: '#3a4147', // --fig-floor
    mark: '#f3efe7', // --fig-mark
    markOpacity: 0.24,
    ring: 0.62,
    shadow: '#000000',
    shadowOpacity: 0.6,
    reflection: 0.22,
  },
  light: {
    sky: '#aebccc',
    ground: '#4a4540',
    ambient: 0.42,
    key: '#fff1de', // --fig-key
    keyIntensity: 2.3,
    rim: '#a9c4dd', // --fig-rim
    rimIntensity: 1.9,
    fill: '#a9c4dd',
    fillIntensity: 0.25,
  },
  body: {
    skin: '#6a7178', // --fig-body
    shorts: '#202326', // --fig-cloth
    roughness: 0.82,
    occlusion: 0.85,
    sheen: '#a9c4dd', // --fig-rim
    sheenAmount: 0.5,
  },
  muscle: {
    ramp: ['#5a1f4b', '#96285a', '#d44a41', '#f58236', '#ffb648'], // --c-muscle-1 … 5
    glow: 0.3, // --fig-glow
  },
  ghost: {
    color: '#a9c4dd', // --fig-ideal
    opacity: 0.085,
    edge: 0.92,
  },
  fault: { color: '#ff6f8b' }, // --c-grade-fix
  prop: {
    metal: '#8a9198',
    dark: '#1d2225', // --c-stage-2
    pad: '#2a3034', // --c-stage-3
    accent: '#4a5359', // --c-line-strong
    cable: '#5d6a74',
    mat: '#22282c',
  },
}
