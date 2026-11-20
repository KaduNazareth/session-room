import type { Rule, TeamNode } from '../types'

import { modelLabel, roleOf } from './avatar'

/** What SendMessage calls the main conversation. */
export const MAIN = 'main'

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

export function findNode(nodes: TeamNode[], to: string): TeamNode | undefined {
  const name = to.trim().replace(/^@/, '')

  return nodes.find(node => same(node.name, name) || node.id === name)
}

export function childrenOf(nodes: TeamNode[], name: string): TeamNode[] {
  return nodes.filter(node => node.parent !== null && same(node.parent, name))
}

export function bossOf(node: TeamNode): string {
  return node.parent ?? MAIN
}

/**
 * Claude Code takes an agent name that starts with a letter or digit and holds only letters, digits,
 * "_" and "-", up to 64 characters. "Força 1" becomes "Forca-1"; nothing usable left becomes "".
 */
export function cleanName(raw: string): string {
  const plain = raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .replace(/^[^A-Za-z0-9]+/, '')

  return plain.slice(0, 64)
}

export function uniqueName(nodes: TeamNode[], wanted: string, fallback: string): string {
  const base = cleanName(wanted) === '' ? cleanName(fallback) || 'Agente' : cleanName(wanted)
  let name = base
  let n = 2

  while (nodes.some(node => same(node.name, name)) || same(name, MAIN)) {
    name = `${base.slice(0, 60)}-${n}`
    n += 1
  }

  return name
}

/** The tree in reading order, each node with its depth. */
export function flatten(nodes: TeamNode[]): { node: TeamNode; depth: number }[] {
  const out: { node: TeamNode; depth: number }[] = []
  const walk = (parent: string | null, depth: number, seen: Set<string>): void => {
    const level = parent === null ? nodes.filter(node => node.parent === null) : childrenOf(nodes, parent)

    for (const node of level) {
      if (seen.has(node.name)) continue
      seen.add(node.name)
      out.push({ node, depth })
      walk(node.name, depth + 1, seen)
    }
  }

  walk(null, 0, new Set())

  return out
}

export function removeSubtree(nodes: TeamNode[], name: string): TeamNode[] {
  const gone = new Set<string>([name.toLowerCase()])
  let grew = true

  while (grew) {
    grew = false

    for (const node of nodes) {
      if (node.parent !== null && gone.has(node.parent.toLowerCase()) && !gone.has(node.name.toLowerCase())) {
        gone.add(node.name.toLowerCase())
        grew = true
      }
    }
  }

  return nodes.filter(node => !gone.has(node.name.toLowerCase()))
}

/** Who a node may message under the rule, by name; MAIN is the main conversation. */
export function allowedTargets(nodes: TeamNode[], from: TeamNode, rule: Rule): string[] {
  if (rule === 'free') {
    return [MAIN, ...nodes.filter(node => node.name !== from.name).map(node => node.name)]
  }

  return [bossOf(from), ...childrenOf(nodes, from.name).map(node => node.name)]
}

export function canTalk(nodes: TeamNode[], from: TeamNode, toName: string, rule: Rule): boolean {
  return allowedTargets(nodes, from, rule).some(name => same(name, toName))
}

export function buildPrompt(nodes: TeamNode[], node: TeamNode, rule: Rule): string {
  const job = roleOf(node.role)
  const kids = childrenOf(nodes, node.name).map(kid => kid.name)
  const rules =
    rule === 'strict'
      ? 'Fale só com seu chefe e com seus subordinados.'
      : 'Você pode falar com qualquer agente da equipe e com o main.'

  return [
    `Você é ${node.name}, ${job.label} de uma equipe de agentes.`,
    job.brief,
    `Seu chefe: ${bossOf(node)}. Seus subordinados: ${kids.length === 0 ? 'nenhum por enquanto' : kids.join(', ')}.`,
    rules,
    `Você segue as ordens do seu chefe. Se tiver subordinados, delegue partes a eles com SendMessage e junte os resultados antes de reportar. Ao concluir uma ordem, reporte o resultado completo a ${bossOf(node)} com SendMessage.`,
    `Para falar com alguém, use a ferramenta SendMessage com o nome exato dele (o main se chama "${MAIN}"). Mensagens de conversa curtas, até 5 linhas; o relatório final pode ser mais longo.`,
    node.task.trim() === ''
      ? 'Sem escopo fixo: seu trabalho é o que seu chefe ordenar. Aguarde ordens.'
      : `Escopo fixo: ${node.task.trim()}. Dentro dele, siga as ordens do seu chefe.`,
  ].join('\n')
}

/** An order from the person, handed to an agent by the pane. The reply goes to the agent's boss. */
export function buildOrder(node: TeamNode, text: string): string {
  const boss = bossOf(node)

  return [
    `Ordem do usuário, repassada pelo painel: ${text.trim()}`,
    `Cumpra. Se tiver subordinados, delegue partes com SendMessage e junte os resultados. Ao terminar, reporte o resultado completo a ${boss} com SendMessage (to: "${boss}").`,
  ].join('\n')
}

/** The names under a node, at any depth. */
export function descendants(nodes: TeamNode[], name: string): string[] {
  const left = new Set(removeSubtree(nodes, name).map(node => node.name))

  return nodes.filter(node => !left.has(node.name)).map(node => node.name).filter(one => !same(one, name))
}

/**
 * What the main conversation reads when it leads the team: who the agents are and how to command them.
 * No status in it, since a line that changes every turn would void the prompt cache each time.
 */
export function rosterText(nodes: TeamNode[], rule: Rule): string {
  const lines = flatten(nodes).map(({ node, depth }) => {
    const effort = node.effort === '' ? '' : `, esforço ${node.effort}`
    const scope = node.task.trim() === '' ? '' : `, escopo fixo: ${node.task.trim()}`
    const under = node.parent === null ? '' : ` (sob ${node.parent})`

    return `${'  '.repeat(depth)}- ${node.name}: ${roleOf(node.role).label}, ${modelLabel(node.model)}${effort}${scope}${under}`
  })

  return [
    'EQUIPE DESTA SESSÃO (painel session-room). Vale só se você for a conversa principal ("main") e nunca para um subagente.',
    'O usuário colocou os agentes abaixo sob o seu comando: você é a líder. Cada um já existe e você o aciona com a ferramenta SendMessage (to: o nome exato).',
    ...lines,
    rule === 'strict'
      ? 'Regra de conversa: hierarquia. Os agentes falam só com o chefe e com os subordinados; você fala com qualquer um.'
      : 'Regra de conversa: livre.',
    'Como liderar: quando o pedido do usuário puder ser dividido, delegue as partes aos agentes mais adequados pela função e pelo modelo, com a tarefa completa e o formato de resposta esperado. Eles reportam a você com SendMessage (to: "main"). Confira o que reportarem antes de aceitar, junte os resultados e entregue ao usuário dizendo o que cada um fez. Não invente resultado de agente. Se a tarefa for simples, resolva direto: cada agente gasta tokens do usuário, então só acione quando ajudar.',
  ].join('\n')
}

export function treeText(nodes: TeamNode[]): string {
  if (nodes.length === 0) return 'Equipe vazia.'

  return flatten(nodes)
    .map(({ node, depth }) => `${'  '.repeat(depth)}${node.name} (${roleOf(node.role).label}, ${modelLabel(node.model)}${node.effort === '' ? '' : `, esforço ${node.effort}`})`)
    .join('\n')
}
