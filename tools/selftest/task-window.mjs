import assert from 'node:assert/strict'
import { MODEL, now, clock, el, transcript, sidebar, composer, button, body, root, editor, modalEditor, blurCount, editorBlurs, listeners, fire, shellFocus, fireOn, flush, press, stored, fakeStorage, fakeWindow, menu, fakeDocument, cardNode, ReactStub, settingsElements, feed, registry, newSessions, renames, statusFeed, opened, archives, pins, workspaceMoves, workspaceOps, forks, keydown, movePointer, blurWindow, refocusWindow, tap, expectedLabel, checks, check, checkAsync, setMenuOnScreen, setNow } from './harness.mjs'
import { CATALOG, useFavorites, seed, ago, todayAt, headerCount, listContainer, listNodes, rowNodes, sectionHeaders, sectionNames, moreHeadingNode, clickMore, hereChip, stateChip, tagButton, rowTagNames, folderPrefix, nameText, rightTracks, renameBox, typeIn, pressIn, footerText, renderedRowIds, renderedStatuses, metaText, elapsedCell, handoffQueues, recordTyping } from './helpers.mjs'

check('f opens the task window on the most recent conversations', () => {
  seed([
    { id: 'a', displayTitle: 'oldest', updatedAt: 1000 },
    { id: 'b', displayTitle: 'newest', updatedAt: 3000 },
    { id: 'c', displayTitle: 'middle', updatedAt: 2000 },
  ])
  const swallowed = tap('f')
  assert.ok(swallowed, 'the task-window key must be swallowed')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.open, true)
  assert.deepEqual(state.rows.map((r) => r.id), ['b', 'c', 'a'], 'rows must be newest first')
})

check('the task window paints with the host theme tokens', () => {
  seed([{ id: 'a', displayTitle: 'one', updatedAt: 3000, retainedBy: { mainView: 1 } }])
  tap('f')
  const panel = taskWindowHost().children[0]
  assert.ok(String(panel.style.background).includes('--dsw-alias-bg-base'), 'the panel takes the host surface colour')
  assert.ok(String(panel.style.color).includes('--dsw-alias-label-primary'), 'and the host ink')
  const search = findRoles(taskWindowHost(), 'search')[0]
  assert.ok(String(search.style.background).includes('--dsw-alias-interactive-bg-hover'), 'fields take the host fill')
  assert.ok(String(search.style.border).includes('--dsw-alias-border-l2'), 'and the host border')
  const here = findRoles(taskWindowHost(), 'here')[0]
  assert.ok(here, 'the conversation on screen carries its chip')
  assert.ok(String(here.style.color).includes('--dsw-alias-state-done-primary'), 'whose accent follows the host scheme')
  tap('Escape')
})

check('every row carries a tag button that opens the picker', () => {
  seed([
    { id: 'a', displayTitle: 'one', updatedAt: 3000 },
    { id: 'b', displayTitle: 'two', updatedAt: 2000 },
  ])
  tap('f')
  const rows = rowNodes()
  for (const row of rows) {
    assert.ok(tagButton(row), 'every row carries a tag button')
    assert.equal(tagButton(row).textContent, expectedLabel('tagsButton'), 'untagged rows read 标签')
  }
  fireOn(tagButton(rows[0]), 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.ok(findRoles(taskWindowHost(), 'tags')[0], 'the tag picker opens over the list')
  assert.equal(opened.length, 0, 'pressing the tag button does not switch conversation')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the task window stays open')
  tap('Escape', { target: body })
  assert.equal(findRoles(taskWindowHost(), 'tags').length, 0, 'Escape puts the picker away')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'and leaves the task window up')
  tap('Escape')
})

check('the tag picker offers 主线 and 副线 and toggles them on the selected row', () => {
  seed([{ id: 'a', displayTitle: 'one', updatedAt: 3000 }])
  tap('f')
  tap('s')
  const popup = () => findRoles(taskWindowHost(), 'tags')[0]
  const options = () => findRoles(popup(), 'tag-option')
  assert.deepEqual(
    options().map((node) => node.textContent),
    ['主线', '副线'],
    'the shipped vocabulary opens with the two starter tags'
  )
  fireOn(options()[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), ['main'], 'clicking a tag attaches it to the conversation')
  assert.deepEqual(rowTagNames(rowNodes()[0]), ['主线'], 'the row shows the tag instead of the placeholder')
  assert.equal(options()[0].getAttribute('aria-pressed'), 'true', 'the picked tag reads pressed')
  fireOn(options()[1], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), ['main', 'side'], 'a conversation can carry several tags')
  fireOn(options()[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), ['side'], 'pressing a picked tag takes it off again')
  tap('Escape', { target: body })
  tap('Escape')
})

check('the tag key opens the picker for the selected row, not the one above it', () => {
  seed([
    { id: 'a', displayTitle: 'first', updatedAt: 3000 },
    { id: 'b', displayTitle: 'second', updatedAt: 2000 },
  ])
  tap('f')
  tap('s')
  const popup = () => findRoles(taskWindowHost(), 'tags')[0]
  fireOn(findRoles(popup(), 'tag-option')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), ['main'], 'the top row is selected')
  assert.deepEqual(fakeWindow.__dshVim.tags('b'), [], 'the row below it is untouched')
  tap('Escape', { target: body })
  tap('Escape')
})

check('a new tag can be written with a chosen colour', () => {
  seed([{ id: 'a', displayTitle: 'one', updatedAt: 3000 }])
  tap('f')
  tap('s')
  const popup = () => findRoles(taskWindowHost(), 'tags')[0]
  const input = findRoles(popup(), 'tag-new-name')[0]
  input.value = '紧急'
  fireOn(input, 'input', {})
  const swatch = findRoles(popup(), 'tag-color').find((node) => node.getAttribute('data-color') === '#fb7185')
  assert.ok(swatch, 'the colour picker offers the palette')
  fireOn(swatch, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(findRoles(popup(), 'tag-new-name')[0].value, '紧急', 'picking a colour keeps the written name')
  fireOn(findRoles(popup(), 'tag-new-add')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const all = fakeWindow.__dshVim.tags()
  const made = all.tags.find((tag) => tag.name === '紧急')
  assert.ok(made, 'the new tag joins the vocabulary')
  assert.equal(made.color, '#fb7185', 'and wears the chosen colour')
  assert.ok(findRoles(popup(), 'tag-option').some((node) => node.textContent === '紧急'), 'it shows in the picker at once')
  tap('Escape', { target: body })
  tap('Escape')
})

check('tags can be renamed, recoloured and deleted in the popup manage view', () => {
  seed([{ id: 'a', displayTitle: 'one', updatedAt: 3000 }])
  fakeWindow.__dshVim.tags('a', ['main', 'side'])
  tap('f')
  tap('s')
  const popup = () => findRoles(taskWindowHost(), 'tags')[0]
  fireOn(findRoles(popup(), 'tags-manage')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const rows = () => findRoles(popup(), 'tag-manage-row')
  assert.equal(rows().length, 2, 'the manage view lists every tag')
  const nameInput = findRoles(rows()[0], 'tag-manage-name')[0]
  nameInput.value = '主线任务'
  fireOn(nameInput, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  assert.equal(fakeWindow.__dshVim.tags().tags[0].name, '主线任务', 'Enter renames the tag in place')
  const swatch = findRoles(rows()[0], 'tag-color').find((node) => node.getAttribute('data-color') === '#34d399')
  fireOn(swatch, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(fakeWindow.__dshVim.tags().tags[0].color, '#34d399', 'a colour swatch recolours the tag')
  assert.deepEqual(rowTagNames(rowNodes()[0]), ['主线任务', '副线'], 'the row behind shows the new name')
  fireOn(findRoles(rows()[1], 'tag-manage-delete')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(fakeWindow.__dshVim.tags().tags.length, 1, 'deleting drops the tag from the vocabulary')
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), ['main'], 'and from every conversation it was on')
  tap('Escape', { target: body })
  tap('Escape')
})

check('a tag is written where a later page can find it, and unknown tags are dropped', () => {
  seed([{ id: 'a', displayTitle: 'one', updatedAt: 3000 }])
  fakeWindow.__dshVim.tags('a', ['main', 'side'])
  const written = JSON.parse(fakeStorage.getItem('dsh-vim/tags/v1') || '{}')
  assert.deepEqual(written.sessions.a, ['main', 'side'], 'the assignment is left behind under its own key')
  fakeStorage.setItem('dsh-vim/tags/v1', JSON.stringify({
    v: 1,
    tags: [{ id: 'main', name: '主线', color: '#a78bfa' }],
    sessions: { a: ['main', 'ghost'] },
  }))
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), ['main'], 'a tag id no longer in the vocabulary is dropped')
})

check('a tag outlives the list it was put on', () => {
  fakeWindow.__dshVim.tags('forgotten', ['side'])
  assert.deepEqual(fakeWindow.__dshVim.tags('forgotten'), ['side'], 'it is still tagged')
  seed([{ id: 'a', displayTitle: 'one', updatedAt: 3000 }])
  assert.deepEqual(fakeWindow.__dshVim.tags().sessions, { forgotten: ['side'] }, 'a tag outlives the list, on purpose')
})

check('a workspace heading carries tags from the shared vocabulary', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  const tagControl = (id) => findRoles(taskWindowHost(), 'workspace-tags')
    .find((node) => node.getAttribute('data-workspace-id') === id)
  const tagNames = (id) => findRoles(tagControl(id), 'workspace-tag').map((node) => node.textContent)
  assert.equal(findRoles(taskWindowHost(), 'workspace-tags').length, 2, 'every workspace heading carries a tag control')
  assert.equal(tagControl('w1').textContent, expectedLabel('tagsButton'), 'an untagged workspace reads 标签')
  fireOn(tagControl('w1'), 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const popup = () => findRoles(taskWindowHost(), 'tags')[0]
  assert.ok(popup(), 'the shared tags popup opens for the workspace')
  assert.ok(String(popup().children.some((node) => node.getAttribute('data-role') === 'tags-hint' && node.textContent === expectedLabel('tagsWorkspaceHint'))), 'the hint names the workspace')
  fireOn(findRoles(popup(), 'tag-option')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(tagNames('w1'), ['主线'], 'the picked tag shows on the workspace heading')
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), [], 'the conversation in it is untouched')
  const written = JSON.parse(fakeStorage.getItem('dsh-vim/tags/v1') || '{}')
  assert.deepEqual(written.workspaces.w1, ['main'], 'the workspace assignment is stored under workspaces')
  fireOn(findRoles(popup(), 'tag-option')[1], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(tagNames('w1'), ['主线', '副线'], 'a workspace can carry several tags')
  fireOn(findRoles(popup(), 'tag-option')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(tagNames('w1'), ['副线'], 'pressing a picked tag takes it off the workspace')
  tap('Escape', { target: body })
  tap('Escape')
})

check('deleting a tag drops it from workspaces too, and old stores still load', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/tags/v1', JSON.stringify({
    v: 1,
    tags: [{ id: 'main', name: '主线', color: '#a78bfa' }, { id: 'side', name: '副线', color: '#60a5fa' }],
    sessions: { a: ['main'] },
  }))
  tap('f')
  assert.equal(findRoles(taskWindowHost(), 'workspace-tags')[0].textContent, expectedLabel('tagsButton'), 'a store without workspaces still opens')
  fireOn(findRoles(taskWindowHost(), 'workspace-tags')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const popup = () => findRoles(taskWindowHost(), 'tags')[0]
  fireOn(findRoles(popup(), 'tag-option')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  fireOn(findRoles(popup(), 'tags-manage')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  fireOn(findRoles(popup(), 'tag-manage-delete')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const written = JSON.parse(fakeStorage.getItem('dsh-vim/tags/v1'))
  assert.equal(written.workspaces && written.workspaces.w1, undefined, 'the deleted tag leaves the workspace')
  assert.deepEqual(fakeWindow.__dshVim.tags('a'), [], 'and leaves the conversation')
  tap('Escape', { target: body })
  tap('Escape')
})

check('the list is capped so a long history cannot flood the window', () => {
  seed(Array.from({ length: 25 }, (_, i) => ({ id: `s${i}`, displayTitle: `s${i}`, updatedAt: i })))
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.rows.length, 20)
  assert.equal(state.rows[0].id, 's24', 'the cap must keep the newest rows')
  tap('Escape')
})

check('subagent children are not offered as conversations', () => {
  seed([
    { id: 'main', displayTitle: 'a conversation', updatedAt: ago(1) },
    { id: 'child', displayTitle: 'a child run', updatedAt: ago(0.5), origin: 'subagent', parentId: 'main' },
  ])
  tap('f')
  assert.deepEqual(fakeWindow.__dshVim.palette().rows.map((r) => r.id), ['main'])
  tap('Escape')
})

check('archived conversations are not offered', () => {
  registry.publish(['gone'])
  seed([
    { id: 'gone', displayTitle: 'archived', updatedAt: ago(1) },
    { id: 'here', displayTitle: 'still here', updatedAt: ago(2) },
  ])
  tap('f')
  assert.deepEqual(fakeWindow.__dshVim.palette().rows.map((r) => r.id), ['here'], 'archived rows must not appear')
  tap('Escape')
})

check('archiving while the window is open drops the row', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 2)
  registry.publish(['a'])
  assert.deepEqual(fakeWindow.__dshVim.palette().rows.map((r) => r.id), ['b'], 'the live archive set must apply')
  tap('Escape')
})

check('a blank conversation created today is listed while an old placeholder is not', () => {
  seed([
    { id: 'real', displayTitle: 'real', updatedAt: ago(1) },
    { id: 'freshBlank', displayTitle: 'New chat', updatedAt: ago(0.5), blank: true },
    { id: 'oldBlank', displayTitle: 'New chat', updatedAt: ago(30), blank: true },
  ])
  tap('f')
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['freshBlank', 'real'],
    'today’s blank shows; the cross-day placeholder does not'
  )
  tap('Escape')
})

check('the window opens on the last three hours only', () => {
  seed([
    { id: 'fresh1', displayTitle: 'fresh 1', updatedAt: ago(0.5) },
    { id: 'fresh2', displayTitle: 'fresh 2', updatedAt: ago(2) },
    { id: 'edge', displayTitle: 'just inside', updatedAt: ago(2.9) },
    { id: 'old1', displayTitle: 'old 1', updatedAt: ago(4) },
    { id: 'old2', displayTitle: 'old 2', updatedAt: ago(50) },
  ])
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.deepEqual(
    state.rows.map((r) => r.id),
    ['fresh1', 'fresh2', 'edge'],
    'only the last three hours up front'
  )
  assert.equal(state.total, 5, 'the older ones stay in the pool, unshown')
  assert.equal(headerCount(), '3 / 5', 'the header must say how much is hidden')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupRecent'), expectedLabel('groupMore')],
    'the recent rows are under the browsing heading, the rest behind the seat'
  )
  assert.equal(sectionHeaders()[1].count, '2', 'which says how many it is hiding')
  assert.ok(footerText().includes(expectedLabel('moreHint')), 'the footer must say how to reach the rest')
  tap('Escape')
})

check('the window opens with the selection on the conversation on screen', () => {
  seed([
    { id: 'elsewhere', displayTitle: 'touched later', updatedAt: ago(0.01) },
    { id: 'here', displayTitle: 'where I am', updatedAt: ago(3), retainedBy: { mainView: 1 } },
  ])
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.deepEqual(
    state.rows.map((r) => r.id),
    ['elsewhere', 'here'],
    'recency alone decides the order: no row is moved for being where you are'
  )
  assert.equal(state.rows[state.index].id, 'here', 'the selection is the row you are already in')
  assert.equal(state.index, 1, 'which is not the top of the list')
  const rows = rowNodes()
  assert.equal(nameText(rows[0]), 'touched later', 'the newer row keeps the top')
  assert.equal(nameText(rows[1]), 'where I am', 'and the row you are in stays in its place')
  assert.deepEqual(
    rows.map((row) => (hereChip(row) ? hereChip(row).textContent : null)),
    [null, expectedLabel('current')],
    'the chip still says which row it is'
  )
  tap('Escape')
})

check('switching conversations never reorders the list', () => {
  seed([
    { id: 'a', displayTitle: 'first', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'second', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'third', updatedAt: ago(3) },
  ])
  tap('f')
  const before = fakeWindow.__dshVim.palette().rows.map((r) => r.id)
  tap('d')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().rows[2].id, 'c', 'the selection moved down')
  // The conversation on screen changes underneath the open window, as it does
  // when a switch lands: the list must keep the order the reader just learned.
  const feedRows = {
    a: { id: 'a', displayTitle: 'first', updatedAt: ago(1) },
    b: { id: 'b', displayTitle: 'second', updatedAt: ago(2), retainedBy: { mainView: 1 } },
    c: { id: 'c', displayTitle: 'third', updatedAt: ago(3) },
  }
  feed.publish(['a', 'b', 'c'], feedRows)
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    before,
    'the row order is untouched by where the window is pointing'
  )
  tap('Escape')
})

check('the state leads the row, and the here chip rides inside the name cell', () => {
  seed([
    { id: 'elsewhere', displayTitle: 'touched later', updatedAt: ago(0.01) },
    { id: 'here', displayTitle: 'where I am', updatedAt: ago(3), retainedBy: { mainView: 1 } },
  ])
  statusFeed.put('here', { running: false })
  statusFeed.put('here', { running: true })
  tap('f')
  const rows = rowNodes()
  // The row on screen is the second one: the attention block leads the list, so
  // the conversation that is actually running is not the one on screen here —
  // `elsewhere` is idle and `here` is in flight, which puts `here` first. The
  // check is about the columns, so it takes whichever row carries the tag.
  const hereAt = rows.findIndex((row) => hereChip(row))
  assert.ok(hereAt >= 0, 'the row on screen carries the chip')
  const tag = hereChip(rows[hereAt])
  const chip = stateChip(rows[hereAt])
  assert.ok(chip, 'and a state chip to lay out beside it')
  assert.equal(chip.style.gridColumn, '1', 'the state leads the row')
  const name = rows[hereAt].children[0]
  assert.equal(name.style.gridColumn, '2', 'the name keeps its own column')
  assert.ok(name.children.includes(tag), 'the here chip rides inside the name cell')
  assert.equal(tagButton(rows[hereAt]).style.gridColumn, '4', 'and the tag button follows actions')
  // Every row reserves the same columns, so the state and time of the other row
  // start at the same x as the ones on this row.
  assert.equal(rows[0].style.gridTemplateColumns, rows[1].style.gridTemplateColumns)
  const tracks = rightTracks(rows[hereAt])
  assert.equal(tracks.length, 4, `actions, tags, turns, time: got ${tracks.join(' | ')}`)
  assert.match(tracks.join(' '), /^\d+px \d+px \d+px \d+px$/, 'the right-hand columns are fitted once for the list')
  assert.equal(tag.style.whiteSpace, 'nowrap', 'the tag stays on one line')
  assert.equal(chip.style.justifySelf, 'start', 'the state chip starts at the same x on every row')
  assert.ok(
    rows[hereAt].children.every((cell) => cell.style.gridRow === '1'),
    'the status leads visually without creating a second implicit grid row'
  )
  assert.equal(
    rows[0].children[0].style.gridColumn,
    name.style.gridColumn,
    'and the other rows start their names at the same x'
  )
  tap('Escape')
})

check('with nothing on screen the tag column is not reserved', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  const rows = rowNodes()
  assert.equal(hereChip(rows[0]), null, 'no row claims to be where you are')
  assert.equal(
    rightTracks(rows[0]).length,
    4,
    'and the list keeps its four right-hand columns rather than an empty one'
  )
  tap('Escape')
})

check('the here chip costs no shared column', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  tap('f')
  const bare = rightTracks(rowNodes()[0]).length
  tap('Escape')
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'here', displayTitle: 'here', updatedAt: ago(2), retainedBy: { mainView: 1 } },
  ])
  tap('f')
  const rows = rowNodes()
  assert.equal(rightTracks(rows[0]).length, bare, 'the right-hand tracks stay the same')
  assert.ok(hereChip(rows[1]), 'the row on screen carries the tag')
  assert.equal(hereChip(rows[0]), null, 'a row with nothing to say carries no tag')
  assert.equal(
    rows[0].style.gridTemplateColumns,
    rows[1].style.gridTemplateColumns,
    'and it reserves the same empty column, so the two rows still line up'
  )
  tap('Escape')
})

check('a conversation on screen that the filters hide reserves no column', () => {
  // Archived on purpose is archived: the row is not drawn, so a tag nobody can
  // read must not cost every other row a column.
  registry.publish(['gone'])
  seed([
    { id: 'gone', displayTitle: 'archived but on screen', updatedAt: ago(1), retainedBy: { mainView: 1 } },
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(2) },
  ])
  tap('f')
  const rows = rowNodes()
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['fresh'],
    'the hidden conversation is off the list'
  )
  assert.equal(
    rightTracks(rows[0]).length,
    4,
    'so its tag leaves no empty column behind'
  )
  tap('Escape')
})

check('the conversation on screen is loaded even when it is outside the window', () => {
  seed([
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(0.01) },
    { id: 'stale', displayTitle: 'stale', updatedAt: ago(30) },
    { id: 'here', displayTitle: 'an old one I am in', updatedAt: ago(48), retainedBy: { mainView: 1 } },
  ])
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.deepEqual(
    state.rows.map((r) => r.id),
    ['fresh', 'here'],
    'the row on screen is pulled into today, in its own place; the rest is behind More'
  )
  assert.equal(state.rows[state.index].id, 'here', 'and the selection is on it')
  assert.equal(headerCount(), '2 / 3', 'the header still counts what is hidden')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupRecent'), expectedLabel('groupMore')],
    'the rest is under the More seat'
  )
  tap('Escape')
})

check('a hidden conversation does not jump the queue', () => {
  // Archived on purpose is archived, even while it is the one on screen: the
  // filters are not something a row order may quietly override.
  registry.publish(['gone'])
  seed([
    { id: 'gone', displayTitle: 'archived but on screen', updatedAt: ago(1), retainedBy: { mainView: 1 } },
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(2) },
  ])
  tap('f')
  assert.deepEqual(fakeWindow.__dshVim.palette().rows.map((r) => r.id), ['fresh'], 'the filters still win')
  tap('Escape')
})

check('walking the list with the keys never reveals anything', () => {
  seed([
    { id: 'fresh1', displayTitle: 'fresh 1', updatedAt: ago(1) },
    { id: 'fresh2', displayTitle: 'fresh 2', updatedAt: ago(2) },
    { id: 'old1', displayTitle: 'old 1', updatedAt: ago(20) },
    { id: 'old2', displayTitle: 'old 2', updatedAt: ago(50) },
  ])
  tap('f')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().index, 1, 'moving inside the loaded rows changes nothing else')
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 2)
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupRecent'), expectedLabel('groupMore')],
    'the older ones are behind More'
  )
  // The end of the list is not an instruction to fetch the next batch: the More
  // seat is on screen with the number behind it, so loading more is a press.
  // The walk reaches the seat, and standing on it loads nothing by itself.
  tap('d')
  const after = fakeWindow.__dshVim.palette()
  assert.equal(after.rows.length, 2, 'the down key must not add a single row')
  assert.equal(after.onMore, true, 'it steps onto the More seat, which is a place like any other')
  assert.equal(after.index, 1, 'and the row index stays where it was, behind the seat')
  assert.equal(headerCount(), '2 / 4', 'and the readout still says how much is hidden')
  assert.equal(sectionHeaders()[1].count, '2', 'the seat still counts what it is holding')
  tap('d')
  const wrapped = fakeWindow.__dshVim.palette()
  assert.equal(wrapped.onMore, false, 'stepping off the seat wraps round to the top')
  assert.equal(wrapped.rows[wrapped.index].id, 'fresh1', 'which is the first row')
  assert.equal(wrapped.rows.length, 2, 'nothing new was loaded along the way')
  tap('Escape')
})

check('clicking the More seat reveals the next batch and leaves the selection alone', () => {
  seed([
    { id: 'fresh1', displayTitle: 'fresh 1', updatedAt: ago(1) },
    { id: 'fresh2', displayTitle: 'fresh 2', updatedAt: ago(2) },
    { id: 'old1', displayTitle: 'old 1', updatedAt: ago(20) },
    { id: 'old2', displayTitle: 'old 2', updatedAt: ago(50) },
  ])
  tap('f')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 2, 'nothing is loaded until it is asked for')
  assert.equal(moreHeadingNode().style.cursor, 'pointer', 'the seat offers a pointer while it has something to give')
  clickMore()
  const after = fakeWindow.__dshVim.palette()
  assert.equal(after.rows.length, 4, 'the press loads the rest')
  assert.equal(after.rows[after.index].id, 'fresh2', 'and the selection is still the row it was on')
  assert.equal(headerCount(), '4', 'a fully revealed list drops the loaded/total split')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupRecent'), expectedLabel('groupMore')],
    'one More seat holds them all, under the browsing heading'
  )
  assert.equal(sectionHeaders()[1].count, null, 'a fully revealed More has no count left to give')
  // Nothing is left behind it, so it is a heading again: no pointer, and a press
  // on it does nothing at all.
  assert.notEqual(moreHeadingNode().style.cursor, 'pointer', 'an empty seat must not look clickable')
  const before = fakeWindow.__dshVim.palette()
  clickMore()
  assert.deepEqual(fakeWindow.__dshVim.palette().rows.length, before.rows.length, 'a press on it changes nothing')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'and it never closes the window')
  tap('Escape')
})

check('the More seat loads one batch at a time, however much is behind it', () => {
  const old = []
  for (let i = 0; i < 25; i++) {
    old.push({ id: 'old' + i, displayTitle: 'old ' + i, updatedAt: ago(20 + i) })
  }
  seed([{ id: 'fresh', displayTitle: 'fresh', updatedAt: ago(1) }, ...old])
  tap('f')
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 1, 'only the recent one is up front')
  assert.equal(sectionHeaders()[1].count, '25', 'and the seat counts all of it')
  clickMore()
  const after = fakeWindow.__dshVim.palette()
  assert.equal(after.rows.length, 21, 'one press is one batch, not the whole archive')
  assert.equal(after.index, 0, 'the selection never moved to follow the new rows')
  assert.equal(sectionHeaders()[1].count, '5', 'what is left behind is counted down')
  clickMore()
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 26, 'and the next press takes the rest')
  assert.equal(sectionHeaders()[1].count, null, 'with nothing behind it the count is gone')
  tap('Escape')
})

check('the browsing heading reveals nothing, however it is pressed', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'old', displayTitle: 'old', updatedAt: ago(30) },
  ])
  tap('f')
  const heading = listNodes().find(
    (node) => node.__attrs['data-session-id'] === undefined && String(node.children[0].textContent) === expectedLabel('groupRecent')
  )
  assert.ok(heading, 'the browsing block has a heading of its own')
  assert.notEqual(heading.style.cursor, 'pointer', 'and it must not look like something to press')
  fireOn(heading, 'mousedown', { type: 'mousedown', preventDefault() {}, stopPropagation() {} })
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 1, 'pressing it adds nothing')
  assert.equal(fakeWindow.__dshVim.palette().index, 0, 'and moves nothing')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the window stays')
  tap('Escape')
})

check('with no recent activity the newest batch is shown, not an empty window', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(30) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(40) },
    { id: 'c', displayTitle: 'c', updatedAt: ago(50) },
  ])
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.rows.length, 3, 'an idle day must not open an empty window')
  assert.deepEqual(state.rows.map((r) => r.id), ['a', 'b', 'c'])
  // The fallback is still history, so the heading must say so: the block answers
  // "did anything happen lately", and the answer here is "no". Calling these rows
  // "recent" is the one lie a heading can tell that the reader cannot check
  // without reading every row's timestamp.
  assert.equal(state.stale, true, 'the block must know it is showing history')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupHistory')],
    'and it must be named for what it holds, not for a window it never had'
  )
  tap('Escape')
})

check('a run the reader is watching keeps the window honest about the time', () => {
  // The bug this pins: freshness used to be counted after the attention blocks
  // had already taken their rows out of `rest`. On an afternoon whose only
  // recent activity was the run in flight, `rest` looked dead, the fallback
  // fired, and three-day-old conversations were listed under "Recent". The
  // window must measure the window against the whole pool, not against what is
  // left once the attention blocks have had their pick.
  seed([
    { id: 'busy', displayTitle: 'the run I am watching', updatedAt: ago(0.2) },
    { id: 'old1', displayTitle: 'three days ago', updatedAt: ago(72) },
    { id: 'old2', displayTitle: 'four days ago', updatedAt: ago(96) },
  ])
  statusFeed.put('busy', { running: true })
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.stale, false, 'a run in flight is activity: the day is not quiet')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupLive'), expectedLabel('groupMore')],
    'the old rows stay behind the seat instead of landing under a Recent heading'
  )
  assert.deepEqual(
    state.rows.map((r) => r.id),
    ['busy'],
    'and the browsing block holds nothing, because nothing in it is recent'
  )
  assert.equal(sectionHeaders()[1].count, '2', 'the seat still offers the history')
  tap('Escape')
})

check('a row waiting on the reader also keeps the day from reading as quiet', () => {
  // Same scope question, the other attention block: an approval parked five
  // minutes ago is the newest thing in the pool even though it is not in `rest`.
  seed([
    { id: 'ask', displayTitle: 'waiting on you', updatedAt: ago(0.1) },
    { id: 'old', displayTitle: 'last week', updatedAt: ago(168) },
  ])
  statusFeed.put('ask', { running: false, pendingInteraction: { kind: 'approval' } })
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.stale, false, 'something happened in the window, and the block must know it')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupMine'), expectedLabel('groupMore')],
    'the week-old row stays behind the seat rather than being dressed up as recent'
  )
  tap('Escape')
})

check('d and e move the selection and wrap at both ends', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    { id: 'b', displayTitle: 'b', updatedAt: 2000 },
    { id: 'c', displayTitle: 'c', updatedAt: 1000 },
  ])
  tap('f')
  const index = () => fakeWindow.__dshVim.palette().index
  assert.equal(index(), 0, 'the newest row starts selected')
  tap('d')
  assert.equal(index(), 1)
  tap('d')
  tap('d')
  assert.equal(index(), 0, 'moving past the end wraps to the top')
  tap('e')
  assert.equal(index(), 2, 'moving past the top wraps to the bottom')
  tap('Escape')
})

check('the arrow keys move the selection too', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 2000 },
    { id: 'b', displayTitle: 'b', updatedAt: 1000 },
  ])
  tap('f')
  tap('ArrowDown')
  assert.equal(fakeWindow.__dshVim.palette().index, 1)
  tap('ArrowUp')
  assert.equal(fakeWindow.__dshVim.palette().index, 0)
  tap('Escape')
})

check('a step down repaints the highlight, not the list', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    { id: 'b', displayTitle: 'b', updatedAt: 2000 },
    { id: 'c', displayTitle: 'c', updatedAt: 1000 },
  ])
  tap('f')
  const before = rowNodes()
  tap('d')
  const after = rowNodes()
  assert.equal(after[0], before[0], 'the row elements are kept across a move')
  assert.equal(after[0].getAttribute('aria-selected'), 'false', 'the old row gives up the mark')
  assert.equal(after[1].getAttribute('aria-selected'), 'true', 'and the new row wears it')
  assert.equal(after[0].style.boxShadow, '', 'the old row drops the selection bar')
  assert.equal(after[0].style.background, '', 'and its highlight background')
  assert.ok(String(after[1].style.boxShadow).includes('inset'), 'the new row wears the selection bar')
  assert.equal(after[1].children[0].style.fontWeight, '500', 'and its title brightens')
  assert.equal(after[0].children[0].style.fontWeight, '', 'while the old title returns to rest')
  tap('Escape')
})

check('a feed tick that changes nothing on screen keeps the rows', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    { id: 'b', displayTitle: 'b', updatedAt: 2000 },
  ])
  tap('f')
  const before = rowNodes()
  feed.publish(['a', 'b'], {
    a: { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    b: { id: 'b', displayTitle: 'b', updatedAt: 2000 },
  })
  const after = rowNodes()
  assert.equal(after[0], before[0], 'an identical snapshot does not rebuild the list')
  assert.equal(after[1], before[1])
  tap('Escape')
})

check('Enter switches to the selected conversation and closes', () => {
  opened.length = 0
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    { id: 'b', displayTitle: 'b', updatedAt: 2000 },
    { id: 'c', displayTitle: 'c', updatedAt: 1000 },
  ])
  tap('f')
  tap('d')
  const chosen = fakeWindow.__dshVim.palette().rows[1].id
  tap('Enter')
  assert.deepEqual(opened, [chosen], 'the navigator must receive the selected id')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'the window closes after switching')
})

check('the palette key goes to the conversation it opened on', () => {
  opened.length = 0
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    { id: 'b', displayTitle: 'b', updatedAt: 2000 },
    { id: 'c', displayTitle: 'c', updatedAt: 1000 },
  ])
  tap('f')
  tap('d')
  const chosen = fakeWindow.__dshVim.palette().rows[1].id
  tap('f')
  assert.deepEqual(opened, [chosen], 'f then f is one jump, not a close')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'and the window gets out of the way')
})

check('Esc is the way out; the open key only ever goes somewhere', () => {
  opened.length = 0
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  tap('f')
  tap('Escape')
  assert.deepEqual(opened, [], 'cancelling must not switch anything')
  assert.equal(fakeWindow.__dshVim.palette().open, false)

  // Nothing to go to: the key that opened the window does not close it either.
  // The window stays until you say so — that is the whole point of it.
  seed([])
  tap('f')
  assert.equal(fakeWindow.__dshVim.palette().open, true)
  tap('f')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'an empty window stays open')
  assert.deepEqual(opened, [], 'and still switches nothing')
  tap('Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'Escape is the way out')
})

checkAsync('r turns the selected row into a name box, all of it selected', async () => {
  seed([{ id: 'a', displayTitle: 'first name', updatedAt: ago(1) }])
  tap('f')
  tap('r')
  const box = renameBox()
  assert.ok(box, 'the row must carry an editable name')
  assert.equal(box.value, 'first name', 'seeded with the name it has now')
  assert.deepEqual(box.__selection, [0, 'first name'.length], 'and selected, so typing replaces it')
  assert.equal(fakeDocument.activeElement, box, 'with the caret already in it')
})

checkAsync('Enter in the name box renames the conversation', async () => {
  seed([{ id: 'a', displayTitle: 'old name', updatedAt: ago(1) }])
  tap('f')
  tap('r')
  const box = renameBox()
  typeIn(box, '  new name  ')
  pressIn(box, 'Enter')
  await flush()
  assert.equal(renames.calls.length, 1, 'the host is asked exactly once')
  assert.equal(renames.calls[0].id, 'a', 'for the selected conversation')
  assert.equal(renames.calls[0].title, 'new name', 'with the name trimmed')
  // Retaining as mainView would clear the completion reminder, exactly as it
  // would for the turn-count peek: the private source is what keeps the row honest.
  assert.notEqual(renames.calls[0].source, 'mainView', 'and never as the main view')
  assert.equal(renameBox(), null, 'the box closes once the host accepted it')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'renaming is not navigating: the window stays')
})

checkAsync('Escape cancels the rename without asking the host', async () => {
  seed([{ id: 'a', displayTitle: 'keep me', updatedAt: ago(1) }])
  tap('f')
  tap('r')
  const box = renameBox()
  typeIn(box, 'discarded')
  pressIn(box, 'Escape')
  await flush()
  assert.deepEqual(renames.calls, [], 'nothing is sent')
  assert.equal(renameBox(), null, 'and the box is gone')
  assert.ok(rowNodes()[0].textContent.includes('keep me'), 'with the old name back on the row')
})

checkAsync('an empty name is refused and the box stays open', async () => {
  seed([{ id: 'a', displayTitle: 'a name', updatedAt: ago(1) }])
  tap('f')
  tap('r')
  const box = renameBox()
  typeIn(box, '   ')
  pressIn(box, 'Enter')
  await flush()
  assert.deepEqual(renames.calls, [], 'a nameless conversation is not a name to send')
  assert.equal(renameBox(), box, 'so the box stays open to be fixed')
  assert.ok(footerText().includes(expectedLabel('renameNoName')), 'and the footer says why')
})

checkAsync('a rejected rename shows the reason and keeps the name', async () => {
  renames.result = { ok: false, error: { message: 'the host said no' } }
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  tap('f')
  tap('r')
  const box = renameBox()
  typeIn(box, 'attempt')
  pressIn(box, 'Enter')
  await flush()
  assert.equal(renames.calls.length, 1, 'the attempt was made')
  assert.equal(renameBox(), box, 'the name is not thrown away on a failure')
  assert.ok(footerText().includes('the host said no'), 'and the host reason is on screen')
})

check('typing in the name box does not drive the window', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    { id: 'b', displayTitle: 'b', updatedAt: 2000 },
  ])
  tap('f')
  tap('r')
  const box = renameBox()
  const before = fakeWindow.__dshVim.palette().index
  assert.equal(keydown('d', { target: box }), false, 'the letter belongs to the name')
  assert.equal(fakeWindow.__dshVim.palette().index, before, 'the selection must not move')
  assert.equal(keydown('f', { target: box }), false, 'and the open key must not jump away mid-edit')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the window stays open')
})

check('the plugin does not swallow a key aimed at a settings box', () => {
  // The real path has two halves, and the earlier checks only ever ran the
  // second one: the plugin's window capture listener sees the keydown FIRST
  // (capture runs before the target), and only then does the box's own handler
  // run. If the plugin ate the key there, no amount of working `onKeyDown`
  // would save the control — which is exactly the shape of "rebinding does not
  // work" a user reports.
  const box = settingsElements().find(
    (e) => e.type === 'input' && e.props['aria-label'] === expectedLabel('paletteArchive')
  )
  assert.ok(box, 'the archive box must be on the page')
  fakeDocument.activeElement = box
  const prevented = keydown('a', { target: box })
  assert.equal(prevented, false, 'a key aimed at a settings field is the field\'s, not the plugin\'s')
  assert.equal(
    fakeWindow.__dshVim.settings().paletteArchiveKey,
    'g',
    'and the plugin must not have rebound anything on its own'
  )
})

check('pressing a key in a settings box rebinds that seat', () => {
  // The checks above call `props.onSet` directly, which skips the handler the
  // user actually drives. This one runs `onFocus` + `onKeyDown` — the pair the
  // DOM produces — so a broken recorder cannot hide behind a passing `onSet`.
  // The box is the inner `input`; `KeyRow` is the component around it.
  const boxes = settingsElements().filter(
    (e) => e.type === 'input' && typeof e.props.onKeyDown === 'function' && e.props.readOnly === true
  )
  assert.ok(boxes.length >= 12, `every rebindable seat needs a box, got ${boxes.length}`)
  const box = boxes.find((e) => e.props['aria-label'] === expectedLabel('paletteArchive'))
  assert.ok(box, 'the archive box must be on the page')
  assert.equal(box.props.value, 'G', 'it shows the shipped key before anything is pressed')

  box.props.onFocus()
  let blurred = false
  box.props.onKeyDown({
    key: 'a',
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault() {},
    stopPropagation() {},
    target: {
      blur() {
        blurred = true
      },
    },
  })
  assert.equal(fakeWindow.__dshVim.settings().paletteArchiveKey, 'a', 'the pressed key must be stored')
  assert.ok(blurred, 'and the box must hand focus back so the next box is clickable')

  // And the page must show it, which is the part the user sees.
  const after = settingsElements().find(
    (e) => e.type === 'input' && e.props['aria-label'] === expectedLabel('paletteArchive')
  )
  assert.equal(after.props.value, 'A', 'the box must read back the new key')
})

check('Escape in a settings box leaves the binding alone', () => {
  const box = settingsElements().find(
    (e) => e.type === 'input' && e.props['aria-label'] === expectedLabel('paletteArchive')
  )
  box.props.onFocus()
  let blurred = false
  box.props.onKeyDown({
    key: 'Escape',
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault() {},
    stopPropagation() {},
    target: {
      blur() {
        blurred = true
      },
    },
  })
  assert.equal(
    fakeWindow.__dshVim.settings().paletteArchiveKey,
    'g',
    'cancelling must not rebind anything'
  )
  assert.ok(blurred, 'but it still leaves the box')
})

check('a key that collides in its group is refused, and the page says so', () => {
  // The archive seat shares the task-window group, so taking the open key is a
  // conflict. The user has to be told: a box that silently does nothing reads
  // as a broken control.
  const box = settingsElements().find(
    (e) => e.type === 'input' && e.props['aria-label'] === expectedLabel('paletteArchive')
  )
  box.props.onFocus()
  box.props.onKeyDown({
    key: 'f',
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    preventDefault() {},
    stopPropagation() {},
    target: { blur() {} },
  })
  assert.equal(fakeWindow.__dshVim.settings().paletteArchiveKey, 'g', 'the collision must be refused')
  // The wording goes through the component's own error state, which is what the
  // page renders. Re-rendering here would start that state empty again — the
  // stub resets between renders — so the setter is read directly, which is the
  // same fact: `setError` was handed the conflict sentence.
  assert.ok(
    ReactStub.setters.includes(expectedLabel('conflict')),
    'and the conflict must be written on the page'
  )
})

checkAsync('g archives the selected conversation through the host', async () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  tap('d')
  assert.deepEqual(renderedRowIds(), ['a', 'b'], 'b is selected after one move down')
  tap('g')
  await flush()
  assert.equal(archives.calls.length, 1, 'the host archive action was called once')
  assert.equal(archives.calls[0].sessionId, 'b', 'and for the selected row, not the one on screen')
  assert.equal(archives.calls[0].stopActivity, false, 'and never with stopActivity')
  assert.ok(!renderedRowIds().includes('b'), 'the archived row leaves the list')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the window stays open for the next one')
  assert.deepEqual(opened, [], 'archiving is not switching')
})

checkAsync('the archive key never stops a running turn', async () => {
  // The host refuses a busy session unless the caller asks it to stop the work.
  // This plugin must not ask: one keystroke destroying a running task is the
  // worst accident available here, which is the rule Escape already follows.
  seed([{ id: 'busy', displayTitle: 'busy', updatedAt: ago(1) }])
  archives.active.add('busy')
  tap('f')
  tap('g')
  await flush()
  assert.equal(archives.calls.length, 1, 'the attempt reached the host')
  assert.equal(archives.calls[0].stopActivity, false, 'without asking it to stop anything')
  assert.deepEqual(archives.stopped, [], 'so no work was stopped')
  assert.ok(renderedRowIds().includes('busy'), 'and the row is still there')
  assert.ok(
    footerText().includes(expectedLabel('archiveActive')),
    'the footer tells the user to stop it first'
  )
})

checkAsync('an unarchivable session keeps its row and shows the host reason', async () => {
  archives.failure = { error: { message: 'the host said no' } }
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  tap('f')
  tap('g')
  await flush()
  assert.ok(renderedRowIds().includes('a'), 'a failure must not remove the row')
  assert.ok(footerText().includes('the host said no'), 'and the host reason is on screen')
})

check('the archive key cannot collide with the rest of its group', () => {
  assert.equal(
    fakeWindow.__dshVim.update({ paletteArchiveKey: 'f' }).error,
    'conflict',
    'the archive key shares the task window group'
  )
  assert.equal(fakeWindow.__dshVim.settings().paletteArchiveKey, 'g')
  assert.equal(
    fakeWindow.__dshVim.update({ paletteArchiveKey: 'o' }).error,
    'conflict',
    'and it may not take the switch key either'
  )
})

check('the footer advertises the archive key', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  tap('f')
  assert.ok(
    footerText().includes('g ' + expectedLabel('archive')),
    'the footer names the key that archives the selected conversation'
  )
  tap('Escape')
})

checkAsync('p pins the selected row at the top of its workspace, and p again unpins it', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'first', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'second', updatedAt: ago(2) },
  ])
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a', 'b'])
  tap('d')
  tap('p')
  await flush()
  assert.deepEqual(pins.calls, [{ sessionId: 'b', pinned: true }], 'the host pin action is used')
  assert.deepEqual(renderedRowIds(), ['b', 'a'], 'the pinned row leads its workspace')
  assert.deepEqual(fakeWindow.__dshVim.palette().pinned, ['b'], 'the host pin record is read back')
  const marker = rowNodes()[0].children[0].children.find((c) => c.getAttribute('data-role') === 'pin')
  assert.ok(marker, 'the pinned row carries a visible mark')
  assert.equal(marker.textContent, expectedLabel('pinned'))
  assert.equal(
    rowNodes()[0].children[0].children.indexOf(marker),
    rowNodes()[0].children[0].children.length - 1,
    'the pin tag sits after the conversation name'
  )
  tap('p')
  await flush()
  assert.deepEqual(pins.calls[1], { sessionId: 'b', pinned: false }, 'the second press unpins')
  assert.deepEqual(renderedRowIds(), ['a', 'b'], 'and the row returns to its fixed place')
  assert.equal(
    rowNodes()[1].children[0].children.some((c) => c.getAttribute('data-role') === 'pin'),
    false,
    'the mark comes off with the pin'
  )
  tap('Escape')
})

check('a pin made in the sidebar is already at the top of its workspace', () => {
  registry.publish(
    [],
    [{ workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b', 'c'] }],
    ['c']
  )
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: todayAt(3) },
    { id: 'b', displayTitle: 'b', updatedAt: todayAt(2) },
    { id: 'c', displayTitle: 'c', updatedAt: todayAt(1) },
  ])
  tap('f')
  assert.deepEqual(renderedRowIds(), ['c', 'a', 'b'], 'host pins lead without disturbing the rest of the order')
  assert.ok(
    rowNodes()[0].children[0].children.some((child) => child.getAttribute('data-role') === 'pin'),
    'and the row shows it was pinned'
  )
  tap('Escape')
})

checkAsync('archiving in a workspace keeps the workspace heading and the remaining order', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b', 'c'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'c', updatedAt: ago(3) },
  ])
  tap('f')
  tap('d')
  tap('g')
  await flush()
  assert.deepEqual(renderedRowIds(), ['a', 'c'], 'the archived row leaves, the rest keep their places')
  assert.deepEqual(sectionNames(), ['dsh-vim'], 'the workspace heading stays')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the window stays open')
})

check('the rename key cannot collide with the rest of its group', () => {
  const rejected = fakeWindow.__dshVim.update({ paletteRenameKey: 'f' })
  assert.equal(rejected.error, 'conflict', 'the open key and the rename key are one group')
  assert.equal(fakeWindow.__dshVim.settings().paletteRenameKey, 'r')

  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  fakeWindow.__dshVim.update({ paletteRenameKey: 'y' })
  tap('f')
  tap('r')
  assert.equal(renameBox(), null, 'the old key must stop renaming')
  tap('y')
  assert.ok(renameBox(), 'and the new one must start')
  tap('Escape')
})

check('rows are grouped under their workspace, and the heading says which', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: 'G:\\桌面\\dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: 'G:\\work\\api-service', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'in a named folder', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'in another folder', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'loose', updatedAt: ago(3) },
  ])
  tap('f')
  const rows = rowNodes()
  assert.deepEqual(
    sectionNames(),
    ['dsh-vim', 'api-service', expectedLabel('groupUngrouped')],
    'each workspace is a fixed heading, and loose rows get their own'
  )
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['a', 'b', 'c'],
    'rows stay under the workspace they belong to'
  )
  assert.equal(folderPrefix(rows[0]), null, 'the heading already names the workspace')
  assert.equal(folderPrefix(rows[1]), null, 'so no row repeats it as a prefix')
  assert.equal(folderPrefix(rows[2]), null, 'and the loose row keeps just its name')
  assert.equal(nameText(rows[0]), 'in a named folder', 'the name is the whole name cell')
  tap('Escape')
})

check('workspace order is fixed, not recency order', () => {
  registry.publish([], [
    { workspaceId: 'w2', title: 'second', path: 'G:\\work\\second', sessionIds: ['c'] },
    { workspaceId: 'w1', title: 'first', path: 'G:\\work\\first', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'c', updatedAt: ago(3) },
  ])
  tap('f')
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['c', 'a', 'b'],
    'the registry workspace order decides; recency does not lift a row across groups'
  )
  assert.deepEqual(
    sectionNames(),
    ['second', 'first'],
    'each workspace names its own block'
  )
  tap('Escape')
})

check('every conversation active today is shown and there is no More seat in workspace mode', () => {
  const was = Date.now()
  const noon = new Date(was)
  noon.setHours(12, 0, 0, 0)
  setNow(noon.getTime())
  try {
    const busy = []
    for (let i = 0; i < 30; i++) busy.push('busy' + i)
    registry.publish([], [
      { workspaceId: 'w1', title: 'busy', path: 'G:\\work\\busy', sessionIds: busy },
      { workspaceId: 'w2', title: 'quiet', path: 'G:\\work\\quiet', sessionIds: ['q1', 'q2'] },
    ])
    const rows = busy.map((id, i) => ({ id, displayTitle: id, updatedAt: i < 6 ? ago(1) : ago(30) }))
    rows.push({ id: 'q1', displayTitle: 'q1', updatedAt: ago(0.5) })
    rows.push({ id: 'q2', displayTitle: 'q2', updatedAt: ago(30) })
    seed(rows)
    tap('f')
    const shown = fakeWindow.__dshVim.palette().rows.map((r) => r.id)
    assert.deepEqual(shown, busy.slice(0, 6).concat(['q1']), 'all today-active rows show, regardless of the workspace share')
    assert.ok(!sectionNames().includes(expectedLabel('groupMore')), 'there is no More seat to open old rows')
    assert.equal(moreHeadingNode(), null, 'and nothing offers older conversations as a paging seat')
    tap('Escape')
  } finally {
    setNow(was)
  }
})

check('a workspace with nothing active today is not listed', () => {
  const was = Date.now()
  const noon = new Date(was)
  noon.setHours(12, 0, 0, 0)
  setNow(noon.getTime())
  try {
    registry.publish([], [
      { workspaceId: 'w1', title: 'first', path: 'G:\\work\\first', sessionIds: ['a0', 'a1', 'a2'] },
    ])
    seed([
      { id: 'a0', displayTitle: 'a0', updatedAt: ago(50) },
      { id: 'a1', displayTitle: 'a1', updatedAt: ago(30) },
      { id: 'a2', displayTitle: 'a2', updatedAt: ago(40) },
    ])
    tap('f')
    assert.deepEqual(fakeWindow.__dshVim.palette().rows.map((r) => r.id), [], 'nothing active today means no rows')
    assert.equal(findRoles(taskWindowHost(), 'section-name').length, 0, 'and the quiet workspace heading goes with them')
    const toggle = findRoles(taskWindowHost(), 'f-restore')[0]
    assert.equal(toggle.style.display, 'none', 'with no earlier content day there is nothing to restore')
    tap('Escape')
  } finally {
    setNow(was)
  }
})

check('updatedAt and sidebar recency never reorder a workspace', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'fixed', path: 'G:\\work\\fixed', sessionIds: ['a', 'b', 'c'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'c', updatedAt: ago(3) },
  ])
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a', 'b', 'c'], 'the first sight fixes the order')
  // The feed now says c is newest, and the sidebar's member list has moved c
  // to the top; none of that is allowed to move a row here.
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: todayAt(1) },
    { id: 'b', displayTitle: 'b', updatedAt: todayAt(2) },
    { id: 'c', displayTitle: 'c', updatedAt: todayAt(3) },
  ])
  registry.publish([], [
    { workspaceId: 'w1', title: 'fixed', path: 'G:\\work\\fixed', sessionIds: ['c', 'a', 'b'] },
  ])
  assert.deepEqual(renderedRowIds(), ['a', 'b', 'c'], 'a processed conversation does not jump to the top')
  tap('Escape')
})

check('a new conversation is added at the bottom once, and then keeps its place', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'fixed', path: 'G:\\work\\fixed', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a', 'b'])
  tap('Escape')
  registry.publish([], [
    { workspaceId: 'w1', title: 'fixed', path: 'G:\\work\\fixed', sessionIds: ['new', 'a', 'b'] },
  ])
  seed([
    { id: 'new', displayTitle: 'new', updatedAt: ago(0.01) },
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a', 'b', 'new'], 'the new row joins the bottom once')
  tap('Escape')
})

/** The mounted task window host element, or null. */
function taskWindowHost() {
  return body.children[body.children.length - 1] || null
}

/** Every node under a root carrying a data-role, in document order. */
function findRoles(root, role) {
  const out = []
  if (!root) return out
  ;(function walk(node) {
    if (node.getAttribute && node.getAttribute('data-role') === role) out.push(node)
    for (const child of node.children || []) walk(child)
  })(root)
  return out
}

checkAsync('the configuration dialog owns workspace visibility and order', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'first', path: 'G:\\work\\first', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'second', path: 'G:\\work\\second', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  assert.equal(findRoles(taskWindowHost(), 'workspace-up').length, 0, 'the list carries no move arrows')
  assert.equal(findRoles(taskWindowHost(), 'workspace-down').length, 0)
  assert.equal(findRoles(taskWindowHost(), 'filter-workspace').length, 0, 'and no filter chips')
  assert.ok(findRoles(taskWindowHost(), 'config-open')[0], 'the header offers the configuration button')
  tap('c')
  assert.ok(findRoles(taskWindowHost(), 'palette-config')[0], 'the configuration dialog opens over the list')
  opened.length = 0
  const rows = findRoles(taskWindowHost(), 'config-row')
  assert.deepEqual(rows.map((row) => row.getAttribute('data-workspace-id')), ['w1', 'w2'])
  const down = findRoles(rows[0], 'config-down')[0]
  assert.ok(down, 'each workspace row offers a down button')
  fireOn(down, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(workspaceMoves.calls, [{ workspaceId: 'w1', beforeWorkspaceId: undefined }])
  assert.deepEqual(
    registry.getSnapshot().items.map((item) => item.workspaceId),
    ['w2', 'w1'],
    'the host workspace order changes, so the sidebar follows it too'
  )
  assert.deepEqual(renderedRowIds(), ['b', 'a'], 'the blocks swap in the window')
  assert.deepEqual(opened, [], 'and switches nothing')
  assert.deepEqual(
    findRoles(taskWindowHost(), 'config-row').map((row) => row.getAttribute('data-workspace-id')),
    ['w2', 'w1'],
    'the dialog redraws in the new order'
  )
  const up = findRoles(findRoles(taskWindowHost(), 'config-row')[1], 'config-up')[0]
  assert.ok(up, 'the moved workspace now offers an up button')
  fireOn(up, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(workspaceMoves.calls[1], { workspaceId: 'w1', beforeWorkspaceId: 'w2' })
  assert.deepEqual(renderedRowIds(), ['a', 'b'])
  tap('Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'Escape closes only the dialog')
  assert.equal(findRoles(taskWindowHost(), 'palette-config').length, 0, 'and the dialog is gone')
  tap('Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'a second Escape leaves the window')
})

/** The search field of the mounted task window, or null. */
function searchField() {
  const host = body.children[body.children.length - 1]
  if (!host) return null
  const stack = [host]
  while (stack.length) {
    const node = stack.pop()
    if (node.getAttribute && node.getAttribute('data-role') === 'search') return node
    for (const child of node.children || []) stack.push(child)
  }
  return null
}

check('the search key focuses the field, and typing filters workspaces and titles', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['c'] },
  ])
  seed([
    { id: 'a', displayTitle: 'search box work', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'other task', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'endpoint fix', updatedAt: ago(3) },
  ])
  tap('f')
  tap('/')
  const field = searchField()
  assert.ok(field, 'the window carries a search field')
  assert.equal(fakeDocument.activeElement, field, 'the search key moves the caret into it')
  field.value = 'endpoint'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), ['c'], 'a conversation title match filters the list')
  field.value = 'dsh-vim'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), ['a', 'b'], 'a workspace name match keeps all of its rows')
  field.value = 'nothing matches'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), [], 'no match leaves no rows')
  pressIn(field, 'Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'Escape in the field clears the query first')
  assert.deepEqual(renderedRowIds(), ['a', 'b', 'c'], 'and the full list comes back')
  pressIn(field, 'Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'a second Escape leaves the window')
})

check('space in the task window focuses the search box too', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'alpha', updatedAt: ago(1) }])
  tap('f')
  assert.equal(tap(' '), true, 'space belongs to the window while it is open')
  const field = searchField()
  assert.ok(field, 'the window carries a search field')
  assert.equal(fakeDocument.activeElement, field, 'space moves the caret into the search box')
  assert.equal(keydown(' ', { target: field }), false, 'inside the box a space is still a space to type')
})

check('Enter in the search box leaves the field so d / e work again', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'alpha', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'beta', updatedAt: ago(2) },
  ])
  tap('f')
  tap(' ')
  const field = searchField()
  assert.equal(fakeDocument.activeElement, field, 'the search field holds the caret')
  field.value = 'a'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), ['a', 'b'], 'both titles match the query')
  pressIn(field, 'Enter')
  assert.equal(fakeDocument.activeElement, body, 'Enter leaves the search field')
  assert.equal(opened.length, 0, 'and does not open a conversation')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the task window stays open')
  assert.deepEqual(renderedRowIds(), ['a', 'b'], 'the filtered list stays as it was')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().index, 1, 'd moves the selection again')
  tap('Escape')
})

check('the search box clears on Escape without closing the window', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'alpha', updatedAt: ago(1) }])
  tap('f')
  tap('/')
  const field = searchField()
  field.value = 'zzz'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), [])
  pressIn(field, 'Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the window stays open')
  assert.deepEqual(renderedRowIds(), ['a'], 'and the query is cleared')
})

check('search reaches hidden workspaces and hidden conversations', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['c'] },
  ])
  seed([
    { id: 'a', displayTitle: 'alpha', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'beta hidden', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'gamma', updatedAt: ago(3) },
  ])
  tap('f')
  const bRow = rowNodes().find((node) => node.getAttribute('data-session-id') === 'b')
  fireOn(findRoles(bRow, 'row-hide')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  tap('c')
  const w2Row = findRoles(taskWindowHost(), 'config-row').find((node) => node.getAttribute('data-workspace-id') === 'w2')
  fireOn(findRoles(w2Row, 'config-toggle')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  tap('Escape')
  tap('Escape')
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a'], 'both the hidden row and the hidden workspace stay off the plain list')
  tap('/')
  const field = searchField()
  field.value = 'beta'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), ['b'], 'a hidden conversation is searchable')
  field.value = 'api-service'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), ['c'], 'a hidden workspace is searchable by name')
  field.value = 'gamma'
  fireOn(field, 'input', { type: 'input' })
  assert.deepEqual(renderedRowIds(), ['c'], 'its conversations are searchable by title')
  pressIn(field, 'Escape')
  assert.deepEqual(renderedRowIds(), ['a'], 'clearing the query restores the hidden filters')
  tap('Escape')
})

check('workspace visibility is configured in the dialog and remembered', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  tap('c')
  const row = findRoles(taskWindowHost(), 'config-row').find((node) => node.getAttribute('data-workspace-id') === 'w2')
  assert.ok(row, 'each workspace has a configuration row')
  const toggle = findRoles(row, 'config-toggle')[0]
  assert.ok(toggle, 'the row carries a show/hide toggle')
  fireOn(toggle, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a'], 'the hidden workspace is gone')
  assert.deepEqual(sectionNames(), ['dsh-vim'], 'its heading goes with it')
  assert.ok(stored.has('dsh-vim/filter/v1'), 'the filter is remembered for later opens')
  tap('Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'Escape closes the dialog, not the window')
  tap('Escape')
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a'], 'reopening keeps the hidden workspace hidden')
  tap('c')
  const again = findRoles(taskWindowHost(), 'config-row').find((node) => node.getAttribute('data-workspace-id') === 'w2')
  assert.equal(findRoles(again, 'config-toggle')[0].getAttribute('aria-pressed'), 'false', 'the toggle reflects the hidden workspace')
  const all = findRoles(taskWindowHost(), 'config-select-all')[0]
  assert.ok(all, 'there is a Select all button')
  fireOn(all, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a', 'b'], 'and pressing it restores both')
  const done = findRoles(taskWindowHost(), 'config-done')[0]
  assert.ok(done, 'the dialog has a done button')
  fireOn(done, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(findRoles(taskWindowHost(), 'palette-config').length, 0, 'Done closes the dialog')
  tap('Escape')
})

check('a hidden workspace shows again when a new session arrives, and can be hidden again', () => {
  const w1 = { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] }
  const w2 = { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] }
  registry.publish([], [w1, w2])
  const bAt = ago(2)
  const cAt = ago(0.5)
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: bAt },
  ])
  tap('f')
  tap('c')
  const row = () => findRoles(taskWindowHost(), 'config-row').find((node) => node.getAttribute('data-workspace-id') === 'w2')
  fireOn(findRoles(row(), 'config-toggle')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a'], 'hiding the workspace hides the sessions it held')
  assert.deepEqual(
    JSON.parse(stored.get('dsh-vim/filter/v1')),
    { 'w:w2': { b: bAt } },
    'the hide remembers each session it covered and its content time'
  )
  registry.publish([], [w1, { ...w2, sessionIds: ['b', 'c'] }])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'c', updatedAt: cAt },
  ])
  assert.deepEqual(renderedRowIds(), ['a', 'b', 'c'], 'a new session brings its hidden workspace back')
  assert.equal(
    findRoles(row(), 'config-toggle')[0].getAttribute('aria-pressed'),
    'true',
    'and the dialog shows it as shown'
  )
  fireOn(findRoles(row(), 'config-toggle')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a'], 'hiding it again hides the new session too')
  assert.deepEqual(
    JSON.parse(stored.get('dsh-vim/filter/v1')),
    { 'w:w2': { b: bAt, c: cAt } },
    'with a fresh snapshot'
  )
  tap('Escape')
  tap('Escape')
})

check('a hidden workspace comes back when one of its conversations is updated later today', () => {
  const was = Date.now()
  const noon = new Date(was)
  noon.setHours(12, 0, 0, 0)
  setNow(noon.getTime())
  try {
    const w1 = { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] }
    const w2 = { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] }
    registry.publish([], [w1, w2])
    const bAt = ago(2)
    seed([
      { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
      { id: 'b', displayTitle: 'b', updatedAt: bAt },
    ])
    tap('f')
    tap('c')
    const row = () => findRoles(taskWindowHost(), 'config-row').find((node) => node.getAttribute('data-workspace-id') === 'w2')
    fireOn(findRoles(row(), 'config-toggle')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
    assert.deepEqual(renderedRowIds(), ['a'], 'hiding the workspace covers its current conversation')
    assert.deepEqual(
      JSON.parse(stored.get('dsh-vim/filter/v1')),
      { 'w:w2': { b: bAt } },
      'the hide remembers the content time of the conversation it covered'
    )
    const later = noon.getTime() + 60 * 60 * 1000
    setNow(later)
    seed([
      { id: 'a', displayTitle: 'a', updatedAt: ago(2) },
      { id: 'b', displayTitle: 'b', updatedAt: later },
    ])
    assert.deepEqual(renderedRowIds(), ['a', 'b'], 'new activity today brings the hidden workspace back')
    assert.equal(findRoles(row(), 'config-toggle')[0].getAttribute('aria-pressed'), 'true', 'and the dialog shows it as shown')
    assert.deepEqual(JSON.parse(stored.get('dsh-vim/filter/v1')), {}, 'the stale hide is cleared')
    tap('Escape')
    tap('Escape')
  } finally {
    setNow(was)
  }
})

check('a hidden workspace stored in the old id-only snapshot yields to content today', () => {
  const was = Date.now()
  const noon = new Date(was)
  noon.setHours(12, 0, 0, 0)
  setNow(noon.getTime())
  try {
    registry.publish([], [
      { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
      { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
    ])
    seed([
      { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
      { id: 'b', displayTitle: 'b', updatedAt: ago(1) },
    ])
    fakeStorage.setItem('dsh-vim/filter/v1', JSON.stringify({ 'w:w2': ['b'] }))
    tap('f')
    assert.deepEqual(renderedRowIds(), ['a', 'b'], 'a hidden workspace with content today shows again')
    assert.deepEqual(JSON.parse(stored.get('dsh-vim/filter/v1')), {}, 'and the stale hide is cleared')
    tap('Escape')
  } finally {
    setNow(was)
  }
})

check('the configuration dialog searches workspaces, and Clear/Select all scope to the search', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
    { workspaceId: 'w3', title: 'api-admin', path: '/work/api-admin', sessionIds: ['c'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'c', updatedAt: ago(3) },
  ])
  tap('f')
  tap('c')
  const search = findRoles(taskWindowHost(), 'config-search')[0]
  assert.ok(search, 'the configuration dialog carries a search field')
  search.value = 'api'
  fireOn(search, 'input', { type: 'input' })
  assert.deepEqual(
    findRoles(taskWindowHost(), 'config-row').map((row) => row.getAttribute('data-workspace-id')),
    ['w2', 'w3'],
    'only the matching workspaces are listed'
  )
  const clear = findRoles(taskWindowHost(), 'config-clear')[0]
  assert.ok(clear, 'the dialog has a Clear button')
  fireOn(clear, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a'], 'Clear hid the matched workspaces only')
  assert.ok(findRoles(taskWindowHost(), 'config-toggle').every((node) => node.getAttribute('aria-pressed') === 'false'))
  const selectAll = findRoles(taskWindowHost(), 'config-select-all')[0]
  fireOn(selectAll, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a', 'b', 'c'], 'Select all shows the matched workspaces again')
  search.value = 'nothing matches'
  fireOn(search, 'input', { type: 'input' })
  assert.deepEqual(findRoles(taskWindowHost(), 'config-row'), [], 'no match leaves no rows')
  pressIn(search, 'Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'Escape in the search clears it first')
  assert.equal(findRoles(taskWindowHost(), 'config-row').length, 3, 'and the whole list comes back')
  tap('Escape')
  tap('Escape')
})

check('conversation rows are indented under their workspace heading', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  const previousCreateElementNS = fakeDocument.createElementNS
  fakeDocument.createElementNS = (_namespace, tag) => el({ tag: String(tag) })
  try {
    tap('f')
    const header = listNodes()[0]
    const row = rowNodes()[0]
    assert.equal(header.style.padding, '15px 10px 7px', 'the heading sets its own left edge')
    assert.equal(row.style.padding, '0 8px 0 12px', 'the conversation row keeps the list gutter')
    const folder = header.children[0].children.find((node) => node.getAttribute('data-role') === 'section-folder')
    assert.ok(folder, 'the workspace heading leads with a folder icon')
    assert.notEqual(folder.textContent, '📁', 'the folder icon is monochrome, not a coloured emoji')
    const svg = folder.children[0]
    assert.equal(svg.getAttribute('width'), '16', 'the icon uses the sidebar\'s 16px size')
    assert.equal(svg.getAttribute('height'), '16')
    assert.equal(svg.getAttribute('stroke-width'), '1', 'and the sidebar artwork\'s 1px stroke')
    const paths = svg.children.filter((node) => node.tagName === 'path')
    assert.equal(paths.length, 2, 'the sidebar folder icon has the outline and its fold line')
    assert.equal(paths[0].getAttribute('vector-effect'), 'non-scaling-stroke', 'the stroke stays 1px at any zoom')
    assert.equal(paths[0].getAttribute('d'), 'M1.50439 3.11059C1.50439 2.55831 1.95211 2.1106 2.50439 2.1106H5.43389C5.67773 2.1106 5.91318 2.19969 6.09593 2.36113L7.71649 3.79265C7.89924 3.95409 8.1347 4.04319 8.3785 4.04319H13.4958C14.0481 4.04319 14.4958 4.4909 14.4958 5.04319V12.8894C14.4958 13.4417 14.0481 13.8894 13.4958 13.8894H2.50439C1.95211 13.8894 1.50439 13.4417 1.50439 12.8894V4.04319V3.11059Z', 'and carries the sidebar\'s own outline geometry')
    tap('Escape')
  } finally {
    fakeDocument.createElementNS = previousCreateElementNS
  }
})

check('the ungrouped bucket can be hidden from the configuration dialog', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([
    { id: 'a', displayTitle: 'in a workspace', updatedAt: ago(1) },
    { id: 'loose', displayTitle: 'loose one', updatedAt: ago(2) },
  ])
  tap('f')
  assert.deepEqual(sectionNames(), ['dsh-vim', expectedLabel('groupUngrouped')], 'the ungrouped bucket has a heading')
  tap('c')
  const rows = findRoles(taskWindowHost(), 'config-row')
  const loose = rows.find((row) => row.getAttribute('data-workspace-id') === '')
  assert.ok(loose, 'the ungrouped bucket has its own configuration row')
  assert.equal(findRoles(loose, 'config-up').length, 0, 'it carries no move buttons')
  assert.equal(findRoles(loose, 'config-down').length, 0)
  const toggle = findRoles(loose, 'config-toggle')[0]
  fireOn(toggle, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a'], 'unchecking it hides the ungrouped conversations')
  assert.deepEqual(sectionNames(), ['dsh-vim'], 'and their heading goes away')
  tap('Escape')
  tap('Escape')
})

checkAsync('dragging a configuration row moves it straight to the drop spot', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'first', path: '/work/first', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'second', path: '/work/second', sessionIds: ['b'] },
    { workspaceId: 'w3', title: 'third', path: '/work/third', sessionIds: ['c'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'c', updatedAt: ago(3) },
  ])
  tap('f')
  tap('c')
  const rows = findRoles(taskWindowHost(), 'config-row')
  assert.equal(rows.length, 3)
  rows[0].__rect = { top: 0, height: 32 }
  rows[1].__rect = { top: 32, height: 32 }
  rows[2].__rect = { top: 64, height: 32 }
  fireOn(rows[0], 'dragstart', { dataTransfer: { setData() {}, effectAllowed: '' } })
  fireOn(rows[2], 'dragover', {
    clientY: 90,
    preventDefault() {},
    dataTransfer: { dropEffect: '' },
  })
  assert.equal(rows[2].getAttribute('data-drop'), 'after', 'the drop line shows below the last row')
  fireOn(rows[2], 'drop', {
    clientY: 90,
    preventDefault() {},
    stopPropagation() {},
  })
  await flush()
  assert.deepEqual(
    registry.getSnapshot().items.map((item) => item.workspaceId),
    ['w2', 'w3', 'w1'],
    'one drag moves the workspace straight to the end'
  )
  assert.deepEqual(renderedRowIds(), ['b', 'c', 'a'], 'and the list follows')
  assert.deepEqual(
    findRoles(taskWindowHost(), 'config-row').map((row) => row.getAttribute('data-workspace-id')),
    ['w2', 'w3', 'w1'],
    'the dialog redraws in the dropped order'
  )
  tap('Escape')
  tap('Escape')
})

check('the configuration dialog carries no separate sync button', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'first', path: '/work/first', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'second', path: '/work/second', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  tap('c')
  assert.equal(findRoles(taskWindowHost(), 'config-sync').length, 0, 'drag and the arrows sync straight away')
  tap('Escape')
  tap('Escape')
})

checkAsync('a row action archives that conversation through the host', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  opened.length = 0
  const row = rowNodes().find((node) => node.getAttribute('data-session-id') === 'b')
  const button = findRoles(row, 'row-archive')[0]
  assert.ok(button, 'each row offers an archive button')
  fireOn(button, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(archives.calls.map((call) => call.sessionId), ['b'], 'the host archives that row')
  assert.deepEqual(opened, [], 'the press does not open the conversation')
  assert.ok(!renderedRowIds().includes('b'), 'the archived row leaves the list')
  tap('Escape')
})

check('the hide button removes a conversation until it shows new activity', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  const row = rowNodes().find((node) => node.getAttribute('data-session-id') === 'b')
  const button = findRoles(row, 'row-hide')[0]
  assert.ok(button, 'each row offers a hide button')
  fireOn(button, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(renderedRowIds(), ['a'], 'the hidden row leaves the list')
  assert.ok(stored.has('dsh-vim/f-visibility/v1'), 'the hide is remembered in the visibility store')
  tap('Escape')
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a'], 'reopening keeps it hidden')
  tap('Escape')
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: Date.now() },
  ])
  tap('f')
  assert.deepEqual(renderedRowIds(), ['a', 'b'], 'new activity brings it back')
  tap('Escape')
})

check('opening a conversation from F scrolls its sidebar row into view', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  let revealed = 0
  const row = el({ tag: 'DIV' })
  row.setAttribute('data-row-key', 'session:a')
  row.scrollIntoView = () => { revealed++ }
  sidebar.appendChild(row)
  try {
    opened.length = 0
    tap('f')
    tap('Enter')
    assert.deepEqual(opened, ['a'], 'the conversation is opened')
    assert.equal(revealed, 1, 'and the sidebar row is revealed')
  } finally {
    sidebar.removeChild(row)
  }
})

check('opening a conversation waits for its sidebar row and opens a folded workspace', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  let revealed = 0
  const workspaceRow = el({ tag: 'DIV' })
  workspaceRow.setAttribute('data-row-key', 'workspace:w1')
  workspaceRow.setAttribute('aria-expanded', 'false')
  const sessionRow = el({ tag: 'DIV' })
  sessionRow.setAttribute('data-row-key', 'session:a')
  sessionRow.scrollIntoView = () => { revealed++ }
  workspaceRow.click = () => {
    workspaceRow.setAttribute('aria-expanded', 'true')
    sidebar.appendChild(sessionRow)
  }
  sidebar.appendChild(workspaceRow)
  try {
    opened.length = 0
    tap('f')
    tap('Enter')
    assert.deepEqual(opened, ['a'], 'the conversation is opened')
    assert.equal(revealed, 0, 'the folded workspace has not rendered the row yet')
    clock.advance(64)
    assert.equal(workspaceRow.getAttribute('aria-expanded'), 'true', 'the folded workspace opens')
    assert.equal(revealed, 1, 'and the rendered row is scrolled into view')
  } finally {
    if (sessionRow.parentNode) sidebar.removeChild(sessionRow)
    sidebar.removeChild(workspaceRow)
  }
})

check('opening a conversation expands a sidebar session overflow to reach its row', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  let revealed = 0
  const workspaceRow = el({ tag: 'DIV' })
  workspaceRow.setAttribute('data-row-key', 'workspace:w1')
  workspaceRow.setAttribute('aria-expanded', 'true')
  const overflow = el({ tag: 'BUTTON' })
  overflow.setAttribute('data-row-key', 'overflow:w1')
  overflow.setAttribute('aria-expanded', 'false')
  const sessionRow = el({ tag: 'DIV' })
  sessionRow.setAttribute('data-row-key', 'session:a')
  sessionRow.scrollIntoView = () => { revealed++ }
  overflow.click = () => {
    overflow.setAttribute('aria-expanded', 'true')
    sidebar.appendChild(sessionRow)
  }
  sidebar.appendChild(workspaceRow)
  sidebar.appendChild(overflow)
  try {
    opened.length = 0
    tap('f')
    tap('Enter')
    assert.equal(revealed, 0, 'the session is still hidden behind the overflow button')
    clock.advance(64)
    assert.equal(overflow.getAttribute('aria-expanded'), 'true', 'the overflow expands')
    assert.equal(revealed, 1, 'and the revealed row is scrolled into view')
  } finally {
    if (sessionRow.parentNode) sidebar.removeChild(sessionRow)
    sidebar.removeChild(overflow)
    sidebar.removeChild(workspaceRow)
  }
})

checkAsync('the new key starts a conversation in the selected workspace', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  newSessions.results.push('created')
  tap('f')
  tap('d')
  tap('n')
  await flush()
  assert.deepEqual(newSessions.calls, [{ workspaceId: 'w2' }], 'the host creates it under the selected row’s workspace')
  assert.deepEqual(opened, ['created'], 'and the new conversation is opened')
})

checkAsync('a conversation started from the task window takes the remembered model and level', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  MODEL.offer(CATALOG)
  MODEL.publish({ provider: 'deepseek', model: 'deepseek-chat' })
  fakeWindow.__dshVim.update({
    newSessionModel: { provider: 'deepseek', model: 'deepseek-reasoner', reasoningEffort: 'high' },
  })
  newSessions.results.push('fresh')
  opened.length = 0
  tap('f')
  tap('n')
  await flush()
  assert.deepEqual(
    MODEL.calls,
    [{ provider: 'deepseek', model: 'deepseek-reasoner', reasoningEffort: 'high' }],
    'the new conversation is put on the remembered model and level'
  )
  assert.deepEqual(opened, ['fresh'], 'and then opened')
})

checkAsync('a workspace heading plus starts a conversation in that workspace', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  newSessions.results.push('created')
  opened.length = 0
  tap('f')
  const buttons = findRoles(taskWindowHost(), 'workspace-new-session')
  assert.equal(buttons.length, 2, 'every workspace heading carries a plus')
  const add = buttons.find((node) => node.getAttribute('data-workspace-id') === 'w2')
  assert.ok(add, 'the plus knows which workspace it belongs to')
  fireOn(add, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(newSessions.calls, [{ workspaceId: 'w2' }], 'the host creates it in that workspace, not the selected row’s')
  assert.deepEqual(opened, ['created'], 'and the new conversation is opened')
})

/** Open the implement window with `i` and choose one workspace row by its label. */
function pickImplementWorkspace(label) {
  if (!findRoles(body, 'implement')[0]) tap('i')
  const overlay = findRoles(body, 'implement')[0]
  assert.ok(overlay, 'the implement window opens from the page')
  const row = findRoles(overlay, 'implement-workspace').find((node) => node.getAttribute('aria-label') === label)
  assert.ok(row, 'the rail offers ' + label)
  fireOn(row, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  return findRoles(body, 'requirements')[0]
}

checkAsync('the implement window records needs and starts a conversation for the ticked ones', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  newSessions.results.push('made')
  opened.length = 0
  const popup = pickImplementWorkspace('api-service')
  assert.ok(popup, 'choosing a workspace opens its needs')
  const input = findRoles(popup, 'requirement-input')[0]
  input.value = '在 F 弹窗里按空格聚焦搜索框'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  const rows = () => findRoles(popup, 'requirement-row')
  assert.equal(rows().length, 1, 'the point is recorded')
  input.value = '自定义标签'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  assert.equal(rows().length, 2, 'a second point is appended')
  assert.deepEqual(
    rows().map((row) => findRoles(row, 'requirement-text')[0].textContent),
    ['在 F 弹窗里按空格聚焦搜索框', '自定义标签'],
    'the list keeps the order the points were written in'
  )
  fireOn(rows()[0], 'click', { preventDefault() {}, stopPropagation() {} })
  assert.equal(
    findRoles(rows()[0], 'requirement-check')[0].getAttribute('aria-checked'),
    'true',
    'a press ticks the point'
  )
  fireOn(rows()[1], 'click', { preventDefault() {}, stopPropagation() {} })
  assert.equal(
    findRoles(rows()[1], 'requirement-check')[0].getAttribute('aria-checked'),
    'true',
    'a second press ticks the second point too'
  )
  fireOn(findRoles(popup, 'requirement-start')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(newSessions.calls, [{ workspaceId: 'w2' }], 'the conversation is made in the needs workspace')
  assert.deepEqual(opened, ['made'], 'and opened for the work')
  assert.deepEqual(
    handoffQueues().made,
    ['在 F 弹窗里按空格聚焦搜索框\n自定义标签'],
    'each ticked point goes into the draft on its own line'
  )
  assert.equal(
    renames.calls.find((call) => call.id === 'made').title,
    '在 F 弹窗里按空格聚焦搜索框',
    'the conversation is named after the first ticked point'
  )
  const left = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1'))
  assert.deepEqual(
    left.workspaces.w2.map((item) => item.text),
    ['在 F 弹窗里按空格聚焦搜索框', '自定义标签'],
    'every point stays in the list after the conversation is made'
  )
  assert.equal(left.workspaces.w2[0].done, true, 'the ticked point is marked done')
  assert.equal(left.workspaces.w2[0].sessionId, 'made', 'and remembers the conversation it started')
  assert.equal(left.workspaces.w2[1].done, true, 'the second ticked point is marked done too')
  assert.equal(left.workspaces.w2[1].sessionId, 'made', 'and points at the same conversation')
  assert.equal(findRoles(body, 'requirements').length, 0, 'the popup goes away when the conversation opens')
})

checkAsync('a requirements draft waits for the new conversation\'s box instead of the one still on screen', async () => {
  registry.publish([], [
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['old'] },
  ])
  seed([
    { id: 'old', displayTitle: 'old', updatedAt: ago(1) },
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(2), retainedBy: { mainView: 1 } },
  ])
  const stale = el({ tag: 'DIV', parent: body })
  stale.setAttribute('data-conversation-content', '')
  stale.setAttribute('data-conversation-session', 'old')
  const previousParentElement = editor.parentElement
  const previousParentNode = editor.parentNode
  editor.parentElement = stale
  editor.parentNode = stale
  newSessions.results.push('fresh')
  const typed = recordTyping()
  try {
    const popup = pickImplementWorkspace('api-service')
    const input = findRoles(popup, 'requirement-input')[0]
    input.value = '先写测试'
    fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
    fireOn(findRoles(body, 'requirement-row')[0], 'click', { preventDefault() {}, stopPropagation() {} })
    fireOn(findRoles(popup, 'requirement-start')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
    await flush()
    assert.equal(typed.commands.length, 0, 'the draft does not land in the old conversation\'s box')
    assert.deepEqual(handoffQueues().fresh, ['先写测试'], 'it stays queued for the new conversation')
    stale.setAttribute('data-conversation-session', 'fresh')
    clock.advance(60)
    await flush()
    assert.equal(typed.text(), '先写测试', 'and lands once the new conversation\'s box is on screen')
    assert.equal(handoffQueues().fresh, undefined, 'leaving nothing waiting behind it')
  } finally {
    editor.parentElement = previousParentElement
    editor.parentNode = previousParentNode
    fakeDocument.execCommand = undefined
    tap('Escape')
  }
})

check('a done requirement stays in the list, struck through, with a button back to its conversation', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'one', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: {
      w1: [
        { id: 'r1', text: '已完成的需求', done: true, sessionId: 'a' },
        { id: 'r2', text: '还开着的需求' },
      ],
    },
  }))
  pickImplementWorkspace('dsh-vim')
  const popup = () => findRoles(body, 'requirements')[0]
  const rows = () => findRoles(popup(), 'requirement-row')
  assert.equal(rows().length, 2, 'both points stay in the list')
  const sections = findRoles(popup(), 'requirement-section').map((node) => node.textContent)
  assert.deepEqual(
    sections,
    [expectedLabel('requirementsPending'), expectedLabel('requirementsDoneSection')],
    'open and finished points sit in their own groups'
  )
  const byId = (id) => rows().find((row) => row.getAttribute('data-requirement-id') === id)
  const doneRow = () => byId('r1')
  const openRow = () => byId('r2')
  assert.equal(doneRow().getAttribute('data-done'), 'true', 'the done point marks its row')
  const doneText = findRoles(doneRow(), 'requirement-text')[0]
  assert.equal(doneText.style.textDecoration, 'line-through', 'its text is struck through')
  assert.equal(doneText.style.display, '-webkit-box', 'its text is clamped')
  assert.equal(doneText.style.WebkitBoxOrient, 'vertical', 'to a vertical line box')
  assert.equal(doneText.style.WebkitLineClamp, '2', 'of at most two lines')
  assert.equal(doneText.style.overflow, 'hidden', 'with anything past them hidden')
  assert.equal(doneText.style.maxHeight, '3em', 'and two lines is the fallback cap')
  assert.equal(doneText.getAttribute('title'), '已完成的需求', 'the hover title keeps the full text')
  assert.equal(openRow().getAttribute('data-done'), null, 'the open point is not struck through')
  assert.equal(
    findRoles(openRow(), 'requirement-text')[0].style.WebkitLineClamp,
    undefined,
    'an open point is shown in full'
  )
  assert.equal(findRoles(doneRow(), 'requirement-check').length, 0, 'a finished point is not a checkbox')
  fireOn(doneRow(), 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(
    findRoles(popup(), 'requirement-start')[0].textContent,
    expectedLabel('requirementsStart'),
    'a press on a done point does not tick it for another conversation'
  )
  const jump = findRoles(doneRow(), 'requirement-jump')[0]
  assert.ok(jump, 'the done point carries a button back to its conversation')
  opened.length = 0
  fireOn(jump, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(opened, ['a'], 'pressing it opens that conversation')
  assert.equal(findRoles(body, 'requirements').length, 0, 'and puts the popup away')
})

check('a finished point can be reopened and a removed point can be undone', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'one', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: {
      w1: [
        { id: 'r1', text: '已完成的需求', done: true, sessionId: 'a' },
        { id: 'r2', text: '还开着的需求' },
      ],
    },
  }))
  pickImplementWorkspace('dsh-vim')
  const popup = () => findRoles(body, 'requirements')[0]
  const rows = () => findRoles(popup(), 'requirement-row')
  const byId = (id) => rows().find((row) => row.getAttribute('data-requirement-id') === id)
  const storedItems = () => JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1')).workspaces.w1

  fireOn(findRoles(byId('r1'), 'requirement-reopen')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(byId('r1').getAttribute('data-done'), null, 'the finished point is open again')
  assert.ok(findRoles(byId('r1'), 'requirement-check')[0], 'and becomes a real checkbox')
  assert.equal(storedItems().find((item) => item.id === 'r1').done, undefined, 'the done mark is cleared in storage')
  const reopenSections = findRoles(popup(), 'requirement-section').map((node) => node.textContent)
  assert.deepEqual(reopenSections, [expectedLabel('requirementsPending')], 'only the open group is left')

  fireOn(findRoles(byId('r2'), 'requirement-delete')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(rows().length, 1, 'the delete drops the row')
  assert.ok(findRoles(popup(), 'requirement-undo')[0].style.display !== 'none', 'and the footer offers an undo')
  fireOn(findRoles(popup(), 'requirement-undo')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(
    rows().map((row) => findRoles(row, 'requirement-text')[0].textContent),
    ['已完成的需求', '还开着的需求'],
    'undo puts the point back where it stood'
  )
  assert.deepEqual(storedItems().map((item) => item.id), ['r1', 'r2'], 'and storage follows the original order')
  assert.equal(findRoles(popup(), 'requirement-undo')[0].style.display, 'none', 'the undo offer is spent')
  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape puts the implement window away')
})

check('the needs list moves and acts from the keyboard', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'one', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: {
      w1: [
        { id: 'r1', text: '第一条', done: false, sessionId: '' },
        { id: 'r2', text: '第二条' },
      ],
    },
  }))
  pickImplementWorkspace('dsh-vim')
  const popup = () => findRoles(body, 'requirements')[0]
  const rows = () => findRoles(popup(), 'requirement-row')
  const storedItems = () => JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1')).workspaces.w1

  tap('f', { target: body })
  assert.equal(rows()[0].getAttribute('data-active'), 'true', 'f moves right into the list and lands on the first point')
  tap(' ', { target: body })
  assert.equal(findRoles(rows()[0], 'requirement-check')[0].getAttribute('aria-checked'), 'true', 'Space ticks it')
  tap('d', { target: body })
  assert.equal(rows()[1].getAttribute('data-active'), 'true', 'd moves down to the next point')
  tap(' ', { target: body })
  assert.equal(findRoles(rows()[1], 'requirement-check')[0].getAttribute('aria-checked'), 'true', 'Space ticks the second point')
  assert.equal(findRoles(popup(), 'requirement-start')[0].textContent, expectedLabel('requirementsStart') + ' · 2', 'both ticks count')
  tap('Delete', { target: body })
  assert.deepEqual(storedItems().map((item) => item.text), ['第一条'], 'Delete removes the point under the cursor')
  assert.ok(findRoles(popup(), 'requirement-undo')[0].style.display !== 'none', 'and leaves an undo')
  fireOn(findRoles(popup(), 'requirement-undo')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(storedItems().map((item) => item.text), ['第一条', '第二条'], 'undo brings it back')
  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape closes the window')
})

check('the implement window owns the keyboard while it is up', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'one', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'two', updatedAt: ago(2) },
  ])
  tap('i')
  assert.ok(findRoles(body, 'implement')[0], 'the implement window opens')
  assert.ok(findRoles(body, 'requirements')[0], 'with its needs pane on the same screen')
  const before = fakeWindow.__dshVim.palette().index
  tap('e', { target: body })
  assert.equal(fakeWindow.__dshVim.palette().index, before, 'a stray move key does not reach the task window')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'and never opens it')
  assert.ok(findRoles(body, 'implement')[0], 'the window stays up')
  const row = findRoles(body, 'implement-workspace')[0]
  fireOn(row, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(findRoles(body, 'implement').length, 1, 'choosing a workspace keeps the same window')
  assert.ok(findRoles(body, 'requirements')[0], 'and swaps the needs pane in place')
  tap('e', { target: body })
  assert.ok(findRoles(body, 'requirements')[0], 'a stray move key does not reach the picker or the page')
  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape closes the implement window')
  assert.equal(findRoles(body, 'requirements').length, 0, 'and its needs pane with it')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'and the task window stayed closed')
})

check('the needs input keeps its width and grows downward with what is typed', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'one', updatedAt: ago(1) }])
  pickImplementWorkspace('dsh-vim')
  const input = findRoles(body, 'requirement-input')[0]
  assert.equal(input.tagName, 'TEXTAREA', 'the field is a multi-line textarea')
  assert.equal(input.getAttribute('rows'), '1', 'it starts one line tall')
  const firstHeight = parseFloat(input.style.height)
  assert.equal(firstHeight, 34, 'one line plus padding and both borders fits the text')
  input.value = '一'.repeat(80)
  fireOn(input, 'input', {})
  assert.ok(Number(input.getAttribute('rows')) > 1, 'typing past a line grows it downward')
  assert.ok(parseFloat(input.style.height) > firstHeight, 'the height follows the rows')
  input.value = '第一行\n第二行\n第三行'
  fireOn(input, 'input', {})
  assert.equal(input.getAttribute('rows'), '3', 'explicit lines count one row each')
  input.value = '一条需求'
  fireOn(input, 'input', {})
  assert.equal(input.getAttribute('rows'), '1', 'deleting text shrinks it back')
  input.scrollHeight = 120
  input.value = '按实际排版量高'
  fireOn(input, 'input', {})
  assert.equal(parseFloat(input.style.height), 122, 'a laid-out field follows its measured content height plus borders')
  input.scrollHeight = 400
  fireOn(input, 'input', {})
  assert.equal(parseFloat(input.style.height), 174, 'past the cap it stops growing')
  assert.equal(input.style.overflowY, 'auto', 'and starts scrolling')
  input.scrollHeight = 0
  input.value = ''
  fireOn(input, 'input', {})
  input.value = '一条需求'
  fireOn(input, 'input', {})
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  assert.equal(findRoles(body, 'requirement-row').length, 1, 'Enter still adds the point')
  assert.equal(input.value, '', 'the field clears after adding')
  assert.equal(input.getAttribute('rows'), '1', 'and returns to one line')
  tap('Escape', { target: body })
})

check('the needs stage keeps one size while its contents grow and shrink', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'one', updatedAt: ago(1) }])
  pickImplementWorkspace('dsh-vim')
  const panel = findRoles(body, 'implement')[0].children[0]
  assert.equal(panel.style.width, 'min(760px, 94vw)', 'the popup opens at its fixed width')
  assert.equal(panel.style.height, 'min(600px, 82vh)', 'and its fixed height')
  const input = findRoles(body, 'requirement-input')[0]
  input.value = '一'.repeat(80)
  fireOn(input, 'input', {})
  assert.ok(Number(input.getAttribute('rows')) > 1, 'typing makes the field taller')
  assert.equal(panel.style.height, 'min(600px, 82vh)', 'without changing the popup')
  input.value = '一条需求'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  input.value = '第二条需求'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  assert.equal(findRoles(body, 'requirement-row').length, 2, 'adding points grows the list')
  assert.equal(panel.style.height, 'min(600px, 82vh)', 'without changing the popup')
  fireOn(findRoles(body, 'requirement-delete')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(findRoles(body, 'requirement-row').length, 1, 'deleting one shrinks the list')
  assert.equal(panel.style.height, 'min(600px, 82vh)', 'and the popup still keeps its shape')
  tap('Escape', { target: body })
})

check('needs can be edited and deleted in place', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'one', updatedAt: ago(1) }])
  pickImplementWorkspace('dsh-vim')
  const input = findRoles(body, 'requirement-input')[0]
  input.value = '第一条'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  input.value = '第二条'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  const popup = () => findRoles(body, 'requirements')[0]
  const rows = () => findRoles(popup(), 'requirement-row')
  const texts = () => rows().map((row) => findRoles(row, 'requirement-text')[0].textContent)
  const storedItems = () => JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1')).workspaces.w1
  const idsBefore = storedItems().map((item) => item.id)

  fireOn(findRoles(rows()[0], 'requirement-edit')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const editInput = findRoles(rows()[0], 'requirement-edit-input')[0]
  assert.equal(editInput.tagName, 'TEXTAREA', 'editing uses the growing field too')
  assert.equal(editInput.value, '第一条', 'the field opens on the point’s own words')
  editInput.value = '改过的第一条'
  fireOn(editInput, 'input', {})
  fireOn(editInput, 'keydown', { key: 'Enter', shiftKey: true, preventDefault() {}, stopPropagation() {} })
  assert.ok(findRoles(rows()[0], 'requirement-edit-input')[0], 'Shift+Enter keeps the editor open')
  fireOn(editInput, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(texts(), ['改过的第一条', '第二条'], 'the edited point keeps its place')
  assert.deepEqual(storedItems().map((item) => item.id), idsBefore, 'editing keeps the same identity')

  fireOn(findRoles(rows()[1], 'requirement-edit')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const cancelInput = findRoles(rows()[1], 'requirement-edit-input')[0]
  cancelInput.value = '不要保存'
  fireOn(cancelInput, 'keydown', { key: 'Escape', preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(texts(), ['改过的第一条', '第二条'], 'Escape drops the edit')

  fireOn(findRoles(rows()[1], 'requirement-delete')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(texts(), ['改过的第一条'], 'the row’s delete drops just that point')
  assert.deepEqual(storedItems().map((item) => item.text), ['改过的第一条'], 'and storage follows')
  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape closes the window')
})

check('the task window drops the needs button and adds and deletes workspaces from the header', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  workspaceOps.folder = '/work/new-proj'
  tap('f')
  assert.equal(findRoles(taskWindowHost(), 'workspace-requirements').length, 0, 'workspace headings no longer offer needs')
  const add = findRoles(taskWindowHost(), 'workspace-add')[0]
  assert.ok(add, 'the header offers adding a workspace')
  fireOn(add, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.equal(workspaceOps.picks, 1, 'the host directory picker was asked once')
  assert.deepEqual(workspaceOps.creates, [{ path: '/work/new-proj' }], 'the picked folder becomes a workspace')
  assert.ok(footerText().includes(expectedLabel('workspaceAdded')), 'the footer names what was added')

  workspaceOps.folder = null
  fireOn(add, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.equal(workspaceOps.creates.length, 1, 'cancelling the picker adds nothing')

  const before = workspaceOps.deletes.length
  const del = findRoles(taskWindowHost(), 'workspace-delete').find((node) => node.getAttribute('data-workspace-id') === 'w2')
  assert.ok(del, 'every workspace heading offers a delete button')
  fireOn(del, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.equal(workspaceOps.deletes.length, before, 'the first press only arms the confirmation')
  assert.ok(findRoles(taskWindowHost(), 'workspace-delete-confirm')[0], 'the heading asks to confirm')
  tap('Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'Escape takes the confirmation back, not the window')
  assert.equal(workspaceOps.deletes.length, before, 'and nothing was deleted')
  const delAgain = findRoles(taskWindowHost(), 'workspace-delete').find((node) => node.getAttribute('data-workspace-id') === 'w2')
  fireOn(delAgain, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  fireOn(findRoles(taskWindowHost(), 'workspace-delete-confirm')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(workspaceOps.deletes, ['w2'], 'confirming deletes that workspace through the host')
  assert.ok(footerText().includes(expectedLabel('workspaceDeleted')), 'the footer says what was deleted')
  tap('Escape')
})

checkAsync('inbox needs choose a real workspace to be implemented in', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { '@inbox': [{ id: 'r1', text: '收件箱里的需求' }] },
  }))
  newSessions.results.push('from-inbox')
  opened.length = 0
  const popup = pickImplementWorkspace(expectedLabel('boardInbox'))
  assert.ok(popup, 'the inbox can be chosen')
  const row = findRoles(popup, 'requirement-row')[0]
  assert.equal(findRoles(row, 'requirement-text')[0].textContent, '收件箱里的需求')
  fireOn(row, 'click', { preventDefault() {}, stopPropagation() {} })
  fireOn(findRoles(popup, 'requirement-start')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const target = findRoles(body, 'implement')[0]
  assert.ok(target, 'inbox needs ask for a target workspace in the same window')
  assert.equal(findRoles(target, 'requirements').length, 1, 'the needs pane stays where it is')
  const targets = findRoles(target, 'implement-workspace')
  assert.deepEqual(targets.map((node) => node.getAttribute('data-workspace-id')), ['w1'], 'the rail offers only real workspaces as targets, not the inbox')
  assert.equal(findRoles(popup, 'requirement-status')[0].textContent, expectedLabel('implementHintTarget'), 'the footer says how to pick one')
  fireOn(targets[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(newSessions.calls, [{ workspaceId: 'w1' }], 'the conversation starts in the chosen workspace')
  assert.deepEqual(opened, ['from-inbox'], 'and opens')
  assert.deepEqual(handoffQueues()['from-inbox'], ['收件箱里的需求'], 'the ticked point goes into the draft')
  const storedInbox = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1')).workspaces['@inbox']
  assert.equal(storedInbox[0].done, true, 'the inbox point is marked done')
  assert.equal(storedInbox[0].sessionId, 'from-inbox', 'and points at the conversation it started')
})

check('an inbox need can be dragged onto a workspace row', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: {
      '@inbox': [
        { id: 'r1', text: '收件箱里的需求' },
        { id: 'r2', text: '留下的需求' },
      ],
    },
  }))
  const pane = pickImplementWorkspace(expectedLabel('boardInbox'))
  const rows = () => findRoles(pane, 'requirement-row')
  const texts = () => findRoles(pane, 'requirement-text').map((node) => node.textContent)
  const railRow = (id) => findRoles(body, 'implement-workspace').find((node) => node.getAttribute('data-workspace-id') === id)
  assert.equal(rows()[0].getAttribute('draggable'), 'true', 'an open point can be dragged')
  const transfer = { setData() {}, effectAllowed: '', dropEffect: '' }
  fireOn(rows()[0], 'dragstart', { dataTransfer: transfer })
  const target = railRow('w1')
  fireOn(target, 'dragover', { dataTransfer: transfer, preventDefault() {}, stopPropagation() {} })
  assert.equal(target.getAttribute('data-drop'), 'true', 'the hovered workspace row marks where it will land')
  fireOn(target, 'drop', { dataTransfer: transfer, preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(texts(), ['留下的需求'], 'the dragged point leaves the inbox list')
  const stored = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1'))
  assert.deepEqual(stored.workspaces.w1.map((item) => item.text), ['收件箱里的需求'], 'and lands under that workspace')
  assert.deepEqual(stored.workspaces['@inbox'].map((item) => item.text), ['留下的需求'], 'with the rest of the inbox intact')
  assert.equal(findRoles(railRow('w1'), 'implement-workspace-count')[0].textContent, '1', 'the rail badge counts the new point')
})

check('editing a need can also move it to another workspace', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { '@inbox': [{ id: 'r1', text: '收件箱里的需求' }] },
  }))
  const pane = pickImplementWorkspace(expectedLabel('boardInbox'))
  fireOn(findRoles(pane, 'requirement-edit')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const editor = findRoles(pane, 'requirement-edit-input')[0]
  const picker = findRoles(pane, 'requirement-edit-workspace')[0]
  assert.equal(picker.tagName, 'SELECT', 'the editor offers a workspace selector')
  assert.equal(picker.value, '@inbox', 'it starts on the workspace the point sits in')
  assert.deepEqual(picker.children.map((option) => option.value), ['@inbox', 'w1', 'w2'], 'and lists every workspace plus the inbox')
  editor.value = '改过并移动'
  picker.value = 'w2'
  fireOn(editor, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  assert.equal(findRoles(pane, 'requirement-row').length, 0, 'the moved point leaves the inbox list')
  const stored = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1'))
  assert.equal(stored.workspaces['@inbox'], undefined, 'the inbox no longer holds it')
  assert.deepEqual(stored.workspaces.w2, [{ id: 'r1', text: '改过并移动' }], 'it lands in the chosen workspace with the edited text')
  const target = findRoles(body, 'implement-workspace').find((node) => node.getAttribute('data-workspace-id') === 'w2')
  fireOn(target, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(findRoles(pane, 'requirement-text').map((node) => node.textContent), ['改过并移动'], 'and shows up there')
})

check('the implement window ticks every open need at once and switches workspaces in place', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: {
      w1: [
        { id: 'r1', text: '第一条' },
        { id: 'r2', text: '第二条' },
        { id: 'r3', text: '已完成的需求', done: true, sessionId: 'a' },
      ],
      w2: [{ id: 'r4', text: '另一个工作区' }],
    },
  }))
  const pane = pickImplementWorkspace('dsh-vim')
  const checks = () => findRoles(pane, 'requirement-check')
  const ticked = () => checks().map((node) => node.getAttribute('aria-checked'))
  const texts = () => findRoles(pane, 'requirement-text').map((node) => node.textContent)
  const rail = () => findRoles(body, 'implement')[0]
  const wsRow = (id) => findRoles(rail(), 'implement-workspace').find((node) => node.getAttribute('data-workspace-id') === id)
  assert.deepEqual(ticked(), ['false', 'false'], 'open points start unticked')
  assert.equal(findRoles(wsRow('w1'), 'implement-workspace-count')[0].textContent, '2', 'the rail counts only open points')
  const all = findRoles(pane, 'requirement-select-all')[0]
  assert.ok(all, 'the footer offers select all')
  assert.equal(all.style.display, '', 'when there are open points')
  assert.equal(all.textContent, expectedLabel('requirementsSelectAll'), 'named for what it does')
  fireOn(all, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(ticked(), ['true', 'true'], 'one press ticks every open point')
  assert.deepEqual(texts(), ['第一条', '第二条', '已完成的需求'], 'and leaves the done one out')
  assert.equal(findRoles(pane, 'requirement-start')[0].textContent, expectedLabel('requirementsStart') + ' · 2', 'the start button counts them')
  assert.equal(findRoles(pane, 'requirement-select-all')[0].textContent, expectedLabel('requirementsDeselectAll'), 'and the button offers to clear them')
  fireOn(findRoles(pane, 'requirement-select-all')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(ticked(), ['false', 'false'], 'a second press clears the selection')
  tap('a', { target: body })
  assert.deepEqual(ticked(), ['true', 'true'], 'A ticks every open point from the keyboard')
  tap('s', { target: body })
  assert.equal(findRoles(body, 'implement')[0].getAttribute('data-zone'), 'rail', 's moves left back to the rail')
  tap('d', { target: body })
  assert.equal(findRoles(body, 'implement').length, 1, 'choosing a workspace keeps the one window')
  assert.deepEqual(texts(), ['另一个工作区'], 'and swaps the needs pane in place')
  assert.equal(findRoles(pane, 'requirement-start')[0].textContent, expectedLabel('requirementsStart'), 'the selection belongs to the workspace it was made in')
  tap('e', { target: body })
  assert.deepEqual(texts(), ['第一条', '第二条', '已完成的需求'], 'e moves back up to the previous workspace')
  tap('f', { target: body })
  assert.equal(findRoles(body, 'implement')[0].getAttribute('data-zone'), 'pick', 'f moves right into the list')
  assert.equal(findRoles(pane, 'requirement-row')[0].getAttribute('data-active'), 'true', 'landing on the first point')
  assert.equal(findRoles(pane, 'requirement-select-all')[0].style.display, '', 'which still has open points to select all')
  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape closes the window')
})

check('r and i open the same one-screen needs window with the add field focused', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2), retainedBy: { mainView: 1 } },
  ])
  assert.ok(tap('r'), 'the capture key is swallowed')
  const overlay = findRoles(body, 'implement')[0]
  assert.ok(overlay, 'r opens the needs window')
  assert.equal(overlay.getAttribute('data-zone'), 'input', 'with the add field focused first')
  const input = findRoles(overlay, 'requirement-input')[0]
  assert.equal(fakeDocument.activeElement, input, 'the caret is already in the field')
  assert.deepEqual(
    findRoles(overlay, 'implement-workspace').map((row) => row.getAttribute('data-workspace-id')),
    ['@inbox', 'w1', 'w2'],
    'the inbox leads the rail'
  )
  input.value = '先记到收件箱'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  let stored = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1'))
  assert.deepEqual(stored.workspaces['@inbox'].map((item) => item.text), ['先记到收件箱'], 'Enter files it under the current workspace')
  assert.equal(input.value, '', 'the field clears for the next thought')
  assert.equal(findRoles(overlay, 'requirement-row').length, 1, 'the new point joins the list beside the field')

  input.value = '带着字按空格'
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  assert.equal(overlay.getAttribute('data-zone'), 'input', 'Space in a field with words stays typing')
  input.value = ''
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  assert.equal(overlay.getAttribute('data-zone'), 'rail', 'Space on an empty field leaves for the rail')
  tap('d', { target: body })
  const activeWs = () => findRoles(overlay, 'implement-workspace').find((row) => row.getAttribute('aria-selected') === 'true').getAttribute('data-workspace-id')
  assert.equal(activeWs(), 'w1', 'd steps down to the next workspace')
  assert.equal(findRoles(overlay, 'requirement-row').length, 0, 'and swaps the right pane to its needs')
  tap(' ', { target: body })
  assert.equal(overlay.getAttribute('data-zone'), 'input', 'Space on the rail focuses the field again')
  assert.equal(fakeDocument.activeElement, input, 'and puts the caret back in it')
  input.value = '记到 dsh-vim'
  fireOn(input, 'keydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} })
  stored = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1'))
  assert.deepEqual(stored.workspaces.w1.map((item) => item.text), ['记到 dsh-vim'], 'a need typed after switching lands in that workspace')

  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape closes the window')
  tap('i')
  const again = findRoles(body, 'implement')[0]
  assert.ok(again, 'i opens the same needs window')
  assert.equal(findRoles(again, 'requirements').length, 1, 'with the same panes')
  tap('Escape', { target: body })
})

checkAsync('the needs window walks workspaces with e/d, ticks with Space and starts with f', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: {
      w1: [{ id: 'r1', text: '第一条' }, { id: 'r2', text: '第二条' }],
      '@inbox': [{ id: 'r3', text: '收件箱里的需求' }],
    },
  }))
  newSessions.results.push('inbox-made')
  opened.length = 0
  tap('r')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  const zone = () => findRoles(body, 'implement')[0].getAttribute('data-zone')
  const texts = () => findRoles(body, 'requirement-text').map((node) => node.textContent)
  assert.equal(zone(), 'rail', 'Space leaves the empty field for the rail')
  tap('e', { target: body })
  assert.equal(zone(), 'rail', 'e at the top of the rail stays put')
  tap('d', { target: body })
  assert.deepEqual(texts(), ['第一条', '第二条'], 'd steps down and swaps the needs pane')
  tap('f', { target: body })
  assert.equal(zone(), 'pick', 'f moves right into the needs list')
  tap(' ', { target: body })
  tap('d', { target: body })
  tap(' ', { target: body })
  assert.equal(findRoles(body, 'requirement-start')[0].textContent, expectedLabel('requirementsStart') + ' · 2', 'Space ticks each point under the cursor')
  tap('s', { target: body })
  assert.equal(zone(), 'rail', 's moves left back to the rail')
  tap('e', { target: body })
  assert.deepEqual(texts(), ['收件箱里的需求'], 'e reaches the inbox above')
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('f', { target: body })
  assert.equal(zone(), 'rail', 'starting inbox needs turns the rail into target workspaces')
  assert.deepEqual(
    findRoles(body, 'implement-workspace').map((row) => row.getAttribute('data-workspace-id')),
    ['w1', 'w2'],
    'only real workspaces are offered as targets'
  )
  tap('d', { target: body })
  tap('f', { target: body })
  await flush()
  assert.deepEqual(newSessions.calls, [{ workspaceId: 'w2' }], 'f confirms the target and starts the conversation there')
  assert.deepEqual(opened, ['inbox-made'], 'and opens it')
  assert.deepEqual(handoffQueues()['inbox-made'], ['收件箱里的需求'], 'the ticked point goes into the draft')
  const stored = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1'))
  assert.equal(stored.workspaces['@inbox'][0].done, true, 'the inbox point is marked done')
  assert.equal(stored.workspaces.w1[0].done, undefined, 'the points in w1 were left alone')
  assert.equal(findRoles(body, 'implement').length, 0, 'the window closes once the conversation opens')
})

checkAsync('f in a real workspace starts a conversation for the ticked points', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { w1: [{ id: 'r1', text: '第一条' }, { id: 'r2', text: '第二条' }] },
  }))
  newSessions.results.push('real')
  opened.length = 0
  tap('i')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  tap('d', { target: body })
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('f', { target: body })
  await flush()
  assert.deepEqual(newSessions.calls, [{ workspaceId: 'w1' }], 'f starts the conversation in the current workspace')
  assert.deepEqual(handoffQueues().real, ['第一条'], 'only the ticked point goes into the draft')
  assert.deepEqual(opened, ['real'], 'and the conversation opens')
})

checkAsync('c continues the ticked needs in an existing conversation of the workspace', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'alpha', updatedAt: ago(1), retainedBy: { mainView: 1 } },
    { id: 'b', displayTitle: 'beta', updatedAt: ago(2) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { w1: [{ id: 'r1', text: '第一条' }, { id: 'r2', text: '第二条' }] },
  }))
  opened.length = 0
  tap('i')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  tap('d', { target: body })
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('d', { target: body })
  tap(' ', { target: body })
  fireOn(findRoles(body, 'requirement-continue')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
  const rows = () => findRoles(body, 'implement-session')
  assert.deepEqual(
    rows().map((row) => row.getAttribute('data-session-id')),
    ['a', 'b'],
    'the rail lists the workspace conversations'
  )
  assert.equal(rows()[0].getAttribute('aria-selected'), 'true', 'the conversation on screen starts highlighted')
  assert.equal(findRoles(body, 'implement-title')[0].textContent, expectedLabel('implementSessionTitle'), 'the title asks which conversation to continue in')
  assert.equal(findRoles(body, 'requirement-status')[0].textContent, expectedLabel('implementHintSession'), 'the footer says how to pick one')
  tap('d', { target: body })
  assert.equal(rows()[1].getAttribute('aria-selected'), 'true', 'd moves the highlight down')
  tap('f', { target: body })
  await flush()
  assert.deepEqual(newSessions.calls, [], 'no conversation is created')
  assert.deepEqual(opened, ['b'], 'the chosen conversation opens')
  assert.deepEqual(handoffQueues().b, ['第一条\n第二条'], 'the ticked points go into its draft')
  assert.ok(!renames.calls.some((call) => call.id === 'b' && call.title), 'its title is left alone')
  const stored = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1')).workspaces.w1
  assert.equal(stored[0].done, true, 'the first point is marked done')
  assert.equal(stored[0].sessionId, 'b', 'against the conversation it continued in')
  assert.equal(stored[1].done, true, 'the second point is marked done too')
  assert.equal(stored[1].sessionId, 'b', 'against the same conversation')
  assert.equal(findRoles(body, 'implement').length, 0, 'the window closes once the conversation opens')
})

checkAsync('a conversation continued from needs shows in F today even before its updatedAt moves', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'virgo', path: '/work/virgo', sessionIds: ['old', 'new'] },
  ])
  seed([
    // One second before local midnight: yesterday by the task window's own rule.
    { id: 'old', displayTitle: 'atlas', updatedAt: todayAt(0) - 5000 },
    { id: 'new', displayTitle: 'recent', updatedAt: ago(1) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { w1: [{ id: 'r1', text: '继续这条' }] },
  }))
  opened.length = 0
  tap('i')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  tap('d', { target: body })
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('c', { target: body })
  assert.equal(findRoles(body, 'implement-session')[0].getAttribute('data-session-id'), 'new', 'newest first')
  tap('d', { target: body })
  assert.equal(findRoles(body, 'implement-session')[1].getAttribute('data-session-id'), 'old')
  tap('f', { target: body })
  await flush()
  assert.deepEqual(opened, ['old'], 'continues in the yesterday conversation')
  assert.equal(
    JSON.parse(fakeStorage.getItem('dsh-vim/f-visibility/v1')).activity.old !== undefined,
    true,
    'the continuation is stamped as local activity today'
  )
  tap('f', { target: body })
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the task window opens after continuing')
  assert.ok(renderedRowIds().includes('old'), 'F lists the continued conversation today')
  assert.ok(renderedRowIds().includes('new'), 'beside the conversation already active today')
  tap('Escape')
})

checkAsync('inbox needs can continue in an existing conversation after choosing the workspace', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'api-service', path: '/work/api', sessionIds: ['cont'] },
  ])
  seed([
    { id: 'a', displayTitle: 'alpha', updatedAt: ago(1) },
    { id: 'cont', displayTitle: 'gamma', updatedAt: ago(2) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { '@inbox': [{ id: 'r1', text: '收件箱里的需求' }] },
  }))
  opened.length = 0
  tap('i')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('c', { target: body })
  assert.deepEqual(
    findRoles(body, 'implement-workspace').map((row) => row.getAttribute('data-workspace-id')),
    ['w1', 'w2'],
    'the inbox needs choose a workspace first'
  )
  assert.equal(findRoles(body, 'requirement-status')[0].textContent, expectedLabel('implementHintTarget'), 'the footer asks for a workspace')
  tap('d', { target: body })
  tap('f', { target: body })
  assert.deepEqual(
    findRoles(body, 'implement-session').map((row) => row.getAttribute('data-session-id')),
    ['cont'],
    'then the rail lists that workspace conversations'
  )
  assert.equal(findRoles(body, 'requirement-status')[0].textContent, expectedLabel('implementHintSession'), 'and the footer asks for a conversation')
  tap('f', { target: body })
  await flush()
  assert.deepEqual(newSessions.calls, [], 'no conversation is created')
  assert.deepEqual(opened, ['cont'], 'the chosen conversation opens')
  assert.deepEqual(handoffQueues().cont, ['收件箱里的需求'], 'the ticked point goes into its draft')
  const inbox = JSON.parse(fakeStorage.getItem('dsh-vim/requirements/v1')).workspaces['@inbox']
  assert.equal(inbox[0].done, true, 'the inbox point is marked done')
  assert.equal(inbox[0].sessionId, 'cont', 'against the conversation it continued in')
})

checkAsync('the continue-in-session picker follows the sidebar order, pinned first then newest', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'b', 'c'] },
  ], ['c'])
  // First reading: `a` is newest. The task window files its fixed ledger
  // here ([a, b, c]), which the picker must not inherit once recency moves.
  seed([
    { id: 'a', displayTitle: 'alpha', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'beta', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'gamma', updatedAt: ago(3) },
  ])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { w1: [{ id: 'r1', text: '第一条' }] },
  }))
  tap('f')
  tap('Escape')
  // Now `b` is the most recently updated; `c` stays pinned.
  seed([
    { id: 'a', displayTitle: 'alpha', updatedAt: ago(3) },
    { id: 'b', displayTitle: 'beta', updatedAt: ago(1) },
    { id: 'c', displayTitle: 'gamma', updatedAt: ago(2) },
  ])
  opened.length = 0
  tap('i')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  tap('d', { target: body })
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('c', { target: body })
  assert.deepEqual(
    findRoles(body, 'implement-session').map((row) => row.getAttribute('data-session-id')),
    ['c', 'b', 'a'],
    'the pinned conversation leads, the rest follow the recent-update order the sidebar shows'
  )
  tap('Escape', { target: body })
})

check('s cancels the conversation choice and keeps the ticks; an empty workspace says so', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
    { workspaceId: 'w2', title: 'empty-one', path: '/work/none', sessionIds: [] },
  ])
  seed([{ id: 'a', displayTitle: 'alpha', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: {
      w1: [{ id: 'r1', text: '第一条' }],
      w2: [{ id: 'r2', text: '空工作区' }],
    },
  }))
  tap('i')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  tap('d', { target: body })
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('c', { target: body })
  assert.deepEqual(
    findRoles(body, 'implement-session').map((row) => row.getAttribute('data-session-id')),
    ['a'],
    'the workspace conversations are offered'
  )
  const zone = () => findRoles(body, 'implement')[0].getAttribute('data-zone')
  assert.equal(zone(), 'rail', 'the choice lives on the rail')
  tap('s', { target: body })
  assert.equal(zone(), 'pick', 's drops the choice and returns to the needs list')
  assert.equal(findRoles(body, 'implement-session').length, 0, 'the conversation rows are gone')
  assert.equal(findRoles(body, 'requirement-check')[0].getAttribute('aria-checked'), 'true', 'the ticked point is kept')
  tap('c', { target: body })
  tap('s', { target: body })
  tap('s', { target: body })
  assert.equal(zone(), 'rail', 's again moves left to the workspace rail')
  tap('d', { target: body })
  assert.deepEqual(findRoles(body, 'requirement-text').map((node) => node.textContent), ['空工作区'], 'd reaches the empty workspace')
  tap('f', { target: body })
  tap(' ', { target: body })
  assert.equal(findRoles(body, 'requirement-check')[0].getAttribute('aria-checked'), 'true', 'tick its point')
  tap('c', { target: body })
  assert.equal(findRoles(body, 'implement-session').length, 0, 'an empty workspace offers no conversation')
  assert.equal(findRoles(body, 'implement-session-empty')[0].textContent, expectedLabel('implementNoSession'), 'and says there is nothing to continue in')
  assert.equal(findRoles(body, 'requirement-status')[0].textContent, expectedLabel('implementHintSession'), 'the footer still explains how to leave')
  tap('Escape', { target: body })
  assert.equal(zone(), 'pick', 'Escape cancels the conversation choice back to the needs list')
  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape then closes the window')
})

check('s in the target choice cancels it and Esc closes the window', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  fakeStorage.setItem('dsh-vim/requirements/v1', JSON.stringify({
    v: 1,
    workspaces: { '@inbox': [{ id: 'r1', text: '收件箱里的需求' }] },
  }))
  tap('r')
  const input = findRoles(body, 'requirement-input')[0]
  fireOn(input, 'keydown', { key: ' ', preventDefault() {}, stopPropagation() {} })
  tap('f', { target: body })
  tap(' ', { target: body })
  tap('f', { target: body })
  assert.deepEqual(findRoles(body, 'implement-workspace').map((row) => row.getAttribute('data-workspace-id')), ['w1'], 'the rail offers real workspaces')
  tap('s', { target: body })
  assert.ok(findRoles(body, 'implement-workspace').some((row) => row.getAttribute('data-workspace-id') === '@inbox'), 's cancels the target choice and brings the inbox back')
  assert.equal(findRoles(body, 'implement')[0].getAttribute('data-zone'), 'pick', 'returning to the needs list')
  assert.equal(findRoles(body, 'requirement-check')[0].getAttribute('aria-checked'), 'true', 'with the ticked point kept')
  tap('Escape', { target: body })
  assert.equal(findRoles(body, 'implement').length, 0, 'Escape closes the window from the list')
})

check('the capture and implement keys cannot collide with the page keys or the task window key', () => {
  assert.equal(fakeWindow.__dshVim.update({ requireKey: 'f' }).error, 'conflict', 'the task-window key is live too')
  assert.equal(fakeWindow.__dshVim.update({ requireKey: 'd' }).error, 'conflict', 'and so is the scroll key')
  assert.equal(fakeWindow.__dshVim.update({ requireKey: 'r' }).requireKey, 'r', 'its own seat is fine')
  assert.equal(fakeWindow.__dshVim.update({ implementKey: 'f' }).error, 'conflict', 'the implement key cannot shadow the task window')
  assert.equal(fakeWindow.__dshVim.update({ implementKey: 'd' }).error, 'conflict', 'nor take a scroll key')
  assert.equal(fakeWindow.__dshVim.update({ implementKey: 'i' }).implementKey, 'i', 'its own seat is fine')
})

checkAsync('a row fork button forks that conversation through the host', async () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a'] },
  ])
  seed([{ id: 'a', displayTitle: 'parent', updatedAt: ago(1) }])
  forks.results.push('child')
  opened.length = 0
  tap('f')
  const row = rowNodes().find((node) => node.getAttribute('data-session-id') === 'a')
  const button = findRoles(row, 'row-fork')[0]
  assert.ok(button, 'each row offers a fork button')
  fireOn(button, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  await flush()
  assert.deepEqual(forks.calls, [{ sessionId: 'a', increaseTitle: true }], 'the host forks the row’s conversation')
  assert.deepEqual(opened, [], 'the press does not open the conversation')
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['a', 'child'] },
  ])
  seed([
    { id: 'a', displayTitle: 'parent', updatedAt: ago(1) },
    { id: 'child', displayTitle: 'parent (1)', updatedAt: ago(0.5) },
  ])
  assert.ok(renderedRowIds().includes('child'), 'the branch shows up in the list')
  tap('Escape')
})

check('hiding today’s conversations does not surface an older one', () => {
  const was = Date.now()
  const noon = new Date(was)
  noon.setHours(12, 0, 0, 0)
  setNow(noon.getTime())
  try {
    registry.publish([], [
      { workspaceId: 'w1', title: 'first', path: 'G:\\work\\first', sessionIds: ['today1', 'today2', 'old'] },
    ])
    seed([
      { id: 'today1', displayTitle: 'today one', updatedAt: ago(1) },
      { id: 'today2', displayTitle: 'today two', updatedAt: ago(2) },
      { id: 'old', displayTitle: 'old one', updatedAt: ago(50) },
    ])
    tap('f')
    assert.deepEqual(renderedRowIds(), ['today1', 'today2'], 'only today’s conversations show')
    const hide = (id) => {
      const row = rowNodes().find((node) => node.getAttribute('data-session-id') === id)
      fireOn(findRoles(row, 'row-hide')[0], 'mousedown', { preventDefault() {}, stopPropagation() {} })
    }
    hide('today1')
    assert.deepEqual(renderedRowIds(), ['today2'], 'hiding one today row leaves the other today row')
    hide('today2')
    assert.deepEqual(renderedRowIds(), [], 'hiding the rest does not surface an older conversation')
    assert.ok(!sectionNames().includes('first'), 'and the workspace heading stays off until it has today activity again')
    tap('Escape')
  } finally {
    setNow(was)
  }
})

check('a freshly created blank conversation is shown in F under its workspace', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['new', 'a'] },
  ])
  seed([
    { id: 'new', displayTitle: '', blank: true, updatedAt: ago(0.01), retainedBy: { mainView: 1 } },
    { id: 'a', displayTitle: 'old one', updatedAt: ago(1) },
  ])
  tap('f')
  assert.deepEqual(renderedRowIds(), ['new', 'a'], 'the blank conversation has a row in its workspace')
  assert.equal(nameText(rowNodes()[0]), expectedLabel('untitledSession'), 'and it reads as a new conversation')
  tap('Escape')
})

check('a new day starts from today and the restore button brings back the last content day', () => {
  const was = Date.now()
  const day1 = new Date(was)
  day1.setHours(12, 0, 0, 0)
  setNow(day1.getTime())
  try {
    registry.publish([], [
      { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['old', 'other'] },
    ])
    seed([
      { id: 'other', displayTitle: 'older', updatedAt: day1.getTime() - 30 * 60 * 60 * 1000 },
      { id: 'old', displayTitle: 'yesterday work', updatedAt: day1.getTime() - 1000 },
    ])
    tap('f')
    assert.deepEqual(renderedRowIds(), ['old'], 'the content day shows its active conversation')
    tap('Escape')
    const day2 = new Date(day1)
    day2.setDate(day2.getDate() + 1)
    setNow(day2.getTime())
    tap('f')
    assert.deepEqual(renderedRowIds(), [], 'a new day starts with nothing active yet')
    const toggle = () => findRoles(taskWindowHost(), 'f-restore')[0]
    assert.ok(toggle(), 'the header offers a restore toggle')
    fireOn(toggle(), 'mousedown', { preventDefault() {}, stopPropagation() {} })
    assert.deepEqual(renderedRowIds(), ['old'], 'restoring shows the last content day’s list')
    assert.equal(fakeWindow.__dshVim.palette().view, 'restore', 'and the window reports the restore view')
    fireOn(toggle(), 'mousedown', { preventDefault() {}, stopPropagation() {} })
    assert.deepEqual(renderedRowIds(), [], 'the toggle goes back to today')
    assert.equal(fakeWindow.__dshVim.palette().view, 'today', 'and the view follows')
    tap('Escape')
  } finally {
    setNow(was)
  }
})

check('the restore view is remembered after the window closes and reopens', () => {
  const was = Date.now()
  const day1 = new Date(was)
  day1.setHours(12, 0, 0, 0)
  setNow(day1.getTime())
  try {
    registry.publish([], [
      { workspaceId: 'w1', title: 'dsh-vim', path: '/work/dsh-vim', sessionIds: ['old'] },
    ])
    seed([{ id: 'old', displayTitle: 'yesterday work', updatedAt: day1.getTime() - 1000 }])
    tap('f')
    assert.deepEqual(renderedRowIds(), ['old'], 'the content day shows its active conversation')
    tap('Escape')
    const day2 = new Date(day1)
    day2.setDate(day2.getDate() + 1)
    setNow(day2.getTime())
    tap('f')
    const toggle = () => findRoles(taskWindowHost(), 'f-restore')[0]
    fireOn(toggle(), 'mousedown', { preventDefault() {}, stopPropagation() {} })
    assert.equal(fakeWindow.__dshVim.palette().view, 'restore', 'the toggle enters the restore view')
    tap('Escape')
    tap('f')
    assert.equal(fakeWindow.__dshVim.palette().view, 'restore', 'reopening keeps the restore view')
    assert.deepEqual(renderedRowIds(), ['old'], 'and shows the last content day again')
    fireOn(toggle(), 'mousedown', { preventDefault() {}, stopPropagation() {} })
    assert.equal(fakeWindow.__dshVim.palette().view, 'today', 'the toggle goes back to today')
    tap('Escape')
    tap('f')
    assert.equal(fakeWindow.__dshVim.palette().view, 'today', 'reopening keeps the today view too')
    assert.deepEqual(renderedRowIds(), [], 'and starts the new day without active rows')
    tap('Escape')
  } finally {
    setNow(was)
  }
})

check('the conversation name is dimmed, and no folder prefix crowds the name cell', () => {
  registry.publish([], [{ workspaceId: 'w1', title: 'a folder', path: 'G:\\work\\one', sessionIds: ['a'] }])
  seed([{ id: 'a', displayTitle: 'a name', updatedAt: ago(1) }])
  tap('f')
  const row = rowNodes()[0]
  const name = row.children[0].children.find((c) => c.getAttribute('data-role') === 'nameText')
  assert.equal(name.style.opacity, '0.72', 'the name is dimmed so a screen of them can be scanned')
  assert.equal(folderPrefix(row), null, 'the workspace heading carries the folder instead')
  assert.ok(!row.children[0].style.opacity, 'the cell around the name carries no opacity of its own')
  tap('Escape')
})

check('the name column takes the slack and the columns stay aligned down the list', () => {
  registry.publish([], [{ workspaceId: 'w1', title: 'a folder', path: 'G:\\work\\one', sessionIds: ['a', 'b'] }])
  seed([
    { id: 'a', displayTitle: 'short', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'a much longer title that needs the room', updatedAt: ago(2) },
  ])
  tap('f')
  const rows = rowNodes()
  assert.ok(
    String(rows[0].style.gridTemplateColumns).includes('minmax(0, 1fr)'),
    'the name track takes the slack'
  )
  assert.notEqual(rows[0].style.justifyContent, 'start', 'so the columns after it share one edge')
  assert.equal(
    rows[0].style.gridTemplateColumns,
    rows[1].style.gridTemplateColumns,
    'and every row lays out the same columns'
  )
  assert.equal(rows[0].children[0].style.maxWidth, '210px', 'a title is capped to the default panel width')
  tap('Escape')
})

check('the configured panel width stays fixed instead of following the content', () => {
  fakeWindow.__dshVim.update({ paletteWidth: 1180 })
  registry.publish([], [{ workspaceId: 'w1', title: 'a folder', path: 'G:\\work\\one', sessionIds: ['a', 'b'] }])
  seed([
    { id: 'a', displayTitle: 'short', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'another one', updatedAt: ago(2) },
  ])
  tap('f')
  const host = body.children[body.children.length - 1]
  const panel = host.children[0]
  assert.equal(panel.style.width, 'min(1180px, 94vw)', 'the panel keeps the configured width')
  assert.equal(panel.style.height, '82vh', 'and its configured height')
  assert.equal(
    rowNodes()[0].style.gridTemplateColumns,
    rowNodes()[1].style.gridTemplateColumns,
    'rows still share one set of columns'
  )
  const search = findRoles(taskWindowHost(), 'search')[0]
  search.value = 'short'
  fireOn(search, 'input', {})
  assert.equal(panel.style.width, 'min(1180px, 94vw)', 'and filtering the list does not resize it')
  assert.equal(panel.style.height, '82vh', 'neither in width nor in height')
  tap('Escape')
})

check('a conversation no folder accounts for is named by nothing', () => {
  registry.clear()
  seed([{ id: 'a', displayTitle: 'loose', updatedAt: ago(40) }])
  tap('f')
  tap('d')
  assert.equal(folderPrefix(rowNodes()[0]), null, 'no folder, so there is nothing to prefix')
  assert.equal(nameText(rowNodes()[0]), 'loose', 'and the name is still the whole of the name cell')
  tap('Escape')
})

check('a row being renamed shows the name box, not a prefix in front of it', () => {
  seed([
    { id: 'a', displayTitle: 'today', updatedAt: ago(1) },
    { id: 'old', displayTitle: 'older name', updatedAt: ago(40) },
  ])
  tap('f')
  clickMore()
  // Walk onto the More row and rename it: the input takes the whole name cell.
  tap('d')
  assert.equal(rowNodes()[1].getAttribute('data-session-id'), 'old')
  tap('r')
  const box = renameBox()
  assert.ok(box, 'the row under More can be renamed')
  assert.equal(folderPrefix(rowNodes()[1]), null, 'and the prefix steps aside for the box being typed into')
  assert.equal(box.style.gridColumn, '2', 'the name box is still the name column')
  tap('Escape')
})

check('the row order is state, name, actions, tags, turns and time', () => {
  // Pinned rather than derived: a column added later would move every one of
  // these numbers, and nothing else in the suite would notice.
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'here', displayTitle: 'here', updatedAt: ago(2), retainedBy: { mainView: 1 } },
  ])
  tap('f')
  const rows = rowNodes()
  const tag = hereChip(rows[1])
  assert.ok(tag, 'the row on screen carries the tag')
  assert.equal(rows[1].children[0].style.gridColumn, '2', 'the conversation name is the second column')
  assert.ok(rows[1].children[0].children.includes(tag), 'and the tag sits inside that same cell')
  assert.equal(tagButton(rows[1]).style.gridColumn, '4', 'the tag button is the fourth column')
  assert.equal(rightTracks(rows[1]).length, 4, 'actions, tags, turns, time')
  assert.equal(rows[0].children[0].style.gridColumn, '2', 'and every other row starts its name at the same x')
  tap('Escape')
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  tap('f')
  const bare = rowNodes()[0]
  assert.equal(hereChip(bare), null, 'no row claims to be where you are')
  assert.equal(rightTracks(bare).length, 4, 'so the list keeps its four right-hand columns')
  assert.equal(tagButton(bare).style.gridColumn, '4', 'and the tag button keeps its own column')
  tap('Escape')
})

check('a host without a workspace registry still lists conversations', () => {
  registry.clear()
  seed([{ id: 'a', displayTitle: 'still here', updatedAt: ago(1) }])
  tap('f')
  assert.equal(nameText(rowNodes()[0]), 'still here', 'the row is just the name')
  assert.deepEqual(sectionNames(), [expectedLabel('groupRecent')], 'and the browsing heading is still there')
  tap('Escape')
})

check('the More heading says how much is behind it', () => {
  seed([
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(1) },
    { id: 'old1', displayTitle: 'old 1', updatedAt: ago(20) },
    { id: 'old2', displayTitle: 'old 2', updatedAt: ago(30) },
    { id: 'old3', displayTitle: 'old 3', updatedAt: ago(40) },
  ])
  tap('f')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupRecent'), expectedLabel('groupMore')],
    'the fresh one is under the browsing heading, the rest under the seat'
  )
  assert.equal(sectionHeaders()[1].count, '3', 'which counts them')
  clickMore()
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.rows.length, 4, 'the press on it loads them')
  assert.equal(sectionHeaders()[1].count, null, 'and the count goes away when nothing is left behind')
  tap('Escape')
})

check('a heading is not a row: it is never selectable', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  // One browsing heading and two rows, so a selection that counted elements
  // would be able to land on the heading. It must not: the movement keys walk
  // the rows. (Nothing is behind the seat here, so there is no seat.)
  assert.equal(listNodes().length, 3, 'the browsing heading and both rows')
  assert.equal(rowNodes().length, 2, 'but only the rows are rows')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().index, 1, 'd moves between conversations')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().index, 0, 'and wraps over the heading, not onto it')
  assert.equal(fakeWindow.__dshVim.palette().onMore, false, 'no heading is standable when nothing is behind it')
  tap('Escape')
})

check('a waiting row stays in its workspace and the heading reports it', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'a folder', path: 'G:\\work\\one', sessionIds: ['idle', 'ask'] },
  ])
  seed([
    { id: 'idle', displayTitle: 'nothing owed', updatedAt: ago(1) },
    { id: 'ask', displayTitle: 'needs an answer', updatedAt: ago(2) },
  ])
  statusFeed.put('ask', { running: false, pendingInteraction: { kind: 'approval' } })
  tap('f')
  assert.deepEqual(
    sectionNames(),
    ['a folder'],
    'the workspace is still the one heading'
  )
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['idle', 'ask'],
    'status never moves the row out of its fixed place'
  )
  assert.equal(
    sectionHeaders()[0].count,
    '1 ' + expectedLabel('headMine'),
    'the heading says the workspace has something waiting'
  )
  assert.ok(stateChip(rowNodes()[1]), 'and the row itself keeps its state chip')
  tap('Escape')
})

check('a conversation waiting since yesterday is not hidden behind More', () => {
  // The point of reading the attention blocks off the whole pool: a debt older
  // than the recency window is the one most worth seeing, and a window that only
  // looked at the last twelve hours would file it under "More".
  seed([
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(1) },
    { id: 'stuck', displayTitle: 'stuck since yesterday', updatedAt: ago(30) },
  ])
  statusFeed.put('stuck', { running: false, pendingInteraction: { kind: 'answer' } })
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.deepEqual(
    state.rows.map((r) => r.id),
    ['stuck', 'fresh'],
    'the old debt is up front, not behind the seat'
  )
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupMine'), expectedLabel('groupRecent')],
    'and it is not under a More heading'
  )
  tap('Escape')
})

check('a waiting row is listed once inside its workspace, not lifted into its own block', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'a folder', path: 'G:\\work\\one', sessionIds: ['ask', 'idle'] },
  ])
  seed([
    { id: 'ask', displayTitle: 'needs an answer', updatedAt: ago(1) },
    { id: 'idle', displayTitle: 'nothing owed', updatedAt: ago(2) },
  ])
  statusFeed.put('ask', { running: false, pendingInteraction: { kind: 'approval' } })
  tap('f')
  const ids = fakeWindow.__dshVim.palette().rows.map((r) => r.id)
  assert.equal(ids.length, new Set(ids).size, 'no conversation appears twice')
  assert.deepEqual(ids, ['ask', 'idle'], 'the owed row is listed once, in its fixed workspace order')
  const block = fakeWindow.__dshVim.palette().sections[0]
  assert.equal(block.kind, 'workspace', 'the only block is the workspace')
  assert.deepEqual(block.ids, ['ask', 'idle'], 'and it holds both rows')
  tap('Escape')
})

check('the oldest debt comes first inside the waiting block', () => {
  seed([
    { id: 'newer', displayTitle: 'just asked', updatedAt: ago(0.1) },
    { id: 'older', displayTitle: 'asked a while ago', updatedAt: ago(3) },
  ])
  // Both were seen entering flight, so the block can order by how long they have
  // been waiting rather than by when they were last touched.
  statusFeed.put('older', { running: true })
  statusFeed.put('newer', { running: true })
  clock.advance(5 * 60 * 1000)
  statusFeed.put('older', { running: false, pendingInteraction: { kind: 'approval' } })
  statusFeed.put('newer', { running: false, pendingInteraction: { kind: 'answer' } })
  tap('f')
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['older', 'newer'],
    'the conversation that has been waiting longer is on top'
  )
  tap('Escape')
})

check('a conversation in flight is listed apart, and does not lead', () => {
  seed([
    { id: 'busy', displayTitle: 'running now', updatedAt: ago(1) },
    { id: 'idle', displayTitle: 'quiet', updatedAt: ago(2) },
  ])
  statusFeed.put('busy', { running: true })
  tap('f')
  assert.deepEqual(
    sectionNames(),
    [expectedLabel('groupLive'), expectedLabel('groupRecent')],
    'the in-flight block is named, and the browsing rows keep their own heading'
  )
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['busy', 'idle'],
    'it is listed above the browsing rows'
  )
  tap('Escape')
})

check('the in-flight block is dimmed, and a waiting row is not', () => {
  seed([
    { id: 'busy', displayTitle: 'running now', updatedAt: ago(1) },
    { id: 'ask', displayTitle: 'needs me', updatedAt: ago(2) },
  ])
  statusFeed.put('busy', { running: true })
  statusFeed.put('ask', { running: false, pendingInteraction: { kind: 'approval' } })
  tap('f')
  const rows = rowNodes()
  const order = fakeWindow.__dshVim.palette().rows.map((r) => r.id)
  assert.deepEqual(order, ['ask', 'busy'], 'the waiting row leads')
  // The dimming is the whole difference between "this wants you" and "this is
  // merely moving": same row, same columns, less weight.
  assert.ok(!rows[0].style.opacity, 'a row waiting on the reader is at full weight')
  assert.equal(rows[1].style.opacity, '0.62', 'a row in flight is dimmed')
  tap('Escape')
})

check('the window opens on the first thing waiting on the reader', () => {
  seed([
    { id: 'top', displayTitle: 'newest but quiet', updatedAt: ago(1) },
    { id: 'ask', displayTitle: 'needs me', updatedAt: ago(9) },
  ])
  statusFeed.put('ask', { running: false, pendingInteraction: { kind: 'approval' } })
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.rows[state.index].id, 'ask', 'the selection lands on what is owed, not on the newest row')
  tap('Escape')
})

check('with nothing owed the window opens where the reader already is', () => {
  seed([
    { id: 'newest', displayTitle: 'newest', updatedAt: ago(1) },
    { id: 'here', displayTitle: 'where I am', updatedAt: ago(4), retainedBy: { mainView: 1 } },
  ])
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.rows[state.index].id, 'here', 'the fallback is the old behaviour, unchanged')
  tap('Escape')
})

check('dealing with one row makes the next press land on the next owed one', () => {
  seed([
    { id: 'first', displayTitle: 'first debt', updatedAt: ago(9) },
    { id: 'second', displayTitle: 'second debt', updatedAt: ago(1) },
  ])
  statusFeed.put('first', { running: false, pendingInteraction: { kind: 'approval' } })
  statusFeed.put('second', { running: false, pendingInteraction: { kind: 'answer' } })
  tap('f')
  assert.equal(fakeWindow.__dshVim.palette().rows[0].id, 'first', 'the older debt is on top')
  // The reader deals with it: the approval is given, so the turn resumes and the
  // row is no longer waiting. That is the queue behaviour — no key, no bookmark.
  statusFeed.put('first', { running: true })
  tap('Escape')
  tap('f')
  assert.equal(
    fakeWindow.__dshVim.palette().rows[0].id,
    'second',
    'the next press opens on the next thing owed'
  )
  tap('Escape')
})

check('the headline says what is waiting, and can say nothing is', () => {
  seed([{ id: 'busy', displayTitle: 'running', updatedAt: ago(1) }])
  statusFeed.put('busy', { running: true })
  tap('f')
  assert.equal(
    fakeWindow.__dshVim.palette().headline,
    '1 ' + expectedLabel('headLive'),
    'a running turn is reported as in flight, not as waiting on the reader'
  )
  tap('Escape')
  // Nothing owed and nothing moving: the window can say so, which is the one
  // thing a header of raw counts could never do.
  seed([{ id: 'quiet', displayTitle: 'quiet', updatedAt: ago(1) }])
  tap('f')
  assert.equal(
    fakeWindow.__dshVim.palette().headline,
    expectedLabel('headQuiet'),
    'the quiet case gets a sentence, not a count'
  )
  tap('Escape')
})

check('the More seat can be reached with the movement keys', () => {
  const older = []
  for (let i = 1; i <= 21; i++) {
    older.push({ id: 'old' + i, displayTitle: 'old ' + i, updatedAt: ago(20 + i) })
  }
  seed([{ id: 'fresh', displayTitle: 'fresh', updatedAt: ago(1) }, ...older])
  tap('f')
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 1, 'only the fresh one is loaded')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().onMore, true, 'd walks onto the seat, which has something behind it')
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 1, 'standing on it loads nothing by itself')
  // Confirming while standing on it is what opens it, so the keyboard reaches
  // the older conversations without any key gaining a second meaning.
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.rows.length, 21, 'the press revealed a batch')
  assert.equal(state.onMore, true, 'and with more still behind it, the cursor stays on the seat')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().onMore, false, 'stepping down leaves the seat for a row')
  tap('Escape')
})

check('the seat is not a row: no key acts on the row it stands in front of', () => {
  const older = []
  for (let i = 1; i <= 21; i++) {
    older.push({ id: 'old' + i, displayTitle: 'old ' + i, updatedAt: ago(20 + i) })
  }
  seed([{ id: 'fresh', displayTitle: 'fresh', updatedAt: ago(1) }, ...older])
  tap('f')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().onMore, true, 'the cursor is on the seat')
  // Confirming on the seat opens the seat. It must never travel to the row the
  // seat is drawn in front of — that is the conversation the reader has already
  // stepped past.
  opened.length = 0
  tap('Enter')
  assert.deepEqual(opened, [], 'confirming on the seat opens the seat, never the row above it')
  assert.equal(fakeWindow.__dshVim.palette().onMore, true, 'and the cursor is still on the seat')
  assert.equal(fakeWindow.__dshVim.palette().rows.length, 21, 'the seat gave up its batch')
  // The keys that act on "the selected conversation" must find nothing to act
  // on, rather than silently grabbing the row behind the seat.
  tap('r')
  assert.equal(
    listNodes().some((node) => node.children[0] && node.children[0].tagName === 'INPUT'),
    false,
    'rename finds no conversation under the cursor and opens no name box'
  )
  tap('Escape')
})

check('the seat stops being a place once nothing is behind it', () => {
  seed([
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(1) },
    { id: 'old1', displayTitle: 'old 1', updatedAt: ago(20) },
  ])
  tap('f')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().onMore, true, 'there is something behind it, so it can be stood on')
  // That batch was the last one, so the seat is no longer a place to stand: the
  // cursor comes off it and onto the first row it revealed, rather than staying
  // on a heading that has nothing left to give.
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.equal(state.onMore, false, 'the seat is gone once it is empty')
  assert.equal(state.rows.length, 2, 'and the batch it revealed is on screen')
  assert.equal(state.rows[state.index].id, 'old1', 'with the cursor on the first row it revealed')
  tap('Escape')
})

check('the footer says how to reach the seat while it has something behind it', () => {
  seed([
    { id: 'fresh', displayTitle: 'fresh', updatedAt: ago(1) },
    { id: 'old1', displayTitle: 'old 1', updatedAt: ago(20) },
  ])
  tap('f')
  assert.ok(footerText().includes(expectedLabel('moreHint')), 'the hint names the seat while it can be reached')
  tap('Escape')
  // A list with nothing behind the seat must not advertise one.
  seed([{ id: 'only', displayTitle: 'only', updatedAt: ago(1) }])
  tap('f')
  assert.ok(!footerText().includes(expectedLabel('moreHint')), 'and drops it when there is nothing to reach')
  tap('Escape')
})

check('a clock under a minute shows no duration at all', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  statusFeed.put('a', { running: false })
  statusFeed.put('a', { running: true })
  clock.advance(59 * 1000)
  tap('f')
  assert.deepEqual(
    renderedStatuses(),
    [[expectedLabel('statusRunning')]],
    'under a minute there is no duration worth reading, so none is shown'
  )
  assert.equal(metaText(rowNodes()[0]), 1 + expectedLabel('hoursAgo'), 'and the time column keeps the plain relative time')
  clock.advance(1000)
  assert.deepEqual(
    renderedStatuses(),
    [[expectedLabel('statusRunning')]],
    'the state chip stays the bare state'
  )
  assert.equal(metaText(rowNodes()[0]), elapsedCell(1), 'and the first whole minute appears in the time column')
  tap('Escape')
})

check('a press on a heading switches nothing and moves nothing', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'folder one', path: 'G:\\work\\one', sessionIds: ['a'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'old', displayTitle: 'old', updatedAt: ago(30) },
  ])
  tap('f')
  opened.length = 0
  const heading = listNodes().find((node) => node.__attrs['data-session-id'] === undefined)
  assert.ok(heading, 'a heading is on screen')
  fireOn(heading, 'mousedown', { preventDefault() {}, stopPropagation() {} })
  assert.deepEqual(opened, [], 'a heading is not a conversation to travel to')
  assert.equal(fakeWindow.__dshVim.palette().index, 0, 'and it is not a row the selection can land on')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the window stays up')
  tap('Escape')
})

check('a conversation on screen stays in its workspace place, and the selection follows it', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'first', path: 'G:\\work\\first', sessionIds: ['a', 'old'] },
    { workspaceId: 'w2', title: 'second', path: 'G:\\work\\second', sessionIds: ['b'] },
  ])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
    { id: 'old', displayTitle: 'the one I am in', updatedAt: ago(40), retainedBy: { mainView: 1 } },
  ])
  tap('f')
  assert.deepEqual(
    fakeWindow.__dshVim.palette().rows.map((r) => r.id),
    ['a', 'old', 'b'],
    'the workspace order holds, and the row on screen is not lifted'
  )
  assert.deepEqual(
    sectionNames(),
    ['first', 'second'],
    'it stays under its own workspace heading'
  )
  assert.equal(fakeWindow.__dshVim.palette().rows[1].id, 'old', 'and the selection lands on it')
  assert.ok(hereChip(rowNodes()[1]), 'with the chip on that same row')
  tap('Escape')
})

check('the task window reports its own blocks to the console', () => {
  // The task window now reports fixed workspace blocks; the debug readout names
  // them so the cut can be read without counting elements — a heading is not a
  // row, and the selection index counts conversations only.
  registry.publish([], [{ workspaceId: 'w1', title: 'folder', path: 'G:\\work\\one', sessionIds: ['a'] }])
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'old', displayTitle: 'old', updatedAt: ago(2) },
  ])
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.deepEqual(
    state.sections.map((section) => section.kind),
    ['workspace', 'workspace'],
    'block by block: one workspace, then the ungrouped rows'
  )
  assert.equal(state.sections[0].label, 'folder', 'the first block names its workspace')
  assert.deepEqual(state.sections[0].ids, ['a'], 'and says which conversations it holds')
  assert.equal(state.sections[0].count, 1, 'a block counts its rows')
  assert.equal(state.sections[1].label, expectedLabel('groupUngrouped'), 'the loose row gets its own block')
  assert.deepEqual(state.sections[1].ids, ['old'], 'which holds the row no workspace claims')
  tap('Escape')
})

check('opening the window does not reorder a folder for the row you are in', () => {
  registry.publish([], [
    { workspaceId: 'w1', title: 'folder', path: 'G:\\work\\one', sessionIds: ['a', 'b', 'c'] },
  ])
  seed([
    { id: 'a', displayTitle: 'newest', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'middle', updatedAt: ago(2) },
    { id: 'c', displayTitle: 'oldest and current', updatedAt: ago(3), retainedBy: { mainView: 1 } },
  ])
  tap('f')
  const state = fakeWindow.__dshVim.palette()
  assert.deepEqual(state.rows.map((r) => r.id), ['a', 'b', 'c'], 'the fixed order holds')
  assert.equal(state.index, 2, 'the selection is the row you are in, at the bottom')
  assert.ok(hereChip(rowNodes()[2]), 'and the chip marks it there')
  tap('Escape')
})

check('the window keeps the scroll keys wherever the pointer is parked', () => {
  // The result of a press must not depend on where the mouse was left: the
  // window owns `e`/`d` while it is open, over the card or over the page.
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 2000 },
    { id: 'b', displayTitle: 'b', updatedAt: 1000 },
  ])
  tap('f')
  movePointer(600, 300) // the conversation, not the card
  assert.equal(tap('d'), true, 'd belongs to the task window')
  assert.equal(fakeWindow.__dshVim.palette().index, 1, 'and it moved the selection')
  clock.advance(1000)
  assert.equal(transcript.scrollTop, 0, 'nothing may scroll behind the window')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'and the window stays up')
  tap('Escape')
})

check('a press beside the window puts it away, and the page still gets the press', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  tap('f')
  const host = body.children[body.children.length - 1]
  const card = cardNode()
  assert.equal(card.getAttribute('role'), 'dialog', 'the card is the dialog, not the backdrop')
  assert.equal(host.style.pointerEvents, 'none', 'the backdrop must not swallow clicks meant for the page')
  assert.equal(card.style.pointerEvents, 'auto', 'while the card itself stays clickable')
  assert.deepEqual(host.__listeners, {}, 'and the backdrop carries no handler of its own')
  // A click on the backdrop is a click on the page, so it reaches the page — and
  // the window, which the press was aimed past, goes with it.
  let swallowed = false
  fire('pointerdown', {
    type: 'pointerdown',
    target: host,
    button: 0,
    preventDefault() {
      swallowed = true
    },
    stopPropagation() {
      swallowed = true
    },
  })
  assert.equal(swallowed, false, 'the plugin must not swallow the press: the page still gets it')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'and the window goes away with it')
  assert.equal(body.children.length, 0, 'which unmounts it')
})

check('a press on the card is the window talking, not a way out', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 2000 },
    { id: 'b', displayTitle: 'b', updatedAt: 1000 },
  ])
  tap('f')
  const at = fakeWindow.__dshVim.palette().index
  press(cardNode())
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'the card is the window')
  assert.equal(fakeWindow.__dshVim.palette().index, at, 'and a press on it moves nothing')
  press(rowNodes()[0])
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'a row on the card is inside it too')
  press(body)
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'while the page beside the card is not')
})

check('a press outside the task window closes it wherever it lands', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  tap('f')
  // The sidebar is the page too: a press there still closes the window, and the
  // host's own click on it is not ours to stop.
  press(sidebar)
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'the sidebar is outside the card')
  assert.equal(body.children.length, 0, 'and the window unmounts')
  tap('f')
  press(transcript)
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'and so is the conversation')
  assert.equal(body.children.length, 0, 'either way it is gone')
})

check('a right-button press outside leaves the window alone', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  tap('f')
  // A right-click is asking the page for a menu; a window that vanished under it
  // would take the selection the menu was about to act on with it.
  fire('pointerdown', { type: 'pointerdown', target: transcript, button: 2 })
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'only the main button is a way out')
  fire('pointerdown', { type: 'pointerdown', target: transcript, button: 1 })
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'and the middle button is not one either')
  press(transcript)
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'while the main button still is')
})

check('a press outside with a half-typed name closes the window and drops the name', () => {
  seed([{ id: 'a', displayTitle: 'keep me', updatedAt: ago(1) }])
  tap('f')
  tap('r')
  const box = renameBox()
  assert.ok(box, 'the row must be renaming')
  typeIn(box, 'half typed')
  // The name box is on the card, so a press in it is not a way out — otherwise
  // clicking into the name to fix a character would throw the name away.
  press(box)
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'a press in the name box is inside')
  assert.equal(renameBox(), box, 'and the draft is still being typed')
  press(transcript)
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'a press outside closes, as Escape does at the window')
  assert.equal(renameBox(), null, 'and the half-typed name goes with it')
  assert.deepEqual(renames.calls, [], 'nothing is ever sent for a name nobody finished')
})

check('a press on the page changes nothing when no window is open', () => {
  assert.equal(fakeWindow.__dshVim.palette().open, false)
  assert.equal(fakeWindow.__dshVim.modelPick().open, false)
  press(transcript)
  press(sidebar)
  press(editor)
  assert.equal(body.children.length, 0, 'no window may open itself on a press')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'and none of them opened on the way')
  assert.equal(fakeWindow.__dshVim.modelPick().open, false, 'either kind')
})

check('a running conversation is marked, and the window is real DOM', () => {
  seed([
    { id: 'a', displayTitle: 'busy one', updatedAt: 2000, running: true },
    { id: 'b', displayTitle: 'idle one', updatedAt: 1000 },
  ])
  tap('f')
  const host = body.children[body.children.length - 1]
  assert.ok(host, 'the window must be appended to the body')
  const list = listContainer()
  // The list carries a heading above the "in flight" block now, so "one row per
  // conversation" is counted on the rows, not on the list's raw children.
  const rows = rowNodes()
  assert.equal(rows.length, 2, 'one row per conversation')
  assert.equal(rows[0].getAttribute('data-session-id'), 'a')
  assert.equal(rows[0].getAttribute('aria-selected'), 'true', 'the selected row is announced')
  assert.equal(rows[1].getAttribute('aria-selected'), 'false')
  assert.ok(list.textContent.includes('busy one'))
  tap('Escape')
  assert.equal(body.children.length, 0, 'closing must unmount the window')
})

check('an empty catalogue shows a placeholder instead of nothing', () => {
  seed([])
  tap('f')
  const host = body.children[body.children.length - 1]
  const list = listContainer()
  assert.equal(list.children.length, 1)
  assert.ok(list.children[0].textContent.length > 0, 'the empty state must say something')
  assert.deepEqual(opened, [])
  tap('Enter')
  assert.deepEqual(opened, [], 'Enter on an empty list must not switch anything')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'and it must stay open')
  tap('Escape')
})

check('a live feed update keeps the selection on the same conversation', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    { id: 'b', displayTitle: 'b', updatedAt: 2000 },
    { id: 'c', displayTitle: 'c', updatedAt: 1000 },
  ])
  tap('f')
  tap('d')
  assert.equal(fakeWindow.__dshVim.palette().index, 1)
  // A new conversation arrives and outranks everything.
  feed.publish(['z', 'a', 'b', 'c'], {
    z: { id: 'z', displayTitle: 'brand new', updatedAt: 9000 },
    a: { id: 'a', displayTitle: 'a', updatedAt: 3000 },
    b: { id: 'b', displayTitle: 'b', updatedAt: 2000 },
    c: { id: 'c', displayTitle: 'c', updatedAt: 1000 },
  })
  const after = fakeWindow.__dshVim.palette()
  assert.deepEqual(after.rows.map((r) => r.id), ['z', 'a', 'b', 'c'], 'the new row must sort in')
  assert.equal(after.rows[after.index].id, 'b', 'the selection must still be the same conversation')
  tap('Escape')
})

check('the feed subscription is dropped when the window closes', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  tap('f')
  assert.equal(feed.listeners.length, 1, 'an open window listens to the feed')
  tap('Escape')
  assert.equal(feed.listeners.length, 0, 'closing must unsubscribe')
})

check('typing next to the window leaves the window where it is', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  tap('f')
  assert.equal(keydown('f', { target: composer }), false, 'the letter belongs to the field')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'and the window stays up while you type')
  tap('Escape')
})

check('losing the window leaves the task window up', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  tap('f')
  for (const l of listeners.slice()) if (l.type === 'blur') l.fn({})
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'alt-tabbing away must not take it down')
  // The tab going away is the same story as the window going away.
  fire('visibilitychange', { type: 'visibilitychange', target: fakeDocument })
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'nor may switching tabs')
  tap('Escape')
  assert.equal(fakeWindow.__dshVim.palette().open, false, 'Escape still closes it')
})

check('the task-window key stays inert while the composer has focus', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: 1000 }])
  const swallowed = keydown('f', { target: composer })
  assert.equal(swallowed, false, 'f must reach the composer untouched')
  assert.equal(fakeWindow.__dshVim.palette().open, false)
})

check('Escape takes focus back out of the composer', () => {
  fakeDocument.activeElement = composer
  keydown('d')
  clock.advance(1000)
  assert.equal(transcript.scrollTop, 0, 'a focused composer withholds the scroll keys')
  keydown('Escape')
  assert.equal(blurCount, 1, 'Escape must blur the composer')
  assert.equal(fakeDocument.activeElement, body)
  keydown('d')
  clock.advance(1000)
  assert.ok(transcript.scrollTop > 0, 'and the scroll keys must work again straight away')
})

check('Escape the shell already claimed is left to the shell', () => {
  fakeDocument.activeElement = composer
  keydown('Escape', { defaultPrevented: true })
  assert.equal(blurCount, 0, 'a handled Escape must not steal focus')
  assert.equal(fakeDocument.activeElement, composer)
})

check('Escape only blurs a focused editable', () => {
  fakeDocument.activeElement = button
  keydown('Escape')
  assert.equal(blurCount, 0, 'a focused button is not the composer')
  fakeDocument.activeElement = composer
  keydown('Escape', { shiftKey: true })
  assert.equal(blurCount, 0, 'a modified Escape is a different gesture')
  keydown('Escape', { key: 'd' })
  assert.equal(blurCount, 0, 'other keys are untouched')
})

check('the Escape gesture can be turned off', () => {
  fakeWindow.__dshVim.update({ escapeBlurs: false })
  assert.equal(fakeWindow.__dshVim.settings().escapeBlurs, false)
  fakeDocument.activeElement = composer
  keydown('Escape')
  assert.equal(blurCount, 0, 'the setting must actually gate the blur')
})

check('the settings page exposes the Escape gesture', () => {
  const choice = settingsElements().find(
    (e) => Array.isArray(e.props.options) && e.props.options.some((o) => o.value === 'on')
  )
  assert.ok(choice, 'the toggle must be on the page')
  assert.equal(choice.props.value, 'on', 'shipped default is on')
  choice.props.onSet('off')
  assert.equal(fakeWindow.__dshVim.settings().escapeBlurs, false)
  choice.props.onSet('on')
  assert.equal(fakeWindow.__dshVim.settings().escapeBlurs, true)
})

check('arriving never leaves the caret in the message box', () => {
  // The host focuses the box from a render effect on first load, on a switch
  // and when a run ends. All three arrive here the same way: a focusin with no
  // gesture behind it.
  shellFocus(editor)
  assert.equal(editorBlurs, 1, 'the box must give the keyboard back')
  assert.equal(fakeDocument.activeElement, body, 'and the scroll keys must already work')
  tap('d')
  clock.advance(1000)
  assert.ok(transcript.scrollTop > 0, 'no key press needed to be productive again')
})

check('switching from the task window leaves focus out of the message box', () => {
  seed([
    { id: 'a', displayTitle: 'a', updatedAt: ago(1) },
    { id: 'b', displayTitle: 'b', updatedAt: ago(2) },
  ])
  tap('f')
  tap('Enter')
  assert.deepEqual(opened, ['a'], 'the selected conversation opens')
  // The box is focused from a render effect, so it arrives after the switch
  // returned; the switch itself must not license it either.
  shellFocus(editor)
  assert.equal(editorBlurs, 1, 'the switch must not hand the box the keyboard')
  assert.equal(fakeDocument.activeElement, body)
})

check('the box never takes the keyboard by itself, however long it waits', () => {
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  tap('f')
  tap('Enter')
  clock.advance(5000)
  shellFocus(editor)
  assert.equal(editorBlurs, 1, 'the rule stands, it is not a window that expires')
  assert.equal(fakeDocument.activeElement, body)
  // A run ending is the other moment the host reaches for the box.
  clock.advance(30000)
  shellFocus(editor)
  assert.equal(editorBlurs, 2, 'and it holds for the end of a turn too')
})

check('a clipboard tool that brings the window forward keeps the caret', () => {
  // Ditto and the dictation tools work by bringing this window to the front and
  // then *typing* Ctrl+V — they never click into the box. The focus that lands
  // there is theirs, a side effect of the return, and it has to survive long
  // enough for the key they are about to press; refusing it is what made the
  // automatic paste land nowhere while a manual Ctrl+V still worked.
  blurWindow()
  refocusWindow()
  shellFocus(editor)
  assert.equal(editorBlurs, 0, 'the box keeps the caret the tool is about to paste into')
  assert.equal(fakeDocument.activeElement, editor, 'which is where the paste goes')
  // The key itself is a chord, so the plugin never claims it.
  assert.equal(keydown('v', { target: editor, ctrlKey: true }), false, 'Ctrl+V is left to the host')
})

check('a focus long after the return is still given back', () => {
  // The licence is for the moment of returning, not for the rest of the session:
  // the shell's render effect reaching for the box a while later is the same
  // rule as ever.
  blurWindow()
  refocusWindow()
  clock.advance(2000)
  shellFocus(editor)
  assert.equal(editorBlurs, 1, 'a late focus is not the tail of the return')
  assert.equal(fakeDocument.activeElement, body, 'so the scroll keys stay live')
})

check('the returned window does not license the box forever', () => {
  // One return, one grace: a focus arriving without a return of its own still
  // meets the standing rule, so the "your fingers get it back" promise holds.
  blurWindow()
  refocusWindow()
  shellFocus(editor)
  assert.equal(editorBlurs, 0, 'the tool keeps the caret it asked for')
  clock.advance(2000)
  shellFocus(editor)
  assert.equal(editorBlurs, 1, 'the next unrequested focus is refused again')
})

check('sending hands the keyboard back to the page', () => {
  // The box holds DOM focus across a send: the host's own focus lands on the
  // element it is already on, which changes nothing and raises no focusin. The
  // guard on focus events has nothing to catch here, so this one moment is
  // answered by a blur of the plugin's own — and the caret the typing had
  // licensed is spent by the send that made the draft leave.
  tap(' ')
  editor.textContent = 'a message'
  const prevented = keydown('Enter', { target: editor })
  assert.equal(prevented, false, 'the key is still the host\'s to send with')
  clock.advance(1)
  assert.equal(editorBlurs, 1, 'the box must give the keyboard back')
  assert.equal(fakeDocument.activeElement, body, 'and no Escape is needed to be productive again')
  tap('d')
  clock.advance(1000)
  assert.ok(transcript.scrollTop > 0, 'd scrolls on the very next keypress')
  // The key this started from: f is a letter the box would otherwise swallow.
  seed([{ id: 'a', displayTitle: 'a', updatedAt: ago(1) }])
  tap('f')
  assert.equal(fakeWindow.__dshVim.palette().open, true, 'and f opens the task window')
  editor.textContent = ''
})

check('a host focus behind the send is refused like any other', () => {
  tap(' ')
  editor.textContent = 'a message'
  keydown('Enter', { target: editor })
  // The shell reaching for the box a beat later is nothing the send licensed,
  // so the standing rule answers it on its own.
  shellFocus(editor)
  clock.advance(500)
  assert.equal(editorBlurs, 1, 'one blur, whichever of the two gets there first')
  assert.equal(fakeDocument.activeElement, body)
  editor.textContent = ''
})

check('asking for the keyboard again vetoes the hand-back', () => {
  tap(' ')
  editor.textContent = 'a message'
  keydown('Enter', { target: editor })
  // A user who wants to keep writing asks for the box again before the probes
  // land; that is a veto, not a suggestion.
  tap(' ')
  clock.advance(500)
  assert.equal(fakeDocument.activeElement, editor, 'the box keeps what was asked for')
  assert.equal(editorBlurs, 0, 'so nothing pulls the caret back out of it')
  editor.textContent = ''
})

check('three keys that look like a send are not one', () => {
  tap(' ')
  // An empty box: Enter has nothing to send, so the caret stays.
  keydown('Enter', { target: editor })
  clock.advance(500)
  assert.equal(editorBlurs, 0, 'nothing typed, nothing sent')
  assert.equal(fakeDocument.activeElement, editor)

  // A candidate list: Enter takes the highlighted entry and keeps the draft.
  editor.textContent = '/plan'
  setMenuOnScreen(true)
  keydown('Enter', { target: editor })
  clock.advance(500)
  assert.equal(editorBlurs, 0, 'the list arbitrates the key, so the box keeps it')
  setMenuOnScreen(false)

  // A line break: the message is not going anywhere.
  keydown('Enter', { target: editor, shiftKey: true })
  clock.advance(500)
  assert.equal(editorBlurs, 0, 'breaking a line must not take the keyboard')
  editor.textContent = ''
})

check('a key an IME is assembling is never read as a send', () => {
  tap(' ')
  editor.textContent = '半个'
  // Taking the caret away mid-word would cost the user the input they are
  // still composing, which is the one outcome worth any amount of guarding.
  keydown('Enter', { target: editor, isComposing: true })
  clock.advance(500)
  assert.equal(editorBlurs, 0, 'the composing key belongs to the IME')
  assert.equal(fakeDocument.activeElement, editor)
  editor.textContent = ''
})

check('Ctrl+Enter sends in every mode, and brings the keyboard back with it', () => {
  // In the other two modes Enter is the plugin's own line break, so the host's
  // accelerator is the only send left — and it has to be seen past the guard
  // that keeps chords out of the page.
  fakeWindow.__dshVim.update({ sendMode: 'newline' })
  tap(' ')
  editor.textContent = 'a message'
  const prevented = keydown('Enter', { target: editor, ctrlKey: true })
  assert.equal(prevented, false, 'the host keeps its own send accelerator')
  clock.advance(500)
  assert.equal(editorBlurs, 1, 'and the keyboard still comes back')
  assert.equal(fakeDocument.activeElement, body)
  fakeWindow.__dshVim.update({ sendMode: 'host' })
  editor.textContent = ''
})

check('the post-send hand-back is a setting, and off means the host wins', () => {
  fakeWindow.__dshVim.update({ sendBlurs: false })
  tap(' ')
  editor.textContent = 'a message'
  keydown('Enter', { target: editor })
  clock.advance(500)
  assert.equal(editorBlurs, 0, 'the caret may stay in the box')
  assert.equal(fakeDocument.activeElement, editor, 'exactly as the host left it')
  fakeWindow.__dshVim.update({ sendBlurs: true })
  editor.textContent = ''
})

check('a plain field is never touched, only the rich-text box', () => {
  // A settings panel or a sidebar search that focuses its own input when it
  // opens is the host's business: only the box that swallows d / e / f is
  // protected, and in this host that is the one rich-text editor there is.
  const field = el({ tag: 'INPUT', className: 'search-field' })
  shellFocus(field)
  assert.equal(fakeDocument.activeElement, field, 'an input keeps its focus')
  shellFocus(composer)
  assert.equal(fakeDocument.activeElement, composer, 'a plain textarea keeps it too')
})

check('a field inside a dialog may take focus for itself', () => {
  shellFocus(modalEditor)
  assert.equal(fakeDocument.activeElement, modalEditor, 'a dialog is a shell of its own')
  assert.equal(editorBlurs, 0)
})

check('the focus key puts the keyboard in the message box', () => {
  const swallowed = tap(' ')
  assert.ok(swallowed, 'the key belongs to the plugin, not to the page')
  assert.equal(fakeDocument.activeElement, editor, 'and it lands in the box')
  // The request made on the way in means a focus arriving right after is still
  // the user's, so the guard leaves the box alone.
  shellFocus(editor)
  assert.equal(editorBlurs, 0, 'typing must not be interrupted by the guard')
  assert.equal(fakeDocument.activeElement, editor)
})

check('the focus key is dead while a text field holds focus', () => {
  fakeDocument.activeElement = composer
  const before = blurCount
  const swallowed = keydown(' ', { target: composer })
  assert.equal(swallowed, false, 'space must reach the field as a character')
  assert.equal(blurCount, before, 'only the rich-text box may be left this way')
  assert.notEqual(fakeDocument.activeElement, editor)
})

check('Space still presses a focused button', () => {
  fakeDocument.activeElement = button
  const swallowed = keydown(' ', { target: button })
  assert.equal(swallowed, false, 'a focused button keeps its own Space')
  assert.notEqual(fakeDocument.activeElement, editor, 'and nothing jumps to the box')
})

check('the focus key leaves the empty message box', () => {
  fakeDocument.activeElement = editor
  const before = editorBlurs
  const scrolled = transcript.scrollTop
  const swallowed = tap(' ')
  assert.equal(swallowed, true, 'the key belongs to the plugin, not to the box')
  assert.equal(editorBlurs, before + 1, 'an empty box must give the keyboard back')
  assert.equal(fakeDocument.activeElement, body, 'and the caret must be out of it')
  assert.equal(fakeWindow.__dshVim.probe().composer.empty, true, 'the box must read as empty')
  tap('d')
  clock.advance(1000)
  assert.ok(transcript.scrollTop > scrolled, 'the scroll keys come back with the focus')
})

check('the focus key types a Space once the box has something in it', () => {
  editor.textContent = 'working on it'
  fakeDocument.activeElement = editor
  const before = editorBlurs
  const swallowed = keydown(' ', { target: editor })
  assert.equal(swallowed, false, 'Space must reach the box as a character')
  assert.equal(editorBlurs, before, 'a draft must not cost the user their keyboard')
  assert.equal(fakeDocument.activeElement, editor)
  editor.textContent = ''
  fakeDocument.activeElement = body
})

check('a box of nothing but whitespace still counts as empty', () => {
  // An empty Lexical root is a paragraph with a line break in it, so the blank
  // text that arrives here is the shape of "nothing typed".
  editor.textContent = '\n\n'
  fakeDocument.activeElement = editor
  const before = editorBlurs
  const swallowed = tap(' ')
  assert.equal(swallowed, true)
  assert.equal(editorBlurs, before + 1, 'blank text is not a draft')
  editor.textContent = ''
  fakeDocument.activeElement = body
})

check('holding the focus key does not toggle the box in and out', () => {
  fakeDocument.activeElement = editor
  assert.equal(tap(' '), true, 'the first press leaves the empty box')
  assert.equal(fakeDocument.activeElement, body)
  const before = editorBlurs
  const swallowed = keydown(' ', { repeat: true })
  assert.equal(swallowed, true, 'a repeat is not a second press, and not a page scroll')
  assert.equal(fakeDocument.activeElement, body, 'so the box must stay out of the way')
  assert.equal(editorBlurs, before)
  // A box that kept its focus is a different story: there the repeats are
  // characters, and the plugin must not get in their way.
  editor.textContent = 'still typing'
  fakeDocument.activeElement = editor
  assert.equal(keydown(' ', { repeat: true, target: editor }), false, 'Space keeps working in a draft')
  editor.textContent = ''
  fakeDocument.activeElement = body
})

check('the leave gesture follows the rebound focus key', () => {
  fakeWindow.__dshVim.update({ focusKey: 'k' })
  fakeDocument.activeElement = editor
  const before = editorBlurs
  assert.equal(tap('k'), true, 'the new key leaves the empty box too')
  assert.equal(editorBlurs, before + 1)
  // The old key is only ever a character from here on.
  fakeDocument.activeElement = editor
  const kept = editorBlurs
  assert.equal(keydown(' ', { target: editor }), false, 'the old key is a plain Space again')
  assert.equal(editorBlurs, kept, 'and it must not take the box away')
  fakeDocument.activeElement = body
  fakeWindow.__dshVim.update({ focusKey: ' ' })
})

check('the leave gesture can be turned off', () => {
  fakeWindow.__dshVim.update({ spaceBlurs: false })
  assert.equal(fakeWindow.__dshVim.settings().spaceBlurs, false)
  fakeDocument.activeElement = editor
  const before = editorBlurs
  assert.equal(keydown(' ', { target: editor }), false, 'the setting must gate the gesture')
  assert.equal(editorBlurs, before, 'the box keeps the keyboard')
  assert.equal(fakeDocument.activeElement, editor)
  fakeDocument.activeElement = body
  fakeWindow.__dshVim.update({ spaceBlurs: true })
})

check('clicking the box asks for it, clicking elsewhere takes the offer back', () => {
  press(editor)
  shellFocus(editor)
  assert.equal(editorBlurs, 0, 'a press inside a field is a request')
  assert.equal(fakeDocument.activeElement, editor)
  // Clicking a conversation a moment later supersedes that request.
  press(sidebar)
  shellFocus(editor)
  assert.equal(editorBlurs, 1, 'the next focus is the host talking, not the user')
  assert.equal(fakeDocument.activeElement, body)
})

check('a request the window outlives is not honoured', () => {
  tap(' ')
  assert.equal(fakeDocument.activeElement, editor)
  clock.advance(2000)
  shellFocus(editor)
  assert.equal(editorBlurs, 1, 'the user has moved on, so the host is refused again')
})

check('the focus key is rebindable, and cannot collide with the scroll keys', () => {
  const rejected = fakeWindow.__dshVim.update({ focusKey: 'd' })
  assert.equal(rejected.error, 'conflict', 'a scroll key must not double as the focus key')
  assert.equal(fakeWindow.__dshVim.settings().focusKey, ' ')

  const applied = fakeWindow.__dshVim.update({ focusKey: 'k' })
  assert.equal(applied.focusKey, 'k')
  tap('k')
  assert.equal(fakeDocument.activeElement, editor, 'the new key focuses the box')
  fakeDocument.activeElement = body
  tap(' ')
  assert.notEqual(fakeDocument.activeElement, editor, 'and the old one stops doing it')
  fakeWindow.__dshVim.update({ focusKey: ' ' })
})

check('the no-auto-focus behaviour can be turned off', () => {
  fakeWindow.__dshVim.update({ switchBlurs: false })
  assert.equal(fakeWindow.__dshVim.settings().switchBlurs, false)
  shellFocus(editor)
  assert.equal(editorBlurs, 0, 'the setting must actually gate the guard')
  assert.equal(fakeDocument.activeElement, editor, 'and the host behaviour comes back')
})

check('the settings page exposes every focus behaviour', () => {
  const focusLabels = new Set(['escapeBlurs', 'spaceBlurs', 'switchBlurs', 'sendBlurs'].map(expectedLabel))
  const toggles = settingsElements().filter(
    (e) => Array.isArray(e.props.options) && e.props.options.some((o) => o.value === 'on') && focusLabels.has(e.props.label)
  )
  assert.equal(toggles.length, 4, 'Escape, the empty box, the switch and the post-send hand-back each get a toggle')
  assert.deepEqual(
    toggles.map((t) => t.props.value),
    ['on', 'on', 'on', 'on'],
    'all four ship on'
  )
  const byLabel = (key) => toggles.find((t) => t.props.label === expectedLabel(key))
  assert.ok(byLabel('escapeBlurs'), 'the Escape toggle must be on the page')
  const spaceToggle = byLabel('spaceBlurs')
  assert.ok(spaceToggle, 'the empty-box toggle must be on the page')
  spaceToggle.props.onSet('off')
  assert.equal(fakeWindow.__dshVim.settings().spaceBlurs, false)
  spaceToggle.props.onSet('on')
  assert.equal(fakeWindow.__dshVim.settings().spaceBlurs, true)
  const switchToggle = byLabel('switchBlurs')
  assert.ok(switchToggle, 'the switch toggle must be on the page')
  switchToggle.props.onSet('off')
  assert.equal(fakeWindow.__dshVim.settings().switchBlurs, false)
  switchToggle.props.onSet('on')
  assert.equal(fakeWindow.__dshVim.settings().switchBlurs, true)
  const sendToggle = byLabel('sendBlurs')
  assert.ok(sendToggle, 'the post-send hand-back toggle must be on the page')
  sendToggle.props.onSet('off')
  assert.equal(fakeWindow.__dshVim.settings().sendBlurs, false)
  sendToggle.props.onSet('on')
  assert.equal(fakeWindow.__dshVim.settings().sendBlurs, true)
})

check('Escape stays the shell\'s while a turn is running', () => {
  // The shell identifies the visible conversation by main-view retention.
  seed([
    { id: 'main', displayTitle: 'the visible one', updatedAt: ago(1), retainedBy: { mainView: 1 } },
    { id: 'other', displayTitle: 'a background one', updatedAt: ago(2), running: true },
  ])
  statusFeed.put('main', { running: true })
  fakeDocument.activeElement = composer
  keydown('Escape')
  assert.equal(blurCount, 0, 'the plugin must not touch Escape while a turn is in flight')
  assert.equal(fakeDocument.activeElement, composer, 'so the shell can stop the turn')

  // Only the visible conversation counts. A background run must not disarm it.
  statusFeed.put('main', { running: false })
  statusFeed.put('other', { running: true })
  keydown('Escape')
  assert.equal(blurCount, 1, 'a running background conversation is none of our business')
})

check('the catalogue running flag is the fallback when no status is published', () => {
  seed([{ id: 'main', displayTitle: 'main', updatedAt: ago(1), retainedBy: { mainView: 1 }, running: true }])
  assert.equal(statusFeed.map.size, 0, 'no status entry, so the catalogue has to answer')
  fakeDocument.activeElement = composer
  keydown('Escape')
  assert.equal(blurCount, 0, 'a running turn must be protected even without the status source')
})

check('Escape takes focus back once the run is over', () => {
  seed([{ id: 'main', displayTitle: 'main', updatedAt: ago(1), retainedBy: { mainView: 1 }, running: true }])
  fakeDocument.activeElement = composer
  keydown('Escape')
  assert.equal(blurCount, 0)
  seed([{ id: 'main', displayTitle: 'main', updatedAt: ago(1), retainedBy: { mainView: 1 }, running: false }])
  keydown('Escape')
  assert.equal(blurCount, 1, 'the block is only while it is actually running')
})

check('the empty box can be left mid-run, where Escape cannot', () => {
  // The shell stops a running turn on Escape, so the plugin stays out of that
  // key. The focus key never reaches the shell, which is what makes it the way
  // out of the box while work is in flight — the moment it is worth most.
  seed([{ id: 'main', displayTitle: 'main', updatedAt: ago(1), retainedBy: { mainView: 1 } }])
  statusFeed.put('main', { running: true })
  fakeDocument.activeElement = editor
  const before = editorBlurs
  assert.equal(tap(' '), true, 'the key must not be left to the shell here')
  assert.equal(editorBlurs, before + 1, 'the empty box gives the keyboard back')
  assert.equal(fakeDocument.activeElement, body)
  statusFeed.put('main', { running: false })
})
