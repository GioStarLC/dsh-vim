/**
 * The task window's visibility store.
 *
 * One versioned record answers "which conversations does F show today", which
 * the reader hid, and what the last day with content looked like. A
 * conversation's content time is the host's `updatedAt` or a local action's
 * stamp, whichever is later; hiding records that time and the row comes back
 * only once the content time moves past it. Crossing midnight snapshots the
 * previous day's shown rows as `prev`, which the window's restore button
 * reads; the reader's last choice of view (`today` or `restore`) is kept
 * beside it so closing and reopening the window lands on the same list.
 * Nothing here draws.
 */
import { VISIBILITY_KEY } from './constants.js'

/**
 * Local calendar day of a timestamp, as `YYYY-MM-DD`.
 * @param {number} ts - epoch milliseconds.
 * @returns {string} the day key.
 */
function dayKey(ts) {
  var date = new Date(Number(ts) || 0)
  var month = date.getMonth() + 1
  var day = date.getDate()
  return date.getFullYear() + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day
}

/** The empty store shape. */
function emptyVisibility() {
  return { v: 1, day: '', view: 'today', items: Object.create(null), activity: Object.create(null), prev: null }
}

/**
 * Read the persisted store; an unreadable store reads as empty.
 * @returns {object} the store.
 */
function readVisibility() {
  var parsed = null
  try {
    parsed = JSON.parse(window.localStorage.getItem(VISIBILITY_KEY) || 'null')
  } catch (error) {
    parsed = null
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.items || !parsed.activity) {
    return emptyVisibility()
  }
  return parsed
}

/**
 * Persist the store; a storage failure is not fatal.
 * @param {object} st - the store.
 * @returns {void}
 */
function writeVisibility(st) {
  try {
    window.localStorage.setItem(VISIBILITY_KEY, JSON.stringify(st))
  } catch (error) {
    console.warn('[dsh-vim] could not persist the task-window visibility', error)
  }
}

/**
 * The time a conversation last had content: host activity or a local touch.
 * @param {object} row - session summary.
 * @param {object} st - the store.
 * @returns {number} epoch milliseconds.
 */
function contentAtOf(row, st) {
  var hostAt = Number(row && row.updatedAt) || 0
  var localAt = Number(st && st.activity && st.activity[row && row.id]) || 0
  return Math.max(hostAt, localAt)
}

/**
 * Whether the reader hid this conversation and it has not moved since.
 * @param {object} st - the store.
 * @param {string} id - session id.
 * @returns {boolean} whether the row stays hidden.
 */
function visibilityHidden(st, id) {
  var item = st && st.items ? st.items[id] : null
  return !!item && !item.shown
}

/**
 * Whether the conversation is in today's shown list.
 * @param {object} st - the store.
 * @param {string} id - session id.
 * @returns {boolean} whether the row shows today.
 */
function visibilityShown(st, id) {
  var item = st && st.items ? st.items[id] : null
  return !!item && item.shown
}

/**
 * The ids the last day with content showed.
 * @param {object} st - the store.
 * @returns {Array<string>} the ids.
 */
function prevIds(st) {
  return st && st.prev && Array.isArray(st.prev.ids) ? st.prev.ids : []
}

/**
 * The list the window last showed: `today`, or the last content day
 * (`restore`). Anything else reads as `today`.
 * @param {object} st - the store.
 * @returns {string} the persisted view.
 */
function visibilityView(st) {
  return st && st.view === 'restore' ? 'restore' : 'today'
}

/**
 * Remember which list the window shows, so reopening it lands there.
 * @param {object} st - the store.
 * @param {string} view - `today` or `restore`.
 * @returns {object} the store.
 */
function setVisibilityView(st, view) {
  if (!st) return st
  st.view = view === 'restore' ? 'restore' : 'today'
  writeVisibility(st)
  return st
}

/**
 * Bring the store in step with the current day and feed.
 *
 * On a new day the previous shown rows become `prev` and today starts empty.
 * Every row with content today joins as shown; a row whose content time moved
 * past its stored stamp comes back to the list, and one that did not stays
 * hidden. Writes only when something changed.
 * @param {Array<object>} rows - the host's conversation pool.
 * @param {number} now - epoch milliseconds.
 * @returns {object} the store.
 */
function syncVisibility(rows, now) {
  var st = readVisibility()
  var today = dayKey(now)
  var changed = false
  if (st.day !== today) {
    if (st.day) {
      var byId = Object.create(null)
      for (var r = 0; r < rows.length; r++) byId[rows[r].id] = rows[r]
      var shown = []
      for (var id in st.items) {
        if (!Object.prototype.hasOwnProperty.call(st.items, id)) continue
        if (!st.items[id].shown) continue
        if (!byId[id] || byId[id].blank) continue
        shown.push(id)
      }
      if (shown.length) {
        st.prev = { day: st.day, ids: shown }
        changed = true
      }
    }
    st.day = today
    st.items = Object.create(null)
    for (var a in st.activity) {
      if (!Object.prototype.hasOwnProperty.call(st.activity, a)) continue
      if (dayKey(st.activity[a]) !== today) {
        delete st.activity[a]
        changed = true
      }
    }
    changed = true
  }
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i]
    var at = contentAtOf(row, st)
    if (dayKey(at) !== today) continue
    var item = st.items[row.id]
    if (!item) {
      st.items[row.id] = { contentAt: at, shown: true }
      changed = true
    } else if (at > item.contentAt) {
      item.contentAt = at
      item.shown = true
      changed = true
    }
  }
  if (changed) writeVisibility(st)
  return st
}

/**
 * Hide one conversation from today's list and from the restore snapshot.
 * The item keeps its content time so the next refresh does not revive it.
 * @param {object} st - the store.
 * @param {object} row - session summary.
 * @param {number} now - epoch milliseconds.
 * @returns {object} the store.
 */
function hideInVisibility(st, row, now) {
  if (!st || !row || !row.id) return st
  var at = contentAtOf(row, st)
  if (dayKey(at) === dayKey(now)) st.items[row.id] = { contentAt: at, shown: false }
  if (st.prev && Array.isArray(st.prev.ids)) {
    st.prev.ids = st.prev.ids.filter(function (id) {
      return id !== row.id
    })
  }
  writeVisibility(st)
  return st
}

/**
 * Record a local action on one conversation, so it counts as active today
 * even before the host's `updatedAt` moves.
 * @param {object} st - the store.
 * @param {string} id - session id.
 * @param {number} now - epoch milliseconds.
 * @returns {object} the store.
 */
function touchVisibilityActivity(st, id, now) {
  if (!st || !id) return st
  st.activity[String(id)] = now
  writeVisibility(st)
  return st
}

export { readVisibility, contentAtOf, visibilityHidden, visibilityShown, prevIds, visibilityView, setVisibilityView, syncVisibility, hideInVisibility, touchVisibilityActivity }
