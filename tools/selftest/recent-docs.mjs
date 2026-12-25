import assert from 'node:assert/strict'
import { body, fireOn, press, sidebarRight, tap, fakeWindow, fakeDocument, expectedLabel, check, checkAsync, loadBundle, makeCtx, fakeStorage } from './harness.mjs'
import { boardSeat, seed, ago } from './helpers.mjs'

const DOCS_KEY = 'dsh-vim/recent-docs/v1'

/** The mounted recent-documents panel, or null when it is not up. */
function recentPanel() {
  for (let i = body.children.length - 1; i >= 0; i--) {
    const host = body.children[i]
    const panel = host && host.children && host.children[0]
    if (panel && panel.getAttribute && panel.getAttribute('data-role') === 'recent-docs') return panel
  }
  return null
}

/** Every `recent-row` inside one panel, in order. */
function recentRows(panel) {
  const out = []
  const walk = (node, seen) => {
    if (!node || seen.has(node)) return
    seen.add(node)
    for (const child of node.children || []) {
      if (child.getAttribute && child.getAttribute('data-role') === 'recent-row') out.push(child)
      else walk(child, seen)
    }
  }
  walk(panel, new Set())
  return out
}

/** Seed the recent-documents store directly, with explicit open times. */
function seedDocs(docs) {
  fakeWindow.localStorage.setItem(DOCS_KEY, JSON.stringify({ v: 1, docs }))
}

check('u opens the recent documents window and lists files opened in the right sidebar', () => {
  sidebarRight.publish([
    {
      sessionId: 's1',
      tabId: 't1',
      kind: 'text',
      contentId: 'dsh-resource://file/session/s1/src/app.js',
    },
  ])
  assert.equal(tap('u'), true, 'the recent-documents key must be swallowed')
  const state = fakeWindow.__dshVim.recentDocs()
  assert.equal(state.open, true)
  assert.deepEqual(
    state.rows.map((row) => row.path),
    ['src/app.js'],
    'opening a tab in the right sidebar files it in the list'
  )
  const panel = recentPanel()
  assert.ok(panel, 'the window is on the page')
  const rows = recentRows(panel)
  assert.equal(rows.length, 1)
  assert.equal(boardSeat(rows[0], 'recent-name').textContent, 'app.js')
  assert.equal(boardSeat(rows[0], 'recent-path').textContent, 'src')
  assert.equal(boardSeat(rows[0], 'recent-when').textContent, expectedLabel('justNow'))
})

check('the recent documents window paints with the shared host theme tokens', () => {
  seedDocs([
    { address: 'dsh-resource://file/session/s1/src/app.js', openedAt: ago(1) },
  ])
  tap('u')
  const panel = recentPanel()
  assert.ok(String(panel.style.background).includes('--dsw-alias-bg-layer-1'), 'the card takes the host raised surface')
  assert.ok(String(panel.style.color).includes('--dsw-alias-label-primary'), 'and the host ink')
  const search = boardSeat(panel, 'search')
  assert.ok(String(search.style.background).includes('--dsw-alias-interactive-bg-hover'), 'the search field takes the host fill')
  const row = recentRows(panel)[0]
  assert.ok(String(row.style.background).includes('--dsw-alias-interactive-bg-active'), 'the selected row takes the host active fill')
  assert.ok(String(row.style.boxShadow).includes('--dsw-alias-state-done-primary'), 'and the shared accent bar')
})

check('search filters the list by name and path, and d / e move the selection', () => {
  seedDocs([
    { address: 'dsh-resource://file/session/s1/src/app.js', openedAt: 5000 },
    { address: 'dsh-resource://file/session/s1/docs/readme.md', openedAt: 4000 },
    { address: 'dsh-resource://file/session/s2/tests/app.test.js', openedAt: 3000 },
  ])
  tap('u')
  const panel = recentPanel()
  const state = () => fakeWindow.__dshVim.recentDocs()
  assert.equal(state().rows.length, 3, 'every stored document is listed, newest first')
  const search = boardSeat(panel, 'search')
  search.value = 'APP'
  fireOn(search, 'input', { type: 'input', target: search })
  assert.deepEqual(
    state().rows.map((row) => row.path),
    ['src/app.js', 'tests/app.test.js'],
    'every query term matches the name or path, case-insensitively'
  )
  assert.equal(recentRows(panel).length, 2, 'the list is repainted from the query')
  assert.equal(state().index, 0)
  tap('d')
  assert.equal(state().index, 1, 'd moves down')
  tap('e')
  assert.equal(state().index, 0, 'e moves back up')
  search.value = ''
  fireOn(search, 'input', { type: 'input', target: search })
  assert.equal(state().rows.length, 3, 'clearing the query restores the whole list')
})

check('Enter opens the selected document in the sidebar and closes the window', () => {
  seedDocs([
    { address: 'dsh-resource://file/session/s1/src/a.js', openedAt: 5000 },
    { address: 'dsh-resource://file/session/s1/src/b.js', openedAt: 4000 },
  ])
  tap('u')
  tap('d')
  assert.equal(tap('Enter'), true, 'Enter belongs to the open window')
  assert.equal(sidebarRight.opened.length, 1, 'the document was handed to the host')
  assert.equal(sidebarRight.opened[0].address, 'dsh-resource://file/session/s1/src/b.js')
  assert.deepEqual(sidebarRight.opened[0].options, { destination: 'sidebar' }, 'it opens in the sidebar')
  assert.equal(fakeWindow.__dshVim.recentDocs().open, false, 'and the window closes')
  assert.equal(recentPanel(), null, 'the window is gone from the page')
})

check('the same key again opens the selected document, and Escape closes without opening', () => {
  seedDocs([{ address: 'dsh-resource://file/session/s1/src/a.js', openedAt: 5000 }])
  tap('u')
  assert.equal(tap('Escape'), true)
  assert.equal(fakeWindow.__dshVim.recentDocs().open, false, 'Escape closes the window')
  assert.equal(sidebarRight.opened.length, 0, 'and opens nothing')

  tap('u')
  tap('u')
  assert.equal(sidebarRight.opened.length, 1, 'the key that opened the window confirms its row')
  assert.equal(fakeWindow.__dshVim.recentDocs().open, false)
})

check('a press outside the window closes it without reaching the row', () => {
  seedDocs([{ address: 'dsh-resource://file/session/s1/src/a.js', openedAt: 5000 }])
  tap('u')
  press(body)
  assert.equal(fakeWindow.__dshVim.recentDocs().open, false, 'the press beside the card puts the window away')
  assert.equal(sidebarRight.opened.length, 0, 'and does not open anything')
})

check('/ focuses the search field and typing stays in it', () => {
  seedDocs([{ address: 'dsh-resource://file/session/s1/src/a.js', openedAt: 5000 }])
  tap('u')
  assert.equal(tap('/'), true, '/ is swallowed by the window')
  const panel = recentPanel()
  const search = boardSeat(panel, 'search')
  assert.equal(fakeWindow.__dshVim.recentDocs().open, true, 'focusing the search keeps the window up')
  assert.equal(fakeDocument.activeElement, search, 'the search field receives the caret')
})

check('the store keeps one row per address, newest first, and ignores non-file tabs', () => {
  sidebarRight.publish([
    { sessionId: 's1', tabId: 'g', kind: 'files', contentId: 'sidebar://@deepseek-ai/dsh-client-ui-sidebar-files' },
    { sessionId: 's1', tabId: 't1', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/a.js' },
  ])
  const stored = () => JSON.parse(fakeWindow.localStorage.getItem(DOCS_KEY))
  assert.deepEqual(
    stored().docs.map((doc) => doc.address),
    ['dsh-resource://file/session/s1/src/a.js'],
    'only file addresses are remembered'
  )
  // A tab that remains open across snapshots is not a new open.
  sidebarRight.publish([
    { sessionId: 's1', tabId: 't1', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/a.js' },
    { sessionId: 's1', tabId: 't2', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/b.js' },
  ])
  assert.deepEqual(
    stored().docs.map((doc) => doc.address),
    [
      'dsh-resource://file/session/s1/src/b.js',
      'dsh-resource://file/session/s1/src/a.js',
    ],
    'a newly opened tab goes to the top, the rest stay'
  )
  // Re-opening one that is already stored moves it to the top instead of duplicating it.
  sidebarRight.publish([
    { sessionId: 's1', tabId: 't1', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/a.js' },
    { sessionId: 's1', tabId: 't2', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/b.js' },
  ])
  sidebarRight.publish([
    { sessionId: 's1', tabId: 't2', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/b.js' },
  ])
  sidebarRight.publish([
    { sessionId: 's1', tabId: 't2', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/b.js' },
    { sessionId: 's1', tabId: 't1', kind: 'text', contentId: 'dsh-resource://file/session/s1/src/a.js' },
  ])
  assert.equal(stored().docs.length, 2, 'no duplicate rows are kept')
  assert.equal(stored().docs[0].address, 'dsh-resource://file/session/s1/src/a.js', 'the reopened file leads the list')
})

check('a host that refuses the resource is reported in the footer and the window stays open', () => {
  seedDocs([{ address: 'dsh-resource://file/session/s1/src/a.js', openedAt: 5000 }])
  tap('u')
  sidebarRight.fail = new Error('sidebar right is busy')
  tap('Enter')
  const state = fakeWindow.__dshVim.recentDocs()
  assert.equal(state.open, true, 'the window stays open so the reason can be read')
  assert.ok(state.notice.indexOf(expectedLabel('recentOpenFailed')) === 0, 'the footer names the failure')
  const footer = boardSeat(recentPanel(), 'footer')
  assert.ok(footer.textContent.indexOf('sidebar right is busy') >= 0, 'with the host reason behind it')
})

checkAsync('a document opened from the sidebar tree is picked up for search', async () => {
  sidebarRight.publish([
    { sessionId: 's1', tabId: 't1', kind: 'text', contentId: 'dsh-resource://file/session/s1/notes/plan.md' },
  ])
  seed([{ id: 's1', displayTitle: 'plan', updatedAt: ago(1) }])
  tap('u')
  const state = fakeWindow.__dshVim.recentDocs()
  assert.equal(state.rows.length, 1)
  assert.equal(state.rows[0].path, 'notes/plan.md')
  // Escape leaves nothing behind.
  tap('Escape')
  assert.equal(recentPanel(), null)
})

checkAsync('a sidebar service that arrives late is watched, and startup adopts only the conversation on screen', async () => {
  fakeStorage.clear()
  sidebarRight.reset()
  sidebarRight.mountedId = 's-now'
  const oldTab = { sessionId: 's-old', tabId: 't9', kind: 'text', contentId: 'dsh-resource://file/session/s-old/old/a.js' }
  const nowTab = { sessionId: 's-now', tabId: 't1', kind: 'text', contentId: 'dsh-resource://file/session/s-now/src/now.js' }
  sidebarRight.tabs = [oldTab, nowTab]
  const late = await loadBundle('?recent=late')
  const lateCtx = makeCtx({ deferredSidebarRight: true })
  late.apply(lateCtx)
  const stored = () => {
    const raw = fakeWindow.localStorage.getItem(DOCS_KEY)
    return raw ? JSON.parse(raw).docs : []
  }
  assert.equal(stored().length, 0, 'nothing is recorded while the sidebar service has not arrived')
  lateCtx.provideSidebarRight()
  assert.deepEqual(
    stored().map((doc) => doc.path),
    ['src/now.js'],
    'the late service is watched; saved tabs of other conversations are adopted without claiming now'
  )
  assert.equal(tap('u'), true)
  assert.deepEqual(fakeWindow.__dshVim.recentDocs().rows.map((row) => row.path), ['src/now.js'])
  tap('Escape')
  sidebarRight.publish([
    oldTab,
    nowTab,
    { sessionId: 's-now', tabId: 't2', kind: 'text', contentId: 'dsh-resource://file/session/s-now/src/new.js' },
  ])
  assert.equal(stored()[0].path, 'src/new.js', 'a tab opened after the service arrives leads the list')
  sidebarRight.reset()
  fakeWindow.localStorage.removeItem(DOCS_KEY)
  const back = await loadBundle('?recent=restore')
  back.apply(makeCtx())
})
