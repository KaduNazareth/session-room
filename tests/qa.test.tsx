import { expect, mock, test } from 'claude-code/testing'

const LIST = `This session is Principal [b56f8a] and the name other sessions use to message it.

Peer sessions (2):
  Sessao Alfa [a7cb36]  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 1m ago
  Sessao Beta [dc3af4]  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 34m ago`

const node = (name: string, parent: string | null, role = 'build', model = 'claude-sonnet-5-5', effort = '') => ({
  id: `id-${name}`,
  name,
  role,
  model,
  effort,
  parent,
  task: '',
})

type Sent = { to: string; text: string }

function world($: any, on: any, entries: Record<string, unknown> = {}, denyTyped = false) {
  mock.clock(on, { now: 1_700_000_000_000 })
  const db = new Map<string, unknown>(Object.entries(entries))
  DB = db
  on('store.get', (_: any, e: any) => ({ value: db.get(e.key) }))
  on('store.set', (_: any, e: any) => { db.set(e.key, e.value); return { value: undefined } })
  on('store.delete', (_: any, e: any) => { db.delete(e.key); return { value: undefined } })
  on('store.keys', () => ({ value: [...db.keys()] }))
  const spawned: any[] = []
  const registered: any[] = []
  const sent: Sent[] = []
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sid' }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.call', () => ({ result: {}, text: LIST }))
  on('agent.list', () => ({ value: [] }))
  on('agent.register', (_: any, e: any) => {
    registered.push(e)
    return { value: { agent: `session-room:${e.name}` } }
  })
  on('agent.spawn', (_: any, e: any) => {
    spawned.push(e)
    if (denyTyped && String(e.subagent_type).startsWith('session-room:')) return { deny: 'tipo desconhecido' }
    return { agentId: `id-${e.name}`, model: e.model ?? 'x' }
  })
  on('session.send', (_: any, e: any) => {
    sent.push({ to: e.to, text: e.text })
    return { isDelivered: true }
  })
  return { spawned, registered, sent, db }
}

const run = ($: any, args: string, command = 'equipe') => $.command.run({ command, args })
let DB: Map<string, unknown> = new Map()
const team = async (_: any) => DB.get('team:sid') as any
const PM = { model: 'm', promptModel: 'm', surfaces: [], tools: [], outputStyle: null, traits: [] } as any
const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

test('criar: nome limpo, versao exata e esforco viram um tipo registrado', async ($, on) => {
  const w = world($, on)
  DB = w.db
  await $.session.start(START)
  const r = await run($, 'criar Força 1 | líder | fable 5.2 high | | coordenar o trabalho')
  expect(r.text).toContain('Criei Forca-1')
  expect(r.text).toContain('Fable 5.2')
  expect(r.text).toContain('esforço high')
  expect(w.registered[0].model).toBe('claude-fable-5-2')
  expect(w.registered[0].effort).toBe('high')
  expect(w.spawned[0].subagent_type).toBe('session-room:m-claude-fable-5-2-high')
  expect(w.spawned[0].name).toBe('Forca-1')
  expect(w.spawned[0].model).toBeUndefined()
  expect(w.spawned[0].prompt).toContain('Escopo fixo: coordenar o trabalho')
  expect((await team($)).nodes[0].model).toBe('claude-fable-5-2')
})

test('criar: esforco padrao nao manda effort, nome vazio vira a funcao sem acento, repetido ganha sufixo', async ($, on) => {
  const w = world($, on)
  DB = w.db
  await $.session.start(START)
  await run($, 'criar | líder | opus 5.5')
  await run($, 'criar | líder | opus 5.5')
  expect(w.registered[0].effort).toBeUndefined()
  expect(w.registered[0].model).toBe('claude-opus-5-5')
  expect((await team($)).nodes.map((n: any) => n.name)).toEqual(['Lider', 'Lider-2'])
  expect(w.spawned[0].prompt).toContain('Sem escopo fixo')
})

test('criar: modelo ou versao que nao existe nao cria nada', async ($, on) => {
  const w = world($, on)
  DB = w.db
  await $.session.start(START)
  expect((await run($, 'criar A | lider | opus 5.2')).text).toContain('Modelo desconhecido')
  expect((await run($, 'criar A | lider | haiku 5.0')).text).toContain('Modelo desconhecido')
  expect((await run($, 'criar A | chefao | sonnet')).text).toContain('Função desconhecida')
  expect(w.spawned.length).toBe(0)
})

test('criar sob um chefe: pai gravado, parentAgentId e aviso ao chefe', async ($, on) => {
  const w = world($, on, { 'team:sid': { nodes: [node('Chefe', null, 'lead')], rule: 'strict', selected: null, chat: [], leader: false } })
  await $.session.start(START)
  const r = await run($, 'criar Ana | pesquisador | haiku | Chefe | ler')
  expect(r.text).toContain('sob Chefe')
  expect((await team($)).nodes.find((n: any) => n.name === 'Ana').parent).toBe('Chefe')
  expect(w.sent.some(s => s.text.includes('Novo subordinado seu: Ana'))).toBe(true)
  expect((await run($, 'criar B | build | haiku | Fantasma')).text).toContain('Não achei esse chefe')
})

test('se o tipo registrado for recusado, cai no tipo comum e AVISA', async ($, on) => {
  world($, on, {}, true)
  await $.session.start(START)
  const r = await run($, 'criar X | build | sonnet 5.5 high')
  expect(r.text).toContain('NÃO foram aplicados')
  expect(r.text).toContain('tipo desconhecido')
})

test('regra, lider, mover (com ciclo), ordem e remover', async ($, on) => {
  const w = world($, on, {
    'team:sid': { nodes: [node('A', null, 'lead'), node('B', 'A'), node('C', 'B')], rule: 'strict', selected: null, chat: [], leader: false },
  })
  await $.session.start(START)
  expect((await run($, 'regra livre')).text).toContain('livre')
  expect((await team($)).rule).toBe('free')
  expect((await run($, 'regra hierarquia')).text).toContain('hierarquia')
  expect((await run($, 'regra xyz')).text).toContain('Use:')
  await run($, 'lider ligar')
  expect((await team($)).leader).toBe(true)
  await run($, 'lider desligar')
  expect((await team($)).leader).toBe(false)
  expect((await run($, 'mover A | C')).text).toContain('ciclo')
  expect((await run($, 'mover A | A')).text).toContain('ciclo')
  expect((await run($, 'mover C |')).text).toBe('C agora está sob main.')
  expect((await team($)).nodes.find((n: any) => n.name === 'C').parent).toBe(null)
  expect(w.sent.some(s => s.text.includes('seu novo chefe é main'))).toBe(true)
  expect((await run($, 'ordem B | faça X')).text).toContain('Ordem entregue a B')
  expect(w.sent.at(-1)?.text).toContain('Ordem do usuário')
  expect(w.sent.at(-1)?.text).toContain('reporte o resultado completo a A')
  expect((await team($)).chat.at(-1).from).toBe('Você')
  expect((await run($, 'ordem Fantasma | faça X')).text).toContain('Selecione um agente')
  expect((await run($, 'ordem B |   ')).text).toContain('Escreva a ordem')
  await run($, 'remover A')
  expect((await team($)).nodes.map((n: any) => n.name)).toEqual(['C'])
})

test('/sessoes: sala, add, rm, ligar, desligar e limpar', async ($, on) => {
  world($, on)
  await $.session.start(START)
  const cfg = async () => DB.get('cfg') as any
  await (await run($, 'add beta', 'sessoes')).text
  expect((await cfg()).members.dc3af4).toBe('Sessao Beta')
  await run($, 'add principal', 'sessoes')
  expect(Object.keys((await cfg()).members).sort()).toEqual(['b56f8a', 'dc3af4'])
  await run($, 'rm beta', 'sessoes')
  expect(Object.keys((await cfg()).members)).toEqual(['b56f8a'])
  await run($, 'ligar', 'sessoes')
  expect((await cfg()).restrict).toBe(true)
  expect((await run($, 'add zzz', 'sessoes')).text).toContain('Não achei')
  await run($, 'desligar', 'sessoes')
  expect((await cfg()).restrict).toBe(false)
  await run($, 'limpar', 'sessoes')
  expect((await cfg()).members).toEqual({})
})

test('envio: a sala barra quem esta fora, libera quem esta dentro', async ($, on) => {
  const w = world($, on, { cfg: { restrict: true, members: { b56f8a: 'Principal', a7cb36: 'Sessao Alfa' } } })
  await $.session.start(START)
  const fora = await ($ as any).session.send({ to: 'Sessao Beta', text: 'oi' })
  expect(fora.isDelivered).toBe(false)
  expect(fora.reason).toContain('não está na sala')
  const dentro = await ($ as any).session.send({ to: 'Sessao Alfa', text: 'oi' })
  expect(dentro.isDelivered).toBe(true)
  expect(w.sent.map(s => s.to)).toEqual(['Sessao Alfa'])
  expect((DB.get('talk:sid') as any[]).map(l => l.state)).toEqual(['blocked', 'sent'])
})

test('envio: agente da equipe com nome igual ao de uma sessao nao e tratado como sessao', async ($, on) => {
  const w = world($, on, {
    cfg: { restrict: true, members: {} },
    'team:sid': { nodes: [node('Sessao Beta', null)], rule: 'strict', selected: null, chat: [], leader: false },
  })
  await $.session.start(START)
  const r = await ($ as any).session.send({ to: 'Sessao Beta', text: 'oi' })
  expect(r.isDelivered).toBe(true)
  expect(w.sent.length).toBe(1)
})

test('prompt do lider: so aparece com a chave ligada e com agentes', async ($, on) => {
  const base = { nodes: [node('Ana', null, 'research', 'claude-opus-5-5', 'high'), node('Beto', 'Ana')], rule: 'strict', selected: null, chat: [] }
  world($, on, { 'team:sid': { ...base, leader: true } })
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'base', scope: 'shared' }] }))
  await $.session.start(START)
  const ligado = await $.prompt.compose(PM)
  const sec = ligado.sections.find((s: any) => s.id === 'session-room:team')
  expect(sec?.text).toContain('Ana: Pesquisador, Opus 5.5, esforço high')
  expect(sec?.text).toContain('- Beto')
  expect(sec?.scope).toBe('session')
  expect(sec?.text).not.toMatch(/trabalhando|aguardando/)
  await run($, 'lider desligar')
  expect((await $.prompt.compose(PM)).sections.some((s: any) => s.id === 'session-room:team')).toBe(false)
  await run($, 'remover Ana')
  await run($, 'lider ligar')
  expect((await $.prompt.compose(PM)).sections.some((s: any) => s.id === 'session-room:team')).toBe(false)
})

test('/equipe info: diz a superficie, os robos e a aba', async ($, on) => {
  world($, on)
  await $.session.start(START)
  const antes = await run($, 'info')
  expect(antes.text).toContain('session-room')
  expect(antes.text).toContain('ainda não desenhado')
  const ui = await $.ui.mount({
    plugin: 'session-room',
    component: 'Pane',
    requestId: 'session-room',
    surface: 'desktop',
    props: { title: 'x', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  } as any)
  const depois = await run($, 'info')
  expect(depois.text).toContain('Painel desenhado em: desktop')
  expect(depois.text).toContain('Robôs: sim')
  expect(depois.text).toContain('Aba: Equipe')
  await ui.unmount()
})
