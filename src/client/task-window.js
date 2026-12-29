/**
 * The task window (f): the conversation pool grouped by workspace in a fixed
 * order (or the older attention/recent blocks when no workspace registry is
 * published); the rows, the selection, rename, pin and archive; and the
 * clocks the running chips carry.
 * 
 * The window is modal while it is up, and it owns no other surface. Where it
 * would otherwise reach into a peer — the board's open flag, switching the
 * main view, pinning a row — the peer supplies the action through a setter.
 */
import { BOARD_INBOX, DEFAULTS, DONE_PULSE_MS, PALETTE_LIMIT, PALETTE_STEP, PALETTE_WINDOW_MS, PLACES, ROW_CELLS, SESSION_FILTER_KEY, TAG_COLORS } from './constants.js'
import { paletteText } from './strings.js'
import { settings } from './preferences.js'
import { isEditable } from './dom.js'
import { reducedMotion, state, stopAnim, stopHold } from './scroll.js'
import { clearFocusRequest } from './focus.js'
import { attentionOf, elapsedText, runSince, watchRuns } from './runs.js'
import { conversationPool, currentSession, folderIndex, hereIndex, pinnedSessionIds, statusIsLive, statusOf, taskServices, workspaceGroups } from './sessions.js'
import { archiveSession, moveWorkspace, renameSession, setSessionPinned } from './session-actions.js'
import { createTag, removeTag, sessionTags, tagsOf, toggleSessionTag, toggleWorkspaceTag, updateTag, workspaceTags } from './tags.js'
import { requestTurns as requestTurnCounts, drainPeeks as drainTurnPeeks, cancelPeeks as cancelTurnCounts, turnsOf } from './turns.js'
import { applyNewSessionDefault } from './models.js'
import { addRequirement, completeRequirements, moveRequirement, removeRequirement, reopenRequirement, requirementCount, requirementsOf, restoreRequirement, updateRequirement } from './requirements.js'
import { contentAtOf, hideInVisibility, prevIds, readVisibility, setVisibilityView, syncVisibility, touchVisibilityActivity, visibilityHidden, visibilityShown, visibilityView } from './visibility.js'
import { OVERLAY, UI_INK } from './theme.js'

/**
 * The board's open flag. The task window refuses to open over it; the board
 * itself is built later and supplies the answer.
 * @type {Function}
 */
let boardIsOpen = function () {
  return false
}

/**
 * Register the board's own open probe.
 * @param {Function} fn - returns whether the board window is up.
 * @returns {void}
 */
export function setBoardOpenProbe(fn) {
  boardIsOpen = fn || function () {
    return false
  }
}

/**
 * Switch the main view, supplied by the dispatcher that owns the window stack.
 * @type {Function}
 */
let openSession = function () {}

/**
 * Register the way a row opens its conversation.
 * @param {Function} fn - takes a session id.
 * @returns {void}
 */
export function setSessionOpener(fn) {
  openSession = fn || function () {}
}

/**
 * Put one conversation on the board, supplied by the board itself.
 * @type {Function}
 */
let pinSession = function () {}

/**
 * Register the board's pin action.
 * @param {Function} fn - takes a session id.
 * @returns {void}
 */
export function setPinAction(fn) {
  pinSession = fn || function () {}
}

/**
 * Queue words as a conversation's waiting draft, supplied by the board.
 * @type {Function}
 */
let queueDraft = function () {}

/**
 * Register the way words are queued for a conversation's message box.
 * @param {Function} fn - takes (sessionId, text).
 * @returns {void}
 */
export function setDraftQueuer(fn) {
  queueDraft = fn || function () {}
}


/**
 * Queue a turn count for every drawn row that does not have one yet. The
 * count paints itself in through the repaint handed to the reader module,
 * and that repaint also opens the next slot.
 * @returns {void}
 */
function requestTurns() {
  requestTurnCounts(PALETTE.rows, turnCountLanded)
}

/**
 * A count landed: the rows are stale, and the next queued slot may open.
 * Only the drain is re-run, not the request — a row the host has no count
 * for must not be asked for again on every landing.
 * @returns {void}
 */
function turnCountLanded() {
  if (!PALETTE.open) return
  paintLandedTurns()
  scheduleTurnDrain()
}

/**
 * Open the next slot of turn-count peeks a beat later.
 *
 * A host that answers `sessionStats` at once would otherwise settle every
 * queued row in one synchronous stack, so opening the window on a full list
 * opened every session scope before the first frame. Deferring the next batch
 * keeps the window responsive while the counts still arrive on their own.
 * @returns {void}
 */
function scheduleTurnDrain() {
  if (PALETTE.drainTimer) return
  PALETTE.drainTimer = window.setTimeout(function () {
    PALETTE.drainTimer = 0
    if (!PALETTE.open) return
    drainTurnPeeks(turnCountLanded)
  }, 0)
}

/**
 * Paint the turn counts that just landed, without rebuilding the list.
 *
 * Opening the window asks up to one count per row, and each answer arrives
 * separately. Re-rendering the whole list for each of them was a burst of
 * DOM work and forced layouts right when the reader was already reading the
 * window, so a landing only touches its own cell. Every row is drawn with an
 * (initially empty) turn cell in a column whose width is reserved up front,
 * so a landing fills its cell in place and never shifts the row.
 * @returns {void}
 */
function paintLandedTurns() {
  if (!PALETTE.list) return
  var changed = false
  for (var i = 0; i < PALETTE.rows.length; i++) {
    var summary = PALETTE.rows[i]
    var turns = turnsOf(summary)
    if (turns === null) continue
    var text = turns + ' ' + paletteText('turnUnit')
    var cell = PALETTE.turnCells[summary.id]
    if (!cell || cell.textContent === text) continue
    cell.textContent = text
    cell.setAttribute('title', text)
    changed = true
  }
  if (!changed) return
  PALETTE.painted = paletteSignature()
  scheduleFit()
}

/** Drop every queued and in-flight turn read. */
function cancelPeeks() {
  if (PALETTE.drainTimer) {
    window.clearTimeout(PALETTE.drainTimer)
    PALETTE.drainTimer = 0
  }
  cancelTurnCounts()
}

// ---------------------------------------------------------------------
// scroll engine
// ---------------------------------------------------------------------

/**
 * Capture-phase key handler. Runs before the app's own handlers so the
 * composer never sees an intercepted key, and bails out on anything the
 * user is typing into.
 *
 * The task window is modal: while it is open it owns every keystroke, and
 * the scroll engine stays suspended.
 * @param {KeyboardEvent} ev - keydown event.
 */

/**
 * The task window: the conversation pool it was opened against, the rows it
 * is showing, the selected index, and the nodes it paints them into.
 *
 * `here` is the conversation on screen for this repaint, by id; the tag
 * column is decided from it before any row is drawn.
 */
var PALETTE = {
  open: false,
  pool: [],
  /**
   * The search views' pool: the same conversations as `pool` plus the ones
   * hidden from the plain list. Only a query reads it, so searching can reach
   * rows the filters keep off screen.
   */
  searchPool: [],
  /**
   * The attention blocks, read off the whole pool before any recency cut:
   * `mine` is what is waiting on the reader, `live` what is in flight and
   * needs nobody. Kept apart from `today` / `older` because they answer a
   * different question and are not subject to the same window or cap.
   */
  mine: [],
  live: [],
  /**
   * The browsing block: today's conversations, and everything older behind
   * the "More" seat. Kept apart so the seat knows what it is revealing and a
   * feed update can hold the depth the reader had already reached.
   */
  today: [],
  /**
   * Whether `today` holds the fallback batch rather than the last three
   * hours. The rows are the same either way; the heading is not, and a
   * heading that says "recent" over three-day-old rows is a lie the reader
   * can read off the screen.
   */
  stale: false,
  older: [],
  /** How many of `older` are currently on screen. Zero until asked for. */
  olderShown: 0,
  /** `workspace` when the host publishes workspaces, else the legacy recency layout. */
  mode: 'legacy',
  /** The fixed workspace groups of the workspace layout, each with all its rows. */
  groups: [],
  /** The host's pinned conversations, as a lookup for the pin marker. */
  pinned: Object.create(null),
  /** The workspace awaiting delete confirmation, or null. */
  deleteConfirm: null,
  /** Whether a workspace add or delete request is in flight. */
  workspaceBusy: false,
  /** The implement window's needs stage, or its closed shape. */
  requirements: closedRequirements(),
  /** The active search text, lower-cased at match time; filtering both workspaces and titles. */
  query: '',
  /**
   * Workspace accounts the reader has hidden, each valued by the content time
   * of every session it held when it was hidden. An account whose workspace
   * gains a session outside that snapshot, or whose session has content newer
   * than its snapshot today, shows again on its own.
   */
  hiddenWorkspaces: Object.create(null),
  /** The visibility store for the open window: today's list, hide records, last content day. */
  visibility: null,
  /** Which list the window draws: `today`, or the last content day (`restore`). */
  view: 'today',
  /** The header's restore / back-to-today toggle. */
  restoreButton: null,
  /** Conversations whose fork request is in flight, keyed by parent id. */
  forking: Object.create(null),
  searchInput: null,
  /** The separate configuration window over the list, or null while closed. */
  config: { open: false, host: null, panel: null, list: null, status: null, query: '', dragKey: '', dropNode: null },
  /** The tags popup over the list, or its closed shape. */
  tags: closedTags(),
  newSessionBusy: false,
  rows: [],
  /**
   * The blocks this repaint drew, in order: `{kind, label, info, count, rows}`.
   * `kind` is `workspace` in the fixed workspace layout, or `mine`, `live`,
   * `recent` and `more` in the recency fallback.
   */
  sections: [],
  /**
   * The row elements, indexed the way `index` is. Headers are not rows and
   * are not in here, which is what keeps "selection index" and "row DOM"
   * from drifting apart now that the list carries headers.
   */
  nodes: [],
  index: 0,
  /**
   * Whether the selection is standing on the "More" seat rather than on a
   * conversation.
   *
   * The seat is a heading, and headings are deliberately not rows — the row
   * index and the row DOM are parallel arrays, and letting a heading into
   * either would put every consumer of "the selected row" out of step with
   * what is on screen. So the seat is a flag beside the index instead: the
   * index keeps pointing at the last row (which is where the seat sits), and
   * this says the selection has stepped off it onto the seat. It is the one
   * exception, and it exists because the seat is the only heading with
   * something behind it to reach.
   */
  onMore: false,
  host: null,
  list: null,
  /** The headline above the list: what is waiting on the reader. */
  label: null,
  count: null,
  footer: null,
  /** The conversation on screen for this repaint, by id; '' when none. */
  here: '',
  renameInput: null,
  renaming: null,
  /**
   * The shared column tracks of the rows on screen, and the cells they were
   * fitted to. `auto` until the repaint has measured them, which is what
   * lets the tag, state, turn and time cells line up down the list.
   */
  tracks: { tags: 'auto', status: 'auto', turns: 'auto', meta: 'auto', actions: 'auto' },
  /** The template those tracks last produced, so a no-op fit writes nothing. */
  template: '',
  /** The cells of this repaint, per shared column. */
  columns: { tags: [], status: [], turns: [], meta: [], actions: [] },
  /** The live clocks of this repaint: { chip, label, since } per running row. */
  clocks: [],
  /** The "just finished" chips of this repaint, in draw order. */
  doneChips: [],
  /** The one-second tick that keeps those clocks honest. */
  clockTimer: 0,
  /** The drawn content of the last paint, so an unchanged feed update costs nothing. */
  painted: '',
  /** The row elements of the last paint, by conversation id. */
  nodesById: Object.create(null),
  /** The turn-count cells of the last paint, by conversation id. */
  turnCells: Object.create(null),
  /** The "More" heading of the last paint, so the selection can move onto it. */
  moreHeader: null,
  /** The cursor the last paint marked, so a move clears only the old mark. */
  activeIndex: 0,
  activeOnMore: false,
  /** A pending column re-fit, coalesced onto the next frame. */
  fitRaf: 0,
  /** A pending batch of turn-count peeks, started once the current one lands. */
  drainTimer: 0,
  unsubscribes: [],
}

/**
 * How often the live clocks repaint: one minute, which is the resolution
 * they now show.
 *
 * It used to be a second, and a second is the wrong resolution for the
 * question a clock on this list answers. Nobody decides what to do next from
 * the difference between 3:19 and 3:20. What a one-second tick actually did
 * was put every running conversation on screen into a visible heartbeat at
 * the same moment — which is precisely the sensation of having several
 * things in flight and a grip on none of them. A minute still says "this has
 * been going a while" and stops being a pulse.
 */
var CLOCK_INTERVAL_MS = 60 * 1000

/**
 * Chrome for the task window. A dark card reads correctly under both the
 * light and the dark shell theme, so the plugin never has to read theme
 * state to stay legible.
 */
var PALETTE_UI = {
  // The task window and its stacked dialogs read the shared window chrome in
  // theme.js; only the placement and the surface tint stay local.
  backdrop: Object.assign({}, OVERLAY.backdrop, {
    alignItems: 'flex-start',
    zIndex: '2147483000',
  }),
  panel: Object.assign({}, OVERLAY.panel, {
    marginTop: '14vh',
    background: UI_INK.base,
  }),
  header: Object.assign({}, OVERLAY.header, {
    padding: '12px 14px 12px 18px',
  }),
  headerTitle: OVERLAY.title,
  headerSummary: Object.assign({}, OVERLAY.summary, {
    marginLeft: '4px',
  }),
  headerSpacer: OVERLAY.spacer,
  list: {
    flex: '1 1 auto',
    overflowY: 'auto',
    padding: '4px 8px 8px',
  },
  tools: {
    padding: '10px 14px',
    borderBottom: '1px solid ' + UI_INK.line,
  },
  searchInput: Object.assign({}, OVERLAY.input, {
    width: '196px',
    flex: '0 0 auto',
  }),
  headerCount: {
    fontVariantNumeric: 'tabular-nums',
    fontSize: '0.86em',
    color: UI_INK.inkSoft,
    whiteSpace: 'nowrap',
  },
  headerButton: OVERLAY.iconButton,
  headerTextButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    height: '30px',
    flex: '0 0 auto',
    padding: '0 10px',
    borderRadius: '8px',
    border: '1px solid ' + UI_INK.line,
    background: UI_INK.well,
    color: UI_INK.inkSoft,
    fontSize: '0.82em',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap',
  },
  configOverlay: Object.assign({}, OVERLAY.backdrop, {
    pointerEvents: 'auto',
  }),
  configPanel: Object.assign({}, OVERLAY.panel, {
    width: 'min(440px, 90vw)',
    maxHeight: '72vh',
  }),
  requirePanel: {
    width: 'min(560px, 92vw)',
    maxHeight: '78vh',
  },
  implementPanel: {
    width: 'min(760px, 94vw)',
    height: 'min(600px, 82vh)',
    maxHeight: '82vh',
  },
  reqBody: {
    flex: '1 1 auto',
    minHeight: '0',
    display: 'flex',
  },
  reqRail: {
    flex: '0 0 auto',
    width: '200px',
    minWidth: '0',
    overflowY: 'auto',
    padding: '4px 8px 8px',
    borderRight: '1px solid ' + UI_INK.line,
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  reqMain: {
    flex: '1 1 auto',
    minWidth: '0',
    minHeight: '0',
    display: 'flex',
    flexDirection: 'column',
  },
  implementList: {
    flex: '1 1 auto',
    minHeight: '0',
    overflowY: 'auto',
    padding: '2px 10px 8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  requireLabel: {
    padding: '2px 16px 6px',
    fontSize: '0.78em',
    fontWeight: '600',
    letterSpacing: '0.03em',
    color: UI_INK.inkFaint,
    userSelect: 'none',
  },
  requireList: {
    flex: '0 1 auto',
    maxHeight: '40vh',
    overflowY: 'auto',
    padding: '2px 10px 8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  requireRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '7px 10px',
    borderRadius: '8px',
    border: '1px solid transparent',
    background: 'transparent',
    color: UI_INK.ink,
    fontSize: '0.9em',
    cursor: 'pointer',
    userSelect: 'none',
  },
  requireRowActive: OVERLAY.rowActive,
  requireRowName: {
    flex: '1 1 auto',
    minWidth: '0',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  requireRowCount: {
    flex: '0 0 auto',
    fontSize: '0.78em',
    color: UI_INK.inkFaint,
    fontVariantNumeric: 'tabular-nums',
  },
  configHeader: Object.assign({}, OVERLAY.header, {
    justifyContent: 'space-between',
    padding: '12px 16px 10px',
  }),
  configTitle: OVERLAY.title,
  configHint: {
    padding: '0 16px 10px',
    fontSize: '0.8em',
    lineHeight: '1.5',
    opacity: '0.55',
  },
  configSearchWrap: {
    padding: '0 16px 10px',
  },
  configList: {
    flex: '1 1 auto',
    overflowY: 'auto',
    padding: '4px 10px 8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  configRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 8px',
    borderRadius: '8px',
    background: UI_INK.well,
  },
  configRowDragging: {
    opacity: '0.45',
  },
  configGrip: {
    flex: '0 0 auto',
    width: '14px',
    color: UI_INK.inkGhost,
    fontSize: '0.82em',
    lineHeight: '1',
    letterSpacing: '-2px',
    cursor: 'grab',
    userSelect: 'none',
    textAlign: 'center',
  },
  configToggle: {
    flex: '0 0 auto',
    width: '20px',
    height: '20px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    borderRadius: '5px',
    border: '1px solid ' + UI_INK.edge,
    background: UI_INK.fill,
    fontSize: '0.8em',
    cursor: 'pointer',
    userSelect: 'none',
  },
  configToggleOff: {
    background: 'transparent',
    borderColor: UI_INK.lineStrong,
    color: UI_INK.inkOff,
  },
  configName: {
    flex: '1 1 auto',
    minWidth: '0',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    fontSize: '0.9em',
    opacity: '0.88',
  },
  configNameOff: {
    opacity: '0.42',
  },
  configMove: {
    flex: '0 0 auto',
    width: '24px',
    height: '24px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    borderRadius: '6px',
    border: '1px solid ' + UI_INK.lineStrong,
    background: UI_INK.well,
    color: UI_INK.ink,
    fontSize: '0.85em',
    lineHeight: '1',
    cursor: 'pointer',
    userSelect: 'none',
  },
  configMoveOff: {
    opacity: '0.25',
    cursor: 'default',
  },
  configFooter: Object.assign({}, OVERLAY.footer, {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 16px 12px',
  }),
  configStatus: {
    flex: '1 1 auto',
    minWidth: '0',
    fontSize: '0.78em',
    opacity: '0.6',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  configButton: {
    flex: '0 0 auto',
    padding: '5px 12px',
    borderRadius: '8px',
    border: '1px solid ' + UI_INK.lineStrong,
    background: UI_INK.fill,
    color: UI_INK.ink,
    fontSize: '0.84em',
    cursor: 'pointer',
    userSelect: 'none',
  },
  configButtonPrimary: {
    background: UI_INK.fill,
    borderColor: UI_INK.edge,
  },
  /** The needs popup's primary action: the one accent-coloured button. */
  reqPrimary: {
    flex: '0 0 auto',
    padding: '6px 14px',
    borderRadius: '8px',
    border: '1px solid ' + UI_INK.accent,
    background: 'transparent',
    color: UI_INK.accent,
    fontSize: '0.86em',
    fontWeight: '500',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap',
  },
  /** A quiet line of meta under the header: what the list holds. */
  reqCount: {
    flex: '1 1 auto',
    minWidth: '0',
    fontSize: '0.78em',
    color: UI_INK.inkFaint,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  /** One group's heading in the needs list ("待处理" / "已完成"). */
  reqSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 4px 2px',
    fontSize: '0.76em',
    fontWeight: '600',
    letterSpacing: '0.03em',
    color: UI_INK.inkFaint,
    userSelect: 'none',
  },
  reqRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
    padding: '8px 10px',
    borderRadius: '10px',
    background: UI_INK.well,
    cursor: 'pointer',
    border: '1px solid transparent',
  },
  reqRowActive: {
    background: UI_INK.fill,
    borderColor: UI_INK.lineStrong,
    boxShadow: 'inset 2px 0 0 ' + UI_INK.accent,
  },
  reqRowDone: {
    background: 'transparent',
    borderColor: UI_INK.lineSoft,
    cursor: 'default',
  },
  reqEditRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: '8px',
    cursor: 'default',
  },
  reqEditActions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: '8px',
  },
  reqEditPlace: {
    flex: '0 0 auto',
    fontSize: '0.8em',
    color: UI_INK.inkFaint,
    whiteSpace: 'nowrap',
    userSelect: 'none',
  },
  reqWorkspaceSelect: {
    flex: '1 1 auto',
    minWidth: '0',
    boxSizing: 'border-box',
    font: 'inherit',
    fontSize: '0.84em',
    height: '30px',
    padding: '4px 8px',
    borderRadius: '7px',
    border: '1px solid ' + UI_INK.lineStrong,
    background: UI_INK.well,
    color: UI_INK.ink,
    cursor: 'pointer',
  },
  reqCheck: {
    flex: '0 0 auto',
    width: '20px',
    height: '20px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    borderRadius: '5px',
    border: '1px solid ' + UI_INK.edge,
    background: 'transparent',
    color: UI_INK.accent,
    fontSize: '0.8em',
    cursor: 'pointer',
    userSelect: 'none',
    marginTop: '1px',
  },
  reqCheckOff: {
    background: 'transparent',
    borderColor: UI_INK.lineStrong,
    color: 'transparent',
  },
  reqDoneMark: {
    flex: '0 0 auto',
    width: '20px',
    height: '20px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    borderRadius: '5px',
    border: '1px solid ' + UI_INK.lineSoft,
    color: UI_INK.done,
    fontSize: '0.8em',
    userSelect: 'none',
    marginTop: '1px',
  },
  reqText: {
    flex: '1 1 auto',
    minWidth: '0',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    lineHeight: '1.5',
    fontSize: '0.9em',
  },
  reqTextDone: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '2',
    overflow: 'hidden',
    maxHeight: '3em',
    textDecoration: 'line-through',
    color: UI_INK.inkFaint,
  },
  reqActions: {
    flex: '0 0 auto',
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
  },
  reqAction: {
    flex: '0 0 auto',
    padding: '2px 7px',
    borderRadius: '6px',
    border: '1px solid transparent',
    background: 'transparent',
    color: UI_INK.inkSoft,
    fontSize: '0.8em',
    lineHeight: '1.5',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap',
  },
  reqJump: {
    flex: '0 0 auto',
    padding: '2px 7px',
    borderRadius: '6px',
    border: '1px solid transparent',
    background: 'transparent',
    color: UI_INK.accent,
    fontSize: '0.8em',
    lineHeight: '1.5',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap',
  },
  /** The small square remove button used by the tags manager. */
  reqDelete: {
    flex: '0 0 auto',
    width: '22px',
    height: '22px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    borderRadius: '6px',
    border: '1px solid ' + UI_INK.lineStrong,
    background: UI_INK.well,
    color: UI_INK.ink,
    fontSize: '0.85em',
    lineHeight: '1',
    cursor: 'pointer',
    userSelect: 'none',
  },
  /** The undo offer beside the footer status, shown only while it applies. */
  reqUndo: {
    flex: '0 0 auto',
    padding: '3px 9px',
    borderRadius: '6px',
    border: '1px solid ' + UI_INK.lineStrong,
    background: 'transparent',
    color: UI_INK.ink,
    fontSize: '0.8em',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap',
  },
  reqInputRow: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '8px',
    padding: '4px 16px 12px',
  },
  reqInput: Object.assign({}, OVERLAY.input, {
    flex: '1 1 auto',
    height: '32px',
    lineHeight: '20px',
    padding: '6px 10px',
    resize: 'none',
    overflowY: 'hidden',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  }),
  tagCell: {
    justifySelf: 'end',
    minWidth: '0',
    maxWidth: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  tagButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    boxSizing: 'border-box',
    maxWidth: '100%',
    overflow: 'hidden',
    padding: '2px 7px',
    borderRadius: '999px',
    border: '1px solid ' + UI_INK.line,
    background: 'transparent',
    color: UI_INK.inkSoft,
    fontSize: '0.78em',
    lineHeight: '1.5',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    userSelect: 'none',
  },
  tagChip: {
    flex: '0 0 auto',
    padding: '1px 7px',
    borderRadius: '999px',
    border: '1px solid transparent',
    fontSize: '0.78em',
    lineHeight: '1.5',
    whiteSpace: 'nowrap',
    fontWeight: '500',
  },
  tagsPanel: {
    width: 'min(540px, 92vw)',
    maxHeight: '80vh',
  },
  tagsBody: {
    flex: '1 1 auto',
    overflowY: 'auto',
    padding: '2px 16px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  tagOptions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  tagOption: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '5px 11px',
    borderRadius: '999px',
    border: '1px solid transparent',
    fontSize: '0.88em',
    lineHeight: '1.4',
    cursor: 'pointer',
    userSelect: 'none',
  },
  tagOptionOn: {
    fontWeight: '600',
  },
  tagOptionDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    background: 'currentColor',
    flex: '0 0 auto',
  },
  tagSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '10px 12px',
    borderRadius: '10px',
    background: UI_INK.well,
    border: '1px solid ' + UI_INK.lineSoft,
  },
  tagSectionTitle: {
    fontSize: '0.82em',
    color: UI_INK.inkSoft,
  },
  tagCreateRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  tagNameInput: Object.assign({}, OVERLAY.input, {
    flex: '1 1 auto',
    height: '32px',
  }),
  tagSwatches: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
  },
  tagSwatch: {
    width: '18px',
    height: '18px',
    boxSizing: 'border-box',
    borderRadius: '50%',
    border: '2px solid transparent',
    cursor: 'pointer',
    userSelect: 'none',
  },
  tagSwatchOn: {
    borderColor: UI_INK.ink,
  },
  tagManageRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '10px 12px',
    borderRadius: '10px',
    background: UI_INK.well,
    border: '1px solid ' + UI_INK.lineSoft,
  },
  tagManageLine: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  /**
   * A grid, not a row of boxes: every cell keeps its column, so the
   * right-hand cells line up down the list and the names all begin at the
   * same x. The track list itself is per-repaint (see `rowColumns`); this is
   * everything that does not move.
   */
  row: {
    display: 'grid',
    alignItems: 'center',
    gap: '10px',
    // Horizontal padding only: the vertical half is the row-spacing
    // preference, written per row in `buildRow`.
    padding: '0 8px 0 12px',
    borderRadius: '10px',
    cursor: 'pointer',
  },
  rowActive: {
    background: 'linear-gradient(90deg, rgba(196, 181, 253, 0.17), rgba(196, 181, 253, 0.035))',
    boxShadow: 'inset 2px 0 0 ' + UI_INK.accent,
  },
  /** A turn finished and nobody has opened the conversation yet. */
  rowUnread: {
    boxShadow: 'inset 0 0 0 1px ' + UI_INK.done,
  },
  /**
   * A row in the "in flight" block: the same row, told to stop asking for
   * attention.
   *
   * It stays fully legible and fully clickable — it is still a conversation
   * the reader may want to open, and hiding it behind a low contrast would
   * trade one problem for a worse one. What it gives up is weight: the
   * block is the window's background noise, and it should read as such at a
   * glance without the reader having to check the heading.
   */
  rowLive: {
    opacity: '0.62',
  },
  /**
   * A block heading: a workspace name, a legacy block name, or the "More" seat.
   *
   * It is not a row and must not read as one — no hover, no selection, no
   * pointer — so it carries no border, no radius and a weaker colour than
   * any row's text. It sits above its rows rather than beside them, which
   * is why it is not part of the row grid at all.
   *
   * It is dimmer than a row, not faint: it is the one thing that says which
   * workspace the rows under it belong to, so it has to carry that on its own.
   */
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '7px',
    padding: '15px 10px 7px',
    fontSize: '0.85em',
    letterSpacing: '0.03em',
    textTransform: 'none',
    fontWeight: '600',
    color: UI_INK.inkFaint,
    userSelect: 'none',
    whiteSpace: 'nowrap',
  },
  sectionName: {
    color: UI_INK.inkSoft,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '7px',
    minWidth: '0',
    flex: '0 1 auto',
  },
  sectionFolder: {
    flex: '0 0 auto',
    display: 'inline-flex',
    alignItems: 'center',
    lineHeight: '0',
    opacity: '0.8',
  },
  sectionTags: {
    flex: '0 1 auto',
    minWidth: '0',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    overflow: 'hidden',
  },
  sectionCount: {
    flex: '0 0 auto',
    fontVariantNumeric: 'tabular-nums',
  },
  sectionInfo: {
    flex: '0 0 auto',
    textTransform: 'none',
    letterSpacing: '0',
    color: UI_INK.inkFaint,
    fontSize: '0.96em',
    fontWeight: '400',
  },
  sectionSpacer: {
    flex: '1 1 auto',
  },
  sectionAdd: {
    flex: '0 0 auto',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '4px',
    boxSizing: 'border-box',
    height: '22px',
    marginLeft: '3px',
    padding: '0 8px',
    borderRadius: '6px',
    border: '1px solid ' + UI_INK.line,
    background: UI_INK.well,
    color: UI_INK.inkSoft,
    fontSize: '0.95em',
    fontWeight: '500',
    letterSpacing: '0',
    lineHeight: '1',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  sectionDelete: {
    flex: '0 0 auto',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    height: '22px',
    marginLeft: '3px',
    padding: '0 7px',
    borderRadius: '6px',
    border: '1px solid transparent',
    background: 'transparent',
    color: UI_INK.inkFaint,
    fontSize: '0.95em',
    fontWeight: '500',
    letterSpacing: '0',
    lineHeight: '1',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  sectionDeleteConfirm: {
    color: '#f87171',
    borderColor: 'rgba(248, 113, 113, 0.45)',
  },
  /** The "More" seat: a heading that also says how much is behind it. */
  sectionMore: {
    paddingTop: '10px',
    borderTop: '1px solid ' + UI_INK.line,
  },
  /**
   * The "More" seat with the cursor on it.
   *
   * It borrows the row selection's background because that is what it is —
   * the cursor is here — and a heading that lit up in some third colour
   * would read as a different kind of thing from every other thing the
   * cursor can stand on.
   */
  sectionActive: {
    background: UI_INK.fill,
    borderRadius: '7px',
    opacity: '0.92',
  },
  pinSuffix: {
    fontSize: '0.82em',
    color: UI_INK.accent,
    opacity: '0.85',
    whiteSpace: 'nowrap',
    marginLeft: '6px',
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    minWidth: '0',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    textAlign: 'left',
    color: UI_INK.inkSoft,
  },
  titleActive: {
    color: UI_INK.ink,
    fontWeight: '500',
  },
  /**
   * The conversation's name, inside the name cell.
   *
   * Dimmed, and deliberately so: the workspace heading is what says where a
   * row lives, and the name is what the reader reads once that has told them
   * this row is worth reading. A screen of names all at full strength is a
   * screen nobody scans. The opacity sits on this span rather than on the
   * cell around it so the pin marker beside it keeps its own weight.
   */
  nameText: {
    opacity: '0.72',
    minWidth: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  renameInput: {
    minWidth: '0',
    font: 'inherit',
    fontSize: '1em',
    padding: '2px 6px',
    borderRadius: '5px',
    border: '1px solid ' + UI_INK.edge,
    background: UI_INK.fill,
    color: UI_INK.ink,
    outline: 'none',
  },
  meta: {
    justifySelf: 'end',
    fontSize: '0.82em',
    opacity: '0.5',
    // "2 小时前" is one thought, and the column is measured off these cells:
    // see the note on `turns`.
    whiteSpace: 'nowrap',
  },
  rowActions: {
    justifySelf: 'end',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px',
  },
  rowAction: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '22px',
    height: '22px',
    padding: '0',
    borderRadius: '6px',
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    fontSize: '0.8em',
    cursor: 'pointer',
    userSelect: 'none',
    whiteSpace: 'nowrap',
    lineHeight: '1',
  },
  turns: {
    justifySelf: 'end',
    fontSize: '0.82em',
    opacity: '0.38',
    // Never wrap, for two reasons: "13 轮" on two lines reads as noise, and
    // a cell that wraps reports the wrapped width as its content width, so
    // the column it shares would be fitted to its own damage.
    whiteSpace: 'nowrap',
  },
  /**
   * The state chip, leading the row.
   *
   * It leads because it answers the question the window exists for, but it
   * must not shout the name down: the chip is a small tinted word, the name
   * is the conversation itself. Left-aligned inside its fitted track so the
   * chips all start on the same x, the way the names behind them do.
   */
  status: {
    justifySelf: 'start',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '0.82em',
    fontWeight: '500',
    padding: '2px 8px',
    borderRadius: '999px',
    whiteSpace: 'nowrap',
  },
  statusDot: {
    width: '5px',
    height: '5px',
    borderRadius: '50%',
    background: 'currentColor',
    flex: '0 0 auto',
  },
  /**
   * "Where you are", as a chip of its own beside the state.
   *
   * Violet rather than one of the state colours: those mean something —
   * running, waiting on you, just finished — and a tag that is only about
   * which row the window is pointing at must not borrow that language.
   */
  here: {
    flex: '0 0 auto',
    fontSize: '0.76em',
    padding: '1px 6px',
    borderRadius: '4px',
    whiteSpace: 'nowrap',
    color: UI_INK.accent,
    border: '1px solid rgba(196, 181, 253, 0.32)',
    background: 'rgba(196, 181, 253, 0.08)',
    lineHeight: '1.4',
  },
  statusPending: { color: UI_INK.warn, background: 'rgba(251, 191, 36, 0.14)' },
  statusRunning: { color: UI_INK.ok, background: 'rgba(74, 222, 128, 0.14)' },
  statusDone: { color: UI_INK.done, background: 'rgba(125, 211, 252, 0.14)' },
  empty: {
    padding: '18px 12px',
    opacity: '0.5',
    textAlign: 'center',
  },
  footer: Object.assign({}, OVERLAY.footer, {
    padding: '10px 16px 11px',
  }),
}

/**
 * Fit the panel to the configured size.
 *
 * The size is the configured one, capped against the viewport, so operations
 * inside the window never change its outer shape; the list scrolls instead.
 * @param {Element} panel - the card inside the backdrop.
 * @returns {void}
 */
function sizePanel(panel) {
  panel.style.width = 'min(' + settings.paletteWidth + 'px, 94vw)'
  panel.style.height = settings.paletteHeight + 'vh'
}

/**
 * How far the panel is held off the edge it is parked against.
 *
 * The shipped 14vh while the panel is short enough to leave that much, and
 * less when a taller panel would otherwise run off the bottom of the screen
 * — the margin gives way, the panel keeps the height it was asked for.
 * @returns {number} the margin in vh.
 */
function placementMargin() {
  var room = 100 - settings.paletteHeight - 2
  return Math.max(2, Math.min(14, Math.round(room)))
}

/**
 * Park the panel according to the configured position. The one place that
 * knows about screen placement, so the rest of the window stays a plain
 * vertical stack that scales with the font size.
 * @param {Element} host - the full-screen backdrop.
 * @param {Element} panel - the card inside it.
 */
function placePanel(host, panel) {
  var place = PLACES.indexOf(settings.palettePlace) >= 0 ? settings.palettePlace : DEFAULTS.palettePlace
  if (place === 'center') {
    host.style.alignItems = 'center'
    panel.style.marginTop = '0'
    panel.style.marginBottom = '0'
    return
  }
  var margin = placementMargin() + 'vh'
  if (place === 'bottom') {
    host.style.alignItems = 'flex-end'
    panel.style.marginTop = '0'
    panel.style.marginBottom = margin
    return
  }
  host.style.alignItems = 'flex-start'
  panel.style.marginTop = margin
  panel.style.marginBottom = '0'
}

/**
 * Repaint the live chips, in place.
 *
 * Only the chip's own text is touched: a clock must never rebuild the list
 * under the user's selection, and it must not disturb a half-typed rename
 * either. A chip that grows does re-fit the columns, though — the column it
 * shares has to follow the duration it is showing.
 * @returns {void}
 */
function tickClocks() {
  var clocks = PALETTE.clocks
  var now = Date.now()
  var grew = false
  for (var i = 0; i < clocks.length; i++) {
    var clock = clocks[i]
    var elapsed = elapsedText(now - clock.since)
    // The state chip stays a bare status word; the duration lives in the time
    // column. A turn inside its first minute keeps the plain relative time.
    var text = elapsed ? paletteText('elapsedFor') + ' ' + elapsed : clock.when
    if (!clock.meta || clock.meta.textContent === text) continue
    clock.meta.textContent = text
    clock.meta.setAttribute('title', text)
    grew = true
  }
  if (grew) fitColumns()
}

/**
 * Milliseconds until the next whole minute of the oldest clock given.
 *
 * Anchored on the stamps rather than on the previous tick: a timer that
 * only ever waits a full minute again would let its own lateness accumulate,
 * and a clock meant to answer "how long has this been going?" must not fall
 * behind over a long run. Asked for whichever window's clocks are on
 * screen, so both windows keep their own anchors.
 * @param {Array<object>} clocks - `{since}` entries, the window's own.
 * @returns {number} delay in milliseconds.
 */
function clockDelay(clocks) {
  var anchor = 0
  for (var i = 0; i < clocks.length; i++) {
    if (!anchor || clocks[i].since < anchor) anchor = clocks[i].since
  }
  if (!anchor) return CLOCK_INTERVAL_MS
  var phase = (Date.now() - anchor) % CLOCK_INTERVAL_MS
  return phase === 0 ? CLOCK_INTERVAL_MS : CLOCK_INTERVAL_MS - phase
}

/** Start the tick that keeps the clocks on screen honest. */
function startClock() {
  if (PALETTE.clockTimer || !PALETTE.clocks.length) return
  PALETTE.clockTimer = window.setTimeout(function () {
    PALETTE.clockTimer = 0
    if (!PALETTE.open) return
    tickClocks()
    startClock()
  }, clockDelay(PALETTE.clocks))
}

/** Stop the tick: the window closed, or nothing on screen is running. */
function stopClock() {
  if (!PALETTE.clockTimer) return
  window.clearTimeout(PALETTE.clockTimer)
  PALETTE.clockTimer = 0
}

// ---------------------------------------------------------------------
// opening pulse
// ---------------------------------------------------------------------

/**
 * The one beat the "just finished" chips get when the window opens.
 *
 * The window's whole promise is that it can tell you what changed while you
 * were away, and a finished turn is the one thing in that answer with no
 * decision attached to it — it needs to be *noticed*, not acted on. Its chip
 * is also the quietest thing on the row: a small word at the right edge,
 * beside a name, a stage and a timestamp. The pulse is what puts the eye on
 * it in the first half second, and then it is gone; nothing is left behind
 * for the reader to dismiss, and no row keeps a mark that would have to be
 * cleared later.
 *
 * It is driven by `requestAnimationFrame` rather than a CSS keyframe because
 * this window is built out of inline styles, with no stylesheet to hang an
 * animation on — the same reason the scroll engine eases by hand.
 */
var donePulse = { raf: 0, start: 0 }

/**
 * How far into the beat `progress` (0..1) is, as a 0..1 swell.
 *
 * Sine, raised to a fraction: a fast attack and a slow settle. A plain
 * symmetric hump reads as a breathing loop and the eye reads loops as
 * decoration; the quick front edge is what makes it read as "look here" and
 * the long tail is what keeps it from snapping.
 * @param {number} progress - elapsed fraction of the beat.
 * @returns {number} 0..1.
 */
function donePulseAmount(progress) {
  if (!(progress > 0 && progress < 1)) return 0
  return Math.pow(Math.sin(Math.PI * progress), 0.7)
}

/**
 * Paint the beat on every "just finished" chip on screen.
 *
 * Zero clears the two properties back to what the chip wears at rest, so the
 * same call ends the beat and puts the row back — there is no second place
 * that could leave a scaled chip behind.
 * @param {number} amount - 0..1 from `donePulseAmount`.
 * @returns {void}
 */
function paintDonePulse(amount) {
  var chips = PALETTE.doneChips
  if (!chips || !chips.length) return
  var scale = amount ? 'scale(' + (1 + 0.14 * amount).toFixed(3) + ')' : ''
  var ring = amount
    ? '0 0 0 ' + (2 * amount).toFixed(2) + 'px rgba(125, 211, 252, ' + (0.5 * amount).toFixed(3) + ')'
    : ''
  for (var i = 0; i < chips.length; i++) {
    var chip = chips[i]
    if (!chip || !chip.style) continue
    chip.style.transform = scale
    chip.style.boxShadow = ring
  }
}

/** One frame of the beat; schedules the next, or puts the chips back. */
function tickDonePulse() {
  donePulse.raf = 0
  if (!PALETTE.open || !PALETTE.doneChips.length) {
    stopDonePulse()
    return
  }
  var progress = (Date.now() - donePulse.start) / DONE_PULSE_MS
  if (progress >= 1) {
    stopDonePulse()
    return
  }
  paintDonePulse(donePulseAmount(progress))
  donePulse.raf = window.requestAnimationFrame(tickDonePulse)
}

/**
 * Start the beat, unless there is nothing to point at or the OS asked for
 * less motion.
 *
 * Reduced motion does not get a cheaper animation — it gets none. A pulse is
 * decoration on top of a fact the chip already states in words, so dropping
 * it costs the reader nothing.
 * @returns {void}
 */
function startDonePulse() {
  stopDonePulse()
  if (reducedMotion() || !PALETTE.doneChips.length) return
  donePulse.start = Date.now()
  donePulse.raf = window.requestAnimationFrame(tickDonePulse)
}

/** Cancel the beat and put every chip it touched back. */
function stopDonePulse() {
  if (donePulse.raf) {
    window.cancelAnimationFrame(donePulse.raf)
    donePulse.raf = 0
  }
  donePulse.start = 0
  paintDonePulse(0)
}

/**
 * Coarse "how long ago" for a row. Deliberately four buckets, so a list
 * does not fill up with minute-level noise.
 * @param {unknown} ts - epoch milliseconds.
 * @returns {string} a short label, empty when the stamp is unknown.
 */
function relativeTime(ts) {
  var value = Number(ts) || 0
  if (!value) return ''
  var seconds = Math.round((Date.now() - value) / 1000)
  if (seconds < 60) return paletteText('justNow')
  if (seconds < 3600) return Math.round(seconds / 60) + paletteText('minutesAgo')
  if (seconds < 86400) return Math.round(seconds / 3600) + paletteText('hoursAgo')
  return Math.round(seconds / 86400) + paletteText('daysAgo')
}

/** Footer hint, rebuilt from the live bindings and the current depth. */
function paletteHint() {
  // Every key that goes to the selected conversation, in the order a hand
  // reaches for them: the one that opened the window, the switch key, then
  // the standing Enter alias. Enter is always there, so rebinding the switch
  // seat never takes it away.
  var keys = []
  var seats = [settings.paletteKey, settings.paletteEnterKey, 'Enter']
  for (var i = 0; i < seats.length; i++) {
    if (seats[i] && keys.indexOf(seats[i]) < 0) keys.push(seats[i])
  }
  var base =
    settings.paletteUpKey +
    '/' +
    settings.paletteDownKey +
    ' ' +
    paletteText('navigate') +
    ' · ' +
    settings.paletteRenameKey +
    ' ' +
    paletteText('rename') +
    ' · ' +
    settings.paletteStageKey +
    ' ' +
    paletteText('hintStageShort') +
    ' · ' +
    settings.paletteArchiveKey +
    ' ' +
    paletteText('archive') +
    ' · ' +
    settings.palettePinKey +
    ' ' +
    paletteText('pinned') +
    ' · ' +
    (settings.paletteSearchKey === ' ' ? 'Space' : settings.paletteSearchKey + '/Space') +
    ' ' +
    paletteText('search') +
    ' · ' +
    settings.paletteNewKey +
    ' ' +
    paletteText('newSession') +
    ' · ' +
    settings.paletteConfigKey +
    ' ' +
    paletteText('hintConfigShort') +
    ' · ' +
    keys.join('/') +
    ' ' +
    paletteText('select') +
    ' · Esc ' +
    paletteText('close')
  // "More" is offered only while there is something behind it, so the hint
  // never points at a thing that would do nothing. It is a place the cursor
  // can reach, so the hint says how, not just that it exists.
  if (moreReachable()) {
    base += ' · ' + settings.paletteDownKey + ' ' + paletteText('moreHint')
  }
  return base
}

/**
 * The one line above the list: what is on the reader's plate right now.
 *
 * It is a sentence rather than a count, and the case it exists for is the
 * quiet one. A window whose header can only ever report a number of
 * conversations gives the reader something to worry about even when there is
 * nothing to do; one that can say "nothing needs you" is a window they can
 * close and forget. That sentence is the whole reason this line is not just
 * the total.
 *
 * The quiet wording claims only what it can see. It used to read "all
 * running — nothing needs you", which was a lie in the one case it is used:
 * this branch is reached when nothing is running *and* nothing is waiting.
 * A header is the last place to put a cheerful sentence that is not true.
 * @returns {string} the headline.
 */
function paletteHeadline() {
  var mine = PALETTE.mine.length
  var live = PALETTE.live.length
  if (!mine && !live) return paletteText('headQuiet')
  var parts = []
  if (mine) parts.push(mine + ' ' + paletteText('headMine'))
  if (live) parts.push(live + ' ' + paletteText('headLive'))
  return parts.join(' · ')
}

/**
 * Where the selection opens: the first thing waiting on the reader, else
 * where they already are.
 *
 * The attention block leads the list, so its rows are at the front and "the
 * first owed row" is simply the first one whose block is not the browsing
 * one. Reading it off the blocks rather than off the status again keeps this
 * in step with what was actually drawn.
 *
 * The value is in what happens after a switch. Acting on a row takes it out
 * of the block — the run settles, the approval is given — so the next press
 * of the open key lands on the next thing owed rather than on the row just
 * dealt with. That is the whole gesture this window is for, and it needs no
 * key, no bookmark and nothing remembered.
 * @param {Array<object>} rows - the rows on screen.
 * @returns {number} the index to select.
 */
function firstOwedIndex(rows) {
  var owed = Object.create(null)
  for (var i = 0; i < PALETTE.mine.length; i++) owed[PALETTE.mine[i].id] = true
  for (var r = 0; r < rows.length; r++) {
    if (owed[rows[r].id]) return r
  }
  return hereIndex(rows)
}

/**
 * Split the pool into the attention blocks and the browsing blocks.
 *
 * The attention blocks are read off the **whole pool**, before the recency
 * window is applied, and that is not a detail. A conversation that has been
 * parked on an approval since yesterday is exactly the one the reader most
 * needs to see, and a window that only ever looked at the last twelve hours
 * would file it under "More" — hiding the oldest debt behind the newest
 * chatter. Nothing that is waiting on the reader may be hidden behind a
 * press.
 *
 * A row appears in exactly one block. The attention blocks take their rows
 * out of the browsing blocks rather than repeating them, for two reasons: a
 * list that shows the same conversation twice cannot be counted, and the
 * browsing block has a cap (`PALETTE_LIMIT`) that a conversation already
 * pinned to the top should not be spending.
 *
 * Inside `mine` the order is how long the reader has owed an answer, longest
 * first — the row that has been waiting on them since yesterday outranks the
 * one that just asked. A stamp this plugin never saw (a turn already parked
 * when the page loaded) falls back to when the conversation was last
 * touched, which is the honest lower bound on how long it has been sitting
 * there; inventing a start for it is what `RUNS` refuses to do elsewhere.
 * `live` keeps the pool's own order, because there is nothing to rank.
 *
 * The recency window is measured on the **whole pool**, attention blocks
 * included, even though their rows are taken out of the browsing blocks
 * before the window is applied. Two different questions, two different
 * scopes: "is anything waiting on me" is asked of everything, and "has
 * anything moved in the last three hours" is asked of everything too. Asking
 * the second of what is left after the first has already taken its rows out
 * makes the window blind to the one thing that is definitely recent — the
 * run the reader is watching — and on a busy afternoon it then reads as a
 * quiet one.
 * @param {Array<object>} pool - candidates, grouped by folder, newest first.
 * @returns {{mine: Array<object>, live: Array<object>, today: Array<object>, older: Array<object>, stale: boolean}} the blocks, and whether `today` is the fallback batch rather than the window's own rows.
 */
function paletteBlocks(pool) {
  var cutoff = Date.now() - PALETTE_WINDOW_MS
  var here = currentSession()
  var hereId = here ? here.id : ''
  var mine = []
  var live = []
  var rest = []
  for (var a = 0; a < pool.length; a++) {
    var block = attentionOf(pool[a])
    if (block === 'mine') mine.push(pool[a])
    else if (block === 'live') live.push(pool[a])
    else rest.push(pool[a])
  }
  // Oldest debt first. The stamp is the one this plugin watched begin, else
  // the last time the conversation moved, else nothing — and a row with no
  // stamp at all sorts last rather than first, so an unknown age is never
  // dressed up as the most urgent thing on the list.
  mine.sort(function (x, y) {
    var gap = waitedSince(x) - waitedSince(y)
    if (gap) return gap
    return x.id < y.id ? -1 : x.id > y.id ? 1 : 0
  })

  var fresh = Object.create(null)
  var freshCount = 0
  // The whole pool is read, attention blocks included — and that is the
  // point, not an oversight. The attention blocks were already taken out of
  // `rest` above, so counting freshness on `rest` alone says "nothing has
  // happened for three hours" whenever the only thing that has happened is
  // the run the reader is watching. That turned the window into a history
  // list under a heading that says "recent": the fallback below fired on a
  // day that was anything but quiet.
  for (var i = 0; i < pool.length; i++) {
    var localAt = PALETTE.visibility ? Number(PALETTE.visibility.activity[pool[i].id]) || 0 : 0
    if ((Number(pool[i].updatedAt) || 0) < cutoff && localAt < cutoff) continue
    fresh[pool[i].id] = true
    freshCount++
  }
  // A pool with nothing recent in it falls back to the first batch, so the
  // window is never a dead end on a quiet day. What it must not do is
  // pretend: these rows are history, so the block they land in is named for
  // what it holds (`stale`), not for a three-hour window it never had.
  var stale = false
  if (!freshCount) {
    stale = true
    for (var b = 0; b < rest.length && b < PALETTE_LIMIT; b++) {
      fresh[rest[b].id] = true
    }
  }
  // "Where I am" belongs in the browsing block even when the window would
  // have left it out: it is the one row this window must never make you hunt
  // for. It has no pull-in to do when an attention block already holds it.
  if (hereId && rest.length && !fresh[hereId]) fresh[hereId] = true
  var today = []
  var older = []
  // One pass over what is left, so both blocks keep the pool's own order and
  // the folders stay contiguous in each of them. Today is capped like any
  // other batch — a block that grows with how busy the day was is a window
  // whose length depends on the calendar — and the conversation on screen
  // is never the row the cap drops.
  for (var p = 0; p < rest.length; p++) {
    var row = rest[p]
    if (fresh[row.id] && (today.length < PALETTE_LIMIT || row.id === hereId)) today.push(row)
    else older.push(row)
  }
  return { mine: mine, live: live, today: today, older: older, stale: stale && today.length > 0 }
}

/**
 * How long a conversation has been waiting on the reader, as a stamp.
 *
 * Lower is longer. Zero means "no idea", which sorts to the end: the caller
 * compares these directly, so an unknown age must not read as the beginning
 * of time and jump the queue.
 * @param {object} summary - session summary.
 * @returns {number} epoch milliseconds, or 0 when nothing is known.
 */
function waitedSince(summary) {
  var since = runSince(summary.id)
  if (since) return since
  var touched = Number(summary.updatedAt) || 0
  return touched || Number.MAX_SAFE_INTEGER
}

/**
 * Reveal one more batch of older conversations.
 *
 * The seat is reached by a press or by walking onto it with the movement
 * keys; either way this adds one batch and leaves the cursor where it was.
 * A reader standing on the seat stays on it, which is what makes repeated
 * presses keep digging — the seat slides down the list in front of the rows
 * it just revealed, so the cursor is still on "more" and still says how much
 * is left. A reader who pressed it with the pointer, from a row, keeps that
 * row: the list grew underneath and their row did not move.
 * @returns {boolean} whether anything was added.
 */
function revealMore() {
  if (PALETTE.olderShown >= PALETTE.older.length) return false
  PALETTE.olderShown = Math.min(PALETTE.older.length, PALETTE.olderShown + PALETTE_STEP)
  rebuildRows()
  // The seat slid down in front of the rows it revealed, so a cursor that
  // was on it is on it still — but the index has to follow, or it would be
  // left pointing at whichever row now happens to sit at the old number.
  // When that batch was the last one the seat stops being a place at all,
  // and the cursor lands on the first row it revealed rather than on a seat
  // that is no longer there to stand on.
  if (PALETTE.onMore) {
    PALETTE.index = moreSeatAt()
    if (!moreReachable()) PALETTE.onMore = false
  }
  // Nothing else would repaint, and rows that are loaded but not drawn are
  // rows nobody can see.
  renderPalette()
  requestTurns()
  return true
}

/**
 * The rows one workspace shows: today's shown conversations plus the one on
 * screen unless hidden, or the last content day's list while the restore view
 * is up. Order stays the workspace's fixed order; older history is reached
 * through search rather than this list.
 * @param {object} group - one workspace group.
 * @returns {Array<object>} visible rows in display order.
 */
function workspaceVisibleRows(group) {
  var allRows = group.rows
  if (!allRows.length) return []
  var st = PALETTE.visibility || readVisibility()
  var wanted = PALETTE.view === 'restore' ? idSet(prevIds(st)) : null
  var hereId = hereIdNow()
  var out = []
  for (var r = 0; r < allRows.length; r++) {
    if (rowInView(allRows[r], st, hereId, wanted)) out.push(allRows[r])
  }
  return out
}

/**
 * Build an id lookup set.
 * @param {Array<string>} ids - ids to include.
 * @returns {object} id -> true.
 */
function idSet(ids) {
  var set = Object.create(null)
  for (var i = 0; i < ids.length; i++) set[ids[i]] = true
  return set
}

/**
 * Whether one conversation belongs in the current view: restore shows the
 * previous content day's ids, today shows today's shown rows plus the
 * conversation on screen; hidden rows are out of both.
 * @param {object} row - session summary.
 * @param {object} st - the visibility store.
 * @param {string} hereId - the conversation on screen, or ''.
 * @param {object|null} wanted - restore id set, or null for today's view.
 * @returns {boolean} whether the row is in the view.
 */
function rowInView(row, st, hereId, wanted) {
  if (visibilityHidden(st, row.id)) return false
  if (wanted) return !!wanted[row.id]
  return visibilityShown(st, row.id) || row.id === hereId
}

/**
 * What a workspace heading says about the work inside it: waiting first,
 * then in flight, read from the rows it is actually showing.
 * @param {Array<object>} rows - the rows on screen for the workspace.
 * @returns {string} the heading's status note, or '' when quiet.
 */
function workspaceAttentionInfo(rows) {
  var mine = 0
  var live = 0
  for (var i = 0; i < rows.length; i++) {
    var block = attentionOf(rows[i])
    if (block === 'mine') mine++
    else if (block === 'live') live++
  }
  var parts = []
  if (mine) parts.push(mine + ' ' + paletteText('headMine'))
  if (live) parts.push(live + ' ' + paletteText('headLive'))
  return parts.join(' · ')
}

/**
 * The movable workspace group a conversation belongs to, or null.
 * @param {string} id - session id.
 * @returns {object|null} the group.
 */
function workspaceGroupOfRow(id) {
  for (var g = 0; g < PALETTE.groups.length; g++) {
    var group = PALETTE.groups[g]
    if (!group.key) continue
    for (var r = 0; r < group.rows.length; r++) {
      if (group.rows[r].id === id) return group
    }
  }
  return null
}

/** Read the persisted workspace visibility filter. */
function readHiddenWorkspaces() {
  var map = Object.create(null)
  try {
    var raw = window.localStorage.getItem(SESSION_FILTER_KEY)
    var parsed = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === 'object') {
      for (var key in parsed) {
        if (!Object.prototype.hasOwnProperty.call(parsed, key)) continue
        var value = parsed[key]
        var held = Object.create(null)
        if (Array.isArray(value)) {
          for (var i = 0; i < value.length; i++) {
            if (typeof value[i] === 'string' && value[i]) held[value[i]] = 0
          }
        } else if (value && typeof value === 'object') {
          for (var id in value) {
            if (!Object.prototype.hasOwnProperty.call(value, id) || !id) continue
            held[id] = Number(value[id]) || 0
          }
        } else {
          continue
        }
        map[key] = held
      }
    }
  } catch (error) {
    /* an unreadable store means no filter */
  }
  return map
}

/** Persist the workspace visibility filter. */
function persistHiddenWorkspaces() {
  try {
    window.localStorage.setItem(SESSION_FILTER_KEY, JSON.stringify(PALETTE.hiddenWorkspaces))
  } catch (error) {
    console.warn('[dsh-vim] could not persist the workspace filter', error)
  }
}

/** Whether one workspace group is hidden by the reader's filter. */
function workspaceHidden(group) {
  if (!group || !group.account) return false
  var held = PALETTE.hiddenWorkspaces[group.account]
  if (!held) return false
  var st = PALETTE.visibility || readVisibility()
  var items = st && st.items ? st.items : null
  var rows = Array.isArray(group.rows) ? group.rows : []
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r]
    if (!row || !row.id) continue
    var known = Object.prototype.hasOwnProperty.call(held, row.id)
    var item = items ? items[row.id] : null
    var fresh = item && Number(item.contentAt) > (Number(held[row.id]) || 0)
    if (!known || fresh) {
      delete PALETTE.hiddenWorkspaces[group.account]
      persistHiddenWorkspaces()
      return false
    }
  }
  return true
}

/**
 * The snapshot a workspace hide remembers: every session it holds now, mapped
 * to its content time at the moment of hiding.
 * @param {object} group - one workspace group.
 * @returns {object} session id -> content time.
 */
function hiddenWorkspaceSnapshot(group) {
  var held = Object.create(null)
  var rows = group && Array.isArray(group.rows) ? group.rows : []
  var st = PALETTE.visibility || readVisibility()
  for (var i = 0; i < rows.length; i++) {
    if (!rows[i] || !rows[i].id) continue
    held[rows[i].id] = contentAtOf(rows[i], st)
  }
  return held
}

/** The id of the conversation currently on screen, or ''. */
function hereIdNow() {
  var here = currentSession()
  return here ? here.id : ''
}

/**
 * Whether search can reach one conversation: hidden rows and older history
 * stay searchable, while a blank placeholder only when today's list holds it
 * or it is the conversation on screen.
 * @param {object} row - session summary.
 * @param {object} st - the visibility store.
 * @returns {boolean} whether the row may be searched.
 */
function rowSearchable(row, st) {
  if (!row.blank) return true
  if (row.id === hereIdNow()) return true
  return !!st.items[row.id]
}

/**
 * Whether one row enters the recency fallback's pool: hidden rows leave, and
 * a blank row shows only while today's list holds it or it is on screen.
 * @param {object} row - session summary.
 * @param {object} st - the visibility store.
 * @returns {boolean} whether the row is offered to the fallback.
 */
function rowVisibleLegacy(row, st) {
  if (visibilityHidden(st, row.id)) return false
  if (!row.blank) return true
  return visibilityShown(st, row.id) || row.id === hereIdNow()
}

/** Hide one conversation from the list until it has new content. */
function hideSessionRow(row) {
  if (!row || !row.id) return false
  var st = PALETTE.visibility || readVisibility()
  hideInVisibility(st, row, Date.now())
  PALETTE.visibility = st
  refreshPalette()
  return true
}

/** Record local activity on one conversation so it counts as today's content. */
function touchSessionActivity(id) {
  if (!id) return
  var st = PALETTE.visibility || readVisibility()
  touchVisibilityActivity(st, id, Date.now())
  PALETTE.visibility = st
}

/**
 * Rebuild the pool, the search pool and the workspace groups from the feed
 * and the visibility store; answers the attention blocks of the shown pool.
 * @returns {{grouped: boolean, blocks: object}} blocks for the drawn subset.
 */
function refreshVisibilityPools() {
  var raw = conversationPool(true)
  var st = syncVisibility(raw, Date.now())
  PALETTE.visibility = st
  var searchPool = []
  for (var i = 0; i < raw.length; i++) {
    if (rowSearchable(raw[i], st)) searchPool.push(raw[i])
  }
  PALETTE.searchPool = searchPool
  var grouped = workspaceGroups(searchPool)
  var pool = []
  if (grouped) {
    PALETTE.mode = 'workspace'
    PALETTE.groups = grouped
    var wanted = PALETTE.view === 'restore' ? idSet(prevIds(st)) : null
    var hereId = hereIdNow()
    for (var w = 0; w < searchPool.length; w++) {
      if (rowInView(searchPool[w], st, hereId, wanted)) pool.push(searchPool[w])
    }
  } else {
    PALETTE.mode = 'legacy'
    PALETTE.groups = []
    for (var l = 0; l < searchPool.length; l++) {
      if (rowVisibleLegacy(searchPool[l], st)) pool.push(searchPool[l])
    }
  }
  PALETTE.pool = pool
  return { grouped: !!grouped, blocks: paletteBlocks(pool) }
}

/** The lower-cased search needle, or '' when the search box is empty. */
function paletteQuery() {
  return String(PALETTE.query || '').trim().toLowerCase()
}

/** Whether a conversation's title matches the search needle. */
function titleMatches(row, needle) {
  return String(row.displayTitle || '').toLowerCase().indexOf(needle) >= 0
}

/** Move the caret into the search box. */
function focusPaletteSearch() {
  if (PALETTE.searchInput && typeof PALETTE.searchInput.focus === 'function') {
    PALETTE.searchInput.focus()
  }
}

/** Clear the search text and restore the full list. */
function clearPaletteQuery() {
  PALETTE.query = ''
  if (PALETTE.searchInput) PALETTE.searchInput.value = ''
  refreshViewHoldingSelection()
}

/**
 * Rebuild the rows after a view-only change (search or filter), keeping the
 * cursor on the same conversation when it is still visible.
 * @returns {void}
 */
function refreshViewHoldingSelection() {
  if (!PALETTE.open) return
  var current = selectedRow()
  var id = current ? current.id : null
  rebuildRows()
  PALETTE.onMore = false
  var index = 0
  if (id) {
    for (var i = 0; i < PALETTE.rows.length; i++) {
      if (PALETTE.rows[i].id === id) {
        index = i
        break
      }
    }
  }
  PALETTE.index = PALETTE.rows.length ? Math.min(index, PALETTE.rows.length - 1) : 0
  renderPalette()
}

/** Toggle one workspace between shown and hidden, and re-filter. */
function toggleWorkspaceFilter(group) {
  if (!group || !group.account) return false
  if (PALETTE.hiddenWorkspaces[group.account]) delete PALETTE.hiddenWorkspaces[group.account]
  else PALETTE.hiddenWorkspaces[group.account] = hiddenWorkspaceSnapshot(group)
  persistHiddenWorkspaces()
  refreshViewHoldingSelection()
  renderConfig()
  return true
}

/** The workspaces the configuration window lists, in their host order. */
function configurableWorkspaces() {
  var movable = []
  for (var i = 0; i < PALETTE.groups.length; i++) {
    var group = PALETTE.groups[i]
    if (!group.account) continue
    movable.push(group)
  }
  return movable
}

/** The lower-cased configuration search needle, or '' when empty. */
function configQuery() {
  return String(PALETTE.config.query || '').trim().toLowerCase()
}

/** The configuration rows matching the current search, in host order. */
function configMatchedWorkspaces() {
  var all = configurableWorkspaces()
  var needle = configQuery()
  if (!needle) return all
  return all.filter(function (group) {
    return String(group.label || '').toLowerCase().indexOf(needle) >= 0
  })
}

/**
 * Check or uncheck every workspace row the configuration window currently
 * lists, so a search narrows what Select all / Clear applies to.
 * @param {boolean} show - true checks (shows), false clears (hides).
 * @returns {boolean} whether anything changed.
 */
function setConfigVisibility(show) {
  var targets = configMatchedWorkspaces()
  if (!targets.length) return false
  var changed = false
  for (var i = 0; i < targets.length; i++) {
    var account = targets[i].account
    var hidden = !!PALETTE.hiddenWorkspaces[account]
    if (show && hidden) {
      delete PALETTE.hiddenWorkspaces[account]
      changed = true
    } else if (!show && !hidden) {
      PALETTE.hiddenWorkspaces[account] = hiddenWorkspaceSnapshot(targets[i])
      changed = true
    }
  }
  if (!changed) return false
  persistHiddenWorkspaces()
  refreshViewHoldingSelection()
  renderConfig()
  return true
}

/** One bordered square button of the configuration window. */
function buildConfigMove(group, at, count, delta) {
  var button = document.createElement('span')
  Object.assign(button.style, PALETTE_UI.configMove)
  var enabled = delta < 0 ? at > 0 : at < count - 1
  if (!enabled) Object.assign(button.style, PALETTE_UI.configMoveOff)
  button.textContent = delta < 0 ? '↑' : '↓'
  var label = paletteText(delta < 0 ? 'workspaceMoveUp' : 'workspaceMoveDown')
  button.setAttribute('data-role', delta < 0 ? 'config-up' : 'config-down')
  button.setAttribute('title', label)
  button.setAttribute('aria-label', label)
  if (enabled) {
    button.addEventListener('mousedown', function (ev) {
      ev.preventDefault()
      ev.stopPropagation()
      moveWorkspaceByKey(group.key, delta)
    })
  }
  return button
}

/** Redraw the configuration window's workspace list. */
function renderConfig() {
  var cfg = PALETTE.config
  if (!cfg || !cfg.open || !cfg.list) return
  cfg.dropNode = null
  cfg.list.textContent = ''
  var all = configurableWorkspaces()
  var groups = configMatchedWorkspaces()
  if (!all.length || !groups.length) {
    var empty = document.createElement('div')
    Object.assign(empty.style, PALETTE_UI.empty)
    empty.textContent = paletteText(all.length ? 'configNoMatch' : 'configEmpty')
    cfg.list.appendChild(empty)
    return
  }
  for (var i = 0; i < groups.length; i++) {
    ;(function (group, at) {
      var hidden = workspaceHidden(group)
      var row = document.createElement('div')
      Object.assign(row.style, PALETTE_UI.configRow)
      row.setAttribute('data-role', 'config-row')
      row.setAttribute('data-workspace-id', group.key)
      if (cfg.dragKey === group.key) Object.assign(row.style, PALETTE_UI.configRowDragging)
      var toggle = document.createElement('span')
      Object.assign(toggle.style, PALETTE_UI.configToggle)
      if (hidden) Object.assign(toggle.style, PALETTE_UI.configToggleOff)
      toggle.textContent = hidden ? '' : '✓'
      toggle.setAttribute('data-role', 'config-toggle')
      toggle.setAttribute('aria-pressed', hidden ? 'false' : 'true')
      toggle.setAttribute('title', paletteText(hidden ? 'configShow' : 'configHide'))
      toggle.addEventListener('mousedown', function (ev) {
        ev.preventDefault()
        ev.stopPropagation()
        toggleWorkspaceFilter(group)
      })
      var name = document.createElement('span')
      Object.assign(name.style, PALETTE_UI.configName)
      if (hidden) Object.assign(name.style, PALETTE_UI.configNameOff)
      name.textContent = group.label
      name.setAttribute('title', group.label)
      row.appendChild(toggle)
      if (group.key) {
        var grip = document.createElement('span')
        Object.assign(grip.style, PALETTE_UI.configGrip)
        grip.textContent = '⋮⋮'
        grip.setAttribute('title', paletteText('configDragHint'))
        grip.setAttribute('aria-hidden', 'true')
        row.appendChild(grip)
      }
      row.appendChild(name)
      if (group.key) {
        row.setAttribute('draggable', 'true')
        row.style.cursor = 'grab'
        wireConfigDrag(row, group)
        row.appendChild(buildConfigMove(group, all.indexOf(group), all.length, -1))
        row.appendChild(buildConfigMove(group, all.indexOf(group), all.length, 1))
      }
      cfg.list.appendChild(row)
    })(groups[i], i)
  }
}

/** Put a transient sentence in the configuration window's status line. */
function setConfigStatus(text) {
  if (PALETTE.config.open && PALETTE.config.status) PALETTE.config.status.textContent = text
}

/** Clear the insertion marker drawn while a configuration row is dragged. */
function clearConfigDropMark() {
  var cfg = PALETTE.config
  if (cfg.dropNode) {
    cfg.dropNode.style.boxShadow = ''
    cfg.dropNode.removeAttribute('data-drop')
  }
  cfg.dropNode = null
}

/** Mark one configuration row as the place the dragged row will land. */
function markConfigDrop(row, after) {
  var cfg = PALETTE.config
  if (cfg.dropNode && cfg.dropNode !== row) {
    cfg.dropNode.style.boxShadow = ''
    cfg.dropNode.removeAttribute('data-drop')
  }
  cfg.dropNode = row
  row.setAttribute('data-drop', after ? 'after' : 'before')
  row.style.boxShadow = after
    ? 'inset 0 -2px 0 rgba(196, 181, 253, 0.75)'
    : 'inset 0 2px 0 rgba(196, 181, 253, 0.75)'
}

/**
 * Wire pointer drag reordering onto one configuration row.
 *
 * A drop moves the dragged workspace straight to the spot the pointer showed
 * (before or after the row under it), so any distance is one gesture instead
 * of a run of up/down presses.
 * @param {Element} row - the configuration row element.
 * @param {object} group - the workspace group it stands for.
 * @returns {void}
 */
function wireConfigDrag(row, group) {
  row.addEventListener('dragstart', function (ev) {
    PALETTE.config.dragKey = group.key
    Object.assign(row.style, PALETTE_UI.configRowDragging)
    if (ev.dataTransfer) {
      try {
        ev.dataTransfer.effectAllowed = 'move'
        ev.dataTransfer.setData('text/plain', group.key)
      } catch (error) {
        /* a host that refuses the transfer still gets the in-memory key */
      }
    }
  })
  row.addEventListener('dragend', function () {
    PALETTE.config.dragKey = ''
    clearConfigDropMark()
    renderConfig()
  })
  row.addEventListener('dragover', function (ev) {
    var dragKey = PALETTE.config.dragKey
    if (!dragKey || dragKey === group.key) return
    if (typeof ev.preventDefault === 'function') ev.preventDefault()
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move'
    var rect = typeof row.getBoundingClientRect === 'function'
      ? row.getBoundingClientRect()
      : { top: 0, height: 0 }
    var after = Number(ev.clientY) > rect.top + rect.height / 2
    markConfigDrop(row, after)
  })
  row.addEventListener('drop', function (ev) {
    var dragKey = PALETTE.config.dragKey
    if (!dragKey || dragKey === group.key) return
    if (typeof ev.preventDefault === 'function') ev.preventDefault()
    if (typeof ev.stopPropagation === 'function') ev.stopPropagation()
    var rect = typeof row.getBoundingClientRect === 'function'
      ? row.getBoundingClientRect()
      : { top: 0, height: 0 }
    var after = Number(ev.clientY) > rect.top + rect.height / 2
    PALETTE.config.dragKey = ''
    clearConfigDropMark()
    dropConfigWorkspace(dragKey, group.key, after)
    renderConfig()
  })
}

/**
 * Move a workspace to the position a drop picked, using one host call.
 * @param {string} dragKey - the workspace being dragged.
 * @param {string} targetKey - the row it was dropped on.
 * @param {boolean} after - true to land below the target row.
 * @returns {boolean} whether a move was requested.
 */
function dropConfigWorkspace(dragKey, targetKey, after) {
  var keys = []
  for (var i = 0; i < PALETTE.groups.length; i++) {
    if (PALETTE.groups[i].key) keys.push(PALETTE.groups[i].key)
  }
  if (keys.indexOf(dragKey) < 0 || keys.indexOf(targetKey) < 0 || dragKey === targetKey) return false
  var without = keys.filter(function (key) {
    return key !== dragKey
  })
  without.splice(without.indexOf(targetKey) + (after ? 1 : 0), 0, dragKey)
  if (without.join('\u0001') === keys.join('\u0001')) return false
  var at = without.indexOf(dragKey)
  var beforeId = at < without.length - 1 ? without[at + 1] : undefined
  return requestWorkspaceMove(dragKey, beforeId)
}

/** Open the separate configuration window over the task window. */
function openPaletteConfig() {
  if (!PALETTE.open || PALETTE.config.open) return false
  if (PALETTE.mode !== 'workspace' || !PALETTE.host) return false
  if (PALETTE.searchInput && typeof PALETTE.searchInput.blur === 'function') PALETTE.searchInput.blur()
  var overlay = document.createElement('div')
  Object.assign(overlay.style, PALETTE_UI.configOverlay)
  overlay.setAttribute('data-role', 'palette-config')
  overlay.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    if (ev.target === overlay) closePaletteConfig()
  })
  var panel = document.createElement('div')
  Object.assign(panel.style, PALETTE_UI.configPanel)
  panel.className = 'dshv-window'
  panel.style.fontSize = (settings.paletteFont + 1) + 'px'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', paletteText('configTitle'))
  panel.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  var header = document.createElement('div')
  Object.assign(header.style, PALETTE_UI.configHeader)
  var title = document.createElement('span')
  Object.assign(title.style, PALETTE_UI.configTitle)
  title.textContent = paletteText('configTitle')
  var close = document.createElement('span')
  Object.assign(close.style, PALETTE_UI.headerButton)
  close.style.marginLeft = '0'
  close.textContent = '×'
  close.setAttribute('data-role', 'config-close')
  close.setAttribute('title', paletteText('configClose'))
  close.setAttribute('aria-label', paletteText('configClose'))
  close.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    closePaletteConfig()
  })
  header.appendChild(title)
  header.appendChild(close)
  var hint = document.createElement('div')
  Object.assign(hint.style, PALETTE_UI.configHint)
  hint.textContent = paletteText('configHint')
  var searchWrap = document.createElement('div')
  Object.assign(searchWrap.style, PALETTE_UI.configSearchWrap)
  var search = document.createElement('input')
  search.type = 'text'
  Object.assign(search.style, PALETTE_UI.searchInput)
  search.style.fontSize = '0.9em'
  search.style.padding = '6px 10px'
  search.setAttribute('placeholder', paletteText('configSearchPlaceholder'))
  search.setAttribute('aria-label', paletteText('configSearchPlaceholder'))
  search.setAttribute('data-role', 'config-search')
  search.value = ''
  search.addEventListener('input', function () {
    PALETTE.config.query = String(search.value || '')
    renderConfig()
  })
  search.addEventListener('keydown', function (ev) {
    ev.stopPropagation()
    if (ev.key === 'Escape') {
      ev.preventDefault()
      if (String(search.value || '')) {
        search.value = ''
        PALETTE.config.query = ''
        renderConfig()
      } else {
        closePaletteConfig()
      }
    } else if (ev.key === 'Enter') {
      ev.preventDefault()
    }
  })
  search.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  searchWrap.appendChild(search)
  var list = document.createElement('div')
  Object.assign(list.style, PALETTE_UI.configList)
  list.setAttribute('data-role', 'config-list')
  list.addEventListener('dragover', function (ev) {
    if (!PALETTE.config.dragKey || ev.target !== list) return
    if (typeof ev.preventDefault === 'function') ev.preventDefault()
    var rows = list.children
    for (var i = rows.length - 1; i >= 0; i--) {
      var id = rows[i].getAttribute && rows[i].getAttribute('data-workspace-id')
      if (id) {
        markConfigDrop(rows[i], true)
        return
      }
    }
  })
  list.addEventListener('drop', function (ev) {
    var dragKey = PALETTE.config.dragKey
    if (!dragKey || ev.target !== list) return
    if (typeof ev.preventDefault === 'function') ev.preventDefault()
    var keys = []
    for (var i = 0; i < PALETTE.groups.length; i++) {
      if (PALETTE.groups[i].key) keys.push(PALETTE.groups[i].key)
    }
    var last = keys[keys.length - 1]
    PALETTE.config.dragKey = ''
    clearConfigDropMark()
    if (last) dropConfigWorkspace(dragKey, last, true)
    renderConfig()
  })
  var footer = document.createElement('div')
  Object.assign(footer.style, PALETTE_UI.configFooter)
  var status = document.createElement('span')
  Object.assign(status.style, PALETTE_UI.configStatus)
  status.setAttribute('data-role', 'config-status')
  var selectAll = document.createElement('span')
  Object.assign(selectAll.style, PALETTE_UI.configButton)
  selectAll.textContent = paletteText('configSelectAll')
  selectAll.setAttribute('data-role', 'config-select-all')
  selectAll.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    setConfigVisibility(true)
  })
  var clearAll = document.createElement('span')
  Object.assign(clearAll.style, PALETTE_UI.configButton)
  clearAll.textContent = paletteText('configClear')
  clearAll.setAttribute('data-role', 'config-clear')
  clearAll.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    setConfigVisibility(false)
  })
  var done = document.createElement('span')
  Object.assign(done.style, PALETTE_UI.configButton, PALETTE_UI.configButtonPrimary)
  done.textContent = paletteText('configDone')
  done.setAttribute('data-role', 'config-done')
  done.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    closePaletteConfig()
  })
  footer.appendChild(status)
  footer.appendChild(selectAll)
  footer.appendChild(clearAll)
  footer.appendChild(done)
  panel.appendChild(header)
  panel.appendChild(hint)
  panel.appendChild(searchWrap)
  panel.appendChild(list)
  panel.appendChild(footer)
  overlay.appendChild(panel)
  PALETTE.host.appendChild(overlay)
  PALETTE.config = { open: true, host: overlay, panel: panel, list: list, status: status, query: '', dragKey: '', dropNode: null }
  renderConfig()
  return true
}

/** Close the configuration window, leaving the task window open. */
function closePaletteConfig() {
  var cfg = PALETTE.config
  if (!cfg || !cfg.open) return false
  if (cfg.host && cfg.host.parentNode) cfg.host.parentNode.removeChild(cfg.host)
  PALETTE.config = { open: false, host: null, panel: null, list: null, status: null, query: '', dragKey: '', dropNode: null }
  return true
}

/** The needs popup's closed shape. */
function closedRequirements() {
  return { open: false, title: null, list: null, input: null, status: null, start: null, continueButton: null, undoButton: null, selectAll: null, count: null, workspaceKey: '', label: '', selected: Object.create(null), editing: '', editInput: null, editWorkspace: null, busy: false, notice: '', active: -1, undo: null, rowNodes: [] }
}

/** One line of a needs field, in pixels. */
var REQUIREMENT_LINE_PX = 20

/** The vertical padding of a needs field, each side, in pixels. */
var REQUIREMENT_PAD_PX = 6

/** The top and bottom border of a needs field together, in pixels. */
var REQUIREMENT_BORDER_PX = 2

/** The most lines a needs field grows to before it scrolls. */
var REQUIREMENT_MAX_ROWS = 8

/** Half-widths one line of the needs field holds; CJK counts double. */
var REQUIREMENT_HALF_COLS = 56

/**
 * How many lines a needs field needs for what it holds.
 * @param {string} text - the field's value.
 * @returns {number} row count clamped to the field's range.
 */
function requirementEditorRows(text) {
  var value = String(text === undefined || text === null ? '' : text)
  var lines = value.split('\n')
  var rows = 0
  for (var i = 0; i < lines.length; i++) {
    var wide = 0
    for (var c = 0; c < lines[i].length; c++) {
      wide += lines[i].charCodeAt(c) > 0x2e80 ? 2 : 1
    }
    rows += Math.max(1, Math.ceil(wide / REQUIREMENT_HALF_COLS))
  }
  return Math.min(REQUIREMENT_MAX_ROWS, Math.max(1, rows))
}

/**
 * Measure what a needs field's contents actually need vertically, or 0 when
 * the box has no layout yet (detached, or a stand-in without layout).
 * @param {Element} node - the textarea.
 * @returns {number} the scroll height in pixels, or 0.
 */
function requirementEditorMeasured(node) {
  if (!node || typeof node.scrollHeight !== 'number') return 0
  var previousHeight = node.style.height
  var previousRows = node.getAttribute('rows')
  node.style.height = 'auto'
  node.setAttribute('rows', '1')
  var measured = node.scrollHeight
  node.style.height = previousHeight === undefined ? '' : previousHeight
  if (previousRows === null) node.removeAttribute('rows')
  else node.setAttribute('rows', previousRows)
  return measured > 0 ? measured : 0
}

/**
 * Size one needs field to its contents vertically, keeping its width.
 * The measured content height is used whenever the box is laid out; the
 * character estimate only stands in when there is no layout to read.
 * @param {Element} node - the textarea.
 * @returns {void}
 */
function fitRequirementEditor(node) {
  if (!node) return
  var rows = requirementEditorRows(node.value)
  node.setAttribute('rows', String(rows))
  var maxHeight = REQUIREMENT_MAX_ROWS * REQUIREMENT_LINE_PX + REQUIREMENT_PAD_PX * 2 + REQUIREMENT_BORDER_PX
  var measured = requirementEditorMeasured(node)
  var height = measured > 0
    ? measured + REQUIREMENT_BORDER_PX
    : rows * REQUIREMENT_LINE_PX + REQUIREMENT_PAD_PX * 2 + REQUIREMENT_BORDER_PX
  node.style.height = Math.min(maxHeight, height) + 'px'
  node.style.overflowY = height > maxHeight ? 'auto' : 'hidden'
}

/**
 * Build the needs pane of the implement window: the add field, the list and
 * the footer with undo and the start button.
 * @returns {object} the pane element and its named nodes.
 */
function buildRequirementsPane() {
  var main = document.createElement('div')
  Object.assign(main.style, PALETTE_UI.reqMain)
  main.setAttribute('data-role', 'requirements')
  var inputRow = document.createElement('div')
  Object.assign(inputRow.style, PALETTE_UI.reqInputRow)
  var input = document.createElement('textarea')
  Object.assign(input.style, PALETTE_UI.reqInput)
  input.setAttribute('rows', '1')
  input.setAttribute('placeholder', paletteText('requirementsPlaceholder'))
  input.setAttribute('aria-label', paletteText('requirementsPlaceholder'))
  input.setAttribute('data-role', 'requirement-input')
  input.value = ''
  input.addEventListener('input', function () {
    fitRequirementEditor(input)
  })
  input.addEventListener('keydown', function (ev) {
    ev.stopPropagation()
    var key = ev.key ? ev.key.toLowerCase() : ''
    if (IMPLEMENT_PICK.targeting) {
      ev.preventDefault()
      handleImplementTargetKey(key)
      return
    }
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault()
      submitRequirementInput()
    } else if (ev.key === 'Escape') {
      ev.preventDefault()
      closeImplementWindow()
    } else if (ev.key === ' ' && String(input.value || '') === '') {
      ev.preventDefault()
      leaveImplementInput()
    }
  })
  input.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  fitRequirementEditor(input)
  var add = document.createElement('span')
  Object.assign(add.style, PALETTE_UI.configButton)
  add.style.padding = '7px 14px'
  add.textContent = paletteText('requirementsAdd')
  add.setAttribute('role', 'button')
  add.setAttribute('data-role', 'requirement-add')
  add.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    submitRequirementInput()
  })
  inputRow.appendChild(input)
  inputRow.appendChild(add)
  var list = document.createElement('div')
  Object.assign(list.style, PALETTE_UI.configList)
  list.setAttribute('data-role', 'requirement-list')
  var footer = document.createElement('div')
  Object.assign(footer.style, PALETTE_UI.configFooter)
  var status = document.createElement('span')
  Object.assign(status.style, PALETTE_UI.configStatus)
  status.setAttribute('data-role', 'requirement-status')
  var selectAll = document.createElement('span')
  Object.assign(selectAll.style, PALETTE_UI.reqAction)
  selectAll.textContent = paletteText('requirementsSelectAll')
  selectAll.setAttribute('role', 'button')
  selectAll.setAttribute('data-role', 'requirement-select-all')
  selectAll.style.display = 'none'
  selectAll.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    toggleRequirementSelectAll()
  })
  var undoButton = document.createElement('span')
  Object.assign(undoButton.style, PALETTE_UI.reqUndo)
  undoButton.textContent = paletteText('requirementsUndo')
  undoButton.setAttribute('role', 'button')
  undoButton.setAttribute('title', paletteText('requirementsUndoHint'))
  undoButton.setAttribute('aria-label', paletteText('requirementsUndoHint'))
  undoButton.setAttribute('data-role', 'requirement-undo')
  undoButton.style.display = 'none'
  undoButton.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    undoRequirementRemoval()
  })
  var start = document.createElement('span')
  Object.assign(start.style, PALETTE_UI.reqPrimary)
  start.textContent = paletteText('requirementsStart')
  start.setAttribute('role', 'button')
  start.setAttribute('data-role', 'requirement-start')
  start.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    startRequirementsSession()
  })
  var continueButton = document.createElement('span')
  Object.assign(continueButton.style, PALETTE_UI.reqAction)
  continueButton.textContent = paletteText('requirementsContinue')
  continueButton.setAttribute('role', 'button')
  continueButton.setAttribute('title', paletteText('requirementsContinueHint'))
  continueButton.setAttribute('aria-label', paletteText('requirementsContinueHint'))
  continueButton.setAttribute('data-role', 'requirement-continue')
  continueButton.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    beginContinueRequirements()
  })
  footer.appendChild(status)
  footer.appendChild(selectAll)
  footer.appendChild(undoButton)
  footer.appendChild(continueButton)
  footer.appendChild(start)
  main.appendChild(inputRow)
  main.appendChild(list)
  main.appendChild(footer)
  return { main: main, input: input, list: list, status: status, selectAll: selectAll, undoButton: undoButton, continueButton: continueButton, start: start }
}

/**
 * Split the stored points into the two groups the popup shows: open points
 * first, then the ones that started a conversation.
 * @param {Array<object>} items - stored points in their own order.
 * @returns {{open: Array<object>, done: Array<object>, flat: Array<object>}} the split.
 */
function groupRequirements(items) {
  var open = []
  var done = []
  for (var i = 0; i < items.length; i++) {
    if (items[i].done === true && items[i].sessionId) done.push(items[i])
    else open.push(items[i])
  }
  return { open: open, done: done, flat: open.concat(done) }
}

/** How many open points one workspace still has. */
function pendingRequirementCount(workspaceKey) {
  return groupRequirements(requirementsOf(workspaceKey)).open.length
}

/** Paint the needs list, footer notice and start button from state. */
function renderRequirements() {
  var req = PALETTE.requirements
  if (!req || !req.open || !req.list) return
  req.list.textContent = ''
  req.editInput = null
  req.editWorkspace = null
  req.rowNodes = []
  var group = groupRequirements(requirementsOf(req.workspaceKey))
  var open = group.open
  var done = group.done
  var flat = group.flat
  var selectedIds = Object.create(null)
  for (var s = 0; s < open.length; s++) selectedIds[open[s].id] = true
  for (var key in req.selected) {
    if (!Object.prototype.hasOwnProperty.call(req.selected, key)) continue
    if (!selectedIds[key]) delete req.selected[key]
  }
  if (req.active >= flat.length) req.active = flat.length - 1
  if (req.active < -1) req.active = -1
  if (!flat.length) {
    var empty = document.createElement('div')
    Object.assign(empty.style, PALETTE_UI.empty)
    empty.textContent = paletteText('requirementsEmpty')
    req.list.appendChild(empty)
  } else {
    if (open.length) {
      req.list.appendChild(buildRequirementSection(paletteText('requirementsPending')))
      for (var i = 0; i < open.length; i++) {
        var openRow = buildRequirementRow(req, open[i], i, req.active === i)
        req.list.appendChild(openRow)
        req.rowNodes[i] = openRow
      }
    }
    if (done.length) {
      req.list.appendChild(buildRequirementSection(paletteText('requirementsDoneSection')))
      for (var d = 0; d < done.length; d++) {
        var at = open.length + d
        var doneRow = buildRequirementRow(req, done[d], at, req.active === at)
        req.list.appendChild(doneRow)
        req.rowNodes[at] = doneRow
      }
    }
  }
  var picked = 0
  for (var j = 0; j < open.length; j++) {
    if (req.selected[open[j].id]) picked++
  }
  if (req.title) {
    var targetTitle = IMPLEMENT_PICK.targetKind === 'session' ? 'implementSessionTitle' : 'implementTargetTitle'
    req.title.textContent = IMPLEMENT_PICK.targeting
      ? paletteText(targetTitle)
      : paletteText('implementTitle') + (req.label ? ' · ' + String(req.label) : '')
  }
  if (req.count) {
    req.count.textContent = paletteText('requirementsPending') + ' ' + open.length
      + ' · ' + paletteText('requirementsDoneSection') + ' ' + done.length
  }
  if (req.status) {
    if (IMPLEMENT_PICK.targeting) {
      var targetHint = IMPLEMENT_PICK.targetKind === 'session' ? 'implementHintSession' : 'implementHintTarget'
      req.status.textContent = IMPLEMENT_PICK.busy
        ? paletteText('requirementsBusy')
        : IMPLEMENT_PICK.notice || paletteText(targetHint)
    } else if (req.busy) req.status.textContent = paletteText('requirementsBusy')
    else if (req.notice) req.status.textContent = req.notice
    else if (req.undo) req.status.textContent = paletteText('requirementsDeleted') + shortRequirementText(req.undo.item.text)
    else {
      var zone = IMPLEMENT_PICK.zone
      req.status.textContent = paletteText(zone === 'rail' ? 'requirementsHintRail' : zone === 'input' ? 'requirementsHintInput' : 'requirementsHint')
    }
  }
  if (req.selectAll) {
    var allPicked = open.length > 0 && picked === open.length
    req.selectAll.textContent = paletteText(allPicked ? 'requirementsDeselectAll' : 'requirementsSelectAll')
    req.selectAll.setAttribute('title', req.selectAll.textContent)
    req.selectAll.setAttribute('aria-label', req.selectAll.textContent)
    req.selectAll.style.display = open.length && !IMPLEMENT_PICK.targeting ? '' : 'none'
    req.selectAll.style.opacity = req.busy ? '0.6' : ''
    req.selectAll.style.pointerEvents = req.busy ? 'none' : ''
  }
  if (req.undoButton) {
    req.undoButton.style.display = req.undo ? '' : 'none'
    req.undoButton.setAttribute('aria-hidden', req.undo ? 'false' : 'true')
  }
  if (req.continueButton) {
    req.continueButton.style.display = open.length && !IMPLEMENT_PICK.targeting ? '' : 'none'
    req.continueButton.style.opacity = req.busy ? '0.6' : ''
    req.continueButton.style.pointerEvents = req.busy ? 'none' : ''
  }
  if (req.start) {
    req.start.textContent = paletteText('requirementsStart') + (picked ? ' · ' + picked : '')
    var startOff = req.busy || IMPLEMENT_PICK.targeting
    req.start.style.opacity = startOff ? '0.6' : ''
    req.start.style.pointerEvents = startOff ? 'none' : ''
  }
  if (IMPLEMENT_PICK.zone === 'pick' && !IMPLEMENT_PICK.targeting && req.active >= 0 && req.rowNodes[req.active] && typeof req.rowNodes[req.active].focus === 'function') {
    req.rowNodes[req.active].focus()
  }
}

/**
 * Trim a point's words to a short one-line form for the footer.
 * @param {string} text - the point's text.
 * @returns {string} at most 24 characters, ellipsised.
 */
function shortRequirementText(text) {
  var oneLine = String(text || '').replace(/\s+/g, ' ').trim()
  return oneLine.length > 24 ? oneLine.slice(0, 24) + '…' : oneLine
}

/**
 * One group heading in the needs list.
 * @param {string} label - the heading.
 * @returns {Element} the heading.
 */
function buildRequirementSection(label) {
  var head = document.createElement('div')
  Object.assign(head.style, PALETTE_UI.reqSection)
  head.setAttribute('data-role', 'requirement-section')
  head.textContent = label
  return head
}

/**
 * One point's row in the needs popup.
 * @param {object} req - the popup state.
 * @param {object} item - one stored point.
 * @param {number} index - its place in the displayed list.
 * @param {boolean} active - whether the keyboard cursor is on it.
 * @returns {Element} the row.
 */
function buildRequirementRow(req, item, index, active) {
  if (req.editing === item.id) return buildRequirementEditorRow(req, item)
  var done = item.done === true && !!item.sessionId
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.reqRow)
  if (done) Object.assign(row.style, PALETTE_UI.reqRowDone)
  if (active) Object.assign(row.style, PALETTE_UI.reqRowActive)
  row.setAttribute('data-role', 'requirement-row')
  row.setAttribute('data-requirement-id', item.id)
  row.setAttribute('tabindex', '-1')
  if (done) row.setAttribute('data-done', 'true')
  if (active) row.setAttribute('data-active', 'true')
  row.addEventListener('click', function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault()
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation()
    if (ev && ev.target && typeof ev.target.closest === 'function'
      && ev.target.closest('[data-role="requirement-edit"],[data-role="requirement-delete"],[data-role="requirement-jump"],[data-role="requirement-reopen"]')) return
    IMPLEMENT_PICK.zone = 'pick'
    req.active = index
    if (!done) toggleRequirementSelection(item.id)
    else renderRequirements()
  })
  if (done) {
    var mark = document.createElement('span')
    Object.assign(mark.style, PALETTE_UI.reqDoneMark)
    mark.textContent = '✓'
    mark.setAttribute('title', paletteText('requirementsDoneSection'))
    mark.setAttribute('aria-hidden', 'true')
    mark.setAttribute('data-role', 'requirement-done-mark')
    row.appendChild(mark)
  } else {
    var check = document.createElement('span')
    Object.assign(check.style, PALETTE_UI.reqCheck)
    var ticked = !!req.selected[item.id]
    if (!ticked) Object.assign(check.style, PALETTE_UI.reqCheckOff)
    check.textContent = ticked ? '✓' : ''
    check.setAttribute('role', 'checkbox')
    check.setAttribute('aria-checked', ticked ? 'true' : 'false')
    check.setAttribute('aria-label', paletteText('requirementsCheck'))
    check.setAttribute('data-role', 'requirement-check')
    row.appendChild(check)
  }
  var text = document.createElement('span')
  Object.assign(text.style, PALETTE_UI.reqText)
  if (done) Object.assign(text.style, PALETTE_UI.reqTextDone)
  text.textContent = item.text
  text.setAttribute('title', item.text)
  text.setAttribute('data-role', 'requirement-text')
  text.addEventListener('dblclick', function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault()
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation()
    beginRequirementEdit(item.id)
  })
  row.appendChild(text)
  var actions = document.createElement('div')
  Object.assign(actions.style, PALETTE_UI.reqActions)
  row.appendChild(actions)
  if (done) {
    var jump = document.createElement('span')
    Object.assign(jump.style, PALETTE_UI.reqJump)
    jump.textContent = paletteText('requirementsJump')
    jump.setAttribute('role', 'button')
    jump.setAttribute('title', paletteText('requirementsJumpHint'))
    jump.setAttribute('aria-label', paletteText('requirementsJumpHint'))
    jump.setAttribute('data-role', 'requirement-jump')
    jump.setAttribute('data-session-id', item.sessionId)
    jump.addEventListener('mousedown', function (ev) {
      ev.preventDefault()
      ev.stopPropagation()
      closeImplementWindow()
      openSession(item.sessionId)
    })
    actions.appendChild(jump)
    var reopen = document.createElement('span')
    Object.assign(reopen.style, PALETTE_UI.reqAction)
    reopen.textContent = paletteText('requirementsReopen')
    reopen.setAttribute('role', 'button')
    reopen.setAttribute('title', paletteText('requirementsReopenHint'))
    reopen.setAttribute('aria-label', paletteText('requirementsReopenHint'))
    reopen.setAttribute('data-role', 'requirement-reopen')
    reopen.addEventListener('mousedown', function (ev) {
      ev.preventDefault()
      ev.stopPropagation()
      reopenRequirement(req.workspaceKey, item.id)
      req.notice = ''
      renderRequirements()
      if (PALETTE.open) refreshPalette()
    })
    actions.appendChild(reopen)
  } else {
    var edit = document.createElement('span')
    Object.assign(edit.style, PALETTE_UI.reqAction)
    edit.textContent = paletteText('requirementsEdit')
    edit.setAttribute('role', 'button')
    edit.setAttribute('title', paletteText('requirementsEdit'))
    edit.setAttribute('aria-label', paletteText('requirementsEdit'))
    edit.setAttribute('data-role', 'requirement-edit')
    edit.addEventListener('mousedown', function (ev) {
      ev.preventDefault()
      ev.stopPropagation()
      beginRequirementEdit(item.id)
    })
    actions.appendChild(edit)
  }
  var del = document.createElement('span')
  Object.assign(del.style, PALETTE_UI.reqAction)
  del.textContent = paletteText('requirementsDelete')
  del.setAttribute('role', 'button')
  del.setAttribute('title', paletteText('requirementsDelete'))
  del.setAttribute('aria-label', paletteText('requirementsDelete'))
  del.setAttribute('data-role', 'requirement-delete')
  del.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    deleteRequirementRow(req, item)
  })
  actions.appendChild(del)
  if (!done && !IMPLEMENT_PICK.targeting) {
    row.setAttribute('draggable', 'true')
    wireRequirementDrag(row, req, item)
  }
  return row
}

/**
 * Wire the drag that carries one open point onto a workspace row in the rail.
 * @param {Element} row - the point's row.
 * @param {object} req - the popup state.
 * @param {object} item - one stored point.
 * @returns {void}
 */
function wireRequirementDrag(row, req, item) {
  row.addEventListener('dragstart', function (ev) {
    IMPLEMENT_PICK.dragRequirement = { workspaceKey: req.workspaceKey, id: item.id }
    row.style.opacity = '0.45'
    if (ev && ev.dataTransfer) {
      try {
        ev.dataTransfer.effectAllowed = 'move'
        ev.dataTransfer.setData('text/plain', item.id)
      } catch (error) {
        /* a host that refuses the transfer still gets the in-memory point */
      }
    }
  })
  row.addEventListener('dragend', function () {
    IMPLEMENT_PICK.dragRequirement = null
    clearImplementDropMark()
    renderImplementWindow()
  })
}

/** Clear the highlight drawn on the workspace row a drag hovers over. */
function clearImplementDropMark() {
  var pick = IMPLEMENT_PICK
  if (pick.dropNode) {
    pick.dropNode.style.boxShadow = ''
    pick.dropNode.removeAttribute('data-drop')
  }
  pick.dropNode = null
}

/** Highlight one workspace row as the place the dragged point will land. */
function markImplementDrop(row) {
  var pick = IMPLEMENT_PICK
  if (pick.dropNode && pick.dropNode !== row) {
    pick.dropNode.style.boxShadow = ''
    pick.dropNode.removeAttribute('data-drop')
  }
  pick.dropNode = row
  row.setAttribute('data-drop', 'true')
  row.style.boxShadow = 'inset 0 0 0 1px ' + UI_INK.accent
}

/**
 * Move a dragged point into the workspace row it was dropped on.
 * @param {{workspaceKey: string, id: string}} drag - where the point came from.
 * @param {{key: string, label: string}} ws - the workspace row dropped on.
 * @returns {boolean} whether the point moved.
 */
function dropRequirementOnWorkspace(drag, ws) {
  var pick = IMPLEMENT_PICK
  var req = PALETTE.requirements
  if (!pick.open || !req || !req.open || !drag || !ws || !ws.key) return false
  if (String(ws.key) === String(drag.workspaceKey)) return false
  var moved = moveRequirement(drag.workspaceKey, drag.id, ws.key)
  if (!moved) {
    req.notice = paletteText('requirementsFull')
    return false
  }
  delete req.selected[drag.id]
  if (req.undo && req.undo.item && req.undo.item.id === drag.id) req.undo = null
  req.notice = paletteText('requirementsMoved') + String(ws.label || '')
  return true
}

/**
 * Drop one point and keep what it takes to put it back.
 * @param {object} req - the popup state.
 * @param {object} item - the point as displayed.
 * @returns {void}
 */
function deleteRequirementRow(req, item) {
  IMPLEMENT_PICK.zone = 'pick'
  var items = requirementsOf(req.workspaceKey)
  var index = -1
  for (var i = 0; i < items.length; i++) {
    if (items[i].id === item.id) {
      index = i
      break
    }
  }
  removeRequirement(req.workspaceKey, item.id)
  delete req.selected[item.id]
  if (req.editing === item.id) req.editing = ''
  req.undo = { workspaceKey: req.workspaceKey, item: item, index: index }
  req.notice = ''
  renderRequirements()
  if (PALETTE.open) refreshPalette()
}

/** Put the last removed point back where it stood. */
function undoRequirementRemoval() {
  var req = PALETTE.requirements
  if (!req || !req.open || !req.undo) return false
  IMPLEMENT_PICK.zone = 'pick'
  var pending = req.undo
  req.undo = null
  var restored = restoreRequirement(pending.workspaceKey, pending.item, pending.index)
  req.notice = restored ? '' : paletteText('requirementsFull')
  renderRequirements()
  if (PALETTE.open) refreshPalette()
  return restored
}

/**
 * Move the popup's keyboard cursor through the displayed list.
 * @param {number} delta - -1 up, +1 down.
 * @returns {void}
 */
function moveRequirementActive(delta) {
  var req = PALETTE.requirements
  if (!req || !req.open) return
  var flat = groupRequirements(requirementsOf(req.workspaceKey)).flat
  if (!flat.length) return
  var next = req.active < 0
    ? (delta > 0 ? 0 : flat.length - 1)
    : req.active + delta
  if (next < 0) next = 0
  if (next > flat.length - 1) next = flat.length - 1
  if (next === req.active) return
  req.active = next
  renderRequirements()
}

/** The point the popup's keyboard cursor stands on, if any. */
function activeRequirement() {
  var req = PALETTE.requirements
  if (!req || !req.open || req.active < 0) return null
  var flat = groupRequirements(requirementsOf(req.workspaceKey)).flat
  return flat[req.active] || null
}

/**
 * Answer the popup's own navigation keys.
 * @param {string} key - lower-cased key.
 * @returns {boolean} whether the popup acted on it.
 */
function requirementsKeyDown(key) {
  var req = PALETTE.requirements
  if (!req || !req.open) return false
  if (key === 'escape') {
    closeImplementWindow()
    return true
  }
  if (key === 'e') {
    moveRequirementActive(-1)
    return true
  }
  if (key === 'd') {
    moveRequirementActive(1)
    return true
  }
  if (key === 's') {
    leaveImplementPick()
    return true
  }
  if (key === 'f') {
    startRequirementsSession()
    return true
  }
  if (key === 'c') {
    beginContinueRequirements()
    return true
  }
  if (key === 'a') {
    toggleRequirementSelectAll()
    return true
  }
  var item = activeRequirement()
  if (!item) return false
  var done = item.done === true && !!item.sessionId
  if (key === ' ') {
    if (!done) toggleRequirementSelection(item.id)
    return true
  }
  if (key === 'enter') {
    if (done) {
      closeImplementWindow()
      openSession(item.sessionId)
    } else {
      beginRequirementEdit(item.id)
    }
    return true
  }
  if (key === 'delete' || key === 'backspace') {
    deleteRequirementRow(req, item)
    return true
  }
  return false
}

/**
 * One point's row while it is being edited: the growing field and the two
 * explicit ways out, so a stray click cannot rewrite a stored point.
 * @param {object} req - the popup state.
 * @param {object} item - one stored point.
 * @returns {Element} the editing row.
 */
function buildRequirementEditorRow(req, item) {
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.reqRow, PALETTE_UI.reqEditRow)
  row.setAttribute('data-role', 'requirement-row')
  row.setAttribute('data-requirement-id', item.id)
  row.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
  })
  var editor = document.createElement('textarea')
  Object.assign(editor.style, PALETTE_UI.reqInput)
  editor.style.width = '100%'
  editor.style.flex = '0 0 auto'
  editor.setAttribute('rows', '1')
  editor.setAttribute('data-role', 'requirement-edit-input')
  editor.setAttribute('aria-label', paletteText('requirementsEdit'))
  editor.value = item.text
  editor.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  editor.addEventListener('input', function () {
    fitRequirementEditor(editor)
  })
  editor.addEventListener('keydown', function (ev) {
    ev.stopPropagation()
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault()
      commitRequirementEdit(item.id, editor.value)
    } else if (ev.key === 'Escape') {
      ev.preventDefault()
      cancelRequirementEdit()
    }
  })
  fitRequirementEditor(editor)
  req.editInput = editor
  var place = document.createElement('span')
  Object.assign(place.style, PALETTE_UI.reqEditPlace)
  place.textContent = paletteText('requirementsWorkspace')
  var picker = document.createElement('select')
  Object.assign(picker.style, PALETTE_UI.reqWorkspaceSelect)
  picker.setAttribute('data-role', 'requirement-edit-workspace')
  picker.setAttribute('aria-label', paletteText('requirementsWorkspace'))
  picker.setAttribute('title', paletteText('requirementsWorkspace'))
  var choices = requirementWorkspaces()
  for (var c = 0; c < choices.length; c++) {
    var option = document.createElement('option')
    option.value = choices[c].key
    option.textContent = choices[c].label
    picker.appendChild(option)
  }
  picker.value = req.workspaceKey
  picker.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  req.editWorkspace = picker
  var save = document.createElement('span')
  Object.assign(save.style, PALETTE_UI.configButton)
  save.textContent = paletteText('requirementsSave')
  save.setAttribute('role', 'button')
  save.setAttribute('data-role', 'requirement-edit-save')
  save.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    commitRequirementEdit(item.id, editor.value)
  })
  var cancel = document.createElement('span')
  Object.assign(cancel.style, PALETTE_UI.configButton)
  cancel.textContent = paletteText('requirementsCancel')
  cancel.setAttribute('role', 'button')
  cancel.setAttribute('data-role', 'requirement-edit-cancel')
  cancel.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    cancelRequirementEdit()
  })
  var actions = document.createElement('div')
  Object.assign(actions.style, PALETTE_UI.reqEditActions)
  actions.appendChild(place)
  actions.appendChild(picker)
  actions.appendChild(save)
  actions.appendChild(cancel)
  row.appendChild(editor)
  row.appendChild(actions)
  return row
}

/**
 * Open the inline editor for one point.
 * @param {string} id - the point's id.
 * @returns {void}
 */
function beginRequirementEdit(id) {
  var req = PALETTE.requirements
  if (!req || !req.open || !id) return
  IMPLEMENT_PICK.zone = 'pick'
  req.editing = String(id)
  req.notice = ''
  renderRequirements()
  var editor = req.editInput
  if (!editor) return
  if (typeof editor.focus === 'function') editor.focus()
  if (typeof editor.setSelectionRange === 'function') {
    var end = String(editor.value || '').length
    editor.setSelectionRange(end, end)
  }
}

/** Leave the inline editor without touching the stored point. */
function cancelRequirementEdit() {
  var req = PALETTE.requirements
  if (!req || !req.open) return
  IMPLEMENT_PICK.zone = 'pick'
  req.editing = ''
  req.editInput = null
  req.editWorkspace = null
  renderRequirements()
}

/**
 * Write the inline editor's words back to the stored point.
 * @param {string} id - the point's id.
 * @param {string} text - what the field holds now.
 * @returns {void}
 */
function commitRequirementEdit(id, text) {
  var req = PALETTE.requirements
  if (!req || !req.open) return
  var word = String(text || '').trim()
  if (!word) {
    cancelRequirementEdit()
    return
  }
  var target = req.editWorkspace ? String(req.editWorkspace.value || '') : ''
  var source = req.workspaceKey
  var notice = ''
  if (target && target !== source) {
    if (moveRequirement(source, id, target)) {
      updateRequirement(target, id, word)
      delete req.selected[id]
      if (req.undo && req.undo.item && req.undo.item.id === id) req.undo = null
      var choices = requirementWorkspaces()
      var label = target
      for (var i = 0; i < choices.length; i++) {
        if (choices[i].key === target) {
          label = choices[i].label
          break
        }
      }
      notice = paletteText('requirementsMoved') + label
    } else {
      updateRequirement(source, id, word)
      notice = paletteText('requirementsFull')
    }
  } else {
    updateRequirement(source, id, word)
  }
  IMPLEMENT_PICK.zone = 'pick'
  req.editing = ''
  req.editInput = null
  req.editWorkspace = null
  req.notice = notice
  renderImplementWindow()
  if (PALETTE.open) refreshPalette()
}

/**
 * Tick or untick one point for the next new conversation.
 * @param {string} id - the point's id.
 * @returns {void}
 */
function toggleRequirementSelection(id) {
  var req = PALETTE.requirements
  if (!req || !req.open || !id) return
  IMPLEMENT_PICK.zone = 'pick'
  if (req.selected[id]) delete req.selected[id]
  else req.selected[id] = true
  req.notice = ''
  renderRequirements()
}

/**
 * Tick every open point of the current workspace, or clear them all when
 * they are already ticked.
 * @returns {boolean} whether the selection changed.
 */
function toggleRequirementSelectAll() {
  var req = PALETTE.requirements
  if (!req || !req.open || req.busy) return false
  IMPLEMENT_PICK.zone = 'pick'
  var open = groupRequirements(requirementsOf(req.workspaceKey)).open
  if (!open.length) return false
  var all = true
  for (var i = 0; i < open.length; i++) {
    if (!req.selected[open[i].id]) {
      all = false
      break
    }
  }
  req.selected = Object.create(null)
  if (!all) {
    for (var j = 0; j < open.length; j++) req.selected[open[j].id] = true
  }
  req.notice = ''
  renderRequirements()
  return true
}

/** Take the input's text as one new point. */
function submitRequirementInput() {
  var req = PALETTE.requirements
  if (!req || !req.open || !req.input) return
  IMPLEMENT_PICK.zone = 'input'
  var word = String(req.input.value || '').trim()
  if (!word) return
  var added = addRequirement(req.workspaceKey, word)
  if (!added) {
    req.notice = paletteText('requirementsFull')
    renderRequirements()
    return
  }
  req.input.value = ''
  fitRequirementEditor(req.input)
  req.notice = ''
  renderRequirements()
  if (PALETTE.open) refreshPalette()
  if (typeof req.input.focus === 'function') req.input.focus()
}

/**
 * The open points ticked in the needs popup, in list order.
 * @param {object} req - the popup state.
 * @returns {Array<object>} the ticked points.
 */
function pickedRequirementItems(req) {
  var items = requirementsOf(req.workspaceKey)
  var picked = []
  for (var i = 0; i < items.length; i++) {
    if (req.selected[items[i].id]) picked.push(items[i])
  }
  return picked
}

/**
 * Open a new conversation in the workspace with the ticked points as its
 * draft, one point per line; the points stay in the list as done, tied to
 * the conversation they started.
 * @returns {boolean} whether the host request was started.
 */
function startRequirementsSession() {
  var req = PALETTE.requirements
  if (!req || !req.open || req.busy) return false
  var picked = pickedRequirementItems(req)
  if (!picked.length) {
    req.notice = paletteText('requirementsPick')
    renderRequirements()
    return false
  }
  var services = taskServices()
  var sessions = services && services.controller
  if (!sessions || typeof sessions.create !== 'function') {
    req.notice = paletteText('requirementsUnavailable')
    renderRequirements()
    return false
  }
  var body = picked.map(function (item) {
    return item.text
  }).join('\n')
  var first = String(picked[0].text || '').trim()
  var title = first.length > 40 ? first.slice(0, 40) + '…' : first
  var ids = picked.map(function (item) {
    return item.id
  })
  if (req.workspaceKey === BOARD_INBOX) {
    var pick = IMPLEMENT_PICK
    if (!pick.open || pick.targeting) return false
    pick.targeting = true
    pick.zone = 'rail'
    pick.pending = picked
    pick.requirementsKey = req.workspaceKey
    pick.requirementsLabel = req.label
    pick.active = 0
    pick.busy = false
    pick.notice = ''
    if (req.input && typeof req.input.blur === 'function') req.input.blur()
    renderImplementWindow()
    return true
  }
  req.busy = true
  req.notice = ''
  renderRequirements()
  Promise.resolve(sessions.create({ workspaceId: req.workspaceKey })).then(function (created) {
    var id = String(created || '')
    if (!id) throw new Error(paletteText('requirementsUnavailable'))
    return applyNewSessionDefault(id).then(function () {
      if (body) queueDraft(id, body)
      if (title) {
        renameSession(id, title, function (reason) {
          if (reason) console.warn('[dsh-vim] requirement session rename refused', reason)
        })
      }
      completeRequirements(req.workspaceKey, ids, id)
      req.busy = false
      if (IMPLEMENT_PICK.open) closeImplementWindow()
      if (PALETTE.open) refreshPalette()
      openSession(id)
      return true
    })
  }).catch(function (error) {
    req.busy = false
    if (PALETTE.requirements === req && req.open) {
      var reason = error && error.rpcError && error.rpcError.message
        ? String(error.rpcError.message)
        : String(error && error.message ? error.message : error)
      req.notice = paletteText('requirementsFailed') + reason
      renderRequirements()
    }
  })
  return true
}

/**
 * Ask where the ticked points should continue: a real workspace's existing
 * conversation, with the inbox choosing its workspace first.
 * @returns {boolean} whether the target choice was started.
 */
function beginContinueRequirements() {
  var req = PALETTE.requirements
  var pick = IMPLEMENT_PICK
  if (!pick.open || pick.busy || pick.targeting || !req || !req.open) return false
  var picked = pickedRequirementItems(req)
  if (!picked.length) {
    req.notice = paletteText('requirementsPick')
    renderRequirements()
    return false
  }
  if (req.input && typeof req.input.blur === 'function' && document.activeElement === req.input) req.input.blur()
  pick.pending = picked
  pick.requirementsKey = req.workspaceKey
  pick.requirementsLabel = req.label
  pick.targetIntent = 'continue'
  pick.zone = 'rail'
  pick.notice = ''
  if (req.workspaceKey === BOARD_INBOX) {
    pick.targeting = true
    pick.targetKind = 'workspace'
    pick.active = 0
    renderImplementWindow()
    return true
  }
  return enterImplementSessionTarget(req.workspaceKey)
}

// ---------------------------------------------------------------------
// requirement workspaces
// ---------------------------------------------------------------------

/** The workspaces a need can be filed under: the inbox first, then workspaces in sidebar order. */
function requirementWorkspaces() {
  var out = [{ key: BOARD_INBOX, label: paletteText('boardInbox') }]
  var groups = workspaceGroups([]) || []
  for (var i = 0; i < groups.length; i++) {
    if (!groups[i].key) continue
    out.push({ key: groups[i].key, label: groups[i].label })
  }
  return out
}

// ---------------------------------------------------------------------
// implement window
// ---------------------------------------------------------------------

/** The implement window's closed shape. */
function closedImplementPick() {
  return { open: false, host: null, title: null, count: null, rail: null, rows: [], active: 0, zone: 'input', targeting: false, targetKind: '', targetIntent: '', targetWorkspaceKey: '', pending: [], requirementsKey: '', requirementsLabel: '', busy: false, notice: '', dragRequirement: null, dropNode: null }
}

/** The implement window: one popup with the workspace rail and the needs pane. */
var IMPLEMENT_PICK = closedImplementPick()

/** Real workspaces a conversation can be started in, in sidebar order. */
function implementTargetWorkspaces() {
  var groups = workspaceGroups([]) || []
  var out = []
  for (var i = 0; i < groups.length; i++) {
    if (!groups[i].key) continue
    out.push({ key: groups[i].key, label: groups[i].label })
  }
  return out
}

/** Whether the implement window is up. */
function implementIsOpen() {
  return IMPLEMENT_PICK.open
}

/**
 * Open the implement window: the workspace rail on the left (the inbox
 * first, then every real workspace) and the chosen workspace's needs on the
 * right, all in one popup.
 * @returns {boolean} whether the window opened.
 */
function openImplementWindow() {
  if (IMPLEMENT_PICK.open) return true
  if (PALETTE.requirements.open) return false
  if (boardIsOpen() || PALETTE.open) return false
  if (!taskServices()) return false
  if (!document.body) return false
  stopHold()
  stopAnim()
  clearFocusRequest()
  var overlay = document.createElement('div')
  Object.assign(overlay.style, PALETTE_UI.configOverlay)
  overlay.setAttribute('data-role', 'implement')
  overlay.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    if (ev.target === overlay) closeImplementWindow()
  })
  var panel = document.createElement('div')
  Object.assign(panel.style, PALETTE_UI.configPanel, PALETTE_UI.implementPanel)
  panel.className = 'dshv-window'
  panel.style.fontSize = (settings.paletteFont + 1) + 'px'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', paletteText('implementTitle'))
  panel.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  var header = document.createElement('div')
  Object.assign(header.style, PALETTE_UI.configHeader)
  var title = document.createElement('span')
  Object.assign(title.style, PALETTE_UI.configTitle)
  title.setAttribute('data-role', 'implement-title')
  var count = document.createElement('span')
  Object.assign(count.style, PALETTE_UI.reqCount)
  count.setAttribute('data-role', 'requirement-count')
  var close = document.createElement('span')
  Object.assign(close.style, PALETTE_UI.headerButton)
  close.style.marginLeft = '0'
  close.textContent = '×'
  close.setAttribute('data-role', 'implement-close')
  close.setAttribute('title', paletteText('configClose'))
  close.setAttribute('aria-label', paletteText('configClose'))
  close.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    closeImplementWindow()
  })
  header.appendChild(title)
  header.appendChild(count)
  header.appendChild(close)
  var bodyEl = document.createElement('div')
  Object.assign(bodyEl.style, PALETTE_UI.reqBody)
  var rail = document.createElement('div')
  Object.assign(rail.style, PALETTE_UI.reqRail)
  rail.setAttribute('role', 'listbox')
  rail.setAttribute('aria-label', paletteText('implementPickWorkspace'))
  rail.setAttribute('data-role', 'implement-workspace-list')
  var pane = buildRequirementsPane()
  bodyEl.appendChild(rail)
  bodyEl.appendChild(pane.main)
  panel.appendChild(header)
  panel.appendChild(bodyEl)
  overlay.appendChild(panel)
  document.body.appendChild(overlay)
  var first = requirementWorkspaces()[0] || { key: '', label: '' }
  IMPLEMENT_PICK = {
    open: true,
    host: overlay,
    title: title,
    count: count,
    rail: rail,
    rows: [],
    active: 0,
    zone: 'input',
    targeting: false,
    targetKind: '',
    targetIntent: '',
    targetWorkspaceKey: '',
    pending: [],
    requirementsKey: '',
    requirementsLabel: '',
    busy: false,
    notice: '',
    dragRequirement: null,
    dropNode: null,
  }
  PALETTE.requirements = {
    open: true,
    title: title,
    list: pane.list,
    input: pane.input,
    status: pane.status,
    start: pane.start,
    continueButton: pane.continueButton,
    undoButton: pane.undoButton,
    selectAll: pane.selectAll,
    count: count,
    workspaceKey: String(first.key || ''),
    label: String(first.label || ''),
    selected: Object.create(null),
    editing: '',
    editInput: null,
    editWorkspace: null,
    busy: false,
    notice: '',
    active: -1,
    undo: null,
    rowNodes: [],
  }
  renderImplementWindow()
  fitRequirementEditor(pane.input)
  if (pane.input && typeof pane.input.focus === 'function') pane.input.focus()
  return true
}

/** Close the implement window and its needs pane. */
function closeImplementWindow() {
  var pick = IMPLEMENT_PICK
  if (!pick.open) return false
  var req = PALETTE.requirements
  if (req && req.input && typeof req.input.blur === 'function' && document.activeElement === req.input) req.input.blur()
  if (pick.host && pick.host.parentNode) pick.host.parentNode.removeChild(pick.host)
  IMPLEMENT_PICK = closedImplementPick()
  PALETTE.requirements = closedRequirements()
  return true
}

/**
 * One workspace row of the implement window's rail.
 * @param {object} pick - the window state.
 * @param {object} ws - `{key, label}`.
 * @param {number} index - its place in the list.
 * @returns {Element} the row.
 */
function buildImplementWorkspaceRow(pick, ws, index) {
  var active = index === pick.active
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.requireRow)
  if (active) Object.assign(row.style, PALETTE_UI.requireRowActive)
  row.setAttribute('role', 'option')
  row.setAttribute('data-role', 'implement-workspace')
  row.setAttribute('data-workspace-id', ws.key)
  row.setAttribute('aria-label', ws.label)
  row.setAttribute('aria-selected', active ? 'true' : 'false')
  var name = document.createElement('span')
  Object.assign(name.style, PALETTE_UI.requireRowName)
  name.textContent = ws.label
  row.appendChild(name)
  var count = pendingRequirementCount(ws.key)
  if (count) {
    var badge = document.createElement('span')
    Object.assign(badge.style, PALETTE_UI.requireRowCount)
    badge.setAttribute('data-role', 'implement-workspace-count')
    badge.textContent = String(count)
    row.appendChild(badge)
  }
  row.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    pick.active = index
    chooseImplementWorkspace(pick.rows[index])
  })
  if (!pick.targeting) {
    row.addEventListener('dragover', function (ev) {
      var drag = pick.dragRequirement
      if (!drag || String(drag.workspaceKey) === String(ws.key)) return
      if (typeof ev.preventDefault === 'function') ev.preventDefault()
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move'
      markImplementDrop(row)
    })
    row.addEventListener('dragleave', function (ev) {
      if (ev && ev.relatedTarget && typeof row.contains === 'function' && row.contains(ev.relatedTarget)) return
      if (pick.dropNode === row) clearImplementDropMark()
    })
    row.addEventListener('drop', function (ev) {
      var drag = pick.dragRequirement
      if (!drag) return
      if (typeof ev.preventDefault === 'function') ev.preventDefault()
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation()
      pick.dragRequirement = null
      clearImplementDropMark()
      dropRequirementOnWorkspace(drag, ws)
      renderImplementWindow()
      if (PALETTE.open) refreshPalette()
    })
  }
  return row
}

/** Paint the whole implement window: the rail and, beside it, the needs. */
function renderImplementWindow() {
  var pick = IMPLEMENT_PICK
  if (!pick.open) return
  if (pick.host) pick.host.setAttribute('data-zone', pick.zone)
  renderImplementRail()
  if (PALETTE.requirements && PALETTE.requirements.open) renderRequirements()
}

/**
 * One workspace's conversations that a need can continue in, in the sidebar's
 * own order (pinned first, then newest-first by update time).
 * @param {string} workspaceKey - workspace id.
 * @returns {Array<{id: string, label: string}>} the conversations.
 */
function implementTargetSessions(workspaceKey) {
  var key = String(workspaceKey || '')
  if (!key) return []
  var groups = workspaceGroups(conversationPool()) || []
  var rows = null
  for (var i = 0; i < groups.length; i++) {
    if (groups[i].key === key) {
      rows = groups[i].rows
      break
    }
  }
  var out = []
  if (!rows) return out
  // The picker follows the sidebar's own order rather than the task
  // window's fixed ledger: pinned conversations lead, the rest newest-first
  // by update time (what the sidebar shows by default).
  var pins = pinnedSessionIds()
  var pinned = Object.create(null)
  for (var p = 0; p < pins.length; p++) pinned[pins[p]] = true
  var ordered = rows.slice().sort(function (a, b) {
    var gap = (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)
    if (gap) return gap
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
  var lead = []
  var rest = []
  for (var k = 0; k < ordered.length; k++) {
    if (pinned[ordered[k].id]) lead.push(ordered[k])
    else rest.push(ordered[k])
  }
  ordered = lead.concat(rest)
  for (var j = 0; j < ordered.length; j++) {
    var row = ordered[j]
    if (!row || !row.id) continue
    var label = String(row.displayTitle || row.title || paletteText('untitledSession'))
    out.push({ id: String(row.id), label: label })
  }
  return out
}

/**
 * One conversation row of the rail while choosing where needs continue.
 * @param {object} pick - the window state.
 * @param {{id: string, label: string}} session - one target conversation.
 * @param {number} index - its place in the list.
 * @returns {Element} the row.
 */
function buildImplementSessionRow(pick, session, index) {
  var active = index === pick.active
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.requireRow)
  if (active) Object.assign(row.style, PALETTE_UI.requireRowActive)
  row.setAttribute('role', 'option')
  row.setAttribute('data-role', 'implement-session')
  row.setAttribute('data-session-id', session.id)
  row.setAttribute('aria-label', session.label)
  row.setAttribute('title', session.label)
  row.setAttribute('aria-selected', active ? 'true' : 'false')
  var name = document.createElement('span')
  Object.assign(name.style, PALETTE_UI.requireRowName)
  name.textContent = session.label
  row.appendChild(name)
  row.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    pick.active = index
    chooseImplementSession(session)
  })
  return row
}

/** Paint the rail: workspaces, or conversations while choosing a target. */
function renderImplementRail() {
  var pick = IMPLEMENT_PICK
  if (!pick.open || !pick.rail) return
  clearImplementDropMark()
  var sessionTarget = pick.targeting && pick.targetKind === 'session'
  pick.rows = sessionTarget
    ? implementTargetSessions(pick.targetWorkspaceKey)
    : pick.targeting ? implementTargetWorkspaces() : requirementWorkspaces()
  if (pick.active < 0) pick.active = 0
  if (pick.active >= pick.rows.length) pick.active = pick.rows.length ? pick.rows.length - 1 : 0
  pick.rail.textContent = ''
  if (!pick.rows.length) {
    var empty = document.createElement('div')
    Object.assign(empty.style, PALETTE_UI.empty)
    empty.setAttribute('data-role', sessionTarget ? 'implement-session-empty' : 'implement-workspace-empty')
    empty.textContent = paletteText(sessionTarget ? 'implementNoSession' : 'implementNoWorkspace')
    pick.rail.appendChild(empty)
  }
  for (var i = 0; i < pick.rows.length; i++) {
    pick.rail.appendChild(sessionTarget
      ? buildImplementSessionRow(pick, pick.rows[i], i)
      : buildImplementWorkspaceRow(pick, pick.rows[i], i))
  }
}

/**
 * Show one workspace's needs in the right pane, without leaving the window.
 * @param {object} ws - `{key, label}`.
 * @returns {boolean} whether the pane switched.
 */
function selectImplementWorkspace(ws) {
  var pick = IMPLEMENT_PICK
  var req = PALETTE.requirements
  if (!pick.open || !req || !req.open || !ws) return false
  pick.zone = 'rail'
  req.workspaceKey = String(ws.key || '')
  req.label = String(ws.label || '')
  req.selected = Object.create(null)
  req.editing = ''
  req.editInput = null
  req.busy = false
  req.notice = ''
  req.active = -1
  req.undo = null
  pick.dragRequirement = null
  clearImplementDropMark()
  if (req.input && typeof req.input.blur === 'function' && document.activeElement === req.input) req.input.blur()
  renderImplementWindow()
  return true
}

/** Step the rail's highlight through the workspaces, stopping at both ends. */
function moveImplementRail(delta) {
  var pick = IMPLEMENT_PICK
  var req = PALETTE.requirements
  if (!pick.open || pick.targeting || !req || !req.open) return false
  var rows = requirementWorkspaces()
  if (!rows.length) return false
  var at = 0
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].key === req.workspaceKey) {
      at = i
      break
    }
  }
  var next = Math.max(0, Math.min(rows.length - 1, at + delta))
  if (next === at) return false
  pick.active = next
  return selectImplementWorkspace(rows[next])
}

/** Move the focus into the needs list of the workspace the rail points at. */
function enterImplementPick() {
  var pick = IMPLEMENT_PICK
  var req = PALETTE.requirements
  if (!pick.open || pick.targeting || !req || !req.open) return false
  pick.zone = 'pick'
  var flat = groupRequirements(requirementsOf(req.workspaceKey)).flat
  if (req.active < 0 && flat.length) req.active = 0
  renderImplementWindow()
  return true
}

/** Move the focus back to the workspace rail (left). */
function leaveImplementPick() {
  var pick = IMPLEMENT_PICK
  var req = PALETTE.requirements
  if (!pick.open || pick.targeting || !req || !req.open) return false
  pick.zone = 'rail'
  req.active = -1
  var rows = requirementWorkspaces()
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].key === req.workspaceKey) {
      pick.active = i
      break
    }
  }
  renderImplementWindow()
  return true
}

/** Focus the add field, so typing writes into it. */
function focusImplementInput() {
  var pick = IMPLEMENT_PICK
  var req = PALETTE.requirements
  if (!pick.open || pick.targeting || !req || !req.open) return false
  pick.zone = 'input'
  renderImplementWindow()
  if (req.input && typeof req.input.focus === 'function') req.input.focus()
  return true
}

/** Leave the add field for the workspace rail (Space on an empty field). */
function leaveImplementInput() {
  var pick = IMPLEMENT_PICK
  var req = PALETTE.requirements
  if (!pick.open || pick.targeting || !req || !req.open) return false
  pick.zone = 'rail'
  if (req.input && typeof req.input.blur === 'function' && document.activeElement === req.input) req.input.blur()
  renderImplementWindow()
  return true
}

/**
 * Act on a workspace row: switch the needs pane to it, or (choosing a target
 * for inbox needs) start the conversation there.
 * @param {object} row - the chosen `{key, label}`.
 * @returns {boolean} whether the action was started.
 */
function chooseImplementWorkspace(row) {
  var pick = IMPLEMENT_PICK
  if (!pick.open || pick.busy || !row) return false
  if (pick.targeting) {
    if (pick.targetKind === 'session') return chooseImplementSession(row)
    if (pick.targetIntent === 'continue') return enterImplementSessionTarget(row.key)
    return startImplementFromInbox(row.key)
  }
  return selectImplementWorkspace(row)
}

/**
 * Turn the rail into one workspace's conversations so the reader can pick
 * where the ticked needs continue.
 * @param {string} workspaceKey - the workspace to list conversations from.
 * @returns {boolean} whether the conversation choice was shown.
 */
function enterImplementSessionTarget(workspaceKey) {
  var pick = IMPLEMENT_PICK
  if (!pick.open || !workspaceKey) return false
  pick.targeting = true
  pick.targetKind = 'session'
  pick.targetWorkspaceKey = String(workspaceKey)
  pick.targetIntent = 'continue'
  pick.busy = false
  pick.notice = ''
  pick.active = 0
  var rows = implementTargetSessions(pick.targetWorkspaceKey)
  var here = currentSession()
  if (here) {
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].id === here.id) {
        pick.active = i
        break
      }
    }
  }
  renderImplementWindow()
  return true
}

/**
 * Continue the pending needs in one existing conversation: the ticked points
 * go into its waiting draft, the points are marked done against it, and the
 * conversation opens. No conversation is created and no title is touched.
 * @param {{id: string, label: string}} session - the conversation to continue in.
 * @returns {boolean} whether the choice was accepted.
 */
function chooseImplementSession(session) {
  var pick = IMPLEMENT_PICK
  if (!pick.open || !pick.targeting || pick.targetKind !== 'session' || !session || !session.id) return false
  if (!pick.pending.length) {
    pick.notice = paletteText('requirementsPick')
    renderImplementWindow()
    return false
  }
  var body = pick.pending.map(function (item) {
    return item.text
  }).join('\n')
  var ids = pick.pending.map(function (item) {
    return item.id
  })
  var id = String(session.id)
  if (body) queueDraft(id, body)
  touchSessionActivity(id)
  completeRequirements(pick.requirementsKey, ids, id)
  pick.busy = false
  if (IMPLEMENT_PICK === pick) closeImplementWindow()
  if (PALETTE.open) refreshPalette()
  openSession(id)
  return true
}

/** Step the target highlight through the real workspaces, stopping at both ends. */
function moveImplementTarget(delta) {
  var pick = IMPLEMENT_PICK
  if (!pick.open || !pick.targeting || !pick.rows.length) return
  var count = pick.rows.length
  pick.active = Math.max(0, Math.min(count - 1, pick.active + delta))
  pick.notice = ''
  renderImplementWindow()
}

/**
 * Answer keys while the window waits for the inbox needs' target workspace.
 * @param {string} key - lower-cased key.
 * @returns {boolean} whether the window consumed it.
 */
function handleImplementTargetKey(key) {
  var pick = IMPLEMENT_PICK
  if (!pick.open || !pick.targeting) return false
  if (key === 'escape' || key === 's') {
    cancelImplementTarget()
    return true
  }
  if (key === 'd') {
    moveImplementTarget(1)
    return true
  }
  if (key === 'e') {
    moveImplementTarget(-1)
    return true
  }
  if (key === 'f') {
    var row = pick.rows[pick.active]
    if (row) chooseImplementWorkspace(row)
    return true
  }
  return true
}

/** Leave the target choice, back on the inbox needs as they were. */
function cancelImplementTarget() {
  var pick = IMPLEMENT_PICK
  if (!pick.open || !pick.targeting) return false
  pick.targeting = false
  pick.targetKind = ''
  pick.targetIntent = ''
  pick.targetWorkspaceKey = ''
  pick.pending = []
  pick.requirementsKey = ''
  pick.requirementsLabel = ''
  pick.busy = false
  pick.notice = ''
  pick.active = 0
  pick.zone = 'pick'
  var workspaces = requirementWorkspaces()
  var key = PALETTE.requirements && PALETTE.requirements.workspaceKey
  for (var i = 0; i < workspaces.length; i++) {
    if (workspaces[i].key === key) {
      pick.active = i
      break
    }
  }
  var req = PALETTE.requirements
  if (req && req.open) {
    var flat = groupRequirements(requirementsOf(req.workspaceKey)).flat
    req.active = flat.length ? 0 : -1
  }
  renderImplementWindow()
  return true
}

/**
 * Start a conversation for inbox needs in the workspace the reader picked.
 * @param {string} targetKey - the real workspace to create the conversation in.
 * @returns {boolean} whether the host request was started.
 */
function startImplementFromInbox(targetKey) {
  var pick = IMPLEMENT_PICK
  if (!pick.open || !pick.targeting || pick.busy || !targetKey) return false
  var picked = pick.pending.slice()
  if (!picked.length) {
    pick.notice = paletteText('requirementsPick')
    renderImplementWindow()
    return false
  }
  var services = taskServices()
  var sessions = services && services.controller
  if (!sessions || typeof sessions.create !== 'function') {
    pick.notice = paletteText('requirementsUnavailable')
    renderImplementWindow()
    return false
  }
  var body = picked.map(function (item) {
    return item.text
  }).join('\n')
  var first = String(picked[0].text || '').trim()
  var title = first.length > 40 ? first.slice(0, 40) + '…' : first
  var ids = picked.map(function (item) {
    return item.id
  })
  pick.busy = true
  pick.notice = ''
  renderImplementWindow()
  Promise.resolve(sessions.create({ workspaceId: targetKey })).then(function (created) {
    var id = String(created || '')
    if (!id) throw new Error(paletteText('requirementsUnavailable'))
    return applyNewSessionDefault(id).then(function () {
      if (body) queueDraft(id, body)
      if (title) {
        renameSession(id, title, function (reason) {
          if (reason) console.warn('[dsh-vim] requirement session rename refused', reason)
        })
      }
      completeRequirements(BOARD_INBOX, ids, id)
      pick.busy = false
      if (IMPLEMENT_PICK === pick) closeImplementWindow()
      openSession(id)
      return true
    })
  }).catch(function (error) {
    pick.busy = false
    if (IMPLEMENT_PICK === pick && pick.open) {
      var reason = error && error.rpcError && error.rpcError.message
        ? String(error.rpcError.message)
        : error && error.error && error.error.message
          ? String(error.error.message)
          : String(error && error.message ? error.message : error)
      pick.notice = paletteText('requirementsFailed') + reason
      renderImplementWindow()
    }
  })
  return true
}

/**
 * Answer the implement window's keys: the target choice's while it waits for
 * one, otherwise the needs pane's.
 * @param {string} key - lower-cased key.
 * @param {object} [ev] - the keydown, for Shift+Tab.
 * @returns {boolean} whether the window consumed it.
 */
function implementKeyDown(key, ev) {
  var pick = IMPLEMENT_PICK
  if (!pick.open) return false
  if (pick.targeting) return handleImplementTargetKey(key)
  if (key === 'escape') {
    closeImplementWindow()
    return true
  }
  var req = PALETTE.requirements
  if (!req || !req.open) return true
  if (pick.zone === 'input') pick.zone = 'rail'
  if (pick.zone === 'rail') {
    if (key === 'e') {
      moveImplementRail(-1)
      return true
    }
    if (key === 'd') {
      moveImplementRail(1)
      return true
    }
    if (key === 'f') {
      enterImplementPick()
      return true
    }
    if (key === ' ') {
      focusImplementInput()
      return true
    }
    return true
  }
  return requirementsKeyDown(key)
}

// ---------------------------------------------------------------------
// tags
// ---------------------------------------------------------------------

/** The tags popup's closed shape. */
function closedTags() {
  return { open: false, host: null, panel: null, body: null, hint: null, status: null, manageButton: null, targetKind: 'session', targetId: '', title: '', mode: 'pick', draftName: '', draftColor: '', notice: '' }
}

/** A colour not worn by any current tag, else the next one in the palette. */
function nextTagColor() {
  var all = tagsOf()
  var used = []
  for (var i = 0; i < all.length; i++) used.push(all[i].color)
  for (var c = 0; c < TAG_COLORS.length; c++) {
    if (used.indexOf(TAG_COLORS[c]) < 0) return TAG_COLORS[c]
  }
  return TAG_COLORS[used.length % TAG_COLORS.length]
}

/**
 * Open the tags popup for one conversation or workspace, over the task window.
 * @param {string} targetKind - 'session' or 'workspace'.
 * @param {string} targetId - conversation id or workspace id.
 * @param {string} title - the target's displayed name.
 * @returns {boolean} whether the popup opened.
 */
function openTagsWindow(targetKind, targetId, title) {
  if (!PALETTE.open || PALETTE.tags.open || !PALETTE.host || !targetId) return false
  if (PALETTE.config.open) return false
  if (PALETTE.searchInput && typeof PALETTE.searchInput.blur === 'function') PALETTE.searchInput.blur()
  var overlay = document.createElement('div')
  Object.assign(overlay.style, PALETTE_UI.configOverlay)
  overlay.setAttribute('data-role', 'tags')
  overlay.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    if (ev.target === overlay) closeTagsWindow()
  })
  var panel = document.createElement('div')
  Object.assign(panel.style, PALETTE_UI.configPanel, PALETTE_UI.tagsPanel)
  panel.className = 'dshv-window'
  panel.style.fontSize = (settings.paletteFont + 1) + 'px'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', paletteText('tagsTitle'))
  panel.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  var header = document.createElement('div')
  Object.assign(header.style, PALETTE_UI.configHeader)
  var titleNode = document.createElement('span')
  Object.assign(titleNode.style, PALETTE_UI.configTitle)
  titleNode.textContent = paletteText('tagsTitle') + ' · ' + String(title || '')
  var manage = document.createElement('span')
  Object.assign(manage.style, PALETTE_UI.configButton)
  manage.style.marginLeft = 'auto'
  manage.textContent = paletteText('tagsManage')
  manage.setAttribute('role', 'button')
  manage.setAttribute('data-role', 'tags-manage')
  manage.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    var state = PALETTE.tags
    if (!state.open) return
    state.mode = state.mode === 'manage' ? 'pick' : 'manage'
    state.notice = ''
    renderTags()
  })
  var close = document.createElement('span')
  Object.assign(close.style, PALETTE_UI.headerButton)
  close.style.marginLeft = '0'
  close.textContent = '×'
  close.setAttribute('data-role', 'tags-close')
  close.setAttribute('title', paletteText('configClose'))
  close.setAttribute('aria-label', paletteText('configClose'))
  close.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    closeTagsWindow()
  })
  header.appendChild(titleNode)
  header.appendChild(manage)
  header.appendChild(close)
  var hint = document.createElement('div')
  Object.assign(hint.style, PALETTE_UI.configHint)
  hint.setAttribute('data-role', 'tags-hint')
  var body = document.createElement('div')
  Object.assign(body.style, PALETTE_UI.tagsBody)
  body.setAttribute('data-role', 'tag-body')
  var status = document.createElement('div')
  Object.assign(status.style, PALETTE_UI.configStatus)
  status.style.padding = '0 16px 10px'
  status.setAttribute('data-role', 'tag-status')
  panel.appendChild(header)
  panel.appendChild(hint)
  panel.appendChild(body)
  panel.appendChild(status)
  overlay.appendChild(panel)
  PALETTE.host.appendChild(overlay)
  PALETTE.tags = {
    open: true,
    host: overlay,
    panel: panel,
    body: body,
    hint: hint,
    status: status,
    manageButton: manage,
    targetKind: targetKind === 'workspace' ? 'workspace' : 'session',
    targetId: String(targetId),
    title: String(title || ''),
    mode: 'pick',
    draftName: '',
    draftColor: nextTagColor(),
    notice: '',
  }
  renderTags()
  return true
}

/** Close the tags popup, leaving the task window open. */
function closeTagsWindow() {
  var state = PALETTE.tags
  if (!state || !state.open) return false
  if (state.host && state.host.parentNode) state.host.parentNode.removeChild(state.host)
  PALETTE.tags = closedTags()
  return true
}

/** Paint the tags popup from state. */
function renderTags() {
  var state = PALETTE.tags
  if (!state || !state.open || !state.body) return
  state.body.textContent = ''
  if (state.hint) {
    state.hint.textContent = paletteText(
      state.mode === 'manage'
        ? 'tagsManageHint'
        : state.targetKind === 'workspace'
          ? 'tagsWorkspaceHint'
          : 'tagsHint'
    )
  }
  if (state.manageButton) {
    state.manageButton.textContent = paletteText(state.mode === 'manage' ? 'tagsDone' : 'tagsManage')
  }
  if (state.status) state.status.textContent = state.notice
  if (state.mode === 'manage') renderTagManage(state)
  else renderTagPicker(state)
  state.body.appendChild(buildTagCreate(state))
}

/** Paint one picker chip to match whether its tag sits on the conversation. */
function paintTagOption(chip, tag, on) {
  Object.assign(chip.style, PALETTE_UI.tagOption, {
    color: tag.color,
    borderColor: tag.color + (on ? 'cc' : '44'),
    background: tag.color + (on ? '33' : '10'),
  })
  if (on) Object.assign(chip.style, PALETTE_UI.tagOptionOn)
  chip.setAttribute('aria-pressed', on ? 'true' : 'false')
}

/** The picker: every tag as a chip that toggles on the conversation. */
function renderTagPicker(state) {
  var all = tagsOf()
  if (!all.length) {
    var empty = document.createElement('div')
    Object.assign(empty.style, PALETTE_UI.empty)
    empty.textContent = paletteText('tagsEmpty')
    state.body.appendChild(empty)
    return
  }
  var assigned = state.targetKind === 'workspace' ? workspaceTags(state.targetId) : sessionTags(state.targetId)
  var ids = []
  for (var i = 0; i < assigned.length; i++) ids.push(assigned[i].id)
  var options = document.createElement('div')
  Object.assign(options.style, PALETTE_UI.tagOptions)
  for (var t = 0; t < all.length; t++) {
    ;(function (tag) {
      var chip = document.createElement('span')
      paintTagOption(chip, tag, ids.indexOf(tag.id) >= 0)
      chip.setAttribute('role', 'button')
      chip.setAttribute('data-role', 'tag-option')
      chip.setAttribute('data-tag-id', tag.id)
      var dot = document.createElement('span')
      Object.assign(dot.style, PALETTE_UI.tagOptionDot)
      dot.setAttribute('aria-hidden', 'true')
      var name = document.createElement('span')
      name.textContent = tag.name
      chip.appendChild(dot)
      chip.appendChild(name)
      chip.addEventListener('mousedown', function (ev) {
        ev.preventDefault()
        ev.stopPropagation()
        var on = state.targetKind === 'workspace'
          ? toggleWorkspaceTag(state.targetId, tag.id)
          : toggleSessionTag(state.targetId, tag.id)
        state.notice = ''
        if (state.status) state.status.textContent = ''
        paintTagOption(chip, tag, on)
        if (PALETTE.open) renderPalette()
      })
      options.appendChild(chip)
    })(all[t])
  }
  state.body.appendChild(options)
}

/**
 * A row of colour dots; the picked one wears a light ring.
 * @param {string} selected - the currently picked colour.
 * @param {Function} onPick - called with the picked colour.
 * @returns {Element} the swatch row.
 */
function buildColorSwatches(selected, onPick) {
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.tagSwatches)
  for (var i = 0; i < TAG_COLORS.length; i++) {
    ;(function (color) {
      var dot = document.createElement('span')
      Object.assign(dot.style, PALETTE_UI.tagSwatch, { background: color })
      if (color === selected) Object.assign(dot.style, PALETTE_UI.tagSwatchOn)
      dot.setAttribute('role', 'button')
      dot.setAttribute('data-role', 'tag-color')
      dot.setAttribute('data-color', color)
      dot.setAttribute('title', paletteText('tagsColor'))
      dot.setAttribute('aria-label', paletteText('tagsColor'))
      dot.addEventListener('mousedown', function (ev) {
        ev.preventDefault()
        ev.stopPropagation()
        onPick(color)
      })
      row.appendChild(dot)
    })(TAG_COLORS[i])
  }
  return row
}

/** The new-tag form: a name field, Add, and the colour picker. */
function buildTagCreate(state) {
  var box = document.createElement('div')
  Object.assign(box.style, PALETTE_UI.tagSection)
  var title = document.createElement('div')
  Object.assign(title.style, PALETTE_UI.tagSectionTitle)
  title.textContent = paletteText('tagsNew')
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.tagCreateRow)
  var input = document.createElement('input')
  input.type = 'text'
  Object.assign(input.style, PALETTE_UI.tagNameInput)
  input.setAttribute('placeholder', paletteText('tagsNamePlaceholder'))
  input.setAttribute('aria-label', paletteText('tagsNamePlaceholder'))
  input.setAttribute('data-role', 'tag-new-name')
  input.value = state.draftName || ''
  input.addEventListener('input', function () {
    state.draftName = String(input.value || '')
  })
  input.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  input.addEventListener('keydown', function (ev) {
    ev.stopPropagation()
    if (ev.key === 'Enter') {
      ev.preventDefault()
      submitTagDraft(state, input)
    } else if (ev.key === 'Escape') {
      ev.preventDefault()
      closeTagsWindow()
    }
  })
  var add = document.createElement('span')
  Object.assign(add.style, PALETTE_UI.configButton)
  add.textContent = paletteText('tagsAdd')
  add.setAttribute('role', 'button')
  add.setAttribute('data-role', 'tag-new-add')
  add.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    submitTagDraft(state, input)
  })
  row.appendChild(input)
  row.appendChild(add)
  var swatches = buildColorSwatches(state.draftColor, function (color) {
    state.draftColor = color
    state.draftName = String(input.value || '')
    renderTags()
  })
  box.appendChild(title)
  box.appendChild(row)
  box.appendChild(swatches)
  return box
}

/** Take the new-tag form's name and colour as one new tag. */
function submitTagDraft(state, input) {
  var word = String(input && input.value !== undefined ? input.value : state.draftName).trim()
  if (!word) {
    state.notice = paletteText('tagsNameEmpty')
    renderTags()
    return
  }
  var created = createTag(word, state.draftColor)
  if (!created) {
    state.notice = paletteText('tagsDuplicate')
    renderTags()
    return
  }
  state.draftName = ''
  state.draftColor = nextTagColor()
  state.notice = ''
  renderTags()
  if (PALETTE.open) renderPalette()
}

/** The manage view: rename, recolour or delete every tag. */
function renderTagManage(state) {
  var all = tagsOf()
  if (!all.length) {
    var empty = document.createElement('div')
    Object.assign(empty.style, PALETTE_UI.empty)
    empty.textContent = paletteText('tagsEmpty')
    state.body.appendChild(empty)
    return
  }
  for (var i = 0; i < all.length; i++) {
    state.body.appendChild(buildTagManageRow(state, all[i]))
  }
}

/**
 * One tag's row in the manage view.
 * @param {object} state - the popup state.
 * @param {object} tag - one stored tag.
 * @returns {Element} the row.
 */
function buildTagManageRow(state, tag) {
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.tagManageRow)
  row.setAttribute('data-role', 'tag-manage-row')
  row.setAttribute('data-tag-id', tag.id)
  var line = document.createElement('div')
  Object.assign(line.style, PALETTE_UI.tagManageLine)
  var dot = document.createElement('span')
  dot.style.width = '10px'
  dot.style.height = '10px'
  dot.style.flex = '0 0 auto'
  dot.style.borderRadius = '50%'
  dot.style.background = tag.color
  dot.setAttribute('aria-hidden', 'true')
  var nameInput = document.createElement('input')
  nameInput.type = 'text'
  Object.assign(nameInput.style, PALETTE_UI.tagNameInput)
  nameInput.style.height = '28px'
  nameInput.value = tag.name
  nameInput.setAttribute('aria-label', paletteText('tagsManageName'))
  nameInput.setAttribute('data-role', 'tag-manage-name')
  nameInput.setAttribute('data-tag-id', tag.id)
  nameInput.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  var settled = false
  function commit() {
    if (settled) return
    settled = true
    var word = String(nameInput.value || '').trim()
    if (!word || word === tag.name) {
      nameInput.value = tag.name
      settled = false
      return
    }
    var updated = updateTag(tag.id, word, tag.color)
    if (!updated) {
      state.notice = paletteText('tagsDuplicate')
      nameInput.value = tag.name
      if (state.status) state.status.textContent = state.notice
      settled = false
      return
    }
    state.notice = ''
    renderTags()
    if (PALETTE.open) renderPalette()
  }
  nameInput.addEventListener('keydown', function (ev) {
    ev.stopPropagation()
    if (ev.key === 'Enter') {
      ev.preventDefault()
      commit()
    } else if (ev.key === 'Escape') {
      ev.preventDefault()
      nameInput.value = tag.name
      settled = false
    }
  })
  nameInput.addEventListener('blur', function () {
    commit()
  })
  var del = document.createElement('span')
  Object.assign(del.style, PALETTE_UI.reqDelete)
  del.textContent = '×'
  del.setAttribute('role', 'button')
  del.setAttribute('title', paletteText('tagsDelete'))
  del.setAttribute('aria-label', paletteText('tagsDelete'))
  del.setAttribute('data-role', 'tag-manage-delete')
  del.setAttribute('data-tag-id', tag.id)
  del.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    removeTag(tag.id)
    state.notice = ''
    renderTags()
    if (PALETTE.open) renderPalette()
  })
  line.appendChild(dot)
  line.appendChild(nameInput)
  line.appendChild(del)
  var swatches = buildColorSwatches(tag.color, function (color) {
    if (color === tag.color) return
    var word = String(nameInput.value || '').trim() || tag.name
    var updated = updateTag(tag.id, word, color)
    if (!updated) {
      state.notice = paletteText('tagsDuplicate')
      renderTags()
      return
    }
    state.notice = ''
    renderTags()
    if (PALETTE.open) renderPalette()
  })
  row.appendChild(line)
  row.appendChild(swatches)
  return row
}

/**
 * Start a new conversation in the selected row's workspace (or the first
 * shown workspace) and open it.
 * @returns {boolean} whether the host request was started.
 */
function createSessionInPalette(workspaceId) {
  if (PALETTE.newSessionBusy) return true
  var services = taskServices()
  var sessions = services && services.controller
  if (!sessions || typeof sessions.create !== 'function') {
    setPaletteNotice(paletteText('newSessionUnavailable'))
    return false
  }
  var target = String(workspaceId || '')
  var row = selectedRow()
  if (!target && row) {
    var group = workspaceGroupOfRow(row.id)
    if (group && group.key) target = group.key
  }
  if (!target) {
    for (var i = 0; i < PALETTE.groups.length; i++) {
      var each = PALETTE.groups[i]
      if (each.key && !workspaceHidden(each)) {
        target = each.key
        break
      }
    }
  }
  if (!target) {
    setPaletteNotice(paletteText('newSessionNoWorkspace'))
    return false
  }
  PALETTE.newSessionBusy = true
  setPaletteNotice(paletteText('newSessionBusy'))
  Promise.resolve(sessions.create({ workspaceId: target })).then(
    function (created) {
      var id = String(created || '')
      if (!id) throw new Error(paletteText('newSessionUnavailable'))
      refreshPalette()
      return applyNewSessionDefault(id).then(function () {
        PALETTE.newSessionBusy = false
        openSession(id)
      })
    }
  ).catch(function (error) {
      PALETTE.newSessionBusy = false
      var reason = error && error.rpcError && error.rpcError.message
        ? String(error.rpcError.message)
        : String(error && error.message ? error.message : error)
      setPaletteNotice(paletteText('newSessionFailed') + reason)
  })
  return true
}

/**
 * Fork one conversation through the host, and leave the branch in the list.
 *
 * One branch per press: the request is held against the parent while the host
 * is cutting it, so an impatient second press cannot make two children. The
 * new conversation is marked like one created here, so it shows even while
 * still blank, and the list's own subscription repaints when the host
 * publishes the branch row.
 * @param {object} summary - the conversation to fork.
 * @returns {boolean} whether the host request was started.
 */
function forkSessionRow(summary) {
  if (!summary || !summary.id) return false
  if (PALETTE.forking[summary.id]) return true
  var services = taskServices()
  var controller = services && services.controller
  if (!controller || typeof controller.fork !== 'function') {
    setPaletteNotice(paletteText('boardForkUnavailable'))
    return false
  }
  PALETTE.forking[summary.id] = true
  setPaletteNotice(paletteText('boardForkBusy'))
  var pending
  try {
    pending = controller.fork({ sessionId: summary.id, increaseTitle: true })
  } catch (error) {
    delete PALETTE.forking[summary.id]
    setPaletteNotice(paletteText('boardForkFailed'))
    return false
  }
  Promise.resolve(pending).then(
    function (childId) {
      delete PALETTE.forking[summary.id]
      var id = String(childId || '')
      if (!id) {
        setPaletteNotice(paletteText('boardForkFailed'))
        return
      }
      refreshPalette()
      var name = ''
      for (var i = 0; i < PALETTE.rows.length; i++) {
        if (PALETTE.rows[i].id === id) {
          name = String(PALETTE.rows[i].displayTitle || '')
          break
        }
      }
      setPaletteNotice(paletteText('boardForkDone') + (name || id))
    },
    function (error) {
      delete PALETTE.forking[summary.id]
      setPaletteNotice(paletteText('boardForkFailed'))
    }
  )
  return true
}

/**
 * Move one workspace one place up or down through the host's own order.
 *
 * The host's `insertBefore` takes the workspace that should follow the moved
 * one, so moving down anchors on the workspace after the next one and moving
 * off the end passes no anchor. The host owns the order, and its publish is
 * what repaints the window and the sidebar together.
 * @param {string} key - workspace id to move.
 * @param {number} delta - -1 up, +1 down.
 * @returns {boolean} whether a move was requested.
 */
function moveWorkspaceByKey(key, delta) {
  if (PALETTE.mode !== 'workspace' || !key) return false
  var movable = []
  for (var i = 0; i < PALETTE.groups.length; i++) {
    if (PALETTE.groups[i].key) movable.push(PALETTE.groups[i])
  }
  var at = -1
  for (var m = 0; m < movable.length; m++) {
    if (movable[m].key === key) {
      at = m
      break
    }
  }
  if (at < 0) return false
  var target = at + delta
  if (target < 0 || target >= movable.length) return false
  var beforeId
  if (delta < 0) beforeId = movable[at - 1].key
  else beforeId = movable[at + 2] ? movable[at + 2].key : undefined
  return requestWorkspaceMove(key, beforeId)
}

/**
 * Ask the host to place one workspace before another, keeping the window and
 * the configuration dialog in step with the answer.
 * @param {string} key - workspace id to move.
 * @param {string|undefined} beforeId - anchor, or undefined for the end.
 * @returns {boolean} whether the request was started.
 */
function requestWorkspaceMove(key, beforeId) {
  moveWorkspace(key, beforeId, function (error) {
    if (error) {
      if (PALETTE.config.open && PALETTE.config.status) setConfigStatus(error)
      else setPaletteNotice(error)
      return
    }
    setConfigStatus(paletteText('configSynced'))
    refreshPalette()
  })
  return true
}

/**
 * A short reason from whatever the host rejected a workspace change with.
 * @param {unknown} error - the rejection.
 * @returns {string} the reason text.
 */
function workspaceErrorReason(error) {
  if (error && error.rpcError && error.rpcError.message) return String(error.rpcError.message)
  if (error && error.error && error.error.message) return String(error.error.message)
  if (error && error.message) return String(error.message)
  return String(error || '')
}

/**
 * Ask the host's directory picker for a folder and add it as a workspace.
 * @returns {void}
 */
function requestWorkspaceAdd() {
  if (PALETTE.workspaceBusy) return
  var services = taskServices()
  var nav = services && services.nav
  var api = services && services.workspaceService
  if (!nav || typeof nav.pickDirectory !== 'function' || !api || typeof api.create !== 'function') {
    setPaletteNotice(paletteText('workspaceAddUnavailable'))
    return
  }
  PALETTE.workspaceBusy = true
  setPaletteNotice(paletteText('workspaceAddBusy'))
  Promise.resolve(nav.pickDirectory()).then(function (path) {
    if (!path) {
      PALETTE.workspaceBusy = false
      refreshPalette()
      setPaletteNotice(paletteHint())
      return null
    }
    return Promise.resolve(api.create({ path: path })).then(function (view) {
      PALETTE.workspaceBusy = false
      refreshPalette()
      var label = view && (view.title || view.path) ? String(view.title || view.path) : String(path)
      setPaletteNotice(paletteText('workspaceAdded') + label)
    })
  }).catch(function (error) {
    PALETTE.workspaceBusy = false
    refreshPalette()
    setPaletteNotice(paletteText('workspaceAddFailed') + workspaceErrorReason(error))
  })
}

/**
 * Delete one workspace through the host, once the reader confirmed it.
 * @param {string} key - workspace id to delete.
 * @param {string} label - its displayed name.
 * @returns {void}
 */
function requestWorkspaceDelete(key, label) {
  if (PALETTE.workspaceBusy) return
  var services = taskServices()
  var api = services && services.workspaceService
  if (!api || typeof api.delete !== 'function') {
    PALETTE.deleteConfirm = null
    setPaletteNotice(paletteText('workspaceDeleteUnavailable'))
    return
  }
  PALETTE.workspaceBusy = true
  setPaletteNotice(paletteText('workspaceDeleteBusy'))
  Promise.resolve(api.delete(key)).then(function () {
    PALETTE.workspaceBusy = false
    if (PALETTE.deleteConfirm === key) PALETTE.deleteConfirm = null
    refreshPalette()
    setPaletteNotice(paletteText('workspaceDeleted') + String(label || key))
  }).catch(function (error) {
    PALETTE.workspaceBusy = false
    PALETTE.deleteConfirm = null
    refreshPalette()
    setPaletteNotice(paletteText('workspaceDeleteFailed') + workspaceErrorReason(error))
  })
}

/**
 * The blocks to draw, in order, each with its header.
 *
 * With a workspace registry every workspace is one fixed block, in the
 * registry's order, and its rows stay in the fixed order the ledger gave
 * them. A host without workspaces keeps the older attention-block layout.
 * The workspace layout shows each workspace's conversations touched today
 * (plus the one on screen), with no More seat: older history is reachable
 * through search rather than a paging seat.
 * @returns {Array<object>} `{kind, label, info, count, rows}` per block.
 */
function paletteSections() {
  var needle = paletteQuery()
  if (PALETTE.mode === 'workspace') {
    var groups = []
    for (var w = 0; w < PALETTE.groups.length; w++) {
      var group = PALETTE.groups[w]
      var hidden = workspaceHidden(group)
      if (hidden && !needle) continue
      var wsMatch = !!needle && group.label.toLowerCase().indexOf(needle) >= 0
      var rowsForGroup = group.rows
      if (needle && !wsMatch) {
        rowsForGroup = group.rows.filter(function (row) {
          return titleMatches(row, needle)
        })
        if (!rowsForGroup.length) continue
      }
      var shownRows = needle ? rowsForGroup.slice() : workspaceVisibleRows(group)
      if (!shownRows.length) continue
      groups.push({
        kind: 'workspace',
        key: group.key,
        label: group.label,
        info: workspaceAttentionInfo(shownRows),
        rows: shownRows,
        total: rowsForGroup.length,
      })
    }
    return groups
  }
  var sections = []
  if (needle) {
    function keep(row) {
      return titleMatches(row, needle)
    }
    var base = PALETTE.searchPool || PALETTE.pool
    var matched = base.filter(keep)
    var mine = []
    var live = []
    var recent = []
    for (var m = 0; m < matched.length; m++) {
      var block = attentionOf(matched[m])
      if (block === 'mine') mine.push(matched[m])
      else if (block === 'live') live.push(matched[m])
      else recent.push(matched[m])
    }
    mine.sort(function (x, y) {
      var gap = waitedSince(x) - waitedSince(y)
      if (gap) return gap
      return x.id < y.id ? -1 : x.id > y.id ? 1 : 0
    })
    if (mine.length) {
      sections.push({ kind: 'mine', label: paletteText('groupMine'), rows: mine })
    }
    if (live.length) {
      sections.push({ kind: 'live', label: paletteText('groupLive'), rows: live })
    }
    if (recent.length) {
      sections.push({
        kind: 'recent',
        label: paletteText(PALETTE.stale ? 'groupHistory' : 'groupRecent'),
        rows: recent,
      })
    }
    return sections
  }
  if (PALETTE.mine.length) {
    sections.push({ kind: 'mine', label: paletteText('groupMine'), rows: PALETTE.mine.slice() })
  }
  if (PALETTE.live.length) {
    sections.push({ kind: 'live', label: paletteText('groupLive'), rows: PALETTE.live.slice() })
  }
  if (PALETTE.today.length) {
    // The block is named for what it holds. On a quiet day the fallback puts
    // history in it, and calling history "recent" is the one lie a heading
    // must not tell — the reader opened this window to find out whether
    // anything happened lately, and the answer is in the label.
    sections.push({
      kind: 'recent',
      label: paletteText(PALETTE.stale ? 'groupHistory' : 'groupRecent'),
      rows: PALETTE.today.slice(),
    })
  }
  if (PALETTE.older.length) {
    sections.push({
      kind: 'more',
      label: '',
      count: PALETTE.older.length - PALETTE.olderShown,
      rows: PALETTE.older.slice(0, PALETTE.olderShown),
    })
  }
  return sections
}

/**
 * Rebuild `rows` and `sections` from the two blocks.
 *
 * Called whenever the depth changes, so one place decides what the list
 * contains and one place decides how it is cut into blocks. `rows` stays a
 * flat list in draw order, which is what every consumer of the selection
 * wants; the headers live only in `sections`.
 * @returns {void}
 */
function rebuildRows() {
  var pins = pinnedSessionIds()
  PALETTE.pinned = Object.create(null)
  for (var p = 0; p < pins.length; p++) PALETTE.pinned[pins[p]] = true
  var sections = paletteSections()
  var rows = []
  for (var i = 0; i < sections.length; i++) {
    for (var j = 0; j < sections[i].rows.length; j++) rows.push(sections[i].rows[j])
  }
  PALETTE.sections = sections
  PALETTE.rows = rows
}

/**
 * The row grid: the state chip, the name, and the metadata — tag, stage,
 * turns, time.
 *
 * A row is its own grid, so these read as the list's columns only because
 * every row is handed the same tracks — see `fitColumns`. The name is the
 * one track that takes the slack and ellipsises, so the cells around it stay
 * where they are however long a name is, and every name starts at the same
 * x after the state gutter.
 *
 * There is no folder track in front of the name: the workspace heading above
 * the rows names it once, so no track of the row grid can resize when a group
 * changes.
 *
 * The tracks are fixed: state, name, quick actions, stage, turns and time.
 * @returns {string} a `grid-template-columns` value.
 */
function rowColumns() {
  var tracks = PALETTE.tracks
  return [tracks.status, 'minmax(0, 1fr)', tracks.actions, tracks.tags, tracks.turns, tracks.meta].join(' ')
}

/**
 * The widest the conversation title track may grow before it ellipsises,
 * leaving room for the remaining columns in the configured panel width.
 * @returns {string} a CSS length.
 */
function nameColumnMax() {
  return Math.max(120, Math.min(320, settings.paletteWidth - 470)) + 'px'
}

/**
 * The grid column one cell belongs to, on this repaint.
 *
 * @param {string} name - one of `status`, `name`, `actions`, `tags`, `turns`, `meta`.
 * @returns {string} the column, as a grid line number.
 */
function columnOf(name) {
  var at = ROW_CELLS.indexOf(name)
  return String(at + 1)
}

/**
 * The widest content width among one column's cells.
 * @param {Array<Element>} cells - the cells this repaint put in that column.
 * @returns {number} the widest `scrollWidth`, 0 when the column is empty.
 */
function widestCell(cells) {
  var widest = 0
  for (var i = 0; i < cells.length; i++) {
    var width = cells[i].scrollWidth
    if (typeof width === 'number' && width > widest) widest = width
  }
  return widest
}

/**
 * Give every row the same tracks, sized to what is actually on screen.
 *
 * The measurements are what makes the right-hand cells line up: with `auto`
 * tracks each row would size its own, and a state chip or a turn count
 * would start wherever that row's own content happened to leave it. Each
 * cell reports the width its text needs — `scrollWidth` is the content
 * width even while the cell is clipped to its column, which is why every
 * cell measured here is `white-space: nowrap`: a cell that may wrap reports
 * the width it wrapped into, and the column would then be fitted to its own
 * damage instead of to its text.
 *
 * Nothing here is measured off a folder name any more, so no track of this
 * list changes width between one repaint and the next: the only cells that
 * can move the layout are the ones that are on screen in both.
 * @returns {void}
 */
function fitColumns() {
  var columns = PALETTE.columns
  PALETTE.tracks = {
    tags: widestCell(columns.tags) + 'px',
    status: widestCell(columns.status) + 'px',
    turns: Math.max(widestCell(columns.turns), turnsColumnFloor()) + 'px',
    meta: widestCell(columns.meta) + 'px',
    actions: widestCell(columns.actions) + 'px',
  }
  var template = rowColumns()
  if (template === PALETTE.template) return
  PALETTE.template = template
  // Only the rows: a heading is not on the row grid and giving it a track
  // list would make it a row-shaped element the selection could not reach.
  var rows = PALETTE.nodes
  for (var i = 0; i < rows.length; i++) {
    rows[i].style.gridTemplateColumns = template
  }
}

/**
 * The narrowest the turn-count column may be.
 *
 * Counts are read asynchronously, so the first paint has cells without text.
 * Reserving room for a two-digit count here means the cells that land later
 * fill in place instead of widening the column and shifting every row.
 * @returns {number} width in pixels, 0 when there is no list to measure in.
 */
function turnsColumnFloor() {
  if (!PALETTE.list) return 0
  var probe = document.createElement('span')
  Object.assign(probe.style, PALETTE_UI.turns)
  probe.style.position = 'absolute'
  probe.style.visibility = 'hidden'
  probe.textContent = '99 ' + paletteText('turnUnit')
  PALETTE.list.appendChild(probe)
  var width = probe.scrollWidth || 0
  if (probe.parentNode) probe.parentNode.removeChild(probe)
  return width
}

/**
 * Measure the columns again, on the next frame.
 *
 * An incremental paint (a landed turn count) must not force a synchronous
 * layout in the middle of whatever the host was doing; coalescing onto one
 * frame also turns a burst of landings into one measurement.
 * @returns {void}
 */
function scheduleFit() {
  if (PALETTE.fitRaf) return
  if (typeof window.requestAnimationFrame !== 'function') {
    fitColumns()
    return
  }
  PALETTE.fitRaf = window.requestAnimationFrame(function () {
    PALETTE.fitRaf = 0
    if (!PALETTE.open || !PALETTE.list) return
    fitColumns()
  })
}

/** Drop a column re-fit that was waiting for the next frame. */
function cancelScheduledFit() {
  if (!PALETTE.fitRaf) return
  if (typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(PALETTE.fitRaf)
  }
  PALETTE.fitRaf = 0
}

/**
 * One list row. Clicking it switches, so the window is not keyboard-only.
 * @param {object} summary - the conversation this row is about.
 * @param {number} index - its place on the flat list, which is what the
 *   selection counts; the block it sits in is a drawing, not a position.
 * @param {object} section - the block this row is drawn under.
 * @returns {Element} the row.
 */
function buildRow(summary, index, section) {
  // The cursor cannot be on a row while it is standing on the seat, so a row
  // that happens to sit at the cursor's index is not the selected one. The
  // index keeps pointing at the seat's row so that leaving the seat upward
  // lands where the reader expects, and this is what keeps that bookkeeping
  // from painting a highlight on a row nobody selected.
  var selected = index === PALETTE.index && !PALETTE.onMore
  var row = document.createElement('div')
  Object.assign(row.style, PALETTE_UI.row)
  row.className = 'dshv-task-row'
  // Row spacing is the preference; the horizontal padding is chrome.
  row.style.paddingTop = settings.paletteRow + 'px'
  row.style.paddingBottom = settings.paletteRow + 'px'
  row.style.gridTemplateColumns = rowColumns()
  // A row in a block that is only there to be glanced at is dimmed as a
  // whole. The block answers "what is moving", and nothing in it needs the
  // reader; at full weight a list of them reads as a list of demands.
  if (section && section.kind === 'live') Object.assign(row.style, PALETTE_UI.rowLive)
  var liveStatus = statusOf(summary)
  if (liveStatus && liveStatus.key === 'done') {
    row.setAttribute('data-unread', 'true')
    Object.assign(row.style, PALETTE_UI.rowUnread)
  }
  row.setAttribute('role', 'option')
  row.setAttribute('aria-selected', selected ? 'true' : 'false')
  row.setAttribute('data-session-id', summary.id)

  if (PALETTE.renaming && PALETTE.renaming.id === summary.id) {
    row.appendChild(buildRenameInput())
  } else {
    var title = document.createElement('span')
    Object.assign(title.style, PALETTE_UI.title)
    title.style.gridColumn = columnOf('name')
    title.style.maxWidth = nameColumnMax()
    if (summary.id === PALETTE.here) {
      var tag = document.createElement('span')
      Object.assign(tag.style, PALETTE_UI.here)
      tag.textContent = paletteText('current')
      tag.setAttribute('data-role', 'here')
      title.appendChild(tag)
    }
    var named = document.createElement('span')
    Object.assign(named.style, PALETTE_UI.nameText)
    named.setAttribute('data-role', 'nameText')
    named.textContent = summary.displayTitle || (summary.blank ? paletteText('untitledSession') : summary.id)
    title.appendChild(named)
    if (PALETTE.mode === 'workspace' && PALETTE.pinned[summary.id]) {
      var pin = document.createElement('span')
      Object.assign(pin.style, PALETTE_UI.pinSuffix)
      pin.textContent = paletteText('pinned')
      pin.setAttribute('data-role', 'pin')
      title.appendChild(pin)
    }
    row.appendChild(title)
  }

  // The tag button: the conversation's tags when it has any, else the word
  // that opens the picker. The press is stopped so tagging never doubles as
  // switching to that conversation.
  var tagButton = document.createElement('span')
  Object.assign(tagButton.style, PALETTE_UI.tagButton)
  tagButton.style.gridColumn = columnOf('tags')
  tagButton.setAttribute('role', 'button')
  tagButton.setAttribute('data-role', 'row-tags')
  tagButton.setAttribute('title', paletteText('tagsButtonHint'))
  tagButton.setAttribute('aria-label', paletteText('tagsButtonHint'))
  var assignedTags = sessionTags(summary.id)
  if (!assignedTags.length) {
    tagButton.textContent = paletteText('tagsButton')
  } else {
    tagButton.style.borderColor = 'transparent'
    tagButton.style.padding = '0'
    for (var s = 0; s < assignedTags.length && s < 2; s++) {
      var assignedTag = assignedTags[s]
      var chip = document.createElement('span')
      Object.assign(chip.style, PALETTE_UI.tagChip, {
        color: assignedTag.color,
        borderColor: assignedTag.color + '55',
        background: assignedTag.color + '1c',
      })
      chip.textContent = assignedTag.name
      chip.setAttribute('data-role', 'row-tag')
      chip.setAttribute('data-tag-id', assignedTag.id)
      tagButton.appendChild(chip)
    }
    if (assignedTags.length > 2) {
      var more = document.createElement('span')
      Object.assign(more.style, PALETTE_UI.tagChip, { color: UI_INK.inkSoft, borderColor: UI_INK.line })
      more.textContent = '+' + (assignedTags.length - 2)
      tagButton.appendChild(more)
    }
  }
  tagButton.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    var name = summary.displayTitle || paletteText('untitledSession')
    openTagsWindow('session', summary.id, name)
  })
  row.appendChild(tagButton)
  PALETTE.columns.tags.push(tagButton)

  // The state chip is the status word alone; how long a turn has been going
  // belongs in the time column, where "x 分钟前" already sits. The start is the
  // one this plugin watched begin; a turn it met mid-flight has none, so the
  // time column keeps the plain relative time.
  var status = statusOf(summary)
  var liveSince = status && statusIsLive(status) ? runSince(summary.id) : 0
  if (status) {
    var chip = document.createElement('span')
    Object.assign(chip.style, PALETTE_UI.status, PALETTE_UI['status' + status.key[0].toUpperCase() + status.key.slice(1)])
    chip.style.gridColumn = columnOf('status')
    chip.setAttribute('title', status.key === 'done' ? paletteText('statusDoneHint') : status.text)
    var dot = document.createElement('span')
    Object.assign(dot.style, PALETTE_UI.statusDot)
    dot.setAttribute('aria-hidden', 'true')
    chip.appendChild(dot)
    var chipLabel = document.createElement('span')
    chipLabel.textContent = status.text
    chip.appendChild(chipLabel)
    row.appendChild(chip)
    PALETTE.columns.status.push(chip)
    // The opening beat points at this chip if the turn finished while the
    // reader was away. Collected here because this is the only place that
    // knows which status a chip stands for — a later lookup would be reading
    // the same answer twice and could disagree with the paint.
    if (status.key === 'done') PALETTE.doneChips.push(chip)
  }

  var when = relativeTime(summary.updatedAt)
  var turns = turnsOf(summary)
  // The cell is always drawn, empty while the count is still on its way: the
  // column is reserved for it, so the landed number fills this cell rather
  // than inserting a cell and re-fitting the list under the reader.
  var count = document.createElement('span')
  Object.assign(count.style, PALETTE_UI.turns)
  count.style.gridColumn = columnOf('turns')
  var turnsText = turns === null ? '' : turns + ' ' + paletteText('turnUnit')
  count.textContent = turnsText
  if (turnsText) count.setAttribute('title', turnsText)
  row.appendChild(count)
  PALETTE.columns.turns.push(count)
  PALETTE.turnCells[summary.id] = count
  var metaText = when
  if (liveSince) {
    var elapsed = elapsedText(Date.now() - liveSince)
    if (elapsed) metaText = paletteText('elapsedFor') + ' ' + elapsed
  }
  if (when || liveSince) {
    var meta = document.createElement('span')
    Object.assign(meta.style, PALETTE_UI.meta)
    meta.style.gridColumn = columnOf('meta')
    meta.textContent = metaText
    meta.setAttribute('title', metaText)
    row.appendChild(meta)
    PALETTE.columns.meta.push(meta)
    if (liveSince) {
      // The clock is registered on the stamp, not on the text: a turn still
      // inside its first minute shows the plain relative time now and must
      // pick up its first minute while the window is open.
      PALETTE.clocks.push({ chip: chip, meta: meta, when: when || '', since: liveSince })
    }
  }

  var actions = document.createElement('span')
  Object.assign(actions.style, PALETTE_UI.rowActions)
  actions.style.gridColumn = columnOf('actions')
  actions.setAttribute('data-role', 'row-actions')
  actions.appendChild(buildRowAction(paletteText('rowFork'), 'row-fork', paletteText('rowForkHint'), 'fork', function () {
    forkSessionRow(summary)
  }))
  actions.appendChild(buildRowAction(paletteText('rowArchive'), 'row-archive', paletteText('paletteArchive'), 'archive', function () {
    archiveRow(summary.id)
  }))
  actions.appendChild(buildRowAction(paletteText('rowHide'), 'row-hide', paletteText('rowHideHint'), 'hide', function () {
    hideSessionRow(summary)
  }))
  row.appendChild(actions)
  PALETTE.columns.actions.push(actions)

  // Each row is one CSS-grid row. The DOM stays in its semantic order
  // (name first), while the explicit columns put status in column 1; without
  // an explicit grid row, auto-placement can wrap that late-appended cell
  // into an implicit second row after the cursor has passed column 1. That
  // makes only status-bearing rows twice as tall.
  for (var c = 0; c < row.children.length; c++) row.children[c].style.gridRow = '1'
  paintRowSelection(row, selected)

  row.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    PALETTE.index = index
    openSession(summary.id)
  })
  return row
}

/**
 * Put one row into the selected or resting look.
 *
 * Selection is painted in place while the cursor moves, so both halves have
 * to be cleared here: the active background and its left bar, the title's
 * weight and colour, and the action buttons' contrast.
 * @param {Element} row - the row element.
 * @param {boolean} selected - whether the cursor is on this row.
 * @returns {void}
 */
function paintRowSelection(row, selected) {
  if (!row) return
  if (selected) {
    Object.assign(row.style, PALETTE_UI.rowActive)
  } else {
    row.style.background = ''
    row.style.boxShadow = row.getAttribute && row.getAttribute('data-unread') === 'true'
      ? PALETTE_UI.rowUnread.boxShadow
      : ''
  }
  var title = row.children && row.children[0]
  if (title && title.style && title.tagName !== 'INPUT') {
    Object.assign(title.style, PALETTE_UI.title)
    title.style.fontWeight = selected ? '500' : ''
    if (selected) Object.assign(title.style, PALETTE_UI.titleActive)
  }
  var actions = null
  for (var i = 0; i < row.children.length; i++) {
    var child = row.children[i]
    if (child.getAttribute && child.getAttribute('data-role') === 'row-actions') {
      actions = child
      break
    }
  }
  if (actions) actions.style.color = selected ? UI_INK.ink : UI_INK.inkFaint
}

var ROW_GLYPHS = {
  fork: 'M7 4v16M7 12c0-4.5 3.5-7.5 8-7.5M15 4.5l2.5 2.5-2.5 2.5',
  archive: 'M4 7h16v13H4zM3 4h18v3H3zM9 12h6',
  hide: 'M3 3l18 18M10.6 6.2A9.5 9.5 0 0 1 12 6c7 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.3 6.8A16.8 16.8 0 0 0 2 12s3 6 10 6c1.2 0 2.3-.2 3.4-.5M9.9 9.9a3 3 0 0 0 4.2 4.2',
}

/**
 * One small icon button in the row's action cell. The press is stopped so it
 * never doubles as opening the conversation.
 * @param {string} label - accessible name.
 * @param {string} role - data-role marker.
 * @param {string} hint - title / aria label.
 * @param {string} icon - glyph key.
 * @param {Function} handler - called on mousedown.
 * @returns {Element} the button.
 */
function buildRowAction(label, role, hint, icon, handler) {
  var button = document.createElement('span')
  Object.assign(button.style, PALETTE_UI.rowAction)
  button.className = 'dshv-task-action'
  button.setAttribute('data-role', role)
  button.setAttribute('title', hint)
  button.setAttribute('aria-label', hint)
  if (typeof document.createElementNS === 'function') {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', '15')
    svg.setAttribute('height', '15')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '1.7')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    svg.setAttribute('aria-hidden', 'true')
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', ROW_GLYPHS[icon] || '')
    svg.appendChild(path)
    button.appendChild(svg)
  } else {
    button.textContent = label
  }
  button.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    handler()
  })
  return button
}

/**
 * The name box that replaces a row's title while it is being renamed.
 *
 * Every key is stopped here, because this box is the only thing the user is
 * typing into: the window's own keys must not move the selection or jump
 * away while a name is half-typed, and the plugin's Escape handler must not
 * treat this box as a composer to be blurred. A press inside it is stopped
 * too, so clicking into the name does not switch conversations.
 * @returns {Element} the input, ready to be focused.
 */
function buildRenameInput() {
  var input = document.createElement('input')
  input.type = 'text'
  Object.assign(input.style, PALETTE_UI.renameInput)
  input.style.gridColumn = columnOf('name')
  input.style.maxWidth = nameColumnMax()
  input.value = PALETTE.renaming.value
  input.setAttribute('aria-label', paletteText('paletteRename'))
  input.addEventListener('input', function () {
    if (PALETTE.renaming) PALETTE.renaming.value = input.value
  })
  input.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  input.addEventListener('keydown', function (ev) {
    ev.stopPropagation()
    if (ev.key === 'Enter') {
      ev.preventDefault()
      commitRename()
      return
    }
    if (ev.key === 'Escape') {
      ev.preventDefault()
      cancelRename()
    }
  })
  PALETTE.renameInput = input
  return input
}

/**
 * Put the caret in the name box, with the whole name selected the first time
 * so that typing replaces it. A repaint mid-edit keeps the draft and puts the
 * caret back at the end instead, because the user is already typing.
 * @returns {void}
 */
function focusRename() {
  var input = PALETTE.renameInput
  var renaming = PALETTE.renaming
  if (!input || !renaming || typeof input.focus !== 'function') return
  input.focus()
  if (renaming.fresh) {
    renaming.fresh = false
    if (typeof input.select === 'function') input.select()
    return
  }
  if (typeof input.setSelectionRange === 'function') {
    var end = String(input.value || '').length
    try {
      input.setSelectionRange(end, end)
    } catch (error) {
      /* not a text field after all; nothing to place */
    }
  }
}

/**
 * Start renaming the selected conversation.
 * @returns {boolean} whether there is a row to rename.
 */
function beginRename() {
  var row = selectedRow()
  if (!row) return false
  PALETTE.renaming = { id: row.id, value: String(row.displayTitle || ''), fresh: true, busy: false }
  renderPalette()
  return true
}

/** Drop the edit and repaint the row as it was. */
function cancelRename() {
  if (!PALETTE.renaming) return
  PALETTE.renaming = null
  renderPalette()
}

/**
 * Hand the typed name to the host.
 *
 * An empty name is refused rather than sent — the host would reject it, and
 * a conversation with no name is a row nobody can find again. An unchanged
 * name just closes the box: the host accepts it, but there is nothing to say.
 * @returns {void}
 */
function commitRename() {
  var renaming = PALETTE.renaming
  if (!renaming || renaming.busy) return
  var title = String(renaming.value).trim()
  if (!title) {
    setPaletteNotice(paletteText('renameNoName'))
    return
  }
  var row = selectedRow()
  if (row && row.id === renaming.id && title === String(row.displayTitle || '').trim()) {
    cancelRename()
    return
  }
  renaming.busy = true
  setPaletteNotice(paletteText('renameBusy'))
  renameSession(renaming.id, title, function (error) {
    var current = PALETTE.renaming
    if (!current || current.id !== renaming.id) return
    if (error) {
      current.busy = false
      setPaletteNotice(error)
      return
    }
    cancelRename()
  })
}

/**
 * Archive the selected row, with the footer saying what happened.
 *
 * The window is left open on purpose. The feed does the removing — the host
 * drops the row once the archive set moves, and the window's own
 * subscription repaints it — so this never edits the list itself, and a
 * failure leaves the row exactly where it was for a second try.
 * @returns {boolean} whether there was a row to archive.
 */
function archiveSelected() {
  var row = selectedRow()
  if (!row) return false
  return archiveRow(row.id)
}

/**
 * Archive one conversation through the host, by id.
 * @param {string} id - session id.
 * @returns {boolean} whether a request was started.
 */
function archiveRow(id) {
  if (!id) return false
  setPaletteNotice(paletteText('archiveBusy'))
  archiveSession(id, function (error) {
    if (error) {
      setPaletteNotice(error)
      return
    }
    if (state.debug) console.log('[dsh-vim] archived', id)
    refreshPalette()
  })
  return true
}

/**
 * Toggle the host pin on the selected row.
 *
 * Pinning lifts the row to the top of its workspace; unpinning puts it back
 * at the place the fixed order ledger always kept for it. The host owns the
 * pin record, so the sidebar and this window never disagree about it.
 * @returns {boolean} whether there was a row to toggle.
 */
function togglePinSelected() {
  var row = selectedRow()
  if (!row) return false
  var pinned = !!PALETTE.pinned[row.id]
  setSessionPinned(row.id, !pinned, function (error) {
    if (error) {
      setPaletteNotice(error)
      return
    }
    refreshPalette()
  })
  return true
}

/**
 * Say something in the footer. The next repaint restores the hint, so a
 * notice lives exactly as long as the state that produced it.
 * @param {string} text - the line to show.
 * @returns {void}
 */
function setPaletteNotice(text) {
  if (PALETTE.footer) PALETTE.footer.textContent = text
}

/**
 * Put this repaint's measurements away, ready for the next one.
 *
 * The shared column tracks are fitted once per repaint off whatever is
 * actually on screen, and a cell can only report the width its own text
 * needs while it sits in an unfitted track. Two places stop showing rows
 * and both must put that back: a repaint about to begin, and the window
 * closing for good. Keeping either honest used to mean editing both.
 *
 * @returns {void}
 */
function resetPaintScratch() {
  PALETTE.tracks = { tags: 'auto', status: 'auto', turns: 'auto', meta: 'auto', actions: 'auto' }
  PALETTE.template = ''
  PALETTE.columns = { tags: [], status: [], turns: [], meta: [], actions: [] }
  PALETTE.clocks = []
  /**
   * The "just finished" chips of this repaint, in draw order.
   *
   * Kept as the elements themselves, not looked up later: the beat on window
   * open needs the nodes actually on screen, and re-finding them through a
   * selector would be a second reading of what `buildRow` already knew.
   */
  PALETTE.doneChips = []
  PALETTE.nodesById = Object.create(null)
  PALETTE.turnCells = Object.create(null)
  PALETTE.moreHeader = null
  cancelScheduledFit()
}

/**
 * What the window would be drawing right now, as one string.
 *
 * The feeds can announce a change that touches nothing on screen. Comparing
 * this against the last paint lets a no-op update skip the whole DOM rebuild
 * and its column measurement. The selection is deliberately left out: it is
 * painted in place and must not turn a feed tick into a rebuild.
 * @returns {string} the painted content.
 */
/** Last settings text, keyed by the (immutable) settings object it came from. */
var settingsSig = { value: null, text: '' }

/** One row's tags, flattened for the paint signature. */
function rowTagSignature(id) {
  var list = sessionTags(id)
  var parts = []
  for (var i = 0; i < list.length; i++) parts.push(list[i].id + ':' + list[i].name + ':' + list[i].color)
  return parts.join(',')
}

function paletteSignature() {
  var settingsText
  if (settingsSig.value === settings) {
    settingsText = settingsSig.text
  } else {
    settingsText = JSON.stringify(settings)
    settingsSig.value = settings
    settingsSig.text = settingsText
  }
  var parts =
    settingsText + '\u0002' + PALETTE.here + '\u0002' + PALETTE.mode + '\u0002' + PALETTE.query
    + '\u0002' + JSON.stringify(PALETTE.hiddenWorkspaces) + '\u0002' + paletteHeadline()
    + '\u0002' + PALETTE.rows.length + '\u0002' + PALETTE.pool.length
    + '\u0002' + PALETTE.view
    + '\u0002' + (PALETTE.visibility && PALETTE.visibility.prev
      ? PALETTE.visibility.prev.day + ':' + PALETTE.visibility.prev.ids.length
      : '')
  for (var i = 0; i < PALETTE.rows.length; i++) {
    var row = PALETTE.rows[i]
    var status = statusOf(row)
    var turns = turnsOf(row)
    parts += '\u0002' + row.id + '\u0001' + String(row.displayTitle || '') + '\u0001'
      + String(Number(row.updatedAt) || 0) + '\u0001' + (status ? status.key + ':' + status.text : '')
      + '\u0001' + rowTagSignature(row.id) + '\u0001'
      + (turns === null ? '' : String(turns)) + '\u0001' + (PALETTE.pinned[row.id] ? '1' : '')
  }
  for (var s = 0; s < PALETTE.sections.length; s++) {
    var section = PALETTE.sections[s]
    parts += '\u0002[' + section.kind + ':' + (section.label || '')
      + ':' + (section.info || '')
      + ':' + (section.count === undefined ? '' : section.count)
      + ':' + (section.key ? String(requirementCount(section.key)) : '') + ']'
  }
  return parts
}

/** Paint the header's restore / back-to-today toggle from the visibility store. */
function paintRestoreButton() {
  var button = PALETTE.restoreButton
  if (!button) return
  var st = PALETTE.visibility
  var restore = PALETTE.view === 'restore'
  var hasPrev = prevIds(st).length > 0
  button.style.display = hasPrev || restore ? '' : 'none'
  var text = paletteText(restore ? 'restoreToday' : 'restoreLast')
  if (button.textContent !== text) button.textContent = text
  var hint = paletteText('restoreHintDay')
  if (st && st.prev && st.prev.day) hint = hint.replace('{day}', st.prev.day)
  if (button.getAttribute('title') !== hint) {
    button.setAttribute('title', hint)
    button.setAttribute('aria-label', hint)
  }
}

/** Repaint the list from `PALETTE.sections`; cheap enough at this size. */
function renderPalette(signature) {
  if (!PALETTE.list) return
  var list = PALETTE.list
  list.textContent = ''
  PALETTE.renameInput = null
  PALETTE.nodes = []
  var onScreen = currentSession()
  PALETTE.here = onScreen ? onScreen.id : ''
  resetPaintScratch()
  paintRestoreButton()
  var total = PALETTE.pool.length
  if (PALETTE.label) PALETTE.label.textContent = paletteHeadline()
  if (PALETTE.count) {
    // While older rows are still hidden, say so: loaded of total.
    PALETTE.count.textContent = !total
      ? ''
      : PALETTE.rows.length < total
        ? PALETTE.rows.length + ' / ' + total
        : String(total)
  }
  if (PALETTE.footer) PALETTE.footer.textContent = paletteHint()
  if (!PALETTE.rows.length) {
    var empty = document.createElement('div')
    Object.assign(empty.style, PALETTE_UI.empty)
    empty.textContent = paletteQuery() ? paletteText('searchEmpty') : paletteText('tasksEmpty')
    list.appendChild(empty)
    PALETTE.painted = signature || paletteSignature()
    PALETTE.activeIndex = PALETTE.index
    PALETTE.activeOnMore = PALETTE.onMore
    return
  }
  // Headers are drawn between the rows they label, and the row index is
  // carried alongside: the selection counts conversations, not elements, so
  // `PALETTE.nodes` is what "the selected row" means from here on. Every
  // block has its own heading — a workspace, a legacy block, or More.
  var at = 0
  for (var i = 0; i < PALETTE.sections.length; i++) {
    var section = PALETTE.sections[i]
    list.appendChild(buildSectionHeader(section))
    for (var j = 0; j < section.rows.length; j++) {
      var node = buildRow(section.rows[j], at, section)
      list.appendChild(node)
      PALETTE.nodes.push(node)
      PALETTE.nodesById[section.rows[j].id] = node
      at++
    }
  }
  // Only now can the cells say how wide their columns have to be.
  fitColumns()
  scrollSelectionIntoView()
  focusRename()
  startClock()
  // A repaint replaces every chip on the list, so a beat still in flight has
  // to be put on the new ones — otherwise a feed update in the first second
  // would cut the one cue the window opened with.
  if (donePulse.start) {
    paintDonePulse(donePulseAmount((Date.now() - donePulse.start) / DONE_PULSE_MS))
  }
  PALETTE.painted = signature || paletteSignature()
  PALETTE.activeIndex = PALETTE.index
  PALETTE.activeOnMore = PALETTE.onMore
}

/**
 * Whether the "More" seat has anything left to give.
 *
 * This is what decides if it is a place the keyboard can stand on, and it is
 * read in three places that must agree: the heading's own affordances, the
 * movement keys, and the hint line.
 * @returns {boolean} whether more conversations are behind the seat.
 */
function moreReachable() {
  if (PALETTE.mode === 'workspace') return false
  return PALETTE.olderShown < PALETTE.older.length
}

/**
 * One block heading. It is not selectable and not a row: it names the block
 * underneath it and, for the "More" seat, says how much is behind it. The
 * name is its own element so a long folder can be ellipsised without taking
 * the count with it.
 *
 * The "More" seat is the one heading that takes a press, because it is the
 * only way to reach what is behind it — so it is also the only one that
 * offers a pointer, and the only one the keyboard can stand on, and both
 * only while there is something behind it to reach for.
 * @param {object} section - one block from `paletteSections`.
 * @returns {Element} the heading.
 */
function buildSectionHeader(section) {
  var header = document.createElement('div')
  Object.assign(header.style, PALETTE_UI.sectionHeader)
  if (section.kind === 'more') {
    Object.assign(header.style, PALETTE_UI.sectionMore)
    PALETTE.moreHeader = header
  }
  var selected = section.kind === 'more' && PALETTE.onMore
  var name = document.createElement('span')
  Object.assign(name.style, PALETTE_UI.sectionName)
  name.setAttribute('data-role', 'section-name')
  name.textContent = section.kind === 'more' ? paletteText('groupMore') : section.label
  if (section.kind === 'workspace') {
    var title = document.createElement('span')
    Object.assign(title.style, PALETTE_UI.sectionTitle)
    title.appendChild(buildFolderIcon())
    title.appendChild(name)
    header.appendChild(title)
    if (section.key) {
      header.appendChild(buildWorkspaceTagButton(section))
      var add = document.createElement('span')
      Object.assign(add.style, PALETTE_UI.sectionAdd)
      add.className = 'dshv-task-add'
      add.textContent = '+ ' + paletteText('newSession')
      add.setAttribute('role', 'button')
      add.setAttribute('data-role', 'workspace-new-session')
      add.setAttribute('data-workspace-id', section.key)
      add.setAttribute('title', paletteText('workspaceNewSession'))
      add.setAttribute('aria-label', paletteText('workspaceNewSession'))
      add.addEventListener('mousedown', function (ev) {
        ev.preventDefault()
        ev.stopPropagation()
        createSessionInPalette(section.key)
      })
      header.appendChild(add)
      var confirming = PALETTE.deleteConfirm === section.key
      if (confirming) {
        var confirmDelete = document.createElement('span')
        Object.assign(confirmDelete.style, PALETTE_UI.sectionDelete, PALETTE_UI.sectionDeleteConfirm)
        confirmDelete.className = 'dshv-task-delete'
        confirmDelete.textContent = paletteText('workspaceDeleteConfirm')
        confirmDelete.setAttribute('role', 'button')
        confirmDelete.setAttribute('data-role', 'workspace-delete-confirm')
        confirmDelete.setAttribute('data-workspace-id', section.key)
        confirmDelete.setAttribute('title', paletteText('workspaceDeleteAsk') + section.label + '?')
        confirmDelete.setAttribute('aria-label', paletteText('workspaceDeleteConfirm'))
        confirmDelete.addEventListener('mousedown', function (ev) {
          ev.preventDefault()
          ev.stopPropagation()
          requestWorkspaceDelete(section.key, section.label)
        })
        header.appendChild(confirmDelete)
        var cancelDelete = document.createElement('span')
        Object.assign(cancelDelete.style, PALETTE_UI.sectionDelete)
        cancelDelete.className = 'dshv-task-delete'
        cancelDelete.textContent = paletteText('workspaceDeleteCancel')
        cancelDelete.setAttribute('role', 'button')
        cancelDelete.setAttribute('data-role', 'workspace-delete-cancel')
        cancelDelete.setAttribute('data-workspace-id', section.key)
        cancelDelete.setAttribute('title', paletteText('workspaceDeleteCancel'))
        cancelDelete.setAttribute('aria-label', paletteText('workspaceDeleteCancel'))
        cancelDelete.addEventListener('mousedown', function (ev) {
          ev.preventDefault()
          ev.stopPropagation()
          PALETTE.deleteConfirm = null
          renderPalette()
        })
        header.appendChild(cancelDelete)
      } else {
        var del = document.createElement('span')
        Object.assign(del.style, PALETTE_UI.sectionDelete)
        del.className = 'dshv-task-delete'
        del.textContent = paletteText('workspaceDelete')
        del.setAttribute('role', 'button')
        del.setAttribute('data-role', 'workspace-delete')
        del.setAttribute('data-workspace-id', section.key)
        del.setAttribute('title', paletteText('workspaceDeleteHint'))
        del.setAttribute('aria-label', paletteText('workspaceDeleteHint'))
        del.addEventListener('mousedown', function (ev) {
          ev.preventDefault()
          ev.stopPropagation()
          PALETTE.deleteConfirm = section.key
          renderPalette()
        })
        header.appendChild(del)
      }
    }
    var spacer = document.createElement('span')
    Object.assign(spacer.style, PALETTE_UI.sectionSpacer)
    header.appendChild(spacer)
  } else {
    header.appendChild(name)
  }
  if (section.info) {
    var info = document.createElement('span')
    Object.assign(info.style, PALETTE_UI.sectionInfo)
    info.textContent = section.info
    info.setAttribute('data-role', 'section-info')
    header.appendChild(info)
  }
  if (section.kind === 'more' && section.count > 0) {
    var count = document.createElement('span')
    Object.assign(count.style, PALETTE_UI.sectionCount)
    count.setAttribute('data-role', 'section-count')
    count.style.marginLeft = 'auto'
    count.textContent = String(section.count)
    header.appendChild(count)
  }
  var openable = section.kind === 'more' && section.count > 0
  if (openable) header.style.cursor = 'pointer'
  // The seat can be stood on, so it has to say so when it is: without this
  // the cursor would move onto a heading that looked exactly like the
  // headings it is not allowed to stand on, and the reader would have no way
  // to tell that `d` is what put them there.
  if (selected) {
    Object.assign(header.style, PALETTE_UI.sectionActive)
    header.setAttribute('aria-selected', 'true')
  }
  // A heading is a divider, not a target: a press on it must not switch to
  // the row above or below it, and the pointer must not offer one. The "More"
  // seat is the exception, and only because it has something to give.
  header.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    if (openable) revealMore()
  })
  return header
}

/**
 * The host sidebar's own closed-folder icon: the same 16px artwork, 1px
 * stroke and non-scaling stroke as the workspace rows in the sidebar use.
 * Without SVG support it degrades to a plain neutral mark.
 * @returns {Element} the icon wrapper.
 */
function buildFolderIcon() {
  var host = document.createElement('span')
  Object.assign(host.style, PALETTE_UI.sectionFolder)
  host.setAttribute('aria-hidden', 'true')
  host.setAttribute('data-role', 'section-folder')
  if (typeof document.createElementNS === 'function') {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', '16')
    svg.setAttribute('height', '16')
    svg.setAttribute('viewBox', '0 0 16 16')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke-width', '1')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('focusable', 'false')
    var outline = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    outline.setAttribute('vector-effect', 'non-scaling-stroke')
    outline.setAttribute('d', 'M1.50439 3.11059C1.50439 2.55831 1.95211 2.1106 2.50439 2.1106H5.43389C5.67773 2.1106 5.91318 2.19969 6.09593 2.36113L7.71649 3.79265C7.89924 3.95409 8.1347 4.04319 8.3785 4.04319H13.4958C14.0481 4.04319 14.4958 4.4909 14.4958 5.04319V12.8894C14.4958 13.4417 14.0481 13.8894 13.4958 13.8894H2.50439C1.95211 13.8894 1.50439 13.4417 1.50439 12.8894V4.04319V3.11059Z')
    outline.setAttribute('stroke', 'currentColor')
    svg.appendChild(outline)
    var fold = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    fold.setAttribute('vector-effect', 'non-scaling-stroke')
    fold.setAttribute('d', 'M3.63501 7.66614H12.3647')
    fold.setAttribute('stroke', 'currentColor')
    svg.appendChild(fold)
    host.appendChild(svg)
  } else {
    host.textContent = '\u25B8'
  }
  return host
}

/**
 * The workspace heading's tag control: the workspace's chips when it has
 * any, otherwise the word that opens the picker. Pressing it opens the same
 * tags popup conversations use, aimed at the workspace.
 * @param {object} section - one workspace block.
 * @returns {Element} the tag control.
 */
function buildWorkspaceTagButton(section) {
  var button = document.createElement('span')
  Object.assign(button.style, PALETTE_UI.tagButton, PALETTE_UI.sectionTags)
  button.setAttribute('role', 'button')
  button.setAttribute('data-role', 'workspace-tags')
  button.setAttribute('data-workspace-id', section.key)
  button.setAttribute('title', paletteText('workspaceTagsButtonHint'))
  button.setAttribute('aria-label', paletteText('workspaceTagsButtonHint'))
  var assigned = workspaceTags(section.key)
  if (!assigned.length) {
    button.textContent = paletteText('tagsButton')
    button.style.borderColor = 'transparent'
    button.style.padding = '0'
  } else {
    for (var i = 0; i < assigned.length && i < 2; i++) {
      var tag = assigned[i]
      var chip = document.createElement('span')
      Object.assign(chip.style, PALETTE_UI.tagChip, {
        color: tag.color,
        borderColor: tag.color + '55',
        background: tag.color + '1c',
      })
      chip.textContent = tag.name
      chip.setAttribute('data-role', 'workspace-tag')
      chip.setAttribute('data-tag-id', tag.id)
      button.appendChild(chip)
    }
    if (assigned.length > 2) {
      var more = document.createElement('span')
      Object.assign(more.style, PALETTE_UI.tagChip, { color: UI_INK.inkSoft, borderColor: UI_INK.line })
      more.textContent = '+' + (assigned.length - 2)
      button.appendChild(more)
    }
  }
  button.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    openTagsWindow('workspace', section.key, section.label)
  })
  return button
}

/**
 * Keep the cursor visible when the list is longer than the panel.
 *
 * The seat is not in `PALETTE.nodes`, so it is found as the heading it is
 * when the cursor is standing on it — otherwise `d` onto the seat would
 * leave it below the fold and the reader would see the cursor vanish.
 * @returns {void}
 */
function scrollSelectionIntoView() {
  var node = PALETTE.onMore ? moreHeadingNode() : PALETTE.nodes[PALETTE.index]
  if (node && typeof node.scrollIntoView === 'function') {
    node.scrollIntoView({ block: 'nearest' })
  }
}

/**
 * The "More" heading element currently on screen, or null.
 *
 * Headings carry no session id, so the seat is found by the label it paints
 * rather than by a marker — the same way a reader finds it.
 * @returns {Element|null} the heading.
 */
function moreHeadingNode() {
  if (!PALETTE.list || typeof PALETTE.list.children === 'undefined') return null
  var label = paletteText('groupMore')
  var nodes = PALETTE.list.children
  for (var i = 0; i < nodes.length; i++) {
    var node = nodes[i]
    var first = node.children && node.children[0]
    if (first && String(first.textContent) === label) return node
  }
  return null
}

/**
 * Re-read both feeds, holding the selection on the same conversation and
 * the depth the user had already reached. The newest conversations stay
 * visible even if the pool grew underneath them.
 */
/**
 * Re-read both feeds, holding the selection on the same conversation and
 * the depth the reader had already reached.
 *
 * The depth is held across a refresh so a run finishing in another
 * conversation does not collapse the list under the reader's hands; and the
 * selection is re-found by id, because a feed update can move a row inside
 * its folder without the conversation changing.
 */
function refreshPalette() {
  if (!PALETTE.open) return
  var current = selectedRow()
  var currentId = current ? current.id : null
  var refreshed = refreshVisibilityPools()
  var blocks = refreshed.blocks
  PALETTE.mine = blocks.mine
  PALETTE.live = blocks.live
  if (refreshed.grouped) {
    PALETTE.today = []
    PALETTE.stale = false
    PALETTE.older = []
    PALETTE.olderShown = 0
  } else {
    PALETTE.today = blocks.today
    PALETTE.stale = blocks.stale
    PALETTE.older = blocks.older
    PALETTE.olderShown = Math.min(PALETTE.olderShown, PALETTE.older.length)
  }
  rebuildRows()
  var index = 0
  for (var i = 0; i < PALETTE.rows.length; i++) {
    if (PALETTE.rows[i].id === currentId) {
      index = i
      break
    }
  }
  // A cursor standing on the seat stays there across a repaint: it is a
  // place like any other, and a feed update in some other conversation must
  // not quietly move the reader off it and back onto a row. The seat only
  // goes away when it has nothing left behind it, and then the cursor lands
  // on the last row, which is where the seat was.
  if (PALETTE.onMore && moreReachable()) {
    PALETTE.index = moreSeatAt()
  } else {
    PALETTE.onMore = false
    PALETTE.index = index
  }
  var hereNow = currentSession()
  var hereId = hereNow ? hereNow.id : ''
  if (PALETTE.config.open) renderConfig()
  if (hereId !== PALETTE.here) {
    renderPalette()
  } else {
    var signature = paletteSignature()
    if (signature !== PALETTE.painted) renderPalette(signature)
  }
}

/**
 * The conversation under the cursor, or null when the cursor is standing on
 * the "More" seat.
 *
 * Every key that acts on "the selected conversation" asks this rather than
 * indexing `PALETTE.rows` itself. Standing on the seat must not quietly act
 * on the row above it — renaming, archiving or re-staging the conversation
 * the reader has already stepped past is exactly the kind of accident a
 * cursor that means two things invites. One accessor, one answer.
 * @returns {object|null} the selected summary, or null.
 */
function selectedRow() {
  if (PALETTE.onMore) return null
  return PALETTE.rows[PALETTE.index] || null
}

/**
 * Where the "More" seat stands in the row order, as a row index.
 *
 * The seat is drawn above the rows it has revealed, so it is a position in
 * the list rather than a thing bolted on the end: the revealed rows are the
 * tail of `PALETTE.rows`, so the seat belongs immediately in front of them.
 * With nothing revealed yet that is the end of the list, which is where a
 * reader looking for more would be standing anyway.
 * @returns {number} the index the seat occupies, equal to `rows.length` when
 *   the seat is after every row.
 */
function moreSeatAt() {
  if (PALETTE.mode === 'workspace') return PALETTE.rows.length
  return PALETTE.rows.length - PALETTE.olderShown
}

/**
 * Move the selection, wrapping at both ends.
 *
 * Walking the list never changes how much of it is loaded. Reaching the last
 * row is not an instruction to go and fetch the next batch: a key that
 * changes the length of the list under the cursor is a key whose result the
 * reader cannot predict, and the "More" seat is already on screen saying in
 * numbers that there is more. Loading more is a decision, so it is a press
 * on that seat, or a confirmation while standing on it, and nothing else.
 *
 * The seat is one more place to stand while there is something behind it, and
 * it sits where it is drawn: between the rows above it and the rows it has
 * revealed. So the walk runs over `count + 1` places, one of which is the
 * seat, and the wrap goes round all of them. The seat is a place like any
 * other — stepping on and off it changes nothing but where the cursor is —
 * which is what lets the keyboard reach it without any key gaining a second
 * meaning.
 * @param {number} delta - places to move, positive is down.
 */
function moveSelection(delta) {
  if (!PALETTE.rows.length) return
  var count = PALETTE.rows.length
  var seatAt = moreReachable() ? moreSeatAt() : -1
  if (seatAt < 0) {
    // No seat to stand on. A cursor that was on one — because the batch it
    // opened turned out to be the last — comes off it here, or the flag
    // would outlive the seat and go on suppressing the selected row.
    PALETTE.onMore = false
    var plain = (PALETTE.index + delta) % count
    if (plain < 0) plain += count
    if (plain === PALETTE.index) return
    PALETTE.index = plain
    paintSelection()
    return
  }
  // Walk space: positions 0..count, where `seatAt` is the seat and every
  // other position is a row. The rows keep their order, with one slot
  // inserted for the seat.
  var at = PALETTE.onMore ? seatAt : PALETTE.index < seatAt ? PALETTE.index : PALETTE.index + 1
  var places = count + 1
  var next = (at + delta) % places
  if (next < 0) next += places
  if (next === at) return
  if (next === seatAt) {
    PALETTE.onMore = true
    paintSelection()
    return
  }
  PALETTE.onMore = false
  PALETTE.index = next < seatAt ? next : next - 1
  paintSelection()
}

/**
 * Move the highlight to wherever the cursor now stands, in place.
 *
 * A step down the list changes one highlight, not the list: rebuilding every
 * row and measuring every column for a keypress was the slowest thing this
 * window did. Only the old and new marks are touched, and only the selected
 * row is scrolled into view.
 * @returns {void}
 */
function paintSelection() {
  if (!PALETTE.list) return
  if (PALETTE.activeOnMore) {
    if (PALETTE.moreHeader) {
      PALETTE.moreHeader.style.background = ''
      PALETTE.moreHeader.style.borderRadius = ''
      PALETTE.moreHeader.style.opacity = '0.62'
      if (typeof PALETTE.moreHeader.removeAttribute === 'function') {
        PALETTE.moreHeader.removeAttribute('aria-selected')
      }
    }
  } else {
    var before = PALETTE.nodes[PALETTE.activeIndex]
    if (before) {
      paintRowSelection(before, false)
      before.setAttribute('aria-selected', 'false')
    }
  }
  if (PALETTE.onMore) {
    if (PALETTE.moreHeader) {
      Object.assign(PALETTE.moreHeader.style, PALETTE_UI.sectionActive)
      PALETTE.moreHeader.setAttribute('aria-selected', 'true')
    }
  } else {
    var after = PALETTE.nodes[PALETTE.index]
    if (after) {
      paintRowSelection(after, true)
      after.setAttribute('aria-selected', 'true')
    }
  }
  PALETTE.activeIndex = PALETTE.index
  PALETTE.activeOnMore = PALETTE.onMore
  scrollSelectionIntoView()
}

/**
 * Act on whatever the selection is standing on.
 *
 * One entry point for the three keys that mean "go" — the open key, the
 * switch key and Enter — because the seat and a conversation are the two
 * things that can be under the cursor and each has exactly one meaning for
 * them. Keeping the branch here is what stops each key from having to know
 * about the seat.
 * @returns {boolean} whether anything was there to act on.
 */
function activateSelection() {
  if (PALETTE.onMore) return revealMore()
  var row = PALETTE.rows[PALETTE.index]
  if (!row) return false
  return openSession(row.id)
}

/**
 * Mount the window and read the feed. Rolling state is torn down first:
 * a scroll animation must not keep running behind a modal panel.
 * @returns {boolean} whether the window is now open.
 */
function openPalette() {
  if (PALETTE.open) return true
  // The board takes the whole keyboard and answers Escape; a second overlay
  // on top of it would leave two windows claiming the same presses.
  if (boardIsOpen()) return false
  if (!taskServices()) return false
  // A host that had not published the status source when this plugin woke
  // up gets a watch now: without one, no row could ever show a clock.
  watchRuns()
  stopHold()
  stopAnim()
  // The window is modal, so whatever else was being typed into is no longer
  // the user's target: a switch out of it must not hand the box its focus.
  clearFocusRequest()
  var saved = readVisibility()
  PALETTE.view = visibilityView(saved) === 'restore' && prevIds(saved).length ? 'restore' : 'today'
  PALETTE.visibility = null
  PALETTE.hiddenWorkspaces = readHiddenWorkspaces()
  PALETTE.query = ''
  var refreshed = refreshVisibilityPools()
  var blocks = refreshed.blocks
  PALETTE.mine = blocks.mine
  PALETTE.live = blocks.live
  if (refreshed.grouped) {
    PALETTE.today = []
    PALETTE.stale = false
    PALETTE.older = []
    PALETTE.olderShown = 0
  } else {
    PALETTE.today = blocks.today
    PALETTE.stale = blocks.stale
    PALETTE.older = blocks.older
    PALETTE.olderShown = 0
  }
  rebuildRows()
  // The window opens pointing at the first thing that is waiting on the
  // reader, when there is one. That is the queue behaviour the window is for:
  // dealing with a row takes it out of the block, so the next press of `f`
  // lands on the next thing owed without the reader holding a position in
  // their head. With nothing owed it falls back to where they already are,
  // which is what the window did before.
  PALETTE.index = PALETTE.mode === 'workspace' ? hereIndex(PALETTE.rows) : firstOwedIndex(PALETTE.rows)
  PALETTE.onMore = false
  PALETTE.open = true
  PALETTE.renaming = null
  PALETTE.renameInput = null
  PALETTE.deleteConfirm = null
  PALETTE.workspaceBusy = false
  PALETTE.unsubscribes = []

  var host = document.createElement('div')
  Object.assign(host.style, PALETTE_UI.backdrop)
  var panel = document.createElement('div')
  Object.assign(panel.style, PALETTE_UI.panel)
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', paletteText('tasks'))
  // The handle for the rules every window of this plugin shares - the
  // scroller bars and the word shade (see `installWindowCSS`).
  panel.className = 'dshv-window'
  // One font size on the panel; everything inside is sized in em and scales
  // with it, so the whole window reads as one piece at any size.
  panel.style.fontSize = settings.paletteFont + 'px'
  sizePanel(panel)
  placePanel(host, panel)
  var header = document.createElement('div')
  Object.assign(header.style, PALETTE_UI.header)
  header.setAttribute('data-role', 'header')
  var title = document.createElement('span')
  Object.assign(title.style, PALETTE_UI.headerTitle)
  title.textContent = paletteText('paletteTitle')
  title.setAttribute('data-role', 'header-title')
  var label = document.createElement('span')
  // Filled by the first repaint: it is a sentence about what is waiting, and
  // that is not known until the blocks have been read.
  Object.assign(label.style, PALETTE_UI.headerSummary)
  label.setAttribute('data-role', 'header-summary')
  var count = document.createElement('span')
  Object.assign(count.style, PALETTE_UI.headerCount)
  count.setAttribute('data-role', 'count')
  var spacer = document.createElement('span')
  Object.assign(spacer.style, PALETTE_UI.headerSpacer)
  var searchInput = document.createElement('input')
  searchInput.type = 'text'
  Object.assign(searchInput.style, PALETTE_UI.searchInput)
  searchInput.setAttribute('placeholder', paletteText('searchPlaceholder'))
  searchInput.setAttribute('aria-label', paletteText('search'))
  searchInput.setAttribute('data-role', 'search')
  searchInput.value = ''
  searchInput.addEventListener('focus', function () {
    searchInput.style.borderColor = UI_INK.accent
  })
  searchInput.addEventListener('blur', function () {
    searchInput.style.borderColor = UI_INK.line
  })
  searchInput.addEventListener('input', function () {
    PALETTE.query = String(searchInput.value || '')
    refreshViewHoldingSelection()
  })
  searchInput.addEventListener('keydown', function (ev) {
    ev.stopPropagation()
    if (ev.key === 'Enter') {
      ev.preventDefault()
      // Leaving the search returns the keys to the window: d / e scroll the
      // page again, and the filtered list stays where it is.
      if (typeof searchInput.blur === 'function') searchInput.blur()
    } else if (ev.key === 'Escape') {
      ev.preventDefault()
      if (String(searchInput.value || '')) {
        clearPaletteQuery()
      } else {
        closePalette()
      }
    }
  })
  searchInput.addEventListener('mousedown', function (ev) {
    ev.stopPropagation()
  })
  var restoreButton = document.createElement('span')
  Object.assign(restoreButton.style, PALETTE_UI.headerTextButton)
  restoreButton.className = 'dshv-task-header-btn'
  restoreButton.setAttribute('role', 'button')
  restoreButton.setAttribute('data-role', 'f-restore')
  restoreButton.style.display = 'none'
  restoreButton.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    if (!PALETTE.open) return
    var st = PALETTE.visibility || readVisibility()
    if (PALETTE.view === 'restore') {
      PALETTE.view = 'today'
    } else {
      if (!prevIds(st).length) return
      PALETTE.view = 'restore'
    }
    setVisibilityView(st, PALETTE.view)
    refreshPalette()
  })
  var addWorkspaceButton = document.createElement('span')
  Object.assign(addWorkspaceButton.style, PALETTE_UI.headerTextButton)
  addWorkspaceButton.className = 'dshv-task-header-btn'
  addWorkspaceButton.textContent = paletteText('workspaceAdd')
  addWorkspaceButton.setAttribute('role', 'button')
  addWorkspaceButton.setAttribute('data-role', 'workspace-add')
  addWorkspaceButton.setAttribute('title', paletteText('workspaceAdd'))
  addWorkspaceButton.setAttribute('aria-label', paletteText('workspaceAdd'))
  addWorkspaceButton.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    requestWorkspaceAdd()
  })
  var newButton = document.createElement('span')
  Object.assign(newButton.style, PALETTE_UI.headerButton)
  newButton.className = 'dshv-task-header-btn'
  newButton.textContent = '+'
  newButton.setAttribute('data-role', 'new-session')
  newButton.setAttribute('title', paletteText('newSession'))
  newButton.setAttribute('aria-label', paletteText('newSession'))
  newButton.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    createSessionInPalette()
  })
  var configButton = document.createElement('span')
  Object.assign(configButton.style, PALETTE_UI.headerButton)
  configButton.className = 'dshv-task-header-btn'
  configButton.textContent = '⚙'
  configButton.setAttribute('data-role', 'config-open')
  configButton.setAttribute('title', paletteText('paletteConfig'))
  configButton.setAttribute('aria-label', paletteText('paletteConfig'))
  configButton.addEventListener('mousedown', function (ev) {
    ev.preventDefault()
    ev.stopPropagation()
    openPaletteConfig()
  })
  header.appendChild(title)
  header.appendChild(label)
  header.appendChild(count)
  header.appendChild(spacer)
  header.appendChild(searchInput)
  header.appendChild(restoreButton)
  header.appendChild(addWorkspaceButton)
  header.appendChild(newButton)
  header.appendChild(configButton)
  var list = document.createElement('div')
  Object.assign(list.style, PALETTE_UI.list)
  list.setAttribute('role', 'listbox')
  list.setAttribute('data-role', 'list')
  var footer = document.createElement('div')
  Object.assign(footer.style, PALETTE_UI.footer)
  footer.setAttribute('data-role', 'footer')
  footer.textContent = paletteHint()
  panel.appendChild(header)
  panel.appendChild(list)
  panel.appendChild(footer)
  host.appendChild(panel)
  // Nothing in here closes the window: a press on the card is a press on a
  // row, a heading or the footer, and each of those has its own meaning.
  // The way out from out here is a press beside the card (see
  // `dismissOutsidePress`), Escape, or a switch that takes it away.
  if (!document.body) {
    PALETTE.open = false
    return false
  }
  document.body.appendChild(host)

  PALETTE.host = host
  PALETTE.list = list
  PALETTE.label = label
  PALETTE.count = count
  PALETTE.footer = footer
  PALETTE.searchInput = searchInput
  PALETTE.restoreButton = restoreButton
  PALETTE.config = { open: false, host: null, panel: null, list: null, status: null, query: '', dragKey: '', dropNode: null }
  renderPalette()
  // Once per open, never per repaint: the beat answers "what changed while
  // this window was closed", and a feed update arriving behind it must not
  // restart it — a cue that fires on every repaint is a tic.
  startDonePulse()
  // Turn counts are not in the session list; each one has to be read per
  // conversation and arrives later, so they paint themselves in.
  requestTurns()

  // Both feeds can change under an open window: new conversations arrive on
  // the session list, and archiving one drops it out of the pool.
  var services = taskServices()
  if (typeof services.list.subscribe === 'function') {
    PALETTE.unsubscribes.push(services.list.subscribe(refreshPalette))
  }
  if (services.workspaces && typeof services.workspaces.subscribe === 'function') {
    PALETTE.unsubscribes.push(services.workspaces.subscribe(refreshPalette))
  }
  if (services.status && typeof services.status.subscribe === 'function') {
    PALETTE.unsubscribes.push(services.status.subscribe(refreshPalette))
  }
  if (state.debug) {
    console.log('[dsh-vim] task window', PALETTE.rows.length, 'of', PALETTE.pool.length)
  }
  return true
}

/** Unmount the window and drop every feed subscription. */
function closePalette() {
  if (!PALETTE.open && !PALETTE.host) return false
  closePaletteConfig()
  PALETTE.open = false
  closeTagsWindow()
  for (var i = 0; i < PALETTE.unsubscribes.length; i++) {
    try {
      PALETTE.unsubscribes[i]()
    } catch (error) {
      console.warn('[dsh-vim] feed unsubscribe failed', error)
    }
  }
  PALETTE.unsubscribes = []
  cancelPeeks()
  stopClock()
  stopDonePulse()
  if (PALETTE.host && PALETTE.host.parentNode) {
    PALETTE.host.parentNode.removeChild(PALETTE.host)
  }
  PALETTE.host = null
  PALETTE.list = null
  PALETTE.label = null
  PALETTE.count = null
  PALETTE.footer = null
  PALETTE.searchInput = null
  PALETTE.config = { open: false, host: null, panel: null, list: null, status: null, query: '', dragKey: '', dropNode: null }
  PALETTE.deleteConfirm = null
  PALETTE.workspaceBusy = false
  PALETTE.tags = closedTags()
  PALETTE.query = ''
  PALETTE.forking = Object.create(null)
  PALETTE.visibility = null
  PALETTE.view = 'today'
  PALETTE.restoreButton = null
  PALETTE.renameInput = null
  PALETTE.renaming = null
  PALETTE.here = ''
  resetPaintScratch()
  PALETTE.pool = []
  PALETTE.searchPool = []
  PALETTE.mine = []
  PALETTE.live = []
  PALETTE.today = []
  PALETTE.stale = false
  PALETTE.older = []
  PALETTE.olderShown = 0
  PALETTE.mode = 'legacy'
  PALETTE.groups = []
  PALETTE.pinned = Object.create(null)
  PALETTE.sections = []
  PALETTE.nodes = []
  PALETTE.rows = []
  PALETTE.index = 0
  PALETTE.onMore = false
  return true
}

/**
 * Route one keystroke to the open window.
 *
 * Enter always activates, whether or not it is the bound key: a list that
 * swallows the one key every other list confirms with is a trap, and the
 * user asking for `g` wants `g` *as well as* Enter, not instead of it. So the
 * bound key ships as `g` and Enter is the standing alias. The check runs
 * before navigation, so Enter can never double as a movement key.
 *
 * The key that opened the window activates too: `f` then `f` is one jump,
 * which is the whole point of a window you open to go somewhere. It only
 * closes when there is nothing to go to, so the key stays a toggle in the
 * one case where it cannot act. Escape is the way out, and always was.
 * @param {KeyboardEvent} ev - keydown event.
 * @param {string} key - lower-cased key.
 * @returns {boolean} whether the window consumed it.
 */
function paletteKeyDown(ev, key) {
  // The name box is ours, so it keeps the keyboard. Any other editable means
  // the caret is in a field: the key is that field's, which for the scroll
  // keys is settled before this point. The window itself stays where it is —
  // typing next to it is one of the things it is kept open for.
  if (isEditable(ev.target)) return false
  // A pending workspace delete confirmation belongs to the one press: Escape
  // takes it back, and any other key goes on to act on the window while the
  // armed confirmation falls away.
  if (PALETTE.deleteConfirm) {
    if (key === 'escape') {
      PALETTE.deleteConfirm = null
      renderPalette()
      return true
    }
    PALETTE.deleteConfirm = null
    renderPalette()
  }
  if (PALETTE.tags.open) {
    if (key === 'escape') closeTagsWindow()
    return true
  }
  // The configuration window is modal over the list: it answers Escape and
  // its own key, and keeps every other press away from the rows behind it.
  if (PALETTE.config.open) {
    if (key === 'escape' || key === settings.paletteConfigKey) closePaletteConfig()
    return true
  }
  if (key === 'enter' || key === String(settings.paletteEnterKey).toLowerCase()) {
    activateSelection()
    return true
  }
  if (key === settings.paletteRenameKey) {
    beginRename()
    return true
  }
  // Archiving the selected row. It sits beside rename because it is the
  // same kind of act: one press, one conversation, no dialog — and like
  // rename it is refused rather than forced when the host will not have it.
  if (key === settings.paletteArchiveKey) {
    archiveSelected()
    return true
  }
  if (key === settings.palettePinKey) {
    togglePinSelected()
    return true
  }
  if (key === settings.paletteSearchKey || key === ' ') {
    focusPaletteSearch()
    return true
  }
  if (key === settings.paletteNewKey) {
    createSessionInPalette()
    return true
  }
  if (key === settings.paletteConfigKey) {
    openPaletteConfig()
    return true
  }
  // The tag key opens the selected row's tag popup, where its tags are
  // picked or a new one is written.
  if (key === settings.paletteStageKey) {
    var marked = selectedRow()
    if (marked) openTagsWindow('session', marked.id, marked.displayTitle || paletteText('untitledSession'))
    return true
  }
  // The pin key puts the row the cursor stands on onto the board. One
  // press, one conversation, and the board carries it afterwards.
  if (key === settings.pinKey) {
    var pinned = selectedRow()
    if (pinned) pinSession(pinned.id)
    return true
  }
  if (key === settings.paletteKey) {
    // An empty list is not a way out: Escape is the way out. The key that
    // opened the window only ever goes somewhere — and on the "More" seat
    // "somewhere" is the rest of the list, which is the one thing standing
    // there can mean.
    activateSelection()
    return true
  }
  if (key === settings.paletteDownKey) {
    moveSelection(1)
    return true
  }
  if (key === settings.paletteUpKey) {
    moveSelection(-1)
    return true
  }
  if (key === 'escape') {
    closePalette()
    return true
  }
  if (ev.key === 'ArrowDown' || (ev.key === 'Tab' && !ev.shiftKey)) {
    moveSelection(1)
    return true
  }
  if (ev.key === 'ArrowUp' || (ev.key === 'Tab' && ev.shiftKey)) {
    moveSelection(-1)
    return true
  }
  return false
}

// ---------------------------------------------------------------------
// focus
// ---------------------------------------------------------------------


export { PALETTE, PALETTE_UI, clockDelay, closeImplementWindow, closePalette, fitColumns, implementIsOpen, implementKeyDown, openImplementWindow, openPalette, paletteHeadline, paletteKeyDown, refreshPalette, renderPalette, selectedRow, setPaletteNotice, stopClock, tickClocks }
