# Nexus 2.66.4 validation · 2026-12-27

This Web patch keeps the Bun and Fastify server, dependencies, storage format, permissions and message policies from 2.66.3.

## Reproduction and correction

- In 2.66.3, a two-member server displayed zero rows and no header after closing and reopening Members or returning to chat during a voice call. The browser still held both records. Clearing the panel had left its previous markup cached. Identical results were skipped on the next render.
- Clearing a view now resets its cached markup. The renderer also checks for an unexpectedly empty host before reusing a result. The panel retains its loaded pages and scroll offset on the same server. Changing servers resets both.
- An open chat panel carries over to voice. Earlier clients saved a default closed voice panel that was indistinguishable from an explicit close. A previous open voice panel is retained. An earlier closed default now follows chat until the user toggles Members in voice. This choice stays on the device.
- In the same 1920 × 950 scenario with a call active, a duplicate-message warning used to shrink the list from 514 to 436 px and move the selected row by 78 px. With this fix the list height stayed at 514 px, the scroll offset stayed at 125 px and the row stayed at y = 564 px before, during and after the notice. The card now floats over the list and may cover a few rows until dismissed. It leaves 10 px above the voice card or profile.
- Account recovery uses a consistent render path across success, failure and retry. A simulated HTTP 503 followed by a successful reply with the same account data restored the original details. Search results also use the shared renderer.

## Local verification

- Chromium with the unmodified Web entry point and synthetic users. Tested member panel visibility, joining a voice channel with simulated microphone input, navigating back to text with the call active, a repeated message returning HTTP 201 then 429, opening the overview, switching between servers with two members and one member, hanging up, and reloading with separate voice and text choices.
- Additional browser checks covered DMs, forum, media, overview, text, voice, repeated toggles and compact drawers. A simulated 202-member list rendered 80, 160 and 202 entries. Switching between text, voice and overview and reopening the list preserved the 1390 px scroll offset.
- Two Chromium sessions exchanged WebRTC media through a local TURN relay. All 47 call and notification layout checks passed, including camera preview, voice only, returning to chat and leaving. A further 206 layout checks passed across 21 viewport sizes in Orbit Dark and Nexus Light. The notification tests also covered a touch swipe, zoom, safe area insets and long messages.
- Focused tests passed in the rendering, viewport, interface, voice, media, gesture, locale, release and settings suites. Regression coverage is in `test/render-stability.test.js` and `test/viewport.test.js`.
- Release checks use fresh extractions of the ZIP, a frozen Bun install, `bun run check`, `bun run test` and verification of all 4,302 source and asset fingerprints. The launcher test runs `start.sh`, signs in with a synthetic 2.66.3 account, restarts and checks the existing session.

## Limits

Browser checks ran on Linux with emulated screen sizes and touch input. Physical devices, physical capture hardware, Safari, Firefox and the Windows launcher were outside these checks. No production service or private database was used. Keep your existing `.env` and `data/` when applying the update.

---

# Nexus 2.66.3 validation · 2026-12-27

This Web update changes notification placement, presentation and responsive channel layout. It retains the Bun and Fastify server, dependencies, call transport, permissions, storage schema and cooldowns from 2.66.2.

## Placement

- A single notification sits in the sidebar with 10 CSS pixels of clearance above the profile, or above the active call card and its preview. Both cards use the same inset and corner radius. The channel list reserves space only while the notice is visible.
- A phone with a closed drawer shows a compact floating card above the editor or call controls. A short landscape drawer can leave too little room for a channel row. In that case the card uses the free area beside the drawer. Floating cards can temporarily cover part of the chat or dialog.
- The live region stays outside the workspace while a dialog is open. The dismiss and reload buttons remain available. Release notes are available in English, Romanian, Hungarian, Polish and Simplified Chinese.

## Browser checks

- Local Chromium 158, Orbit Dark with English UI and Nexus Light with Romanian UI. Each run checked 103 layouts across 21 viewport sizes from 280 to 1907 CSS pixels wide. Cases included regular and very long text, a pending reload, settings, the media picker, a closed drawer and an open drawer. No collisions with the profile or visible call card were observed.
- Two browser sessions joined a WebRTC call through a local TURN relay using synthetic audio and camera sources. The call checks covered 47 placements across 13 viewport sizes, including the 760/761 px layout transition, the camera preview, voice only, the full call screen, returning to chat and leaving. At 1366 × 768 the notification and voice card each measured 258 × 58 px with a 10 px gap. The preview expanded the call card and moved the notification above it.
- Repeating the same message against the temporary server produced HTTP 201 and then 429. The warning appeared above the profile. The list stayed at the bottom when already scrolled to its end. Widening the top navigation did not move the card.
- Touch emulation checked a swipe starting on notification text, safe area offsets, a 194 px visible height and 175% zoom. A resize feedback loop found in the initial zoom test was fixed by observing only the external anchors. The repeated test finished without a browser error.

## Package checks and limits

Run `bun test --timeout 20000 test/interface.test.js test/viewport.test.js test/mobile-interactions.test.js test/mobile-shell.test.js test/release-announcements.test.js test/locale-settings.test.js` for the 119 focused tests. The release procedure uses ZIP extraction, a frozen Bun install, `bun run check`, `bun run test` and verification of all 4,302 manifest entries. The separate launcher check uses `start.sh`, a temporary 2.66.2 account, login, shutdown, restart and session reuse. Existing private configuration and user storage are unnecessary for these checks.

The device sizes and touch input were emulated on Linux. Physical phones, a physical capture card, Safari, Firefox and the Windows launcher were outside this patch verification. The local relay does not test production connectivity. Keep the existing `.env` and `data/` when replacing the Web files. Nothing was deployed.

---

# Nexus 2.66.2 validation · 2026-12-26

This Web patch changes notification layout and interaction. It retains the Bun 1.5.0 and Fastify 5.12.10 stack, the database schema and the server policies from 2.66.1. No production settings or user data are needed for testing.

## Notification checks

- A real duplicate message sent to the local test server returned HTTP 429 after the initial HTTP 201. In Chromium, the warning was centered at (953.5, 46) in a 1907 px wide Orbit workspace. The navigation bar spanned y = 10 to 82. The warning used plain muted text, a small error icon and a 44 px dismiss target. Its background was transparent.
- Browser checks covered 18 viewport sizes from 280 to 1907 CSS pixels wide in Orbit Dark with English labels and Nexus Light with Romanian labels. The 164 layout checks included warnings, long unbroken text, update actions, settings and the emoji picker. The tested notices stayed inside the viewport and left the workspace dimensions unchanged.
- The toolbar was widened and restored while a notice was visible. The notice moved below the header when space ran out and returned to the free area when the controls shrank. The layout also passed tests with safe-area insets, 175% zoom and a 194 px visible height.
- A simulated touch swipe starting on notification text dismissed the notice. The browser previously cancelled horizontal movement over the scrollable text. Vertical scrolling and pinch zoom remain enabled.
- Reload remained available after a temporary message expired. Tests cover repeated messages, paused timers, keyboard focus, pointer hover, limited horizontal space and both navigation offsets. Run `bun test --timeout 20000 test/interface.test.js test/viewport.test.js test/mobile-interactions.test.js test/release-announcements.test.js test/locale-settings.test.js` for the focused suite of 115 tests.

## Package checks and limits

The release check uses a fresh ZIP extraction, a frozen Bun install, `bun run check`, `bun run test` and manifest verification. Startup and session continuity use `start.sh` and temporary records created with the 2.66.1 schema. Preserve the existing `.env` and `data/` when installing this update.

The browser checks used local Chromium on Linux. Physical phones, Safari, Firefox and the Windows launcher were not part of this verification. On narrow screens and for very long content, a compact notification temporarily floats over the content below the header. The workspace stays in place. No publishing or production deployment is part of this patch.

# Nexus 2.66.1 validation · 2026-12-26

The [patch report](LAUNCH-REPORT-2.66.1.md) covers the comparison against 2.66.0, device emulation, duplicate detection and known limits. The Bun 1.5.0 suite passed all 677 tests across 61 files. Syntax checks covered 106 server and test scripts and 79 browser modules.

- Reproduce the message policy tests with `bun test --timeout 20000 test/media-cooldowns.test.js test/communication-api.test.js test/communication-settings.test.js`. The HTTP tests run against Fastify and temporary SQLite databases. GIPHY URLs are fixtures.
- Chromium exercised WebRTC audio and video with generated HDMI and USB inputs, a local TURN relay, both color modes and five viewport sizes. Two tabs tested picker cooldowns on desktop and with touch emulation. Real HDMI hardware, public TURN infrastructure and independent Safari and Firefox installations remain unverified.

# Nexus 2.66.0 validation · 2026-12-26

See the [release report](LAUNCH-REPORT-2.66.0.md) for controlled benchmarks, real Chromium calls through a temporary local TURN relay, simulated HDMI inputs, 5 GiB uploads, security checks and deployment limits. All account and storage fixtures were disposable.

# Nexus 2.65.1 validation · 2026-12-25

- Dependency-upgrade candidate: Bun 1.5.0; 647 tests passed across 60 files; 49 focused mail, push, request-security and hardening tests also passed. Full dependency advisory scan returned no published advisories on the audit date.
- Production-only baseline advisory scan was clean. The previous direct development ws pin had a high-severity DoS advisory; production Socket.IO already resolved ws 8.23.4. Updated manifests and third-party notices retain exact dependency attribution.
- The 2.65.1 package retains schema 20, `.env.example`, existing UI and all supported languages. No real account data or private configuration is included. Physical-device, real VPS, SMTP and TURN verification remain outstanding.

# Nexus 2.65.0 validation · 2026-12-25

- Bun 1.5.0 on Linux. Syntax checks cover 105 server and test scripts and 77 browser modules. The automated suite has 647 tests in 60 files.
- Browser checks used headless Chromium and temporary accounts. The responsive review covered 50 distinct views across 25 viewport sizes from 280 to 2560 CSS pixels wide. The matrix sampled all five supported languages, Nexus and Orbit, Light and Dark. It was not a full Cartesian product.
- The checks looked for unexpected horizontal overflow, clipped controls, asymmetric panel margins, undersized media grids and page exceptions. They included chat, DM, forums, media upload and viewing, reactions, the picker, rules, discovery, settings, search and authentication. Deliberately scrollable areas and ellipsized labels were evaluated separately.
- The message edit flow ran with the unmodified browser entry point at 1366 × 768 and 390 × 844. After saving, the confirmation stayed centered through settings navigation and could be dismissed by click or touch swipe. Isolated tests also exercised duplicate notices, long strings, dropdowns, an update action, pinch zoom and simulated display cutouts.
- In the 568 × 320 landscape fixture the emoji results area increased from 8 to 126 CSS pixels. Other regressions included translated buttons, excessively long names, the image fit button and repeated Unicode reaction symbols.
- Package checks use temporary server credentials and a synthetic database. No real user configuration or data is distributed. Physical mobile keyboards, device-specific WebViews, native Windows, macOS and a public VPS remain outside this test run.

# Nexus 2.64.0 validation · 2026-12-25

- Bun 1.5.0 and Fastify 5.12.10 on Linux. All 642 automated tests passed across 60 files. The syntax check covered 105 server and test scripts and 77 browser modules.
- Temporary accounts exercised assigned and unassigned role files, cross-server access, missing disk files, removed database references, upload cleanup, owner transfer and uploader deletion. The API tests cover private file MIME types, byte ranges, oversized JSON, source checks, incomplete uploads and rollback of a mixed valid and invalid multipart batch.
- Chromium checks used widths of 320, 390, 768 and 1440 CSS pixels with Dark/Nexus in English and Light/Orbit in Romanian. The scenarios included the rules dialog, role list and editor, missing and corrupt originals, repeated DOM updates, new artwork and a WebSocket connection. Reduced motion was also checked at 320 and 768 px. An actual local picture was uploaded, positioned, saved and verified after reload in the small viewport.
- The shell launcher ran with Bun and no Node executable on its search path in a fresh installation with spaces in the folder name. A synthetic account created with the earlier schema and password routine signed in successfully. Its session survived a shutdown and restart with the compact memory profile. The launcher also reported an occupied port during a separate diagnostic check.
- Packaging uses release fingerprints and ZIP integrity checks. Only the example configuration is included. No live accounts, private configuration, host database or original uploads were needed.
- The batch files were checked for paths and Windows line endings. Native Windows, macOS, physical mobile devices, a live VPS, external SMTP and TURN were outside this test run. Previous release measurements below describe their original environments.

# Nexus 2.63.2 validation · 2026-12-01

- All **635 automated tests pass**, without failures, cancellations or skips. Syntax checks pass for **103 server/test scripts and 76 browser modules**. Schema 20 and dependency pins remain unchanged.
- Browser checks use Linux Chromium, synthetic accounts, original WebM files and touch emulation. At **320, 390, 768 and 1440 CSS pixels**, in Dark/Nexus and Light/Orbit, picker, shortcut settings, profile status and picture/video viewers fit without horizontal overflow or JavaScript page errors. Desktop/phone screenshots are inspected. Native Windows, macOS, iOS and Android hardware and other browser engines are not claimed as tested.
- The compact picker has **306–310 px of result height**, enough for **six complete emoji rows** at each of the eight normal viewport/mode cases. All eight categories are present; narrow rails expose arrows, and End/Home reveal the active category without moving the document. No server/category dropdown is added. A 320 × 400 focused search keeps usable results. Short 260/320 px viewport fixtures preserve the active composer and unfinished draft, show results and restore navigation after the viewport grows again.
- Shortcut search filters by action name and the assigned chord. A microphone-only filter remains after recording Alt+Q and authenticated preference synchronization. A no-match state, count feedback, Escape and clear button work; Escape clears the query while leaving settings open. Unit coverage also checks English/localized matching, unchanged binding maps, bounded input and escaped markup.
- Both status editors use a **48 px** selector and a **22 × 22 px** corner clear button. Clearing the selected emoji does not change the selector or text input width. The profile form’s inherited minimum button height no longer stretches the overlay. The shorter profile Save action fits on a single line at 320 px.
- The file-kind icon, Download and Close measure **44 × 44 px**. Their vertical centers align, and header/media stage edges have equal left/right insets in every tested picture/video case. Long filenames retain their full title. Native video click/tap still plays, and the existing saved-volume, access, original-byte and native-only regressions pass.
- Release announcements and new labels include the four existing optional translations. No production account, original private `.env` or `data/` is opened, compared or modified. Tests use disposable storage. Final ZIP verification covers all release fingerprints, CRCs, source-only contents and executable shell-launcher permissions; private files, installed dependencies and QA files are excluded.

# Nexus 2.63.1 validation · 2026-12-01

- All **634 automated tests pass**, without failures, cancellations or skips. Syntax checks pass for **103 server/test scripts and 76 browser modules**. The account preference fields reuse the existing JSON store; schema 20 and dependency pins remain unchanged.
- Browser checks use Linux Chromium, synthetic accounts, original WebM files and touch emulation. At **320, 390, 768 and 1440 CSS pixels**, in Dark/Nexus and Light/Orbit, picker navigation and picture/video viewers fit without horizontal overflow or JavaScript page errors. Desktop and phone screenshots are inspected. Native Windows, macOS, iOS and Android hardware and other browser engines are not claimed as tested.
- The composer picker contains no server/category selects. Eight direct category buttons remain reachable, and a six-server icon fixture scrolls with the mouse wheel and arrow controls. Server selection retains filtering. The GIF tab omits the server filter. A 320 × 400 short viewport leaves a usable result grid while searching.
- A real native WebM toggles play/pause from a click, an emulated touch and focused Space/Enter, once per press. Control tests retain prevented-click and repeat safeguards and remove listeners on destruction. Download and Close have identical 44 × 44 bounds and centered icons in picture/video layouts at each tested width/mode.
- A 20% volume choice persists through next media, close/reopen and page reload. A second signed-in tab updates the open player to 35% and muted; another account retains its own full-volume/unmuted default. Restoring a saved value does not create preference revision echoes. API tests reject malformed/out-of-range levels, preserve notification volume and avoid repeated writes for equal values. A simulated volume-locked browser keeps the requested account level when changing mute.
- Current release announcements and new navigation labels include the four existing optional translations. The Shortcuts section uses the universal keyboard icon. Native-only decoding, original media bytes, existing access checks and reduced-motion behavior remain in place.
- Original private `.env` and `data/` were not opened, compared or modified. Tests use disposable storage. Final ZIP verification covers every release fingerprint, CRCs, source-only contents and executable shell-launcher permissions; private files, installed dependencies and QA files are excluded.

# Nexus 2.63.0 validation · 2026-12-01

- All **630 automated tests pass**, with no failures, cancellations or skips. Syntax checks cover 102 server/test scripts and 76 browser modules. The final AltGraph/dead-key keyboard safeguards additionally pass the targeted 84-case keyboard/interface/preference suite. The existing npm dependency pins and schema 20 remain unchanged.
- Browser tests use Linux Chromium, synthetic accounts and touch emulation. At **320, 390, 768 and 1440 CSS pixels**, in Dark/Nexus and Light/Orbit, category selection, native picture/video viewing, shortcut settings and profile status controls fit without horizontal overflow or JavaScript page errors. Desktop and phone screenshots are inspected. Native Windows, macOS, iOS and Android hardware and other browser engines are not claimed as tested.
- A 102-item custom emoji fixture exposes 80 entries initially and all entries after Load more. All built-in categories are reachable through the complete themed selector, including on desktop. Result reconciliation retains existing keyed images rather than replacing the picker during paging.
- Picking a sticker or GIPHY fixture sends it immediately while preserving typed text and queued uploads. Unit coverage verifies a single request under concurrent duplicate clicks and preserves draft/pending identity. Received expressions retain their existing membership and historical-artwork API coverage. Expression attachments have no viewer action.
- A controlled original/still fixture retains identical geometry through ten hover cycles. GIFs resume after disabled animations are re-enabled even when HTMLImageElement.decode is deliberately made never to resolve. Focus/pageshow refreshes use the existing bounded animation controller; reduced-motion and disabled-animation rules remain respected. Uploaded animations may themselves contain flashing imagery.
- A real original WebM plays through the native video element. The themed controls exercise play, pause, seek and mute. Picture/video layout is exercised at every viewport/mode above. Closing releases listeners, clears the video source and pauses playback. The compatibility program/vendor codecs/source archives are absent. Its retired URL returns 404, and retained old directories are excluded from the runtime asset graph. The main Content Security Policy remains unchanged and no server conversion occurs.
- Custom reaction artwork appears in both the selected reaction and its open menu. Status clear controls sit beside the emoji rather than covering it. Default and custom chat emoji retain readable inline dimensions without turning into viewer links.
- A remapped Alt+Q search binding is recorded through the real settings UI, persisted through the authenticated preference API and executed. Tests cover client/server validation, supported IDs, reserved chords, account preference equality, exact modifiers, Command/Control mapping, composition, AltGraph, dead keys, modal gating, repeat guards and disabled assignments. Browser/OS-reserved combinations and global system shortcuts remain outside the web app's control.
- Following a channel mention in a 55-channel list expands its collapsed category and scrolls the target into its sidebar. Unit checks verify that visible channels do not repeatedly move and that the document does not scroll. Existing message, upload, reaction and channel permission regressions remain intact.
- Original private `.env` and `data/` were not opened, compared or modified. Tests use disposable storage. Final ZIP verification covers release fingerprints, CRCs, source-only contents and executable shell-launcher permissions; private files, installed dependencies and QA files are excluded.

# Nexus 2.62.0 validation · 2026-12-01

- `npm run check` verifies 101 server/test scripts and 73 browser modules. All **623 automated tests pass**, with no failures, cancellations or skips. The exact existing dependency pins remain unchanged.
- New API coverage verifies animated original upload bytes, custom expressions in DMs and other servers, origin membership, private-library denial, recipient proof URLs, custom reactions, leaving a server, historical edits, status emoji validation, blocked access and source membership revocation. Schema 20 adds one independent status emoji field; all database tests use disposable fixtures. The original private `.env` and `data/` were neither opened nor tested in this update.
- Browser checks use Linux Chromium with touch emulation and synthetic accounts. At **320, 390, 768 and 1440 px**, both Dark and Light modes pass for DM emoji/sticker selection and status editing. The same custom library is usable in DMs, and non-member recipients decode only received artwork. Themed server filters, popup tab changes and keyboard controls remain usable. No horizontal overflow or JavaScript page errors are observed.
- Fifteen GIF hover cycles retain identical dimensions even when a provider's original and still have different aspect ratios. Popup and parent nodes remain identical across tab/filter changes. Unit tests cover reduced motion, disabled-motion hover/focus behavior, retained frames after a failed decode, stale source jobs and stable geometry during reconciliation. This removes interface-induced resizing/flashing; uploaded animations can still contain flashing imagery.
- Native WebM previews decode a real frame. Unit cases cover late video dimensions after metadata, bounded reads, cancelled/off-screen loads and failed cards that do not repeatedly expand/retry during scrolling.
- The integrated compatibility player decodes a synthetic **HEVC Main 10 + AAC MP4** that this Chromium cannot play natively, and an **H.264 + AAC MP4**. Picture/audio rendering, time advancement, pause, seeking, return to native playback, Escape and close cleanup pass. Its local decoder resources are not requested before explicit compatibility selection. The iframe has a separate Wasm/worklet policy; the main application policy remains unchanged. Browser tests include the Light/Orbit Romanian phone view. No runtime third-party decoder requests or page errors are observed.
- No server video conversion is performed; original/range bytes and access gates retain their regression coverage. Native Windows, iOS and Android hardware and the user's actual problematic clips are not available in QA. Software decoding depends on device resources and the bundled codec set; corrupt, encrypted and unbundled formats are not guaranteed. Complete component source archives and licenses accompany the independent player.
- Final delivery is a source/asset ZIP with release fingerprints and ZIP CRC verification. It excludes `.env`, `data/`, installed node_modules, QA accounts, test runtime storage and browser tools. Source-only deployment keeps the host's existing private files.

# Nexus 2.61.0 validation · 2026-12-01

- `npm run check` passes; all **611 tests** pass with the pinned dependency tree. New coverage checks expression permissions, membership and cross-server/DM scope, original upload bytes, file type and size limits, aliases, quotas, reactions, edits, retirement/history retention, shared-file deletion safety, ownership transfer/account deletion and orphan cleanup.
- Browser checks use Linux Chromium with touch emulation. The unified picker and chat pass at **320, 390, 768 and 1440 px** in Dark and Light modes, across Nexus and Orbit layouts. Server expression settings pass at 320, 390 and 768 px in both modes. No horizontal overflow, broken message emoji or JavaScript page errors were observed.
- Real UI upload and selection of custom emoji/stickers pass. The complete built-in picker catalog resolves to bundled SVG assets. Unified GIF search/selection uses a controlled GIPHY response fixture; the original production key is not used in QA.
- A valid original WebM shows its frame in chat, stays paused inline and plays in the large viewer. Custom emoji also render in viewer captions. Preview concurrency is bounded, stalled reads are cancelled and off-screen sources are released. Unsupported device codecs retain the existing viewer fallback. Actual Windows/iOS/Android hardware is not claimed as tested.
- On an isolated copy of the supplied database, two migration opens preserve identical hashes for every row in all **34 existing tables (809 rows)**. Schema 19 adds only expression metadata and message references. SQLite quick check passes and foreign-key errors remain zero. No live mail, push delivery or original-account login is performed.
- The complete ZIP is checked against its release fingerprints and ZIP CRCs. The original `.env` and every one of the **65 original `data/` files** are preserved byte for byte, including the existing database backup. Dependencies and executable launcher permissions are retained. QA databases, browser tools, downloaded QA video, temporary files and node_modules are excluded.

# Nexus 2.60.1 — launcher resource controls

- Linux `start.sh` starts the verified 2.60.1 server from an installation path containing spaces. Automatic sizing, explicit `.env` overrides, and overrides inherited from the shell reach readiness. Each run reports the expected V8 heap limit and worker count and exits cleanly after SIGTERM.
- Below-normal CPU priority is verified through the Linux scheduler. An above-normal request either applies or reports the OS restriction while starting normally. Malformed heap values stop startup with an actionable error. The resource tests cover the 576 MiB automatic target for a detected 1 GiB host and the 3072 MiB maximum automatic target.
- All 589 automated cases were verified. The community wrapper case passed on an isolated rerun after its local dependency directory was installed. Syntax checks pass for 94 server and test scripts and 68 browser modules. The Windows batch launcher uses the same checked Node resource parser. Native Windows execution was unavailable in the test environment.
- The package preserves `.env` and all 65 `data/` files byte for byte. It includes the resource examples in `.env.example` and README. Startup tests use disposable configuration and storage.

# Nexus 2.60.0 — appearance and conversation controls

- All **587 automated tests** pass. Existing preference tests cover defaults, retired palettes, account isolation, offline queues, in-flight changes, and synchronization between authenticated sessions. Syntax checks cover 93 server and test scripts and 68 browser modules.
- **1336 checks across 204 live Chromium view cases** pass with both modes and layouts. Viewports range from 320 to 1600 CSS pixels and include portrait phones, landscape, tablet, desktop, and a desktop with both sidebars resized. A 1344-pixel desktop can reproduce a central panel below 640 pixels. Long topics retain their full text while visible headings and actions share a single row.
- Text and DM headers, discovery, forum, media gallery, threads, voice, topic and rules dialogs, the image viewer, and Appearance are exercised. Tests cover narrow DM actions, selection and persistence of both modes, consistent browser colors, the original accent, and representative text contrast. Desktop and phone screenshots were inspected. WebKit could not start because the test host lacks its required libraries.
- The private `.env` and all 65 `data/` files are compared byte for byte with the supplied archive. The release keeps schema 18, dependency pins, executable launchers, and the same complete set of application files.

# Nexus 2.59.0 — performance, security and private-data compatibility

- **587 automated tests pass**, with no failures, cancellations or skips, on Node 24.22.1. This includes account/recovery races, permissions and block gates, original media, multipart/resumable uploads, realtime, community setup/recreation, frontend behavior and all new production regressions. `npm run check` verifies 93 server/test scripts and 68 browser modules. Tests use disposable fixtures and do not load the supplied private environment.
- New regressions exercise bounded password work and wait expiry, current/legacy hashes and login upgrades, session retention and immediate socket revocation, source rejection before JSON decoding, explicit proxy peer trust, anonymous Engine.IO rejection, early chunk locks, account/global backpressure, aborted/oversized chunk recovery, aborted multipart cleanup, low-disk refusal, delegated channel/role artwork resume, bilateral reaction privacy/cache invalidation, redacted preflight, HTTP limits/draining and bounded rate-limit key state. The existing six-video original-byte stress fixture explicitly reserves six account writer slots; default admission/retry behavior is tested separately.
- **165 live Chromium checks across 27 responsive geometry/presence cases pass** with Nexus and Orbit at 1920×1080, 1440×1000, 1280×900, 1024×768, 768×1024, 390×844, 320×568 and 568×320. Romanian, Hungarian, Polish and Simplified Chinese, long identity text and large member counts are included. There is no horizontal overflow or page error, and live counts update without replacing their DOM node. Desktop and phone screenshots were inspected. The browser uses real authenticated Socket.IO and the revised server, with synthetic accounts and all outbound services disabled.
- The supplied database passes SQLite quick check and foreign-key checks. An isolated original-data copy retains identical hashes for every row in all **34 user tables (809 records, including 8 users and 380 messages)** after two idempotent index openings, application startup, readiness and authorized bootstrap reads. Eight indexes are added; schema 18 and all original records remain unchanged. Test-only sessions are removed before comparison. Original files are copied from the input archive for final packaging, not from a running or migrated database.
- A before/after synthetic benchmark uses 100,000 messages, 10 channels and 500 members. Mean local history response falls from 312.27 to 1.91 ms and SQL statements per history request from 104 to 6. Bootstrap SQL statements fall from 2,054 to 58. A concurrency-12, 120-request local history sample and separate query-plan microbenchmark confirm the removed scans. These samples do not certify Internet throughput or a maximum community size; see [measurement details and limits](PRODUCTION_AUDIT.md).
- The production dependency advisory scan reports **0 known vulnerabilities** across severity categories at the time checked. Exact dependency pins and supported Node engine ranges remain unchanged. This does not rule out unknown vulnerabilities or replace later advisory scans.
- The private HTTPS environment changes only `TRUST_PROXY=loopback` and `SECURE_COOKIES=true`; all other values are retained. Redacted preflight checks pass against an isolated data copy and the real configuration. No TURN relay is configured; SMTP is configured but no delivery was attempted. No real push, email, recovery-link delivery or provider/relay request is sent in these checks.

The complete release contains 264 fingerprinted source/assets/docs/test files plus metadata and the intentionally included original private environment/data. Packaging verifies CRC, every release fingerprint, all original data-file SHA-256 values, only the two authorized environment differences and executable shell scripts. Installed dependencies, Git history and QA artifacts are excluded. This private update ZIP must not be published as a public source release.

Apply the package only to its intended installation, with the old process stopped and a current complete backup. Do not overwrite newer live records with an older bundled snapshot. Run `npm ci --omit=dev`, `npm run preflight`, restart the actual service and reload clients. Test TURN, SMTP/push delivery and sustained capacity on the actual deployment before broad public access. Local Chromium emulation does not certify physical iOS/Android devices, all browser engines, every network or every possible attack.

# Nexus 2.58.2 — overview member indicator alignment

- The existing online/total member component now belongs to the server identity row. Its trailing edge matches the banner and channel grid, with a shared vertical center alongside the avatar when enough room is available. Flexible wrapping keeps it right-aligned below the identity on narrow content panels. Counts, accessible labels and live presence handling retain their existing implementation.
- **165 live Chromium checks across 27 geometry/presence cases** pass, with Nexus and Orbit at 1920×1080, 1440×1000, 1280×900, 1024×768, 768×1024, 390×844, 320×568 and 568×320. Additional cases exercise Romanian, Hungarian, Polish and Simplified Chinese labels, long server names/descriptions and larger counts. The component aligns to the banner/grid within one CSS pixel, remains separate from the description, and produces no horizontal overflow or page errors. Screenshots were inspected.
- A second live member changes the visible count from 1 / 3 to 2 / 3 and back without replacing its DOM node. Its accessible label updates and the right alignment remains correct.
- Existing overview/community regressions pass; release-note and startup checks cover the matching patch version and full release metadata. No new test files or dependencies were added for this presentation change.
- The complete archive retains 260 release files plus metadata, passes CRC/fingerprint/document-link checks and retains executable setup scripts. Backend, setup/recreation scripts and all 20 setup data/assets, schema 18, original media, production sounds and exact dependency/runtime pins are unchanged. Private configuration/data, installed dependencies and QA/browser files are excluded.

These are local Chromium viewport/touch checks. Physical devices and other browser engines are not certified by this layout verification. Preserve `.env`, `data/` and external storage when applying the complete archive, then restart Nexus and reload the page.

# Nexus 2.58.1 — deliberate community recreation

## Verified for this fix

- `npm run check`: **90 server/test scripts and 68 browser modules**, including matching current-version release notes.
- `npm test`: **569 passed, 0 failed** on Node 24.22.1. New regressions cover complete recreation from a missing bound community, fresh IDs and all 15 guides despite stale managed-post state, preservation of an existing imported server and its ownership checks, refusal to adopt another same-name server, safe own/different official bindings, late rollback, read-only preview, pre-write snapshot and repeated no-op behavior.
- The executable shell wrapper is tested without arguments after deleting its earlier import, from outside a folder containing spaces, with `.env` pointing to external database/upload paths. It recreates all **19 channels, 6 custom roles and 15 pinned starting posts**, then returns to no-op behavior. The same wrapper still forwards preview/help/custom-manifest arguments and performs the existing Node check.
- A real API deletion on the original 2.58.0 build reproduces the exact reported deletion-marker error. A complete 2.58.1 overlay followed by a no-argument shell run successfully rebuilds the community, uses a new server ID, resets prepared-state bindings and produces one consistent snapshot before mutation. The formerly joined guest is not silently re-added: this is a fresh prepared community.
- Production readiness, current health/version/release notes and original creator login pass after restarting the rebuilt installation. An unrelated server, its conversation, account/password hash, `.env` and external storage paths remain intact. Every rebuilt artwork/gallery file matches its supplied original bytes. Foreign-key checks pass, and a later setup run keeps a post-rebuild topic edit without another snapshot.

## Packaging and limits

The archive retains all **20 setup data/assets files byte for byte** at bundle revision 3. It contains 260 fingerprinted release files plus release metadata, retains executable shell permissions and passes CRC/hash/document-link checks. Dependency pins, supported Node range, production audio, original media handling, schema 18 and application UI source are unchanged. Only the explicit setup path enables recreation; ordinary startup and an unflagged direct importer never recreate a deleted community. The option never resets a community that still exists.

The shell is executed on Linux. The Windows batch command is reviewed to pass the same explicit `--recreate` flag with its existing quoted installation path and forwarded arguments; physical Windows/macOS execution is not certified by these local checks. The previous web layout/feature validation remains recorded below.

Preserve `.env`, `data/` and external storage, apply the complete release, stop Nexus, run setup-community.bat or setup-community.sh, then restart Nexus. Direct npm invocation can opt in with `npm run setup:community -- --recreate`. Backups capture the current database; previously deleted member history is not recovered by a fresh rebuild.

# Nexus 2.58.0 — Skypixel Framework community refresh

## Verified

- `npm run check`: **90 server/test scripts and 68 browser modules** pass syntax and release-note version checks on Node 24.22.1.
- `npm test`: **564 passed, 0 failed**. Community regressions cover the fresh 19-channel/6-role/15-guide setup, all six channel types, original PNG/GIF bytes and properly scoped gallery files, shared forum covers, public welcomes, least-privilege recognition/stage roles, a complete revision-2 fixture, stable IDs/history/assignments, custom owner identity/topics/permissions/crops, untouched versus edited/deleted guides, monotonic pins, later revisions without duplicate artwork, same-revision no-op, creator/ownership/deletion guards, path/symlink rejection, incompatible/private channel collisions, dry-run, consistent snapshots, late SQL rollback and interrupted-copy cleanup that retains unrelated uploads.
- The shipped executable shell launcher is run from outside a folder containing spaces, with a real `.env`, external database/upload paths, no arguments, `--dry-run`, `--help` and an invalid argument. Database changes and one automatic snapshot occur only on actual application. A repeat makes neither another community change nor another snapshot.
- Live HTTP/WebSocket integration uses the prepared community itself: normal members accept current rules, receive one server-icon welcome per actual join/rejoin, cannot publish in arrivals/announcements, create a support topic and replies, publish an original gallery image and read both seeded originals and the forum cover. Private channels are filtered and reject direct access. A Stage host can speak/share on stage; an ordinary listener cannot. Tester gains lab access without team access or moderation powers.
- **220 live Chromium checks across 12 layouts** exercise Nexus and Orbit at 1440×1000, 1024×768, 768×1024, 390×844, 320×568 and 568×320. The member sees only public Overview destinations, follows real guide channel links, opens forum guides/replies, sees working forum/media actions, decodes both original gallery assets and the live welcome icon, and reads the current Rules document within viewport bounds. The owner reads the genuinely private staff guide. No page errors, failed artwork requests or horizontal page overflow were observed. Screenshots were inspected and the seeded gallery caption was kept compact.
- Overview card regressions distinguish text, announcements, forums, media, voice and stage while retaining configured glyphs. Empty-channel greetings resolve only authorized stable channel references, retain renamed destinations and escape owner-supplied HTML.

## Archive and real upgrade

The complete ZIP passes CRC, 260 release-file hashes, browser import targets and documentation links; its shell launcher retains executable bits. Dependency pins and the supported Node range remain unchanged. The original supplied icon/banner and production sounds remain byte-identical. No private configuration, user data, installed dependencies, local QA/browser files, backup snapshots, native-app trials or update helper are shipped.

A fresh extracted production installation passes readiness and every release fingerprint. An actual original 2.57.0 importer prepares a revision-2 community before a manual **2.57.0 → 2.58.0** overlay. Normal startup leaves that community unchanged. The explicit new CLI then upgrades it in place, repeats without duplication, and survives restart. All old community channel IDs and original file records remain, the custom CEO identity and general topic stay intact, and an unrelated server is unchanged. Exactly one consistent database snapshot is produced.

The overlay also retains `.env`, password hash/login, status, messages/reactions, original image/document/video files, language/time/motion/appearance preferences, welcome crops and schema 18. Historical conversion jobs/cache stay untouched and inactive even with old conversion environment flags present. Foreign-key checks pass.

## Practical limits

Browser checks use Chromium viewport/touch simulation. The POSIX launcher is executed on Linux; Windows batch and macOS host behavior are reviewed but are not physically certified here. Physical Safari/iOS/Android, other browser engines, hardware call devices and Internet/TURN deployment are not certified by these local checks. Stage/voice capacity still follows the configured global participant limit; setup does not introduce a broadcast server or automatic role assignment.

Preserve `.env`, `data/` and any external storage paths, apply the complete release, stop Nexus before explicit community setup, then restart it. Setup backups contain the database; include original uploads in ordinary full backups. See [community setup](COMMUNITY_SETUP.md) for safe previews, refresh rules and recovery.
