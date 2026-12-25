/**
 * The three page-level verbs the keyboard and the pages share: switch the
 * main view to a conversation, toggle the board, show the board or the
 * overview. Each one lets the windows it displaces close first, in the same
 * order the pointer expects.
 */
import { BOARD_PANEL_ID, OVERVIEW_PANEL_ID } from './constants.js'
import { BOARD } from './board-state.js'
import { closeBoard, openBoard } from './board-mount.js'
import { closeModelPick } from './model-picker.js'
import { closePalette } from './task-window.js'
import { armEntry, clearEntryArm } from './entry.js'
import { state } from './scroll.js'
import { serviceOf, taskServices, taskCtx } from './sessions.js'
import { flushHandoff } from './board-view.js'

/**
 * Bring the sidebar row of one conversation into view.
 *
 * The shell tags every sidebar row with `data-row-key="session:<id>"`, so the
 * row can be found and scrolled to without touching the shell's own state.
 * The shell renders the row from the new selection a beat after the switch,
 * and it may sit in a folded workspace; both cases are retried across frames,
 * expanding the workspace first when it is folded.
 * @param {string} id - session id.
 * @returns {boolean} whether a sidebar row was found and revealed.
 */
var sidebarRevealToken = 0

function sidebarRowForKey(key) {
  if (typeof document.querySelectorAll !== 'function') return null
  var rows = document.querySelectorAll('[data-row-key]')
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i]
    if (!row || typeof row.getAttribute !== 'function' || row.getAttribute('data-row-key') !== key) continue
    return row
  }
  return null
}

function clickSidebarRow(row) {
  if (typeof row.click === 'function') {
    row.click()
    return true
  }
  if (typeof row.dispatchEvent === 'function' && typeof MouseEvent === 'function') {
    row.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    return true
  }
  return false
}

/** One path segment-normalized form for comparing workspace folders. */
function sidebarPath(value) {
  return String(value || '').replace(/\\/g, '/').replace(/\/+$/, '')
}

/**
 * The sidebar workspace rows to open, outermost first, for one conversation.
 * The last key is the workspace that owns it, or '' for the ungrouped bucket.
 * @param {string} id - session id.
 * @returns {Array<string>} workspace keys.
 */
function sidebarWorkspaceChain(id) {
  var services = taskServices()
  var items = []
  if (services && services.workspaces) {
    try {
      var snapshot = services.workspaces.getSnapshot()
      items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
    } catch (error) {
      items = []
    }
  }
  var target = null
  for (var i = 0; i < items.length; i++) {
    var item = items[i]
    if (!item || !Array.isArray(item.sessionIds) || item.sessionIds.indexOf(id) < 0) continue
    target = item
    break
  }
  if (!target) return ['']
  var targetId = String(target.workspaceId || '')
  var targetPath = sidebarPath(target.path)
  var ancestors = []
  if (targetPath) {
    for (var a = 0; a < items.length; a++) {
      var other = items[a]
      if (!other) continue
      var otherId = String(other.workspaceId || '')
      if (otherId === targetId) continue
      var otherPath = sidebarPath(other.path)
      if (!otherPath || targetPath.indexOf(otherPath + '/') !== 0) continue
      ancestors.push({ key: otherId, length: otherPath.length })
    }
  }
  ancestors.sort(function (x, y) { return x.length - y.length })
  var chain = []
  for (var c = 0; c < ancestors.length; c++) chain.push(ancestors[c].key)
  chain.push(targetId)
  return chain
}

/** Expand the first folded workspace in the conversation's sidebar chain. */
function expandSidebarWorkspace(id) {
  var chain = sidebarWorkspaceChain(id)
  for (var i = 0; i < chain.length; i++) {
    var row = sidebarRowForKey('workspace:' + chain[i])
    if (!row) continue
    if (String(row.getAttribute('aria-expanded')) !== 'false') continue
    return clickSidebarRow(row)
  }
  return false
}

/**
 * Reveal one more batch of a workspace's overflowed sessions, when the
 * conversation is not among the ones its group currently renders.
 */
function expandSidebarOverflow(id) {
  var chain = sidebarWorkspaceChain(id)
  var target = chain.length ? chain[chain.length - 1] : ''
  var row = sidebarRowForKey('overflow:' + target)
  if (!row || String(row.getAttribute('aria-expanded')) === 'true') return false
  return clickSidebarRow(row)
}

function deferSidebarReveal(fn) {
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(fn)
    return
  }
  window.setTimeout(fn, 16)
}

function revealSidebarRow(id) {
  if (!id || typeof document.querySelectorAll !== 'function') return false
  var token = ++sidebarRevealToken
  var key = 'session:' + id
  var attempts = 60
  function step() {
    if (token !== sidebarRevealToken) return false
    var row = sidebarRowForKey(key)
    if (row) {
      if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' })
      return true
    }
    if (attempts-- <= 0) return false
    if (expandSidebarWorkspace(id) || expandSidebarOverflow(id)) {
      deferSidebarReveal(step)
      return false
    }
    deferSidebarReveal(step)
    return false
  }
  return step()
}

/**
 * Switch the main view to one conversation.
 * @param {string} id - session id.
 * @param {object} [opts] - `{ anchor: true }` when the board is the way in.
 *   Only that arrival starts at the last prompt the reader wrote; every
 *   other way in (the task window, the sidebar, a rebuild of this client)
 *   keeps the reading position the shell chose.
 * @returns {boolean} whether the navigator took it.
 */
function activateSession(id, opts) {
  var services = taskServices()
  closePalette()
  closeModelPick()
  // The floating board must get out of the way; the page does not — the
  // shell switches back to the conversation, which unmounts it.
  if (BOARD.mode !== 'page') closeBoard()
  if (!services || !id) return false
  if (opts && opts.anchor) armEntry(id)
  try {
    services.nav.openSession(id)
  } catch (error) {
    clearEntryArm()
    console.error('[dsh-vim] could not open session', id, error)
    return false
  }
  // A conversation that was handed cards while the board was up takes them
  // now: its box mounts with it, and the flush waits for exactly that box.
  flushHandoff(id)
  revealSidebarRow(id)
  if (state.debug) console.log('[dsh-vim] opened session', id)
  return true
}

/**
 * The board the plugin opens when a page is not available.
 *
 * A host with the layout panel gets the sidebar page; one without it keeps
 * the floating board rather than losing the feature. The page is the one
 * the reader asked for, so it is tried first.
 * @returns {boolean} whether something was opened.
 */
function toggleBoard() {
  var layout = serviceOf(taskCtx, 'layout')
  if (layout && typeof layout.selectPanel === 'function' && layout.panelInfo
    && typeof layout.panelInfo.getSnapshot === 'function') {
    var info = layout.panelInfo.getSnapshot()
    if (info && info.activePanelId === BOARD_PANEL_ID) {
      layout.selectPanel(null)
      return true
    }
  }
  return showBoard()
}

function showBoard() {
  var layout = serviceOf(taskCtx, 'layout')
  if (layout && typeof layout.selectPanel === 'function') {
    closePalette()
    closeModelPick()
    try {
      layout.selectPanel(BOARD_PANEL_ID)
    } catch (error) {
      console.warn('[dsh-vim] could not open the board panel', error)
      return false
    }
    return true
  }
  return openBoard()
}

/**
 * Open the overview page: the board's own button, and the sidebar's row.
 *
 * The page is only a page when the host has the layout panel; a host
 * without one never draws the button, so a door that opens onto nothing is
 * never offered.
 * @returns {boolean} whether the page was asked for.
 */
function showOverview() {
  var layout = serviceOf(taskCtx, 'layout')
  if (!layout || typeof layout.selectPanel !== 'function') return false
  closePalette()
  closeModelPick()
  try {
    layout.selectPanel(OVERVIEW_PANEL_ID)
  } catch (error) {
    console.warn('[dsh-vim] could not open the overview panel', error)
    return false
  }
  return true
}


export { activateSession, showBoard, showOverview, toggleBoard }
