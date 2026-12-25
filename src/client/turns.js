/**
 * Turn counts and last prompts read out of the shell: the host serves them
 * through a passive per-session projection read that opens nothing, so the
 * reads are queued, budgeted, cancellable and remembered. The window that
 * asked supplies the repaint; nothing here paints.
 */
import { BOARD } from './board-state.js'

/** The canvas repaint, injected at activation so turns need not know the view. */
let saidRepaint = function () {}

/**
 * Register the repaint the said-peek asks for.
 * @param {Function} fn - the canvas repaint.
 * @returns {void}
 */
export function setSaidRepaint(fn) {
  saidRepaint = fn || function () {}
}

import { PEEK_CONCURRENCY, PEEK_TIMEOUT_MS } from './constants.js'
import { readSessionProjections, taskServices } from './sessions.js'

/**
 * The turn counts this plugin has read out of the shell.
 *
 * A count cannot be asked for casually: the host has to fold the whole
 * conversation log to answer, so every read costs work on the host and can be
 * cancelled. Keeping what we have already read is what lets a row show its
 * count without reading every conversation on the list again.
 *
 * Everything about that — what has been read, what is still owed, what is
 * out being asked for — lives here, so no caller of a count has to know any
 * of it is happening. Read through `count()`, `take()`, and `release()`.
 *
 * A count is held against the moment the conversation was last touched, so
 * a row that has moved on since is asked for again rather than shown stale.
 */
var TURNS = makeTurnPeek()

/**
 * The words each conversation was last given, read for its card.
 *
 * A ledger of its own rather than a second field on `TURNS`: the count is
 * read only for rows the task window is showing, while a board asks for
 * every card on every paint, and one window's queue must never hold the
 * other's line empty. It is dropped with the board (see `closeBoard`), so
 * a page nobody is looking at keeps no ask in flight.
 */
var SAID = makeSaidPeek()

/**
 * The ledger behind `TURNS`, and the only thing that touches it.
 *
 * `read of(id)` answers what we know; `take(summary)` queues one we do not
 * and starts what the budget allows; `release()` drops everything owed,
 * which is what closing the window has to do — a peek landing later would
 * repaint a list that is gone, and a read still running would compete with
 * the conversation the reader just switched to.
 *
 * @returns {object} the ledger.
 */
function makeTurnPeek() {
  /** id -> { updatedAt, turns } — what has been read, however long ago. */
  var values = Object.create(null)
  /** id -> true | cancel() — what is out being asked for. */
  var inflight = Object.create(null)
  /** Rows we still owe a count, in the order they were asked for. */
  var queue = []
  /** How many asks are out at once, against PEEK_CONCURRENCY. */
  var active = 0

  return {
    /**
     * The count already read for a conversation, or none.
     *
     * None is also the answer for a count that has gone stale: a row that
     * moved on since is owed a fresh read, and saying we have nothing is
     * what asks for one.
     */
    read(summary) {
      var hit = values[summary.id]
      if (!hit || hit.updatedAt !== summary.updatedAt) return null
      return hit.turns
    },
    /** Whether this conversation is already out being asked about. */
    pending(id) {
      return !!inflight[id]
    },
    /** Start as many queued asks as the concurrency budget allows. */
    drain(take, paint, budget) {
      var cap = typeof budget === 'number' ? budget : Infinity
      var started = 0
      while (active < PEEK_CONCURRENCY && queue.length && started < cap) {
        var summary = queue.shift()
        if (this.read(summary) !== null) {
          delete inflight[summary.id]
          continue
        }
        active++
        started++
        take(summary, this, {
          settle: (id, turns, updatedAt) => {
            if (typeof turns === 'number') values[id] = { updatedAt: updatedAt, turns: turns }
          },
          clear: (id) => {
            delete inflight[id]
          },
          done: () => {
            active--
          },
          // What to repaint when the answer lands. The ledger is shared by
          // the two windows, so which window to redraw is the caller's
          // fact, not the ledger's — a count that arrived for the task
          // window must not repaint a board that is not even up.
          paint: paint,
        })
      }
    },
    /** Queue one row we owe a count for, unless we already have it. */
    owe(summary) {
      inflight[summary.id] = true
      queue.push(summary)
    },
    /** Mark one ask as cancellable once the host has been reached. */
    watch(id, cancel) {
      inflight[id] = cancel
    },
    /** Drop every queued and in-flight ask. */
    release() {
      queue.length = 0
      for (var id in inflight) {
        if (!Object.prototype.hasOwnProperty.call(inflight, id)) continue
        var cancel = inflight[id]
        if (typeof cancel === 'function') cancel()
        else delete inflight[id]
      }
      active = 0
    },
  }
}

/**
 * The ledger behind `SAID`, and the only thing that touches it.
 *
 * Same shape as the turn-count ledger, with one difference that matters:
 * an answer stays valid for a row that is *older* than it, because the board
 * draws carried copies of a card with a fresher stamp, and a copy that asked
 * again would overwrite the answer the card itself reads.
 * @returns {object} the ledger.
 */
function makeSaidPeek() {
  /** id -> { updatedAt, text } — the words read, and how new the read was. */
  var values = Object.create(null)
  /** id -> true | cancel() — what is out being asked for. */
  var inflight = Object.create(null)
  /** Cards still owed a line, in the order the paint asked for them. */
  var queue = []
  /** How many asks are out at once, against PEEK_CONCURRENCY. */
  var active = 0

  return {
    /**
     * The words already read for a conversation, or null while unknown.
     * @param {object} summary - session summary.
     * @returns {string|null} the words, or null to ask for them.
     */
    known(summary) {
      var hit = values[summary.id]
      if (!hit) return null
      if (Number(hit.updatedAt) < Number(summary.updatedAt)) return null
      return hit.text
    },
    /** Whether this conversation is already out being asked about. */
    pending(id) {
      return !!inflight[id]
    },
    /** Queue one card, unless its words are known or already owed. */
    want(summary) {
      if (this.known(summary) !== null || inflight[summary.id]) return
      inflight[summary.id] = true
      queue.push(summary)
    },
    /** Start as many queued asks as the concurrency budget allows. */
    drain(take, paint) {
      while (active < PEEK_CONCURRENCY && queue.length) {
        var summary = queue.shift()
        if (this.known(summary) !== null) {
          delete inflight[summary.id]
          continue
        }
        active++
        take(summary, this, {
          settle: (id, updatedAt, text) => {
            values[id] = { updatedAt: updatedAt, text: text }
          },
          clear: (id) => {
            delete inflight[id]
          },
          done: () => {
            active--
          },
          paint: paint,
        })
      }
    },
    /** Mark one ask as cancellable once the host has been reached. */
    watch(id, cancel) {
      inflight[id] = cancel
    },
    /** Drop every queued and in-flight ask; the board went away. */
    release() {
      queue.length = 0
      for (var id in inflight) {
        if (!Object.prototype.hasOwnProperty.call(inflight, id)) continue
        var cancel = inflight[id]
        if (typeof cancel === 'function') cancel()
        else delete inflight[id]
      }
      active = 0
    },
  }
}

/**
 * The turn count already peeked for a conversation, or null.
 * @param {object} summary - session summary.
 * @returns {number|null} the count, or null while unknown.
 */
function turnsOf(summary) {
  return TURNS.read(summary)
}

/**
 * Read one projection value for a conversation without opening a session.
 *
 * The host answers from its passive observation read, which neither
 * activates nor connects the session. The read carries an abort signal, so
 * closing the window or switching away cancels it on the host as well — no
 * work is left running behind the navigation. Every other exit (value,
 * timeout, a host that throws) releases the read too.
 * @param {object} summary - session summary.
 * @param {object} book - the ledger that asked for this read.
 * @param {string} key - the projection key wanted.
 * @param {function(*):void} done - receives the value, or undefined when none came.
 */
function watchProjection(summary, book, key, done) {
  var settled = false
  var controller = null
  var timer = null

  function finish(value) {
    if (settled) return
    settled = true
    if (timer) window.clearTimeout(timer)
    if (controller) {
      try {
        controller.abort()
      } catch (error) {
        /* the signal is already gone; nothing to abort */
      }
    }
    done(value)
  }

  book.watch(summary.id, function () {
    finish(undefined)
  })
  try {
    if (typeof AbortController === 'function') controller = new AbortController()
    var pending = readSessionProjections(summary.id, controller ? controller.signal : undefined)
    if (!pending) {
      finish(undefined)
      return
    }
    timer = window.setTimeout(function () {
      finish(undefined)
    }, PEEK_TIMEOUT_MS)
    pending.then(function (values) {
      var value = values ? values[key] : undefined
      finish(value === undefined ? null : value)
    }, function () {
      finish(undefined)
    })
  } catch (error) {
    finish(undefined)
  }
}

/**
 * Queue a turn count for every loaded row that does not have one yet.
 *
 * Nothing here can fail loudly and nothing blocks the window: rows render
 * with the count absent, and a count paints itself in when it lands. The
 * shell serves `sessionStats` per session through its passive projection
 * read, which opens nothing; the window never retains a session of its own.
 */
function requestTurns(rows, paint) {
  if (!taskServices()) return
  for (var i = 0; i < rows.length; i++) {
    var summary = rows[i]
    if (turnsOf(summary) !== null || TURNS.pending(summary.id)) continue
    TURNS.owe(summary)
  }
  drainPeeks(paint)
}

/** Start as many queued peeks as the concurrency budget allows. */
function drainPeeks(paint) {
  TURNS.drain(peekTurns, function () {
    if (paint) paint()
  }, PEEK_CONCURRENCY)
}

/**
 * Ask what each conversation was last given, before its card is built.
 *
 * The catalogue's own summary carries a name, a stamp and a flag — nothing
 * said — so the words on a card come from the session's `turnOutline`
 * projection, read the way the turn count is read. Asked once per version
 * of a conversation: the ledger keeps the answer, and a card whose words
 * arrived paints them instead of asking again.
 * @param {Array} pool - the conversations this paint draws a card for.
 * @returns {void}
 */
function wantSaidFor(pool) {
  for (var i = 0; i < pool.length; i++) {
    var summary = pool[i]
    if (!summary || !summary.id) continue
    SAID.want(summary)
  }
  drainSaid()
}

/**
 * Start the asks the budget allows, and paint what lands.
 *
 * The repaint is a task rather than a call: a peek can settle inside the
 * paint that asked for it, and rebuilding the stage from under a paint in
 * progress would leave half of each. It also keeps the queue moving — a
 * card whose answer landed frees the slot the next one waits for.
 * @returns {void}
 */
function drainSaid() {
  SAID.drain(peekSaid, function () {
    if (BOARD.saidPaint) return
    BOARD.saidPaint = window.setTimeout(function () {
      BOARD.saidPaint = 0
      if (BOARD.open) saidRepaint()
      drainSaid()
    }, 0)
  })
}

/**
 * The last words a conversation was given, out of its turn outline.
 *
 * The host folds every turn into `{ turn, seq, prompt, response }` and
 * hands the prompt over already collapsed to one line and clipped, so the
 * card only has to take the newest turn that still has words in it: a turn
 * whose prompt was a file drop, or one that has not started, has none.
 * @param {Array} outline - the `turnOutline` projection value.
 * @returns {string} the words, or '' when the conversation has said nothing.
 */
function promptOf(outline) {
  for (var at = outline.length - 1; at >= 0; at--) {
    var turn = outline[at]
    var text = turn && turn.prompt
    if (typeof text === 'string' && text !== '') return text
  }
  return ''
}

/**
 * Read one conversation's last prompt, and let go of it again.
 *
 * The words come from the session's `turnOutline` projection - the host's
 * own fold of every turn into `{ turn, seq, prompt, response }`, the prompt
 * already collapsed to one line and clipped - which is what lets a card say
 * what a conversation is about without paging a transcript for it. The
 * projection is read through the list feed (or an observation refresh), so no
 * session scope is held, and a session that never answers loses its wait at
 * PEEK_TIMEOUT_MS rather than for as long as the page lives.
 * @param {object} summary - session summary.
 * @param {object} book - the ledger that asked for this read.
 * @param {object} sink - what to do with the answer, and who to tell.
 */
function peekSaid(summary, book, sink) {
  watchProjection(summary, book, 'turnOutline', function (outline) {
    var text = Array.isArray(outline) ? promptOf(outline) : ''
    sink.clear(summary.id)
    sink.settle(summary.id, summary.updatedAt, text)
    sink.done()
    if (sink.paint) sink.paint()
  })
}

/**
 * Read one session's `sessionStats.turns`, without opening the session.
 *
 * The value comes from the host's projection refresh (an observation that
 * never connects or retains the session) or from the list snapshot; nothing
 * is held open between asks.
 * @param {object} summary - session summary.
 * @param {object} book - the ledger that asked for this read.
 * @param {object} sink - what to do with the answer, and who to tell.
 */
function peekTurns(summary, book, sink) {
  watchProjection(summary, book, 'sessionStats', function (stats) {
    var turns = stats && typeof stats.turns === 'number' ? stats.turns : null
    sink.clear(summary.id)
    sink.settle(summary.id, turns, summary.updatedAt)
    sink.done()
    // A count landed, so whichever window asked can show it. That repaint
    // is also where the asking window opens the next slot: the queue is per
    // window, and only the window knows whether it still wants the rest.
    if (sink.paint) sink.paint()
  })
}

/** Drop every queued and in-flight peek; the window closed or unloaded. */
function cancelPeeks() {
  TURNS.release()
}


export { requestTurns, drainPeeks, cancelPeeks, turnsOf, drainSaid, peekSaid, promptOf, wantSaidFor, SAID }
