import assert from 'node:assert/strict'
import { body, commands, currentBinding, editor, el, fakeDocument, fakeWindow, fireOn, flush, newSessions, opened, projections, registry, renames, settingsElements, statusFeed, check, checkAsync, expectedLabel } from './harness.mjs'
import { ago, boardSeat, recordTyping, seed, toastText } from './helpers.mjs'

function contextBarNode() {
  return boardSeat(body, 'contextBar')
}

function seedWorkspace() {
  registry.publish([], [{ workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] }])
  seed([{ id: 'a', displayTitle: 'old task', updatedAt: ago(1), retainedBy: { mainView: 1 } }])
}

function clickBar(role) {
  const button = boardSeat(contextBarNode(), role)
  assert.ok(button, `the context bar must carry the ${role} button`)
  fireOn(button, 'click', { type: 'click', preventDefault() {}, stopPropagation() {} })
}

checkAsync('the context bar appears once the conversation on screen passes the threshold', async () => {
  seedWorkspace()
  projections.put('contextPressure', { pressureTokens: 118000, projectedTokens: 118000, contextWindow: 400000 })
  const state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, true, 'the bar must be up for an idle conversation over the threshold')
  assert.equal(state.tokens, 118000)
  assert.equal(state.percent, 30)
  const bar = contextBarNode()
  assert.ok(bar, 'the bar must be on the page')
  assert.equal(
    boardSeat(bar, 'contextBarText').textContent,
    expectedLabel('contextBarUsage').replace('{tokens}', '118k').replace('{percent}', '30')
  )
  assert.ok(boardSeat(bar, 'contextCompact'), 'the bar offers Compact')
  assert.ok(boardSeat(bar, 'contextHandoff'), 'the bar offers Hand off')
  assert.ok(boardSeat(bar, 'contextIgnore'), 'the bar offers Ignore')
  assert.equal(fakeDocument.activeElement, body, 'showing the bar must not take focus')
  fakeWindow.__dshVim.update({ contextPromptEnabled: false })
  assert.equal(fakeWindow.__dshVim.contextBar().visible, false, 'turning the switch off takes the bar down at once')
  fakeWindow.__dshVim.update({ contextPromptEnabled: true })
})

checkAsync('the bar stays away while a turn is running', async () => {
  seedWorkspace()
  projections.put('contextPressure', { pressureTokens: 180000, contextWindow: 400000 })
  statusFeed.put('a', { running: true })
  let state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, false, 'a running turn keeps the bar away')
  statusFeed.put('a', { running: false })
  state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, true, 'and it appears once the turn settles')
})

checkAsync('Ignore holds the bar until the conversation grows by 50k or switches', async () => {
  seedWorkspace()
  projections.put('contextPressure', { pressureTokens: 120000, contextWindow: 400000 })
  await fakeWindow.__dshVim.contextCheck()
  clickBar('contextIgnore')
  assert.equal(fakeWindow.__dshVim.contextBar().visible, false, 'Ignore takes the bar down')

  projections.put('contextPressure', { pressureTokens: 160000, contextWindow: 400000 })
  let state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, false, 'less than 50k more keeps it down')

  projections.put('contextPressure', { pressureTokens: 170000, contextWindow: 400000 })
  state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, true, 'another 50k brings the offer back')

  clickBar('contextIgnore')
  seed([
    { id: 'a', displayTitle: 'old task', updatedAt: ago(2) },
    { id: 'b', displayTitle: 'new task', updatedAt: ago(1), retainedBy: { mainView: 1 } },
  ])
  currentBinding.open('b')
  projections.put('contextPressure', { pressureTokens: 180000, contextWindow: 400000 })
  state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, true, 'a different conversation is evaluated afresh')
  assert.equal(state.sessionId, 'b')

  projections.put('contextPressure', { pressureTokens: 60000, contextWindow: 400000 })
  state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, false, 'dropping below the threshold takes the bar down')
})

checkAsync('the threshold is a preference and the bar follows it', async () => {
  seedWorkspace()
  fakeWindow.__dshVim.update({ contextPromptTokens: 200000 })
  projections.put('contextPressure', { pressureTokens: 150000, contextWindow: 400000 })
  let state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, false, '150k is below a 200k threshold')
  assert.equal(state.threshold, 200000)
  fakeWindow.__dshVim.update({ contextPromptTokens: 50000 })
  state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, true, 'and above a 50k threshold')
  fakeWindow.__dshVim.update({ contextPromptTokens: 100000 })
})

checkAsync('the switch turns the prompt off without touching the threshold', async () => {
  seedWorkspace()
  projections.put('contextPressure', { pressureTokens: 180000, contextWindow: 400000 })
  fakeWindow.__dshVim.update({ contextPromptEnabled: false })
  let state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.enabled, false)
  assert.equal(state.visible, false, 'no bar while the switch is off')
  assert.equal(state.threshold, 100000, 'the threshold setting is kept')
  assert.deepEqual(projections.requested, [], 'no pressure read is made while the switch is off')
  fakeWindow.__dshVim.update({ contextPromptEnabled: true })
  state = await fakeWindow.__dshVim.contextCheck()
  assert.equal(state.visible, true, 'turning it back on lets the bar return')
})

check('the settings page carries the context prompt switch', () => {
  const toggle = settingsElements().find(
    (e) => Array.isArray(e.props.options) && e.props.label === expectedLabel('contextPromptEnabled')
  )
  assert.ok(toggle, 'the settings page must show the context prompt switch')
  assert.equal(toggle.props.value, 'on', 'the switch ships on')
  toggle.props.onSet('off')
  assert.equal(fakeWindow.__dshVim.settings().contextPromptEnabled, false)
  toggle.props.onSet('on')
  assert.equal(fakeWindow.__dshVim.settings().contextPromptEnabled, true)
})

checkAsync('Compact runs the host command on the conversation on screen', async () => {
  seedWorkspace()
  projections.put('contextPressure', { pressureTokens: 150000, contextWindow: 400000 })
  await fakeWindow.__dshVim.contextCheck()
  clickBar('contextCompact')
  await flush()
  await flush()
  assert.deepEqual(commands.calls, [{ sessionId: 'a', line: '/compact', attachments: [] }], 'Compact must execute /compact on the visible session')
  assert.ok(String(toastText()).includes('Compacted 4 history items'), 'the host result is reported back')
  assert.equal(fakeWindow.__dshVim.contextBar().visible, false, 'the bar goes away after Compact')
  assert.equal(fakeWindow.__dshVim.contextBar().busy, '')
})

checkAsync('Hand off starts a conversation in the same workspace and leaves the draft in its box', async () => {
  seedWorkspace()
  projections.put('contextPressure', { pressureTokens: 150000, contextWindow: 400000 })
  projections.put('turnOutline', [{ turn: 1, seq: 1, prompt: '把登录改完', response: '已改完并通过测试' }])
  newSessions.results.push('fresh')
  const content = el({ tag: 'DIV' })
  content.setAttribute('data-conversation-content', '')
  content.setAttribute('data-conversation-session', 'fresh')
  const previousParent = editor.parentElement
  content.appendChild(editor)
  const typed = recordTyping()
  try {
    await fakeWindow.__dshVim.contextCheck()
    clickBar('contextHandoff')
    await flush()
    await flush()
    await flush()
    assert.deepEqual(newSessions.calls, [{ workspaceId: 'w1' }], 'the new conversation starts in the old one\'s workspace')
    assert.ok(opened.includes('fresh'), 'the new conversation is opened')
    assert.equal(renames.calls.length, 0, 'the handoff draft does not rename the conversation')
    const draft = typed.text()
    assert.ok(draft.includes(expectedLabel('contextHandoffTitle') + 'old task'), 'the draft names the old conversation')
    assert.ok(draft.includes(expectedLabel('contextHandoffWorkspace') + '/work/dsh-vim'), 'the draft names the workspace')
    assert.ok(draft.includes('把登录改完'), 'the latest request is carried over')
    assert.ok(draft.includes('已改完并通过测试'), 'the last conclusion is carried over')
    assert.equal(fakeWindow.__dshVim.contextBar().visible, false, 'the bar leaves when the fresh conversation opens')
  } finally {
    content.removeChild(editor)
    editor.parentElement = previousParent
    editor.parentNode = previousParent
    editor.isConnected = true
    fakeDocument.execCommand = undefined
  }
})
