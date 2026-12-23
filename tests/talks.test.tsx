import { expect, mock, test } from 'claude-code/testing'

import { ROLES } from '../hooks/avatar'
import { robotSvg, sessionSvg } from '../hooks/sprites'
import { TALK_CAP, TALK_CHARS, TALK_SESSIONS, mergeLines, openEnvelope, staleKeys, threadsOf } from '../hooks/talks'

const NOW = 1_700_000_000_000
const LIST = `This session is Principal [b56f8a] and the name other sessions use to message it.

Peer sessions (2):
  Sessao Alfa [a7cb36]  ·  interactive  ·  busy  ·  Claude Desktop session  ·  started 1m ago
  Sessao Beta [dc3af4]  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 34m ago`

const ALFA = { ref: 'a7cb36', name: 'Sessao Alfa' }
const BETA = { ref: 'dc3af4', name: 'Sessao Beta' }
const EU = { ref: 'b56f8a', name: 'Principal' }
const line = (from: any, to: any, text: string, at = NOW, state: any = 'sent') => ({ at, from, to, text, isCut: false, state })
const envelope = (name: string, text: string) => `<cross-session-message from="uds:x" from-session="abc" from-name="${name}" from-mode="prompting">\n${text}\n</cross-session-message>`

const PANE = {
  plugin: 'session-room',
  component: 'Pane',
  requestId: 'session-room',
  props: { title: 'x', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 80 }, view: {} },
} as const

function world($: any, on: any, entries: Record<string, unknown> = {}, brokenStore = false) {
  mock.clock(on, { now: NOW })
  const db = new Map<string, unknown>(Object.entries(entries))
  const sent: { to: string; text: string }[] = []
  on('store.get', (_: any, e: any) => ({ value: db.get(e.key) }))
  on('store.set', (_: any, e: any) => {
    if (brokenStore) throw new Error('store cheio')
    db.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.delete', (_: any, e: any) => { db.delete(e.key); return { value: undefined } })
  on('store.keys', () => ({ value: [...db.keys()] }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sid' }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.call', () => ({ result: {}, text: LIST }))
  on('agent.list', () => ({ value: [] }))
  on('session.send', (_: any, e: any) => { sent.push({ to: e.to, text: e.text }); return { isDelivered: true } })
  on('session.receive', (_: any, e: any) => ({ text: e.text }))
  return { db, sent }
}

const start = ($: any, surface = 'desktop') => $.session.start({ cwd: '/', surface, isInteractive: true })
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).join('\n')
const mine = (w: any) => (w.db.get('talk:sid') ?? []) as any[]

test('envelope: le o nome e o corpo, e aceita texto sem envelope', () => {
  expect(openEnvelope(envelope('Sessao Beta', 'linha 1\nlinha 2'))).toEqual({ name: 'Sessao Beta', text: 'linha 1\nlinha 2' })
  expect(openEnvelope('<cross-session-message from="x">\noi\n</cross-session-message>')).toEqual({ name: null, text: 'oi' })
  expect(openEnvelope('so texto')).toEqual({ name: null, text: 'so texto' })
})

test('historico: a copia recebida some, duas mensagens iguais continuam duas, ida e volta sao uma conversa', () => {
  const merged = mergeLines([
    [line(ALFA, BETA, 'ok', NOW), line(ALFA, BETA, 'ok', NOW + 10)],
    [line(ALFA, BETA, 'ok', NOW + 5, 'received'), line({ ref: '', name: 'Sessao Alfa' }, BETA, 'ok', NOW + 20, 'received'), line(BETA, ALFA, 'volta', NOW + 30)],
  ])
  expect(merged.map(l => l.state)).toEqual(['sent', 'sent', 'sent'])
  expect(threadsOf(merged).length).toBe(1)
  // Without a sent copy, the received one is all there is and stays.
  expect(mergeLines([[line(ALFA, BETA, 'sozinha', NOW, 'received')]]).length).toBe(1)
})

test('historico: sessoes paradas e as que passam do limite saem', () => {
  const many = Array.from({ length: TALK_SESSIONS + 2 }, (_, i) => ({ key: `k${i}`, lines: [line(ALFA, BETA, 'x', NOW - i)] }))
  expect(staleKeys(many, NOW)).toEqual([`k${TALK_SESSIONS}`, `k${TALK_SESSIONS + 1}`])
  expect(staleKeys([{ key: 'velha', lines: [line(ALFA, BETA, 'x', NOW - 8 * 86_400_000)] }], NOW)).toEqual(['velha'])
})

test('envio e recebimento: texto inteiro, nomes certos, teto de linhas e de tamanho', async ($, on) => {
  const w = world($, on)
  await start($)
  await ($ as any).session.send({ to: 'Sessao Beta', text: 'primeira linha\nsegunda linha' })
  expect(mine(w)[0]).toMatchObject({ from: EU, to: BETA, text: 'primeira linha\nsegunda linha', state: 'sent', isCut: false })
  await ($ as any).session.receive({ origin: { kind: 'peer' }, text: envelope('Sessao Beta', 'resposta') })
  expect(mine(w)[1]).toMatchObject({ from: BETA, to: EU, text: 'resposta', state: 'received' })
  await ($ as any).session.send({ to: 'Sessao Beta', text: 'y'.repeat(TALK_CHARS + 5) })
  expect(mine(w)[2].text.length).toBe(TALK_CHARS)
  expect(mine(w)[2].isCut).toBe(true)
  await Promise.all(Array.from({ length: TALK_CAP + 5 }, (_, i) => ($ as any).session.send({ to: 'Sessao Alfa', text: `m${i}` })))
  expect(mine(w).length).toBe(TALK_CAP)
  expect(mine(w).at(-1).text).toBe(`m${TALK_CAP + 4}`)
})

test('recebimento: mensagem de agente da equipe nao vira conversa entre sessoes', async ($, on) => {
  const w = world($, on)
  await start($)
  await ($ as any).session.receive({ origin: { kind: 'peer' }, text: '<agent-message from="Ana">\noi\n</agent-message>' })
  await ($ as any).session.receive({ origin: { kind: 'peer' }, text: 'oi', agentId: 'id-Ana' })
  await ($ as any).session.receive({ origin: { kind: 'bridge' }, text: 'oi' })
  expect(mine(w).length).toBe(0)
})

test('historico que nao grava nao impede nem repete o envio', async ($, on) => {
  const w = world($, on, {}, true)
  await start($)
  const r = await ($ as any).session.send({ to: 'Sessao Beta', text: 'oi' })
  expect(r.isDelivered).toBe(true)
  expect(w.sent.length).toBe(1)
})

for (const surface of ['desktop', 'terminal'] as const) {
  test(`painel: le a conversa de duas outras sessoes e escreve nela (${surface})`, async ($, on) => {
    const long = `${'palavra '.repeat(60)}FIM`
    const w = world($, on, {
      cfg: { restrict: false, members: {} },
      'talk:alfa': [line(ALFA, BETA, 'terminou o README?', NOW - 2000), line(ALFA, BETA, long, NOW - 500)],
      'talk:beta': [line(ALFA, BETA, 'terminou o README?', NOW - 1900, 'received'), line(BETA, ALFA, 'terminei agora', NOW - 1000)],
    })
    await start($, surface)
    const ui: any = await $.ui.mount({ ...PANE, surface } as any)
    await ui.press({ key: 'tab-sessions' })
    expect(await texts(ui)).toContain('Conversas (1)')
    expect(await texts(ui)).toContain('Sessao Alfa ⇄ Sessao Beta')

    await ui.press({ key: 'open-a7cb36|dc3af4' })
    let t = await texts(ui)
    expect(t).toContain('Mensagens (3)')
    expect(t).toContain('terminei agora')
    expect(t).not.toContain('FIM')
    const fold = (await ui.findAll({ type: 'Button' })).find((b: any) => String(b.key).startsWith('fold-'))
    await ui.press({ key: fold.key })
    expect(await texts(ui)).toContain('FIM')

    await ui.select({ key: 'reply-to', value: 'dc3af4' })
    await ui.input({ key: 'reply', text: 'pode revisar?' })
    expect(w.sent.at(-1)).toEqual({ to: 'Sessao Beta [dc3af4]', text: 'pode revisar?' })
    expect(await texts(ui)).toContain('Mensagem entregue a Sessao Beta')
    expect(mine(w).at(-1)).toMatchObject({ from: EU, to: BETA, state: 'sent' })

    // With the room on, the pane's own message obeys it too.
    w.db.set('cfg', { restrict: true, members: {} })
    await ui.input({ key: 'reply', text: 'e agora?' })
    expect(w.sent.length).toBe(1)
    expect(await texts(ui)).toContain('Não entregou')

    await ui.press({ key: 'talk-back' })
    expect(await texts(ui)).toContain('Conversas (2)')

    // A session with no messages yet can be written to from its row.
    await ui.press({ key: 'talk-a7cb36' })
    expect(await texts(ui)).toContain('Nenhuma mensagem entre elas ainda')
    await ui.press({ key: 'talk-back' })

    // Deleting asks first.
    await ui.press({ key: 'clear-talks' })
    expect(w.db.has('talk:alfa')).toBe(true)
    await ui.press({ key: 'keep-talks' })
    await ui.press({ key: 'clear-talks' })
    await ui.press({ key: 'clear-talks' })
    expect([...w.db.keys()].some(key => key.startsWith('talk:'))).toBe(false)
    await ui.unmount()
  })
}

test('/sessoes conversas e apagar', async ($, on) => {
  const w = world($, on, { 'talk:alfa': [line(ALFA, BETA, 'oi beta')] })
  await start($)
  const run = (args: string) => $.command.run({ command: 'sessoes', args } as any)
  expect((await run('conversas')).text).toContain('Sessao Alfa ⇄ Sessao Beta: 1 mensagens')
  expect((await run('conversas beta')).text).toContain('Sessao Alfa → Sessao Beta: oi beta')
  expect((await run('conversas zzz')).text).toContain('Nenhuma conversa')
  await run('apagar')
  expect(w.db.has('talk:alfa')).toBe(false)
})

test('robos: um desenho por funcao, modelo e estado, e o da sessao nao muda', () => {
  const models = ['claude-fable-5-2', 'claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5']
  const all = models.flatMap(model => ROLES.flatMap(role => (['idle', 'running', 'done', 'gone'] as const).map(state => robotSvg(model, role.id, state))))
  expect(new Set(all).size).toBe(models.length * ROLES.length * 4)
  expect(all.every(svg => svg.length < 20_000 && !svg.includes('undefined') && !svg.includes('NaN'))).toBe(true)
  expect(sessionSvg('a7cb36', 'idle')).toBe(sessionSvg('a7cb36', 'idle'))
  expect(sessionSvg('a7cb36', 'idle')).not.toBe(sessionSvg('dc3af4', 'idle'))
})
