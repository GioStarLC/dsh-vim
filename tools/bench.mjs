/**
 * Performance benchmark for the dsh-vim client bundle.
 *
 * Runs a handful of realistic workloads against the real bundle through the
 * selftest harness (fake DOM + virtual clock), so the numbers reflect the
 * plugin's own work rather than a browser's rendering. Each run starts from a
 * clean page; the reported value is the median of several runs.
 *
 * Run: node tools/bench.mjs [runs]
 */
import { performance } from 'node:perf_hooks'
import { reset, tap, clock, feed, registry, statusFeed, body, fakeWindow } from './selftest/harness.mjs'
import { seed, ago, todayAt } from './selftest/helpers.mjs'

const RUNS = Number(process.argv[2]) || 7
const ONLY = process.argv[3] || ''

const WORKSPACES = 6
const PER_WORKSPACE = 20
const ACTIVE_PER_WORKSPACE = 5

function seedWorld() {
  const rows = []
  const items = []
  for (let w = 0; w < WORKSPACES; w++) {
    const ids = []
    for (let i = 0; i < PER_WORKSPACE; i++) {
      const id = `s${w}-${i}`
      ids.push(id)
      const active = i < ACTIVE_PER_WORKSPACE
      rows.push({
        id,
        displayTitle: `conversation ${w}-${i} with a reasonably long title`,
        updatedAt: active ? ago(0.2 + i * 0.05) : ago(30 + i),
      })
    }
    items.push({ workspaceId: `w${w}`, title: `workspace ${w}`, path: `G:\\work\\w${w}`, sessionIds: ids })
  }
  seed(rows)
  registry.publish([], items)
  for (let w = 0; w < WORKSPACES; w++) {
    for (let i = 0; i < ACTIVE_PER_WORKSPACE; i++) statusFeed.put(`s${w}-${i}`, { running: i === 0, completionUnread: i === 1 })
  }
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

function fmt(ms) {
  return ms.toFixed(2) + ' ms'
}

const scenarios = {
  async 'task-window-open'() {
    await reset()
    registry.publish([], [
      { workspaceId: 'w0', title: 'workspace 0', path: 'G:\\work\\w0', sessionIds: ['a0'] },
      { workspaceId: 'w1', title: 'workspace 1', path: 'G:\\work\\w1', sessionIds: ['a1'] },
    ])
    seed([
      { id: 'a0', displayTitle: 'warm session', updatedAt: ago(0.1), retainedBy: { mainView: 1 } },
      { id: 'a1', displayTitle: 'another', updatedAt: ago(0.2) },
    ])
    const start = performance.now()
    tap('f')
    const elapsed = performance.now() - start
    tap('Escape')
    return elapsed
  },

  async 'task-window-open-120'() {
    await reset()
    seedWorld()
    const start = performance.now()
    tap('f')
    const elapsed = performance.now() - start
    tap('Escape')
    return elapsed
  },

  async 'task-window-refresh-120'() {
    await reset()
    seedWorld()
    tap('f')
    const start = performance.now()
    for (let i = 0; i < 50; i++) {
      statusFeed.put(`s${i % WORKSPACES}-0`, { running: i % 2 === 0, completionUnread: i % 2 === 1 })
    }
    const elapsed = performance.now() - start
    tap('Escape')
    return elapsed / 50
  },

  async 'scroll-swipe'() {
    await reset()
    const start = performance.now()
    tap('d')
    clock.advance(800)
    const elapsed = performance.now() - start
    return elapsed
  },

  async 'board-open-120'() {
    await reset()
    seedWorld()
    const start = performance.now()
    tap('j')
    const elapsed = performance.now() - start
    tap('Escape')
    return elapsed
  },

  async 'board-status-tick'() {
    await reset()
    seedWorld()
    tap('j')
    const start = performance.now()
    for (let i = 0; i < 50; i++) {
      statusFeed.put(`s${i % WORKSPACES}-0`, { running: i % 2 === 0, completionUnread: i % 2 === 1 })
    }
    const elapsed = performance.now() - start
    tap('Escape')
    return elapsed / 50
  },
}

const results = {}
for (const [name, run] of Object.entries(scenarios)) {
  if (ONLY && !name.includes(ONLY)) continue
  const samples = []
  for (let i = 0; i < RUNS; i++) samples.push(await run())
  results[name] = { median: median(samples), samples }
}

console.log(`runs per scenario: ${RUNS}`)
for (const [name, { median: m, samples }] of Object.entries(results)) {
  console.log(`  ${name.padEnd(28)} ${fmt(m).padStart(10)}   [${samples.map(fmt).join(', ')}]`)
}
