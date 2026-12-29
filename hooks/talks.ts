import type { SessionRef, TalkLine } from '../types'

/** The store key a session writes its own lines under. One key per session, so two sessions never overwrite each other. */
export const TALK_PREFIX = 'talk:'
/** Lines kept per session, characters kept per line, sessions kept, and for how long: together well under the store's 4 MiB. */
export const TALK_CAP = 40
export const TALK_CHARS = 1500
export const TALK_SESSIONS = 16
export const TALK_DAYS = 7

const DAY = 86_400_000

export type Thread = { key: string; a: SessionRef; b: SessionRef; lines: TalkLine[] }

const endKey = (one: SessionRef): string => (one.ref === '' ? `n:${one.name.trim().toLowerCase()}` : one.ref)

/** The same key whoever sent: a conversation is a pair of sessions, not a direction. */
export function threadKey(a: SessionRef, b: SessionRef): string {
  return [endKey(a), endKey(b)].sort().join('|')
}

export function isSame(a: SessionRef, b: SessionRef): boolean {
  return endKey(a) === endKey(b)
}

/** What is kept of a message: its text, cut at the cap. */
export function clip(text: string): { text: string; isCut: boolean } {
  const whole = text.trim()

  return { text: whole.slice(0, TALK_CHARS), isCut: whole.length > TALK_CHARS }
}

/**
 * A message from another session arrives in Claude Code's own envelope:
 * <cross-session-message from="..." from-session="..." from-name="...">, the body on its own lines, the closing tag.
 * Without one there is no name to read, and the text is the body.
 */
export function openEnvelope(raw: string): { name: string | null; text: string } {
  const found = /<cross-session-message\b([^>]*)>\r?\n?([\s\S]*?)\r?\n?<\/cross-session-message>/.exec(raw)

  if (found === null) return { name: null, text: raw }

  const name = /\bfrom-name="([^"]+)"/.exec(found[1] ?? '')?.[1]?.trim()

  return { name: name === undefined || name === '' ? null : name, text: found[2] ?? '' }
}

/** The address a message from another session says it came from. */
export function addressOf(raw: string): string | null {
  return /<cross-session-message\b[^>]*?\bfrom="([^"]+)"/.exec(raw)?.[1] ?? null
}

function isLine(raw: unknown): raw is TalkLine {
  const line = raw as Partial<TalkLine> | null

  return typeof line === 'object' && line !== null && typeof line.at === 'number' && typeof line.text === 'string' && typeof line.from?.name === 'string' && typeof line.to?.name === 'string'
}

export function readLines(raw: unknown): TalkLine[] {
  return Array.isArray(raw) ? raw.filter(isLine) : []
}

/**
 * Every session's lines as one history, oldest first. When both ends have the mod, a message is stored twice,
 * once as sent and once as received: the received copy goes, since the sent one is sure of both names.
 */
export function mergeLines(lists: TalkLine[][]): TalkLine[] {
  const all = lists.flat()
  const sent = all.filter(line => line.state === 'sent')
  const used = new Set<TalkLine>()
  const kept = all.filter(line => {
    if (line.state !== 'received') return true

    // The receiver may hold a message for a while, and may log it just before the sender does.
    const twin = sent.find(one => !used.has(one) && one.text === line.text && isSame(one.to, line.to) && line.at - one.at > -60_000 && line.at - one.at < DAY)

    if (twin === undefined) return true

    used.add(twin)

    return false
  })

  return kept.sort((x, y) => x.at - y.at)
}

/** The conversations in a history, the latest one first. */
export function threadsOf(lines: TalkLine[]): Thread[] {
  const threads = new Map<string, Thread>()

  for (const line of lines) {
    const key = threadKey(line.from, line.to)
    const was = threads.get(key)

    if (was === undefined) threads.set(key, { key, a: line.from, b: line.to, lines: [line] })
    else was.lines.push(line)
  }

  const last = (thread: Thread): number => thread.lines.at(-1)?.at ?? 0

  return [...threads.values()].sort((x, y) => last(y) - last(x))
}

/** The keys to drop: sessions quiet for too long, then the quietest above the cap. */
export function staleKeys(kept: { key: string; lines: TalkLine[] }[], now: number): string[] {
  const byAge = kept.map(({ key, lines }) => ({ key, at: lines.at(-1)?.at ?? 0 })).sort((x, y) => y.at - x.at)

  return byAge.filter(({ at }, i) => i >= TALK_SESSIONS || now - at > TALK_DAYS * DAY).map(({ key }) => key)
}
