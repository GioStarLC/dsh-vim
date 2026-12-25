/**
 * The host's session feed, read as plain rows: the services this client
 * resolves once, the conversation pool, the shell's status entry, and the
 * workspace a conversation belongs to. Nothing here draws or paints.
 */
import { BOARD_INBOX, PENDING_LABELS, SESSION_ORDER_KEY } from './constants.js'
import { paletteText } from './strings.js'
import { state } from './scroll.js'

/** The client root context, kept for the two services below. */
export let taskCtx = null

/**
 * Hand the module the client root context; services are resolved on first use.
 * @param {object} ctx - client root context.
 * @returns {void}
 */
export function setTaskContext(ctx) {
  taskCtx = ctx
}

/**
 * One host service, however this context publishes it. These are read with
 * `ctx.get` on purpose rather than declared in `inject`: a host without
 * them must lose the task window only, never the scrolling engine. The
 * status sub-service `uiSession.sessionStatus` is the one exception —
 * Cordis refuses a dotted name without an `inject` entry, so it is
 * declared in index.js and is a hard dependency of the plugin.
 * @param {object} ctx - client root context.
 * @param {string} name - service name.
 * @returns {object|null} the service, or null when it is absent.
 */
function serviceOf(ctx, name) {
  if (!ctx) return null
  try {
    var value = typeof ctx.get === 'function' ? ctx.get(name) : null
    if (value) return value
  } catch (error) {
    /* unknown service name */
  }
  return ctx[name] || null
}

/**
 * Ask the host to read one conversation's current projections without
 * activating or connecting it.
 *
 * The host serves this from its passive observation read, which never opens
 * a session scope. The signal cancels the read, so a window that closes (or
 * a switch away) stops the host's work instead of letting it pile up.
 * @param {string} id - session id.
 * @param {AbortSignal} [signal] - cancels the read.
 * @returns {Promise<object|null>|null} the projection values, null when the
 *   session has none, or null when the host offers no reader.
 */
function readSessionProjections(id, signal) {
  var service = serviceOf(taskCtx, 'remote.session')
  if (!service || typeof service.projections !== 'function') {
    var remote = serviceOf(taskCtx, 'remote')
    service = remote && remote.session && typeof remote.session.projections === 'function'
      ? remote.session
      : null
  }
  if (!service) return null
  var pending
  try {
    pending = service.projections({ sessionId: id }, signal)
  } catch (error) {
    return Promise.resolve(null)
  }
  return Promise.resolve(pending).then(function (result) {
    if (!result || result.ok !== true || !result.value) return null
    return result.value.values || null
  }, function () {
    return null
  })
}

/**
 * The session feed, the workspace registry, and the workspace navigator.
 * The first and last are required; the registry is optional, because a host
 * that does not publish it should still get a task window — just one with no
 * archive filter and no folder on its rows. Resolved once per activation, so
 * an absent host costs one probe rather than one probe per keypress.
 * @returns {{list: object, nav: object, controller: object, workspaces: object|null, status: object|null}|null}
 */
function taskServices() {
  if (taskServices.cache === undefined) {
    taskServices.cache = null
    var sessions = serviceOf(taskCtx, 'sessions')
    var nav = serviceOf(taskCtx, 'uiWorkspace')
    var workspaces = serviceOf(taskCtx, 'workspaces')
    var uiSession = serviceOf(taskCtx, 'uiSession')
    var list = sessions && sessions.list
    var registry = workspaces && workspaces.list
    if (list && typeof list.getSnapshot === 'function' && nav && typeof nav.openSession === 'function') {
      taskServices.cache = {
        list: list,
        nav: nav,
        controller: sessions,
        workspaces: registry && typeof registry.getSnapshot === 'function' ? registry : null,
        workspaceService: workspaces || null,
        status: (uiSession && uiSession.sessionStatus) || null,
      }
    } else if (state.debug) {
      console.warn('[dsh-vim] task window unavailable', { sessions: !!list, nav: !!nav })
    }
  }
  return taskServices.cache
}

/**
 * The shell's unified status entry for one conversation, if it publishes one.
 * @param {string} id - session id.
 * @returns {object|null} { running, pendingInteraction, completionUnread }.
 */
function statusFor(id) {
  var services = taskServices()
  if (!services || !services.status) return null
  try {
    var snapshot = services.status.getSnapshot()
    return snapshot && typeof snapshot.get === 'function' ? snapshot.get(id) : null
  } catch (error) {
    return null
  }
}

/**
 * The conversation on screen, as the shell's own shortcuts see it: the one
 * row the main view still retains. The reasoning key needs the same answer
 * the status badge needs, so both read it here.
 * @returns {object|null} the catalogue row, or null when nothing is open.
 */
/** Memo of the current on-screen row, keyed by the catalogue's own id map. */
var currentMemo = { byId: null, row: null }

function currentSession() {
  var services = taskServices()
  if (!services) return null
  var list = services.list.getSnapshot()
  var byId = list && list.byId
  if (!byId) return null
  if (byId === currentMemo.byId) {
    var cached = currentMemo.row
    if (!cached) return null
    if (cached.retainedBy && (cached.retainedBy.mainView || 0) > 0) return cached
  }
  var found = null
  for (var id in byId) {
    if (!Object.prototype.hasOwnProperty.call(byId, id)) continue
    var row = byId[id]
    if (row && row.retainedBy && (row.retainedBy.mainView || 0) > 0) {
      found = row
      break
    }
  }
  currentMemo.byId = byId
  currentMemo.row = found
  return found
}

/**
 * True when the conversation on screen has a turn in flight.
 *
 * Status outranks the catalogue's own flag, matching the shell.
 * @returns {boolean} whether a turn is running in the visible conversation.
 */
function currentSessionRunning() {
  var current = currentSession()
  if (!current) return false
  var status = statusFor(current.id)
  if (status && status.running !== undefined) return !!status.running
  return !!current.running
}

// ---------------------------------------------------------------------
// entry anchor
// ---------------------------------------------------------------------

/**
 * Whether the conversation still has a turn in flight, or null while the
 * status source has not answered yet.
 *
 * A parked question is not a turn in flight: the answer is finished and
 * waiting, so the reading entry still applies. A host with no status
 * source at all is never anchored — the tail is the shell's own choice
 * there, and this is not a plugin's to overturn.
 * @param {string} id - session id.
 * @returns {boolean|null} live, settled, or not yet known.
 */
function entryRunning(id) {
  var services = taskServices()
  if (!services || !services.status) return null
  var status = statusFor(id)
  if (!status || status.running === undefined) return null
  return status.running === true
}

/**
 * What one conversation is doing right now, as a short label.
 *
 * The facts come from the shell's own unified session status, and the
 * precedence is the shell's: something waiting on the reader outranks live
 * activity, which outranks a completion reminder. On a host that publishes
 * no status source, the catalogue's own `running` flag is all there is.
 * @param {object} summary - session summary.
 * @returns {{key: string, text: string}|null} the label, or null when idle.
 */
/** Last status label per conversation, keyed by the entry object it came from. */
var statusMemo = Object.create(null)

function statusOf(summary) {
  var status = statusFor(summary.id)
  var running = !!summary.running
  var hasStatus = !!status
  var pendingKind = hasStatus && status.pendingInteraction ? status.pendingInteraction.kind : ''
  var rawRunning = hasStatus ? status.running : undefined
  var unread = hasStatus ? !!status.completionUnread : false
  var cached = statusMemo[summary.id]
  if (cached && cached.running === running && cached.hasStatus === hasStatus
    && cached.pendingKind === pendingKind && cached.rawRunning === rawRunning
    && cached.unread === unread) {
    return cached.value
  }
  var value = null
  if (!status) {
    if (summary.running) value = { key: 'running', text: paletteText('statusRunning') }
  } else {
    var kind = status.pendingInteraction && status.pendingInteraction.kind
    if (kind) {
      value = { key: 'pending', text: paletteText(PENDING_LABELS[kind] || 'statusWaiting') }
    } else {
      var live = status.running === undefined ? summary.running : status.running
      if (live) value = { key: 'running', text: paletteText('statusRunning') }
      else if (status.completionUnread) value = { key: 'done', text: paletteText('statusDone') }
    }
  }
  statusMemo[summary.id] = {
    running: running,
    hasStatus: hasStatus,
    pendingKind: pendingKind,
    rawRunning: rawRunning,
    unread: unread,
    entry: status,
    value: value,
  }
  return value
}

/**
 * True for the statuses that mean a turn is in flight: one that is running,
 * and one parked on a question, which is the same turn waiting on the user.
 * @param {object|null} status - the label `statusOf` produced.
 * @returns {boolean} whether the conversation is mid-turn.
 */
function statusIsLive(status) {
  return !!status && (status.key === 'running' || status.key === 'pending')
}

/**
 * Every conversation worth offering, newest first.
 *
 * The exclusions mirror the shell's own `sessionVisible`: subagent children
 * are not conversations, empty provisional slots have nothing to switch
 * back to, and archived sessions were put away on purpose.
 *
 * The order is plain recency, with the id as a deterministic tie-break. This
 * is the source order only; the task window's workspace layout puts the pool
 * into fixed workspace groups and a fixed order after this (see
 * `workspaceGroups`), while the recency fallback uses this order directly.
 *
 * Nothing is ever moved for being the conversation on screen: a list that
 * reshuffles itself when you switch is a list whose positions cannot be
 * learned, and the position of the row you are in is exactly what
 * `hereIndex` reads instead of rewriting.
 * @param {boolean} [keepBlank] - keep a conversation the host still calls
 *   blank, one with no turn folded into it yet. The board asks for them: a
 *   blank conversation is one nobody has said anything in, so the shell
 *   hides it unless it is the one on screen, and a card on the board would
 *   otherwise be the one door the board itself could not draw.
 * @returns {Array<object>} session summaries, newest first.
 */
/** Memo of the sorted conversation pool, keyed by the sources it was built from. */
var poolMemo = { byId: null, ids: null, archive: null, keepBlank: false, pool: null }

function conversationPool(keepBlank) {
  var services = taskServices()
  if (!services) return []
  var snapshot = services.list.getSnapshot()
  if (!snapshot) return []
  var byId = snapshot.byId || {}
  var ids = snapshot.ids && snapshot.ids.length ? snapshot.ids : Object.keys(byId)

  var archive = null
  var archiveIds = null
  if (services.workspaces) {
    try {
      var registry = services.workspaces.getSnapshot()
      if (registry && registry.archivedSessionIds) {
        archiveIds = registry.archivedSessionIds
        archive = {}
        for (var k = 0; k < archiveIds.length; k++) {
          archive[archiveIds[k]] = true
        }
      }
    } catch (error) {
      console.warn('[dsh-vim] archive set unavailable', error)
    }
  }
  var wantBlank = !!keepBlank
  if (poolMemo.byId === byId && poolMemo.ids === ids && poolMemo.archive === archiveIds
    && poolMemo.keepBlank === wantBlank && poolMemo.pool) {
    return poolMemo.pool
  }

  var pool = []
  for (var i = 0; i < ids.length; i++) {
    var summary = byId[ids[i]]
    if (!summary) continue
    if (summary.origin === 'subagent') continue
    if (summary.blank && !keepBlank) continue
    if (archive && archive[summary.id]) continue
    pool.push(summary)
  }
  sortByRecency(pool)
  poolMemo.byId = byId
  poolMemo.ids = ids
  poolMemo.archive = archiveIds
  poolMemo.keepBlank = wantBlank
  poolMemo.pool = pool
  return pool
}

/**
 * Sort rows by recency, newest first, with the id as a deterministic
 * tie-break.
 *
 * The tie-break matters more than it looks: two conversations touched in
 * the same millisecond would otherwise swap places between repaints, and a
 * list that reorders itself while you are reading it is the thing this
 * whole grouping exists to avoid.
 * @param {Array<object>} rows - rows to sort in place.
 * @returns {void}
 */
function sortByRecency(rows) {
  rows.sort(function (a, b) {
    var gap = (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)
    if (gap) return gap
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
}

/**
 * Where the conversation on screen sits in a list, or 0 when it is not
 * there.
 *
 * This is what replaced putting it at the front: the window opens with the
 * selection on the row you are already in, wherever the folder order put
 * it. A conversation that is not in the list — archived, or filtered out —
 * leaves the selection at the top, which is the only row left to point at.
 * @param {Array<object>} rows - the rows on screen.
 * @returns {number} the index to select.
 */
function hereIndex(rows) {
  var here = currentSession()
  if (!here) return 0
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === here.id) return i
  }
  return 0
}

/**
 * Which folder each conversation lives in, as `{ label, path }` keyed by
 * session id.
 *
 * The Session catalogue carries no folder — its summaries are id, title,
 * state and time — so membership is read the way the sidebar reads it: a
 * Workspace lists the sessions that belong to it. A conversation no
 * Workspace accounts for is left without a chip rather than labelled: that
 * is the sidebar's own "ungrouped" bucket, and an empty chip on every row of
 * a host that publishes no registry would be noise.
 * @returns {object} session id -> folder, for the rows about to be drawn.
 */
function folderIndex() {
  var index = Object.create(null)
  var services = taskServices()
  if (!services || !services.workspaces) return index
  var snapshot = null
  try {
    snapshot = services.workspaces.getSnapshot()
  } catch (error) {
    return index
  }
  var items = (snapshot && snapshot.items) || []
  for (var i = 0; i < items.length; i++) {
    var workspace = items[i]
    if (!workspace || !workspace.sessionIds) continue
    var folder = {
      // The id is what the board's panels are keyed by; the task window's
      // rows only read the label and the path.
      id: String(workspace.workspaceId || ''),
      label: folderLabel(workspace),
      path: String(workspace.path || ''),
    }
    for (var j = 0; j < workspace.sessionIds.length; j++) {
      index[workspace.sessionIds[j]] = folder
    }
  }
  return index
}

/**
 * One workspace, by the id the board files its goals under.
 *
 * Read from the registry rather than from the conversation that is being
 * drawn: a goal can outlive its conversations, and the label it was cut
 * from is a fact about the workspace, not about what is currently in it.
 * @param {string} id - workspace id.
 * @returns {{label: string, path: string}|null} the folder, or null.
 */
function folderById(id) {
  if (!id || id === BOARD_INBOX) return null
  var services = taskServices()
  if (!services || !services.workspaces) return null
  var snapshot = null
  try {
    snapshot = services.workspaces.getSnapshot()
  } catch (error) {
    return null
  }
  var items = (snapshot && snapshot.items) || []
  for (var i = 0; i < items.length; i++) {
    var workspace = items[i]
    if (!workspace) continue
    if (String(workspace.workspaceId || '') !== String(id)) continue
    return { label: folderLabel(workspace), path: String(workspace.path || '') }
  }
  return null
}

/**
 * What a folder reads as on a row: the Workspace's own title, else the last
 * segment of its path. The same precedence the sidebar's group header uses,
 * so a row and its group cannot disagree.
 * @param {object} workspace - one registry item.
 * @returns {string} the label, empty when there is nothing to show.
 */
function folderLabel(workspace) {
  var title = workspace.title ? String(workspace.title).trim() : ''
  if (title) return title
  var path = workspace.path ? String(workspace.path) : ''
  var parts = path.split(/[\\/]/).filter(function (part) {
    return part !== ''
  })
  return parts.length ? parts[parts.length - 1] : path
}

/**
 * The host's workspace snapshot, or null when it is unavailable.
 * @returns {object|null} the registry snapshot.
 */
function workspaceSnapshot() {
  var services = taskServices()
  if (!services || !services.workspaces) return null
  try {
    return services.workspaces.getSnapshot()
  } catch (error) {
    return null
  }
}

/**
 * The conversations the host has pinned, in the host's own order.
 * @returns {Array<string>} pinned session ids.
 */
function pinnedSessionIds() {
  var snapshot = workspaceSnapshot()
  return snapshot && Array.isArray(snapshot.pinnedSessionIds) ? snapshot.pinnedSessionIds.slice() : []
}

/**
 * The ledger of each workspace's fixed conversation order.
 *
 * It only ever grows: a conversation keeps the place it was first given, so
 * none of the feed's updatedAt changes can move it. New conversations are
 * added at the top with the batch they arrived in, and archived ones stay in
 * the ledger so unarchiving restores their old place.
 * @returns {object} account key -> ordered session ids.
 */
/** Parsed ledger memo: one JSON.parse per stored revision, not per question. */
var orderMemo = { raw: null, map: null }
/** Bumped whenever the ledger is written, so derived orders know when to rebuild. */
var orderRev = 0

function orderLedger() {
  var raw = null
  try {
    raw = window.localStorage.getItem(SESSION_ORDER_KEY)
  } catch (error) {
    raw = null
  }
  if (raw === orderMemo.raw && orderMemo.map) return orderMemo.map
  if (raw !== orderMemo.raw) orderRev++
  var parsed = null
  if (raw) {
    try {
      parsed = JSON.parse(raw)
    } catch (error) {
      parsed = null
    }
  }
  var map = Object.create(null)
  if (parsed && typeof parsed === 'object') {
    for (var key in parsed) {
      if (!Object.prototype.hasOwnProperty.call(parsed, key)) continue
      if (!Array.isArray(parsed[key])) continue
      map[key] = parsed[key].filter(function (id) {
        return typeof id === 'string' && id !== ''
      })
    }
  }
  orderMemo.raw = raw
  orderMemo.map = map
  return map
}

/** Write the order ledger back; a storage failure is not fatal. */
function persistOrderLedger(map) {
  var serialized = JSON.stringify(map)
  try {
    window.localStorage.setItem(SESSION_ORDER_KEY, serialized)
    orderMemo.raw = serialized
    orderMemo.map = map
  } catch (error) {
    orderMemo.raw = null
    orderMemo.map = null
    console.warn('[dsh-vim] could not persist the conversation order', error)
  }
}

/**
 * Put a workspace's current members into its fixed order.
 *
 * Known ids keep their relative places. Ids the ledger has not seen yet are
 * appended in the order the source gives them, so a newly created
 * conversation lands at the bottom of its workspace and never moves again. A missing
 * member is not deleted from the ledger; it may be archived and come back.
 * @param {string} account - workspace account key.
 * @param {Array<string>} ids - current member ids, newest-first source order.
 * @returns {Array<string>} the fixed order, including known absent ids.
 */
function fixedOrder(account, ids) {
  var map = orderLedger()
  var known = Array.isArray(map[account]) ? map[account] : []
  var inLedger = Object.create(null)
  for (var i = 0; i < known.length; i++) inLedger[known[i]] = true
  var fresh = []
  for (var j = 0; j < ids.length; j++) {
    if (inLedger[ids[j]]) continue
    inLedger[ids[j]] = true
    fresh.push(ids[j])
  }
  if (!fresh.length) return known
  map[account] = known.concat(fresh)
  orderRev++
  persistOrderLedger(map)
  return map[account]
}

/**
 * Order one workspace's rows: pinned conversations first in the host's pin
 * order, then everything else in the fixed ledger order.
 * @param {string} account - workspace account key.
 * @param {Array<object>} rows - the members in source order.
 * @param {Array<string>} pins - pinned ids in host order.
 * @returns {Array<object>} rows in fixed display order.
 */
function orderWorkspaceRows(account, rows, pins) {
  var byId = Object.create(null)
  var ids = []
  for (var i = 0; i < rows.length; i++) {
    byId[rows[i].id] = rows[i]
    ids.push(rows[i].id)
  }
  var member = Object.create(null)
  for (var m = 0; m < ids.length; m++) member[ids[m]] = true
  var pinned = Object.create(null)
  var ordered = []
  for (var p = 0; p < pins.length; p++) {
    if (!member[pins[p]] || pinned[pins[p]] || !byId[pins[p]]) continue
    pinned[pins[p]] = true
    ordered.push(byId[pins[p]])
  }
  var fixed = fixedOrder(account, ids)
  for (var f = 0; f < fixed.length; f++) {
    var id = fixed[f]
    if (!member[id] || pinned[id] || !byId[id]) continue
    ordered.push(byId[id])
  }
  return ordered
}

/**
 * Group the pool by workspace in the host's workspace order, each workspace
 * holding its conversations in a fixed order.
 *
 * Returns null when the host publishes no workspace records at all, so a host
 * without workspaces keeps the task window's recency-oriented fallback.
 * @param {Array<object>} pool - visible conversations.
 * @returns {Array<object>|null} `{key, account, label, rows}` per workspace.
 */
/** Memo of the grouped workspace view, keyed by what it was grouped from. */
var groupsMemo = { pool: null, items: null, pins: null, rev: -1, groups: null }

function workspaceGroups(pool) {
  // Read the ledger first so an edit made in another window still invalidates
  // the grouped view below.
  orderLedger()
  var snapshot = workspaceSnapshot()
  var items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : []
  if (!items.length) return null
  var pins = snapshot && Array.isArray(snapshot.pinnedSessionIds) ? snapshot.pinnedSessionIds : []
  if (groupsMemo.pool === pool && groupsMemo.items === items && groupsMemo.pins === pins
    && groupsMemo.rev === orderRev && groupsMemo.groups) {
    return groupsMemo.groups
  }
  var byId = Object.create(null)
  for (var i = 0; i < pool.length; i++) byId[pool[i].id] = pool[i]
  var accounted = Object.create(null)
  var groups = []
  for (var w = 0; w < items.length; w++) {
    var workspace = items[w]
    if (!workspace) continue
    var memberIds = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []
    var rows = []
    for (var s = 0; s < memberIds.length; s++) {
      var id = memberIds[s]
      if (!byId[id] || accounted[id]) continue
      accounted[id] = true
      rows.push(byId[id])
    }
    var workspaceId = String(workspace.workspaceId || '')
    var account = workspaceId ? 'w:' + workspaceId : 'w:' + w
    groups.push({
      key: workspaceId || account,
      account: account,
      label: folderLabel(workspace) || workspaceId || paletteText('groupWorkspace'),
      rows: orderWorkspaceRows(account, rows, pins),
    })
  }
  var loose = []
  for (var l = 0; l < pool.length; l++) {
    if (!accounted[pool[l].id]) loose.push(pool[l])
  }
  if (loose.length) {
    groups.push({
      key: '',
      account: '__ungrouped__',
      label: paletteText('groupUngrouped'),
      rows: orderWorkspaceRows('__ungrouped__', loose, pins),
    })
  }
  groupsMemo.pool = pool
  groupsMemo.items = items
  groupsMemo.pins = pins
  groupsMemo.rev = orderRev
  groupsMemo.groups = groups
  return groups
}


export { serviceOf, readSessionProjections, taskServices, statusFor, currentSession, currentSessionRunning, entryRunning, conversationPool, sortByRecency, hereIndex, folderIndex, folderById, folderLabel, pinnedSessionIds, workspaceGroups, statusOf, statusIsLive }
