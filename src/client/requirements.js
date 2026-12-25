/**
 * Per-workspace improvement points: the checklist the task window's needs
 * popup records. Plugin-owned and persisted beside the preferences; it is a
 * note to oneself, never a fact read from the host.
 */
import { REQUIREMENTS_KEY } from './constants.js'

/** How many points one workspace keeps; the oldest fall off past this. */
var REQUIREMENTS_LIMIT = 200

/** One point is a line, not an essay. */
var REQUIREMENTS_TEXT_MAX = 500

var seq = 0

/** A stable identity for one new point. */
function nextId() {
  seq += 1
  return 'r' + Date.now().toString(36) + '-' + seq.toString(36)
}

/**
 * Read the stored points, keeping only what this build understands: a
 * hand-edited store or a shrunk shape never reaches a row.
 * @returns {object} workspace key -> array of `{id, text, done?, sessionId?}`.
 */
function readStored() {
  try {
    var raw = window.localStorage.getItem(REQUIREMENTS_KEY)
    var parsed = raw ? JSON.parse(raw) : null
    return sanitize(parsed)
  } catch (error) {
    console.warn('[dsh-vim] could not read requirements', error)
    return Object.create(null)
  }
}

/**
 * Filter one parsed store to the accepted points.
 * @param {unknown} parsed - the JSON read from storage.
 * @returns {object} workspace key -> array of `{id, text}`.
 */
function sanitize(parsed) {
  var out = Object.create(null)
  if (!parsed || typeof parsed !== 'object') return out
  var workspaces = parsed.workspaces
  if (!workspaces || typeof workspaces !== 'object') return out
  for (var key in workspaces) {
    if (!Object.prototype.hasOwnProperty.call(workspaces, key) || !key) continue
    var list = workspaces[key]
    if (!Array.isArray(list)) continue
    var items = []
    var seen = Object.create(null)
    for (var i = 0; i < list.length && items.length < REQUIREMENTS_LIMIT; i++) {
      var raw = list[i]
      if (!raw || typeof raw !== 'object') continue
      var text = typeof raw.text === 'string' ? raw.text.trim() : ''
      if (!text) continue
      var id = typeof raw.id === 'string' && raw.id ? raw.id : ''
      if (!id || seen[id]) continue
      seen[id] = true
      var item = { id: id, text: text.slice(0, REQUIREMENTS_TEXT_MAX) }
      if (raw.done === true && typeof raw.sessionId === 'string' && raw.sessionId) {
        item.done = true
        item.sessionId = raw.sessionId
      }
      items.push(item)
    }
    if (items.length) out[key] = items
  }
  return out
}

/**
 * Write the whole store back, dropping empty workspaces.
 * @param {object} all - workspace key -> array of `{id, text}`.
 * @returns {void}
 */
function writeStored(all) {
  try {
    var workspaces = {}
    for (var key in all) {
      if (!Object.prototype.hasOwnProperty.call(all, key)) continue
      if (all[key] && all[key].length) workspaces[key] = all[key]
    }
    window.localStorage.setItem(REQUIREMENTS_KEY, JSON.stringify({ v: 1, workspaces: workspaces }))
  } catch (error) {
    console.warn('[dsh-vim] could not persist requirements', error)
  }
}

/**
 * One workspace's points, oldest first.
 * @param {string} workspaceKey - workspace id.
 * @returns {Array<{id: string, text: string, done?: boolean, sessionId?: string}>} fresh copies.
 */
function requirementsOf(workspaceKey) {
  var key = String(workspaceKey || '')
  if (!key) return []
  var list = readStored()[key] || []
  var out = []
  for (var i = 0; i < list.length; i++) {
    var copy = { id: list[i].id, text: list[i].text }
    if (list[i].done && list[i].sessionId) {
      copy.done = true
      copy.sessionId = list[i].sessionId
    }
    out.push(copy)
  }
  return out
}

/**
 * How many points one workspace keeps.
 * @param {string} workspaceKey - workspace id.
 * @returns {number} the count.
 */
function requirementCount(workspaceKey) {
  return requirementsOf(workspaceKey).length
}

/**
 * Record one point under a workspace.
 * @param {string} workspaceKey - workspace id.
 * @param {string} text - what to improve, trimmed.
 * @returns {?{id: string, text: string}} the new point, or null when empty or full.
 */
function addRequirement(workspaceKey, text) {
  var key = String(workspaceKey || '')
  var word = String(text || '').trim()
  if (!key || !word) return null
  var all = readStored()
  var list = all[key] || []
  if (list.length >= REQUIREMENTS_LIMIT) return null
  var item = { id: nextId(), text: word.slice(0, REQUIREMENTS_TEXT_MAX) }
  list.push(item)
  all[key] = list
  writeStored(all)
  return { id: item.id, text: item.text }
}

/**
 * Rewrite one point in place, keeping its order and identity.
 * @param {string} workspaceKey - workspace id.
 * @param {string} id - the point's id.
 * @param {string} text - the new words, trimmed.
 * @returns {?{id: string, text: string}} the updated point, or null when empty or unknown.
 */
function updateRequirement(workspaceKey, id, text) {
  var key = String(workspaceKey || '')
  var target = String(id || '')
  var word = String(text || '').trim()
  if (!key || !target || !word) return null
  var all = readStored()
  var list = all[key] || []
  for (var i = 0; i < list.length; i++) {
    if (list[i].id !== target) continue
    var item = { id: list[i].id, text: word.slice(0, REQUIREMENTS_TEXT_MAX) }
    if (list[i].done && list[i].sessionId) {
      item.done = true
      item.sessionId = list[i].sessionId
    }
    list[i] = item
    all[key] = list
    writeStored(all)
    var made = { id: item.id, text: item.text }
    if (item.done) {
      made.done = true
      made.sessionId = item.sessionId
    }
    return made
  }
  return null
}

/**
 * Keep the picked points in the list and tie them to the conversation they
 * started: a done point stays visible, struck through, with a way back to
 * that conversation.
 * @param {string} workspaceKey - workspace id.
 * @param {Array<string>} ids - the points that went into the conversation.
 * @param {string} sessionId - the conversation that was created.
 * @returns {boolean} whether any point was marked done.
 */
function completeRequirements(workspaceKey, ids, sessionId) {
  var key = String(workspaceKey || '')
  var conversation = String(sessionId || '')
  if (!key || !conversation || !ids || !ids.length) return false
  var mark = Object.create(null)
  for (var i = 0; i < ids.length; i++) mark[String(ids[i])] = true
  var all = readStored()
  var list = all[key] || []
  var changed = false
  for (var j = 0; j < list.length; j++) {
    if (!mark[list[j].id]) continue
    if (list[j].done && list[j].sessionId === conversation) continue
    list[j] = { id: list[j].id, text: list[j].text, done: true, sessionId: conversation }
    changed = true
  }
  if (!changed) return false
  all[key] = list
  writeStored(all)
  return true
}

/**
 * Drop several points from one workspace.
 * @param {string} workspaceKey - workspace id.
 * @param {Array<string>} ids - the points to drop.
 * @returns {boolean} whether any point was removed.
 */
function removeRequirements(workspaceKey, ids) {
  var key = String(workspaceKey || '')
  if (!key || !ids || !ids.length) return false
  var drop = Object.create(null)
  for (var i = 0; i < ids.length; i++) drop[String(ids[i])] = true
  var all = readStored()
  var list = all[key] || []
  var kept = []
  for (var j = 0; j < list.length; j++) {
    if (!drop[list[j].id]) kept.push(list[j])
  }
  if (kept.length === list.length) return false
  if (kept.length) all[key] = kept
  else delete all[key]
  writeStored(all)
  return true
}

/**
 * Drop one point from one workspace.
 * @param {string} workspaceKey - workspace id.
 * @param {string} id - the point to drop.
 * @returns {boolean} whether it was removed.
 */
function removeRequirement(workspaceKey, id) {
  return removeRequirements(workspaceKey, [id])
}

/**
 * Move one point from one workspace to another, keeping its order at the end
 * of the destination and its identity (done and session link included).
 * @param {string} fromKey - the workspace it sits in now.
 * @param {string} id - the point's id.
 * @param {string} toKey - the workspace it should live in.
 * @returns {boolean} whether it was moved.
 */
function moveRequirement(fromKey, id, toKey) {
  var from = String(fromKey || '')
  var to = String(toKey || '')
  var target = String(id || '')
  if (!from || !to || !target || from === to) return false
  var all = readStored()
  var list = all[from] || []
  var at = -1
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === target) {
      at = i
      break
    }
  }
  if (at < 0) return false
  var dest = all[to] || []
  if (dest.length >= REQUIREMENTS_LIMIT) return false
  for (var d = 0; d < dest.length; d++) {
    if (dest[d].id === target) return false
  }
  var item = list[at]
  var moved = { id: item.id, text: item.text }
  if (item.done === true && item.sessionId) {
    moved.done = true
    moved.sessionId = item.sessionId
  }
  var kept = list.slice(0, at).concat(list.slice(at + 1))
  if (kept.length) all[from] = kept
  else delete all[from]
  dest.push(moved)
  all[to] = dest
  writeStored(all)
  return true
}

/**
 * Put a removed point back where it stood, for one-step undo.
 * @param {string} workspaceKey - workspace id.
 * @param {object} item - the point as it was removed.
 * @param {number} index - the place it held in the list.
 * @returns {boolean} whether it was put back.
 */
function restoreRequirement(workspaceKey, item, index) {
  var key = String(workspaceKey || '')
  if (!key || !item || typeof item !== 'object') return false
  var text = typeof item.text === 'string' ? item.text.trim() : ''
  var id = typeof item.id === 'string' ? item.id : ''
  if (!text || !id) return false
  var all = readStored()
  var list = all[key] || []
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) return false
  }
  if (list.length >= REQUIREMENTS_LIMIT) return false
  var restored = { id: id, text: text.slice(0, REQUIREMENTS_TEXT_MAX) }
  if (item.done === true && typeof item.sessionId === 'string' && item.sessionId) {
    restored.done = true
    restored.sessionId = item.sessionId
  }
  var at = Number(index)
  if (!isFinite(at) || at < 0) at = list.length
  if (at > list.length) at = list.length
  list.splice(at, 0, restored)
  all[key] = list
  writeStored(all)
  return true
}

/**
 * Take a finished point back to open, so it can be picked again.
 * @param {string} workspaceKey - workspace id.
 * @param {string} id - the point's id.
 * @returns {boolean} whether the point was reopened.
 */
function reopenRequirement(workspaceKey, id) {
  var key = String(workspaceKey || '')
  var target = String(id || '')
  if (!key || !target) return false
  var all = readStored()
  var list = all[key] || []
  for (var i = 0; i < list.length; i++) {
    if (list[i].id !== target) continue
    if (!list[i].done) return false
    list[i] = { id: list[i].id, text: list[i].text }
    all[key] = list
    writeStored(all)
    return true
  }
  return false
}

export { requirementsOf, requirementCount, addRequirement, updateRequirement, moveRequirement, removeRequirement, removeRequirements, restoreRequirement, reopenRequirement, completeRequirements }
