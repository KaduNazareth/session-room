import { familyOf } from './avatar'
import type { Family } from './avatar'

/**
 * Pixel robots drawn in code on a 24 by 28 grid, one silhouette per job:
 *
 *   lead      a commander with a cape and a star
 *   research  a hovering drone that is one big lens
 *   build     a wide machine on treads, with a hard hat
 *   review    a screen-headed butler with a monocle, a bow tie and a checklist
 *   write     a tall notebook with a pencil in its hand
 *   test      a robot whose body is a flask of bubbling liquid
 *
 * The model sets the palette and the accessory (halo, crown, glasses, cap). The eyes follow the state.
 */
export const GRID_W = 24
export const GRID_H = 28

/** The square around the head, for the small avatar beside a message. */
const BUST = { x: 2, y: 0, size: 20 }

/** Sprite sizes for the pane, in pixels per cell. */
export const BIG = 2
export const SMALL = 1.6

export type RobotState = 'running' | 'idle' | 'done' | 'gone'

type Point = [x: number, y: number]
type Accessory = Family

/**
 * One letter per colour.
 * B L D body, its light and its dark; A a accent and its dark; S screen; E eyes; W white; G Y gold and its dark;
 * g s k steel from light to dark; C c M cap; N glasses; T glass; R gem; F flame; O outline.
 */
type Palette = Record<string, string>

class Canvas {
  readonly cells: string[][] = Array.from({ length: GRID_H }, () => Array.from({ length: GRID_W }, () => '.'))

  dot(x: number, y: number, ink: string): void {
    const row = this.cells[y]

    if (row !== undefined && x >= 0 && x < GRID_W) row[x] = ink
  }

  dots(ink: string, points: Point[]): void {
    for (const [x, y] of points) this.dot(x, y, ink)
  }

  rect(x: number, y: number, w: number, h: number, ink: string): void {
    for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) this.dot(i, j, ink)
  }

  /** A shaded block with its corners cut: light from the top left, shadow at the bottom right. */
  slab(x: number, y: number, w: number, h: number, cut: number, tones = 'BLD'): void {
    const [base = 'B', light = 'L', dark = 'D'] = tones.split('')

    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < w; i += 1) {
        const corner = Math.min(i, w - 1 - i) + Math.min(j, h - 1 - j)

        if (corner < cut) continue

        const isShadow = j === h - 1 || i === w - 1 || (corner === cut && i > w / 2 && j > h / 2)
        const isLight = j === 0 || (i === 0 && j < h / 2)

        this.dot(x + i, y + j, isShadow ? dark : isLight ? light : base)
      }
    }
  }

  /** A shaded ellipse. */
  ball(cx: number, cy: number, rx: number, ry: number, tones = 'BLD'): void {
    const [base = 'B', light = 'L', dark = 'D'] = tones.split('')

    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) {
        const nx = (x - cx) / rx
        const ny = (y - cy) / ry

        if (nx * nx + ny * ny > 1) continue

        const lit = nx * 0.6 + ny

        this.dot(x, y, lit > 0.62 ? dark : lit < -0.68 ? light : base)
      }
    }
  }

  /** The edge of a circle, one cell thick, between two radii. */
  ring(cx: number, cy: number, outer: number, inner: number, ink: string): void {
    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) {
        const far = Math.hypot(x - cx, y - cy)

        if (far <= outer && far > inner) this.dot(x, y, ink)
      }
    }
  }

  /** A dark line around everything drawn so far. */
  outline(): void {
    const edge: Point[] = []

    for (let y = 0; y < GRID_H; y += 1) {
      for (let x = 0; x < GRID_W; x += 1) {
        const isInk = (i: number, j: number): boolean => (this.cells[j]?.[i] ?? '.') !== '.'

        if (!isInk(x, y) && (isInk(x - 1, y) || isInk(x + 1, y) || isInk(x, y - 1) || isInk(x, y + 1))) edge.push([x, y])
      }
    }

    this.dots('O', edge)
  }
}

/** Where a job's robot wears its accessory and has its eyes. Eyes are 2 wide and 3 tall, given by their top left. */
type Rig = { top: number; eyes: Point[]; mouth: Point | null; draw: (c: Canvas, accessory: Accessory) => void }

const RIGS: Record<string, Rig> = {
  lead: {
    top: 6,
    eyes: [[8, 9], [14, 9]],
    mouth: [11, 13],
    draw: c => {
      // The cape, then the robot in front of it.
      c.slab(4, 16, 16, 10, 2, 'aAa')
      c.rect(4, 10, 2, 3, 's')
      c.rect(18, 10, 2, 3, 's')
      c.slab(5, 6, 14, 10, 2)
      c.slab(7, 8, 10, 7, 1, 'SSS')
      c.slab(8, 16, 8, 8, 1)
      c.rect(6, 17, 2, 5, 'D')
      c.rect(16, 17, 2, 5, 'B')
      c.rect(6, 22, 2, 1, 'g')
      c.rect(16, 22, 2, 1, 'g')
      c.dots('G', [[11, 18], [12, 18], [9, 19], [10, 19], [11, 19], [12, 19], [13, 19], [14, 19], [10, 20], [11, 20], [12, 20], [13, 20], [10, 21], [13, 21]])
      c.rect(9, 24, 2, 1, 's')
      c.rect(13, 24, 2, 1, 's')
      c.rect(8, 25, 3, 2, 'D')
      c.rect(13, 25, 3, 2, 'D')
    },
  },
  research: {
    top: 6,
    eyes: [[11, 11]],
    mouth: null,
    draw: c => {
      c.rect(2, 11, 2, 5, 's')
      c.rect(20, 11, 2, 5, 's')
      c.rect(1, 12, 1, 3, 'A')
      c.rect(22, 12, 1, 3, 'A')
      c.ball(11.5, 12.5, 8.6, 6.9)
      c.ball(11.5, 12.5, 5.4, 5.4, 'sgk')
      c.ball(11.5, 12.5, 4.3, 4.3, 'SSS')
      // Two feelers for picking things up, and the jet it hovers on.
      c.rect(6, 19, 1, 3, 's')
      c.rect(17, 19, 1, 3, 's')
      c.dots('g', [[5, 22], [7, 22], [16, 22], [18, 22]])
      c.slab(8, 19, 8, 2, 0, 'sgk')
      c.rect(9, 21, 6, 1, 'k')
      c.rect(10, 22, 4, 2, 'F')
      c.rect(11, 24, 2, 2, 'A')
    },
  },
  build: {
    top: 7,
    eyes: [[8, 9], [14, 9]],
    mouth: null,
    draw: (c, accessory) => {
      c.slab(6, 7, 12, 8, 1)
      c.slab(7, 9, 10, 4, 0, 'SSS')
      // A cap takes the hard hat's place.
      if (accessory !== 'haiku') {
        c.ball(11.5, 7, 6, 4, 'AWa')
        c.rect(4, 8, 16, 6, '.')
        c.slab(6, 8, 12, 7, 1)
        c.slab(7, 9, 10, 4, 0, 'SSS')
        c.rect(4, 7, 16, 1, 'a')
        c.rect(11, 3, 2, 4, 'A')
      }
      c.rect(10, 15, 4, 1, 's')
      c.slab(4, 16, 16, 7, 1)
      c.slab(0, 15, 4, 5, 1)
      c.slab(20, 15, 4, 5, 1)
      c.rect(1, 20, 2, 1, 's')
      c.rect(21, 20, 2, 1, 's')
      c.dots('g', [[0, 21], [3, 21], [0, 22], [3, 22], [20, 21], [23, 21], [20, 22], [23, 22]])
      // Hazard stripes on the chest.
      for (let x = 6; x < 18; x += 1) for (let y = 18; y < 21; y += 1) c.dot(x, y, (x + y) % 4 < 2 ? 'A' : 'k')
      c.slab(3, 23, 18, 4, 1, 'ksk')
      c.dots('g', [[6, 25], [10, 25], [13, 25], [17, 25]])
    },
  },
  review: {
    top: 5,
    eyes: [[7, 8], [14, 8]],
    mouth: [10, 12],
    draw: (c, accessory) => {
      c.slab(4, 5, 16, 10, 1)
      c.slab(6, 7, 12, 7, 1, 'SSS')
      c.dots('g', [[19, 7], [19, 9]])
      // The monocle and its chain, unless the model already brings glasses.
      if (accessory !== 'sonnet') c.dots('G', [[13, 7], [14, 7], [15, 7], [16, 7], [12, 8], [17, 8], [12, 9], [17, 9], [12, 10], [17, 10], [13, 11], [14, 11], [15, 11], [16, 11], [17, 12], [18, 13], [18, 14]])
      c.rect(11, 15, 2, 1, 's')
      c.slab(8, 16, 8, 8, 1)
      c.rect(10, 18, 4, 5, 'W')
      c.dots('A', [[9, 16], [10, 16], [13, 16], [14, 16], [9, 17], [10, 17], [13, 17], [14, 17], [9, 18], [14, 18]])
      c.rect(11, 17, 2, 1, 'a')
      c.dots('k', [[11, 20], [11, 22]])
      c.rect(6, 17, 2, 5, 'D')
      // The checklist, in its other hand.
      c.rect(16, 18, 1, 2, 'D')
      c.rect(17, 16, 6, 8, 'W')
      c.rect(18, 15, 4, 1, 's')
      c.dots('A', [[18, 18], [18, 20], [18, 22]])
      c.dots('s', [[20, 18], [21, 18], [20, 20], [21, 20], [20, 22], [21, 22]])
      c.rect(9, 24, 2, 2, 's')
      c.rect(13, 24, 2, 2, 's')
      c.rect(8, 26, 3, 1, 'k')
      c.rect(13, 26, 3, 1, 'k')
    },
  },
  write: {
    top: 6,
    eyes: [[8, 9], [13, 9]],
    mouth: [10, 13],
    draw: c => {
      // A notebook: the cover, the spine with its rings, the page.
      c.slab(4, 6, 14, 19, 1)
      c.rect(4, 7, 2, 17, 'D')
      c.dots('g', [[3, 8], [4, 8], [3, 11], [4, 11], [3, 14], [4, 14], [3, 17], [4, 17], [3, 20], [4, 20], [3, 23], [4, 23]])
      c.slab(7, 8, 9, 7, 1, 'SSS')
      c.rect(7, 16, 9, 7, 'W')
      c.rect(8, 17, 7, 1, 's')
      c.rect(8, 19, 5, 1, 's')
      c.rect(8, 21, 6, 1, 'A')
      // The pencil, held upright.
      c.rect(18, 17, 1, 2, 'D')
      c.rect(19, 10, 3, 2, 'a')
      c.rect(19, 12, 3, 1, 'g')
      c.rect(19, 13, 2, 9, 'A')
      c.rect(21, 13, 1, 9, 'a')
      c.rect(19, 17, 3, 2, 'B')
      c.dots('W', [[19, 22], [20, 22], [21, 22]])
      c.dot(20, 23, 'k')
      c.rect(7, 25, 3, 2, 'D')
      c.rect(12, 25, 3, 2, 'D')
    },
  },
  test: {
    top: 5,
    eyes: [[8, 7], [14, 7]],
    mouth: [10, 11],
    draw: c => {
      c.rect(4, 4, 1, 5, 's')
      c.rect(19, 4, 1, 5, 's')
      c.rect(3, 2, 2, 2, 'A')
      c.rect(19, 2, 2, 2, 'A')
      c.slab(5, 5, 14, 9, 2)
      c.slab(7, 6, 10, 7, 1, 'SSS')
      // The flask: a neck, then sides that open out, half full.
      c.rect(8, 14, 8, 1, 'g')
      const widths = [3, 3, 4, 5, 6, 7, 8, 9, 9, 8]

      widths.forEach((half, i) => {
        const y = 15 + i

        for (let x = 12 - half; x < 12 + half; x += 1) {
          const isEdge = x === 12 - half || x === 11 + half

          c.dot(x, y, isEdge ? 'g' : i < 4 ? 'T' : i === 4 ? 'W' : x > 9 + half - 1 ? 'a' : 'A')
        }
      })
      c.dots('W', [[8, 21], [12, 20], [15, 22], [10, 23], [11, 17], [13, 16]])
      c.rect(6, 25, 12, 1, 'B')
      c.rect(5, 26, 4, 1, 'D')
      c.rect(15, 26, 4, 1, 'D')
    },
  },
}

/** What the model puts on top of the job's robot. */
function wear(c: Canvas, accessory: Accessory, rig: Rig, role: string): void {
  // The hard hat stands above the head, so what goes over it goes higher.
  const top = role === 'build' && accessory !== 'haiku' ? 4 : rig.top

  if (accessory === 'opus') {
    c.rect(8, top - 2, 8, 2, 'G')
    c.rect(8, top - 1, 8, 1, 'Y')
    c.dots('G', [[8, top - 3], [11, top - 3], [12, top - 3], [15, top - 3], [8, top - 4], [15, top - 4], [11, top - 4], [12, top - 4]])
    c.dots('R', [[11, top - 2], [12, top - 2]])
  } else if (accessory === 'haiku') {
    c.rect(8, top - 3, 8, 1, 'C')
    c.rect(7, top - 2, 10, 2, 'C')
    c.rect(9, top - 3, 3, 1, 'M')
    c.rect(7, top, 15, 1, 'c')
    c.dot(11, top - 4, 'c')
    c.dot(12, top - 4, 'c')
  }
}

/** Drawn after the outline, so they stay thin: a halo floats, and glasses sit on the face. */
function wearOver(c: Canvas, accessory: Accessory, rig: Rig, role: string): void {
  if (accessory === 'fable') {
    const y = role === 'build' ? 0 : rig.top - 5

    c.rect(8, y, 8, 1, 'G')
    c.dots('G', [[6, y + 1], [7, y + 1], [16, y + 1], [17, y + 1]])
    c.rect(8, y + 2, 8, 1, 'Y')
  } else if (accessory === 'sonnet') {
    if (role === 'research') {
      c.ring(11.5, 12.5, 5.4, 4.4, 'N')
      c.dots('N', [[4, 12], [5, 12], [18, 12], [19, 12]])

      return
    }

    const [left, right] = rig.eyes as [Point, Point]

    for (const [x, y] of [left, right]) {
      c.rect(x - 1, y - 1, 4, 1, 'N')
      c.rect(x - 1, y + 3, 4, 1, 'N')
      c.rect(x - 1, y, 1, 3, 'N')
      c.rect(x + 2, y, 1, 3, 'N')
    }

    c.rect(left[0] + 3, left[1], right[0] - left[0] - 4, 1, 'N')
  }
}

/** The eyes tell the state: open while it lives, two arches when it is done, two dashes when it is gone. */
function look(rig: Rig, state: RobotState): Point[] {
  const out: Point[] = []

  for (const [x, y] of rig.eyes) {
    if (state === 'gone') {
      out.push([x, y + 1], [x + 1, y + 1])
    } else if (state === 'done') {
      // One lens has room for a wide arch; a pair of eyes gets two small ones.
      if (rig.eyes.length === 1) out.push([x - 2, y + 2], [x - 1, y + 1], [x, y], [x + 1, y], [x + 2, y + 1], [x + 3, y + 2])
      else out.push([x, y + 1], [x + 1, y + 1], [x - 1, y + 2], [x + 2, y + 2])
    } else if (rig.eyes.length === 1) {
      for (let j = -1; j < 4; j += 1) for (let i = -1; i < 3; i += 1) if (!((i === -1 || i === 2) && (j === -1 || j === 3))) out.push([x + i, y + j])
    } else {
      for (let j = 0; j < 3; j += 1) out.push([x, y + j], [x + 1, y + j])
    }
  }

  return out
}

const ACCENT: Record<string, string> = {
  lead: '#ef4444',
  research: '#22d3ee',
  build: '#facc15',
  review: '#ef4444',
  write: '#fbbf24',
  test: '#4ade80',
}

type Coat = { body: string; eyes: string }

const COAT: Record<Family, Coat> = {
  opus: { body: '#8b5cf6', eyes: '#c4f1ff' },
  sonnet: { body: '#3b82f6', eyes: '#7df9ff' },
  haiku: { body: '#f59e0b', eyes: '#fff3b0' },
  fable: { body: '#ec4899', eyes: '#ffd6ec' },
  other: { body: '#94a3b8', eyes: '#e2e8f0' },
}

/** A session's model is not known to the mod, so sessions wear colours of their own and no accessory. */
const SESSION_COATS: Coat[] = [
  { body: '#14b8a6', eyes: '#ccfbf1' },
  { body: '#f97316', eyes: '#ffedd5' },
  { body: '#6366f1', eyes: '#c7f0ff' },
  { body: '#e11d48', eyes: '#ffe4e6' },
  { body: '#65a30d', eyes: '#ecfccb' },
  { body: '#0ea5e9', eyes: '#e0f2fe' },
  { body: '#a855f7', eyes: '#f3e8ff' },
  { body: '#ca8a04', eyes: '#fef9c3' },
]

function mix(hex: string, to: string, amount: number): string {
  const a = Number.parseInt(hex.slice(1), 16)
  const b = Number.parseInt(to.slice(1), 16)
  const channel = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount)

  return `#${[16, 8, 0].map(shift => channel(shift).toString(16).padStart(2, '0')).join('')}`
}

function paletteOf(coat: Coat, accent: string): Palette {
  return {
    B: coat.body,
    L: mix(coat.body, '#ffffff', 0.42),
    D: mix(coat.body, '#0b1020', 0.38),
    A: accent,
    a: mix(accent, '#0b1020', 0.35),
    S: '#111a33',
    E: coat.eyes,
    W: '#f8fafc',
    G: '#fcd34d',
    Y: '#d97706',
    R: '#ef4444',
    g: '#cbd5e1',
    s: '#7c8aa5',
    k: '#334155',
    C: '#22c55e',
    c: '#15803d',
    M: '#86efac',
    N: '#fb923c',
    T: '#dbeafe',
    F: '#fef3c7',
    O: mix(coat.body, '#0b1020', 0.8),
  }
}

/** One path per colour, a run of equal cells at a time. */
function paths(cells: string[][], palette: Palette): string {
  const runs = new Map<string, string>()

  cells.forEach((row, y) => {
    let x = 0

    while (x < row.length) {
      const ink = row[x] ?? '.'
      let end = x

      while (end + 1 < row.length && row[end + 1] === ink) end += 1

      if (ink !== '.') runs.set(ink, `${runs.get(ink) ?? ''}M${x} ${y}h${end - x + 1}v1h-${end - x + 1}z`)

      x = end + 1
    }
  })

  return [...runs].map(([ink, d]) => `<path fill="${palette[ink] ?? palette.B}" d="${d}"/>`).join('')
}

const CSS =
  '<style>.bob{animation:bob .9s steps(2,jump-none) infinite}.eye{animation:eye 3.2s steps(1) infinite}' +
  '@keyframes bob{from{transform:translateY(0)}to{transform:translateY(-1px)}}@keyframes eye{0%,92%{opacity:1}94%,98%{opacity:0}}' +
  '@media (prefers-reduced-motion:reduce){.bob,.eye{animation:none}}</style>'

type Look = { role: string; accessory: Accessory; coat: Coat; state: RobotState; scale: number; isBust: boolean }

function draw({ role, accessory, coat, state, scale, isBust }: Look): string {
  const name = RIGS[role] === undefined ? 'lead' : role
  const rig = RIGS[name] as Rig
  const palette = paletteOf(coat, ACCENT[name] ?? '#f59e0b')
  const body = new Canvas()

  rig.draw(body, accessory)
  wear(body, accessory, rig, name)
  body.outline()
  wearOver(body, accessory, rig, name)

  const face = new Canvas()

  face.dots('E', look(rig, state))

  if (rig.mouth !== null && state !== 'gone') {
    const [x, y] = rig.mouth

    body.rect(x, y, name === 'lead' ? 2 : 3, 1, 'E')
  }

  const isRunning = state === 'running'
  const box = isBust ? `${BUST.x} ${BUST.y} ${BUST.size} ${BUST.size}` : `0 0 ${GRID_W} ${GRID_H}`
  const { width, height } = sizeOf(scale, isBust)

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}" shape-rendering="crispEdges">` +
    `${isRunning ? CSS : ''}<g opacity="${state === 'gone' ? 0.45 : 1}"><g${isRunning ? ' class="bob"' : ''}>${paths(body.cells, palette)}` +
    `<g${isRunning ? ' class="eye"' : ''}>${paths(face.cells, palette)}</g></g></g></svg>`
  )
}

/** The drawing's size in pixels, whole or just the head. */
export function sizeOf(scale: number, isBust = false): { width: number; height: number } {
  return isBust ? { width: BUST.size * scale, height: BUST.size * scale } : { width: GRID_W * scale, height: GRID_H * scale }
}

/** An agent's robot: the job picks the shape, the model the colours and the accessory. */
export function robotSvg(model: string, role: string, state: RobotState, scale = BIG, isBust = false): string {
  const family = familyOf(model)

  return draw({ role, accessory: family, coat: COAT[family], state, scale, isBust })
}

function hash(text: string): number {
  let sum = 2166136261

  for (const char of text) sum = Math.imul(sum ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0

  return (sum ^ (sum >>> 15)) >>> 0
}

/** A session's body colour, for the surfaces that draw no robot. */
export function sessionTint(ref: string): string {
  return coatOf(ref).body
}

function coatOf(ref: string): Coat {
  return SESSION_COATS[Math.floor(hash(ref) / Object.keys(RIGS).length) % SESSION_COATS.length] as Coat
}

/** A session's robot, always the same for the same code: 6 shapes by 8 colours. */
export function sessionSvg(ref: string, state: RobotState, scale = BIG, isBust = false): string {
  const seed = hash(ref)
  const roles = Object.keys(RIGS)

  return draw({ role: roles[seed % roles.length] as string, accessory: 'other', coat: coatOf(ref), state, scale, isBust })
}
