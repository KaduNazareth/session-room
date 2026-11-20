import { expect, mock, test } from 'claude-code/testing'

const LIST = `This session is Principal [b56f8a] and the name other sessions use to message it.

Peer sessions (2):
  Sessao Alfa [a7cb36]  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 1m ago
  Sessao Beta [dc3af4]  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 34m ago`

const node = (name: string, parent: string | null, role = 'build', model = 'claude-sonnet-5-5') => ({
  id: `id-${name}`,
  name,
  role,
  model,
  effort: '',
  parent,
  task: '',
})

const PANE = {
  plugin: 'session-room',
  component: 'Pane',
  requestId: 'session-room',
  props: { title: 'Sessões e equipe', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 80 }, view: {} },
} as const

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

function world($: any, on: any) {
  mock.clock(on, { now: 1_700_000_000_000 })
  const db = new Map<string, unknown>([
    ['team:sid', { nodes: [node('Chefe', null, 'lead'), node('Sub', 'Chefe')], rule: 'strict', selected: null, chat: [], leader: false }],
  ])
  const spawned: any[] = []
  const registered: any[] = []
  const sent: { to: string; text: string }[] = []
  on('store.get', (_: any, e: any) => ({ value: db.get(e.key) }))
  on('store.set', (_: any, e: any) => {
    db.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.delete', (_: any, e: any) => {
    db.delete(e.key)
    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...db.keys()] }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sid' }))
  on('command.register', () => ({ value: { command: 'x' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.call', () => ({ result: {}, text: LIST }))
  on('agent.list', () => ({ value: [{ id: 'id-Chefe', status: 'running' }, { id: 'id-Sub', status: 'completed' }] }))
  on('agent.register', (_: any, e: any) => {
    registered.push(e)
    return { value: { agent: `session-room:${e.name}` } }
  })
  on('agent.spawn', (_: any, e: any) => {
    spawned.push(e)
    return { agentId: `id-${e.name}`, model: 'x' }
  })
  on('session.send', (_: any, e: any) => {
    sent.push({ to: e.to, text: e.text })
    return { isDelivered: true }
  })
  return { db, spawned, registered, sent }
}

const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).join('\n')
const team = (w: any) => w.db.get('team:sid') as any

async function flow($: any, on: any, surface: 'desktop' | 'terminal') {
  const w = world($, on)
  await $.session.start({ ...START, surface })
  const ui = await $.ui.mount({ ...PANE, surface })

  // 1. the Equipe tab draws, with the form closed
  let t = await texts(ui)
  expect(t).toContain('Equipe (2)')
  expect(t).toContain('Chefe')
  expect(await ui.find({ key: 'draft-name' })).toBeUndefined()

  // 2. the form opens and closes
  await ui.press({ key: 'toggle-create' })
  expect(await ui.find({ key: 'draft-name' })).toBeDefined()
  expect(await ui.find({ key: 'draft-version' })).toBeDefined()
  expect(await ui.find({ key: 'draft-effort' })).toBeDefined()
  await ui.press({ key: 'toggle-create' })
  expect(await ui.find({ key: 'draft-name' })).toBeUndefined()

  // 3. select a boss, fill the form and create: version, effort and role reach the engine
  await ui.press({ key: 'pick-Chefe' })
  expect(team(w).selected).toBe('Chefe')
  await ui.press({ key: 'toggle-create' })
  await ui.select({ key: 'draft-maker', value: 'opus' })
  await ui.select({ key: 'draft-version', value: 'claude-opus-5' })
  await ui.select({ key: 'draft-effort', value: 'max' })
  await ui.select({ key: 'draft-role', value: 'review' })
  // Enter on the name only confirms it: nothing is created yet
  await ui.input({ key: 'draft-name', text: 'Força 9' })
  expect(w.spawned.length).toBe(0)
  // Enter on the scope creates, with the text just typed
  await ui.input({ key: 'draft-task', text: 'ler o README' })
  expect(w.registered.at(-1)?.model).toBe('claude-opus-5')
  expect(w.registered.at(-1)?.effort).toBe('max')
  expect(w.spawned.at(-1)?.subagent_type).toBe('session-room:m-claude-opus-5-max')
  expect(w.spawned.at(-1)?.name).toBe('Forca-9')
  expect(w.spawned.at(-1)?.prompt).toContain('Revisor')
  expect(w.spawned.at(-1)?.prompt).toContain('Escopo fixo: ler o README')
  expect(team(w).nodes.find((n: any) => n.name === 'Forca-9')?.parent).toBe('Chefe')

  // 4. selecting moves the target; root selects the main session
  await ui.press({ key: 'pick-Sub' })
  expect(team(w).selected).toBe('Sub')
  await ui.press({ key: 'pick-root' })
  expect(team(w).selected).toBe(null)

  // 5. the leader switch and the rule
  await ui.press({ key: 'leader' })
  expect(team(w).leader).toBe(true)
  expect(await texts(ui)).toContain('Esta sessão (líder)')
  await ui.press({ key: 'leader' })
  expect(team(w).leader).toBe(false)
  await ui.select({ key: 'rule', value: 'free' })
  expect(team(w).rule).toBe('free')

  // 6. an order goes to the selected agent
  await ui.press({ key: 'pick-Chefe' })
  await ui.input({ key: 'order', text: 'resuma o projeto' })
  await ui.press({ key: 'send-order' })
  expect(w.sent.at(-1)?.text).toContain('Ordem do usuário, repassada pelo painel: resuma o projeto')
  expect(team(w).chat.at(-1)).toMatchObject({ from: 'Você', to: 'Chefe', ok: true })

  // 7. a subordinate passes to the leader; the new boss is told
  await ui.press({ key: 'pick-Sub' })
  await ui.press({ key: 'up-Sub' })
  expect(team(w).nodes.find((n: any) => n.name === 'Sub')?.parent).toBe(null)
  expect(w.sent.at(-1)?.text).toContain('seu novo chefe é main')

  // 8. remove drops the agent and whoever stood under it
  await ui.press({ key: 'pick-Chefe' })
  await ui.press({ key: 'drop-Chefe' })
  expect(team(w).nodes.map((n: any) => n.name)).toEqual(['Sub'])

  // 9. the Sessoes tab: peers, room switch, add and remove
  await ui.press({ key: 'tab-sessions' })
  t = await texts(ui)
  expect(t).toContain('Sessao Beta')
  expect(t).toContain('Sessao Alfa')
  await ui.press({ key: 'toggle-dc3af4' })
  expect(Object.keys((w.db.get('cfg') as any).members)).toEqual(['dc3af4'])
  await ui.press({ key: 'restrict' })
  expect((w.db.get('cfg') as any).restrict).toBe(true)
  await ui.press({ key: 'toggle-dc3af4' })
  expect((w.db.get('cfg') as any).members).toEqual({})
  await ui.press({ key: 'refresh' })

  // 10. back to the Equipe tab
  await ui.press({ key: 'tab-team' })
  expect(await texts(ui)).toContain('Equipe (1)')
  await ui.unmount()
}

test('painel: fluxo completo no desktop', async ($, on) => {
  await flow($, on, 'desktop')
})

test('painel: fluxo completo no terminal', async ($, on) => {
  await flow($, on, 'terminal')
})
