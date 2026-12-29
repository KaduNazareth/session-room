import type { Peer, SessionRef } from '../types'

/** The store key a session publishes itself under. */
export const WHO_PREFIX = 'who:'
export const WHO_DAYS = 30
const REFS_KEPT = 12

/**
 * What a session says about itself. Its code in brackets changes when it restarts and its name when the person
 * renames it, so both hang from the session's own id, which does neither.
 */
export type Who = {
  sid: string
  /** Every code it has had, the current one last. */
  refs: string[]
  name: string
  /** The address the desktop app gives it (local_...), empty elsewhere. */
  host: string
  at: number
}

export function readWho(raw: unknown): Who | null {
  const who = raw as Partial<Who> | null

  if (typeof who !== 'object' || who === null || typeof who.sid !== 'string' || typeof who.name !== 'string' || !Array.isArray(who.refs)) return null

  return { sid: who.sid, name: who.name, refs: who.refs.filter(ref => typeof ref === 'string'), host: typeof who.host === 'string' ? who.host : '', at: typeof who.at === 'number' ? who.at : 0 }
}

/** The record a session should have now; null when the stored one already says it. */
export function nextWho(was: Who | null, now: Omit<Who, 'refs'> & { ref: string }): Who | null {
  const { ref, ...rest } = now

  if (was !== null && was.refs.at(-1) === ref && was.name === now.name && was.host === now.host && now.at - was.at < 86_400_000) return null

  return { ...rest, refs: [...(was?.refs ?? []).filter(one => one !== ref), ref].slice(-REFS_KEPT) }
}

export function whoOf(whos: Who[], ref: string): Who | undefined {
  return ref === '' ? undefined : whos.find(who => who.refs.includes(ref))
}

/** Every code that means the same session as this one. */
export function aliases(whos: Who[], ref: string): string[] {
  return whoOf(whos, ref)?.refs ?? [ref]
}

/** The same session under its current code and its current name: what is live wins over what was stored. */
export function current(whos: Who[], live: SessionRef[], one: SessionRef): SessionRef {
  const who = whoOf(whos, one.ref)
  const ref = who?.refs.at(-1) ?? one.ref

  return { ref, name: live.find(it => it.ref !== '' && it.ref === ref)?.name ?? who?.name ?? one.name }
}

/** The session at an address of the desktop app, awake or not. */
export function atHost(whos: Who[], peers: Peer[], host: string): Peer | undefined {
  const who = whos.find(one => one.host !== '' && one.host === host)
  const ref = who?.refs.at(-1)

  return who === undefined || ref === undefined ? undefined : (peers.find(peer => peer.ref === ref) ?? { ref, name: who.name, info: '' })
}
