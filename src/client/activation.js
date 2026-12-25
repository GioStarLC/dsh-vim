/**
 * Activation: the composition root. Wires the board hooks and the store
 * repaint, loads the durable state a rebuilt page reads back, registers every
 * listener, and exposes the debug surface the behaviour suite reads.
 */
import React from 'react'
import { forgetPointer, onContextMenu, onEscapeBlur, onFocusLoss, onKeyDown, onKeyUp, onPointerDown, onPointerMove, onUserScroll } from './keyboard.js'
import { activateSession, showBoard, showOverview } from './app-actions.js'
import { installSettings } from './settings-page.js'
import { installBoardPage, installOverviewPage, installWindowCSS, mountOverviewInto, overviewToday } from './board-pages.js'
import { renderBoard, closeIdeaFocus, pasteIntoComposer, boardCloseMenus, boardSettleEdits } from './board-view.js'
import { closeBoard, mountBoardInto, openBoard, unmountBoard } from './board-mount.js'
import { commitBoardNote, noteCardFinished, pinToBoard, watchForks } from './board-notes.js'
import { boardPointerDown, drawCardLinks } from './board-gestures.js'
import { paintNewSessionModel } from './board-sheet.js'
import { setHistoryRepaint, closeBoardHistory, openBoardHistory, dropCarried, restoreDay, viewDay, backToToday } from './board-history.js'
import { wireBoardHooks } from './board-hooks.js'
import { BOARD } from './board-state.js'
import { BOARD_HISTORY, BOARD_STORE, HANDOFF_STORE, NOTE_STORE, HISTORY, JOURNAL } from './board-stores.js'
import { installBoardCSS } from './board-css.js'
import { MODELPICK, closeModelPick, setSheetPick, setSheetReady, confirmLevel, markedLevel, openModelPick, renderModelPick } from './model-picker.js'
import { closeRecentDocs, recentSnapshot, stopRecentDocs, watchRecentDocs } from './recent-docs.js'
import { catalogGroups, modelDirectories, offeredModels, modelEntries } from './models.js'
import { PALETTE, setBoardOpenProbe, setSessionOpener, setPinAction, setDraftQueuer, closeImplementWindow, closePalette, openPalette, paletteHeadline, refreshPalette, renderPalette, stopClock } from './task-window.js'
import { allTagAssignments, sessionTagIds, setSessionTags, tagsOf } from './tags.js'
import { watchEntries, stopEntries } from './entry.js'
import { setSaidRepaint, turnsOf } from './turns.js'
import { setDeliveryHook, watchRuns, loadRunStamps, forgetRuns, runSince } from './runs.js'
import { watchContextBar, stopContextBar, checkContext, contextBarState } from './context-bar.js'
import { setTaskContext, taskServices, statusOf, statusIsLive, pinnedSessionIds } from './sessions.js'
import { hideToast } from './toast.js'
import { doubleEnter, composerRoot, isComposerEditor, composerIsEmpty, onFocusIn, noteFocusReturn } from './focus.js'
import { state, pointer, pickScroller, stopAnim, stopHold } from './scroll.js'
import { setRepaint, settings, defaults, copy, applyPatch, load } from './preferences.js'
import { paletteText } from './strings.js'
import { BOARD_CARRY_DROP_DAYS } from './constants.js'

function makeApi() {
  return {
    probe: function () {
      var el = pickScroller()
      return {
        element: el,
        tag: el ? el.tagName : null,
        className: el ? String(el.className) : null,
        scrollTop: el ? el.scrollTop : null,
        scrollHeight: el ? el.scrollHeight : null,
        clientHeight: el ? el.clientHeight : null,
        pointer: { x: pointer.x, y: pointer.y, seen: pointer.seen },
        composer: {
          known: composerRoot() !== null,
          focused: isComposerEditor(document.activeElement),
          empty: composerRoot() === null ? null : composerIsEmpty(composerRoot()),
        },
      }
    },
    debug: function (on) {
      state.debug = on === undefined ? true : Boolean(on)
      return state.debug
    },
    settings: function () {
      return copy()
    },
    update: function (patch) {
      var failure = applyPatch(patch)
      return failure === null ? copy() : { error: failure }
    },
    tuning: function (patch) {
      if (patch) applyPatch(patch)
      return copy()
    },
    /**
     * What the model key would see right now: the configured list, the
     * catalog the host offers, and the two reduced to the entries one press
     * could actually land on. A list that reads empty here is why the key
     * says so instead of switching something.
     */
    models: function () {
      return catalogGroups().then(function (result) {
        var offered = offeredModels(result.groups)
        return {
          service: modelDirectories() !== null,
          ok: result.ok,
          favorites: settings.favorites.slice(),
          offered: Object.keys(offered),
          entries: modelEntries(result.groups, settings.favorites).map(function (entry) {
            return entry.provider + '/' + entry.model
          }),
        }
      })
    },
    step: function (px) {
      if (px !== undefined) applyPatch({ step: px })
      return settings.step
    },
    reset: function () {
      applyPatch(defaults())
      return copy()
    },
    /**
     * What the board would show right now, and whether it is up.
     *
     * The task window's `palette()` answers the same questions about the
     * other overlay; this one answers them about this one, so a check can
     * read what is on screen rather than guess from the DOM.
     */
    board: function (on) {
      if (on === true && !BOARD.open) openBoard()
      else if (on === false && BOARD.open) closeBoard()
      return {
        available: taskServices() !== null,
        open: BOARD.open,
        mode: BOARD.mode,
        // The canvas as it is drawn: one entry per workspace in play, then
        // the inbox. A card is listed by its conversation's id, and its
        // fork source is named only when this build watched the branch.
        blocks: BOARD.blocks.map(function (block) {
          return {
            key: block.key,
            label: block.label,
            kind: block.kind,
            path: block.path,
            folded: BOARD_STORE.isFolded(block.key),
            ids: block.rows.map(function (row) {
              return row.id
            }),
          }
        }),
        inbox: BOARD.inbox.map(function (summary) {
          var status = statusOf(summary)
          return {
            id: summary.id,
            title: summary.displayTitle || summary.id,
            status: status ? status.key : null,
          }
        }),
        cards: BOARD.nodes.map(function (node) {
          return node.getAttribute('data-session-id')
        }),
        /** What can be stepped back and forward, for a check to read. */
        history: {
          canUndo: BOARD_HISTORY.canUndo(),
          canRedo: BOARD_HISTORY.canRedo(),
          depth: BOARD_HISTORY.depth(),
        },
        /** The names the reader gave these goals, by block id. */
        goals: BOARD_STORE.blockLabels(),
        /** What each goal is for, by block id. */
        intents: BOARD_STORE.intents(),
        /** Where the reader filed each card, when not where its workspace does. */
        placed: BOARD_STORE.placements(),
        /** The card the last press raised, and which goal is being named. */
        front: BOARD.front,
        renamingGoal: BOARD.renamingBlock,
        /** The loose cards: what they say, and where they sit. */
        loose: BOARD_STORE.cards(),
        editingCard: BOARD.cardEditing,
        /** The fork lines this build watched, child → parent. */
        lineage: BOARD_STORE.lineage(),
        /** Where each panel and card sits on the canvas. */
        places: BOARD_STORE.blocks(),
        starred: BOARD.rows.filter(function (row) {
          return BOARD_STORE.isStarred(row.id)
        }).map(function (row) {
          return row.id
        }),
      }
    },
    /**
     * The line pinned to one conversation, and which card is editing one.
     *
     * The editor is a field inside the card, so a check can read it from
     * the DOM; what this adds is the bookkeeping the DOM does not carry —
     * which conversation will be written to when the field is confirmed.
     */
    note: function (id) {
      return {
        editing: BOARD.noteEditing,
        line: id ? NOTE_STORE.get(id) : '',
      }
    },
    /**
     * Mount the board as the sidebar page, into a caller's element.
     *
     * The React page does this in a browser; a headless check has no
     * renderer, so the same mount is reachable here and exercises the page
     * path without a window.
     */
    /**
     * Empty the board's history.
     *
     * It lives in memory for the life of the page, which is right for a
     * reader and wrong for a check: a check must start from no steps at all.
     * @returns {object} the stacks, both empty.
     */
    clearHistory: function () {
      BOARD_HISTORY.clear()
      if (BOARD.open) renderBoard()
      return BOARD_HISTORY.depth()
    },

    boardPage: function (root, on) {
      if (on === false) {
        if (BOARD.open && BOARD.mode === 'page') unmountBoard()
        return false
      }
      if (!root) return false
      return mountBoardInto(root, 'page')
    },
    /**
     * The overview's reading of today, and its page, without a window.
     *
     * The page is a plain builder in a browser too; a headless check has no
     * renderer, so the mount and the reading behind it are reachable here.
     * @param {Element} [root] - an element to build the page into.
     * @param {number} [nowMs] - the moment to read as.
     * @returns {boolean|object} whether it was built, or the reading.
     */
    overview: function (root, nowMs) {
      if (!root) return overviewToday(nowMs)
      return mountOverviewInto(root)
    },
    palette: function (on) {
      if (on === true && !PALETTE.open) openPalette()
      else if (on === false && PALETTE.open) closePalette()
      return {
        available: taskServices() !== null,
        open: PALETTE.open,
        index: PALETTE.index,
        // Whether the cursor is standing on the "More" seat rather than on a
        // conversation. Exposed because it is the one position that is not a
        // row, so a check reading `rows[index]` would otherwise be reading
        // the row the seat is standing in front of.
        onMore: PALETTE.onMore,
        headline: paletteHeadline(),
        total: PALETTE.pool.length,
        mode: PALETTE.mode,
        pinned: pinnedSessionIds(),
        // Whether the browsing block is the fallback batch rather than the
        // last three hours. The rows are the same either way; only the
        // heading differs, and a check has to be able to tell which one it
        // is looking at without reading the label.
        stale: PALETTE.stale,
        view: PALETTE.view,
        restoreDay: PALETTE.visibility && PALETTE.visibility.prev ? PALETTE.visibility.prev.day : '',
        restoreIds: PALETTE.visibility && PALETTE.visibility.prev ? PALETTE.visibility.prev.ids.slice() : [],
        // The blocks the list is cut into, so the cut can be read without
        // counting elements — a heading is not a row, and `index` counts
        // conversations only.
        sections: PALETTE.sections.map(function (section) {
          return {
            kind: section.kind,
            label: section.kind === 'more' ? paletteText('groupMore') : section.label,
            // How much is still behind the "More" seat, or how many rows the
            // block holds. The two answer different questions on purpose.
            count: section.kind === 'more' ? section.count : section.rows.length,
            ids: section.rows.map(function (row) {
              return row.id
            }),
          }
        }),
        rows: PALETTE.rows.map(function (row) {
          return {
            id: row.id,
            title: row.displayTitle,
            updatedAt: row.updatedAt,
            status: statusOf(row),
            tags: sessionTagIds(row.id),
            turns: turnsOf(row),
            // 0 unless a turn is in flight and this plugin watched it start.
            since: statusIsLive(statusOf(row)) ? runSince(row.id) : 0,
          }
        }),
      }
    },
    stop: function () {
      stopHold()
      stopAnim()
      stopContextBar()
      closePalette()
      closeImplementWindow()
      closeModelPick()
      closeRecentDocs()
      closeBoard()
      commitBoardNote()
      hideToast()
      doubleEnter.at = 0
    },
    /**
     * What the picker would show right now, and whether it is up.
     *
     * `models()` answers the same question from the catalog side; this one
     * answers it from the window's own side, so a check can prove what is
     * on screen rather than what could be.
     */
    modelPick: function (on) {
      if (on === true && !MODELPICK.open) openModelPick()
      else if (on === false && MODELPICK.open) closeModelPick()
      return {
        open: MODELPICK.open,
        index: MODELPICK.index,
        total: MODELPICK.entries.length,
        submitting: MODELPICK.submitting,
        notice: MODELPICK.notice,
        // The level the selected row would submit, and whether the user put
        // it there. `undefined` is "no level" — the provider default, which
        // is a real answer here and not a missing one.
        level: MODELPICK.open ? confirmLevel() : undefined,
        marked: MODELPICK.open ? markedLevel(MODELPICK.index) : undefined,
        levelSet: MODELPICK.levelSet,
        here: MODELPICK.here ? MODELPICK.here.level : undefined,
        rows: MODELPICK.entries.map(function (entry, at) {
          return {
            provider: entry.provider,
            model: entry.model,
            name: entry.name,
            levels: (entry.levels || []).map(function (level) {
              return { id: level.id, name: level.name }
            }),
            marked: markedLevel(at),
          }
        }),
      }
    },
    /**
     * The history, for a check to read.
     *
     * `history()` answers with every day that has a page, oldest first;
     * `history(date)` with one page as filed. Both read the database the
     * panel reads, so what a check sees is what a reader sees.
     * @param {string} [date] - the day to read.
     * @returns {Promise<Array<string>|object|null>} the days, or one page.
     */
    history: function (date) {
      if (date === undefined) return HISTORY.days()
      return HISTORY.day(date)
    },

    /** Copy one page into today, exactly as the panel's own press does. */
    restoreDay: function (date) {
      return restoreDay(date)
    },

    /** Let go of the conversations carried longest; answers how many went. */
    dropCarried: function (days) {
      return dropCarried(days === undefined ? BOARD_CARRY_DROP_DAYS : days)
    },

    /** Put the history panel up (true), take it down (false), or ask. */
    historyPanel: function (on) {
      if (on === true) return openBoardHistory()
      if (on === false) {
        closeBoardHistory()
        return false
      }
      return !!BOARD.historyNode
    },

    /**
     * Stand the canvas on one past day, read-only.
     *
     * The same transition a press on a calendar cell makes, so a check can
     * walk into a page without hunting for the cell that stands for it.
     * @param {string} date - the day to show, `YYYY-MM-DD`.
     * @returns {boolean} whether the canvas moved onto it.
     */
    historyView: function (date) {
      return viewDay(date)
    },

    /** Step back out of a page, exactly as the bar's own press does. */
    historyToday: function () {
      return backToToday()
    },

    /**
     * Read and write conversation tags.
     *
     * `tags()` returns the vocabulary and every assignment; `tags(id)` reads
     * one conversation's tag ids; `tags(id, ids)` replaces them and answers
     * with a repaint when the window is up, exactly as the popup does.
     */
    tags: function (id, ids) {
      if (id === undefined) return { tags: tagsOf(), sessions: allTagAssignments() }
      if (ids === undefined) return sessionTagIds(id)
      var next = setSessionTags(id, ids)
      if (PALETTE.open) renderPalette()
      return next
    },

    /** The manual context bar's state and an on-demand reading. */
    contextBar: function () {
      return contextBarState()
    },
    contextCheck: function () {
      return checkContext()
    },
    /** What the recent-documents window would show right now. */
    recentDocs: function () {
      return recentSnapshot()
    },
  }
}

function apply(ctx) {
  // The store persists and announces; only the open windows know how to
  // redraw themselves after a change.
  setRepaint(function () {
    if (PALETTE.open) refreshPalette()
    if (MODELPICK.open) renderModelPick()
  })
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  setTaskContext(ctx)
  // The task window refuses to open over the board, switches the main view
  // through the dispatcher, and hands a row to the board. The three are the
  // only verbs it does not own, so they are wired here.
  setBoardOpenProbe(function () {
    return BOARD.open
  })
  setSessionOpener(activateSession)
  setPinAction(pinToBoard)
  setDraftQueuer(function (id, text) {
    HANDOFF_STORE.push(id, text)
  })
  // The history reads and writes days; the canvas is what redraws after.
  setSaidRepaint(renderBoard)
  setHistoryRepaint(function () {
    renderBoard()
  })
  // The board's own modules read each other's verbs through one registry;
  // these are the real implementations, which live later in this file.
  wireBoardHooks({
    repaint: renderBoard,
    closeIdeaSheet: function () {
      closeIdeaFocus({ paint: false })
    },
    noteFinished: noteCardFinished,
    drawLinks: drawCardLinks,
    press: boardPointerDown,
    openSession: activateSession,
    pasteDraft: pasteIntoComposer,
    showBoard: showBoard,
    showOverview: showOverview,
    settleEdits: boardSettleEdits,
    closeMenus: boardCloseMenus,
  })
  // The picker opened for the new-conversation sheet has no conversation to
  // submit to; the choice goes back to the sheet it was opened from.
  setSheetReady(function () {
    return !!BOARD.newSessionHost
  })
  setSheetPick(function (pick) {
    BOARD.newSessionModel = pick
    paintNewSessionModel()
  })
  setDeliveryHook(function (id) {
    JOURNAL.add('thread/finished', { session: id })
  })
  taskServices.cache = undefined
  closePalette()
  closeImplementWindow()
  closeModelPick()
  closeBoard()
  // A board being typed into belongs to the page that was rebuilt around
  // it: what was typed is kept, the field itself is not.
  commitBoardNote()
  forgetPointer()
  forgetRuns()
  // An arrival belongs to the page that was opened to show it; a rebuild
  // is a new page and notes the conversation it was built around again.
  stopEntries()
  // There may be a turn in flight whose start the previous page took down,
  // and this page is the same client rebuilt around it.
  loadRunStamps()
  load()

  ctx.effect(function () {
    // The run watch is the one thing this plugin does while nothing is
    // being asked of it: without it, no row could ever show how long its
    // turn has been going (the shell publishes no start time).
    watchRuns()
    // The context bar reads pressure only for an explicit click; the watch
    // exists so its offer appears after a turn settles or the view switches.
    watchContextBar()
    // Forks are observed from the moment the page wakes, not from the
    // moment the board opens: a branch made in the sidebar while the board
    // was shut still has a line waiting for it.
    watchForks()
    // An arrival is told from a status tick by where the conversation on
    // screen sits, so the current binding is watched from the page waking,
    // not from the first keypress.
    watchEntries()
    watchRecentDocs()
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('keydown', onEscapeBlur)
    window.addEventListener('pointermove', onPointerMove, { capture: true, passive: true })
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('wheel', onUserScroll, { capture: true, passive: true })
    window.addEventListener('touchstart', onUserScroll, { capture: true, passive: true })
    window.addEventListener('blur', onFocusLoss)
    window.addEventListener('focus', noteFocusReturn)
    document.addEventListener('visibilitychange', onFocusLoss)

    var api = makeApi()
    window.__dshVim = api

    return function () {
      stopHold()
      stopAnim()
      stopContextBar()
      closePalette()
      closeImplementWindow()
      closeModelPick()
      closeRecentDocs()
      stopRecentDocs()
      closeBoard()
      commitBoardNote()
      hideToast()
      stopClock()
      forgetRuns()
      stopEntries()
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('keydown', onEscapeBlur)
      window.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('wheel', onUserScroll, true)
      window.removeEventListener('touchstart', onUserScroll, true)
      window.removeEventListener('blur', onFocusLoss)
      window.removeEventListener('focus', noteFocusReturn)
      document.removeEventListener('visibilitychange', onFocusLoss)
      if (window.__dshVim === api) delete window.__dshVim
    }
  })

  installSettings(ctx)
  installWindowCSS()
  installBoardCSS()
  // After the settings contribution, because the sidebar label and the page
  // share the vocabulary it registers.
  installBoardPage(ctx)
  // The overview reads the same vocabulary and the same board document, so
  // it is contributed beside the board rather than before it.
  installOverviewPage(ctx)
}

export { apply, makeApi }
