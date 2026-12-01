# Runtime maintenance and verification

The payload owns its MutationObserver, ResizeObserver, event AbortController, scheduled UI scans, animation frames, and viewport recovery. Reinjection disposes the prior owner; removing the theme disconnects it so UI controls cannot reappear from later mutations.

Text and span updates inside existing agent/user responses do not cause document-wide theme scans. Geometry reads are coalesced into one animation frame. The Markdown presentation uses CSS, static surfaces, local horizontal code scrolling, and no per-token fade animation. Reduced-motion preferences disable theme transitions.

## Native viewport recovery

Some Linux Electron launches maximize the native window before the Hub WebContentsView receives the final size. Styling cannot change native view bounds. The payload checks on startup, load, focus and return from a hidden state. It requires a visible maximized window at zoom factor 1 and a persistent dimension mismatch larger than both 96 CSS px and 15% of that dimension. A normal restore/maximize cycle is attempted at most once per document, including payload hot reloads. It waits for the window manager between operations and always attempts to return to maximized state if removal happens during the operation.

This is a bounded workaround for the native resize race; it does not patch application binaries. A failed attempt is not repeatedly retried. Window bridge errors are contained. The selected theme and other preferences are preserved.

## Regression suite

Requires Node 22+ and Playwright with an installed Chromium browser (development tools only):

```sh
node --test tests/runtime.test.cjs
```

If Playwright or Chrome is supplied by the host outside this repository:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome node --test tests/runtime.test.cjs
```

Build and syntax-check the actual payload, then verify the running application:

```sh
python3 scripts/build_payload.py
node --check dist/theme_payload.js
node scripts/verify_cdp.js
```

The suite covers streamed text, teardown, repeated injection, reduced motion, native repair including async teardown races, normal/restored/zoomed windows, readable prose, overflowing diagrams, split-browser clipping, and independent bubble selection. The Electron bridge is replaced only in native-window boundary tests; DOM, CSS, observers and timers run in a real browser.

## Consolidated lifecycle and preferences

The compiled payload embeds the shared schema from `engine/config.js` and waits for head/body before booting. Bootstrap and remote preference application do not write back to the daemon. Explicit user changes are normalized, atomically persisted and applied to other pages without reinjection. External JSON edits are polled and ignored if invalid. Payload changes replace the registered navigation script and reload the available preset names. A pending DOM-ready bootstrap is replaced when a newer config arrives.

The daemon and tooling use the same target filter and bounded HTTP/CDP commands. Graceful daemon shutdown unregisters its navigation scripts; uninstall also cancels pending DOM-ready work and removes visible theme resources. The engine never clicks host Working/Thought controls.
