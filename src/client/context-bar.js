/**
 * The manual context bar: when the conversation on screen grows past the
 * configured token threshold and no turn is in flight, one non-focus-stealing
 * line offers three explicit actions — compact, hand off to a new
 * conversation, or ignore. Nothing here runs on its own; it only reads the
 * session's context pressure projection.
 */
import { DEFAULTS } from './constants.js'
import { settings, subscribe } from './preferences.js'
import { currentSession, currentSessionRunning, folderIndex, readSessionProjections, serviceOf, taskCtx, taskServices } from './sessions.js'
import { applyNewSessionDefault } from './models.js'
import { activateSession } from './app-actions.js'
import { pasteIntoComposer } from './board-view.js'
import { composerRoot } from './focus.js'
import { failureText } from './errors.js'
import { paletteText } from './strings.js'
import { showToast } from './toast.js'
import { UI_INK } from './theme.js'

/** How often the bar re-reads the current conversation's pressure. */
var CONTEXT_POLL_MS = 6000

/** How soon a feed/arrival change asks for a fresh reading. */
var CONTEXT_DEBOUNCE_MS = 250

/** The first reading waits a moment so the conversation has painted. */
var CONTEXT_START_MS = 400

/** How much more context counts as a new reason to speak after Ignore. */
var CONTEXT_IGNORE_DELTA = 50000

/** The bar's live state. The DOM nodes are reused while the page lives. */
var CONTEXT = {
  watching: false,
  timer: 0,
  debounce: 0,
  seq: 0,
  epoch: 0,
  controller: null,
  actionAbort: null,
  unsubscribe: null,
  unsubscribeSettings: null,
  host: null,
  pill: null,
  text: null,
  compactButton: null,
  handoffButton: null,
  ignoreButton: null,
  visible: false,
  sessionId: '',
  tokens: 0,
  contextWindow: 0,
  percent: 0,
  ignoredBase: -1,
  busy: '',
  label: '',
}

var CONTEXT_HOST_UI = {
  position: 'fixed',
  left: '0',
  right: '0',
  bottom: '0',
  display: 'flex',
  justifyContent: 'center',
  pointerEvents: 'none',
  zIndex: '2147483001',
}

var CONTEXT_PILL_UI = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexWrap: 'wrap',
  gap: '8px',
  maxWidth: '90vw',
  padding: '7px 10px 7px 14px',
  borderRadius: '14px',
  background: UI_INK.raised,
  color: UI_INK.ink,
  border: '1px solid ' + UI_INK.lineStrong,
  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.32)',
  fontSize: '13px',
  lineHeight: '1.4',
  pointerEvents: 'auto',
  boxSizing: 'border-box',
}

var CONTEXT_TEXT_UI = {
  whiteSpace: 'nowrap',
}

var CONTEXT_BUTTON_UI = {
  padding: '3px 9px',
  borderRadius: '999px',
  border: '1px solid ' + UI_INK.lineStrong,
  background: UI_INK.well,
  color: UI_INK.ink,
  fontSize: '12px',
  fontFamily: 'inherit',
  lineHeight: '1.5',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}

/** The token count the bar reads from a pressure projection, preferring the
 * next-request estimate when the host provides it. */
function pressureTokensOf(pressure) {
  if (!pressure || typeof pressure !== 'object') return 0
  var projected = Number(pressure.projectedTokens)
  if (isFinite(projected) && projected > 0) return Math.round(projected)
  var reported = Number(pressure.pressureTokens)
  return isFinite(reported) && reported > 0 ? Math.round(reported) : 0
}

/** The route capacity recorded beside the pressure, or 0 when unknown. */
function contextWindowOf(pressure) {
  if (!pressure || typeof pressure !== 'object') return 0
  var windowSize = Number(pressure.contextWindow)
  return isFinite(windowSize) && windowSize > 0 ? Math.round(windowSize) : 0
}

/** A short reading for the bar: 118k, 1.2M, or the plain number below 1k. */
function formatTokens(value) {
  var count = Math.max(0, Number(value) || 0)
  if (count < 1000) return String(count)
  if (count < 1000000) return Math.round(count / 1000) + 'k'
  return (count / 1000000).toFixed(1) + 'M'
}

/** The sentence the bar carries, with the threshold's own percentage when
 * the host published a context window. */
function contextUsageText(tokens, contextWindow) {
  var text
  if (contextWindow > 0) {
    text = paletteText('contextBarUsage')
    return text
      .replace('{tokens}', formatTokens(tokens))
      .replace('{percent}', String(Math.round(tokens / contextWindow * 100)))
  }
  text = paletteText('contextBarUsageNoWindow')
  return text.replace('{tokens}', formatTokens(tokens))
}

/** The current threshold, falling back to the shipped one. */
function contextThreshold() {
  var value = Number(settings.contextPromptTokens)
  return isFinite(value) && value > 0 ? value : DEFAULTS.contextPromptTokens
}

/** One button inside the bar. It never takes focus when clicked, so the
 * message box keeps the caret it had. */
function makeContextButton(role, labelKey, handler) {
  var button = document.createElement('button')
  button.setAttribute('data-role', role)
  button.setAttribute('type', 'button')
  button.setAttribute('tabindex', '-1')
  Object.assign(button.style, CONTEXT_BUTTON_UI)
  button.__contextLabelKey = labelKey
  button.addEventListener('mousedown', function (event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
  })
  button.addEventListener('click', function (event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
    if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
    handler()
  })
  return button
}

/** Build the reusable bar once, and attach its buttons to the three verbs. */
function ensureContextBar() {
  if (CONTEXT.host) return
  CONTEXT.host = document.createElement('div')
  Object.assign(CONTEXT.host.style, CONTEXT_HOST_UI)
  CONTEXT.pill = document.createElement('div')
  CONTEXT.pill.setAttribute('data-role', 'contextBar')
  CONTEXT.pill.setAttribute('role', 'group')
  CONTEXT.pill.setAttribute('aria-label', paletteText('contextSettings'))
  Object.assign(CONTEXT.pill.style, CONTEXT_PILL_UI)
  CONTEXT.text = document.createElement('span')
  CONTEXT.text.setAttribute('data-role', 'contextBarText')
  Object.assign(CONTEXT.text.style, CONTEXT_TEXT_UI)
  CONTEXT.compactButton = makeContextButton('contextCompact', 'contextCompact', function () {
    compactCurrent()
  })
  CONTEXT.handoffButton = makeContextButton('contextHandoff', 'contextHandoff', function () {
    handoffCurrent()
  })
  CONTEXT.ignoreButton = makeContextButton('contextIgnore', 'contextIgnore', function () {
    ignoreCurrent()
  })
  CONTEXT.pill.appendChild(CONTEXT.text)
  CONTEXT.pill.appendChild(CONTEXT.compactButton)
  CONTEXT.pill.appendChild(CONTEXT.handoffButton)
  CONTEXT.pill.appendChild(CONTEXT.ignoreButton)
  CONTEXT.host.appendChild(CONTEXT.pill)
}

/** Paint the button labels and disabled state for the current busy verb. */
function paintContextButtons() {
  if (!CONTEXT.compactButton) return
  var busy = CONTEXT.busy
  CONTEXT.compactButton.textContent = paletteText(busy === 'compact' ? 'contextCompactBusy' : 'contextCompact')
  CONTEXT.handoffButton.textContent = paletteText(busy === 'handoff' ? 'contextHandoffBusy' : 'contextHandoff')
  CONTEXT.ignoreButton.textContent = paletteText('contextIgnore')
  var buttons = [CONTEXT.compactButton, CONTEXT.handoffButton, CONTEXT.ignoreButton]
  for (var i = 0; i < buttons.length; i++) {
    var button = buttons[i]
    var disabled = !!busy
    button.disabled = disabled
    button.style.opacity = disabled ? '0.55' : ''
    button.style.cursor = disabled ? 'default' : 'pointer'
  }
}

/** Float the bar just above the message box, or at the bottom edge when the
 * box is off screen. Mirrors the toast's placement rule. */
function placeContextBar() {
  if (!CONTEXT.host) return
  var box = composerRoot()
  var measure = box && typeof box.getBoundingClientRect === 'function' ? box.getBoundingClientRect() : null
  var tall = Number(window.innerHeight) || 0
  var next
  if (measure && measure.top > 0 && (!tall || measure.top < tall - 4)) {
    next = 'calc(100vh - ' + Math.round(measure.top) + 'px + 10px)'
  } else {
    next = 'calc(100vh - 12px)'
  }
  CONTEXT.host.style.bottom = next
}

/** Show or update the bar for one reading. */
function showContextBar(view) {
  ensureContextBar()
  CONTEXT.label = contextUsageText(view.tokens, view.contextWindow)
  CONTEXT.text.textContent = CONTEXT.label
  paintContextButtons()
  if (!CONTEXT.host.parentNode && document.body) document.body.appendChild(CONTEXT.host)
  placeContextBar()
  CONTEXT.visible = true
}

/** Take the bar off the page without throwing the nodes away. */
function hideContextBar() {
  if (CONTEXT.host && CONTEXT.host.parentNode) CONTEXT.host.parentNode.removeChild(CONTEXT.host)
  CONTEXT.visible = false
}

/** Drop the bar's DOM for good when the page is torn down. */
function disposeContextBar() {
  hideContextBar()
  CONTEXT.host = null
  CONTEXT.pill = null
  CONTEXT.text = null
  CONTEXT.compactButton = null
  CONTEXT.handoffButton = null
  CONTEXT.ignoreButton = null
}

/** The workspace command runner, when the host offers one. */
function commandsService() {
  var direct = serviceOf(taskCtx, 'remote.commands')
  if (direct && typeof direct.execute === 'function') return direct
  var remote = serviceOf(taskCtx, 'remote')
  if (remote && remote.commands && typeof remote.commands.execute === 'function') return remote.commands
  var commands = serviceOf(taskCtx, 'commands')
  return commands && typeof commands.execute === 'function' ? commands : null
}

/** The last turn that still carries words, newest first. */
function lastTurnWithWords(outline) {
  if (!Array.isArray(outline)) return null
  for (var i = outline.length - 1; i >= 0; i--) {
    var turn = outline[i]
    if (!turn || typeof turn !== 'object') continue
    var prompt = typeof turn.prompt === 'string' ? turn.prompt.trim() : ''
    var response = typeof turn.response === 'string' ? turn.response.trim() : ''
    if (prompt || response) return { prompt: prompt, response: response }
  }
  return null
}

/** Assemble the handoff draft on this side: no model call, fixed sections,
 * and whatever the turn outline was willing to say. */
function buildHandoffDraft(title, workspacePath, outline) {
  var last = lastTurnWithWords(outline)
  var lines = []
  lines.push(paletteText('contextHandoffTitle') + (title || paletteText('untitledSession')))
  if (workspacePath) lines.push(paletteText('contextHandoffWorkspace') + workspacePath)
  lines.push('')
  if (last && last.prompt) {
    lines.push(paletteText('contextHandoffRequest'))
    lines.push(last.prompt)
    lines.push('')
  }
  if (last && last.response) {
    lines.push(paletteText('contextHandoffConclusion'))
    lines.push(last.response)
    lines.push('')
  }
  lines.push(paletteText('contextHandoffNext'))
  return lines.join('\n')
}

/** Decide whether one fresh reading deserves the bar. */
function evaluateContext(values, sessionId) {
  var pressure = values && values.contextPressure ? values.contextPressure : null
  var tokens = pressureTokensOf(pressure)
  var contextWindow = contextWindowOf(pressure)
  if (!tokens) {
    hideContextBar()
    return
  }
  var threshold = contextThreshold()
  if (tokens < threshold) {
    CONTEXT.ignoredBase = -1
    hideContextBar()
    return
  }
  if (CONTEXT.ignoredBase >= 0) {
    if (tokens < CONTEXT.ignoredBase + CONTEXT_IGNORE_DELTA) {
      hideContextBar()
      return
    }
    CONTEXT.ignoredBase = -1
  }
  if (CONTEXT.busy) return
  CONTEXT.sessionId = sessionId
  CONTEXT.tokens = tokens
  CONTEXT.contextWindow = contextWindow
  CONTEXT.percent = contextWindow > 0 ? Math.round(tokens / contextWindow * 100) : 0
  showContextBar({ tokens: tokens, contextWindow: contextWindow })
}

/** Read the conversation on screen and update the bar. */
function checkContext() {
  if (settings.contextPromptEnabled === false) {
    CONTEXT.seq++
    abortContextRead()
    hideContextBar()
    return Promise.resolve(contextBarState())
  }
  var current = currentSession()
  if (!current || !current.id) {
    CONTEXT.seq++
    abortContextRead()
    CONTEXT.sessionId = ''
    CONTEXT.ignoredBase = -1
    CONTEXT.busy = ''
    hideContextBar()
    return Promise.resolve(contextBarState())
  }
  var id = String(current.id)
  if (id !== CONTEXT.sessionId) {
    CONTEXT.sessionId = id
    CONTEXT.ignoredBase = -1
    hideContextBar()
  }
  if (currentSessionRunning()) {
    CONTEXT.seq++
    abortContextRead()
    hideContextBar()
    return Promise.resolve(contextBarState())
  }
  if (CONTEXT.busy) return Promise.resolve(contextBarState())
  var seq = ++CONTEXT.seq
  abortContextRead()
  var controller = typeof AbortController === 'function' ? new AbortController() : null
  CONTEXT.controller = controller
  var pending = readSessionProjections(id, controller ? controller.signal : undefined)
  if (!pending) {
    CONTEXT.controller = null
    hideContextBar()
    return Promise.resolve(contextBarState())
  }
  return pending.then(function (values) {
    if (seq !== CONTEXT.seq) return contextBarState()
    CONTEXT.controller = null
    var here = currentSession()
    if (!here || String(here.id) !== id) return contextBarState()
    if (currentSessionRunning()) {
      hideContextBar()
      return contextBarState()
    }
    evaluateContext(values, id)
    return contextBarState()
  }, function () {
    if (seq === CONTEXT.seq) {
      CONTEXT.controller = null
      hideContextBar()
    }
    return contextBarState()
  })
}

/** Cancel the one projection read still in flight. */
function abortContextRead() {
  if (!CONTEXT.controller) return
  try {
    CONTEXT.controller.abort()
  } catch (error) {
    /* already settled */
  }
  CONTEXT.controller = null
}

/** Ask for a reading a beat later, coalescing bursts of feed changes. */
function requestContextCheck(delay) {
  if (!CONTEXT.watching) return
  if (CONTEXT.debounce) window.clearTimeout(CONTEXT.debounce)
  CONTEXT.debounce = window.setTimeout(function () {
    CONTEXT.debounce = 0
    if (CONTEXT.watching) checkContext()
  }, typeof delay === 'number' ? delay : CONTEXT_DEBOUNCE_MS)
}

/** Keep reading while the page lives; the loop stops with the plugin. */
function scheduleContextTick() {
  if (!CONTEXT.watching) return
  CONTEXT.timer = window.setTimeout(function () {
    CONTEXT.timer = 0
    if (!CONTEXT.watching) return
    checkContext()
    scheduleContextTick()
  }, CONTEXT_POLL_MS)
}

/** Start following the conversation on screen. */
function watchContextBar() {
  if (CONTEXT.watching) return
  CONTEXT.watching = true
  var uiSession = serviceOf(taskCtx, 'uiSession')
  var current = uiSession && uiSession.adapter && uiSession.adapter.current
  if (current && typeof current.subscribe === 'function') {
    CONTEXT.unsubscribe = current.subscribe(function () {
      requestContextCheck()
    })
  }
  CONTEXT.unsubscribeSettings = subscribe(function () {
    if (settings.contextPromptEnabled === false) {
      CONTEXT.seq++
      abortContextRead()
      hideContextBar()
      return
    }
    requestContextCheck(0)
  })
  requestContextCheck(CONTEXT_START_MS)
  scheduleContextTick()
}

/** Stop following, drop the bar, and clear every timer and read. */
function stopContextBar() {
  CONTEXT.watching = false
  CONTEXT.epoch++
  if (CONTEXT.timer) {
    window.clearTimeout(CONTEXT.timer)
    CONTEXT.timer = 0
  }
  if (CONTEXT.debounce) {
    window.clearTimeout(CONTEXT.debounce)
    CONTEXT.debounce = 0
  }
  CONTEXT.seq++
  abortContextRead()
  if (CONTEXT.actionAbort) {
    try {
      CONTEXT.actionAbort.abort()
    } catch (error) {
      /* already settled */
    }
    CONTEXT.actionAbort = null
  }
  if (CONTEXT.unsubscribe) {
    try {
      CONTEXT.unsubscribe()
    } catch (error) {
      /* subscription already gone */
    }
    CONTEXT.unsubscribe = null
  }
  if (CONTEXT.unsubscribeSettings) {
    try {
      CONTEXT.unsubscribeSettings()
    } catch (error) {
      /* subscription already gone */
    }
    CONTEXT.unsubscribeSettings = null
  }
  disposeContextBar()
  CONTEXT.busy = ''
  CONTEXT.sessionId = ''
  CONTEXT.tokens = 0
  CONTEXT.contextWindow = 0
  CONTEXT.percent = 0
  CONTEXT.ignoredBase = -1
  CONTEXT.label = ''
}

/** Compact the conversation on screen through the host's own `/compact`. */
function compactCurrent() {
  if (CONTEXT.busy || settings.contextPromptEnabled === false) return
  var current = currentSession()
  if (!current || !current.id) return
  if (currentSessionRunning()) {
    showToast(paletteText('contextCompactRunning'))
    return
  }
  var commands = commandsService()
  if (!commands) {
    showToast(paletteText('contextCompactUnavailable'))
    return
  }
  var id = String(current.id)
  var epoch = CONTEXT.epoch
  CONTEXT.busy = 'compact'
  paintContextButtons()
  Promise.resolve(commands.execute(id, '/compact', [])).then(function (result) {
    if (epoch !== CONTEXT.epoch) return
    var outcome = compactOutcome(result)
    if (!outcome.ok) {
      showToast(paletteText('contextCompactFailed') + outcome.text)
      return
    }
    showToast(outcome.text)
    CONTEXT.ignoredBase = CONTEXT.tokens > 0 ? CONTEXT.tokens : -1
    hideContextBar()
  }).catch(function (error) {
    if (epoch !== CONTEXT.epoch) return
    showToast(paletteText('contextCompactFailed') + failureText(error))
  }).then(function () {
    if (epoch !== CONTEXT.epoch) return
    CONTEXT.busy = ''
    paintContextButtons()
    requestContextCheck(400)
  })
}

/** Read the host's command result into one success line or one reason. */
function compactOutcome(result) {
  if (!result || result.ok !== true) {
    var error = result && result.error ? result.error : result
    var text = ''
    if (error && error.message) text = String(error.message)
    else if (error && error.code) text = String(error.code)
    return { ok: false, text: text }
  }
  var value = result.value
  if (value && value.kind === 'error') {
    return { ok: false, text: String(value.text || paletteText('contextCompactFailed')) }
  }
  if (value && typeof value.text === 'string' && value.text) return { ok: true, text: value.text }
  return { ok: true, text: paletteText('contextCompactDone') }
}

/** Put the current conversation's handoff draft into a fresh conversation in
 * the same workspace, opened and left unsent in its box. */
function handoffCurrent() {
  if (CONTEXT.busy || settings.contextPromptEnabled === false) return
  var current = currentSession()
  if (!current || !current.id) return
  var id = String(current.id)
  var folder = folderIndex()[id]
  var workspaceId = folder && folder.id ? String(folder.id) : ''
  var services = taskServices()
  var controller = services && services.controller
  if (!workspaceId || !controller || typeof controller.create !== 'function') {
    showToast(paletteText('contextHandoffUnavailable'))
    return
  }
  CONTEXT.busy = 'handoff'
  paintContextButtons()
  var epoch = CONTEXT.epoch
  var title = String(current.displayTitle || current.title || '')
  var workspacePath = folder && folder.path ? String(folder.path) : ''
  var aborter = typeof AbortController === 'function' ? new AbortController() : null
  CONTEXT.actionAbort = aborter
  var pending = readSessionProjections(id, aborter ? aborter.signal : undefined)
  Promise.resolve(pending).then(function (values) {
    CONTEXT.actionAbort = null
    if (epoch !== CONTEXT.epoch) return
    var outline = values && values.turnOutline ? values.turnOutline : null
    var draft = buildHandoffDraft(title, workspacePath, outline)
    return Promise.resolve(controller.create({ workspaceId: workspaceId })).then(function (created) {
      if (epoch !== CONTEXT.epoch) return
      var newId = String(created || '')
      if (!newId) throw new Error(paletteText('contextHandoffUnavailable'))
      return applyNewSessionDefault(newId).then(function () {
        if (epoch !== CONTEXT.epoch) return
        activateSession(newId)
        // Keep the old reading suppressed until the host actually switches the
        // view, so a slow switch cannot re-offer the bar for the old session.
        CONTEXT.ignoredBase = CONTEXT.tokens > 0 ? CONTEXT.tokens : -1
        hideContextBar()
        return pasteIntoComposer(draft, newId).then(function (landed) {
          if (!landed) {
            showToast(paletteText('contextHandoffFailed'))
            return
          }
          showToast(paletteText('contextHandoffDone'))
        })
      })
    })
  }).catch(function (error) {
    if (epoch !== CONTEXT.epoch) return
    showToast(paletteText('contextHandoffFailed') + failureText(error))
  }).then(function () {
    if (epoch !== CONTEXT.epoch) return
    CONTEXT.actionAbort = null
    CONTEXT.busy = ''
    paintContextButtons()
    requestContextCheck(400)
  })
}

/** Silence the bar until the conversation grows by another step or switches. */
function ignoreCurrent() {
  if (CONTEXT.busy || settings.contextPromptEnabled === false) return
  if (!currentSession()) return
  CONTEXT.ignoredBase = CONTEXT.tokens > 0 ? CONTEXT.tokens : contextThreshold()
  hideContextBar()
}

/** The bar's public state, for the debug surface and the behaviour suite. */
function contextBarState() {
  return {
    enabled: settings.contextPromptEnabled !== false,
    visible: CONTEXT.visible,
    sessionId: CONTEXT.sessionId,
    tokens: CONTEXT.tokens,
    contextWindow: CONTEXT.contextWindow,
    percent: CONTEXT.percent,
    threshold: contextThreshold(),
    ignoredBase: CONTEXT.ignoredBase,
    busy: CONTEXT.busy,
    label: CONTEXT.label,
  }
}

export { watchContextBar, stopContextBar, checkContext, contextBarState }
