# Nexus 2.54.3 — background-call card visibility

## Verified for this update

- `npm run check`: **86 server/test scripts and 63 browser modules** verified.
- `npm test`: **547 passed, 0 failed** on Node 24.22.1. The existing call-navigation regression again checks suppression in the exact active server/DM voice view, visibility in home/text views and cleanup without a call/account. All existing media, installation/window, permissions, directory-artwork, account/recovery and migration regressions pass.
- **1,891 live Chromium checks** cover all four saved themes at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360. Real solo server-room and DM voice sessions use local virtual microphones. The card has no displayed box or reserved phone footer in the active call view; it appears in text/discovery, has one floating action and keeps the correct DM/server label. Return hides the card again without leaving the call. The same DM's text view correctly shows the background call; ending either call removes the card. Viewport fit, saved appearance and document overflow pass. Each viewport uses fresh disposable accounts while retaining the production six-invites-per-minute limit. Desktop/phone active-versus-away screenshots were inspected. No page errors were observed.

## Packaging and retained behavior

Only the call-card visibility guard, its existing regression expectations, version metadata and release documentation change. All backend, CSS, image, installation, floating-window and production-audio bytes are identical to 2.54.2. This patch makes no sound selection or media-routing change. Schema 18, pinned dependencies, supported Node 24.15+/26.x ranges and all eight original setup assets are retained.

Complete ZIP bytes/CRC, release fingerprints, browser imports and documentation links are verified. Fresh extracted production startup and a manual 2.54.2 → 2.54.3 overlay preserve `.env`, account/password hash/login, custom status, preferences, positioned welcome artwork, server settings, messages, reactions and original uploads. Foreign keys remain clean.

These are Chromium viewport/touch simulations and local solo-call checks, not certification on physical devices, Safari or Internet/TURN transport. Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. The archive contains no user data/environment, installed dependencies, QA files, audition assets or native-app trials.

---

# Nexus 2.54.2 — visible directory avatars and balanced controls

## Verified for this update

- `npm run check`: **86 server/test scripts and 63 browser modules** verified.
- `npm test`: **547 passed, 0 failed** on Node 24.22.1. Seven new real-API security regressions cover current-avatar/crop delivery to the block owner and authorized moderation readers; denial of banners, unassigned images, attachments, metadata/download/compat actions, anonymous/other accounts and stale images; exact-server restrictions; expiry/unban; and immediate role/membership revocation. Existing ordinary blocked-image, people-search, message/media, permissions, account/recovery, PWA/call, welcome and migration tests remain included. Existing call-navigation expectations reflect the persistent green card.
- **1,355 live Chromium checks** exercise all four saved themes at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360. Actual blocked and restricted-member images load with their crop; every directory avatar remains a 40 px square. Account omits the app block; one install entry remains in navigation and native refusal opens usable guidance. Owner/ordinary role actions align, including a long unbroken name. Discovery footers align below unequal content, server artwork has no pale outline, and the icon edit control stays inside its image. Connected real microphone calls retain exactly one floating entry in the green card and none in the voice row; the card fits the active voice view, returns from discovery and disappears on hangup. The native voice-only document window opens/closes without disconnecting the call. Dialog bounds and page overflow pass. Desktop/phone screenshots were inspected; no application page errors were observed.
- **9 additional actual camera/dock/native-window checks** verify that the active room suppresses the duplicate small camera preview, a native floating view borrows the current camera track without audio or another capture, the small preview resumes when navigating away, returning preserves the track without recapture, and hangup removes the card. These are real local virtual-device streams, not Internet/TURN throughput certification.
- **100 focused voice-control containment checks** cover all four themes and ten viewports, including short landscape sizes. Every voice action remains inside the viewport and main panel; the persistent phone call card does not cover the voice controls.
- Separate acoustic auditions contain six **48 kHz / 16-bit mono WAV** previews derived from CC0 VCSL recordings: Piano, Marimba and Kalimba message/incoming-call pairs. Finite phrases, zero endpoints, conservative peak/RMS levels and embedded assets stay under the inline size limit. **210 browser playback/layout checks** verify all six clips decoding/playing, live volume, Stop, no overlapping selections, natural completion and 736/390/320 px layouts in light/dark appearances. The samples are not installed in production pending the user's selection; technical playback checks do not establish a listener's taste.

## Packaging and retained data

Complete ZIP bytes/CRC, release fingerprints, browser imports and documentation links are verified. Fresh extracted production startup and a manual 2.54.1 → 2.54.2 overlay preserve `.env`, account/password hash/login, custom status, preferences, positioned welcome artwork, server settings, messages, reactions and original uploads. Schema 18 and foreign keys remain clean. Dependency pins, supported Node 24.15+/26.x ranges, all eight original community setup assets and production sound source remain intact.

Verification uses Chromium viewport/touch simulation and local virtual devices, not physical-device or Safari certification. Browser installation and picture-in-picture permissions remain authoritative. Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. The archive excludes user environment/data, installed dependencies, QA material, audition assets and native-app trials.

---

# Nexus 2.54.1 — symmetric picture frames and clear presence

## Verified for this update

- `npm run check`: **85 server/test scripts and 63 browser modules** verified.
- Existing interface, render-stability and community-interface suites: **94 passed, 0 failed**. The full existing suite also passes: **540 passed, 0 failed** on Node 24.22.1. No implementation-mirroring tests were added for this presentation patch.
- **611 live Chromium checks** exercise actual member rows, the presence menu, large profiles, discovery cards and normal/Welcome messages against a disposable backend. All four saved themes are verified at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360. Normal and Welcome artwork share their size/corner shape and text column; the profile ring shares its picture geometry; the menu indicators are square and their complete stroke fits inside the SVG. Discovery keeps its full 64 px image inside an external frame. Profile bounds and page overflow pass. No application page errors were observed.
- The actual exported avatar/server/symbol components and production CSS are painted in **all 64 theme/palette combinations**, plus all four themes at **DPR 2 and 3** using the Forest palette. **3,960 painted-pixel checks across 72 captures** verify equal left/right/top/bottom bands: 2 px opaque separator, 3 px status (4 px for a large profile), 1 px outer keyline; complete 3 px menu strokes with inner viewport clearance; and full server image coverage with an external 4 px backing plus 1 px edge. Synthetic solid-color picture fixtures deliberately match their status color. Rounded-square silhouette comparisons allow only native edge antialiasing variation. Desktop member/profile/discovery and narrow-phone menu screenshots were inspected.

## Packaging and retained data

Release fingerprints, ZIP bytes/CRC, browser imports and documentation links are verified. Fresh extracted production startup and a manual 2.54.0 → 2.54.1 overlay preserve `.env`, account/password hash/login, custom status, preferences, positioned welcome artwork, server settings, messages, reactions and original uploads. Schema 18 and foreign-key checks remain clean. Backend files, installation/floating-call modules, production audio, dependency pins, Node 24.15+/26.x ranges and all eight original community setup assets are retained.

Only the stylesheet, presence-menu SVG, version metadata and release documentation change. Verification uses Chromium viewport/touch simulation and DPR 1/2/3 raster checks; it is not physical-device or Safari certification. Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. The archive contains no user environment/data, installed dependencies, QA files, native-app trials or sound auditions.

---

# Nexus 2.54.0 — installable website and native floating calls

## Verified for this update

- `npm run check`: **85 server/test scripts and 63 browser modules** verified.
- `npm test`: **540 passed, 0 failed** on Node 24.22.1. New regressions cover independent worker registration, one-use native prompts, dismissal/error recovery, newer opportunities during a pending prompt, installed/standalone detection, insecure-origin and platform guidance, listener disposal, secure/top-level PiP capabilities, live media-session controls, room/block/track gates, duplicate pending opens, account/call changes during an open, late automatic responses, native refusals and teardown. Existing voice, permissions, accounts/recovery, uploads, welcome artwork, migrations, notifications and message tests remain included.
- **710 live Chromium installation/window checks** cover all four themes at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360. Focused passes complete the matrix, including the final compact navigation correction. The actual browser reports zero installability errors and parses the standalone app identity plus 192/512 px icons. Browser prompt/installed-event fixtures exercise explicit installation and promotion cleanup. The root worker becomes active without depending on notification enrollment.
- Actual **Document Picture-in-Picture windows** show live camera/generated-screen MediaStreams, prefer the current screen, switch sources, retain muted video-only previews, share the current palette/theme and keep 44 px controls inside the separate 420x360 viewport. Real application mute/deafen states, preserved receive-audio routes, no extra microphone capture, Return, native close and actual call hangup are checked. The shared loaded stylesheet, own viewport and cached binary Inter font avoid an unstyled/serif first window or a separate font-loading stall. Desktop and narrow/landscape screenshots are inspected. No application page errors were observed.
- **16 extra live checks** use actual local microphone/camera capture with virtual devices in real server rooms. They verify voice-only content, borrowed camera-track identity without audio, resizing to 280x220/360x260/420x360, live appearance changes, native video PiP with document PiP disabled, video ending without disconnecting voice, media-session hangup and ordinary calls when neither window capability is available.

## Browser and network boundary

The runtime's WebRTC peers could negotiate offers/answers but could not gather ICE candidates. Remote preview fixtures therefore supply real local camera and generated display tracks to the existing call model; this matrix is not an end-to-end Internet/TURN throughput test. Separate real solo calls verify capture and the native window/video APIs. The headless browser keeps tested pages visible, so real tab-switch automatic entry was not observed. Browser-action registration, automatic-open lifetime/race logic and manual native entry are verified; automatic behavior still requires a qualifying browser/capture session and the user's browser permission. No Safari or physical-device certification is claimed.

## Packaging and retained data

Release fingerprints, complete ZIP bytes/CRC, browser imports and documentation links are verified. Fresh extracted production startup and a manual 2.53.0 → 2.54.0 overlay preserve `.env`, schema-18 records, account/password hash/login, custom status, preferences, positioned custom welcome artwork, messages, reactions and original uploads. Foreign keys remain clean. Dependency pins, Node 24.15+/26.x engine ranges, all eight original community setup assets and production sound source remain included.

Apply the complete archive, preserve `.env` and persistent storage, restart Nexus and reload clients. Public installation and device capture need HTTPS. The archive contains no user environment/data, dependencies, QA files, native-app trials or sound-audition page.

---

# Nexus 2.53.0 — custom welcome artwork and separate presence frames

## Verified for this update

- `npm run check`: **84 server/test scripts and 61 browser modules** verified.
- `npm test`: **526 passed, 0 failed** on Node 24.22.1. New regressions cover manager-only local image/crop assignment, foreign-server/purpose/external/markup rejection, authenticated file visibility, custom event snapshots, settings/event retention during orphan cleanup, malformed legacy event metadata, every actual rejoin beyond the old 20-event bucket, the retained 30-join account limit, safe account-deletion cleanup, additive schema-17 → 18 migration/reopen, current server artwork in legacy events and managed-poster error fallbacks. Existing account/recovery, permissions, notifications, voice, uploads, messages and interface regressions remain included.
- **1,110 live Chromium checks** exercise all four themes at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360 against disposable real backends. Actual file chooser uploads include PNG and animated GIF. The shared crop editor, Adjust icon, draft retention across sections, protected backdrop dismissal, normal form save, cancel recovery and reload are verified. New custom welcomes show the saved image/crop, while Server icon uses current artwork for both legacy and real rejoin events. Duplicate join requests add no welcome. Sidebar/server-card/overview PFP dimensions and full cover sizing remain consistent across the themes; user-bar outlines stay outside full artwork with a constant gap.
- **80 additional live browser checks** cover 104/90 px profile artwork and constant-width separated presence outlines, dialog bounds, controlled upload failures and restored controls at desktop, phone, narrow-phone and short-landscape sizes across all four themes. Desktop/phone/profile/settings screenshots are inspected. No application page errors were observed in the full matrix.
- Separate in-conversation sound auditions use real Kenney Interface Sounds CC0 clips. **38 audio/layout checks** verify all 30 distinct embedded MP3 buffers decoding and playing through a running AudioContext, finite incoming-call previews, Stop/action-change behavior and 736/390/320 px layouts in light/dark appearances. These samples are not installed in the production archive pending selection.

## Packaging and limits

The complete release manifest, ZIP CRC/bytes, browser imports and documentation links are verified. Fresh production startup and a manual 2.52.2 → 2.53.0 overlay preserve `.env`, account/password hash/login, custom status, preferences, server settings, messages, reactions and original uploads. Schema 18 adds only the welcome-icon crop column; foreign-key checks remain clean. Dependency pins, supported Node 24.15+/26.x engine ranges, all eight original community setup assets, restored rule-dialog proportions and production sound source are retained.

Verification uses backend tests and Chromium viewport/touch simulation, not certification on every physical device or Safari. Browser/OS permissions remain authoritative. The archive contains no user database/environment, installed dependencies, QA files, application trial or audition page. Apply the complete archive, preserve `.env` and persistent storage, restart Nexus and reload clients.

---

# Nexus 2.52.2 — consistent welcome icon picker

## Verified for this update

- `npm run check`: **83 server/test scripts and 61 browser modules** verified.
- Existing community-interface, community-feature/backend and composer/dialog regressions: **40 passed, 0 failed**. Managed welcome-icon choices include Music/Crown; unsupported values, unauthorized changes and event-snapshot preservation remain covered. The existing client/server choice-parity check includes all 24 values.
- **740 live Chromium icon-picker checks** cover all four themes at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360. The dropdown is absent; one icon is selected; every choice retains a 44 px target; the grid wraps inside the settings page. Keyboard Space, actual touch selection, focus preservation, section navigation with an unsaved choice, protected backdrop dismissal, normal Save changes and persistence after reload are verified against a real disposable backend. The server tile loads actual server artwork through the existing image/motion lifecycle. No application page errors were observed.
- **4 additional live artwork checks** change the server picture's crop from the normal image-positioning dialog on desktop and phone. The welcome tile updates in place, and its crop plus Server icon selection save together.
- Desktop and narrow-phone grid screenshots are inspected. The same icon-picker/icon-choice styles and choose-icon handler as role/channel settings are reused. Production sounds, database schema 17, dependencies, Node engine ranges and original community setup files are retained. The backend allowlist is extended only to bundled glyphs.

## Packaging

The complete release manifest, ZIP CRC/bytes, browser imports and documentation links are verified. No user data/environment, installed dependencies, QA files or application trials are packaged. Apply the complete archive, preserve `.env` and persistent storage, restart the backend and reload clients. Verification uses Chromium viewport/touch simulation rather than certification on every physical device.

---

# Nexus 2.52.1 — restore familiar dialog proportions

## Verified for this update

- `npm run check`: 83 server/test scripts and 61 browser modules verified.
- The existing community-interface and composer/dialog regression suites pass: **23 passed, 0 failed**. The underlying full 518-test suite was verified for 2.52.0; this patch changes rule-dialog presentation and version/documentation metadata only.
- The real-backend Chromium matrix exercises all four themes at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360. Long/empty rulebooks, full text and section navigation, written-rule end/checkbox gating, actual joining/profile links, icon saves, avatar coverage and native reply/drawer gestures are checked. Empty joins now retain the same restored 780 px maximum height as full rulebooks, bounded by the actual viewport. Desktop and phone screenshots are inspected.
- Backend files, production sounds, database migration logic and original community setup assets are byte-identical to 2.52.0. Dependency pins and supported Node engine ranges are retained. The archive and release fingerprints are regenerated and verified; no user data, environment, installed dependencies, QA material or application trials are packaged.

Apply the complete archive, retain `.env` and persistent storage, restart Nexus and reload clients. This is automated backend/Chromium viewport and touch verification, not physical-device certification. No new sound profile has been applied.

---

# Nexus 2.52.0 — roomy rulebooks, welcome mentions and artwork

## Verified for this update

- `npm run check`: **83 server/test scripts and 61 browser modules** verified.
- `npm test`: **518 passed, 0 failed** on Node 24.22.1. Added regressions exercise real automatic-welcome unread/push mentions versus ordinary self-authored messages, DND suppression, managed icon validation/persistence and event snapshots, schema-16 preservation through the additive schema-17 upgrade/reopen, safe server-image fallbacks, empty/long rulebook controls, short-height acceptance, scoped section scrolling, and reply swipes over inline mentions/author controls.
- **964 live Chromium reader/artwork/gesture checks** across Nexus, Orbit, Dusk and Mono at 1440x1000, 1280x900, 1024x768, 768x1024, 390x844, 360x640, 320x568, 844x390, 568x320 and 390x360. Complete long rules, section navigation, join end/checkbox gating, compact empty previews, actual joining/profile links, live welcome-icon saves, full artwork geometry and native touch reply/drawer gestures were exercised against disposable real backends.
- A separate **680 live dialog checks** cover account Profile, Voice & video, Preferences, Appearance, Blocked users and Account; server General, Permissions, Channels, Categories, Roles, Members, Moderation and Activity; channel settings, custom status, message search, server creation/join and new-message dialogs across the same ten sizes. Dialog bounds, readable panel dimensions and horizontal overflow were checked. Screenshots were inspected, including narrow join actions and desktop text alignment. Phone/desktop readers were checked again after final spacing adjustments.
- The native gesture regression accepts a new intentional pointerdown immediately after a completed swipe/hold instead of ignoring another tap inside the same message. Inline mention/author controls retain tap/hold behavior and also participate in deliberate reply swipes. Success feedback cannot cover dialog controls; error text allows underlying taps while its explicit actions remain usable.
- Written rulebooks retain scroll-to-end and explicit acknowledgment. Empty rulebooks have no artificial checkbox. The backend still rejects stale accepted fingerprints, banned joins and unauthorized updates. All existing account/recovery, access, reaction, message, upload, voice, notification and moderation tests remain in the suite.

## Packaging and scope

The complete archive retains dependency pins, the supported Node 24.15+/26.x ranges, original community setup assets and byte-identical production sound source. Schema 17 adds only the welcome-icon column; the schema-16 fixture preserves exact existing server settings and artwork positioning through repeated opens. Release hashes, ZIP CRC, packaged bytes, browser imports and documentation links are checked. Fresh production startup and a manual 2.51 → 2.52 overlay verify readiness/version, preserved `.env`, account/password hash, custom status, preferences, message, reaction, original upload and foreign keys.

These are automated backend and Chromium viewport/native-touch simulations, not certification on every physical device. WebKit was downloaded but could not launch because its required shared libraries are unavailable in this environment; Safari was not counted as verified. Browser/OS capture, audio output and notification permissions remain authoritative. Replacement audio is auditioned separately pending user choice and is not silently applied to production. The archive contains no user database/environment, installed dependencies, QA files, application trial or audition page. Apply the full archive, preserve `.env` and persistent storage, restart Nexus and reload clients.

---

# Nexus 2.51.0 — message rhythm, compact topics and reaction people

## Verified for this update

- `npm run check`: **83 server/test scripts and 61 browser modules** verified.
- `npm test`: **508 passed, 0 failed** on Node 24.22.1. New regressions cover authenticated/current message and private-channel access, DM isolation, bounded deterministic reaction pages, both block directions, independent read/write permission, retained toggle behavior, malformed inputs, deleted messages, stale account/emoji/dialog replies, page correction after removals, refresh coalescing/error pause and the retargeted touch-release click. Existing voice, account/recovery, notification, upload, migration, settings, composer and community tests remain included.
- **717 live Chromium checks** against disposable real backends at 1440x900, 1280x900, 1024x768, 768x1024, 390x844, 320x568 and 844x390. Every size exercised Nexus, Orbit, Dusk and Mono. Short topics stay below 230 px in the fixture; their title is 18 px. Long Markdown topics retain complete text and scroll internally, without an outer dialog scrollbar.
- The 2.50 fixture measured two normal text lines at 52.78 px and two channel-reference lines at 56.78 px. The updated renderer keeps the line heights within one pixel across the matrix. Reaction buttons have equal height and align with the message text; long drafts preserve the same composer and latest-message position.
- Each viewport's backend had 35 reacted-person fixtures. Right-click did not change the reaction. The reader mounted 30 identities, paged to the final five, switched emoji, opened the actual profile, updated while open and remained available to a member denied Add reactions. Previous/Next disabled states and dialog bounds were verified.
- Native touch events reproduced the release-click retargeting bug: opening the reader under a held finger could immediately open a profile. The regression now consumes that compatibility click and allows the next deliberate tap. Touch holds pass in the matrix. Failed identity requests pause automatic refresh until explicit retry, avoiding repeated calls after a rate/network error.
- Desktop/phone Dusk transcript, topic and people-dialog screenshots were inspected. No application page errors were observed. Original production sound source is byte-identical to 2.50; new sound designs are being auditioned separately.

## Packaging and scope

The complete ZIP retains dependency pins, the supported Node 24.15+/26.x ranges and original community setup files. Release fingerprints, ZIP CRC, packaged bytes, browser imports and documentation links are checked. Fresh production startup and a manual 2.50 → 2.51 overlay verify readiness/current version, preserved `.env`, account/password hash, custom status, preferences, message, reaction and original upload. Schema 16 is unchanged.

These are backend and Chromium viewport/touch simulations, not certification on every physical device. Browser/OS capture, audio output and notification permissions remain authoritative. The archive contains no QA files, user database/environment, installed dependencies, application trial or audition page. Apply the complete 2.51.0 archive, preserve `.env` and persistent storage, restart the backend and reload clients.

---

# Nexus 2.50.0 — overview clarity, shared status bubbles and distinct themes

## Verified for this update

- `npm run check`: **80 server/test scripts and 60 browser modules** verified.
- `npm test`: **494 passed, 0 failed** on Node 24.22.1. The overview regression covers authoritative ratio counts, the compact Members label, verified badge presence/absence and invisible-user fallback. Profile tests cover shared escaped status rendering and protection of an unsaved preview during live presence changes. Existing authentication, permissions, migrations, voice/audio, mobile composer, uploads, notifications and community regressions remain included.
- **1,218 live Chromium checks** against a disposable real backend at 1440x900, 1280x900, 1024x768, 768x1024, 390x844, 320x568 and 844x390, exercising all four themes. The matrix verifies no panel/dialog horizontal overflow, distinct Mono rail geometry, palette/theme independence, unchanged composer nodes, real left-sidebar drag widths, overview badge/ratio updates, centered content-sized preview/profile bubbles, long/reset status behavior, unsaved draft preservation, saved preferences, topic/rule readers, current-rule joining and welcome profile links, searches/pagination and owner-role editing.
- **366 additional focused Chromium checks** at 320x568 and 1440x900 cover the final implementation. A long multiline draft preserves the composer and latest-message position in every theme. Real fake-device voice joins/leaves show contained Dusk/Mono controls. Mono's four-column member view and right-sidebar drag are verified. Automatic microphone meters and temporary join-failure recovery remain working. A second authenticated browser changes the overview count without replacing its node and updates the accessible explanation.
- Desktop, phone and short-landscape screenshots of chat, overview, appearance, profile settings, rules and voice were inspected. Nexus and Orbit retain their original theme geometry; Dusk's cards and Mono's rail use the same conversation/media elements. No application page errors were observed. All users, audio and files are disposable test fixtures.

## Packaging and limits

The complete ZIP retains the original community setup assets, dependency pins and Node 24.15+/26.x engine ranges. Release fingerprints, ZIP CRC, packaged bytes, reachable browser imports and documentation links are checked. Fresh production startup and a manual 2.49 → 2.50 overlay verify readiness/current version while retaining the fixture `.env`, account/password hash, custom status, portable preferences, message and original upload. Schema 16 is unchanged.

These are backend and Chromium viewport/touch/user-agent simulations, not physical-device certification. Browser/OS capture and notification permissions remain authoritative. The interface still uses local styles and existing assets; no remote theme code, new backdrop filter or runtime dependency is added.

Apply the complete 2.50.0 archive, preserve `.env` and persistent storage, restart the backend and reload clients. The previous community features remain included.

---

# Nexus 2.49.0 — community customization and interface themes

## Verified for this update

- `npm run check`: syntax verified for **80 server/test scripts and 60 browser modules**.
- `npm test`: **493 passed, 0 failed** on Node 24.22.1. New cases cover authenticated/private join previews, current-rule acceptance for public/invite joins, stale-rule rejection, bans, transactional and bounded welcome posts, rejoin suppression, system-message forgery/edit/delete protection, target-channel validation, long topics, reserved owner-role authority, persisted appearance choices, paged moderation search, safe/authorized Markdown channel links, large blocked lists and reader consent state. Existing voice, authentication, recovery, uploads, composer, notification and permission regressions remain included.
- A schema-15 fixture retains exact account/password/status, server/rules, message and preference records through schema 16 and reopen. New servers default to welcome automation disabled. Existing schema 1/5/6/7/10/11/13/14 migration cases continue to pass with the current schema checkpoint.
- **674 live Chromium checks** against a disposable real backend: 1280x900, 1024x768, 768x1024, 390x844, 320x568 and 844x390. Each viewport exercised all four themes, color/theme independence, topic/rules readers, channel-reference navigation, category/empty-list menus, category plus preselection, blocked/moderation search and pagination, owner display save, contained ownership transfer, hidden scrollbars and real invitation joining with a clickable welcome profile. A fresh phone session restored the saved theme, color and scrollbar visibility.
- **116 additional focused checks** at 320x568, with an Android/mobile user agent and touch. These also verify a selected-input meter produces a real fake-device audio signal without a Test microphone button, and a simulated 503 join failure preserves consent, creates no membership and re-enables the action for successful retry. The narrow Join server action remains on one line inside the dialog.
- Desktop, phone and short-landscape topic/rules/join/member screenshots were inspected. Long documents scroll inside their own reader, without an outer dialog scrollbar. No application page errors were observed in the matrix. Test users, messages, restrictions and audio are disposable local fixtures.

## Packaging and scope

The complete ZIP retains original setup-community files, dependency pins and the Node 24.15+/26.x engine ranges. Release fingerprints, ZIP CRC, packaged source, browser imports and relative documentation links are checked. A fresh production launch and a manual overlay from 2.48.0 verify readiness/current build and preserve the fixture environment, stored account/password, message and upload bytes. Native application trials, user configuration/storage, installed dependencies and QA files are excluded from the archive.

These are automated backend and Chromium viewport/touch/user-agent checks, not certification on every physical device or independent security certification. Browser/OS notification and capture permissions remain authoritative. Reading acknowledgment records an account's consent to the current rulebook, not proof of comprehension. No remote stylesheet is imported; the interface themes are original local Nexus styles.

Apply the complete 2.49.0 archive, preserve `.env` and persistent storage, restart the backend and reload clients. See [community customization](COMMUNITY_CUSTOMIZATION.md) for settings and boundaries. The full previous communication/device functionality remains included.

---

# Nexus 2.48.0 — communication and community settings

## Verified for this update

- `npm run check`: syntax verified for 77 server/test scripts and 55 browser modules.
- `npm test`: **464 passed, 0 failed**. New tests cover real API permission denial/grants, role-assignment escalation protection, creator-ID binding for channel-delay bypass, channel cooldown persistence after message deletion/restart, account burst/minute/repeat limits across conversations, fixed preference normalization, status save/reset, bounded member search, video bitrate targets, clock-skew-safe client countdowns and microphone capture cleanup/races. Existing voice, navigation, upload, mobile composer, notification, authentication and data-preservation regressions remain covered.
- **177 live Chromium checks** against an isolated real backend, at 1280x900, 1024x768, 768x1024, 390x844, 320x568 and 844x390. Account/server navigation, no horizontal overflow, actual selected-input signal, speaker-test signal, automatic device refresh without a Refresh action, release of test tracks, profile-status draft persistence/save and real member-role assignment were exercised.
- The live server included **1,005 member fixtures plus its owner**. The member directory mounted only 20 search results per page; `@username` filtering found the expected member. Unsaved role edits survived selecting another member and returning.
- A touch/mobile-user-agent session verified Enter inserts a new line, a visible compact cooldown disables sending, the same composer node remains mounted and the normal hint returns on expiry. A second authenticated browser session changed the online count from one to two and back without replacing the overview counter.
- Screenshots of account, preferences, device and member settings plus the mobile cooldown were inspected. All media uses disposable fake microphone/camera devices and a local synthesized test signal; no user audio, real account or production server was used.

## Scope and deployment

These are browser viewport/touch/user-agent simulations and backend checks, not certification on physical iPhones, Android phones or every browser/driver. Manual notification permission and actual output-device selection remain controlled by the browser/OS. Video bitrate values are upper targets, not guaranteed throughput. Test-only capture never records or uploads sound. The meter never stops tracks borrowed from a live call or reroutes remote playback.

The additive `message_cooldowns` table preserves existing accounts, servers, messages and uploads. Apply the complete 2.48.0 archive, preserve `.env` and persistent storage, restart the backend and reload existing clients. The packaged release manifest is regenerated for all delivered files and verified before delivery. No dependency upgrade or native-app build is included.

---

# Nexus 2.47.0 — settings sidebar navigation

Account, server and channel settings share a vertical navigation component. The account/server sidebar remains mounted while sections update. At widths up to 760 px it becomes a drawer, leaving the full dialog width for the form. Channel sections retain one form and preserve every existing field and permission value.

## Verified for this update

- 443 automated Node checks, including four new checks for account/sidebar accessibility, permission-filtered server navigation, channel field preservation and escaped voice/channel names.
- 296 live Chromium checks against an isolated real Nexus backend at 1280x800, 1024x768, 768x1024, 390x844, 320x568 and 844x390. All account and owner-server sections were opened; outer dialog identity, no horizontal overflow, draft retention and save/discard confirmations were verified. Profile and channel edits saved successfully to the disposable database.
- 24 additional live checks at a short 390x400 viewport, with simulated portrait/landscape safe-area insets: keyboard activation, drawer focus trapping, orientation changes, per-section scroll restoration, server draft saving and validation of required channel fields in inactive sections. General, permission and message settings saved together.
- Upload progress is inserted in the settings content pane and does not move the header/sidebar. Success notices sit below open menus, preventing them from intercepting navigation controls; error notices retain their existing priority.
- Final screenshots were inspected for desktop, tablet, phone and landscape layouts. These are browser viewport/touch simulations, not physical-device certification.

Existing server-card banner alignment, latest-message-only DM previews, backend permissions, file limits, account recovery, voice and notification logic are retained. No database migration or dependency upgrade is required.

---

# Nexus 2.46.3 — DM conversation previews

The conversation list shows the display name and latest-message preview without an extra custom-status line. Custom statuses remain available in profiles, member lists and the existing presence controls.

Verified with the actual browser renderer at 390 and 1280 px: text, photos, PDF documents, spoiler attachments, GIFs and conversations without messages. Applying the real live-presence update handler changes the profile status while leaving every conversation preview untouched and adding no status nodes to the DM list. The existing custom-status rendering test now checks this distinction explicitly.

The 2.46.2 server-banner alignment correction is preserved. No database or dependency changes are included.

---

# Nexus 2.46.2 — server-card banner alignment

The shared server-card layout now anchors its content to the top of stretched grid rows. Both uploaded banners and the default gradient retain the same 110 px height. Badges, descriptions and missing icons no longer vertically center a shorter card and push its banner downward.

Verified in Chromium with the actual serverCard renderer and stylesheet at viewport widths 360, 390, 768, 782 and 1280 px. Four variants cover an uploaded banner, default banner, missing icon, badges and long descriptions. Before the correction, shorter cards in multi-column rows placed their banners 21 px below the card edge. Afterward, every banner starts immediately inside the 1 px border; avatar offsets and banner heights match across cards. Phone and desktop screenshots were inspected.

The existing startup/release-integrity and public-asset cache checks are run for this package. This update changes the web card layout and release metadata; it does not alter authentication, messaging, calls, dependencies or database structures.

---

# Nexus 2.43 validation

## Automated checks

Node 26.12.1 passes all 408 tests. The Node 24.22.1 focused suite covers participant audio, preview, media renderer, interface, RTC and voice snapshots. Syntax checks cover 69 server/test scripts and 48 browser modules. Complete release fingerprints and ZIP/source byte equality are checked before delivery.

New regressions cover independent voice/presentation levels, old shared-level migration, account isolation, 0–200% screen playback, independent processing graphs, shared mute/deafen/block gates and Reset both. Source-selection tests retain one participant descriptor and focused presentation while camera/screen choices change or disappear. The inset button stays available while new frames load. Preview tests exercise fair shuffled rounds, no immediate repeats, stable players/timers under layout/presence changes, manual selection, hidden documents, blocked/ended sources and leaving a call. A browser-discovered Illegal invocation failure is reproduced by requiring the correct global timer receiver.

## Browser checks

A disposable in-memory server runs the production authenticated client, API, Socket.IO and current UI modules. Capture/remote arrival uses clearly generated AudioContext/canvas streams and synthetic peer fixtures; it does not access personal devices/accounts. With camera and screen active, selecting the inset changes the large view while retaining the participant card and both video elements. Enter also switches the source and retains keyboard focus; both players reach readyState 4 and remain playing.

The real delegated member-menu handlers apply Voice volume 35% with Screen share volume 150%, and 55% with 200%. The receiving HTML players remain unmuted; the voice keeps its native stream and the screen has its own gain output. Other participants' levels/players remain unchanged. Reset both restores the live range properties/labels to 100% and both native outputs without leaving the call.

Outside the voice page, the native timer rotates between Nova, Orion and the local presentation. The same muted preview player is retained across selection, phone/tablet/desktop sizing and sidebar movement. Returning to voice cancels its timer and resumes both call video surfaces. Measurements at 350×640, 844×390, 768×640 and 1100×760 confirm that the preview sits below the composer on the small phone and in the sidebar on wider layouts. Source-switch buttons remain inside their cards, including 60×44 px controls on small thumbnails.

These checks use desktop Chromium with sized frames, not physical iOS/Android touch devices. Remote RTP delivery, OS capture support, real microphone/camera hardware, background PWA behavior and physical touchscreen interaction still require testing on the intended HTTPS/TURN deployment. No zero-bug or universal-device guarantee is claimed. All participants should reload to 2.43.0 after applying the complete update.

---

# Nexus 2.42 validation

## Automated checks

Node 26.12.1 passes all 400 tests. Node 24.22.1 passes 146 focused RTC, device, renderer, participant-volume, interface and voice-roster tests. Syntax checks cover 69 server/test scripts and 48 browser modules. Release fingerprints and archive contents are checked before delivery.

New coverage exercises optional screen-audio constraints and saved preferences, a distinct fourth sender for current/later peers, offered-slot adoption and three-slot compatibility, validated server MID forwarding, microphone independence, live audio toggle without recapture, video-only sources, track replacement, failure/end/leave/late-capture cleanup and both listening sources' volume/reset/deafen/block gates. Presentation sound is excluded from the microphone speaking detector. Existing authentication, recovery, privacy, uploads, rendering, scrolling and other regressions remain in the full suite.

## Native browser checks and boundary

Production call modules negotiate four actual RTCPeerConnection transceivers to stable offer/answer states with microphone, camera, screen and presentation-audio MIDs. The isolated QA browser gathers zero ICE candidates, so there is no network media connection and remote reception is not certified by this check.

Using generated AudioContext/canvas tracks and explicit simulated receiver track arrival, the production playback renderer plays presentation sound while the presenter's microphone is muted. Audio-off produces RMS 0; enabled playback is approximately 0.0708 RMS. The 150% playback graph produces approximately 0.1061 RMS and Reset restores native playback. The same check passes 45% volume, local mute, deafen, blocks, live source-audio disable/enable without recapture, and complete screen video/audio cleanup while retaining the microphone. These are native playback/control checks, not a claim that synthetic receiver injection verifies RTP delivery.

The screen menu is inspected at a narrow content width with its labelled audio checkbox and source-picker guidance. Physical source selection, actual tab/window/system audio, remote codec delivery, background playback and iOS/Android/desktop OS-specific support still require two-device testing on the intended HTTPS/TURN deployment. Every participant should reload to 2.42.0 and rejoin after the update.

---

# Nexus 2.41 validation

## Reproductions and regression checks

Four targeted rendering/preference regressions fail against the unchanged 2.40 archive and pass with this update: full-panel replacement during context changes, automatic refresh of hidden/draft pages, stale descendant markup caches after a parent patch, and obsolete stored compact settings. The UI regression also verifies that Preferences omits both retired switches while retaining the conversation member button.

The full Node 26.12.1 suite passes 391 tests. The focused Node 24.22.1 suite covers rendering/cache guards, preference migration, interface, mobile shell/startup, interactions and input focus. Syntax, release fingerprints, browser imports and the complete archive are verified before delivery.

## Browser checks

A disposable in-memory service runs the production API, authenticated client, Socket.IO, UI, styles, own GIF assets and a legacy compact preference. Startup samples show the workspace visibility as visible behind an opaque cover while input is inert, with no visibility-hidden workspace samples. The legacy preference does not apply the compact body class.

Switching between server text channels and returning to the remembered DM retains the same editor/scroller nodes; normal transitions through a home screen still remove conversation-only elements. A peer presence update retains the app/main/header/editor/scroller identities. Preference switches Compact messages and Show members are absent, while the DM profile/sidebar button still opens and closes the profile. Full-screen modal computed backdrop-filter and animation-name are none, while the workspace remains visible. The settings dialog stays within a 390-pixel viewport, including a short available-height layout. Navigation away and back is exercised with the real client session.

These are Chromium and controlled available-height checks. They do not certify every physical Android/iOS/PWA compositor or reproduce an OS keyboard surface. The source fixes eliminate identified large remount/filter/reveal paths; a universal native-frame guarantee is not claimed. No production account, password, message, upload or database is used in QA.

## Packaging and retained behavior

The complete 2.41.0 package keeps exact dependency pins, account/session permissions, private-file policy, all 2.39 scroll and 2.40 typing alignment fixes, licensing and personal community setup. Pagehide cleanup does not disconnect a call merely because an app becomes hidden. Retired density values are filtered without resetting other preferences. QA helpers, installed dependencies and private test data are excluded. Copy the complete update, restart the active Node process and reload Nexus to 2.41.0.

# Nexus 2.40 validation

## Typing indicator geometry

The prior production markup and stylesheet reproduce a 20-pixel first-line center mismatch when multiple typing display names wrap to three lines at 390 × 480. Showing the character counter adds a separate row in the old layout. The corrected stylesheet measures a zero-pixel mismatch in both cases, retains all names and the is/are typing text, and keeps the counter at the trailing side.

Chromium layout checks cover one and multiple writers with a near-limit character counter at 350 × 440, 390 × 480, 390 × 844, 844 × 390, 768 × 600 and 1280 × 760. Each case has zero first-line center offset and no horizontal page/status overflow. An empty status and a single-line writer share the same footer slot. Existing draft-scroll, live-region text/escaping, pulse timing and reduced-motion behavior remain included.

These checks use the production UI/CSS with disposable messages and controlled viewport sizes. They do not certify physical iOS/Android keyboard compositing. No real account, database or device setting is changed by this correction.

## Release checks

Node 26.12.1 passes the full 386-test suite. Release fingerprints and ZIP contents are checked for the complete 2.40.0 package. Exact dependency versions, account/server data handling, the 2.39 scroll guard, licensing and personal community setup are retained. No installed dependencies, private data, QA pages or trailer files are shipped.

# Nexus 2.39 validation

## Reproduction and automated checks

The unchanged 2.38 composer is reproduced in Chromium with production UI markup, styles, ChatScroll and the actual resizeInput function extracted from app.js. At 390 × 480, a capped 88-pixel editor initially follows the latest message. Typing one more character temporarily measures at 48 pixels, clamps the message scroll position and leaves the latest message hidden by a 40-pixel gap. Final editor/scroller sizes are unchanged, so no ResizeObserver callback repairs it. The new regression file fails against that original behavior.

The corrected composer preserves scroll position around its complete measurement. Node 26.12.1 passes all 386 tests; Node 24.22.1 passes 83 focused composer, interface, viewport and mobile-interaction cases. Syntax checks cover 68 server/test scripts and 48 browser modules. Regressions cover repeated typing at phone/desktop height caps, near-bottom and older history positions, clearing drafts, ongoing smooth latest/pin jumps, modal isolation, exceptions and replaced conversation nodes.

## Browser layout checks

Chromium uses actual production conversation markup/CSS and the production scroll/measurement functions with disposable messages. Continuous keyboard typing retains a zero-pixel latest gap at 350 × 440, 390 × 480, 844 × 390, 768 × 600 and 1280 × 760. DMs, server chat and forum replies are checked. Reading history remains at the same 3500-pixel scroll position after more typing, without resuming live-follow. Settled 390 × 844 and 390 × 480 viewport transitions keep the latest message visible. Existing reply/attachment/call-footer layout observers remain enabled.

These are Chromium layout and controlled viewport tests. They do not emulate a physical Android/iOS keyboard or certify its native compositor. No production user account, password, message, upload, database or device preference is changed by the checks.

## Archive and operation

A clean archive extraction starts in production mode on Node 26.12.1 using the retained exact dependency versions. Health and rendered HTML report 2.39.0, and the served scroll module contains the corrected measurement guard. Release fingerprints pass without disabling production checks.

The complete 2.39.0 archive retains the exact dependency pins, licensing and personal community setup, includes the new regression test and regenerates release fingerprints for all shipped files. No private environment, database, installed dependencies, QA page or video/trailer source is shipped. Copy the complete update, restart the active Node process, then reload Nexus to 2.39.0. No account or data reset is needed.

# Nexus 2.38 validation

## Reproduction and automated checks

A deterministic receiver fixture models a WebRTC audio source that supplies samples only while its raw stream has a running HTML player. With the unchanged 2.37 controller, moving to 101% replaces that raw player and the modeled processed energy becomes zero. The new controller retains a separate silent input and passes 100 → 101 → 126 → 150 → 200 → 100 → 35 → 150 without another participant. This is a receiver-playout dependency model, not a claim that a remote RTP call was established in this test environment.

Node 26.12.1 passes all 379 tests. Node 24.22.1 passes 131 focused amplification, participant-audio, renderer, interface, RTC and roster cases. Syntax checks cover 67 server/test scripts and 48 browser modules. New cases cover the raw receive driver, amplification samples at the threshold and maximum, independent people, input warmup, suspended/closed contexts, refused input/output playback, user-gesture retry, late input/context completion, Reset/account isolation, output selection and every external silence gate. Fixed-volume reductions remain protected. Existing authentication, recovery, permissions, messaging, roster, camera/screen and other interface cases remain active.

## Native browser checks

The production audio controller and media view run with synthetic local oscillator streams and real HTML audio elements. The raw driver reaches readyState 4 while remaining muted, default-muted, zero-volume and detached from the page. The same output element remains unmuted and playing. Measured RMS values are approximately 0.01779 at 101%, 0.02218 at 126%, 0.02662 at 150% and 0.03527 at 200%, against a roughly 0.0177 source. The second person's RMS remains around 0.0177, at their unchanged native level.

An injected rejection of the next processed output exercises the actual media view's play rejection path. It falls back to the original stream at 100%, stays playing with RMS around 0.01775, keeps the same player, preserves the 150% requested preference and emits one explanation. Changing the slider retries successfully at 175% with RMS around 0.03084. Suspending the processing context returns to native 100% playback with advancing time and nonzero samples; Reset restores the live slider to 100% and removes the private input. No call leave/rejoin is needed for these recovery actions.

The full production interface opens as Nexus 2.38.0 with a disposable local account, passes the startup overlay and reaches connected Messages. Native checks use local synthetic media, not a hardware microphone or a production account. They verify processing, handover and fallback; a physical two-device call on the user's VPS is not marked as tested. The existing real-network verification boundary remains in [voice deployment](VOICE_DEPLOYMENT.md).

## Archive and operation

Schema 13, exact dependencies, all backend signaling/account logic, initial HTML, styles, startup/viewport controllers, personal community setup and licensing are preserved. Only the participant-audio controller and media-view output-failure handoff change in the browser runtime; the single-card screen/camera and live-slider fixes remain included. The complete ZIP verifies byte/CRC integrity, release fingerprints, lock semantics, browser imports and documentation links. Normal fresh launch and manual overlay from 2.37 to 2.38 preserve existing accounts/passwords, messages, environment, uploads and recovery state using the unchanged verified dependency graph. QA fixtures, installed dependencies and private storage are excluded.

Replace the complete update, restart the actual Nexus process and have every participant reload to 2.38.0 before rejoining. Saved boosts remain saved; if processing is unavailable, the listener is told that native 100% playback is used. Deliberate local mute, deafen, blocks, moderation and unavailable selected output remain authoritative. No account/database reset or username-specific bypass is introduced.

## Previous release verification

# Nexus 2.37 validation

## Reproduced defects and automated checks

The previous controller is retained outside the package for comparison. In Chromium with two synthetic local peers, lowering one person to 35%, suspending that processing context and clicking Reset leaves the old player muted and the slider/output at 35%, even though the stored preference becomes 100%. The other player continues advancing and remains unmuted. This reproduces the reset and interrupted-processing defects; it does not establish the exact cause of a particular production device interruption.

Node 26.12.1 passes all 369 tests. Node 24.22.1 passes 121 focused participant-audio, renderer, interface, WebRTC and roster cases. Syntax checks cover 66 server/test scripts and 48 browser modules. New regressions cover native reductions without stream replacement, zero volume, independent local mute/unmute, interrupted/closed processing contexts, immediate Reset, fixed-volume-device gain fallback, per-peer graph disposal, external silence gates, live slider properties, stable single participant descriptors and releasing main/inset players without stopping call-owned tracks. Previous roster, RTC, account, permission, recovery, message and media cases remain active.

## Native browser checks

The production audio controller, media binder, menu markup and DOM reconciler run with local oscillator streams and real HTML audio players. The updated person at 35% keeps the same player and original stream, remains unmuted/playing and leaves the other player at 100%. The interrupted-context Reset sequence restores the player, thumb, percentage and accessibility value to 100% without leaving or replacing the player. Local mute/unmute restores 45% while preserving the other person's audio. A 150% gain path produces approximately 0.0264 RMS from a 0.0177 RMS source; both players remain playing. These are local synthetic audio/rendering checks, not remote network or physical-speaker certification.

Real canvas capture streams exercise the production participant markup, layout and media binder. Two participants produce two cards, with exactly one card for the presenter. Screen and portrait-camera inset both reach readyState 4. Grid/focus, camera off/on and share off/on retain the same participant card and primary video element. A DM-context check also reaches readyState 4 for both video roles with one presenter card. Context navigation can remount the view; focus/share transitions within a view preserve it.

CSS viewports 320 × 568, 390 × 844, 844 × 390, 768 × 1024, 1280 × 720 and 1920 × 1080 retain one presenter card, have no document-width overflow, keep tile actions and the camera inset inside their card, and have no action/action or inset/action overlap. The short landscape inset shrinks to preserve control/label space. These are Chromium CSS-viewport checks, not physical iOS/Android or Safari certification. No hardware capture, user credentials, live account or VPS is accessed.

## Package and operation

The full application loads as Nexus 2.37.0 with a disposable local account, clears its startup overlay and reaches the connected Messages view. No production account is used.

Schema 13, exact dependency pins, all backend account/signaling logic, original licenses, personal community setup, startup/viewport controllers and initial HTML are preserved. Release fingerprints, semantic lock consistency, import reachability, documentation links and archive byte/CRC integrity are verified. A normal Node 26 fresh launch and manual overlay from 2.36 preserve private configuration, accounts/passwords, messages, uploads and recovery state. Existing installed dependencies are reused from the unchanged verified dependency graph.

Install the complete ZIP and restart the actual Nexus process. Every participant should reload to 2.37.0 before rejoining. Saved reductions are retained and use the new path; a deliberately saved local mute remains active until Unmute for me or Reset. Reset affects only that listener's setting for the selected person and cannot override blocks, deafen, moderation or output routing. Physical two-device calls and fixed-volume browser hardware remain deployment verification.

## Previous release verification

# Nexus 2.36 validation

## Reproduction and automated checks

Node 26.12.1 passes all 360 tests. Node 24.22.1 passes 56 focused voice-state, WebRTC, media-view and participant-audio cases. Syntax checks cover 66 server/test scripts and 48 browser modules. Schema 13, exact dependencies, original identity/recovery data, startup/viewport controllers, 2.35 confirmation styles, licensing and personal community setup remain unchanged.

The unchanged 2.35 production response/event handlers reproduce the reported sequence: live roster friend/main → a late bootstrap removes main → a third arrival restores friend/main/secondary. The renderer's existing missing-member gate can therefore silence a valid stream until another room update. This demonstrates a code defect with the described effect; the user's production account/database and physical call were not accessed.

The regression suite executes the production refresh and voice-event handlers with the actual audio binder. A live unmute/join survives stale HTTP data without a third peer; an HTTP-only roster completion binds audio immediately; a muted third peer cannot change the first stream/player. Cases preserve empty-room removals, unaffected room data, current access, account isolation, superseding snapshots and failure cleanup. Initial authenticated bootstrap hydrates the user before local account state exists, while a different-account or invalidated response is discarded. The join callback is verified to precede initial media offers.

Real HTTP/SQLite/Socket.IO tests verify full initial/repeated join rosters, current mute flags, blocked-member filtering, third-peer independence and stage listener restrictions. Existing negotiation, capture, sender rollback, output routing, per-person levels, notifications, file processing, recovery and interface regressions remain active.

## Browser checks and boundary

The complete application opens with a disposable authenticated local fixture, passes the startup overlay and reaches the connected Messages interface. No user credentials, production account or live VPS are accessed.

The production renderer and snapshot helper run with a synthetic local tone and native HTML audio player, without hardware capture. Before any third arrival, the main player reaches readyState 4 and advances to about 9.89 seconds while remaining unmuted after a stale muted snapshot. Adding a muted secondary retains the same main player, still unmuted with time advancing to about 26.49 seconds; the secondary remains muted/paused.

Native RTCPeerConnection checks reach stable signaling with an audio sendrecv slot for each pair. The first two senders remain enabled and the muted third sender remains disabled. This environment gathers zero ICE candidates and does not demonstrate remote RTP delivery. Physical microphones, real-network audio and the actual VPS account must still be verified after installing/reloading the update. No browser policy or network restriction is weakened.

## Package and operation

The complete ZIP verifies fingerprints, byte/CRC integrity, semantic dependency-lock consistency, documentation links and browser import reachability. Normal fresh-launch and 2.35-to-2.36 manual-overlay checks preserve private environment, account IDs/passwords, messages, uploads and recovery state with schema 13. Internal QA/reproduction fixtures, installed dependencies and private storage are excluded.

Every participating client should leave the call, reload to Nexus 2.36.0 and rejoin after the server restarts. Existing account, role, badge, device and listening settings are retained.

## Previous release verification

# Nexus 2.35 validation

The 56 existing interface regression tests pass on Node 26.12.1. No new tests mirror CSS declarations. Application, server and launcher JavaScript are byte-identical to 2.34, as are schema 13, exact dependency pins, startup/viewport controllers, license material and personal community setup.

Chromium checks use the production stylesheet and the exact confirmation element/class structure. At 870 × 485 the two reload controls are 245 × 46 pixels on the same row, with a 12-pixel gap. At a 390-pixel viewport both are 324 × 46, stacked with the same gap. At 320 × 320 both are 254 × 46 and the dialog has no horizontal overflow. The three-action draft confirmation retains a 502 × 46 Save button above two 245 × 46 secondary actions. These are CSS viewport checks, not physical-phone certification.

The complete ZIP verifies fingerprints, CRC, semantic lock consistency, documentation links and browser imports. Fresh launcher and 2.34-to-2.35 manual-overlay checks retain private configuration, accounts, messages, uploads and recovery state, using the existing verified dependency graph. No database reset is required. Internal layout fixtures and private storage are excluded.

## Previous release verification

# Nexus 2.34 validation

## Automated checks

Node 26.12.1 passes all 347 tests. Node 24.22.1 passes 79 focused video, interface and migration tests. Syntax checks cover 65 server/test scripts and 47 browser modules. Schema 13 adds a job table/index without changing original account, message or upload fields. Exact dependency pins, startup/viewport controllers, license material and personal setup remain unchanged.

A 200-source test uses real SQLite and an injected encoder to exercise scheduling. All 200 finish, peak encoder concurrency is one, the active/reserved memory window stays at eight or fewer and remembered jobs stay bounded at 128. This tests queue behavior, not actual throughput or CPU/RAM capacity for 200 simultaneous real-world videos. Additional cases cover backlog retention beyond the memory window, duplicate requests, bounded historical discovery, stopped-worker recovery, fixed delayed retries, global disk-pressure deferral without spending codec retries, source deletion/cancellation, and cache eviction without historical re-encoding loops. Existing authenticated status, block/membership and private byte-range cases remain active.

Client cases verify silent status observation for every video without a prepare mutation, cancellation and late-result rejection, hidden-tab backoff, unavailable-host behavior, default native timer invocation and exact-file URL validation. Image cases verify frame-coalesced wheel input, cursor anchoring, page/pinch zoom preservation, pointer capture, clamped panning, ignored secondary/touch pointers, close/navigation cleanup and Fit reset. Existing account, channel, permission, notification, media and recovery regressions remain covered.

## Real FFmpeg and browser checks

An actual HTTP multipart QuickTime/HEVC upload is converted by the real background worker without any viewer or playback-status request before readiness. ffprobe confirms H.264/AAC and a 3.018-second result; fast-start metadata precedes media bytes, the original bytes match and the authorized copy supports a 206 byte-range response. This verifies the tested source and setup, not universal codec recovery.

Chromium loads the production app and viewer with disposable local accounts and private image/video attachments. A native wheel action enlarges the image around the pointer. A real pointer drag moves its internal scroll from 451/238 to 692/117, releases capture and leaves the viewer mounted; Fit returns both axes to zero. Image navigation then opens the HEVC clip through its ready private compatibility URL, decodes 320 × 180 pixels and shows neither an optimization button nor a preparation status. The video remains contained in the 390-pixel phone viewport. No physical camera, microphone or user credentials are used.

These are Chromium CSS-viewport/input checks. Physical touch gestures, hardware decoding and camera/call behavior on actual Safari/Android devices remain deployment checks. The WebRTC call engine is not replaced by this file-conversion workflow.

## Archive and operation

The complete ZIP validates byte fingerprints, CRC, dependency-lock semantics, documentation links and browser import reachability. A fresh extraction installs dependencies offline and starts through the normal Node 26 launcher. Manual overlay from 2.33 to 2.34 preserves private environment, account IDs/passwords, messages, uploads and recovery metadata, adds schema 13 and automatically prepares an older video without a viewer request. Startup, license and personal community setup are preserved. Private configuration/storage, installed dependencies, QA fixtures/captures and transfer helpers are excluded.

Install FFmpeg with libx264/AAC on the actual Node host for automatic conversion. The queue protects resources by delaying work, so a large backlog is not converted instantly. Existing source files and native playback remain available. Copy the whole update, keep private storage/configuration, restart Nexus and reload clients.

## Previous release verification

# Nexus 2.33 validation

## Automated and real-media checks

Node 26.12.1 passes all 335 tests. Node 24.22.1 passes 121 focused interface, media-view, media-device, WebRTC, video-playback and push cases. Syntax checks cover 65 server/test scripts and 46 browser modules. Schema 12 and exact dependency pins remain unchanged.

Video cases cover queue limits, concurrent source deduplication, original preservation, bounded/truncated output rejection, cancellation/deletion races, private status/prepare routes, authenticated byte ranges, conversation membership and blocks. Client cases cover unsupported decoding, validated source switching, polling cancellation, late responses, unavailable processors/external sources and Window-style host timer binding. Upload signatures distinguish QuickTime/MP4 video, MP4 audio and unsupported image brands; the real HTTP multipart endpoint returns video/quicktime for a phone-movie signature.

A separate real FFmpeg smoke check remuxes an HEVC source into QuickTime, detects that actual signature and prepares a H.264/AAC MP4. ffprobe confirms both codecs and a 3.018-second result; its fast-start index precedes media bytes and the original bytes remain intact. This proves the tested source/workflow, not recovery of every possible codec or damaged file.

Navigation cases cover durable and tab storage, per-account keys, unavailable storage, access filtering and deleted channels. Camera cases retain microphone/camera/screen tracks through orientation constraint refresh and preserve working capture when constraints are unsupported. Notice cases remove only the reload action toast and keep a tall stack above confirmation actions when the gap below the dialog is too small. Existing notification, account recovery, permission, media negotiation and layout cases remain active.

## Browser checks

The actual app, private message attachments, production viewer controller and real host FFmpeg run together in Chromium with disposable local fixture accounts. An HEVC clip initially has no decoded picture; automatic preparation switches it to its authenticated compatibility URL and produces visible 320 × 180 frames. Playback advances. Selecting the following H.264 clip uses its original URL without a late replacement from the previous source.

At 320 × 320, the final viewer reserves a 268 × 156 stage; all five header/navigation buttons remain 44 × 44 and its footer has no overflow. At 390 × 844 the viewer retains its picture, header and native controls. At 1440 × 844 the stage is 610 pixels tall, header buttons do not overlap and the dialog has no horizontal overflow. These are CSS viewport checks in Chromium, not physical iPhone certification.

A real native canvas video track changes 320 × 180 → 180 × 320 → 320 × 180. The production binder updates its portrait class and aspect from decoded resize events. No physical camera or OS capture permission is used. The exact update notification/confirmation flow leaves the toast container empty and the Keep using Nexus / Reload Nexus actions visible. Selecting forum-qa, changing sections and returning restores that channel; a new top-level tab with empty session storage restores it from durable same-origin storage. Voice restoration does not request media capture or autojoin.

The environment does not provide a working remote ICE media path. Physical Safari/Android camera rotation, Bluetooth routing, hardware decoding, browser keyboards, real-network voice/camera/screenshare and OS push delivery therefore remain deployment checks. A local picture or stable signaling alone does not prove remote media delivery. See [voice deployment](VOICE_DEPLOYMENT.md) and [video setup](VIDEO_PLAYBACK.md).

## Archive and operation

The complete ZIP validates release fingerprints, bytes/CRC, semantic dependency-lock consistency, documentation links and browser import reachability. A fresh extracted installation passes offline npm ci and starts through the normal Node 26 launcher. Manual overlay from 2.32 to 2.33 preserves accounts/passwords, messages, private environment, uploads and recovery metadata. Original license, third-party material and personal setup are preserved byte for byte. Startup document/controller and viewport controller remain unchanged. Private storage/configuration, installed dependencies, QA captures/fixtures, transfer helpers and native application trials are excluded.

Install FFmpeg on the Node host to enable compatible video preparation; missing FFmpeg does not prevent website startup or original playback. Reload clients after copying the whole package and restarting the real service. This update does not reset the database.

## Previous release verification

# Nexus 2.32 validation

## Automated checks

Node 26.12.1 passes all 321 tests. Node 24.22.1 passes 122 focused interface, media-view, participant-audio, WebRTC, notification and encrypted push cases. Syntax checks cover 63 server/test scripts and 45 browser modules. Schema 12 and exact dependency pins remain unchanged.

Real HTTP/SQLite/Socket.IO tests verify the first-DM detailed envelope before workspace hydration, all-message server location/sender/excerpt, Online/Idle/Offline delivery and DND suppression. Web Push request generation and receiver decryption verify that details stay inside the encrypted payload. Formatter/worker cases bound untrusted text and hide spoilers, preserve account binding and avoid fetching private content in the worker. Existing membership, private-channel, read, block, session and provider retry cases remain active.

Call cases verify no speculative answerer slots, offered sender binding, early ICE plus initiating join, collision leftovers without stopping unassociated slots, stable-state checks for queued offers and obsolete receiver-track replacement. The actual media-view binder receives a delayed audio track and preserves its player; a third muted peer, independent deafen, blocks and stage gates cannot change another peer's playback. Real server signaling publishes both deafen/mute correctly and preserves existing participants when a muted third member joins. Existing capture/device-switch/rollback/recovery cases remain covered.

Viewer cases verify portrait/landscape containment, late metadata, resizing, listener cleanup, network/decode errors and the audio-only video-decoder state. Shared UI cases verify accessible mute/deafen states on camera/screen tiles and channel occupants.

## Browser checks

Chromium loads production NexusCall and media-view code with native RTCPeerConnection objects, in-page signaling and synthetic oscillator/canvas media, without hardware capture or personal accounts. Baseline 2.31 repeatedly generates offer/answer exchanges with two members. The repaired code reaches stable signaling with three active slots per pair. Simultaneous join, forced initial-offer collision, camera plus screenshare and arrival of a muted third participant remain stable. Sender audio stays enabled for the first two participants and disabled only for the muted third. Local camera/screen players reach readyState 4 with advancing frames. The environment does not produce a working ICE media path between these peers, so this is native negotiation and local playback evidence, not proof of remote RTP/audio delivery or a physical multiparty call.

Actual speaking tiles with live canvas video have video at layer 0, bars at layer 3 and the outline at layer 5. Deafen publishes separate microphone/deafen icons. A generated H.264/AAC MP4 decodes at 640 × 360 and a VP9/Opus WebM at 360 × 640; the WebM's playback reaches its end. A generated HEVC MP4 reproduces the reported audio-only/black viewer with readyState 4 and zero decoded video dimensions; the new visible diagnostic explains the unsupported video picture. The user's original clip is unavailable, so its codec/cause is not established by this reproduction.

Responsive viewer checks include 390 × 844 and 320 × 320 CSS pixels. The portrait video fits inside the phone stage, and the short-frame codec diagnostic remains inside the modal with its own bounded scroll area. No horizontal page overflow appears. These checks do not certify physical iOS/Android codecs, keyboards, OS notifications or the users' actual networks/TURN configuration. No real recipients, SMTP, provider keys or live VPS are used.

## Archive and operation

The complete ZIP validates release fingerprints, bytes/CRC, dependency-lock consistency, documentation links and browser import reachability. A fresh extracted installation passes offline npm ci and starts through the normal Node 26 launcher. Manual overlay from 2.31 to 2.32 preserves accounts/passwords, messages, private environment, uploads and recovery metadata. Original license, third-party notices and personal setup are preserved byte for byte. The startup document/controller and viewport controller remain unchanged. Private storage/configuration, installed dependencies, QA captures/fixtures, transfer helpers and native application trials are excluded. Reload every participating client after replacing the complete package; mixed old/new call clients can retain the old negotiation behavior.

## Previous release verification

The following records describe earlier releases and remain regression context.

# Nexus 2.31 validation

## Automated checks

Node 26.12.1 passes all 308 tests. Node 24.22.1 passes 96 focused interface, call-preview, mobile-interaction, WebRTC and viewport cases. Syntax checks cover 61 server/test scripts and 45 browser modules, including the separate push worker. No dependency or database schema changes are introduced.

New preview cases enforce active-room membership, published/live tracks, blocked-member filtering and screen priority. They verify muted player reuse, label changes, cycling, stopped/unpublished tracks, hide/show and breakpoint reparenting without replacing sidebar or preview nodes. Clearing a player does not stop call-owned tracks. Notice cases exercise the actual footer-anchor context: message/button scrolling does not change position, stack growth retains its bottom anchor, viewport resizing clamps geometry and dialog scrolling cannot select an inner button as a new anchor.

## Browser checks

Chromium renders production UI/controllers in responsive fixtures with two real animated canvas MediaStreams. These are live local test tracks, not a remote peer or hardware capture. The preview is muted, plays inline, reaches readyState 4 and advances while navigating DM, discovery, media/forum boards and another voice room. Cycling selects the camera; presence/name updates keep its playback advancing. Returning to the actual call hides the dock and restores both main-view players. Stopping screen/camera publication removes the corresponding preview; stopping both retains only return/disconnect, and disconnecting recovers the complete footer row.

Layouts cover 320 × 320, 320 × 480, 390 × 844, 430 × 480, 768 × 480, 1024 × 844, 1440 × 480 and 1440 × 844 CSS pixels. On phones the composer ends at the call footer's top; the 390-pixel layout reserves 76 pixels with preview, 52 without it and zero after disconnect. The 320 × 320 layout uses a 60-pixel footer and bounds a long draft to 48 pixels, with no overlap or horizontal overflow. On desktop the real dock node moves into the sidebar above the profile; short windows use an inline thumbnail. Navigating or resizing does not clone its player.

A persistent notice stays at the same measured rectangle while conversation history scrolls. Stacked success/error notices stay bounded above the composer. The real disposable-account app opens its new sidebar roots, DM and Settings successfully. A 40-line draft has computed scrollbar-width none and overflow-y auto; native wheel scrolling visibly advances its lines. Appearance opens without automatic input focus, and the retained draft remains after closing Settings.

No live VPS, personal account, provider credential, microphone/camera permission, real recipients or SMTP delivery is used. Responsive Chromium frames validate layout and local media playback; physical iOS/Android keyboard compositing, Safari remote playback and real multiparty network quality remain device/deployment checks. Existing background notification prerequisites and device policies remain unchanged.

## Archive and operation

The complete ZIP validates release fingerprints, source bytes/CRC, exact dependency-lock consistency, relative documentation links and browser import reachability. A clean offline npm ci and normal Node 26 launcher run from the extracted package. Manual overlay from 2.30 to 2.31 preserves accounts/passwords, messages, environment, uploads and recovery metadata. Schema 12, exact dependencies, original license, third-party notices and personal community setup remain intact. The startup and viewport controller bytes remain unchanged; the static document intentionally gains separate sidebar/player roots. Private configuration/storage, installed dependencies, QA wrappers/streams, transfer helpers and native-app trials are excluded.

## Previous release verification

The following records describe earlier releases and remain regression context.

# Nexus 2.30 validation

## Automated checks

Node 26.12.1 passes 304 tests. Node 24.22.1 passes 123 focused interface, picker, mobile, notification, push-worker, WebRTC and viewport cases. Syntax checks cover 60 server/test scripts and 44 browser modules. The final numeric root-scroll compatibility adjustment also passes the six viewport cases on both runtimes.

New cases verify local emoji search by words, aliases, glyphs and category, safe bounded output, active composer/search retention, native search focus and the actual private configured GIF opener on touch and keyboard paths. Viewport tests repair only the root scroll while retaining editor focus, inner panel scroll and pinch zoom. Notification tests verify one automatic activation confirmation, shared pending permission, denial, DND, cancellation during permission, visible confirmation failure and mobile persistent-worker fallback after background enrollment failure. The actual private markRead handler makes no read request from an unfocused window.

Real HTTP/SQLite/realtime tests deliver DM and all-message server jobs to eligible subscriptions while a receiving installation is focused elsewhere. Read/DND/block/private-access/session rules remain enforced. A first DM carries its current all-message policy over the actual Socket.IO transport before client workspace hydration. Existing tests verify real encrypted Web Push payload generation and receiver decryption using the pinned sender, without contacting a provider.

## Browser checks

Chromium first uses the real disposable-account DM with the production app. Emoji opening retains the existing textarea and draft. Searching heart returns 29 results; choosing red heart inserts the glyph at the existing cursor and returns focus to the same editor. The disabled-provider GIF view also retains the editor.

A second app run simulates touch capability and supplies local deterministic provider responses through the real searchGiphy mapper, with no real key or external provider request. Configured GIF opening retains composer focus. Querying cat and selecting Load more yields 48 result buttons while the search stays focused; selecting a result returns to the composer, retains the draft and adds one preview. These are controlled provider fixtures, not a claim of production GIPHY availability.

Both filled pickers are checked at 320 × 320, 390 × 480, 430 × 844, 768 × 480, 1024 × 844 and 1440 × 480 CSS pixels. All 12 picker rectangles and search fields remain inside the visible viewport. Search text computes to 16 pixels and results scroll independently. At 320 × 320 both picker contents occupy x=19/y=19/282 × 282, the GIF result pane is 63 pixels high and the emoji pane is 114 pixels high. The root scroll stays zero. Resizing waits for the production viewport controller's settled geometry.

Real Settings → Preferences contains one Notifications switch and no test-notifications action. At 390 × 480, the settings dialog stays within x=12/y=12/366 × 456 and its content scrolls separately. No native notification permission, real recipient, live VPS, personal account, SMTP, actual device capture or provider delivery is used for browser QA.

Physical Safari/Android keyboard compositor transitions and OS push/standby delivery are not available in this desktop Chromium environment. Reduced-height frames and simulated touch are layout/controller checks rather than physical device recordings. Background push still requires the correct stable HTTPS PUBLIC_ORIGIN and browser/device permission; iOS/iPadOS requires the supported Home Screen installation path. Device Focus/battery/background policies remain authoritative.

## Archive and operation

The complete archive validates release fingerprints, ZIP bytes/CRC, dependency-lock consistency, documentation links and browser import reachability. A clean offline npm ci and normal Node 26 launcher run from an extracted archive. Overlay from 2.29 to 2.30 preserves accounts/passwords, messages, environment, uploads and recovery metadata. Schema 12, exact dependency pins, proprietary license, third-party notices and personal community setup remain unchanged. The startup document/controller retain their previous bytes; the viewport controller is intentionally updated. Private configuration/storage, dependencies, QA wrappers/provider fixtures, transfer helpers and native-app trials are excluded.

## Previous release verification

The following records describe earlier releases and remain regression context.

# Nexus 2.29 validation

## Automated checks

Node 26.12.1 passes 291 tests. Node 24.22.1 passes 84 focused interface, mobile interaction and WebRTC tests. Syntax checks cover 60 server/test scripts and 43 browser modules. The added production-helper case covers server calls while browsing text/home/another voice room, DM calls while browsing servers, correct DM labels, escaped room/member names, hiding only on the active call screen, disconnect and signed-out states.

## Browser layout checks

Real Chromium renders the production navigation, sidebar, chat, forum, media, member and call components with disposable layout fixtures. The production viewport and sidebar-resize controllers run in the fixture. No microphone/camera capture or remote media connection is requested.

Server text, DM and discovery layouts are checked at 320 × 480, 390 × 844, 430 × 320, 768 × 844, 1024 × 480 and 1440 × 844 CSS pixels. The call strip occupies y=64–116 on phones and y=72–124 on larger layouts. Content starts at its bottom rather than behind it. The composer stays within the viewport and no horizontal overflow appears. The settled 430 × 320 server composer ends at y=320, with 204 pixels reserved for the main area below the strip.

Additional checks cover media/forum boards, another voice room, the phone channel drawer, DM profile drawer, desktop members and tablet members. Visible panels and resize handles start below the strip. A 90-character room name truncates at a 160-pixel text width without pushing the arrow or disconnect action out of the strip; the full accessible label remains available. Both controls remain 44 pixels tall and the disconnect target remains 44 pixels wide at 320 pixels.

Component-fixture return actions for server and DM calls hide the strip and recover all 52 pixels. Disconnect also collapses the row without a leftover gap. A presence reconciliation leaves the draft unchanged. Existing call capture/signaling behavior is covered by the automated regression suite; these browser checks validate layout with simulated participants rather than claiming a real remote call.

The reduced-height frame validates responsive geometry, not a physical iOS/Android keyboard or its compositor. Device-specific OS transitions still need confirmation on the device. No personal account, live VPS, provider credentials or real recipients are used.

## Archive and operation

The full ZIP is checked against release fingerprints, file bytes/CRC, dependency-lock consistency, browser-module reachability and documentation links. A clean offline npm ci and the normal Node 26 launcher run from an extracted archive. Manual overlay from 2.28 to 2.29 preserves accounts/passwords, messages, environment, uploads and recovery metadata. Schema 12, exact dependency pins, startup/viewport controllers, private-data exclusions, proprietary license, third-party notices and personal community setup are preserved. The first-document startup cover is unchanged; only the call dock moves inside the workspace grid. QA fixtures and downloaded transfer helpers are excluded from the archive.

## Previous release verification

The following records describe earlier releases and remain regression context.

# Nexus 2.28 validation

## Automated checks

Node 26.12.1 passes 290 tests. Node 24.22.1 passes 83 focused interface, mobile interaction and WebRTC regression tests. Syntax checks cover 60 server/test scripts and 43 browser scripts, including the separate root worker. Dependencies, schema 12 and the accepted startup document/controller remain unchanged.

New cases verify one action group for focus/fullscreen/member controls, escaped and refreshed participant labels and unchanged local/remote control ownership. Attachment actions retain focus only when the member is editing. A delayed execution of the actual private queueAttachments handler verifies that progress/completion cannot steal focus from another input or reopen the keyboard. Existing Send, picker hints, gestures, account, Web Push, permissions, uploads, media-device and signaling regressions remain active.

## Browser checks

Chromium renders the production call components with disposable participant/media layout fixtures. No microphone/camera permission or real remote call is used. At tile widths 128, 142, 160, 220 and 320 pixels, all three remote media controls stay on one row, within the card and without intersecting each other. Controls scale together on the narrowest thumbnails rather than occupying independent absolute positions. Audio-only members retain their options.

The complete call layout is checked at 390 × 844, 320 × 480, 430 × 480, 768 × 480 and 1024 × 844 CSS pixels. The media pane ends before the call footer and the footer remains inside the viewport in every case. On 320 × 480, the media pane is 165 pixels high, ends at y=348 and scrolls independently; controls occupy y=348–468, inside the 480-pixel viewport. Expanded/fallback fullscreen uses the full 390 × 844 rectangle at x=0/y=0 and returns to the original layout without replacing media elements.

A real disposable-account DM upload uses the normal Files chooser and an owned 77-byte text fixture. Opening + leaves the existing textarea focused and retains its draft. File selection, completion and sending retain the editor and clear only the sent draft. The queued attachment reaches its final size and Send becomes available. Controlled delayed-upload tests cover moving to another input while the request is pending.

Desktop Chromium cannot reproduce the physical Android/iOS keyboard, protected native picker UI or OS compositor. A native picker may temporarily hide the keyboard; this release removes Nexus-triggered blur/refocus cycles rather than claiming control over those OS transitions. No personal account, live VPS, provider credentials or real recipients are used.

## Archive and operation

The complete archive is checked for exact release fingerprints, ZIP bytes/CRC, dependency-lock consistency, import reachability and documentation links. A clean npm ci and normal Node 26 launcher run from an extracted archive. Manual overlay from 2.27 to 2.28 retains accounts/passwords, messages, .env, uploads and recovery metadata. The startup script/document/viewport controller, proprietary license, third-party notices and every personal community setup asset retain their prior bytes. Private data, dependencies, generated secrets, QA fixtures and native-app trials are excluded.

## Previous release verification

The following records describe earlier releases and remain regression context.

# Nexus 2.27 validation

## Automated checks

Node 26.12.1 passes 287 tests. Node 24.22.1 passes 22 focused mobile, viewport, animated-media and first-document tests. Syntax checks cover 60 server/test scripts and 43 browser scripts, including the separate root worker. The unchanged dependency graph, schema 12, Web Push and existing account/recovery/voice/message/permission/upload tests remain in the full suite.

Mobile interaction tests run the actual event handlers against controlled document/pointer targets: reply swipes, click suppression, vertical-scroll cancellation, secondary pointers, disabled gestures, closing drawers over channel buttons, toast dismissal, downward sheet gestures, viewer navigation, long-press context menus and the older Touch Events path. Picker tests verify Gallery does not request capture, camera actions are explicit, Files clears capture and multiple selection is restored. Focus tests verify Send prevents focus transfer only from an active editor. Existing context-menu and gesture regressions remain active with their browser fixtures updated for AbortController and Pointer Events.

Viewport tests cover both resize orders during keyboard transitions, invalid reads, panning, pinch zoom, focus/blur and page restoration. Source-swap tests hold the previous image until decode, reject reversed/removed requests and preserve account invalidation. First-load tests verify font/layout readiness, single dismissal and a bounded slow-image path. HTTP tests verify early dark markup, the resizes-content hint, startup cover and installed-site metadata.

## Browser checks

Real Chromium QA uses disposable accounts and the real DM composer. At 390 CSS pixels, the DM avatar is 36 pixels wide and the avatar/name layout gap measures 12 pixels. The GIF action has no permanent border. The + action opens the Nexus Gallery/Audio/Files menu. Explicit camera rows are covered by touch-capability component tests; the desktop QA browser has no physical camera picker.

A real DM send keeps the original textarea focused while clearing its value after the response. At 320 × 480, the settled workspace height is 480 pixels, the composer bottom is 450 pixels and all four controls measure 40 × 40 with a common center line. The document has no horizontal overflow, and the canvas remains rgb(16,16,20). Initial navigation shows the opaque startup cover before the interface is revealed. Browser inspection also checks normal and desktop-width layouts.

The reduced-height iframe tests viewport layout, not an actual Android/iOS keyboard compositor. Physical standby, native gallery/camera pickers, OS-reserved edge navigation and installed Edge/iOS keyboard transitions require device checks. Touch sequences are automated handler tests rather than a physical touch recording. No live VPS, personal credentials, real recipients or SMTP/push-provider deliveries are used.

## Archive and upgrade

The complete ZIP is checked for CRCs, release/source fingerprints, exact dependency pins, documentation links and reachable browser imports. A clean npm ci and normal Node 26 launcher run from an extracted archive. A manual overlay from 2.26 to 2.27 preserves .env, accounts/passwords, messages, uploads and recovery metadata. Schema 12 is retained without a new migration. Original license, third-party notices and every personal Skypixel Framework setup file retain their bytes. Private storage, installed dependencies, QA fixtures, generated secrets and native-app trials are excluded.

## Previous release verification

The following records describe earlier releases and remain regression context.

# Nexus 2.26 validation

## Automated checks

Node 26.12.1 passes 277 tests. Node 24.22.1 passes 29 focused push, worker, client, asset and database migration tests. Syntax checks cover 59 server/test scripts and 41 browser scripts, including the separately scoped service worker. Existing account, recovery, message, upload, moderation, media, voice, keyboard and asset regressions remain in the full suite.

New coverage uses actual authenticated HTTP routes, SQLite and live sockets with a synthetic push transport. A real web-push 3.6.7 encryption result is decrypted with receiver keys to verify payload compatibility and absence of message text. Cases cover endpoint/key validation, CSRF/authentication, account rebind, logout cascade, read/DND/block/foreground suppression, mention defaults, private-channel revocation, coalescing, retries, expired endpoints, session expiry and persistence across schema-11 migration/restart.

The actual worker script runs in a controlled worker/IndexedDB fixture: generic branding without an open page, account/quiet/permission/age checks, guarded unbind, safe click routing and an account change during background subscription renewal. Client checks cover explicit gesture-time permission, unsupported/insecure environments, enrollment races, DND and duplicate-live suppression. Worker HTTP tests verify a direct root URL, update headers, build isolation and absence of redirects. This is automated transport/protocol coverage, not a report of delivery by Apple/Google/Mozilla on a physical device.

Production dependencies are pinned. npm audit reports zero known production vulnerabilities on 2026-10-28 after updating Multer to 2.5.0 and qs to 6.17.0. That result is time-specific and does not replace a security audit.

## Browser checks

A disposable local account loads the real application in Chromium. Notification settings are readable at 320, 390 and 1024 CSS-pixel widths. The document width equals its viewport with no horizontal overflow at 320 and 1024 pixels; controls remain inside the settings page. The HTTP preview correctly explains that HTTPS is required and does not request permission automatically. A conversation deep link opens the intended DM without starting a call.

The managed preview is HTTP and cannot exercise secure-context PushManager enrollment. Physical iPhone/iPad/Android standby delivery, browser background policies, OS notification permission/Focus/battery restrictions and real push-provider delivery remain deployment/device checks. No real VPS, personal SMTP credentials or live provider subscriptions are used. Browser-extension errors are separate from application code.

## Archive and operation

A fresh npm ci and normal Node 26 launcher are checked from the extracted archive. A manual overlay from 2.25 to 2.26 retains .env, accounts/passwords, messages, uploads and existing recovery metadata while upgrading SQLite from schema 11 to 12. Release fingerprints, exact dependency pins, reachable browser imports, separately scoped worker, documentation links and ZIP CRC/bytes are verified. Every personal community setup file and the original proprietary license retain their original bytes. Private storage/configuration, installed dependencies, generated recovery links, QA fixtures and native-app trials are excluded.

## Previous release verification

The following records describe prior releases and remain regression context.

# Nexus 2.25 validation

## Current automated checks

Node 26.12.1 passes 259 tests. Node 24.22.1 passes 9 focused viewport/mobile/provider/appearance tests. Syntax checks cover 55 server/test scripts and 38 browser modules. Existing account, messaging, permission, recovery, upload, call and asset-cache regressions remain included in the full suite.

New tests exercise the keyboard closing sequence after blur, successive visual heights, panning, layout-resizing browsers, pinch zoom, invalid/zero geometry, page restoration/orientation, event coalescing, unchanged-write suppression and disposal. HTTP checks verify the early dark canvas before external CSS, dark color-scheme/viewport metadata, public manifest MIME type, installed-site identity/colors and actual 192/512-pixel PNG bytes.

## Current browser checks

The supplied 40-second phone recording was inspected around the exposed white region. Real Chromium QA uses a disposable local account and an actual DM composer. Measured widths 320, 390, 430, 768 and 1024 CSS pixels have no horizontal document overflow. Attachment/GIF/emoji/send controls are all 40 × 40 pixels, SVG centers match their control centers and each control center matches the single text-line center with a measured difference of zero pixels.

A two-line input grows to 72 pixels. At a 390 × 480 reduced-height viewport all control centers match the final text line with a zero-pixel difference; the composer stays inside the viewport after the animation-frame geometry commit. Restoring height to 844 restores the application height to 844. HTML/body backgrounds remain opaque rgb(16,16,20) in the active palette. The server text composer shares the same geometry.

The resized iframe is a controlled layout test, not a native keyboard emulator. No physical Android/iOS device or installed Edge compositor is available in this environment. The changes address website canvas/geometry and installed-site metadata; an actual-device recording is required to certify disappearance of the native flash on the user's exact browser/OS build. The test environment does not use real credentials, SMTP or the live VPS.

## Archive and operation

The package retains schema 11, dependency pins, the proprietary license and every personal community setup file. Release fingerprints, browser-import reachability, documentation links and ZIP bytes/CRC are checked. Private configuration/data/uploads, generated recovery links, installed dependencies, QA scripts and recordings are excluded. The manual overlay check from 2.24 to 2.25 preserves .env, existing accounts/passwords, messages, uploads and recovery metadata while the normal launcher serves the new build.

## Previous release verification

The following records document earlier release checks and remain regression context.

# Nexus 2.24 validation

## Automated checks

- Node.js 26.12.1: 254 tests pass, including real HTTP, SQLite and live-socket regression cases.
- Node.js 24.22.1: 19 focused motion, provider, metadata, transfer and asset-cache tests pass.
- Syntax: 53 server/test scripts and 37 browser modules.
- Motion policy: explicit hover/focus/press playback; OS reduced motion; background/offscreen gates; bounded poster count/bytes and two-job concurrency; source deduplication; late-result and account-reset races; unchanged crop/new-source handling; immediate static fallback while legacy GIPHY metadata resolves.
- Provider flow: exact API still URLs, query-string preservation, matching provider ID/host/type validation, rejection of arbitrary/mismatched still references, and persistence through actual message storage/reload.
- Preview: complete metadata in unauthenticated HTML without JavaScript; trusted-origin priority; validated ngrok Host fallback; forwarded-host/query/proof exclusion; publicly reachable PNG signatures, dimensions and size.
- Transfer: Brotli/gzip/identity negotiation, weighted/disabled encodings, decoded byte equality, distinct representation validators, conditional requests and Vary. The current JavaScript/CSS totals are about 620 kB uncompressed and 175 kB with Brotli quality 4 (about 72% less transferred source); this is not a frame-rate benchmark or total page-weight claim.

## Browser checks

Real Chromium QA uses only disposable local accounts/data. Switching Animations off produces actual data-image still sources for uploaded GIFs, including profile avatars, banners, server artwork and message media. Deliberate profile interaction restores the original source; leaving the status menu restores the cached still after a live presence change. Message reaction updates retain paused sources; the in-app viewer opens normally. Images behind inert dialogs pause as well.

At a 390 × 844 CSS viewport, mobile profile settings retain their layout, the document's width equals its 390-pixel viewport without horizontal overflow, avatar/banner stills are visible and the focused control remains a button rather than opening an input keyboard. The same account's animation preference syncs to another open session. Physical iOS/Android touch hardware, actual provider credentials, external SMTP delivery and a live ngrok/VPS connection are not tested. Browser-extension errors are distinguished from application errors.

## Packaged update

The archive preserves dependency pins, schema 11, original license and every personal Skypixel Framework setup asset/rule/post. All browser imports are reachable and documentation links resolve. ZIP CRCs, source bytes and release fingerprints are checked. Private environments, databases, uploads, generated recovery secrets, installed dependencies, QA files, native trials and standalone updaters are excluded.

A freshly extracted archive starts through its normal launcher on Node 26.12.1. A real manual overlay from 2.23 preserves the existing .env, uploads, account/password and stored messages/recovery metadata; the new launcher serves the expected 2.24 build and reports database readiness. Existing @username login and recovery codes remain usable. See the deployment guide for tunnel/provider-dependent behavior.

## Previous release verification

The following account/context regression history was completed for 2.23 and remains covered by the current full suite.

# Nexus 2.23 validation

## Automated verification

The complete suite passes 243 tests on Node 26.12.1. Syntax checks cover 50 server/test scripts and 36 browser modules. All production dependency pins and locked dependency entries are unchanged from 2.22.0. The 36 focused authentication/recovery, mail and migration cases also pass on Node 24.22.1.

New cases cover private unverified email saving without SMTP; inability to recover through an unverified address; host issuance preconditions and unsafe output paths; restricted private files and hashed proofs; unchanged accounts before redemption; expired, rotated, revoked, password-stale and replayed host proofs; concurrent single consumption; clearing old recovery bindings; rollback after a handoff-file write failure; and the absence of a website issuance endpoint. A verified email or authenticated recovery-method change invalidates an outstanding host link. Schema-ten account-security records, token/code hashes and password hashes survive the additive schema-11 migration.

Context cases cover owner/member/discovery permission differences; clicked channel/DM/category targets; category order/collapse behavior; spoilers and existing download restrictions; forum/self/artwork actions; native editor/link/media boundaries; and touch-hold cancellation/click suppression. Existing voice, audio, device, message, upload, moderation, preference, presence, block, community and startup regressions remain included.

All identities, passwords, email addresses, reset links and private files used for verification are disposable fixtures. SMTP tests use an injected local transport and send no real email.

## Actual browser checks

Chromium opens a DM context menu while no conversation is selected. Selecting Open conversation navigates to the clicked DM. Right-clicking the secondary server and choosing Server settings opens its actual saved name; a different channel's settings likewise show that channel's name. A forum post exposes its menu and successfully opens the emoji reaction picker. A Media attachment exposes permitted Open/Download actions, and Open uses the existing in-app viewer. Right-clicking the actual editable avatar surface opens Upload/Adjust/Remove; Adjust opens the image-position editor.

Arrow keys move between menu actions; End reaches the final action; Escape restores focus to the original item. Measured action rows are 44 pixels high with 20-pixel icons and identical label origins. At a 390 × 844 CSS viewport the menu remains within the frame, with no horizontal overflow. Account recovery retains an enabled Add email button without SMTP, opens Save email, and has fields/actions within the viewport without automatically focusing an input. The I cannot access either method path opens recovery help with no password fields and no horizontal overflow.

Browser QA inspects credential forms without entering passwords, creating credentials or submitting recovery changes through browser automation. API fixtures cover actual save, verification, reset and sign-in behavior. Touch holds are verified through controlled pointer/timer cases; no physical iOS/Android device, touch hardware or external VPS was tested.

## Archive and operation

The ZIP checks current fingerprints, reachable browser imports, relative documentation links, unchanged dependency pins, ZIP integrity, the original proprietary license and every original community setup asset/rule/post. Private configuration/storage, generated recovery handoff files, installed dependencies, QA fixtures, native trials and standalone updaters are excluded.

A fresh extracted installation passes npm ci and starts through its normal launcher on Node 26.12.1. A manual overlay onto an extracted 2.22 installation preserves its private environment, existing salted password hash, account/message/upload records and enrolled recovery metadata; the updated launcher serves 2.23 assets and reports database readiness at schema 11. Existing @username sign-in and legacy recovery codes remain usable. The packaged host utility is exercised in a private interactive test terminal; its secret is written only to the restricted fixture file and is not included in the deliverable.

The host-assisted flow depends on independently verifying ownership. The tool records operator attestation; it cannot establish a human's identity itself. Private plaintext link files require careful handoff, deletion and platform-appropriate host permissions. Windows batch execution and real SMTP provider delivery remain deployment checks. No guarantee of universal account recovery or independent security certification is made.
