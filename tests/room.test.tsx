import { expect, mock, test } from 'claude-code/testing'

import { aliases, atHost, current, nextWho } from '../hooks/people'

const NOW = 1_700_000_000_000
const list = (self: string, peers: string[]) => `This session is ${self} and the name other sessions use to message it.

Peer sessions (${peers.length}):
${peers.map(peer => `  ${peer}  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 1m ago`).join('\n')}`

const PANE = {
  plugin: 'session-room',
  component: 'Pane',
  requestId: 'session-room',
  surface: 'desktop',
  props: { title: 'x', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 80 }, view: {} },
} as const
const ALFA = { ref: 'a7cb36', name: 'Sessao Alfa' }
const BETA = { ref: 'dc3af4', name: 'Sessao Beta' }
const line = (from: any, to: any, text: string, at: number) => ({ at, from, to, text, isCut: false, state: 'sent' })
const who = (sid: string, refs: string[], name: string) => ({ sid, refs, name, host: `local_${sid}`, at: NOW })

function world(on: any, entries: Record<string, unknown> = {}) {
  const clock = mock.clock(on, { now: NOW })
  const db = new Map<string, unknown>(Object.entries(entries))
  const w = { clock, db, updates: 0, text: list('Principal [b56f8a]', ['Sessao Alfa [a7cb36]', 'Sessao Beta [dc3af4]']), sent: [] as any[] }
  mock.env(on, { CLAUDE_CODE_HOST_SESSION_ID: 'local_eu' })
  on('state.set', (_: any, e: any, next: any) => { w.updates += 1; return next(e) })
  on('store.get', (_: any, e: any) => ({ value: db.get(e.key) }))
  on('store.set', (_: any, e: any) => { db.set(e.key, e.value); return { value: undefined } })
  on('store.delete', (_: any, e: any) => { db.delete(e.key); return { value: undefined } })
  on('store.keys', () => ({ value: [...db.keys()] }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sid' }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.call', () => ({ result: {}, text: w.text }))
  on('agent.list', () => ({ value: [] }))
  on('session.send', (_: any, e: any) => { w.sent.push(e.to); return { isDelivered: true } })
  on('session.receive', (_: any, e: any) => ({ text: e.text }))
  return w
}

const start = ($: any) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).join('\n')
/** The text between two titles of the tab. */
const between = async (ui: any, from: string, to: string) => ((await texts(ui)).split(from)[1] ?? '').split(to)[0] ?? ''

test('identidade: o codigo muda e o nome muda, a sessao e a mesma', () => {
  const first = nextWho(null, { sid: 's', ref: 'aaa', name: 'Um', host: 'local_s', at: NOW })!
  expect(nextWho(first, { sid: 's', ref: 'aaa', name: 'Um', host: 'local_s', at: NOW + 1 })).toBe(null)
  const second = nextWho(first, { sid: 's', ref: 'bbb', name: 'Dois', host: 'local_s', at: NOW + 1 })!
  expect(second.refs).toEqual(['aaa', 'bbb'])
  expect(aliases([second], 'aaa')).toEqual(['aaa', 'bbb'])
  expect(current([second], [], { ref: 'aaa', name: 'Um' })).toEqual({ ref: 'bbb', name: 'Dois' })
  expect(atHost([second], [], 'local_s')?.ref).toBe('bbb')
  expect(atHost([second], [], 'local_x')).toBe(undefined)
})

test('sala: por na sala move a sessao para o cartao Sala, tirar devolve', async ($, on) => {
  const w = world(on)
  await start($)
  const ui: any = await $.ui.mount(PANE as any)
  await ui.press({ key: 'tab-sessions' })
  expect(await between(ui, 'Fora da sala (3)', 'Conversas (')).toContain('Sessao Beta')
  await ui.press({ key: 'toggle-dc3af4' })
  expect(await between(ui, 'Sala (1)', 'Fora da sala')).toContain('Sessao Beta')
  expect(await between(ui, 'Fora da sala (2)', 'Conversas (')).not.toContain('Sessao Beta')
  await ui.press({ key: 'toggle-dc3af4' })
  expect(await between(ui, 'Sala (0)', 'Fora da sala')).not.toContain('Sessao Beta')
  expect((w.db.get('cfg') as any).members).toEqual({})
  await ui.unmount()
})

test('titulos: renomear no Claude Code muda a sala e a conversa sem ninguem apertar nada', async ($, on) => {
  const w = world(on, { cfg: { restrict: true, members: { dc3af4: 'Sessao Beta' } }, 'talk:a': [line(ALFA, BETA, 'oi', NOW - 5)] })
  await start($)
  const ui: any = await $.ui.mount(PANE as any)
  await ui.press({ key: 'tab-sessions' })
  w.text = list('Principal [b56f8a]', ['Sessao Alfa [a7cb36]', 'Titulo Novo [dc3af4]'])
  await w.clock.advance(13_000)
  expect(await between(ui, 'Sala (1)', 'Fora da sala')).toContain('Titulo Novo')
  expect(await texts(ui)).toContain('Sessao Alfa ⇄ Titulo Novo')
  expect(await texts(ui)).not.toContain('Sessao Beta')
  await ui.unmount()
})

test('sala: quem reinicia com outro codigo continua nela', async ($, on) => {
  const w = world(on, { cfg: { restrict: true, members: { b56f8a: 'Principal', velho1: 'Sessao Beta' } }, 'who:beta': who('beta', ['velho1', 'dc3af4'], 'Sessao Beta') })
  await start($)
  await ($ as any).session.send({ to: 'Sessao Beta', text: 'oi' })
  expect(w.sent).toEqual(['Sessao Beta'])
  const ui: any = await $.ui.mount(PANE as any)
  await ui.press({ key: 'tab-sessions' })
  expect(await between(ui, 'Sala (2)', 'Fora da sala')).toContain('[dc3af4]')
  await ui.press({ key: 'toggle-dc3af4' })
  expect(Object.keys((w.db.get('cfg') as any).members)).toEqual(['b56f8a'])
  await ui.unmount()
})

test('sala ligada vale para o endereco local_ do aplicativo, e o envio entra no historico', async ($, on) => {
  const w = world(on, { cfg: { restrict: true, members: { b56f8a: 'Principal', dc3af4: 'Sessao Beta' } }, 'who:alfa': who('alfa', ['a7cb36'], 'Sessao Alfa'), 'who:beta': who('beta', ['dc3af4'], 'Sessao Beta') })
  await start($)
  const send = (to: string) => ($ as any).session.send({ to, text: 'oi' })
  expect((await send('local_alfa')).isDelivered).toBe(false)
  expect((await send('local_desconhecida')).isDelivered).toBe(false)
  expect((await send('local_beta')).isDelivered).toBe(true)
  expect(w.sent).toEqual(['local_beta'])
  expect((w.db.get('talk:sid') as any[]).at(-1)).toMatchObject({ to: BETA, state: 'sent' })
  expect(w.db.get('who:sid')).toMatchObject({ refs: ['b56f8a'], name: 'Principal', host: 'local_eu' })
})

// Where the pane lands is not asserted: the kit answers a plugin's $.ui.scroll with "no implementation".
test('conversa: Ver tudo abre uma mensagem de baixo, e a que chega espera o botao', async ($, on) => {
  const long = `${'palavra '.repeat(60)}FIM`
  const many = Array.from({ length: 30 }, (_, i) => line(ALFA, BETA, i === 12 ? long : `m${i}`, NOW - 1000 + i))
  const w = world(on, { 'talk:a': many })
  await start($)
  const ui: any = await $.ui.mount(PANE as any)
  await ui.press({ key: 'tab-sessions' })
  await ui.press({ key: 'open-a7cb36|dc3af4' })
  const find = async (key: string) => (await ui.findAll({ type: 'Button' })).find((b: any) => String(b.key).startsWith(key))
  expect(await find('fold-')).toBe(undefined)
  await ui.press({ key: 'older' })
  expect(await find('talk-top')).not.toBe(undefined)
  const fold = await find('fold-')
  await ui.press({ key: fold.key })
  expect(await texts(ui)).toContain('FIM')
  w.db.set('talk:a', [...many, line(BETA, ALFA, 'chegou agora', NOW + 1)])
  await w.clock.advance(5000)
  expect(await texts(ui)).not.toContain('chegou agora')
  await ui.press({ key: 'talk-new' })
  expect(await texts(ui)).toContain('chegou agora')
  await ui.press({ key: 'talk-back' })
  await ui.unmount()
})

test('rolagem: sem mudanca nas sessoes o painel nao e redesenhado', async ($, on) => {
  const w = world(on)
  await start($)
  const ui: any = await $.ui.mount(PANE as any)
  await ui.press({ key: 'tab-sessions' })
  const before = w.updates
  expect(before).toBeGreaterThan(0)
  await w.clock.advance(60_000)
  expect(w.updates).toBe(before)
  w.text = list('Principal [b56f8a]', ['Sessao Alfa [a7cb36]'])
  await w.clock.advance(13_000)
  expect(w.updates).toBeGreaterThan(before)
  await ui.unmount()
})
