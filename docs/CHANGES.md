# Nexus 2.66.4 · members and notifications

- Rebuild an empty member panel even when its data matches the last render. Keep loaded pages and scroll position on the same server and reset them when changing servers.
- Carry an open chat panel into voice. A separate voice choice takes precedence once set. Preserve the existing member drawer on compact screens.
- Float sidebar notifications above the profile and active call without changing list height, scroll position or channel positions.
- Use the same rendering path for account recovery success, errors and retries, and for search results.

# Nexus 2.66.3 · sidebar notifications

- Restore distinct notification cards with a tinted status icon, a close button and a border that follows the current theme. Keep them out of the navigation bar.
- Reserve space above the profile or call card. The active call, its preview and the editor stay in place. Keep long messages scrollable and show one card at a time.
- Use the visible chat area on phones with a closed drawer. Leave space for the channel list on short landscape screens.

# Nexus 2.66.2 · quieter notifications

- Center short messages on the navigation controls in both interface themes, including the inset Orbit bar. Keep a small status icon and a full-size dismiss target. The text uses the same muted color as the navigation labels.
- Fit the notification between the actual tabs and actions. Use the available gap on narrower screens and a compact floating notification below the header when the text cannot fit. Keep zoom, safe areas and long translations in view.
- Show one notification at a time. Pause waiting timers, preserve the update action and keep focused or hovered notices in place. Keep edge tooltips readable. Swipe directly on the message to dismiss it while retaining vertical scrolling and pinch zoom.

# Nexus 2.66.1 · capture levels and media cooldowns

- Capture preview and live controls now use the same level bar, percentage, sampling interval and decay as Voice & video. The analyser borrows the game input without opening a microphone or monitoring audio through the speakers.
- GIF and sticker results show a countdown and stay disabled until sending is allowed. People can search, write a draft and add inline emoji while waiting.
- Enforce duplicate checks on validated GIFs, stickers, files and text. A different caption, reply or file name no longer hides a recent repeat. Publish a single deadline to the sender's other sessions and save channel timers in the same SQLite transaction as the message.
- Retain the existing burst, minute and channel settings. No dependencies, production configuration or schema changes are required.

# Nexus 2.66.0 · capture devices and large communities

- Choose a screen, window or capture device. Use explicit video and audio inputs, a silent local preview, a level meter and live track settings. Audio changes and video pause leave the microphone and webcam independent.
- Preserve role counts while progressively rendering the member panel. Use a compact public profile directory, batch decoding and deduplicated message history requests.
- Recheck access for connected Socket.IO recipients and skip unchanged voice events. Validate signaling shapes and stream identifiers. Release idle presentation audio processing.
- Enforce shared disk reservations for multipart streams and communicate the rate-limit retry window. Tighten the configured WebSocket origin check and relay-only preflight.
- Update Nodemailer 11.2.0 to 11.4.0 and seven compatible transitive dependencies. Keep Bun 1.5.0, Fastify 5.12.10 and schema 20.

# Nexus 2.65.1 · dependency maintenance

- Update Nodemailer 10.2.1 → 11.2.0, web-push 3.6.7 → 4.0.0 and the development ws pin 8.21.3 → 8.23.4. Production Socket.IO already used ws 8.23.4.
- Refresh locked transitive dependencies, third-party notices and member-facing release notes.
- No database migration or UI redesign. Keep the existing `.env` and `data/` unchanged. The public web client remains the only application.

# Nexus 2.65.0 · in-app notifications and small screens

- Anchor in-app notifications to the visible viewport. Center the status symbol, text and neutral close button. Keep pending updates available when transient messages arrive. Dismissing a notification leaves the active picker or dropdown open.
- Share the visual viewport with popovers and select menus during screen rotation, pinch zoom and keyboard resizing. Keep touch controls inside screen cutouts.
- Put the media tabs and close control on one row in landscape. Keep the server filter next to search and preserve access to the result grid.
- Adapt shortcut hints, settings actions, channel and role controls and long translated labels to narrower panels. Include release notes in each supported language.
- Keep Bun, Fastify, the package lock and the existing schema unchanged. No configuration edits are required.

# Nexus 2.64.0 · reliable artwork and Bun hosting

- Recognize the owner’s role image during member access checks and orphan cleanup. Reset the correct icon and crop when an uploader deletes their account. Handle dangling references left by older builds.
- Use role glyphs, profile and server initials, welcome defaults and attachment placeholders on failed image loads. Keep successful images, animation preferences and unsaved form choices intact.
- Move the API to Fastify, stream multipart uploads to disk, limit raw chunks before buffering and retain the detected MIME type and range support on private downloads.
- Use Bun 1.5.0 or later for the server, setup, recovery, release checks, preflight and tests. Ship a frozen Bun lock and updated service and launcher files. Keep SQLite schema 20.

# Nexus 2.63.2 · roomier expressions and searchable shortcuts

- Return status emoji clear buttons to a compact corner overlay in both editors. Keep the selector at 48 px with and without an emoji; override the profile form’s inherited minimum button height so the clear control stays circular. Shorten the profile Save label for narrow screens.
- Add local shortcut search by English/localized action names and current key combinations. Preserve the query through recording, resets and account preference refreshes; expose empty/count feedback, clear/Escape and expandable recording help. Search does not change bindings.
- Use one compact category strip with visible arrows when it overflows, wheel/touch scrolling, keyboard reveal and a named active category. Expand the responsive picker’s result area without adding dropdowns. Prioritize results when a short visual viewport and focused editor leave less space.
- Align the viewer’s 44 px file-kind icon, filename block and toolbar. Give header/media edges equal insets, contain long names with their full title retained, and remove redundant inner-stage padding. Preserve native decoding, click/tap controls, saved video volume and existing media permissions.
- Retain schema 20, dependency pins, existing optional translations and source-only delivery. Do not read, compare, change or package private `.env` or `data/`.

# Nexus 2.63.1 · direct picker navigation and reliable native controls

- Replace the Shortcuts command glyph with a universal keyboard icon.
- Replace composer server/category dropdowns with a scrollable server icon rail and eight visible category buttons. Support arrows, mouse wheel, keyboard and touch navigation; retain filtering, bounded custom pages, membership and reduced-motion behavior. Default native emoji to Faces.
- Toggle native video play/pause directly from its surface, including touch and focused Space/Enter. Prevent duplicate document shortcut handling and retain gesture cancellation.
- Give viewer Download and Close identical 44 × 44 geometry, padding, radius and centered icons in picture/video layouts.
- Store video volume and mute as independent account preferences. Restore them across media navigation, close/reopen, reload and other signed-in tabs; keep notification sounds separate and suppress sync echoes from programmatic restores. Validate API values and preserve the requested level on volume-locked browsers.
- Update all four optional translations and current release announcements. Retain schema 20, dependency pins, native-only playback and source-only delivery without opening or including original `.env` or `data/`.

# Nexus 2.63.0 · native media and faster expression workflows

- Replace clipped emoji tabs with a complete themed category selector and bounded load-more pages for large custom libraries. Increase server limits to 500 emoji/200 stickers and 8 MiB/32 MiB original files. Keep per-server membership, manager upload permissions and storage admission rules.
- Send picked stickers and GIFs immediately as separate messages. Preserve composer text, pending uploads, thread context and reply context; retain connection, cooldown, permission and duplicate-click guards. Emoji continue to insert into draft text.
- Keep expressions inline and restrict the viewer to uploaded pictures/videos. Remove the compatibility program, vendor codecs and source archives, and prevent retained old installations from serving or indexing the retired directory. Redesign native video/image controls without server processing or native decoding changes.
- Resume animation source swaps after successful image load instead of waiting for animated Image.decode promises that can stall in some browsers. Keep GIF geometry stable and readable, refresh on focus/pageshow, and preserve reduced-motion and disabled-animation behavior.
- Render custom reaction artwork in the selector and its menu. Separate status clear controls from the emoji image, improve inline emoji size and keep picker focus targets clear.
- Add account-synced configurable keyboard shortcuts, duplicate/reserved-chord validation, per-action/all resets, modifier/platform handling, modal/IME/repeat guards, and settings search. Equivalent preference maps do not create repeated sync writes.
- Reveal selected channels in their own sidebar, expanding collapsed categories when needed. Routine presence refreshes retain manual sidebar position.
- Continue source-only packaging without opening, comparing or including the private `.env` or `data/`.

# Nexus 2.62.0 · expressions across conversations and stable media

- Allow active source-server members to use custom emoji/stickers in DMs and other servers. Protect raw libraries with membership, and allow recipients to read only artwork actually referenced by messages they can access. Leaving a source server stops new use while preserving received history and existing edit/reaction removal rules.
- Add an independent, optional native/custom status emoji with an additive schema 20 field. Validate one native emoji or an active source-server asset; clear unavailable assignments from public output. Keep text separate and split a legacy leading emoji only when the user edits and saves.
- Aggregate joined expression libraries with a server filter. Keep the picker and its containing popover mounted through tab/filter changes. Preserve themed select behavior and composer state on touch.
- Pin GIF geometry across differently sized original/still renditions, decode alternates before swapping, retain good frames on failed swaps, and honor disabled/reduced motion without hover overrides.
- Wait for actual video frames rather than failing on zero-dimension metadata. Keep failed previews compact and stable across scrolling. Add an explicitly selected, standalone browser compatibility player with local decoder modules, authenticated original range reads and complete component sources/licenses. No server media conversion, encoder, CDN dependency or global CSP relaxation is introduced.
- Package source and assets only. Exclude the private `.env`, `data/`, installed dependencies and QA files without opening or comparing the originals.

# Nexus 2.61.0 · server expressions and inline video

- Add server-managed emoji and stickers with scoped upload, naming, quotas, renaming and removal. Enforce membership and origin-server scope in uploads, text, reactions, stickers and file reads. Keep custom emoji out of DMs and other servers.
- Preserve historical artwork after removal. Keep shared sticker uploads independent of individual messages, prune retired assets without references, and transfer registered community media with server ownership.
- Combine emoji, stickers and GIPHY in one touch and keyboard accessible picker. Retain composer focus during touch selection and keep search and result scrolling independent.
- Bundle pinned Twemoji 17.0.3 artwork with complete license notices. Use local images for picker emoji, messages and reactions; cache versioned public artwork independently of private uploads.
- Display lazy video previews in chat, galleries and forum covers. Limit simultaneous preview reads, retain live media nodes during updates and open originals in the existing large viewer. Do not transcode or introduce FFmpeg.
- Remove the separate GIF opener/control, its obsolete styles and an unused reaction constant. Reuse the cached ESM test harness instead of embedding shared module graphs repeatedly.
- Upgrade SQLite additively to schema 19 for expression metadata and message references. Keep existing records and private files unchanged in the archive.

# Nexus 2.60.1 · startup resource controls

- Apply configurable V8 old-space sizing and libuv worker counts in the Windows and Unix launchers. Default to an automatic heap ceiling up to 3072 MiB, with lower targets on memory-constrained hosts.
- Offer normal, above-normal, and below-normal CPU priority. Report the effective startup settings and continue when the OS declines a requested priority change.

# Nexus 2.60.0 · color modes and compact conversation headers

- Replace interface palettes with account-synced Dark and Light modes. Use Dark by default and the original coral accent in both modes. Apply the chosen mode across Nexus and Orbit, browser colors, overlays, and floating calls.
- Keep conversation, discovery, inbox, and collection actions beside their titles. Size controls to the available panel width, shorten visible descriptions, and retain full topics and accessible action names.
- Normalize legacy palette preferences to Dark while retaining the layout and other saved settings. Ignore retired palette edits from older clients so they cannot override a current mode.

# Nexus 2.59.0 · production performance and security

- Add eight idempotent SQLite indexes and batched message/roster reads while retaining schema 18 and all record formats. Reuse hot prepared lookups and per-user activity sets.
- Version stronger scrypt hashes, upgrade valid legacy passwords after login and bound password work/session retention. Keep reset-race checks and immediately revoke sockets for removed sessions.
- Admit upload work and lock resumable chunks before buffering; preserve original bytes and 5 GiB per-file support. Check free disk space, release capacity on failure/abort, bound cleanup batches and fix delegated artwork resume permissions.
- Authenticate Engine.IO before transport allocation, restrict forwarded headers to configured proxy peers, validate realtime payload shape and bound live rate-limit keys and apply HTTP connection/time budgets with draining shutdown.
- Respect bilateral blocks for live reaction broadcasts and invalidate both caches on block changes. Add redacted read-only preflight, safe tuning examples and detailed deployment evidence.
- Preserve every original `data/` file in the supplied private package. Change only `TRUST_PROXY=loopback` and `SECURE_COOKIES=true` in its existing HTTPS environment. Keep all secrets and private data out of release metadata/docs. See [review](PRODUCTION_AUDIT.md) and [validation](VALIDATION.md).

# Nexus 2.58.2 · right-aligned overview member counts

- Place the existing online/total member indicator at the trailing edge of the server identity row, aligned with the banner and channel grid. Wrap it below the identity when the available content width is narrow, retaining readable names/descriptions and both interface themes.
- Keep count values, presence updates, accessibility, community setup/recreation, original media, dependency/runtime pins and schema 18 unchanged. Update current-version localized release notes. See [validation](VALIDATION.md).

# Nexus 2.58.1 · recreate a deleted prepared community

- Add explicit `--recreate` support to community planning, CLI and atomic installation. BAT/SH launchers enable it so rerunning setup after deleting the prepared server builds a complete fresh community instead of stopping at the deletion marker.
- Rebuild only a missing bound import, using entirely new server/channel/role/file IDs and all starting guides. Ignore stale managed-post state and replace the binding only on commit. Keep dry-run read-only, create a database snapshot first, roll back failed recreation and retain unrelated communities and official bindings.
- Never reset an existing imported server or bypass ownership checks. Keep ordinary startup/deletion protection, same-revision idempotency, the revision-3 bundle, original artwork, schema 18, dependency/runtime pins and previous web features. Update English documentation and localized current-version notes. See [validation](VALIDATION.md).

# Nexus 2.58.0 · automatic community refresh

- Add an executable POSIX shell launcher beside the Windows batch launcher. Both locate their installation, retain Node checks, read `.env`, accept optional manifests and forward `--dry-run`/`--help`.
- Refresh the optional Skypixel Framework bundle to revision 3: 5 categories, 19 channels, 6 roles, 15 real pinned guides, original forum covers/gallery assets, public read-only arrivals with server-icon welcomes, sensible slowmode/capacity and private tester/staff workspaces. Reserve stage speaking for owner, authorized staff and Stage host. Keep recognition roles free of moderation powers.
- Validate the entire bundle and legacy binding before mutation; snapshot the real SQLite database before opening it for writes. Update known supplied values with saved baselines, preserve custom edits, stable IDs, history and role assignments, refresh untouched guides in place and retain monotonic pin counters. Repeated revisions and deleted-server markers remain inert. Roll back failed imports and newly copied setup files together.
- Show configured channel glyphs and actual forum/media/stage types on Overview cards. Resolve authorized stable channel links in empty-channel greetings through the existing safe server Markdown renderer.
- Keep schema 18, dependency pins, runtime range, original icon/banner bytes, production audio and previous application features. Update the member-facing release notes and setup documentation. See [validation](VALIDATION.md).

# Nexus 2.57.0 · touch publishing, profile gestures and update announcements

- Honor every explicit composer submit button on phones/tablets, including forum Create post and media Publish, while retaining device-specific Enter/newline and IME behavior. Keep the existing conversation, reply, attachment, posting-permission, slowmode and account-rate checks.
- Add read-only header dismissal and profile-identity member actions for touch/pen and desktop right-click. Preserve native content scroll/pinch/selection and protected editing dialogs. Release pointer capture on reset; defer touched sheet/player replacement until the native release frame and suppress only the compatibility click. Give summary/role buttons consistent tap behavior without native highlighting/double-tap activation.
- Place a compact accessible official shield beside rule/join server names instead of below the description. Keep the existing full discovery badges. Only render the server-menu separator when another action precedes Leave/Delete.
- Add a localized What's new dialog, bounded current-version release-notes data and a searchable Update announcements preference enabled by default. Persist acknowledgment with account preferences, retain offline queue/account isolation and reject stale acknowledgment rollback. Defer automatic presentation while calls, dialogs, editors, uploads or drafts are active. Validate release-note version consistency in npm run check.
- Schema 18, dependency pins/runtime range, original file bytes/playback, existing preferences/communities, production audio and all setup assets remain compatible. See [validation](VALIDATION.md).

# Nexus 2.56.1 · normal channel scrolling, rules entry and balanced sidebars

- Remove sticky positioning and the separate framed Overview section. Overview and Server rules share ordinary channel row geometry, scroll with the channel list and remain the first two immutable entries outside categories. Remove Rules from server dropdown/context menus; its channel-style action opens the existing protected reader without changing the active conversation.
- Expand shared settings sidebars to 248–320 px and rules/join sidebars to 280–380 px. Align reader/sidebar content insets and banner/header heights, retaining viewport bounds, phone drawers/mobile outline, short-height scrolling and protected drafts.
- Suppress the browser's duplicate native PiP suggestions on visible camera, screen-share, inset and attachment videos with the standard element hint. Keep the custom Nexus floating call, hidden native-video fallback, playback/fullscreen controls and live media tracks.
- Schema 18, dependency pins/runtime range, original-only uploads, appearance/language choices, production audio and all community setup assets are retained. See [validation](VALIDATION.md).

# Nexus 2.56.0 · fixed server overview and original media

- Move Server overview into a fixed first sidebar entry outside categories. It cannot be dragged, edited, categorized or deleted and no longer appears in the server dropdown. New joins and missing/inaccessible local history open Overview; valid last channels continue to restore without auto-joining voice.
- Expand all shared account/server/channel settings and rules/join dialogs on screens with space, with wider sidebars and more breathing room. Retain viewport bounds, phone drawers, short-screen scrolling and protected settings drafts.
- Keep five palettes (Original first, then Ocean, Violet, Forest and Graphite) and only Nexus/Orbit. Normalize retired settings on client/server without clearing other preferences or rejecting older known inputs.
- Remove FFmpeg configuration, subprocess workers, queues, historical media scans, cache copies and frontend status polling. Keep uploads and playback sources byte-for-byte original, with normal range/HEAD serving, access restrictions and permitted original downloads. Explain native codec failures in the viewer. Historical schema rows/caches remain inert and untouched for safe overlays.
- Schema 18, all dependency pins/runtime ranges, community setup assets, production audio, language/time/search behavior and existing user data are retained. See [validation](VALIDATION.md).

# Nexus 2.55.0 · language, clock presentation and settings search

- Account Preferences adds Language and Time format immediately below Notifications. English and 24-hour time remain the defaults; Romanian, Hungarian, Polish and Simplified Chinese have local vector flags and native language names.
- Source-owned interface text is translated at render boundaries, with English fallback. User content, editable defaults, permission identifiers and persisted timestamps are not rewritten. Shared Intl formatters cover message times, date separators, profiles, moderation and activity dates.
- Language/clock choices use the existing partial-patch preference sync, offline queue, account ownership and revision handling. Changing them reconciles visible UI and retains drafts, scroll, selected panels and active call media.
- One navigation search covers account, server and channel settings, filters permitted sections, accepts localized/source names and accent-insensitive queries, and reveals individual server permissions. Keyboard search, result focus and the phone drawer preserve normal form behavior.
- No schema/dependency/runtime-range changes. Apply the complete ZIP over the existing installation while preserving `.env` and `data/`.

# Nexus 2.54.3 · show the call card only away from the active call

Restore the call-card guard for the exact connected conversation while the main view is voice. Server rooms and DM calls hide the green card inside their active call view; text, discovery and other views show the ongoing background call. Switching the same DM back to text shows Return to call. Ending the call or signing out hides the card. A hidden phone card reserves no footer height.

The floating-call button remains in the off-view green card with no duplicate in the normal voice controls. Call tracks, preview ownership/cleanup, native window behavior and all other features remain unchanged. The existing call-navigation regression again checks server and DM suppression plus home/text visibility. See [validation](VALIDATION.md).

# Nexus 2.54.2 · directory artwork and balanced controls

Remove the pale server-picture edge while retaining full cover/crop sizing and the dark discovery backing. Discovery copy becomes a flexible column so member counts/arrows align below unequal descriptions or badges. Role actions use fixed grid columns for owner/ordinary roles; long names wrap and compact viewports stack the summary/actions. The server icon editor retains one full picture with an inset edit control.

Blocked-account and moderation API lists return scoped URLs for assigned local avatars. Each file read rechecks the live block owner or the exact server's current membership, moderation-reading permissions and active restriction. Only the current avatar is eligible; banners, unassigned pictures, attachments, metadata/download/compat actions, stale pictures, expired/revoked restrictions, lost roles and departed moderators remain denied. Images retain private/no-store responses and saved crops. Mobile directory styles target the identity text separately, preventing the former 120 px minimum from stretching 40 px avatars.

Install Nexus stays in navigation before installation, including browsers that need menu guidance. Remove the Account app block and its unused renderer/styles. The floating-call control lives only in the green call card, which remains available while viewing the call. The full voice row has no duplicate; the card avoids a second video preview in the active room and leaves normal preview rotation available elsewhere.

Schema 18, Node ranges, dependency pins, original community setup files and production sounds are retained. Separate 48 kHz acoustic auditions use CC0 VCSL instrument recordings; no new production sound is chosen implicitly. See [validation](VALIDATION.md).

# Nexus 2.54.1 · symmetric artwork and visible presence

All user/server picture boxes share one 30% rounded-square radius. User presence follows the picture's own geometry through native outer shadow spreads: a 2 px opaque dark separator, 3 px colored status (4 px on large profile pictures), and a 1 px dark outer keyline. The image retains its complete cover area and saved crop. Discovery pictures regain a 4 px external backing and a 1 px neutral edge. Server pictures have no user-presence gap, including inside welcome messages.

The presence-menu SVG uses a 24-unit view box with an inset that contains the non-scaling 3 px stroke at its actual 20 px size. Its wrapper is square. Ordinary and Welcome message artwork share one configurable 40/34 px desktop/phone footprint and aligned text column. Theme/palette selection leaves the status colors and frame thickness intact.

This patch changes CSS and the status-menu symbol only; existing profile updates, image lifecycle, accessible presence labels, welcome events, permissions, schema 18, PWA/call windows, dependency pins, Node engine ranges, setup assets and production audio remain intact. See [validation](VALIDATION.md).

# Nexus 2.54.0 · installation and floating calls

Nexus exposes **Install Nexus** when the browser offers installation and keeps an installation entry in **Settings → Account**. The existing root manifest now explicitly prefers the website app. A shared service worker registers independently of notification permission, with no private offline cache. Installed/standalone windows hide repeated promotion. Safari/iOS and browsers without a prompt receive their normal Add to Dock/Add to Home Screen guidance. Public deployment needs HTTPS; the browser controls its address-bar promotion and final installation.

Connected calls gain **Open floating call** in their normal controls and return-to-call strip. Supporting browsers use a native always-on-top document window with the current screen/camera preview, Next, microphone, deafen, Return and Leave call controls. It follows the account’s palette/theme and supports voice-only calls. Native media-session actions enable automatic opening when leaving the tab where the browser grants it; returning closes an automatically opened view. A manual control remains available.

A browser with video-only picture-in-picture receives a muted live-video preview when a source exists; an unsupported browser retains its ordinary call view. Preview tracks are borrowed, never recaptured or stopped by the pop-out, and call audio keeps its existing output/volume route. Leaving the call, signing out, changing account or closing the source page releases the view. Closing only the pop-out preserves the call.

Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. Database schema 18, dependency pins, Node engine ranges, original community setup files and production sound source are retained. See [installation and floating calls](INSTALL_AND_FLOATING_CALL.md) and [validation](VALIDATION.md).

# Nexus 2.53.0 · welcome artwork and presence clarity

**Server settings → General → Welcome icon** now supports **Upload custom icon** and **Adjust icon** through the existing image-positioning editor. PNG, JPEG, WebP and animated GIF images retain their original bytes; the saved crop follows the icon into new welcome events. The bundled grid, normal Save changes flow and protected drafts remain available. Only managers can assign an image uploaded for that same server.

The Server icon choice uses the server’s current picture, including legacy welcome events whose old image snapshot is missing. Managed image poster failures no longer replace valid server artwork with initials. Every real leave/rejoin creates another welcome when enabled and visible; repeated requests while already a member remain idempotent, and the account join limit still applies.

User presence uses a constant-width outline separated from the complete profile picture by a small gap. Server pictures fill their frame without a presence gap, with larger sidebar, discovery, overview and editor sizes across all four themes. Custom welcome images remain retained while referenced by settings or historical events and are safely cleared when the uploader deletes their account.

Apply the complete archive, preserve `.env` and persistent storage, restart Nexus and reload clients. The additive schema-18 crop column preserves existing records. Dependency pins, Node engine ranges, restored rule-dialog proportions, original community setup assets and production sounds are retained. New sound samples are auditioned separately pending selection. See [validation](VALIDATION.md).

# Nexus 2.52.2 · shared welcome icon selection

Welcome icon replaces its dropdown and separate preview with the shared icon-picker grid and choose-icon interaction. The hidden form value, current pressed state, drafts, keyboard/touch activation and normal save flow use the existing settings mechanism. Nexus uses its logo, Server icon uses actual server artwork and the remaining choices use the bundled role/channel glyphs plus Community/Rocket. Uploaded server artwork changes update the server-picture tile in place.

The backend extends its existing managed welcome-icon allowlist to these bundled glyphs. Arbitrary URLs/markup remain rejected; server-management access and event snapshots are unchanged. No schema or dependency change is required. The original community setup assets, restored rule-dialog proportions, avatar/gesture fixes and production sounds are retained. See [validation](VALIDATION.md).

# Nexus 2.52.1 · restore familiar rule-dialog proportions

Server rules and Before you join return to the previous 1080 x 780 px maximum geometry with a 260 px sidebar and 110 px sidebar banner. Short/empty content no longer changes the window into a wide, shallow preview. The rule reader keeps one stable size bounded by the actual viewport.

The single close control, continuous reading in short-height viewports, mobile community disclosure, section-scroll containment and written-rule acceptance remain in place. Welcome mentions/icon snapshots, avatar fitting, touch fixes, server behavior, schema 17, dependencies, original setup assets and production sounds are unchanged. See [validation](VALIDATION.md).

# Nexus 2.52 · responsive rulebooks, real welcome mentions and full artwork

Rule dialogs widen to 1220 px and use up to 860 px of available height for long documents. Read-only rules have one X close control and no duplicate footer. Short content and empty join previews size to their content. The desktop sidebar owns its scrolling; mobile identity/section navigation is an in-reader disclosure. Short-height viewports switch to a continuous main scroller so a keyboard or landscape layout cannot squeeze the document into a tiny strip. Section navigation is scoped to the reader and respects reduced motion. Current written-rule acknowledgment remains server-authoritative; empty communities have no nonexistent rulebook to accept.

Automatic welcome events retain their member identity for profile/data integrity, but are treated as incoming events for unread counts and live/push mention alerts. Ordinary self-authored messages remain excluded. The usual permissions, notification policy, DND, read and block gates still apply. Server managers can choose Nexus, a server picture or eight bundled glyphs. New event metadata snapshots the icon and applicable server artwork; the backend rejects unsupported values. The additive schema-17 column defaults existing servers to Nexus.

User and server artwork keeps cover sizing and saved positioning, with one parent clip, an opaque backing for transparent image pixels and a contiguous presence outline. Missing server images safely restore initials. Reply swipes work over inline mentions and author controls while retaining their tap/hold actions. Fresh pointer gestures clear completed compatibility-click suppression. Dialog controls remain reachable beneath temporary status notices.

The complete archive preserves dependency pins, Node 24.15+/26.x support, original community setup files and production sound source. New sound auditions remain separate pending selection. See [validation](VALIDATION.md).

# Nexus 2.51 · ordered messages, compact topics and reaction identities

Dusk replaces separate message bubbles with one aligned transcript and consistent control geometry. Metadata uses a shared baseline; inline channel references no longer enlarge text line boxes. Reaction emoji/count cells have consistent height and alignment. Nexus, Orbit and Mono retain their structural styles.

The topic reader sizes to short content, uses an 18 px Channel topic heading and a smaller channel label, and contains long Markdown inside its scroll area. The name remains fully available through its label/tooltip.

Right-click or hold a reaction to inspect its people. The message menu also provides View reactions. A native-semantics emoji selector, 30-person pages, live refresh and explicit profile actions work without granting mutation permission. Read access uses the existing message, conversation and history checks; names/avatar metadata exclude both block directions. Paged SQL queries use bound values. Existing reaction writes retain their endpoint and permission behavior.

Reader state rejects stale account/emoji/dialog responses, corrects pages after removals and pauses refresh after an error until explicit retry. A hold now suppresses the compatibility click even if opening the dialog retargets it to a person under the finger; a fresh deliberate tap remains available. Schema, dependencies, persistent data and current production audio are retained. See [validation](VALIDATION.md).

# Nexus 2.50 · overview clarity and distinct themes

Server overview replaces its full-width count strip with a compact Members indicator. The existing online/total ratio updates in place, with a current accessible/hover explanation. Official server identity uses the same verified badge markup as discovery cards. Choosing Server overview closes its menu.

Profile settings now uses the same centered, content-sized custom-status speech bubble as View profile and the DM profile sidebar. Empty/reset and long plain text retain consistent behavior. Incoming live presence updates preserve an unsaved preview instead of mixing saved text into the draft.

Nexus and Orbit keep their theme geometry. Dusk adds a capsule section switcher, floating channel header, conversation message cards and rounded composer. Mono uses a desktop navigation rail, angular controls, section rules and accent edges; small screens keep horizontal navigation. All variants use the selected palette and existing renderer, without remote CSS, new images, backdrop filters or interface remounting on theme selection. Previews describe and depict the actual layouts.

Panel resizing uses drag displacement from the initial width, preserving keyboard/default-width behavior and avoiding a width jump from gaps or the new rail. Existing accounts, schema 16, permissions, welcomes, rule acknowledgment, communication and notification logic remain included. See [validation](VALIDATION.md). Replace the complete archive, restart Nexus and reload clients.

# Nexus 2.49 · customizable communities and interface themes

Categories and empty channel-list space now expose authorized context actions, with an always-visible category plus. Channel topics use resizable multiline editors and an internal Markdown reader accessible from the header on phones and desktop. Authorized named/stable channel references render as navigation links in server prose, with composer suggestions and protected unsaved drafts.

Optional public-text-channel welcomes are transactional, marked system posts with clickable member identity, bounded expansion and independent rate/rejoin protection. Public and invitation previews use a split server/rules reader; explicit current-rule acknowledgment is checked on the backend and stored with membership.

Original Nexus, Orbit, Dusk and Mono interface themes remain independent from the existing color palettes. Theme and scrollbar visibility synchronize with account preferences. Reserved owner-role name/color/icon are editable only by the owner and remain unassignable; ownership transfer keeps its separate authority. Blocked-user and moderation lists gain name/@username search and bounded pages. Support Nexus appears once in account settings.

Redundant microphone-test, preference sound-test and always-on gesture presentation are removed. Existing device meters, speaker testing, fixed 100% sound, gestures and notification connection details remain. Long dialogs contain their own scroll regions, including short landscape screens. See [community customization](COMMUNITY_CUSTOMIZATION.md) and [validation](VALIDATION.md). Apply the full update, preserve `.env` and storage, restart Nexus and reload clients.

# Nexus 2.48 · device meters and configurable communities

Voice & video now refreshes devices automatically and displays real local microphone/output levels. Capture used only for testing is released on pane exit, page hiding and delayed permission completion. Existing call streams and audio routing are preserved. Speaker testing routes a short synthesized tone through the selected output. Camera/screen bitrate targets extend to 100 Mbps while Automatic remains the default.

Preferences keeps sounds at 100%, gestures and Nexus notifications enabled, with browser permission enrollment for system alerts. It adds functional, synced chat and layout choices. Custom status can be edited/reset from Your profile, with a live preview and the existing draft/save protections.

The permission registry expands from 26 to 47 capabilities with explicit denials, granular channel/category/role actions, stage access and message controls enforced on the backend. Member administration searches names and @usernames, renders at most 20 results per page and retains pending role edits. Server overview receives in-place online/total updates.

Message cooldowns use persisted send times and server deadlines, with stable desktop/touch composer counters. Bound creator identity and an effective bypass grant skip the channel delay only; account-wide burst, minute and repeated-text safeguards still apply across conversations. Existing account, server, message and upload data is retained. Restart the backend and reload clients after applying the complete archive.

# Nexus 2.43 · switchable call views and separate presentation volume

The small second video in a participant card is now a labelled, keyboard/touch-accessible source switch. It swaps camera and screen between the large focused view and inset. The same participant card and both video elements are retained, with no recapture or track replacement. Source choices stay local to the call; ending either publication uses the remaining source.

Member options separate Voice volume from Screen share volume. Both support reductions, zero and amplification up to the existing device-supported maximum, with independent processing graphs. The shared Mute for me/deafen/block/output gates remain authoritative. Reset both updates the actual live sliders and returns both sources to native 100%. Existing shared saved levels migrate to both sources without unexpectedly increasing a previously reduced/silenced stream.

The preview outside voice now rotates screen presenters every eight seconds in shuffled complete rounds. It avoids an immediate repeat and retains one muted video element. Manual Next remains available. Hidden pages, the active voice view and ended calls stop the timer. Source/roster changes exclude unavailable media. Native browser QA exposed a global timer receiver error; a regression now checks the browser receiver requirement.

See [validation](VALIDATION.md). Apply the complete archive, restart Nexus and reload all participating clients to 2.43.0.

# Nexus 2.42 · screen sharing with audio

Screen capture now requests optional source audio instead of explicitly disabling it. A Share screen audio preference is available in the existing screen menu and Voice & video settings, with live audio status. The browser's source picker and operating system remain authoritative; video-only sources continue working. Captured audio can be muted/resumed without recapturing, while starting with no audio requires sharing again to grant a track.

Presentation audio uses an independent fourth transceiver, appended after the original microphone/camera/screen slots. The authenticated server validates and relays its MID. Both offerer and answerer bind the offered slot; legacy three-slot offers retain their existing media. Receive streams, speaker routing and local per-user volume remain independent from microphone mute, with shared listening deafen/block gates. Screen video players remain muted and presentation sound never drives microphone speaking indicators. Stop, failure, leave and delayed capture cleanup release both presentation tracks.

The Node 26 suite passes 400 tests. See [validation](VALIDATION.md) for browser coverage and its network boundary. Apply the complete archive, restart Nexus and have every participant reload to 2.42.0 before rejoining calls.

# Nexus 2.41 · stable rendering and simpler preferences

Conversation navigation no longer clears the entire main panel. It reconciles existing headers, message scrollers and composers while releasing obsolete call media. Context changes invalidate the main cache even when two channels produce identical loading markup. Parent reconciliation also invalidates descendant message/typing caches, preventing an old child cache from skipping its next update.

The workspace paints behind its opaque, input-blocking startup cover instead of being visibility-hidden until the cover fades. Full-screen dialog/artwork/confirmation dimmers no longer filter or animate the whole backdrop; dialog-card and local UI animations remain. Page cleanup uses pagehide, and restored pages recheck session/workspace state in place. Automatic build refresh waits while hidden, while an editor is focused, or while an unsent draft is present.

Compact messages and the duplicate Member sidebar switch are removed from Preferences. The normal message layout is shared by everyone. Old stored density values are ignored, and older open clients may submit the obsolete Boolean key harmlessly. Other account/device preferences remain intact. The conversation's member/profile button and panel resizing remain available.

See [validation](VALIDATION.md). These changes address identified application repaint/remount paths; native OS/PWA compositor behavior still requires verification on the reported physical devices. Replace the complete archive, restart Nexus and reload to 2.41.0.

# Nexus 2.40 · aligned responsive typing status

Typing dots previously centered against the full height of wrapped names. A three-line label put the animation 20 pixels below the center of its first line. The wrapping hint row could also move the character counter onto a separate row.

Typing dots now have a fixed first-line box with equal circle sizes/gaps. Names keep their full escaped text and wrap within the remaining width. The counter stays at the trailing edge, and keyboard shortcuts hide in narrow conversation columns. An empty live region retains the single-line slot, so one writer appearing does not change footer height. Pulse duration, stagger, opacity and reduced-motion behavior are retained.

See [validation](VALIDATION.md) and [mobile behavior](MOBILE_KEYBOARD.md). Replace the complete archive, restart Nexus and reload to 2.40.0. The 2.39 draft-scroll correction remains included.

# Nexus 2.39 · stable message position while writing long drafts

The composer briefly returns to its minimum height to measure wrapped text. When the draft is already at its maximum displayed height, that temporary expansion of message history can clamp its scroll position. Restoring the original editor height produces no final ResizeObserver size change, leaving the latest message hidden. The unchanged phone layout reproduces a 40-pixel gap after one extra character.

Composer measurement now preserves the conversation position synchronously across both height writes. Live-follow retains the latest message; reading older messages retains the exact scroll position. Ongoing smooth latest/pin jumps continue, input focus stays intact, and modal captions do not reposition the conversation behind them. Normal viewport, reply/attachment and call-footer resizing still uses the existing observer.

See [validation](VALIDATION.md) and [mobile keyboard behavior](MOBILE_KEYBOARD.md). Copy the complete update, restart Nexus, and reload the page to 2.39.0. No account, database, draft or device-preference reset is required.

# Nexus 2.38 · preserve WebRTC receive playout above 100%

The 2.37 reduction/reset correction left a separate amplification defect: switching the only raw-stream player to a generated stream could leave a receiver whose Web Audio samples depend on native playout without that driver. Local oscillator-only gain checks do not cover this dependency. A regression receiver model reproduces silence at 101% with the previous controller.

Gain entries now retain a private muted/default-muted, zero-volume input player for the original received stream. Processed output is selected only after the input is playing and the context is running; the existing speaker routing and all silence gates remain authoritative. The input never becomes an additional audible output. Reset, replacement, leave and account changes clean it up without stopping the received track; late input/context results cannot resurrect an old graph.

Unavailable amplification, a refused input start or rejected processed output keeps native speech at 100% instead of turning that person silent. The saved boost is retained and can be retried on a user gesture. Failed starts explain the fallback once. Fixed-volume reductions still require their exact quieter gain path and do not fall back to unexpectedly loud audio. All 2.37 single-card screen/camera and slider/reset changes remain included.

See [validation](VALIDATION.md). Replace the complete update, restart Nexus, and have all participants reload to 2.38.0 before rejoining. The archive preserves account/database state and does not reset local mute preferences.

# Nexus 2.37 · immediate participant-volume recovery and unified call cards

Lowering a participant's volume previously switched to a processed stream even when native reduction was available. Reset changed the preference but retained that graph, so an interrupted context could keep the person muted. It could also leave a dragged slider and percentage unchanged because cached HTML does not reset a dirty range property.

Native reductions now retain the received stream and existing player. Fixed-volume devices retain the gain fallback, and amplification remains available. Reset returns to the original stream at 100% immediately, removes only that person's generated graph, clears their local mute, and explicitly synchronizes the live slider/output/accessibility value. Closed processing contexts are replaced when needed. Deafen, moderation, blocks, selected output, other participants and saved account/device choices remain authoritative.

Each participant now has one stable card. A screen share uses that card's main video instead of creating a second participant tile; a simultaneously enabled camera appears inside the same card. Focus/grid and camera/share transitions retain the existing participant/main video. Inset sizing reserves label/action space at short landscape dimensions. Leaving releases both video elements without stopping call-owned media tracks.

See [validation](VALIDATION.md). Replace the complete update, restart Nexus and have each participant reload to 2.37.0 before rejoining. Saved reductions work through the new path; an intentionally saved local mute still requires Unmute for me or Reset.

# Nexus 2.36 · voice membership timing repair

A delayed workspace response could overwrite newer live room membership or mute/deafen flags. The audio renderer then correctly silenced the missing/stale participant, but another member joining supplied a fresh room event and appeared to repair their microphone. The production-handler reproduction loses the main participant after an old bootstrap and restores it only after a third arrival.

Workspace requests now retain room updates received while they were loading, including empty-room tombstones. They preserve newer participant/audio state, accept unaffected room snapshots, filter against current access and discard previous-account or superseded responses. Successful workspace completion reconciles existing call media immediately. Pending guards are released on success, failure and account reset.

The server also includes a full authorized participant list in initial and repeated join acknowledgements, with current speak/stage restrictions. The client applies it before making initial peer offers. Blocks, mute/deafen, stage permissions, saved device/volume settings and creator identity remain unchanged; there is no username-specific audio bypass or account/database reset.

See [validation](VALIDATION.md). After replacing the complete update and restarting the service, all participating clients must leave, reload to 2.36.0 and rejoin. Real-network microphone delivery still needs the intended device/network deployment; local synthetic rendering is not remote RTP evidence.

# Nexus 2.35 · symmetrical confirmation actions

Reload confirmation now uses two equal-width, equal-height controls on a shared desktop row. Narrow dialogs stack both controls at the same full width. Shared action dimensions, a consistent border box and bounded grid tracks remove the half-width cancel/full-width reload layout. Three-action draft confirmations keep their full-width Save row and equal secondary pair.

This is a stylesheet correction. Application/server JavaScript, notifications, image/video behavior, data schema, dependency pins, personal setup and licensing are preserved. See [validation](VALIDATION.md).

# Nexus 2.34 · image wheel controls and automatic background video

The image viewer supports mouse-wheel zoom around the cursor and primary-button drag panning when enlarged. Wheel events are coalesced per frame, zoom/scroll stay bounded, Fit resets the view, and closing or switching images releases listeners, pointer capture and pending work. Browser page/pinch zoom, native touch scrolling, image navigation and video/audio controls retain their behavior.

Every completed video upload is automatically placed in a persistent background queue. A bounded scan also finds older video attachments. One encoder works at a time, with eight jobs in the memory window, a gap between jobs, disk/output/time budgets and bounded delayed retries. The remainder of the backlog stays in SQLite and interrupted work resumes after restart. Evicted cache entries do not cause repeated historical re-encoding. Original bytes and download rules remain unchanged.

The viewer uses ready copies quietly. The optimization button, action and preparation messages are removed. Its single-file status polling backs off in hidden tabs, cancels on close/navigation and cannot apply a late response to another clip. Schema 13 adds the job table/index; exact dependencies, startup/viewport controllers, existing account/channel logic, license and personal community setup are preserved.

FFmpeg with libx264/AAC remains required on the Node host for conversion. See [operation and limits](VIDEO_PLAYBACK.md) and [validation](VALIDATION.md).

# Nexus 2.33 · compatible video, rotation and durable navigation

Uploaded video can request a private H.264/AAC fast-start copy when the browser cannot decode its picture, playback stalls, decoded frames drop heavily or the source is large. The viewer also has Optimize video, bounded progress polling and safe cancellation when closing or changing clips. The original remains unchanged. The host needs FFmpeg with libx264/AAC; the bounded single-worker queue, private cache and failure states keep missing/unsupported encoders from preventing website startup. See [video setup and limits](VIDEO_PLAYBACK.md).

QuickTime phone uploads and additional MP4 brands now enter the video workflow by their file signatures; MP4 audio remains audio and unsupported image brands are not classified as video. Existing video files can be prepared without reuploading; old files previously classified as documents need reuploading to gain the corrected media type. The short landscape viewer gives native controls more room while keeping accessible navigation, optimization and download actions.

Live camera constraints keep their primary sensor orientation while accepting rotated dimensions. Device rotation reapplies constraints to the current camera track; decoded video resize events update its aspect and portrait layout without replacing its player, microphone or camera stream. Screen capture remains independent.

Last-channel history is now durable per account/browser instead of only per tab. A new tab or installed-site launch restores the authorized last server/channel or DM, while a tab retains its own session navigation. Restored voice/stage pages do not autojoin. The reload action removes its duplicate update toast before showing the confirmation, and modal notices account for the full stack height when choosing a free gap.

Schema 12, exact dependency pins, startup/viewport controllers, private access checks, license material and personal community setup are preserved. Physical-device rotation and real-network call delivery still require deployment checks. See [validation](VALIDATION.md).

# Nexus 2.32 · detailed alerts and call negotiation repair

System notifications now identify DM senders or the server/channel and include a bounded sender/message/attachment preview. Live and encrypted background delivery share one server-generated envelope. Online, Idle and Offline remain eligible; DND suppresses alerts. Spoiler text and spoiler attachment names stay hidden, and current session/access/block/read checks remain authoritative. Older queued envelopes still have a generic fallback.

A native-browser reproduction exposed continuous offer/answer negotiation caused by speculative answerer transceivers being stopped. Only the offerer now allocates local slots; the answerer binds the offered slots. Collision leftovers stay inactive, queued offers recheck signaling state and obsolete receiver tracks leave the stable stream. Empty audio streams wait for an actual track before player attachment. Each remote member's mute/deafen/stage/block gates remain independent of other members joining.

Speaking bars and the green ring now render above camera/screenshare pixels. Separate mute and deafen glyphs appear on participant tiles and sidebar occupants, with matching active controls. The file viewer uses decoded video dimensions and reports unsupported/audio-only video decoding clearly. H.264/AAC MP4 and VP9/Opus WebM are checked; unsupported codecs still require conversion rather than a claimed universal decoder.

Schema 12, exact dependency pins, the startup/viewport controllers, existing preview/navigation, proprietary license and personal community setup remain intact. See [validation](VALIDATION.md), [notifications](PUSH_NOTIFICATIONS.md) and [voice deployment](VOICE_DEPLOYMENT.md).

# Nexus 2.31 · stable notices and live call previews

Toasts now use the shared visible viewport and fixed footer anchors instead of searching for gaps between scrolling controls. Message and dialog scrolling cannot move them to a different gap. Notices remain overlays, stack upward within a bounded height, retain dismiss gestures and stay above the active composer/call footer. Compact editors, horizontal tab rows and phone thumbnails hide scrollbar chrome while retaining scrolling; long history/settings/lists keep their scrollbars.

The desktop green return-to-call card is back above the local profile. Phones reserve a separate footer below the composer, with a compact layout for short screens. While still connected, a muted live screenshare or camera preview follows navigation across DM/server/home views. A next-preview action cycles available sources. Publication/track ending immediately removes the preview or selects a remaining source. Presence, label and layout updates retain its player. It reuses existing authorized call tracks and never creates extra capture, room access or audio playback.

The sidebar now reconciles content and local controls separately from the call player. Leaving a full call view releases only its old video elements, preserving call-owned streams. Schema 12, exact dependencies, startup/viewport controllers, account recovery, notification delivery, the proprietary license and personal community setup remain unchanged. See [validation](VALIDATION.md) for test and device limits.

# Nexus 2.30 · picker focus, emoji search and message alerts

GIF and emoji buttons preserve the current composer/search focus. Touch opening avoids automatic search/tab focus, and selecting or closing a searched picker returns directly to the composer. Emoji search covers all 1,175 unique existing symbols with names, categories, glyphs and common aliases; cached results are bounded without a network dependency. Both pickers fit the visible keyboard viewport with independent result scrolling and 16-pixel search fields. The viewport controller also repairs root-document panning without changing inner panel scroll or pinch zoom.

Notifications sends one confirmation after explicit activation while DND is off. The separate test button is removed. Focus on Nexus no longer drops all pushes for that device; unread DM/server delivery remains eligible while browsing elsewhere. An unfocused window, voice/history or dialog no longer marks incoming messages read. Realtime all/mentions metadata covers first DMs before workspace refresh. Mobile live alerts retain worker delivery if background enrollment is unavailable. Permission/account/disable races, DND, access, blocks, read state, encrypted transport and private generic payloads remain enforced.

Schema 12, dependency pins, startup cover, call strip, responsive call controls, personal setup and proprietary license are preserved. Physical Safari/Android keyboard compositor behavior and real provider/OS delivery remain device verification steps.

# Nexus 2.29 · call navigation without overlap

The green return-to-call panel now occupies one compact row below the main navigation. It no longer floats over messages, channel lists, the composer, media or forum boards. Both mobile drawers and desktop resize handles use the same content offset, including short viewports and keyboard-driven height changes. Long room/member names truncate visually while their complete return label remains accessible. The return and disconnect actions remain separate 44-pixel controls.

The strip collapses fully on the active call screen and after disconnecting. Its content is reconciled without replacing unchanged buttons. Existing calls, participant volume, responsive media controls, startup cover, attachment focus behavior, schema 12 and dependency pins are retained.

# Nexus 2.28 · call controls and attachment focus

Focus, fullscreen and participant options now share one responsive toolbar inside each call tile. Buttons have equal geometry, remain inside narrow thumbnails and retain their accessible labels. Audio-only members keep their options; local tiles keep their existing media actions. Live tile updates reconcile toolbar labels without replacing streams. Speaking indicators sit apart from that toolbar.

Phone call layouts give the media pane its own scroll area and keep the call controls in normal layout beneath it. Short screens no longer rely on a sticky footer that can cover participant buttons. Attachment +, menu and preview actions retain an active message editor. Upload completion no longer calls focus, preventing an unnecessary keyboard reopen or stealing focus from another input/conversation. The OS file picker can still hide its own keyboard.

The accepted startup cover, dependency graph, schema 12, Web Push, account recovery and personal community setup remain unchanged. See [validation](VALIDATION.md) and [mobile behavior](MOBILE_KEYBOARD.md).

# Nexus 2.27 · stable mobile entry, composer and gestures

Initial hydration stays behind one opaque dark cover until bounded font/artwork readiness and committed layout. Returning to a tab retains the interface. The document/app use a fixed dark canvas; layout and visual keyboard heights are clamped across out-of-order events. Send keeps the active input focused and does not asynchronously reopen a phone keyboard.

The + menu now offers Gallery, Audio and Files, with explicit photo/video camera actions on touch devices. Gallery clears capture hints and supports multiple selection. DM header spacing is enlarged; the GIF action loses its permanent rectangular border while keyboard focus remains available.

Avatar/home entrance fades are removed, repeated text-channel selection avoids remounting, and same-view updates reconcile DOM nodes. Animated source swaps decode before replacement and ignore stale requests. Gesture ownership, target priority and click suppression restore swipes over drawer entries as well as text, with native vertical scrolling/pinch zoom, multitouch cancellation and a Touch Events fallback.

The dependency graph, schema 12, Web Push, account recovery, proprietary license and all personal community setup files remain intact. See [mobile behavior](MOBILE_KEYBOARD.md) and [validation](VALIDATION.md) for tested behavior and physical-device limits.

# Nexus 2.26 · background system notifications

A root service worker and authenticated Web Push sender provide optional per-device system notifications for DMs, mentions and eligible server messages. The setting requests permission only from its explicit action, reports compatibility/connection state and offers a test. Closed-page workers show the official Nexus brand with generic text and open the accessible conversation. No application/private-data fetch cache is added.

The private signing identity is generated automatically and retained in SQLite. Additive schema 12 binds subscriptions to sessions and persists a bounded, coalescing outbox. Delivery rechecks access, blocks, DND, read state and device foreground activity; expired endpoints are removed, transport failures retry briefly, logout/reset revokes sessions and late bindings cannot cross accounts. HTTPS PUBLIC_ORIGIN is required; installed iPhone/iPad copies and browser/OS permission/background policy remain necessary.

The pinned web-push 3.6.7 sender supplies payload encryption and VAPID. Multer is updated to 2.5.0 and the locked qs dependency to 6.17.0 to address published denial-of-service advisories; the final npm audit reports no known production vulnerabilities at validation time. Node 26.12.1 / Node 24 support, account recovery, existing data, the proprietary license and all personal community setup files are preserved. See [notification setup](PUSH_NOTIFICATIONS.md) and [validation](VALIDATION.md).

# Nexus 2.25 · dark keyboard transitions and aligned composer

The initial document declares a dark color scheme and opaque canvas before loading external styles. Both root and body retain the current dark palette across the full layout viewport; viewport movement no longer exposes a transparent page background. A web app manifest supplies dark installed-window/splash defaults and the official 192/512-pixel icons. Runtime browser theme color follows the active dark palette.

A dedicated viewport controller uses one geometry snapshot per animation frame instead of switching between CSS viewport units and pixels based on input focus. It retains the reduced visible height after blur until the keyboard actually closes, handles panning/orientation/page restoration and invalid intermediate reads, and avoids reflowing the page to a pinch-zoomed viewport. Workspace, dialogs, account entry, artwork and mobile/tablet drawers share the visible rectangle. Notices are repositioned after committed geometry.

Composer text and attachment/GIF/emoji/send controls share one baseline. Controls are 40 × 40 pixels with centered 20-pixel icons; the input uses a 48-pixel minimum and 24-pixel line spacing. Mobile/short-screen padding overrides that pushed the attachment icon below the message line have been removed. Multiline messages keep controls aligned to the final line. Uploads, message actions, drafts and GIF search retain their existing behavior.

The physical Android/Edge keyboard compositor is not available in the desktop QA environment; the user's video was inspected and native-device confirmation remains necessary. Tests cover the focus/geometry race and browser-rendered layout rather than claiming an actual installed-phone recording. Dependencies, schema 11, account recovery and personal community setup are preserved.

# Nexus 2.24 · branded links and lighter animated media

Shared links include a 1200 × 630 Nexus card, official logo, PNG/touch icons, title and description through server-rendered Open Graph and social metadata. The canonical origin prefers the configured public HTTPS origin; a validated direct Host fallback supports ngrok. Query strings, recovery fragments and private community/user artwork are not part of the public preview. The image revision changes when the card's bytes change.

Animations now governs GIF playback across uploaded avatar/banner/server artwork, chat/forum/gallery attachments, composer previews, the in-app viewer and provider results. Reduced-motion media uses still sources, with deliberate hover/focus/press playback. Intersection, page visibility and inert dialogs stop unnecessary animation. Loaded local images are captured through a two-job queue and a bounded in-memory still cache; no original upload bytes are rewritten. Status/reaction reconciliation preserves the active still source and crop. The reduced-motion CSS also stops repeating animation cycles and avoids full-screen backdrop blur.

GIPHY results retain the provider's exact static-rendition URL. Validated still references survive message storage and reload. Older provider messages resolve a still through the browser's documented single-GIF API; no guessed provider URLs, server proxy or canvas copies of GIPHY assets are used. Unavailable stills have a static GIF placeholder and retain interaction playback.

Client JavaScript/CSS is precompressed once at startup with Brotli/gzip, negotiated per request with encoding-specific validators and Vary. Existing build namespaces, immutable caching and identity fallback remain available. Dependencies, database schema 11, recovery behavior, proprietary license and the personal community setup are preserved.

# Nexus 2.23 · contextual actions and recovery fallback

Shared right-click menus now cover server/discovery entries, channels, categories, DMs, messages, forum posts, attachments, own presence and editable artwork. Existing member/call-tile controls also expose username copy and direct voice calling. Menus use consistent 44-pixel rows, 20-pixel icons, keyboard navigation and touch holds that cancel during scrolling. Native editor/link/media-control menus remain available. Current targets and permissions are resolved again before action dispatch; existing destructive confirmations, spoiler rules and download permissions remain enforced.

Add email stays active without SMTP. A member can save a private unverified address using the current password, with a clear delivery warning. It cannot recover the account until the host configures delivery and the member verifies the address. When delivery is available, the saved address is prefilled for verification. Entering Sign in or recovery clears stale workspace reconnection notices.

Members who lose email and recovery codes have visible recovery help. After independently establishing ownership, the VPS operator can run the private recover-account launcher or npm command to issue a 15-minute single-use reset link. The link is saved in a restricted host file, not printed in server logs; only its hash/password binding is stored in schema 11. No website user or community moderator can issue one. Issuance leaves the account unchanged. Redemption revokes old sessions, links, codes and email recovery bindings while preserving the identity/history; the member enrolls fresh methods afterward.

All existing dependency pins, the proprietary license, personal community setup and website-only deployment remain unchanged. No standalone updater or native application project is added.

# Nexus 2.22 · sign-in and secure account recovery

Sign-in accepts an optional `@`, case differences and surrounding copied username whitespace, and its input accommodates a full 24-character username plus the prefix. Password bytes and existing salted scrypt hashes are unchanged. Malformed stored hashes fail with a normal authentication rejection instead of an exception or plaintext fallback.

Forgot password supports an explicitly verified email and saved private recovery codes. Settings → Account enrolls, changes/removes an email or replaces/downloads codes after current-password confirmation. SMTP uses a configured trusted HTTPS origin, mandatory TLS/certificate validation, bounded asynchronous delivery and redacted errors. Codes work without external mail. Tokens/codes are random, stored as hashes, purpose/account bound, and protected against replay, concurrent consumption and rate abuse. Existing users must enroll a method; username knowledge alone cannot reset an account.

Password reset changes the existing account's password, preserves conversations, revokes every session immediately, clears outstanding proofs/pending email changes and invalidates the full old recovery-code set. It asks the member to sign in and save new codes. Private email/code state is never added to public profiles/bootstrap responses. The database upgrades additively to schema 10.

Member context menus now use consistent header, icon, text, divider and close-button spacing. Recovery layouts remain scrollable on small screens without automatically focusing password fields. Nodemailer 10.2.1 is pinned with its MIT-0 notice; all existing dependency pins, the proprietary license and the community setup bundle are retained.

# Nexus 2.21 · automatic device access and participant audio

Separate microphone/camera Allow buttons and their action are removed. Joining voice, starting a camera and using an input chooser request access through the existing browser flow. Passive settings enumeration does not capture. Temporary input discovery requests are deduplicated, release their tracks, preserve account boundaries and report denial without retry loops. A website cannot grant its own browser/OS permissions or suppress a screen-share chooser.

Call participants have individual 0–200% listening volume, Mute for me and Reset. Settings belong to the listener account and remote user on the current device, so display-name/socket changes do not discard them. Writes are debounced and unchanged cleanup never rewrites preferences. Independent gain graphs feed existing audio elements, keeping selected-output routing and all mute/block/moderation gates. Processed tracks are released when peers leave; original received tracks are retained.

A right-click menu works on call tiles and profile/member rows. Message right-click uses the existing message actions while preserving native selected-text/input behavior. Tile options remain accessible by button on touch devices and with Shift+F10; long presses use the existing gesture setting. Profile/message/moderation actions reuse existing flows and permission checks.

The 2.20.2 refresh glyph, manual ZIP replacement, Node 26 support, repaired dependency lock, safe client-build refresh and complete Skypixel Framework recovery bundle remain. No standalone updater, native application trial, database reset or personal community auto-import is added.
