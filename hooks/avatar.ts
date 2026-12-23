import type { Role } from '../types'

export type RoleInfo = { id: Role; label: string; badge: string; eyes: string; brief: string }

export const ROLES: RoleInfo[] = [
  { id: 'lead', label: 'Líder', badge: '👑', eyes: '◕‿◕', brief: 'Você coordena. Divida o trabalho, delegue aos subordinados e junte os resultados.' },
  { id: 'research', label: 'Pesquisador', badge: '🔎', eyes: '◉_◉', brief: 'Você investiga e reúne fatos. Leia, pesquise e resuma com precisão.' },
  { id: 'build', label: 'Construtor', badge: '🛠', eyes: '■_■', brief: 'Você implementa. Escreve e altera código ou arquivos conforme o pedido.' },
  { id: 'review', label: 'Revisor', badge: '🧐', eyes: '¬_¬', brief: 'Você revisa o trabalho dos outros e aponta problemas concretos.' },
  { id: 'write', label: 'Redator', badge: '✍', eyes: '^‿^', brief: 'Você escreve textos claros e diretos.' },
  { id: 'test', label: 'Testador', badge: '🧪', eyes: '>_<', brief: 'Você testa e tenta quebrar o que foi feito, e reporta o que falhou.' },
]

export type Maker = 'fable' | 'opus' | 'sonnet' | 'haiku'

/** The models a person can pick, newest first. Ids are the exact strings Claude Code takes; this list is the API's own (checked 2026-12-23). */
export const CATALOG: Record<Maker, { label: string; versions: { id: string; label: string }[] }> = {
  fable: {
    label: 'Fable',
    versions: [
      { id: 'claude-fable-5-2', label: '5.2' },
      { id: 'claude-fable-5-1', label: '5.1' },
      { id: 'claude-fable-5', label: '5.0' },
    ],
  },
  opus: {
    label: 'Opus',
    versions: [
      { id: 'claude-opus-5-6', label: '5.6' },
      { id: 'claude-opus-5-5', label: '5.5' },
      { id: 'claude-opus-5', label: '5.0' },
    ],
  },
  sonnet: {
    label: 'Sonnet',
    versions: [
      { id: 'claude-sonnet-5-6', label: '5.6' },
      { id: 'claude-sonnet-5-5', label: '5.5' },
      { id: 'claude-sonnet-5', label: '5.0' },
    ],
  },
  haiku: { label: 'Haiku', versions: [{ id: 'claude-haiku-5-5', label: '5.5' }] },
}

/** What a new agent runs on when nobody picks a model. */
export const DEFAULT_MODEL = 'claude-sonnet-5-6'

export const MAKERS: Maker[] = ['fable', 'opus', 'sonnet', 'haiku']
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
export type Effort = (typeof EFFORTS)[number]

export type Family = 'opus' | 'sonnet' | 'haiku' | 'fable' | 'other'

export const TINT: Record<Family, string> = {
  opus: '#7c3aed',
  sonnet: '#2563eb',
  haiku: '#d97706',
  fable: '#db2777',
  other: '#6b7280',
}

/** The head's brackets and a one letter mark change with the model; the eyes and the badge with the job. */
const FRAME: Record<Family, { open: string; close: string; mark: string }> = {
  opus: { open: '⟪', close: '⟫', mark: 'O' },
  sonnet: { open: '(', close: ')', mark: 'S' },
  haiku: { open: '[', close: ']', mark: 'H' },
  fable: { open: '{', close: '}', mark: 'F' },
  other: { open: '<', close: '>', mark: '?' },
}

export function familyOf(model: string): Family {
  const id = model.toLowerCase()

  if (id.includes('opus')) return 'opus'
  if (id.includes('sonnet')) return 'sonnet'
  if (id.includes('haiku')) return 'haiku'
  if (id.includes('fable')) return 'fable'

  return 'other'
}

/** "Opus 5.5" for an id the catalog knows; the id itself for any other. */
export function modelLabel(id: string): string {
  for (const maker of MAKERS) {
    const found = CATALOG[maker].versions.find(version => version.id === id)

    if (found !== undefined) return `${CATALOG[maker].label} ${found.label}`
  }

  return id
}

/** "fable 5.2 high", "opus", "sonnet:5 max" or a full id; a version left out is the newest, an effort left out is the model's own. */
export function parseModel(text: string): { id: string; effort: Effort | '' } | undefined {
  const words = text.toLowerCase().split(/[\s:]+/).filter(word => word !== '')
  const effort = (words.find(word => (EFFORTS as readonly string[]).includes(word)) ?? '') as Effort | ''
  const full = words.find(word => word.startsWith('claude-'))

  if (full !== undefined) return { id: full, effort }

  const maker = MAKERS.find(name => words.includes(name))

  if (maker === undefined) return undefined

  const typed = words.find(word => /^\d+(\.\d+)?$/.test(word))
  const versions = CATALOG[maker].versions

  if (typed === undefined) return { id: (versions[0] as { id: string }).id, effort }

  const wanted = typed.includes('.') ? typed : `${typed}.0`
  const found = versions.find(version => version.label === wanted)

  return found === undefined ? undefined : { id: found.id, effort }
}

export function roleOf(id: string): RoleInfo {
  return ROLES.find(role => role.id === id) ?? (ROLES[0] as RoleInfo)
}

export type Avatar = { tint: string; face: string; badge: string; mark: string }

export function avatarOf(model: string, role: string): Avatar {
  const family = familyOf(model)
  const frame = FRAME[family]
  const job = roleOf(role)

  return { tint: TINT[family], face: `${frame.open}${job.eyes}${frame.close}`, badge: job.badge, mark: frame.mark }
}
