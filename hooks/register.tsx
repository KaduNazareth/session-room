import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionSendInput, SessionSendResult } from 'claude-code'

import type { ChatLine, Draft, Peer, Role, Rule, SessionRef, Team, TeamNode, View } from '../types'

import { CATALOG, EFFORTS, MAKERS, ROLES, avatarOf, familyOf, modelLabel, parseModel, roleOf } from './avatar'
import type { Maker } from './avatar'
import { BIG, GRID_H, GRID_W, SMALL, robotSvg } from './sprites'
import type { RobotState } from './sprites'
import { MAIN, allowedTargets, buildOrder, buildPrompt, canTalk, descendants, findNode, flatten, removeSubtree, rosterText, treeText, uniqueName } from './team'

const PANE = 'session-room'
/** The name the engine stamps on what this mod's agents send. */
const PLUGIN = 'session-room'
const CFG_KEY = 'cfg'
const LOG_KEY = 'log'
const LOG_CAP = 40
const CHAT_CAP = 60
const SHOWN = 8
const CHAT_SHOWN = 6
const REPORTS_SHOWN = 3
const REPORT_CHARS = 200
const CHAT_CHARS = 90
const POLL_MS = 4000

/** Shared by every session that has the mod: it is the plugin's one JSON file. */
type Cfg = { restrict: boolean; members: Record<string, string> }
type Entry = { at: number; kind: 'out' | 'in' | 'blocked'; who: string; text: string }

// Change the tag when View's fields change: it declines what an earlier
// version stored, which outlives a reload.
const view = atom(
  { plugin: 'session-room', key: 'view' } as const,
  { self: null, peers: [], error: '', tick: 0 },
  { shape: 'view-1' },
)

// The module's own mirror of the atom, for hooks that are not drawing.
let cache: View = { self: null, peers: [], error: '', tick: 0 }
let lastSignature = ''
// What the person is typing in the pane; lost on a reload, which is fine.
let draft: Draft = { name: '', role: 'research', model: 'claude-sonnet-5-5', effort: '', task: '' }
// Agent types made for a model and an effort, kept so each is registered once.
const registered = new Set<string>()

const AGENT_PROMPT =
  'Você é um agente de uma equipe. A primeira mensagem do pedido diz sua função, seu chefe e sua missão: siga essas instruções. ' +
  'Use as ferramentas disponíveis, incluindo SendMessage, para trabalhar e conversar com o resto da equipe.'
let tab: 'team' | 'sessions' = 'team'
let note = ''
let order = ''
// What the last drawing of the pane was drawn on, for /equipe info.
let seen: { surface: string; robots: boolean } = { surface: '', robots: false }
// Whether the new-agent form is open.
let creating = false

async function setView($: EngineInterface, change: (was: View) => View): Promise<void> {
  cache = change(cache)
  await update($, view, () => cache)
}

const bump = ($: EngineInterface): Promise<void> => setView($, was => ({ ...was, tick: was.tick + 1 }))

async function getCfg($: EngineInterface): Promise<Cfg> {
  const raw = await $.store.get(CFG_KEY)
  const cfg = typeof raw === 'object' && raw !== null ? (raw as Partial<Cfg>) : {}
  const members = typeof cfg.members === 'object' && cfg.members !== null ? cfg.members : {}

  return { restrict: cfg.restrict === true, members }
}

async function getLog($: EngineInterface): Promise<Entry[]> {
  const raw = await $.store.get(LOG_KEY)

  return Array.isArray(raw) ? (raw as Entry[]) : []
}

async function addLog($: EngineInterface, kind: Entry['kind'], who: string, text: string): Promise<void> {
  const at = await $.clock.now()
  const entry: Entry = { at, kind, who, text: text.replace(/\s+/g, ' ').slice(0, 70) }

  await $.store.set(LOG_KEY, [...(await getLog($)), entry].slice(-LOG_CAP))
  await bump($)
}

/** The team belongs to one session, so it is kept under that session's id. */
async function teamKey($: EngineInterface): Promise<string> {
  return `team:${await $.session.id()}`
}

async function getTeam($: EngineInterface): Promise<Team> {
  const raw = await $.store.get(await teamKey($))
  const t = typeof raw === 'object' && raw !== null ? (raw as Partial<Team>) : {}

  return {
    // A node saved by an earlier version has no effort.
    nodes: Array.isArray(t.nodes) ? t.nodes.map(node => ({ ...node, effort: typeof node.effort === 'string' ? node.effort : '' })) : [],
    rule: t.rule === 'free' ? 'free' : 'strict',
    selected: typeof t.selected === 'string' ? t.selected : null,
    chat: Array.isArray(t.chat) ? t.chat : [],
    leader: t.leader === true,
  }
}

async function saveTeam($: EngineInterface, team: Team): Promise<void> {
  await $.store.set(await teamKey($), team)
  await bump($)
}

async function pushChat($: EngineInterface, from: string, to: string, text: string, ok: boolean): Promise<void> {
  const at = await $.clock.now()
  const line: ChatLine = { at, from, to, text: text.replace(/\s+/g, ' ').slice(0, 800), ok }
  const team = await getTeam($)

  await saveTeam($, { ...team, chat: [...team.chat, line].slice(-CHAT_CAP) })
}

/** ListAgents answers text: "This session is NAME [ref] ..." and one "  NAME [ref]  ·  info" line per peer. */
function parseAgents(text: string): { self: SessionRef | null; peers: Peer[] } {
  const own = /This session is (.+?) \[([0-9a-f]{6})\]/.exec(text)
  const peers: Peer[] = []

  for (const line of text.split('\n')) {
    const found = /^\s{2,}(.+) \[([0-9a-f]{6})\]\s+·\s+(.*)$/.exec(line)

    if (found !== null) {
      peers.push({ name: (found[1] ?? '').trim(), ref: found[2] ?? '', info: found[3] ?? '' })
    }
  }

  return { self: own === null ? null : { name: (own[1] ?? '').trim(), ref: own[2] ?? '' }, peers }
}

async function refresh($: EngineInterface): Promise<void> {
  try {
    const answer = await $.tool.call({ tool: 'ListAgents' })
    const found = parseAgents(answer.text ?? '')
    const error = found.self === null ? 'Não reconheci a resposta do ListAgents.' : ''

    await setView($, was => ({ ...was, self: found.self, peers: found.peers, error, tick: was.tick + 1 }))
  } catch (fault) {
    const reason = fault instanceof Error ? fault.message : String(fault)

    await setView($, was => ({ ...was, error: `Não consegui listar as sessões: ${reason}`, tick: was.tick + 1 }))
  }
}

/** The peer sessions a recipient names: by "[ref]", by a bare ref, or by name. */
function findPeers(peers: Peer[], to: string): Peer[] {
  const bare = to.trim().replace(/^@/, '')
  const ref = /\[([0-9a-f]{6})\]\s*$/.exec(bare)?.[1] ?? (/^[0-9a-f]{6}$/.test(bare) ? bare : undefined)

  if (ref !== undefined) {
    return peers.filter(peer => peer.ref === ref)
  }

  const name = bare.toLowerCase()

  return peers.filter(peer => peer.name.toLowerCase() === name)
}

async function toggleMember($: EngineInterface, ref: string, name: string): Promise<void> {
  const cfg = await getCfg($)
  const members = { ...cfg.members }

  if (members[ref] === undefined) {
    members[ref] = name
  } else {
    delete members[ref]
  }

  await $.store.set(CFG_KEY, { ...cfg, members })
  await bump($)
}

async function setRestrict($: EngineInterface, restrict: boolean): Promise<void> {
  await $.store.set(CFG_KEY, { ...(await getCfg($)), restrict })
  await bump($)
}

function summary(cfg: Cfg): string {
  const names = Object.entries(cfg.members).map(([ref, name]) => `${name} [${ref}]`)
  const state = cfg.restrict ? 'ligada, só conversa quem está na sala' : 'desligada, todas conversam livremente'

  return `Sala ${state}. Na sala (${names.length}): ${names.length === 0 ? 'ninguém' : names.join(', ')}.`
}

function clock(at: number): string {
  return new Date(at).toTimeString().slice(0, 5)
}

/**
 * The agent type to spawn. The spawn call only takes the aliases sonnet, opus, haiku and fable, and sets no
 * effort, but an agent's definition takes an exact model id and an effort. So each model and effort gets a
 * registered type, and the spawn names that type and leaves `model` out.
 */
async function typeFor($: EngineInterface, model: string, effort: string): Promise<{ type: string; reason: string }> {
  try {
    const key = `m-${model}-${effort === '' ? 'padrao' : effort}`
    const spec = {
      name: key,
      description: `Agente da equipe (${model}${effort === '' ? '' : `, esforço ${effort}`})`,
      prompt: AGENT_PROMPT,
      model,
      ...(effort === '' ? {} : { effort }),
    }
    const made = await $.agent.register(spec)

    registered.add(key)

    return { type: made.agent, reason: '' }
  } catch (fault) {
    return { type: 'general-purpose', reason: fault instanceof Error ? fault.message : String(fault) }
  }
}

/** Makes an agent under a boss (null: the main conversation) and tells the boss about it. */
async function createAgent($: EngineInterface, parentName: string | null, d: Draft): Promise<string> {
  const team = await getTeam($)
  const parent = parentName === null ? undefined : team.nodes.find(node => node.name === parentName)
  const job = roleOf(d.role)
  const name = uniqueName(team.nodes, d.name, job.label)
  const fresh: TeamNode = { id: '', name, role: d.role, model: d.model, effort: d.effort, parent: parent?.name ?? null, task: d.task }
  const prompt = buildPrompt([...team.nodes, fresh], fresh, team.rule)
  const kind = await typeFor($, d.model, d.effort)
  const alias = MAKERS.find(maker => maker === familyOf(d.model)) ?? 'sonnet'
  // parentAgentId is documented on $.agent.spawn but missing from the declared argument type, so the
  // arguments go in through a variable, which TypeScript does not check for extra fields.
  const args = {
    prompt,
    description: `${job.label} ${name}`,
    subagentType: kind.type,
    // A registered type carries its own exact model; only the plain type needs the alias.
    model: kind.type === 'general-purpose' ? alias : undefined,
    name,
    parentAgentId: parent?.id === '' ? undefined : parent?.id,
  }
  let made = await $.agent.spawn(args)
  let why = kind.reason

  // The registered type may not be dispatchable: start the agent on the plain type rather than not at all.
  if (made.deny !== undefined && kind.type !== 'general-purpose') {
    why = made.deny
    made = await $.agent.spawn({ ...args, subagentType: 'general-purpose', model: alias })
  }

  if (made.deny !== undefined) {
    return `Não criei ${name}: ${made.deny}`
  }

  const degraded = kind.type === 'general-purpose' || why !== ''
  const latest = await getTeam($)

  await saveTeam($, { ...latest, nodes: [...latest.nodes, { ...fresh, id: made.agentId ?? '' }] })

  if (parent !== undefined && parent.id !== '') {
    try {
      await $.session.send({
        to: { agentId: parent.id },
        text: `Novo subordinado seu: ${name} (${job.label}, ${modelLabel(d.model)}). Missão: ${d.task.trim() === '' ? 'aguardar instruções' : d.task.trim()}`,
      })
    } catch {
      // The boss may be gone; the new agent still stands.
    }
  }

  const effortNote = d.effort === '' ? '' : `, esforço ${d.effort}`
  const warning = degraded
    ? ` ATENÇÃO: a versão e o esforço NÃO foram aplicados, ele rodou como ${CATALOG[alias].label} padrão. Motivo: ${why.replace(/\s+/g, ' ').slice(0, 220)}`
    : ''

  return `Criei ${name} (${job.label}, ${modelLabel(d.model)}${effortNote}) sob ${parent?.name ?? MAIN}.${warning}`
}

/** Gives an agent a new boss (null: the main conversation) and tells the agent. */
async function moveNode($: EngineInterface, name: string, bossName: string | null): Promise<string> {
  const team = await getTeam($)
  const node = findNode(team.nodes, name)
  const boss = bossName === null ? undefined : findNode(team.nodes, bossName)

  if (node === undefined) {
    return 'Não achei esse agente na equipe.'
  }

  if (bossName !== null && boss === undefined) {
    return 'Não achei esse chefe na equipe.'
  }

  if (boss !== undefined && (boss.name === node.name || descendants(team.nodes, node.name).includes(boss.name))) {
    return `${node.name} não pode ficar sob ${boss.name}: seria um ciclo.`
  }

  const was = node.parent ?? MAIN
  const now = boss?.name ?? MAIN

  await saveTeam($, { ...team, nodes: team.nodes.map(one => (one.name === node.name ? { ...one, parent: boss?.name ?? null } : one)) })

  if (node.id !== '') {
    try {
      await $.session.send({
        to: { agentId: node.id },
        text: `Mudança na hierarquia: seu novo chefe é ${now} (era ${was}). A partir de agora siga as ordens de ${now} e reporte o resultado a ${now} com SendMessage (to: "${now}").`,
      })
    } catch {
      // The agent may be gone; the tree is already right.
    }
  }

  return `${node.name} agora está sob ${now}.`
}

/** Hands the person's order to an agent: it delegates down its tree and reports to its boss. */
async function sendOrder($: EngineInterface, nodeName: string | null, text: string): Promise<string> {
  const team = await getTeam($)
  const node = nodeName === null ? undefined : findNode(team.nodes, nodeName)

  if (node === undefined) {
    return 'Selecione um agente para dar ordens.'
  }

  if (text.trim() === '') {
    return 'Escreva a ordem primeiro.'
  }

  if (node.id === '') {
    return `${node.name} não tem id registrado, crie-o de novo.`
  }

  try {
    const sent = await $.session.send({ to: { agentId: node.id }, text: buildOrder(node, text) })

    await pushChat($, 'Você', node.name, text, sent.isDelivered)

    return sent.isDelivered ? `Ordem entregue a ${node.name}. O resultado volta para ${node.parent ?? MAIN}.` : `Não entregou: ${sent.reason}`
  } catch (fault) {
    return `Não consegui enviar a ordem: ${fault instanceof Error ? fault.message : String(fault)}`
  }
}

async function senderNode($: EngineInterface, nodes: TeamNode[], agentId: string | undefined): Promise<TeamNode | undefined> {
  if (agentId === undefined) {
    return undefined
  }

  const byId = nodes.find(node => node.id === agentId)

  if (byId !== undefined) {
    return byId
  }

  const info = (await $.agent.list()).find(agent => agent.id === agentId)

  return info?.name === undefined ? undefined : findNode(nodes, info.name)
}

/** The team's own rule for a message in or out of it; undefined when the message is not the team's. */
async function guardTeam(
  $: EngineInterface,
  e: SessionSendInput,
  next: (input: SessionSendInput) => Promise<SessionSendResult>,
): Promise<SessionSendResult | undefined> {
  const team = await getTeam($)

  // The model's own sends count, and so do the sends of agents this mod spawned: the engine stamps
  // those as a plugin's. This mod's own calls (an order, a notice) carry no agent id and pass untouched.
  const isTeamAgent = e.origin?.kind === 'plugin' && e.origin.name === PLUGIN && e.agentId !== undefined

  if (team.nodes.length === 0 || (e.origin?.kind !== 'model' && !isTeamAgent)) {
    return undefined
  }

  const sender = await senderNode($, team.nodes, e.agentId)
  const target = findNode(team.nodes, e.to)
  const toMain = e.to.trim().toLowerCase() === MAIN

  if ((sender === undefined && target === undefined) || (sender !== undefined && target === undefined && !toMain)) {
    return undefined
  }

  const from = sender?.name ?? 'Principal'
  const to = target?.name ?? MAIN

  if (sender !== undefined && !canTalk(team.nodes, sender, to, team.rule)) {
    await pushChat($, from, to, e.text, false)

    return {
      isDelivered: false,
      reason: `Hierarquia da equipe: ${sender.name} não pode falar com ${to} agora. Pode falar com: ${allowedTargets(team.nodes, sender, team.rule).join(', ')}.`,
    } as const
  }

  const sent = await next(e)

  await pushChat($, from, to, e.text, sent.isDelivered)

  return sent
}

async function guardSend(
  $: EngineInterface,
  e: SessionSendInput,
  next: (input: SessionSendInput) => Promise<SessionSendResult>,
  cfg: Cfg,
): Promise<SessionSendResult> {
  // The room is about the person's sessions. ListAgents may also list the team's agents by name: leave them out.
  const teamNames = (await getTeam($)).nodes
  const sessionsOnly = (peers: Peer[]): Peer[] => peers.filter(peer => findNode(teamNames, peer.name) === undefined)
  let hits = sessionsOnly(findPeers(cache.peers, e.to))

  if (hits.length === 0 && cfg.restrict) {
    await refresh($)
    hits = sessionsOnly(findPeers(cache.peers, e.to))
  }

  if (hits.length === 0) {
    // Not a session of the person's: a subagent, a teammate, or an address the mod cannot read.
    if (cfg.restrict && /^(uds|bridge):/.test(e.to)) {
      await addLog($, 'blocked', e.to, e.text)

      return { isDelivered: false, reason: 'Sala de sessões ligada: não consigo confirmar quem é esse endereço. Peça ao usuário para ajustar o painel Sessões.' } as const
    }

    return next(e)
  }

  const who = hits.map(peer => peer.name).join(', ')

  if (cfg.restrict) {
    const self = cache.self
    const isIn = (ref: string): boolean => cfg.members[ref] !== undefined

    if (self === null || !isIn(self.ref) || !hits.every(peer => isIn(peer.ref))) {
      await addLog($, 'blocked', who, e.text)

      return {
        isDelivered: false,
        reason: `Mensagem bloqueada pela sala de sessões: esta sessão ou ${who} não está na sala. O usuário pode ajustar no painel Sessões ou com /sessoes add.`,
      } as const
    }
  }

  const sent = await next(e)

  await addLog($, sent.isDelivered ? 'out' : 'blocked', who, e.text)

  return sent
}

/** Lowercase and without accents, so "Líder", "lider" and "LIDER" are one word. */
const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()

function parseRole(word: string): Role | undefined {
  const w = plain(word)

  return ROLES.find(role => role.id === w || plain(role.label) === w)?.id
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'sessoes',
      description: 'Painel de sessões: /sessoes, /sessoes ligar|desligar, add <nome|ref>, rm <nome|ref>, limpar',
    })
    await $.command.register({
      name: 'equipe',
      description: 'Equipe de agentes: /equipe, /equipe criar Nome | função | modelo (ex.: fable 5.2 high) | chefe | escopo opcional, /equipe ordem Nome | texto, regra livre|hierarquia, remover <nome>',
    })
    void $.ui.open({ id: PANE, title: 'Sessões e equipe' })
    await refresh($)
    $.clock.every(POLL_MS, async () => {
      const agents = (await $.agent.list()).map(agent => [agent.id, String(agent.status)])
      const signature = JSON.stringify([await $.store.get(CFG_KEY), await $.store.get(LOG_KEY), await $.store.get(await teamKey($)), agents])

      if (signature !== lastSignature) {
        lastSignature = signature
        await bump($)
      }
    })

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    await refresh($)

    return next(e)
  })

  // With the leader switch on, the main conversation is told who its agents are and how to command them.
  on('prompt.compose', async ($, e, next) => {
    const done = await next(e)

    try {
      const team = await getTeam($)

      if (!team.leader || team.nodes.length === 0) {
        return done
      }

      return { sections: [...done.sections, { id: 'session-room:team', text: rosterText(team.nodes, team.rule), scope: 'session' as const }] }
    } catch {
      return done
    }
  })

  on('command.run', { command: 'sessoes' }, async ($, e) => {
    const [verb = '', ...rest] = e.args.trim().split(/\s+/)
    const target = rest.join(' ').trim().toLowerCase()
    const word = verb.toLowerCase()

    if (word === 'ligar' || word === 'desligar') {
      await setRestrict($, word === 'ligar')
    } else if (word === 'limpar') {
      await $.store.set(CFG_KEY, { restrict: false, members: {} })
      await bump($)
    } else if (word === 'add' || word === 'rm') {
      await refresh($)
      const everyone: SessionRef[] = [...(cache.self === null ? [] : [cache.self]), ...cache.peers]
      const hit = everyone.filter(one => one.ref === target || one.name.toLowerCase().includes(target))

      if (target === '' || hit.length !== 1) {
        return { text: hit.length > 1 ? 'Mais de uma sessão bate com esse nome, use o código entre colchetes.' : 'Não achei essa sessão. Use o nome ou o código entre colchetes.' }
      }

      const one = hit[0] as SessionRef
      const cfg = await getCfg($)
      const members = { ...cfg.members }

      if (word === 'add') {
        members[one.ref] = one.name
      } else {
        delete members[one.ref]
      }

      await $.store.set(CFG_KEY, { ...cfg, members })
      await bump($)
    } else {
      tab = 'sessions'
      await $.ui.open({ id: PANE, title: 'Sessões e equipe' })
      await refresh($)
    }

    return { text: summary(await getCfg($)) }
  })

  on('command.run', { command: 'equipe' }, async ($, e) => {
    const team = await getTeam($)
    const [verb = '', ...rest] = e.args.trim().split(/\s+/)
    const word = verb.toLowerCase()

    if (word === 'regra') {
      const choice = (rest[0] ?? '').toLowerCase()
      const rule: Rule | undefined = choice === 'livre' ? 'free' : choice === 'hierarquia' ? 'strict' : undefined

      if (rule === undefined) {
        return { text: 'Use: /equipe regra livre ou /equipe regra hierarquia.' }
      }

      await saveTeam($, { ...team, rule })

      return { text: `Regra da equipe: ${rule === 'free' ? 'livre, qualquer um fala com qualquer um' : 'hierarquia, só chefe e subordinados'}.` }
    }

    if (word === 'info') {
      let version = 'desconhecida'

      try {
        const manifest = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)) as { version?: string }

        version = manifest.version ?? version
      } catch {
        // No manifest to read here: the version stays unknown.
      }

      return {
        text: `session-room ${version}. Painel desenhado em: ${seen.surface === '' ? 'ainda não desenhado' : seen.surface}. Robôs: ${seen.robots ? 'sim' : 'não, só o rosto em texto'}. Aba: ${tab === 'team' ? 'Equipe' : 'Sessões'}. Agentes: ${team.nodes.length}. Esta sessão lidera: ${team.leader ? 'sim' : 'não'}.`,
      }
    }

    if (word === 'lider') {
      const choice = (rest[0] ?? '').toLowerCase()

      if (choice !== 'ligar' && choice !== 'desligar') {
        return { text: `Esta sessão ${team.leader ? 'lidera' : 'não lidera'} a equipe. Use /equipe lider ligar ou /equipe lider desligar.` }
      }

      await saveTeam($, { ...team, leader: choice === 'ligar' })

      return { text: choice === 'ligar' ? 'Esta sessão agora lidera a equipe: ela passa a saber quem são os agentes e como comandá-los (vale a partir da próxima mensagem).' : 'Esta sessão deixou de liderar a equipe.' }
    }

    if (word === 'mover') {
      const [who = '', boss = ''] = e.args.slice(verb.length).split('|').map(part => part.trim())

      return { text: await moveNode($, who, boss === '' ? null : boss) }
    }

    if (word === 'ordem') {
      const [who = '', ...said] = e.args.slice(verb.length).split('|').map(part => part.trim())

      return { text: await sendOrder($, findNode(team.nodes, who)?.name ?? null, said.join('|')) }
    }

    if (word === 'remover') {
      const name = rest.join(' ')

      if (findNode(team.nodes, name) === undefined) {
        return { text: 'Não achei esse agente na equipe.' }
      }

      const left = removeSubtree(team.nodes, findNode(team.nodes, name)?.name ?? name)

      await saveTeam($, { ...team, nodes: left, selected: team.selected !== null && left.some(node => node.name === team.selected) ? team.selected : null })

      return { text: `Removi ${name} e quem estava sob ele do organograma.\n${treeText(left)}` }
    }

    if (word === 'criar') {
      const [name = '', roleWord = '', modelWord = '', bossWord = '', ...task] = e.args
        .slice(verb.length)
        .split('|')
        .map(part => part.trim())
      const role = roleWord === '' ? 'research' : parseRole(roleWord)

      if (role === undefined) {
        return { text: `Função desconhecida. Use: ${ROLES.map(job => job.label.toLowerCase()).join(', ')}.` }
      }

      const chosen = modelWord === '' ? { id: 'claude-sonnet-5-5', effort: '' } : parseModel(modelWord)

      if (chosen === undefined) {
        return { text: `Modelo desconhecido. Exemplos: "fable 5.2 high", "opus", "sonnet 5", "haiku". Famílias: ${MAKERS.map(maker => `${CATALOG[maker].label} ${CATALOG[maker].versions.map(version => version.label).join('/')}`).join(', ')}. Esforço: ${EFFORTS.join(', ')}.` }
      }

      const boss = bossWord === '' ? null : findNode(team.nodes, bossWord)

      if (bossWord !== '' && boss === undefined) {
        return { text: 'Não achei esse chefe na equipe.' }
      }

      const made = await createAgent($, boss?.name ?? null, { name, role, model: chosen.id, effort: chosen.effort, task: task.join('|') })

      return { text: `${made}\n${treeText((await getTeam($)).nodes)}` }
    }

    tab = 'team'
    await $.ui.open({ id: PANE, title: 'Sessões e equipe' })

    return { text: `Regra: ${team.rule === 'free' ? 'livre' : 'hierarquia'}.\n${treeText(team.nodes)}` }
  })

  on('session.send', async ($, e, next) => {
    const cfg = await getCfg($)

    try {
      const teamed = await guardTeam($, e, next)

      if (teamed !== undefined) {
        return teamed
      }

      return await guardSend($, e, next, cfg)
    } catch (fault) {
      // A failed check must not open a closed room: with the room on, an error refuses.
      if (cfg.restrict) {
        const reason = fault instanceof Error ? fault.message : String(fault)

        return { isDelivered: false, reason: `Sala de sessões ligada: não consegui verificar o destino (${reason}).` } as const
      }

      return next(e)
    }
  })

  on('session.receive', async ($, e, next) => {
    if (e.origin?.kind === 'peer' || e.origin?.kind === 'peer-send-message') {
      const from = /from[=:]\s*"?([^"\n>\]]{1,40})/.exec(e.text)?.[1]?.trim() ?? 'outra sessão'

      await addLog($, 'in', from, e.text)
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button, Input, Select } = ui
    // Only the surfaces that draw vectors (desktop, editor, phone) carry Svg.
    const Svg = 'Svg' in ui ? ui.Svg : undefined
    seen = { surface: e.surface, robots: Svg !== undefined }
    const current = await read($, view)
    const cfg = await getCfg($)
    const team = await getTeam($)
    const agents = await $.agent.list()
    const log = (await getLog($)).slice(-SHOWN).reverse()
    const isIn = (ref: string): boolean => cfg.members[ref] !== undefined
    const statusOf = (id: string): string => {
      const status = String(agents.find(agent => agent.id === id)?.status ?? 'gone')

      return status === 'running' ? '● trabalhando' : status === 'idle' || status === 'waiting' ? '○ aguardando' : status === 'completed' ? '✓ terminou' : status === 'failed' ? '✗ falhou' : '· fora'
    }
    const face = (model: string, role: string) => {
      const look = avatarOf(model, role)

      return (
        <Text backgroundColor={look.tint} color="#ffffff" weight="bold">
          {` ${look.face} `}
        </Text>
      )
    }
    const family = familyOf(draft.model)
    const draftMaker: Maker = MAKERS.find(maker => maker === family) ?? 'sonnet'
    const stateOf = (id: string): RobotState => {
      const status = String(agents.find(agent => agent.id === id)?.status ?? 'gone')

      return status === 'running' ? 'running' : status === 'idle' || status === 'waiting' ? 'idle' : status === 'gone' ? 'gone' : 'done'
    }
    // The robot where the surface draws vectors (desktop, editor, phone); the text face in a terminal.
    const sprite = (model: string, role: string, state: RobotState, scale: number) =>
      Svg === undefined ? (
        face(model, role)
      ) : (
        <Svg source={robotSvg(model, role, state, scale)} alt={`${roleOf(role).label} ${model}`} width={GRID_W * scale} height={GRID_H * scale} />
      )
    const create = async (): Promise<void> => {
      note = await createAgent($, team.selected, draft)
      draft = { ...draft, name: '', task: '' }
      await bump($)
    }
    const sessionRow = (one: SessionRef, info: string) => (
      <Box key={one.ref}>
        <Text>
          {isIn(one.ref) ? '● ' : '○ '}
          {one.name} [{one.ref}] {info}
        </Text>
        <Button
          key={`toggle-${one.ref}`}
          label={isIn(one.ref) ? 'Remover' : 'Adicionar'}
          onPress={() => toggleMember($, one.ref, one.name)}
        />
      </Box>
    )
    const tabs = (
      <Box gap="xs">
        <Button key="tab-team" label="Equipe" variant={tab === 'team' ? 'primary' : 'secondary'} hotkey="e" onPress={() => { tab = 'team'; return bump($) }} />
        <Button key="tab-sessions" label="Sessões" variant={tab === 'sessions' ? 'primary' : 'secondary'} hotkey="t" onPress={() => { tab = 'sessions'; return bump($) }} />
      </Box>
    )
    // The selected row gets a rounded border in the theme's accent, which reads in light and dark alike.
    const rowStyle = (isSelected: boolean) => (isSelected ? { borderStyle: 'round', borderColor: 'suggestion' } : {})
    const section = (title: string, children: typeof tabs) => (
      <Box flexDirection="column" gap="xs" borderStyle="round" borderColor="promptBorder" paddingX="sm" paddingY="xs">
        <Text weight="semibold" size="caption" dimColor>{title}</Text>
        {children}
      </Box>
    )

    if (tab === 'sessions') {
      return (
        <Box flexDirection="column" gap={1}>
          {tabs}
          {section(
            'Sala',
            <Box flexDirection="column" gap="xs">
              <Text>{cfg.restrict ? '● Ligada: só conversa quem está na sala.' : '○ Desligada: todas conversam livremente.'}</Text>
              <Box gap="xs">
                <Button key="restrict" label={cfg.restrict ? 'Desligar sala' : 'Ligar sala'} hotkey="s" onPress={() => setRestrict($, !cfg.restrict)} />
                <Button key="refresh" label="Atualizar" hotkey="r" onPress={() => refresh($)} />
              </Box>
              {current.error !== '' && <Text dimColor>{current.error}</Text>}
            </Box>,
          )}
          {section(
            'Esta sessão',
            current.self === null ? <Text dimColor>Ainda não identificada.</Text> : sessionRow(current.self, ''),
          )}
          {section(
            `Outras sessões (${current.peers.length})`,
            <Box flexDirection="column" gap="xs">
              {current.peers.length === 0 && <Text dimColor>Nenhuma outra sessão alcançável.</Text>}
              {current.peers.map(peer => sessionRow(peer, `· ${peer.info.split('  ·  ')[0] ?? ''}`))}
            </Box>,
          )}
          {section(
            'Atividade',
            <Box flexDirection="column" gap="xs">
              {log.length === 0 && <Text dimColor>Nada ainda.</Text>}
              {log.map(entry => (
                <Text dimColor={entry.kind === 'in'}>
                  {clock(entry.at)} {entry.kind === 'out' ? 'enviou para' : entry.kind === 'in' ? 'recebeu de' : 'bloqueou para'} {entry.who}: {entry.text}
                </Text>
              ))}
            </Box>,
          )}
        </Box>
      )
    }

    const nodeByName = (name: string): TeamNode | undefined => findNode(team.nodes, name)
    const bossLabel = team.selected === null ? 'Principal (você)' : team.selected
    const selected = team.selected === null ? undefined : nodeByName(team.selected)
    const reports = team.chat.filter(line => line.to === MAIN && line.ok && line.from !== 'Principal').slice(-REPORTS_SHOWN).reverse()
    const sendOrderFromPane = async (): Promise<void> => {
      note = await sendOrder($, team.selected, order)
      order = ''
      await bump($)
    }
    const chatRow = (line: ChatLine, max: number, dim: boolean, arrow: boolean) => {
      const sender = nodeByName(line.from)
      const text = line.text.length > max ? `${line.text.slice(0, max)}…` : line.text

      return (
        <Box key={`${line.at}-${line.from}-${line.to}`}>
          {sender === undefined ? <Text>{' ☺ '}</Text> : sprite(sender.model, sender.role, stateOf(sender.id), SMALL)}
          <Text dimColor={dim}>
            {' '}
            {clock(line.at)} {line.from}
            {arrow ? ` → ${line.to}${line.ok ? '' : ' (bloqueada)'}` : ''}: {text}
          </Text>
        </Box>
      )
    }
    const chat = team.chat.slice(-CHAT_SHOWN).reverse()

    return (
      <Box flexDirection="column" gap={1}>
        {tabs}
        {section(
          'Regras',
          <Box flexDirection="column" gap="xs">
            <Select
              key="rule"
              label="Conversa"
              options={[
                { value: 'strict', label: 'Hierarquia' },
                { value: 'free', label: 'Livre' },
              ]}
              value={team.rule}
              onSelect={value => saveTeam($, { ...team, rule: value === 'free' ? 'free' : 'strict' })}
            />
            <Text dimColor>{team.rule === 'strict' ? 'Só o chefe e os subordinados conversam.' : 'Qualquer agente fala com qualquer um.'}</Text>
            <Box gap="xs">
              <Button
                key="leader"
                label={team.leader ? 'Líder: ligado' : 'Líder: desligado'}
                variant={team.leader ? 'primary' : 'secondary'}
                hotkey="l"
                onPress={() => saveTeam($, { ...team, leader: !team.leader })}
              />
              <Text dimColor>{team.leader ? 'Esta sessão conhece os agentes e delega.' : 'Ligue para esta sessão liderar os agentes.'}</Text>
            </Box>
          </Box>,
        )}
        {section(
          `Equipe (${team.nodes.length})`,
          <Box flexDirection="column" gap="xs">
            <Box key="root" gap="xs" alignItems="center" flexWrap="wrap" paddingX="xs" {...rowStyle(team.selected === null)}>
              <Text weight={team.selected === null ? 'semibold' : 'regular'}>{team.leader ? 'Esta sessão (líder)' : 'Principal (você)'}</Text>
              {team.selected !== null && <Button key="pick-root" label="Selecionar" variant="secondary" onPress={() => saveTeam($, { ...team, selected: null })} />}
            </Box>
            {team.nodes.length === 0 && <Text dimColor>Nenhum agente ainda. Use Novo agente.</Text>}
            {flatten(team.nodes).map(({ node, depth }) => {
              const isSelected = team.selected === node.name

              return (
                <Box key={node.name} gap="xs" alignItems="center" flexWrap="wrap" paddingX="xs" paddingLeft={depth === 0 ? 'xs' : depth * 3} {...rowStyle(isSelected)}>
                  {sprite(node.model, node.role, stateOf(node.id), BIG)}
                  <Box flexDirection="column" flexGrow={1}>
                    <Text weight="semibold">
                      {avatarOf(node.model, node.role).badge} {node.name}
                    </Text>
                    <Text dimColor>
                      {roleOf(node.role).label} · {modelLabel(node.model)}{node.effort === '' ? '' : ` ${node.effort}`} · {statusOf(node.id)}
                    </Text>
                  </Box>
                  {!isSelected && <Button key={`pick-${node.name}`} label="Selecionar" variant="secondary" onPress={() => saveTeam($, { ...team, selected: node.name })} />}
                  {isSelected && node.parent !== null && <Button key={`up-${node.name}`} label="Passar ao líder" variant="secondary" onPress={() => moveNode($, node.name, null)} />}
                  {isSelected && (
                    <Button
                      key={`drop-${node.name}`}
                      label="Remover"
                      variant="secondary"
                      onPress={() => saveTeam($, { ...team, nodes: removeSubtree(team.nodes, node.name), selected: team.selected === node.name ? null : team.selected })}
                    />
                  )}
                </Box>
              )
            })}
          </Box>,
        )}
        {section(
          selected === undefined ? 'Ordem' : `Ordem para ${selected.name}`,
          <Box flexDirection="column" gap="xs">
            <Input
              key="order"
              placeholder={selected === undefined ? 'selecione um agente' : 'o que ele deve fazer'}
              value={order}
              onInput={value => { order = value }}
              onSubmit={value => { order = value; return sendOrderFromPane() }}
            />
            <Box>
              <Button key="send-order" label="Enviar ordem" variant="primary" hotkey="o" onPress={() => sendOrderFromPane()} />
            </Box>
            {note !== '' && !creating && <Text dimColor>{note}</Text>}
          </Box>,
        )}
        {section(
          'Resultados',
          <Box flexDirection="column" gap="xs">
            {reports.length === 0 && <Text dimColor>Nenhum relatório ainda.</Text>}
            {reports.map(line => chatRow(line, REPORT_CHARS, false, false))}
          </Box>,
        )}
        {section(
          'Novo agente',
          <Box flexDirection="column" gap="xs">
            <Box>
              <Button
                key="toggle-create"
                label={creating ? 'Fechar' : 'Novo agente'}
                variant={creating ? 'secondary' : 'primary'}
                hotkey="n"
                onPress={() => { creating = !creating; return bump($) }}
              />
            </Box>
            {creating && (
              <Box flexDirection="column" gap="xs">
                <Text dimColor>Será criado sob: {bossLabel}</Text>
                <Input key="draft-name" label="Nome" placeholder="opcional" value={draft.name} onInput={value => { draft = { ...draft, name: value } }} onSubmit={value => { draft = { ...draft, name: value } }} />
                <Select
                  key="draft-role"
                  label="Função"
                  options={ROLES.map(job => ({ value: job.id, label: `${job.badge} ${job.label}` }))}
                  value={draft.role}
                  onSelect={value => { draft = { ...draft, role: parseRole(value) ?? 'research' }; return bump($) }}
                />
                <Select
                  key="draft-maker"
                  label="Modelo"
                  options={MAKERS.map(maker => ({ value: maker, label: CATALOG[maker].label }))}
                  value={draftMaker}
                  onSelect={value => {
                    const picked = MAKERS.find(maker => maker === value) ?? 'sonnet'

                    draft = { ...draft, model: (CATALOG[picked].versions[0] as { id: string }).id }

                    return bump($)
                  }}
                />
                <Select
                  key="draft-version"
                  label="Versão"
                  options={CATALOG[draftMaker].versions.map(version => ({ value: version.id, label: version.label }))}
                  value={draft.model}
                  onSelect={value => { draft = { ...draft, model: value }; return bump($) }}
                />
                <Select
                  key="draft-effort"
                  label="Esforço"
                  options={[{ value: 'default', label: 'Padrão do modelo' }, ...EFFORTS.map(effort => ({ value: effort, label: effort }))]}
                  value={draft.effort === '' ? 'default' : draft.effort}
                  onSelect={value => { draft = { ...draft, effort: value === 'default' ? '' : value }; return bump($) }}
                />
                <Input key="draft-task" label="Escopo" placeholder="opcional, vazio: segue as ordens do chefe" value={draft.task} onInput={value => { draft = { ...draft, task: value } }} onSubmit={value => { draft = { ...draft, task: value }; return create() }} />
                <Box>
                  <Button key="create" label="Criar agente" variant="primary" hotkey="c" onPress={() => create()} />
                </Box>
              </Box>
            )}
            {creating && note !== '' && <Text dimColor>{note}</Text>}
          </Box>,
        )}
        {section(
          'Conversa da equipe',
          <Box flexDirection="column" gap="xs">
            {chat.length === 0 && <Text dimColor>Nenhuma mensagem entre agentes ainda.</Text>}
            {chat.map(line => chatRow(line, CHAT_CHARS, !line.ok, true))}
          </Box>,
        )}
      </Box>
    )
  })
}
