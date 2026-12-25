/**
 * Conversation and workspace tags: the plugin's own coloured labels. Persisted
 * beside the preferences as one shared tag vocabulary plus each conversation's
 * and each workspace's chosen tag ids, never read from the host.
 */
import { DEFAULT_TAGS, TAG_COLORS, TAGS_KEY } from './constants.js'

/** How many tags the vocabulary keeps. */
var TAGS_LIMIT = 60

/** One tag name is a word, not a sentence. */
var TAG_NAME_MAX = 24

var seq = 0

/** A stable identity for one new tag. */
function nextTagId() {
  seq += 1
  return 't' + Date.now().toString(36) + '-' + seq.toString(36)
}

/** A valid colour in the palette shape, else the fallback. */
function colorOr(value, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? String(value) : fallback
}

/** The vocabulary a fresh store starts with. */
function defaultTags() {
  var out = []
  for (var i = 0; i < DEFAULT_TAGS.length; i++) {
    out.push({ id: DEFAULT_TAGS[i].id, name: DEFAULT_TAGS[i].name, color: DEFAULT_TAGS[i].color })
  }
  return out
}

/**
 * Read the stored vocabulary and assignments, keeping only what this build
 * understands.
 * @returns {{tags: Array<object>, sessions: object, workspaces: object}} the sanitized store.
 */
function readStored() {
  try {
    var raw = window.localStorage.getItem(TAGS_KEY)
    var parsed = raw ? JSON.parse(raw) : null
    return sanitize(parsed)
  } catch (error) {
    console.warn('[dsh-vim] could not read tags', error)
    return { tags: defaultTags(), sessions: {}, workspaces: {} }
  }
}

/**
 * Keep only tag ids the vocabulary knows, dropping empty assignments.
 * @param {unknown} source - one assignment map read from storage.
 * @param {object} known - set of known tag ids.
 * @returns {object} sanitized assignments.
 */
function sanitizeAssignments(source, known) {
  var out = {}
  if (!source || typeof source !== 'object') return out
  for (var key in source) {
    if (!Object.prototype.hasOwnProperty.call(source, key) || !key) continue
    var assigned = source[key]
    if (!Array.isArray(assigned)) continue
    var kept = []
    for (var i = 0; i < assigned.length; i++) {
      var tagId = String(assigned[i] || '')
      if (tagId && known[tagId] && kept.indexOf(tagId) < 0) kept.push(tagId)
    }
    if (kept.length) out[key] = kept
  }
  return out
}

/**
 * Filter one parsed store to the accepted shape.
 * @param {unknown} parsed - the JSON read from storage.
 * @returns {{tags: Array<object>, sessions: object, workspaces: object}} the sanitized store.
 */
function sanitize(parsed) {
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tags)) {
    return { tags: defaultTags(), sessions: {}, workspaces: {} }
  }
  var tags = []
  var known = Object.create(null)
  for (var i = 0; i < parsed.tags.length && tags.length < TAGS_LIMIT; i++) {
    var raw = parsed.tags[i]
    if (!raw || typeof raw !== 'object') continue
    var id = typeof raw.id === 'string' && raw.id ? raw.id : ''
    var name = typeof raw.name === 'string' ? raw.name.trim() : ''
    if (!id || !name || known[id]) continue
    known[id] = true
    tags.push({
      id: id,
      name: name.slice(0, TAG_NAME_MAX),
      color: colorOr(raw.color, TAG_COLORS[tags.length % TAG_COLORS.length]),
    })
  }
  return {
    tags: tags,
    sessions: sanitizeAssignments(parsed.sessions, known),
    workspaces: sanitizeAssignments(parsed.workspaces, known),
  }
}

/**
 * Write the whole store back, dropping empty assignment entries.
 * @param {{tags: Array<object>, sessions: object, workspaces: object}} store - what to keep.
 * @returns {void}
 */
function writeStored(store) {
  try {
    var sessions = keepAssigned(store.sessions)
    var workspaces = keepAssigned(store.workspaces)
    window.localStorage.setItem(TAGS_KEY, JSON.stringify({ v: 1, tags: store.tags, sessions: sessions, workspaces: workspaces }))
  } catch (error) {
    console.warn('[dsh-vim] could not persist tags', error)
  }
}

/** Drop empty entries from one assignment map. */
function keepAssigned(assignments) {
  var out = {}
  if (!assignments || typeof assignments !== 'object') return out
  for (var key in assignments) {
    if (!Object.prototype.hasOwnProperty.call(assignments, key)) continue
    if (assignments[key] && assignments[key].length) out[key] = assignments[key]
  }
  return out
}

/** A copy of one stored tag. */
function copyTag(tag) {
  return { id: tag.id, name: tag.name, color: tag.color }
}

/**
 * The tag vocabulary, in its own order.
 * @returns {Array<{id: string, name: string, color: string}>} fresh copies.
 */
function tagsOf() {
  var tags = readStored().tags
  var out = []
  for (var i = 0; i < tags.length; i++) out.push(copyTag(tags[i]))
  return out
}

/**
 * Record one new tag.
 * @param {string} name - the label, trimmed.
 * @param {string} color - one palette colour.
 * @returns {?{id: string, name: string, color: string}} the new tag, or null when
 *   the name is empty, already taken, or the vocabulary is full.
 */
function createTag(name, color) {
  var word = String(name || '').trim().slice(0, TAG_NAME_MAX)
  if (!word) return null
  var store = readStored()
  if (store.tags.length >= TAGS_LIMIT) return null
  for (var i = 0; i < store.tags.length; i++) {
    if (store.tags[i].name === word) return null
  }
  var tag = {
    id: nextTagId(),
    name: word,
    color: colorOr(color, TAG_COLORS[store.tags.length % TAG_COLORS.length]),
  }
  store.tags.push(tag)
  writeStored(store)
  return copyTag(tag)
}

/**
 * Rewrite one tag's name and colour in place, keeping its identity and every
 * conversation it is attached to.
 * @param {string} id - the tag's id.
 * @param {string} name - the new label, trimmed.
 * @param {string} [color] - the new colour; omit to keep the current one.
 * @returns {?{id: string, name: string, color: string}} the updated tag, or null
 *   when unknown, empty, or colliding with another tag's name.
 */
function updateTag(id, name, color) {
  var target = String(id || '')
  var word = String(name || '').trim().slice(0, TAG_NAME_MAX)
  if (!target || !word) return null
  var store = readStored()
  for (var i = 0; i < store.tags.length; i++) {
    if (store.tags[i].id === target) continue
    if (store.tags[i].name === word) return null
  }
  for (var j = 0; j < store.tags.length; j++) {
    if (store.tags[j].id !== target) continue
    var tag = {
      id: store.tags[j].id,
      name: word,
      color: color === undefined ? store.tags[j].color : colorOr(color, store.tags[j].color),
    }
    store.tags[j] = tag
    writeStored(store)
    return copyTag(tag)
  }
  return null
}

/**
 * Drop one tag from the vocabulary and from every conversation and workspace.
 * @param {string} id - the tag's id.
 * @returns {boolean} whether it was removed.
 */
function removeTag(id) {
  var target = String(id || '')
  if (!target) return false
  var store = readStored()
  var tags = []
  for (var i = 0; i < store.tags.length; i++) {
    if (store.tags[i].id !== target) tags.push(store.tags[i])
  }
  if (tags.length === store.tags.length) return false
  store.tags = tags
  for (var session in store.sessions) {
    if (!Object.prototype.hasOwnProperty.call(store.sessions, session)) continue
    var kept = store.sessions[session].filter(function (tagId) {
      return tagId !== target
    })
    if (kept.length) store.sessions[session] = kept
    else delete store.sessions[session]
  }
  for (var workspace in store.workspaces) {
    if (!Object.prototype.hasOwnProperty.call(store.workspaces, workspace)) continue
    var remaining = store.workspaces[workspace].filter(function (tagId) {
      return tagId !== target
    })
    if (remaining.length) store.workspaces[workspace] = remaining
    else delete store.workspaces[workspace]
  }
  writeStored(store)
  return true
}

/**
 * The tag ids one conversation carries, in tag vocabulary order.
 * @param {string} sessionId - session id.
 * @returns {Array<string>} fresh copies.
 */
function sessionTagIds(sessionId) {
  var key = String(sessionId || '')
  if (!key) return []
  var store = readStored()
  var assigned = store.sessions[key] || []
  var out = []
  for (var i = 0; i < store.tags.length; i++) {
    var id = store.tags[i].id
    if (assigned.indexOf(id) >= 0) out.push(id)
  }
  return out
}

/**
 * The tags one conversation carries.
 * @param {string} sessionId - session id.
 * @returns {Array<{id: string, name: string, color: string}>} fresh copies.
 */
function sessionTags(sessionId) {
  var key = String(sessionId || '')
  if (!key) return []
  var store = readStored()
  var assigned = store.sessions[key] || []
  var out = []
  for (var i = 0; i < store.tags.length; i++) {
    if (assigned.indexOf(store.tags[i].id) >= 0) out.push(copyTag(store.tags[i]))
  }
  return out
}

/**
 * Put one tag on a conversation, or take it off.
 * @param {string} sessionId - session id.
 * @param {string} tagId - the tag's id.
 * @returns {boolean} whether the tag is on the conversation now.
 */
function toggleSessionTag(sessionId, tagId) {
  var key = String(sessionId || '')
  var target = String(tagId || '')
  if (!key || !target) return false
  var store = readStored()
  var exists = false
  for (var i = 0; i < store.tags.length; i++) {
    if (store.tags[i].id === target) {
      exists = true
      break
    }
  }
  if (!exists) return false
  var assigned = store.sessions[key] ? store.sessions[key].slice() : []
  var at = assigned.indexOf(target)
  if (at >= 0) {
    assigned.splice(at, 1)
    if (assigned.length) store.sessions[key] = assigned
    else delete store.sessions[key]
    writeStored(store)
    return false
  }
  assigned.push(target)
  store.sessions[key] = assigned
  writeStored(store)
  return true
}

/**
 * Replace one conversation's tags with a given set.
 * @param {string} sessionId - session id.
 * @param {Array<string>} ids - the tag ids to keep.
 * @returns {Array<string>} the ids now in effect, in vocabulary order.
 */
function setSessionTags(sessionId, ids) {
  var key = String(sessionId || '')
  if (!key) return []
  var store = readStored()
  var wanted = []
  var source = Array.isArray(ids) ? ids : []
  for (var i = 0; i < source.length; i++) {
    var id = String(source[i] || '')
    if (id && wanted.indexOf(id) < 0) wanted.push(id)
  }
  var kept = []
  for (var j = 0; j < store.tags.length; j++) {
    if (wanted.indexOf(store.tags[j].id) >= 0) kept.push(store.tags[j].id)
  }
  if (kept.length) store.sessions[key] = kept
  else delete store.sessions[key]
  writeStored(store)
  return kept
}

/**
 * The tag ids one workspace carries, in tag vocabulary order.
 * @param {string} workspaceId - workspace id.
 * @returns {Array<string>} fresh copies.
 */
function workspaceTagIds(workspaceId) {
  var key = String(workspaceId || '')
  if (!key) return []
  var store = readStored()
  var assigned = store.workspaces[key] || []
  var out = []
  for (var i = 0; i < store.tags.length; i++) {
    var id = store.tags[i].id
    if (assigned.indexOf(id) >= 0) out.push(id)
  }
  return out
}

/**
 * The tags one workspace carries.
 * @param {string} workspaceId - workspace id.
 * @returns {Array<{id: string, name: string, color: string}>} fresh copies.
 */
function workspaceTags(workspaceId) {
  var key = String(workspaceId || '')
  if (!key) return []
  var store = readStored()
  var assigned = store.workspaces[key] || []
  var out = []
  for (var i = 0; i < store.tags.length; i++) {
    if (assigned.indexOf(store.tags[i].id) >= 0) out.push(copyTag(store.tags[i]))
  }
  return out
}

/**
 * Put one tag on a workspace, or take it off.
 * @param {string} workspaceId - workspace id.
 * @param {string} tagId - the tag's id.
 * @returns {boolean} whether the tag is on the workspace now.
 */
function toggleWorkspaceTag(workspaceId, tagId) {
  var key = String(workspaceId || '')
  var target = String(tagId || '')
  if (!key || !target) return false
  var store = readStored()
  var exists = false
  for (var i = 0; i < store.tags.length; i++) {
    if (store.tags[i].id === target) {
      exists = true
      break
    }
  }
  if (!exists) return false
  var assigned = store.workspaces[key] ? store.workspaces[key].slice() : []
  var at = assigned.indexOf(target)
  if (at >= 0) {
    assigned.splice(at, 1)
    if (assigned.length) store.workspaces[key] = assigned
    else delete store.workspaces[key]
    writeStored(store)
    return false
  }
  assigned.push(target)
  store.workspaces[key] = assigned
  writeStored(store)
  return true
}

/**
 * Every conversation's tag assignments, for the debug surface.
 * @returns {object} session id -> array of tag ids.
 */
function allTagAssignments() {
  var store = readStored()
  var out = {}
  for (var session in store.sessions) {
    if (Object.prototype.hasOwnProperty.call(store.sessions, session)) {
      out[session] = store.sessions[session].slice()
    }
  }
  return out
}

export {
  allTagAssignments,
  createTag,
  removeTag,
  sessionTagIds,
  sessionTags,
  setSessionTags,
  tagsOf,
  toggleSessionTag,
  toggleWorkspaceTag,
  updateTag,
  workspaceTagIds,
  workspaceTags,
}
