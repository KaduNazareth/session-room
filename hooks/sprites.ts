import { familyOf } from './avatar'
import type { Family } from './avatar'

/**
 * Pixel robots, one shape per job, drawn as SVG rects on a 12 by 16 grid.
 * Legend: B body, L light, D dark, E eye white, P pupil, A accent, M mouth, . nothing.
 * The model adds an accessory (crown, glasses, cap) and sets the body colour.
 */
export const GRID_W = 12
export const GRID_H = 16

type Head = string[]

// Rows 0 to 8: antenna and head. Every row is 12 cells.
const HEADS: Record<string, Head> = {
  lead: [
    '............',
    '.....AA.....',
    '.....DD.....',
    '.LBBBBBBBBD.',
    '.BEEBBBBEEB.',
    '.BEPBBBBEPB.',
    '.BBBBBBBBBB.',
    '.BBMMMMMMBB.',
    '.DBBBBBBBBD.',
  ],
  research: [
    '............',
    '....AAAA....',
    '.....DD.....',
    '.DBBBBBBBBD.',
    '.BBBBBBBBBB.',
    '.BEEEEEEEEB.',
    '.BEEPPEEEEB.',
    '.BBBBBBBBBB.',
    '.DBBMMMMBBD.',
  ],
  build: [
    '............',
    '............',
    '..AAAAAAAA..',
    '.AAAAAAAAAA.',
    '.BEEBBBBEEB.',
    '.BEPBBBBEPB.',
    '.BBBBBBBBBB.',
    '.BMMMMMMMMB.',
    '.DBBBBBBBBD.',
  ],
  review: [
    '............',
    '......A.....',
    '......D.....',
    '.LBBBBBBBBD.',
    '.BDDBBBEEEB.',
    '.BEPBBBEEEB.',
    '.BBBBBBEPEB.',
    '.BBMMMMBBBB.',
    '.DBBBBBBBBD.',
  ],
  write: [
    '........A...',
    '.......A....',
    '......D.....',
    '..LBBBBBBD..',
    '.BEEBBBBEEB.',
    '.BEPBBBBEPB.',
    '.BBBBBBBBBB.',
    '..BBBMMBBB..',
    '..DBBBBBBD..',
  ],
  test: [
    '..A......A..',
    '..D......D..',
    '..DBBBBBBD..',
    '.LBBBBBBBBD.',
    '.BEEBBBBEEB.',
    '.BEPBBBBEPB.',
    '.BBBBBBBBBB.',
    '.BMBMBMBMBB.',
    '.DBBBBBBBBD.',
  ],
}

// Rows 9 to 15: neck, torso, legs.
const BODIES: Record<string, string[]> = {
  normal: ['....DBBD....', '..DBBBBBBD..', '.DDBBLLBBDD.', '.DDBBBBBBDD.', '..DBBBBBBD..', '...DD..DD...', '..DDD..DDD..'],
  lead: ['....DBBD....', '..DBBBBBBD..', '.DDBBAABBDD.', '.DDBBBBBBDD.', '..DBBBBBBD..', '...DD..DD...', '..DDD..DDD..'],
  build: ['....DBBD....', '.DDBBBBBBDD.', 'DDDBBLLBBDDD', 'DDDBBBBBBDDD', '..DBBBBBBD..', '...DD..DD...', '..DDD..DDD..'],
}

const BODY_OF: Record<string, string> = { lead: 'lead', build: 'build' }
const ACCENT: Record<string, string> = {
  lead: '#f59e0b',
  research: '#06b6d4',
  build: '#f97316',
  review: '#a3a3a3',
  write: '#10b981',
  test: '#ef4444',
}
const BODY_COLOR: Record<Family, string> = {
  opus: '#8b5cf6',
  sonnet: '#3b82f6',
  haiku: '#f59e0b',
  fable: '#ec4899',
  other: '#9ca3af',
}

const GOLD = '#facc15'
const INK = '#111827'

function mix(hex: string, to: string, amount: number): string {
  const a = Number.parseInt(hex.slice(1), 16)
  const b = Number.parseInt(to.slice(1), 16)
  const channel = (shift: number): number => Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount)

  return `#${[16, 8, 0].map(shift => channel(shift).toString(16).padStart(2, '0')).join('')}`
}

type Cells = string[][]

function grid(role: string): Cells {
  const head = HEADS[role] ?? (HEADS.lead as Head)
  const body = BODIES[BODY_OF[role] ?? 'normal'] as string[]

  return [...head, ...body].map(row => row.split(''))
}

function put(cells: Cells, y: number, xs: number[], char: string): void {
  for (const x of xs) {
    const row = cells[y]

    if (row !== undefined && x >= 0 && x < GRID_W) {
      row[x] = char
    }
  }
}

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** What the model adds on top of the job's robot. */
function accessorize(cells: Cells, family: Family, role: string): void {
  if (family === 'opus') {
    put(cells, 0, [3, 5, 6, 8], 'G')
    put(cells, 1, range(3, 8), 'G')
  } else if (family === 'sonnet') {
    const y = role === 'research' ? 5 : 4

    put(cells, y, [1, 4, 7, 10], 'F')
    put(cells, y + 1, [1, 4, 7, 10], 'F')
    put(cells, y, [5, 6], 'F')
  } else if (family === 'fable') {
    // A halo: a bar over the head with its two ends bent down.
    put(cells, 0, range(3, 8), 'G')
    put(cells, 1, [2, 9], 'G')
  } else if (family === 'haiku') {
    put(cells, 2, range(3, 8), 'C')
    put(cells, 3, range(2, 11), 'C')
  }
}

export type RobotState = 'running' | 'idle' | 'done' | 'gone'

/** The robot as an SVG document: `scale` pixels per cell, bobbing and blinking while it works. */
export function robotSvg(model: string, role: string, state: RobotState, scale = 4): string {
  const family = familyOf(model)
  const body = BODY_COLOR[family]
  const colors: Record<string, string> = {
    B: body,
    L: mix(body, '#ffffff', 0.35),
    D: mix(body, '#000000', 0.35),
    E: '#ffffff',
    P: INK,
    M: INK,
    A: ACCENT[role] ?? '#f59e0b',
    G: GOLD,
    F: INK,
    C: '#16a34a',
  }
  const cells = grid(role)

  accessorize(cells, family, role)

  const parts: string[] = []
  let blink = ''

  cells.forEach((row, y) => {
    let x = 0

    while (x < row.length) {
      const char = row[x] ?? '.'
      let end = x

      while (end + 1 < row.length && row[end + 1] === char) end += 1

      if (char !== '.') {
        const rect = `<rect x="${x}" y="${y}" width="${end - x + 1}" height="1" fill="${colors[char] ?? body}"/>`

        if (char === 'A' && y <= 2) {
          blink += rect
        } else {
          parts.push(rect)
        }
      }

      x = end + 1
    }
  })

  const w = GRID_W * scale
  const h = GRID_H * scale
  const fade = state === 'done' || state === 'gone' ? 0.5 : state === 'idle' ? 0.85 : 1
  const motion = state === 'running' ? ' class="bob"' : ''
  const css =
    '<style>.bob{animation:bob .7s steps(2,jump-none) infinite}.ant{animation:ant 1.1s steps(2,jump-none) infinite}' +
    '@keyframes bob{from{transform:translateY(0)}to{transform:translateY(-1px)}}@keyframes ant{from{opacity:1}to{opacity:.25}}</style>'

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${GRID_W} ${GRID_H}" shape-rendering="crispEdges">` +
    `${css}<g opacity="${fade}"><g${motion}>${parts.join('')}<g${state === 'running' ? ' class="ant"' : ''}>${blink}</g></g></g></svg>`
  )
}

/** Sprite sizes for the pane. */
export const BIG = 4
export const SMALL = 2
