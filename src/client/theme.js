/**
 * Colours of the plugin's own windows, taken from the host's theme tokens.
 *
 * The host publishes the alias tokens on `body`: light by default and dark
 * under `body[data-ds-dark-theme]`, so every window painted on the body
 * follows the host's Appearance setting without this plugin reading it.
 * Each value keeps the dark literal it replaced as its fallback, so a host
 * that renamed a token loses tone rather than legibility.
 */
var UI_INK = {
  base: 'var(--dsw-alias-bg-base, #17181d)',
  raised: 'var(--dsw-alias-bg-layer-1, rgba(30, 30, 35, 0.99))',
  ink: 'var(--dsw-alias-label-primary, #f2f2f4)',
  inkSoft: 'var(--dsw-alias-label-secondary, #8a8f9b)',
  inkFaint: 'var(--dsw-alias-label-tertiary, #7c818d)',
  inkGhost: 'var(--dsw-alias-label-tertiary, rgba(242, 242, 244, 0.45))',
  inkOff: 'var(--dsw-alias-label-tertiary, rgba(242, 242, 244, 0.30))',
  line: 'var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.10))',
  lineSoft: 'var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.065))',
  lineStrong: 'var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.14))',
  edge: 'var(--dsw-alias-border-l4, rgba(255, 255, 255, 0.22))',
  well: 'var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.045))',
  fill: 'var(--dsw-alias-interactive-bg-active, rgba(255, 255, 255, 0.08))',
  accent: 'var(--dsw-alias-state-done-primary, #c4b5fd)',
  warn: 'var(--dsw-alias-state-warn-primary, #fbbf24)',
  ok: 'var(--dsw-alias-state-success-primary, #4ade80)',
  done: 'var(--dsw-alias-trajectory-accent, #7dd3fc)',
  error: 'var(--dsw-alias-state-error-primary, #f87171)',
}

/**
 * Shared chrome for the plugin's floating windows.
 *
 * Every window — the task window, the model picker, recent documents and the
 * stacked dialogs — reads the same header rhythm, radii, surface and shadow
 * from here, so one window never reads as a different product. Placement and
 * per-window size stay with the window itself.
 */
var OVERLAY = {
  backdrop: {
    position: 'fixed',
    left: '0',
    top: '0',
    right: '0',
    bottom: '0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(15, 17, 22, 0.32)',
    zIndex: '2147483001',
    // The backdrop is a surface to look through: the card takes the clicks,
    // the page under it keeps answering, and a press beside the card closes
    // the window without being swallowed.
    pointerEvents: 'none',
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    background: UI_INK.raised,
    color: UI_INK.ink,
    border: '1px solid ' + UI_INK.lineStrong,
    borderRadius: '14px',
    boxShadow: '0 24px 64px rgba(0, 0, 0, 0.42), 0 2px 8px rgba(0, 0, 0, 0.18)',
    overflow: 'hidden',
    pointerEvents: 'auto',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 14px',
    fontSize: '1em',
    letterSpacing: '0',
    borderBottom: '1px solid ' + UI_INK.lineSoft,
  },
  title: {
    flex: '0 0 auto',
    fontSize: '1.05em',
    fontWeight: '600',
    letterSpacing: '0.02em',
    color: UI_INK.ink,
    whiteSpace: 'nowrap',
  },
  summary: {
    flex: '0 1 auto',
    minWidth: '0',
    fontSize: '0.86em',
    color: UI_INK.inkSoft,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  spacer: { flex: '1 1 auto' },
  footer: {
    padding: '9px 14px 10px',
    fontSize: '0.78em',
    color: UI_INK.inkFaint,
    borderTop: '1px solid ' + UI_INK.lineSoft,
    lineHeight: '1.6',
  },
  input: {
    boxSizing: 'border-box',
    minWidth: '0',
    font: 'inherit',
    fontSize: '0.9em',
    height: '30px',
    padding: '0 10px',
    borderRadius: '8px',
    border: '1px solid ' + UI_INK.line,
    background: UI_INK.well,
    color: UI_INK.ink,
    outline: 'none',
  },
  iconButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    width: '30px',
    height: '30px',
    flex: '0 0 auto',
    padding: '0',
    borderRadius: '8px',
    border: '1px solid transparent',
    background: 'transparent',
    color: UI_INK.inkSoft,
    fontSize: '1.05em',
    cursor: 'pointer',
    userSelect: 'none',
    lineHeight: '1',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    boxSizing: 'border-box',
    minWidth: '0',
    padding: '8px 10px',
    borderRadius: '9px',
    border: '1px solid transparent',
    background: 'transparent',
    color: UI_INK.ink,
    cursor: 'pointer',
    userSelect: 'none',
  },
  rowActive: {
    background: UI_INK.fill,
    borderColor: UI_INK.lineStrong,
    boxShadow: 'inset 2px 0 0 ' + UI_INK.accent,
  },
}

export { UI_INK, OVERLAY }
