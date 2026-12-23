export type SessionRef = { ref: string; name: string }
export type Peer = { ref: string; name: string; info: string }
/** One message between two sessions, kept by the session that sent, refused or received it. */
export type TalkLine = {
  at: number
  from: SessionRef
  /** An empty ref is a session the mod knows by name only. */
  to: SessionRef
  text: string
  isCut: boolean
  state: 'sent' | 'blocked' | 'received'
}
export type View = {
  self: SessionRef | null
  peers: Peer[]
  error: string
  tick: number
}

export type Role = 'lead' | 'research' | 'build' | 'review' | 'write' | 'test'
/** strict: an agent talks to its boss and its reports only. free: to anyone in the team. */
export type Rule = 'strict' | 'free'
export type TeamNode = {
  id: string
  name: string
  role: Role
  /** An exact model id, such as claude-opus-5-5. */
  model: string
  /** low, medium, high, xhigh or max; empty is the model's own. */
  effort: string
  /** The boss's name; null when the main conversation is the boss. */
  parent: string | null
  task: string
}
export type ChatLine = { at: number; from: string; to: string; text: string; ok: boolean }
export type Draft = { name: string; role: Role; model: string; effort: string; task: string }
/** Kept in the plugin's store under the session's id, so a reload loses nothing. */
export type Team = {
  nodes: TeamNode[]
  rule: Rule
  /** The node new agents are made under; null is the main conversation. */
  selected: string | null
  chat: ChatLine[]
  /** True: the main conversation leads the team and is told who the agents are. */
  leader: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'session-room': { view: Shaped<View> }
  }
}
