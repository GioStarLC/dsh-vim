/**
 * Recent documents (o): the files opened in the host's right sidebar,
 * remembered across reloads so one press can search them and open one back in
 * the sidebar. The host publishes its open-tab inventory
 * (`ctx.sidebarRight.openTabs`); this module watches it, records every
 * session-scoped file tab, and drives its own searchable window.
 */
import { RECENT_DOCS_KEY, RECENT_DOCS_LIMIT } from './constants.js'
import { isEditable } from './dom.js'
import { failureText } from './errors.js'
import { clearFocusRequest } from './focus.js'
import { settings } from './preferences.js'
import { state, stopAnim, stopHold } from './scroll.js'
import { folderIndex, serviceOf, taskCtx } from './sessions.js'
import { paletteText } from './strings.js'
import { OVERLAY, UI_INK } from './theme.js'

/** Live state of the recent-documents window. */
var RECENT = {
  open: false,
  host: null,
  panel: null,
  list: null,
  search: null,
  count: null,
  footer: null,
  rows: [],
  shown: [],
  index: 0,
  query: '',
  notice: '',
  /** The document addresses the last open-tab snapshot held. */
  seen: Object.create(null),
  /** Whether one snapshot has been adopted yet. */
  primed: false,
  unsubscribe: null,
  /** The Cordis child waiting for the sidebar service, when the host has one. */
  watcher: null,
}

/** The `dsh-resource://file/` prefix every readable file address carries. */
var FILE_PREFIX = 'dsh-resource://file/'

/**
 * The session and path a file address names, or null for anything this
 * plugin cannot reopen (page tabs, malformed addresses, absolute addresses
 * that carry no session).
 * @param {unknown} address - a tab's content id.
 * @returns {{sessionId: string, path: string}|null} the parsed address.
 */
function parseDocAddress(address) {
  if (typeof address !== 'string' || address.indexOf(FILE_PREFIX) !== 0) return null
  var rest = address.slice(FILE_PREFIX.length)
  var cut = rest.search(/[?#]/)
  if (cut >= 0) rest = rest.slice(0, cut)
  var parts = rest.split('/')
  if (parts[0] !== 'session') return null
  var id = parts[1]
  var segments = parts.slice(2)
  if (!id || !segments.length) return null
  try {
    return { sessionId: decodeURIComponent(id), path: segments.map(decodeURIComponent).join('/') }
  } catch (error) {
    return null
  }
}

/**
 * Split a document path into the name the row leads with and the directory
 * line under it. Works for both POSIX and Windows spellings and for paths
 * relative to the workspace root.
 * @param {string} path - the address's decoded path.
 * @returns {{name: string, dir: string}} the two display pieces.
 */
function splitDocPath(path) {
  var clean = String(path || '').replace(/\\/g, '/')
  var at = clean.lastIndexOf('/')
  if (at < 0) return { name: clean, dir: '' }
  return { name: clean.slice(at + 1) || clean, dir: at === 0 ? '/' : clean.slice(0, at) }
}

/**
 * The stored documents, newest first. Malformed entries and duplicates are
 * dropped; the store is read every time so a reload and a test's cleared
 * storage both mean the same empty list.
 * @returns {Array<{address: string, sessionId: string, path: string, openedAt: number}>} the list.
 */
function readRecentDocs() {
  var raw = null
  try {
    raw = window.localStorage.getItem(RECENT_DOCS_KEY)
  } catch (error) {
    raw = null
  }
  if (!raw) return []
  var parsed = null
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    return []
  }
  var list = parsed && Array.isArray(parsed.docs) ? parsed.docs : []
  var out = []
  var seen = Object.create(null)
  for (var i = 0; i < list.length; i++) {
    var entry = list[i]
    if (!entry || typeof entry !== 'object') continue
    var parsedAddress = parseDocAddress(entry.address)
    if (!parsedAddress) continue
    if (seen[entry.address]) continue
    seen[entry.address] = true
    out.push({
      address: entry.address,
      sessionId: parsedAddress.sessionId,
      path: parsedAddress.path,
      openedAt: Number(entry.openedAt) || 0,
    })
  }
  out.sort(function (a, b) {
    return b.openedAt - a.openedAt || (a.address < b.address ? -1 : a.address > b.address ? 1 : 0)
  })
  return out.slice(0, RECENT_DOCS_LIMIT)
}

/** Persist the list; a full store keeps the in-memory window working. */
function writeRecentDocs(docs) {
  try {
    window.localStorage.setItem(RECENT_DOCS_KEY, JSON.stringify({ v: 1, docs: docs.slice(0, RECENT_DOCS_LIMIT) }))
  } catch (error) {
    if (state.debug) console.warn('[dsh-vim] could not persist recent documents', error)
  }
}

/**
 * Put one document at the top of the list.
 * @param {string} address - its file address.
 * @param {number} [when] - epoch milliseconds, defaults to now.
 * @returns {boolean} whether the address was a readable file document.
 */
function bumpRecentDoc(address, when) {
  var parsed = parseDocAddress(address)
  if (!parsed) return false
  var docs = readRecentDocs().filter(function (doc) {
    return doc.address !== address
  })
  var at = Number(when) || Date.now()
  if (docs.length && docs[0].openedAt >= at) at = docs[0].openedAt + 1
  docs.unshift({ address: address, sessionId: parsed.sessionId, path: parsed.path, openedAt: at })
  docs.sort(function (a, b) {
    return b.openedAt - a.openedAt || (a.address < b.address ? -1 : a.address > b.address ? 1 : 0)
  })
  writeRecentDocs(docs)
  if (RECENT.open) renderRecent()
  return true
}

/**
 * Fold one open-tab snapshot into the recent list. A tab that was not in the
 * previous snapshot was just opened (or its pane was just revealed): it moves
 * to the top. The host's first snapshot lists every saved layout, not what
 * someone just opened, so only the conversation on screen may stamp unknown
 * tabs then; everything else is adopted into `seen` without moving.
 * @param {Array<object>} tabs - the host's open-tab inventory.
 * @param {string} [currentSessionId] - the conversation on screen, when known.
 * @returns {void}
 */
function trackRecentTabs(tabs, currentSessionId) {
  var list = Array.isArray(tabs) ? tabs : []
  var seen = Object.create(null)
  var fresh = []
  for (var i = 0; i < list.length; i++) {
    var tab = list[i]
    if (!tab) continue
    var address = tab.contentId
    var parsed = parseDocAddress(address)
    if (!parsed) continue
    seen[address] = true
    if (!RECENT.seen[address]) fresh.push({ address: address, sessionId: parsed.sessionId })
  }
  var first = !RECENT.primed
  var changed = false
  for (var j = 0; j < fresh.length; j++) {
    var item = fresh[j]
    if (first) {
      if (!currentSessionId || item.sessionId !== currentSessionId) continue
      var known = readRecentDocs().some(function (doc) {
        return doc.address === item.address
      })
      if (known) continue
    }
    if (bumpRecentDoc(item.address, Date.now())) changed = true
  }
  RECENT.seen = seen
  RECENT.primed = true
  if (changed && RECENT.open) renderRecent()
}

/**
 * The conversation currently on screen, as the sidebar service knows it.
 * @param {object} service - the sidebarRight service.
 * @returns {string} the session id, or '' when unknown.
 */
function mountedSessionId(service) {
  try {
    var mounted = service && service.mounted
    if (mounted && typeof mounted.getSnapshot === 'function') {
      var id = mounted.getSnapshot()
      return typeof id === 'string' ? id : ''
    }
  } catch (error) {
    /* no mounted reading on this host */
  }
  return ''
}

/**
 * Adopt one sidebar service's tab inventory and follow every later snapshot.
 * @param {object} service - the sidebarRight service.
 * @returns {Function|null} the subscription releaser, when one was made.
 */
function followOpenTabs(service) {
  var tabs = service && service.openTabs
  if (!tabs) return null
  function feed() {
    var list = null
    try {
      list = typeof tabs.getSnapshot === 'function' ? tabs.getSnapshot() : tabs
    } catch (error) {
      return
    }
    trackRecentTabs(list, mountedSessionId(service))
  }
  var unsubscribe = null
  if (typeof tabs.subscribe === 'function') {
    try {
      unsubscribe = tabs.subscribe(feed)
    } catch (error) {
      unsubscribe = null
    }
  }
  feed()
  return unsubscribe
}

/** Start watching the host's open right-sidebar tabs. */
function watchRecentDocs() {
  if (RECENT.watcher || RECENT.unsubscribe) return
  var ctx = taskCtx
  if (ctx && typeof ctx.inject === 'function') {
    var fiber = null
    try {
      fiber = ctx.inject(['sidebarRight'], function (scope) {
        var service = null
        try {
          service = scope.sidebarRight || (typeof scope.get === 'function' ? scope.get('sidebarRight') : null)
        } catch (error) {
          service = null
        }
        if (!service) return
        var unsubscribe = followOpenTabs(service)
        scope.effect(function () {
          return function () {
            if (typeof unsubscribe === 'function') {
              try {
                unsubscribe()
              } catch (error) {
                /* the host already dropped it */
              }
            }
            RECENT.unsubscribe = null
            RECENT.seen = Object.create(null)
            RECENT.primed = false
          }
        }, 'dsh-vim: recent documents watch')
      })
    } catch (error) {
      fiber = null
    }
    if (fiber) {
      RECENT.watcher = fiber
      return
    }
  }
  // A context that cannot wait for a service (or a host without inject):
  // probe now; nothing more is possible if the service is still absent.
  var service = serviceOf(ctx, 'sidebarRight')
  if (!service || !service.openTabs) return
  RECENT.unsubscribe = followOpenTabs(service)
}

/** Stop watching and forget what the last snapshot held. */
function stopRecentDocs() {
  var watcher = RECENT.watcher
  RECENT.watcher = null
  if (watcher && typeof watcher.dispose === 'function') {
    try {
      var pending = watcher.dispose()
      if (pending && typeof pending.catch === 'function') pending.catch(function () {})
    } catch (error) {
      /* the host already dropped it */
    }
  }
  if (typeof RECENT.unsubscribe === 'function') {
    try {
      RECENT.unsubscribe()
    } catch (error) {
      /* the host already dropped it */
    }
  }
  RECENT.unsubscribe = null
  RECENT.seen = Object.create(null)
  RECENT.primed = false
}

/** The right-sidebar face, or null when this host does not publish one. */
function sidebarService() {
  var service = serviceOf(taskCtx, 'sidebarRight')
  return service && typeof service.openResource === 'function' ? service : null
}

/**
 * Filter the stored documents by a free-text query. Every whitespace-separated
 * term must appear in the name, path or workspace label, case-insensitively.
 * @param {Array<object>} docs - stored documents, newest first.
 * @param {string} query - what the search field holds.
 * @returns {Array<object>} the matching documents, order kept.
 */
function filterRecentDocs(docs, query) {
  var text = String(query || '').trim().toLowerCase()
  if (!text) return docs.slice()
  var folders = folderIndex()
  var terms = text.split(/\s+/).filter(function (term) {
    return term !== ''
  })
  return docs.filter(function (doc) {
    var parts = splitDocPath(doc.path)
    var folder = folders[doc.sessionId]
    var haystack = [parts.name, doc.path, parts.dir, folder ? folder.label : doc.sessionId].join('\n').toLowerCase()
    for (var i = 0; i < terms.length; i++) {
      if (haystack.indexOf(terms[i]) < 0) return false
    }
    return true
  })
}

/** A coarse relative time for a document row. */
function recentWhen(ts) {
  var diff = Math.max(0, Date.now() - (Number(ts) || 0))
  if (diff < 60000) return paletteText('justNow')
  var minutes = Math.floor(diff / 60000)
  if (minutes < 60) return minutes + paletteText('minutesAgo')
  var hours = Math.floor(minutes / 60)
  if (hours < 24) return hours + paletteText('hoursAgo')
  return Math.floor(hours / 24) + paletteText('daysAgo')
}

/** The footer line: a notice when there is one, else the live key hints. */
function recentHint() {
  if (RECENT.notice) return RECENT.notice
  return settings.paletteUpKey + ' / ' + settings.paletteDownKey + ' ' + paletteText('navigate')
    + ' · Enter ' + paletteText('recentOpen')
    + ' · ' + settings.paletteSearchKey + ' ' + paletteText('search')
    + ' · Esc ' + paletteText('close')
}

/** Paint the footer in place. */
function paintRecentFooter() {
  if (RECENT.footer) RECENT.footer.textContent = recentHint()
}

/** A small drawn document glyph. */
function buildFileIcon() {
  var wrap = document.createElement('span')
  wrap.style.display = 'inline-flex'
  wrap.style.alignItems = 'center'
  wrap.style.justifyContent = 'center'
  wrap.style.width = '28px'
  wrap.style.height = '28px'
  wrap.style.flex = '0 0 auto'
  wrap.style.borderRadius = '8px'
  wrap.style.background = UI_INK.well
  wrap.style.color = UI_INK.inkSoft
  wrap.setAttribute('aria-hidden', 'true')
  if (typeof document.createElementNS !== 'function') {
    wrap.textContent = '▤'
    return wrap
  }
  var ns = 'http://www.w3.org/2000/svg'
  var svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.7')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  var outline = document.createElementNS(ns, 'path')
  outline.setAttribute('d', 'M7 3h6l4 4v14H7z M13 3v4h4')
  var lines = document.createElementNS(ns, 'path')
  lines.setAttribute('d', 'M9.5 12h5 M9.5 15.5h5')
  svg.appendChild(outline)
  svg.appendChild(lines)
  wrap.appendChild(svg)
  return wrap
}

/** One document row. */
function buildRecentRow(doc, index, folder) {
  var parts = splitDocPath(doc.path)
  var row = document.createElement('div')
  row.className = 'dshv-row dshv-recent-row'
  Object.assign(row.style, OVERLAY.row)
  if (index === RECENT.index) Object.assign(row.style, OVERLAY.rowActive)
  row.setAttribute('role', 'option')
  row.setAttribute('aria-selected', index === RECENT.index ? 'true' : 'false')
  row.setAttribute('data-role', 'recent-row')
  row.setAttribute('data-address', doc.address)
  row.setAttribute('data-session-id', doc.sessionId)
  row.appendChild(buildFileIcon())

  var main = document.createElement('span')
  main.style.display = 'flex'
  main.style.flexDirection = 'column'
  main.style.gap = '2px'
  main.style.flex = '1 1 auto'
  main.style.minWidth = '0'
  var name = document.createElement('span')
  name.setAttribute('data-role', 'recent-name')
  name.style.fontSize = '0.94em'
  name.style.color = UI_INK.ink
  name.style.overflow = 'hidden'
  name.style.textOverflow = 'ellipsis'
  name.style.whiteSpace = 'nowrap'
  name.textContent = parts.name
  var where = document.createElement('span')
  where.setAttribute('data-role', 'recent-path')
  where.style.fontSize = '0.78em'
  where.style.color = UI_INK.inkFaint
  where.style.overflow = 'hidden'
  where.style.textOverflow = 'ellipsis'
  where.style.whiteSpace = 'nowrap'
  where.textContent = parts.dir || (folder ? folder.label : '')
  main.appendChild(name)
  main.appendChild(where)
  row.appendChild(main)

  var meta = document.createElement('span')
  meta.style.display = 'flex'
  meta.style.flexDirection = 'column'
  meta.style.alignItems = 'flex-end'
  meta.style.gap = '3px'
  meta.style.flex = '0 0 auto'
  meta.style.maxWidth = '132px'
  if (folder && folder.label) {
    var label = document.createElement('span')
    label.setAttribute('data-role', 'recent-workspace')
    label.style.fontSize = '0.72em'
    label.style.color = UI_INK.inkSoft
    label.style.overflow = 'hidden'
    label.style.textOverflow = 'ellipsis'
    label.style.whiteSpace = 'nowrap'
    label.style.maxWidth = '100%'
    label.style.padding = '1px 7px'
    label.style.borderRadius = '999px'
    label.style.border = '1px solid ' + UI_INK.line
    label.textContent = folder.label
    label.setAttribute('title', folder.label)
    meta.appendChild(label)
  }
  var when = document.createElement('span')
  when.setAttribute('data-role', 'recent-when')
  when.style.fontSize = '0.72em'
  when.style.color = UI_INK.inkFaint
  when.style.whiteSpace = 'nowrap'
  when.textContent = recentWhen(doc.openedAt)
  meta.appendChild(when)
  row.appendChild(meta)

  row.addEventListener('mousedown', function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault()
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation()
    RECENT.index = index
    openSelectedRecent()
  })
  return row
}

/** Repaint the list, header count and footer from the query and store. */
function renderRecent() {
  if (!RECENT.open || !RECENT.list) return
  var docs = readRecentDocs()
  var shown = filterRecentDocs(docs, RECENT.query)
  RECENT.shown = shown
  if (!shown.length) RECENT.index = 0
  else if (RECENT.index >= shown.length) RECENT.index = shown.length - 1
  else if (RECENT.index < 0) RECENT.index = 0
  if (RECENT.count) {
    RECENT.count.textContent = !docs.length
      ? ''
      : RECENT.query
        ? shown.length + ' / ' + docs.length
        : docs.length + paletteText('recentCountUnit')
  }
  paintRecentFooter()
  var list = RECENT.list
  list.textContent = ''
  RECENT.rows = []
  if (!docs.length) {
    var empty = document.createElement('div')
    Object.assign(empty.style, PALETTE_EMPTY)
    empty.textContent = paletteText('recentEmpty')
    list.appendChild(empty)
    return
  }
  if (!shown.length) {
    var none = document.createElement('div')
    Object.assign(none.style, PALETTE_EMPTY)
    none.textContent = paletteText('recentNoMatch')
    list.appendChild(none)
    return
  }
  var folders = folderIndex()
  for (var i = 0; i < shown.length; i++) {
    var node = buildRecentRow(shown[i], i, folders[shown[i].sessionId])
    list.appendChild(node)
    RECENT.rows.push(node)
  }
  var selected = RECENT.rows[RECENT.index]
  if (selected && typeof selected.scrollIntoView === 'function') selected.scrollIntoView({ block: 'nearest' })
}

/** The empty-state and footer are shared shapes; keep them in one place. */
var PALETTE_EMPTY = {
  padding: '18px 12px',
  textAlign: 'center',
  fontSize: '0.9em',
  color: UI_INK.inkFaint,
  lineHeight: '1.6',
}

/** Move the selection, wrapping at both ends. */
function moveRecent(delta) {
  var count = RECENT.shown.length
  if (!count) return
  var next = (RECENT.index + delta) % count
  if (next < 0) next += count
  if (next === RECENT.index) return
  RECENT.index = next
  RECENT.notice = ''
  renderRecent()
}

/** Put the caret in the search field. */
function focusRecentSearch() {
  if (!RECENT.search) return
  if (typeof RECENT.search.focus === 'function') RECENT.search.focus()
  if (typeof RECENT.search.select === 'function') RECENT.search.select()
}

/** Open the selected document in the host's right sidebar. */
function openSelectedRecent() {
  if (!RECENT.open) return false
  var doc = RECENT.shown[RECENT.index]
  if (!doc) return false
  var service = sidebarService()
  if (!service) {
    RECENT.notice = paletteText('recentUnavailable')
    paintRecentFooter()
    return false
  }
  try {
    service.openResource(doc.address, { destination: 'sidebar' })
  } catch (error) {
    RECENT.notice = paletteText('recentOpenFailed') + failureText(error)
    paintRecentFooter()
    return false
  }
  bumpRecentDoc(doc.address, Date.now())
  closeRecentDocs()
  return true
}

/**
 * Open the recent-documents window over the page.
 * @returns {boolean} whether the window is now open.
 */
function openRecentDocs() {
  if (RECENT.open) return true
  if (!document.body) return false
  stopHold()
  stopAnim()
  clearFocusRequest()
  RECENT.open = true
  RECENT.query = ''
  RECENT.index = 0
  RECENT.notice = ''
  RECENT.rows = []
  RECENT.shown = []

  var host = document.createElement('div')
  Object.assign(host.style, OVERLAY.backdrop)
  var panel = document.createElement('div')
  Object.assign(panel.style, OVERLAY.panel)
  panel.style.width = 'min(620px, 92vw)'
  panel.style.maxHeight = '64vh'
  panel.style.fontSize = settings.paletteFont + 'px'
  panel.className = 'dshv-window'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', paletteText('recentTitle'))
  panel.setAttribute('data-role', 'recent-docs')

  var header = document.createElement('div')
  Object.assign(header.style, OVERLAY.header)
  header.setAttribute('data-role', 'header')
  var title = document.createElement('span')
  Object.assign(title.style, OVERLAY.title)
  title.textContent = paletteText('recentTitle')
  title.setAttribute('data-role', 'header-title')
  var count = document.createElement('span')
  Object.assign(count.style, OVERLAY.summary)
  count.setAttribute('data-role', 'count')
  var spacer = document.createElement('span')
  Object.assign(spacer.style, OVERLAY.spacer)
  var search = document.createElement('input')
  search.type = 'text'
  Object.assign(search.style, OVERLAY.input)
  search.style.width = '196px'
  search.style.flex = '0 0 auto'
  search.setAttribute('placeholder', paletteText('recentSearchPlaceholder'))
  search.setAttribute('aria-label', paletteText('search'))
  search.setAttribute('data-role', 'search')
  search.value = ''
  search.addEventListener('focus', function () {
    search.style.borderColor = UI_INK.accent
  })
  search.addEventListener('blur', function () {
    search.style.borderColor = UI_INK.line
  })
  search.addEventListener('input', function () {
    RECENT.query = String(search.value || '')
    RECENT.index = 0
    RECENT.notice = ''
    renderRecent()
  })
  search.addEventListener('keydown', function (ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation()
    if (!ev) return
    if (ev.key === 'Enter') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault()
      if (typeof search.blur === 'function') search.blur()
    } else if (ev.key === 'ArrowDown') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault()
      moveRecent(1)
    } else if (ev.key === 'ArrowUp') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault()
      moveRecent(-1)
    } else if (ev.key === 'Escape') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault()
      if (String(search.value || '')) {
        search.value = ''
        RECENT.query = ''
        RECENT.index = 0
        renderRecent()
      } else {
        closeRecentDocs()
      }
    }
  })
  search.addEventListener('mousedown', function (ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation()
  })
  var close = document.createElement('span')
  Object.assign(close.style, OVERLAY.iconButton)
  close.textContent = '×'
  close.setAttribute('role', 'button')
  close.setAttribute('data-role', 'recent-close')
  close.setAttribute('title', paletteText('close'))
  close.setAttribute('aria-label', paletteText('close'))
  close.addEventListener('mousedown', function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault()
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation()
    closeRecentDocs()
  })
  header.appendChild(title)
  header.appendChild(count)
  header.appendChild(spacer)
  header.appendChild(search)
  header.appendChild(close)

  var list = document.createElement('div')
  list.style.flex = '1 1 auto'
  list.style.minHeight = '0'
  list.style.overflowY = 'auto'
  list.style.padding = '5px 8px 8px'
  list.setAttribute('role', 'listbox')
  list.setAttribute('data-role', 'list')
  var footer = document.createElement('div')
  Object.assign(footer.style, OVERLAY.footer)
  footer.setAttribute('data-role', 'footer')

  panel.appendChild(header)
  panel.appendChild(list)
  panel.appendChild(footer)
  host.appendChild(panel)
  document.body.appendChild(host)

  RECENT.host = host
  RECENT.panel = panel
  RECENT.list = list
  RECENT.search = search
  RECENT.count = count
  RECENT.footer = footer
  renderRecent()
  if (state.debug) {
    console.log('[dsh-vim] recent documents', RECENT.shown.length)
  }
  return true
}

/** Unmount the window and drop its state. */
function closeRecentDocs() {
  if (!RECENT.open && !RECENT.host) return false
  RECENT.open = false
  if (RECENT.host && RECENT.host.parentNode) {
    RECENT.host.parentNode.removeChild(RECENT.host)
  }
  RECENT.host = null
  RECENT.panel = null
  RECENT.list = null
  RECENT.search = null
  RECENT.count = null
  RECENT.footer = null
  RECENT.rows = []
  RECENT.shown = []
  RECENT.index = 0
  RECENT.query = ''
  RECENT.notice = ''
  return true
}

/**
 * Route one keystroke to the open recent-documents window.
 * @param {KeyboardEvent} ev - keydown event.
 * @param {string} key - lower-cased key.
 * @returns {boolean} whether the window consumed it.
 */
function recentKeyDown(ev, key) {
  if (isEditable(ev && ev.target)) return false
  if (key === 'escape') {
    closeRecentDocs()
    return true
  }
  if (key === settings.paletteSearchKey || key === ' ') {
    focusRecentSearch()
    return true
  }
  var down = key === settings.paletteDownKey || (ev && ev.key === 'ArrowDown') || (ev && ev.key === 'Tab' && !ev.shiftKey)
  var up = key === settings.paletteUpKey || (ev && ev.key === 'ArrowUp') || (ev && ev.key === 'Tab' && ev.shiftKey)
  if (down) {
    moveRecent(1)
    return true
  }
  if (up) {
    moveRecent(-1)
    return true
  }
  if (key === 'enter') {
    openSelectedRecent()
    return true
  }
  if (key === settings.recentKey) {
    if (!RECENT.shown.length) closeRecentDocs()
    else openSelectedRecent()
    return true
  }
  return false
}

/** What the window shows, for the debug API and the behaviour suite. */
function recentSnapshot() {
  return {
    open: RECENT.open,
    index: RECENT.index,
    query: RECENT.query,
    notice: RECENT.notice,
    rows: RECENT.shown.map(function (doc) {
      return { address: doc.address, sessionId: doc.sessionId, path: doc.path, openedAt: doc.openedAt }
    }),
  }
}

export {
  RECENT,
  closeRecentDocs,
  openRecentDocs,
  parseDocAddress,
  readRecentDocs,
  recentKeyDown,
  recentSnapshot,
  watchRecentDocs,
  stopRecentDocs,
}
