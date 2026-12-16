import { escapeHtml } from '../slides'
import { api, describeError, NoKeyError, type State } from './api'
import { renderHome } from './home'
import { keepAlive } from './keepAlive'
import { renderWrap } from './wrap'

const app = document.querySelector<HTMLElement>('#maker')!
const closeLink = document.querySelector<HTMLButtonElement>('[data-close]')!

/** Bumped on every page change and on close. A page only draws while its number is still the current one. */
let view = 0
let closed = false

/** #/wrap/<id> shows one wrap; anything else is the home page. */
function wrapIdFromHash(): string | null {
  return /^#\/wrap\/([a-z0-9-]+)$/.exec(location.hash)?.[1] ?? null
}

async function start(): Promise<void> {
  if (closed) return
  const mine = ++view
  const isCurrent = () => mine === view
  app.onclick = app.onchange = app.oninput = null
  window.onblur = window.onfocus = null
  try {
    const state = await api<State>('/api/state')
    if (!isCurrent()) return
    const id = wrapIdFromHash()
    if (id) await renderWrap(app, state, id, isCurrent)
    else renderHome(app, state)
  } catch (err) {
    if (!isCurrent()) return
    if (err instanceof NoKeyError) return showNoKey()
    app.innerHTML = `<section class="panel"><h2>Something went wrong</h2><p>${escapeHtml(describeError(err))}</p><p>Go back to the terminal, press q, then type <code>wrapped</code> again.</p></section>`
  }
}

/** This page is done: show `panel`, hide the Close link, and stop every page from drawing over it. */
function end(panel: string): void {
  if (closed) return
  closed = true
  view++
  app.onclick = app.onchange = app.oninput = null
  closeLink.hidden = true
  app.innerHTML = panel
}

/** The app has stopped. */
function showClosed(): void {
  end(`<section class="panel closed"><h2>iMessage Wrapped is closed.</h2><p>Run <code>wrapped</code> in Terminal to open it again.</p></section>`)
}

/** The app is running, but this tab doesn't have its key: most often the address was copied into another browser. */
function showNoKey(): void {
  end(
    `<section class="panel closed"><h2>Open this page with the link in Terminal</h2>` +
      `<p>iMessage Wrapped is running, but this tab doesn't have its private key. That happens when the address is copied from another browser: the key isn't part of the address you see.</p>` +
      `<p>In Terminal, copy the whole link after <q>open in your browser:</q> (it ends in <code>?t=</code> and a long code) and paste it into this browser.</p></section>`,
  )
}

closeLink.addEventListener('click', async () => {
  if (!confirm('Close iMessage Wrapped? Your wraps stay saved.')) return
  try {
    await api('/api/close', {})
  } catch {
    // Already stopped: the page says closed either way.
  }
  showClosed()
})

window.addEventListener('hashchange', () => void start())
void start()
void keepAlive(showClosed, showNoKey)
