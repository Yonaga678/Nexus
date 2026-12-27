# Nexus

Nexus is a website for communities, direct messages and WebRTC calls. A single Bun process runs Fastify, Socket.IO and SQLite.

## Members and notifications · 2.66.4

The member panel follows the chat layout on the first visit to voice. Use **Toggle members** in voice to keep a separate choice. Returning from a voice room or the server overview restores the current member list.

Notifications float above the profile or call card and leave the channel list in place. On phones with the drawer closed, they appear above the message box or call controls. See the [verification report](docs/VALIDATION.md).

## Audio levels and message cooldowns · 2.66.1

**Capture Device** uses the Voice & video level meter for both preview and live controls. Messages sent from the picker use the same channel cooldown and account spam protection as the composer. The update requires no configuration changes. See the [2.66.1 verification report](docs/LAUNCH-REPORT-2.66.1.md).

## Capture devices and large communities · 2.66.0

In a call, choose **Share screen → Screen / Window** for the browser picker or **Capture Device** for an HDMI card. Select the video input and optional game audio, then preview and share. The share arrow opens the live capture controls. Your microphone and webcam keep their own controls.

The website keeps Bun 1.5.0, Fastify 5.12.10 and the existing SQLite schema. Nodemailer moves to 11.4.0. Large member panels load in batches of 80. The Web client uses a compact account directory and retains the original API response for other clients.

See [capture setup and volume controls](docs/VOICE_DEPLOYMENT.md), [release validation and limits](docs/LAUNCH-REPORT-2.66.0.md) and [upgrade instructions](#update-an-existing-installation).

## In-app notifications and small screens · 2.65.0

Feedback appears at the top center of the visible screen. Narrow screens leave space for the top bar. Swipe a notification sideways or select its close button to dismiss it. On a desktop, hovering over a notification or focusing its controls pauses its timer. When space is tight, menus and long messages can scroll.

The update keeps the existing Bun and Fastify setup, account preferences and database schema.

## Reliable artwork and server migration · 2.64.0

Install **Bun 1.5.0 or later** on the host. See [Start](#start) and [Update an existing installation](#update-an-existing-installation) before upgrading. Keep the existing private configuration and storage paths. This release uses schema 20.

A server owner’s local role icon is now retained during automatic cleanup and visible to members. Missing or damaged artwork falls back to a crown, a shield or initials. The editor keeps the saved selection during a temporary failure. A file already deleted by an older build needs to be uploaded again.

## Roomier expression browsing and shortcut search · 2.63.2

Open **Server settings → Emoji & stickers** with Manage server permission. Upload PNG, JPG, WebP or GIF, choose a name of 2–32 ASCII letters, numbers or underscores, and choose Emoji or Sticker. A server can keep 500 active emoji (up to 8 MiB each) and 200 active stickers (up to 32 MiB each). The adjustable server constants are at the top of `server/expressions.js`.

The composer smile button opens one picker with Emoji, Stickers and GIFs. Custom emoji and stickers from all servers you currently belong to work in DMs and other server conversations. Use the scrollable server icons to filter the picker; arrows, wheel navigation, touch scrolling and keyboard navigation reach additional servers. Built-in categories and Custom use a compact icon strip with arrows, wheel/touch scrolling and keyboard navigation. The current category stays named above the results. The taller picker uses available viewport height and prioritizes results when a touch keyboard reduces space. Recipients can see sent artwork without gaining access to its origin library. Emoji also work as reactions. Custom status has an independent native/custom emoji selector, including animated emoji. Selecting a sticker or GIF sends that item immediately in the active conversation/thread, preserving unfinished composer text and uploads. Emoji insert into the text as usual. The server still accepts up to four different stickers per message within its attachment and permission rules. GIPHY continues to use the configured browser-visible API key; built-in emoji are served locally. Removing an expression prevents new use while retaining its artwork in existing messages. A community ownership transfer also transfers its registered expression files.

Video attachments show a preview inside chat, media galleries and forum covers. Tap or click to open the existing large viewer. Only nearby previews read metadata and a frame, with three simultaneous preview loads. Originals remain unchanged: no server FFmpeg, conversion queue or thumbnail job is added. The redesigned viewer uses a native video element with themed play, pause, seek, volume and fullscreen controls. Click/tap the video, or use Space/Enter while it is focused, to play or pause. The file-kind icon, Download and Close use matching 44-pixel boxes. Header and media edges share equal insets; long filenames shorten visually while retaining their full title. Video volume and mute follow the account through navigation, reloads, offline sync and other signed-in tabs; notification sounds remain separate. Browser codecs determine playback support. Emoji, stickers and provider GIFs stay inline; documents and audio keep their download action. The compatibility player and its vendor/source bundles are removed. See [original playback behavior](docs/VIDEO_PLAYBACK.md).

Schema 20 adds a separate status emoji field after the existing expression migration. Startup performs the additive migration. This archive excludes `.env` and `data/`; keep your existing copies on the host. This update was developed and tested exclusively with disposable accounts and storage. Back up the installation and replace its release files as usual. Third-party emoji artwork is credited in `THIRD_PARTY_NOTICES.md` and the bundled license directory.

## Keyboard shortcuts and navigation

**Settings → Shortcuts** supports account-synced bindings for search, settings,
messages/servers, composer focus, emoji, pins, sidebars, channel navigation and
call controls. Select an action and press a modified chord; Backspace disables
it, Escape cancels, and each row or the whole list can restore defaults. `Mod`
means Control on Windows/Linux and Command on macOS. Bindings run while Nexus is
focused, respect composition and dialogs, and do not replace browser/OS reserved
shortcuts. Plain typing keys are not intercepted. Existing shortcut hints follow
custom assignments. Search this section by action name or assigned keys; the filter survives binding edits and preference refreshes. Clear it with its button or Escape. Recording help is expandable. Settings search also finds the section.

Selecting a channel, including a `#channel` mention, expands its collapsed
category and scrolls the channel into its own sidebar. Presence updates do not
continually move that scroll position.

## Startup resource controls

The Windows and shell launchers use Bun’s automatic memory management. The existing `NEXUS_HEAP_MB` setting is a profile hint. At 1024 MiB or below, the launcher uses `bun --smol` for more frequent garbage collection. Larger values use the standard profile. The automatic hint uses 60% of detected host memory, rounded down to 64 MiB steps and capped at 3072 MiB. Explicit values from 128 to 32768 remain valid. No RAM is reserved. For a strict memory limit use your host’s process controls.

The launchers retain `UV_THREADPOOL_SIZE` for compatible libraries and accept `NEXUS_CPU_PRIORITY` values `normal`, `above-normal` or `below-normal`. The operating system may refuse a priority change.

## Dark and Light appearance · 2.60.0

Open **Settings → Appearance** and choose **Dark mode** or **Light mode**. Dark is the default. Both modes use the original coral accent and work with the Nexus and Orbit layouts. The mode follows your account, including offline edits when the connection returns. Existing palette selections use Dark until you choose Light.

Conversation and collection headers keep their controls beside the title as the available panel width changes. Long names and topics shorten on screen. Open the channel title to read its full topic. Narrow DM headers keep additional actions in the conversation menu.

## Production performance and security · 2.59.0

Message history and member hydration now use indexed, batched reads. Password hashing is stronger and bounded, uploads reserve capacity before buffering, disk space is checked before accepting bytes, proxy trust is restricted to configured peers, and live reactions respect blocks in both directions. New hashes are versioned; existing passwords upgrade after a successful sign-in. Run `bun run preflight` before public deployment. See [the audit, measurements and deployment checklist](docs/PRODUCTION_AUDIT.md).

Before publishing, run `bun run preflight` with the production configuration. The previous performance measurements in [the production review](docs/PRODUCTION_AUDIT.md) refer to the runtime used for that release.

## Server overview alignment · 2.58.2

The live online/total member indicator now sits at the far right of the server identity row, aligned with the banner and channel grid. It wraps below the identity on narrow content panels while keeping its right alignment and existing accessible live count.

## Recreate a deleted community · 2.58.1

After deleting your prepared Skypixel Framework server, stop Nexus and run **setup-community.bat** or **setup-community.sh** again. The launchers explicitly enable recreation of a missing earlier import, building a fresh server with all 19 channels, 6 roles and 15 starting posts. Existing imported servers are never reset by this option. Direct Bun commands can opt in with `--recreate`; `--dry-run` previews the rebuild. A database snapshot precedes changes. Ordinary Nexus startup never recreates a deleted server. See [community setup](docs/COMMUNITY_SETUP.md).

## Skypixel Framework community setup · 2.58.0

The optional community setup now includes Windows and Linux/macOS launchers, 19 purposeful channels, 6 custom roles, 15 pinned guides, original gallery assets, forum covers and automatic member welcomes. Existing community IDs, conversations and custom edits are retained. Setup validates before applying, offers `--dry-run`, and creates a database snapshot before changes. Run it explicitly while Nexus is stopped; ordinary startup never provisions a personal community. See [community setup](docs/COMMUNITY_SETUP.md).

## Touch publishing and update announcements · 2.57.0

Explicit **Create post**, **Publish** and Send buttons now work independently of the device's Enter-key behavior. Phones/tablets keep multiline Enter input while forum posts, replies and media/file posts use the same authorized submission path as desktop. Existing posting, attachment, slowmode and account safeguards remain active.

View profile supports member actions by hold/right-click on its banner/identity. Read-only dialog headers support downward dismissal, including profiles, rules, topics, media viewers and update notes. Native scrolling, pinch, text selection and protected editing dialogs keep their existing behavior. Interactive summaries use touch-safe activation without the browser's default tap flash. Pointer capture is released before cleanup and sheet/player changes wait for the native release frame.

Rule/join readers place a compact official shield beside the server name in both desktop and phone identity rows. The server dropdown omits its separator when Leave server is the only visible action.

**Settings → Preferences → Updates → Update announcements** is on by default and searchable. An eligible current-version **What's new** dialog appears once; acknowledgment follows the account across devices and queued offline sync. It waits for active calls, uploads, drafts, open dialogs and focused editors. A stale tab cannot overwrite a newer acknowledgment. The new dialog and preference support all five existing interface languages. See [update announcements](docs/UPDATE_ANNOUNCEMENTS.md) and [validation](docs/VALIDATION.md).

Apply the complete archive, retain `.env`, `data/` and external paths, restart Nexus and reload clients. Schema 18, dependency pins, original-only media, Nexus/Orbit, five colors, production sounds and the original community setup bundle are retained.

## Normal-flow system channels and balanced sidebars · 2.56.1

**Server overview** and **Server rules** are the first two channel-style entries, outside all categories. Both scroll with the normal list and share its row geometry. Their order is fixed; they cannot be moved, categorized, edited or deleted. Neither appears in the server dropdown/context menu. Server rules opens the existing reader without replacing the active conversation or its history. Actual joins and missing last-channel history still open Overview; valid last channels remain restored.

Settings sidebars expand to 248–320 px and rules/join sidebars to 280–380 px when the viewport permits. Rules identity, description and section links share an inset; the document and heading align. The banner and heading share a 112 px minimum header rhythm. Phone drawers/outline and continuous short-screen scrolling remain available. Roomier dialog maxima are retained.

Visible call, screen-share, camera-inset and attachment-viewer videos request suppression of the browser's built-in Picture in picture UI. Nexus's own floating-call action and native-video fallback retain their existing behavior. Browsers/OS may override native-UI hints; no browser preferences are changed. See [installation and floating calls](docs/INSTALL_AND_FLOATING_CALL.md) and [validation](docs/VALIDATION.md).

Apply the full archive, preserve `.env`, `data/` and external data paths, restart Nexus and reload clients. Original-only file storage, schema 18, dependency pins, five colors, Nexus/Orbit, production sounds and the community setup bundle are unchanged.

## Fixed server overview, roomier settings and original uploads · 2.56.0

**Server overview** is the fixed first entry in each server's channel list, above every category, and remains visible when scrolling. It cannot be moved, categorized, edited or deleted. New joins open it. Returning to a server restores a valid last channel; missing or inaccessible history opens Overview. It is removed from the server dropdown.

Account, server and channel settings, Server rules and Before you join use wider, taller sidebar layouts when space permits. Phones and short windows retain contained drawers and scrolling. Appearance now offers **Original, Ocean, Violet, Forest and Graphite**, with Original first, and only **Nexus** and **Orbit**. Removed theme/color choices map to supported choices without clearing other preferences.

Uploads stay exactly as sent. The server stores original files on disk and only metadata/access records in SQLite. There is no FFmpeg dependency, conversion worker, historical scan, derivative generation or viewer readiness polling. Native browser decoding handles playback, with an original-download action where permitted when a codec is unavailable. Disk space, upload/download bandwidth and ordinary metadata writes still apply. See [original media behavior](docs/VIDEO_PLAYBACK.md).

Apply the complete archive, preserve `.env`, `data/` and any external data paths, restart Nexus and reload clients. Schema 18, dependency pins, production sounds and all original community setup assets are retained. Legacy conversion rows/caches are left untouched and inactive. See [validation](docs/VALIDATION.md).

## Language, time format and settings search · 2.55.0

**Settings → Preferences → Language & time** appears directly after **Notifications · Always on**. Choose English (default), Română, Magyar, Polski or 简体中文, with locally bundled flags. Message and administrative timestamps support 24-hour (default), 12-hour or the device's clock format. Both preferences follow the signed-in account, apply immediately and sync after an offline edit. Usernames, messages, server/channel names, rules and unsaved text retain their original content.

Account, server and channel settings share a search field in their navigation. Search English or the selected interface language, select a result to open its section and highlight the option. Server permission names are searchable individually. Phone settings expose the same search in the sections drawer. Search never changes a control, submits a form or discards unsaved edits.

Apply the full archive, keep `.env` and `data/`, restart Nexus and reload clients. Schema 18, dependency pins, original setup assets remain compatible. See [language and search](docs/LANGUAGE_AND_SETTINGS.md) and [validation](docs/VALIDATION.md).

## Background-call card visibility · 2.54.3

The green call card appears only while an active room/DM call is running outside its main call view. Opening or returning to that exact voice/call view hides the card completely, including the phone footer space. Navigating to text, discovery or another page shows the background call and its Return, floating-window and Disconnect actions. The same DM's text view remains a background-call view. Leaving the call removes the card everywhere.

Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. This patch restores the intended navigation visibility without changing call media, the floating-window implementation, production sounds, schema 18, dependencies or original community setup assets. See [validation](docs/VALIDATION.md).

## Cleaner settings and visible directory pictures · 2.54.2

Server pictures keep their full rounded-square artwork without a pale outline. Discovery cards retain only the dark backing where a picture crosses the banner; their member counts and arrows share a bottom baseline. Role rows use aligned order/Edit/Delete columns, including the special owner role. The server icon edit control stays inside the picture.

Blocked users and server moderation lists display the current profile picture with its saved crop. A scoped, authenticated directory image permits only that avatar: ordinary blocked profiles, banners and attachments remain hidden. Phone layouts keep directory avatars square instead of stretching them with the text column.

**Install Nexus** lives in the top navigation on every device before installation, using the native prompt or platform guidance. Account has no duplicate Nexus app section. **Open floating call** has one entry in the green call card, including while viewing the connected room. The normal voice control row keeps microphone, speaker, camera, screen and leave actions. The green card skips its extra video preview while the main call view is open.

Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. Schema 18, dependency pins, original setup assets and production audio are retained. New acoustic samples are auditioned separately until selected. See [validation](docs/VALIDATION.md).

## Symmetric picture frames and clear presence · 2.54.1

User, server and Welcome pictures share the same rounded-square shape. Presence uses a 2 px dark separator, a 3 px colored ring (4 px on large profile pictures) and a 1 px dark outer edge. Native outer spreads follow the exact picture corners, including when the picture itself matches the status color. Discovery cards regain a visible external frame without shrinking the artwork. Welcome and ordinary message pictures share their desktop/phone footprint and text column.

Status-menu indicators are square, with enough internal clearance to show every edge of the 3 px stroke. Presence colors remain independent of the chosen accent palette. Picture shape, separator and frame thickness are configurable near the top of `public/styles.css`.

Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. No database, permission, dependency or audio change is required. See [validation](docs/VALIDATION.md).

## Install Nexus and keep calls nearby · 2.54.0

Nexus exposes **Install Nexus** when the browser offers installation and keeps an installation entry in **Settings → Account**. The existing root manifest now explicitly prefers the website app. A shared service worker registers independently of notification permission, with no private offline cache. Installed/standalone windows hide repeated promotion. Safari/iOS and browsers without a prompt receive their normal Add to Dock/Add to Home Screen guidance. Public deployment needs HTTPS; the browser controls its address-bar promotion and final installation.

Connected calls gain **Open floating call** in their normal controls and return-to-call strip. Supporting browsers use a native always-on-top document window with the current screen/camera preview, Next, microphone, deafen, Return and Leave call controls. It follows the account’s palette/theme and supports voice-only calls. Native media-session actions enable automatic opening when leaving the tab where the browser grants it; returning closes an automatically opened view. A manual control remains available.

A browser with video-only picture-in-picture receives a muted live-video preview when a source exists; an unsupported browser retains its ordinary call view. Preview tracks are borrowed, never recaptured or stopped by the pop-out, and call audio keeps its existing output/volume route. Leaving the call, signing out, changing account or closing the source page releases the view. Closing only the pop-out preserves the call.

Apply the complete archive, preserve `.env` and `data/`, restart Nexus and reload clients. Database schema 18, dependency pins, original community setup files and production sound source are retained. See [installation and floating calls](docs/INSTALL_AND_FLOATING_CALL.md) and [validation](docs/VALIDATION.md).

## Welcome artwork and presence clarity · 2.53.0

**Server settings → General → Welcome icon** now supports **Upload custom icon** and **Adjust icon** through the existing image-positioning editor. PNG, JPEG, WebP and animated GIF images retain their original bytes; the saved crop follows the icon into new welcome events. The bundled grid, normal Save changes flow and protected drafts remain available. Only managers can assign an image uploaded for that same server.

The Server icon choice uses the server’s current picture, including legacy welcome events whose old image snapshot is missing. Managed image poster failures no longer replace valid server artwork with initials. Every real leave/rejoin creates another welcome when enabled and visible; repeated requests while already a member remain idempotent, and the account join limit still applies.

User presence uses a constant-width outline separated from the complete profile picture by a small gap. Server pictures fill their frame without a presence gap, with larger sidebar, discovery, overview and editor sizes across all four themes. Custom welcome images remain retained while referenced by settings or historical events and are safely cleared when the uploader deletes their account.

Apply the complete archive, preserve `.env` and persistent storage, restart Nexus and reload clients. The additive schema-18 crop column preserves existing records. Dependency pins, restored rule-dialog proportions, original community setup assets and production sounds are retained. New sound samples are auditioned separately pending selection. See [validation](docs/VALIDATION.md).

## Consistent welcome icon picker · 2.52.2

**Server settings → General → Welcome icon** now uses the same icon grid, touch-sized controls and selected state as role/channel icon pickers. Nexus and the actual server picture appear alongside the bundled glyphs. Labels are available on hover and to assistive technology; keyboard and touch selection use the existing icon-choice behavior.

The choice stays in the current server-settings draft when switching sections and is saved with **Save changes**. The server-picture tile follows artwork adjustments. Welcome events retain their existing icon snapshots and mention behavior. Apply the complete archive, preserve `.env` and storage, restart Nexus and reload clients. See [validation](docs/VALIDATION.md).

## Familiar rule dialogs · 2.52.1

**Server rules** and **Before you join** return to their earlier, taller proportions: a 1080 px by 780 px maximum dialog and a 260 px sidebar. Every rulebook, including an empty one, uses the same stable reader height within the available viewport. The short, extra-wide preview is removed.

The single X close control, responsive mobile reading, scoped section links, written-rule acknowledgment, real welcome mentions, configurable welcome icons, avatar coverage and gesture fixes are retained. No backend behavior, database schema or sound changes are introduced by this update. Apply the full archive, preserve `.env` and storage, restart Nexus and reload clients. See [validation](docs/VALIDATION.md).

## Responsive rules and welcome polish · 2.52.0

- **Server rules** has a wider reading surface and a single X close control. The section outline and server information scroll together in the desktop sidebar. Short rulebooks and empty communities use a smaller, content-sized dialog.
- Phones keep community details and the outline in a disclosure inside the reader. Landscape and keyboard-sized viewports use one continuous scroll surface. Section links close the mobile outline and scroll only the rule reader. Written rules still require reaching the end and checking acceptance before joining; an empty rulebook has no artificial consent step.
- Automatic welcomes create a real unread mention for the joined member, including live/background notification eligibility, while normal self-authored messages remain silent. Existing notification permission, Do not disturb, read, block and access gates remain enforced.
- **Server settings → General → Welcome icon** chooses Nexus, the server picture or one of eight local glyphs. New welcome posts retain the chosen icon as an event snapshot. Only server managers may change the choice.
- User/server artwork covers its frame consistently, with an opaque backing for transparent pixels and a presence outline meeting the picture. Failed server artwork restores safe initials.
- Reply swipes also work over inline mentions and author controls. A new deliberate touch is accepted immediately after a gesture. The notification overlay can be dismissed independently of an open dialog.

Apply the complete archive, preserve `.env` and persistent storage, restart the backend and reload clients. The additive schema-17 migration preserves existing records. Dependency pins and current production sounds are retained; replacement audio is being auditioned separately. See [validation](docs/VALIDATION.md).

## Message and reaction polish · 2.51.0

- **Dusk** uses one ordered transcript, aligned message columns, even reaction controls and a quiet segmented section switcher. The separate rounded message cards and floating composer are replaced by consistent shared surfaces. Nexus, Orbit and Mono retain their existing theme geometry.
- `#channel` links fit the normal text line height, including multiline messages. Author metadata aligns on a common baseline; reaction emoji/count cells have consistent geometry.
- **Channel topic** is a compact, content-sized reader with a small channel label. Short topics no longer create a large empty window. Long Markdown topics keep their own bounded scroll area.
- Right-click a reaction emoji, press and hold on touch, or use **View reactions** in message options. The read-only people dialog switches emoji, pages 30 identities at a time and opens a selected profile. Viewing requires message/history access, while changing a reaction retains the separate Add reactions permission. Private conversations and both directions of a block remain protected.
- Live people updates coalesce while the dialog is open; closing, changing account or selecting another emoji invalidates stale responses. Errors pause automatic requests until an explicit retry. Touch-hold release clicks cannot accidentally activate a person underneath the newly opened dialog.

The existing production sounds remain in this archive while new sound designs are being auditioned separately. Apply the full update, preserve `.env` and storage, restart Nexus and reload clients. Schema 16 and dependency pins are unchanged. See [validation](docs/VALIDATION.md).

## Overview and theme polish · 2.50.0

- **Server overview** has a compact **Members** indicator, retaining its live online/total ratio. The explanation is available on hover and to assistive technology. Verified official server badges appear beside the server name, using the same badge renderer as discovery cards.
- The editable profile preview, View profile and the DM profile sidebar share one content-sized custom-status speech bubble beside the avatar. Long status text wraps; clearing it hides the bubble. Live presence updates do not overwrite an unsaved profile preview.
- **Nexus** and **Orbit** retain their original theme geometry. **Dusk** becomes a conversation lounge with message cards, capsule navigation and a rounded composer. **Mono** becomes an angular workbench with a vertical desktop navigation rail, ruled sections and an accent edge. Phones retain horizontal navigation. Theme thumbnails reflect these differences; existing colors remain independent and account-synced.
- Sidebar dragging now measures the pointer's movement from the starting width, avoiding jumps from panel gaps or the Mono rail. Keyboard resizing and existing saved widths remain available.

Apply the complete update, preserve `.env` and persistent storage, restart the backend and reload clients. No dependency or database schema change is required from 2.49. See [validation](docs/VALIDATION.md).

## Community customization · 2.49.0

- Categories have a visible **+** and permission-aware right-click creation, edit, move and confirmed delete actions. Right-click the empty channel list to create channels or categories.
- Press a channel name/topic to open its complete safe Markdown document. Topic editors are multiline/resizable and allow 8,000 characters. Authorized `#channel` references work in server messages, topics, descriptions, rules and welcome posts; composing offers channel suggestions.
- **Server settings → General** can send a customized automatic welcome to an optional public text channel. The member's name opens their profile. Repeated joins and bursts are bounded independently from chat.
- Joining shows server identity beside a scrollable rulebook. Read to the end, check agreement, then join. Both invitation and public joins validate the accepted current rules on the backend.
- **Appearance** adds four original interface themes, independently from the sixteen existing colors. **Preferences → Content & motion → Show scrollbars** controls visibility while scrolling remains available. These choices sync with the account.
- The actual owner can customize their reserved role name, color and icon. The role remains unassignable. The ownership-transfer card is contained and aligned on small screens.
- Blocked users and bans/mutes have name/`@username` search and bounded pages. Account settings includes an optional **Support Nexus** donation link.
- Voice & video starts its selected-input meter when opened without a Test microphone button. Preferences removes duplicate Sounds/Test sound and Touch gestures/Always on blocks; fixed sound/gesture behavior and notification connection details remain.

See [community customization](docs/COMMUNITY_CUSTOMIZATION.md) and [validation](docs/VALIDATION.md). This complete update preserves existing configuration and data; restart the backend and reload clients after replacement.

## Communication settings · 2.48.0

- Voice & video detects device changes automatically. Local input/output meters show the selected microphone and Nexus call/speaker-test signal. Opening the device pane requests microphone access when needed; it records and uploads nothing. Test-only capture is stopped when leaving the pane or hiding the page. A stream already owned by a call is never stopped by the settings meter. The output meter measures Nexus audio, not other applications or the operating-system mix.
- Camera and screen video bitrate targets now include 60, 80 and 100 Mbps, alongside Automatic. These are upper targets per remote viewer; hardware, browser negotiation and available bandwidth still determine actual delivery. Automatic remains the default.
- Sounds stay enabled at 100% and touch gestures stay enabled. Notifications stay enabled in Nexus; **Allow system notifications** grants the browser/OS permission when required. There are no sound/gesture/notification off switches or volume slider. Do not disturb still pauses alerts. Browser permissions, system Focus and battery restrictions remain authoritative.
- Preferences provides synced controls for received typing indicators, sharing typing activity, message times, spell checking, default upload spoilers, animation and media/forum layouts. The server also respects a disabled typing-sharing preference.
- **Your profile → Custom status** edits or clears the same account status as the presence menu. The profile preview updates beside the avatar; changes are saved together with the profile and survive section switches.
- Server settings includes 47 enforced capabilities and a permission search. **Members** searches display names and permanent usernames with or without `@`; only 20 matches are mounted per page. Pending role assignments survive switching the selected member.
- **Server overview** shows online / total members, updated in place as members connect or disconnect. Other lists retain their existing labels.
- Channel cooldown replaces the composer keyboard hint while active, including a compact label on phones. The server supplies the remaining time; the normal hint returns on expiry. The linked creator account and permitted roles bypass only this channel delay. A matching display name grants nothing.
- Account-wide message burst, per-minute and repeated-text safeguards cover all DMs and servers, including creator accounts. Channel send times persist across restarts and cannot be reset by deleting a message.

Device thresholds are in `public/media-diagnostics.js` and quality targets in `public/media-devices.js`. Account defaults are in `public/preferences.js` and `server/preferences.js`; search page size is in `public/member-settings.js`. Spam thresholds are in `server/message-policy.js` and `server/config.js`. See [permissions](docs/PERMISSIONS.md) for the complete capability registry.

## Start

Install [Bun](https://bun.sh/) 1.5.0 or later and reopen the terminal. Confirm `bun --version`. Extract the complete ZIP. Run `start.bat` on Windows or `bash start.sh` on Linux or macOS. The launcher checks the release, installs missing dependencies from `bun.lock` and prints the URL, version, installation folder and storage paths. The default local address is http://localhost:3000.

For a new deployment, use `.env.example` as a reference. Bun reads the local `.env` automatically. Keep the existing file when upgrading. A service must use the Bun executable and the correct project working directory. See [VPS deployment](deploy/README.md).

For development run `bun install --frozen-lockfile` then `bun run dev`. Use `bun run check` and `bun run test`. For a packaged service run `bun install --frozen-lockfile --production --ignore-scripts` and `bun start`. Updates require a process restart.

## Editing dialogs and message input

Editing dialogs stay open after outside clicks or sheet gestures. Explicit closing asks you to save, keep editing or discard an unsaved draft. Active saves/uploads cannot be dismissed accidentally, and incoming calls wait for an editing dialog to close. Read-only profile, image, rulebook and search views can still close with an outside click.

On phones and tablets, Enter adds a new line and the Send button sends the message. Desktop keeps Enter to send and Shift + Enter for a new line; IME composition never sends a message. A hidden measurement field sizes the composer without temporarily shrinking the visible editor. The typing indicator stays on the left under the attachment control, while desktop keyboard hints remain visible on the right under the send controls. They appear together. Narrow desktop windows use two fixed footer rows to avoid overlap; phones keep Enter for a new line. The reserved footer height keeps the chat stable when typing starts or ends.

## Previous DM contacts

The empty **New message** search lists only unblocked people with whom you have exchanged a DM message, most recent first. Empty DMs, shared servers and username searches do not add contacts. Text, attachments and GIF messages all count. Lists load in pages; **Show more conversations** keeps older contacts available without listing the whole community. Search at least two characters of a username, with or without `@`, to find other users.

Contact identities and the last interaction time are retained separately when a DM is deleted. The messages and files are still removed for both participants; this feature does not recover them. Account deletion removes its contact records, and either direction of a block hides the person. Existing retained DM messages are imported once during the additive migration. Conversations completely deleted before this version cannot be inferred or restored from shared server membership.

The page size is configurable through `dmContactsPageSize` in `server/config.js`.

## Custom status

Use **Settings → Your profile → Custom status**, or click your avatar/name beside the bottom-left controls and choose **Set a custom status**. Write up to 128 characters and select **Save**. The message appears in server member lists, DMs and beside your profile picture. It is stored with your account and updates on your other devices and for connected members. In View profile and the DM profile sidebar, a compact speech bubble sits beside the avatar with both vertically centred. Short text uses only the space it needs; longer text wraps within the profile on phones, tablets and desktop. Presence (Online, Away, Do not disturb or Invisible) remains separate. Save an empty message or select **Reset** to remove the custom status.

Existing accounts receive an empty custom status through an additive database migration; accounts, messages and uploads are retained. Custom status is plain text, supports emoji, and uses the existing authenticated profile endpoint, request protection and block rules. Changes are limited to ten per minute per account. Server limits are in `server/config.js`; browser fallbacks are in `public/config.js`.

## Update an existing installation

1. Stop the existing Nexus terminal or VPS service. Back up your `.env`, database, uploads and any personal `setup/` edits.
2. Extract the ZIP and copy the **contents of its Nexus folder** over your existing installation, replacing the application files. Copy `package.json`, `bun.lock`, `bunfig.toml` and `release.json` together with the complete `public/`, `server/` and `scripts/` folders.
3. Keep your existing `.env`, `data/` and any externally configured storage. The ZIP does not contain or reset these private files. Retain your personal `setup/` files if you have customized them.
4. If migrating an existing service, switch its executable to Bun and install the new dependencies in the application folder. The old `package-lock.json` and `scripts/require-node.js` are no longer used.
5. Start that same installation with `start.bat` or `bash start.sh`, or restart its service. The launcher installs missing/mismatched dependencies when needed.
6. Reload the website once. Settings → Account should show **Nexus 2.66.4**.

No separate update command or installer is required. An overlay copy can leave retired files from earlier packages on disk. If present from an older release, you can remove `update.bat`, `update.sh`, `scripts/update.js` and `test/update.test.js` once; the current website does not load or require them. Use the current ZIP as the application-file inventory and preserve your private configuration/storage when removing older application files.

The website subsequently checks for new server builds when reconnecting, returning to a tab and once per minute. It refreshes automatically when the page is visible and no call, modal, message send, pending upload, focused editor or unsent draft is active. Otherwise a Reload notice lets you choose when to refresh. Active calls and unsaved work require confirmation. Pages from older releases need the first manual reload after installing this version.

A download cannot replace another machine's running process. Update the folder actually used by the VPS service or tunnel; starting another extracted copy creates a separate installation.

## Mobile keyboard and installed website

The page starts behind one opaque dark cover while its first interface, font and essential artwork settle. Returning to a tab keeps the current interface mounted. A fixed dark document canvas and shared viewport controller handle keyboard sizing, including out-of-order visual/layout resize events. Sending from the active composer retains focus instead of closing and reopening the keyboard. Phone DM headers have a clear avatar/name gap; the GIF action has no permanent border. The + menu offers Gallery, Files and Audio, plus explicit camera actions on touch devices. See [mobile interaction and keyboard behavior](docs/MOBILE_KEYBOARD.md).

Call tiles keep focus, fullscreen and member options in one responsive action row. On phones, the media pane scrolls separately from the call controls, including short landscape layouts. Attachment menus and preview actions preserve an active editor; completed uploads never force keyboard focus. The first-load screen is retained.

Existing Edge installations can retain old installation metadata. After copying the full update and restarting Nexus, close and reopen the installed website. If the installed copy still uses its previous background/icon metadata, remove that installed shortcut and install it again from the updated website. Removing the shortcut is not a Nexus account-deletion action; this update does not require removing the account or server data.

## Background notifications

Nexus 2.26 adds standards-based Web Push for DMs, mentions and eligible server messages. Notifications can arrive while the page is closed or the device is locked, subject to browser/OS support and permissions. Set `PUBLIC_ORIGIN` to the stable public HTTPS origin and restart Nexus, then enable **Settings → Preferences → Notifications** on each device. Activation automatically requests one confirmation notification while Do not disturb is off. There is no separate test button. The private signing identity is generated automatically in the database; no Apple developer, Firebase project or copied VAPID key is required.

On iPhone/iPad, use a supported OS/browser to add Nexus to Home Screen, open that installed copy and enable notifications from its settings. On supported Android and desktop browsers, grant website notifications and allow the browser/app to run in the background. Installation alone does not grant permission. Focus, battery restrictions, force-stop and browser shutdown policies can prevent or delay delivery.

Alerts use the official Nexus logo and identify the sender, DM or server/channel, with a bounded message or attachment preview. Spoiler contents remain hidden; the operating system controls lock-screen presentation. Clicking opens the authorized conversation. DND, blocks, access, read state and a focused device are checked before sending. Signing out or resetting the password revokes that session's background subscriptions. See [push setup and limits](docs/PUSH_NOTIFICATIONS.md).

## Link previews and lighter motion

Shared links now include the official Nexus logo, a 1200 × 630 card and server-rendered Open Graph/social metadata. Keep `PUBLIC_ORIGIN` set to the current public HTTPS origin, including the current ngrok address when tunneling. Without it, preview metadata uses a validated direct Host header; forwarded hosts, invitation parameters and recovery fragments are never published in the card.

Settings → Preferences → Animations now controls animated images as well as interface transitions. When off, GIFs display still frames and play during hover, keyboard focus or press. Offscreen/background media and content behind dialogs pause too. The operating system's reduced-motion preference is respected. JavaScript/CSS transfer supports Brotli and gzip without new dependencies. See [performance and link previews](docs/PERFORMANCE_AND_LINKS.md) for operation and limits.

## Video playback and navigation

Videos, images, audio and documents are stored and served as uploaded, without conversion or recompression. Playback uses the original file and the browser's supported codecs; downloads retain the original bytes and the existing permission checks. SQLite stores metadata, not video/image contents. No extra host media tools are required. See [original file playback](docs/VIDEO_PLAYBACK.md).

In the image viewer, use the mouse wheel to zoom around the cursor and drag an enlarged image with the primary mouse button. Fit restores the centered view; native touch scrolling/pinch and media navigation remain available. The video viewer retains native playback controls in short landscape screens. Live camera dimensions update when capture rotates, without reopening devices. Last server channels, DM and section are retained separately for each account in the browser, including a new tab or installed-site launch on the same origin. Restoring a voice/stage page never automatically joins its call. This history is local to each browser/device and does not transfer to a different origin or account.

## Sign-in and account recovery

Sign in with the permanent username, with or without `@`; capitalization and surrounding copied whitespace are handled. Display names are not login identifiers. Passwords remain case-sensitive and are never trimmed or Unicode-normalized. Existing password hashes are retained.

**Forgot password?** supports a previously verified recovery email or a saved private recovery code. While signed in, open **Settings → Account → Account recovery** and add/verify an email, generate/download recovery codes, or both. Adding, removing or replacing recovery methods requires the current password. Recovery codes work without SMTP. Add email remains usable when delivery is disabled: it saves a private unverified address and clearly explains that verification is still required. Once delivery is enabled, choose Verify email and confirm it from the inbox.

For email delivery, configure `PUBLIC_ORIGIN` and the `MAIL_*` values in your private `.env`, then restart Nexus. Use your provider's SMTP credentials and approved sender. See [account recovery setup](docs/ACCOUNT_RECOVERY.md) for exact steps. The ZIP contains no provider credentials and does not send mail until configured.

Existing accounts do not gain a verified email or recovery codes automatically. If a member loses both methods, Forgot password → I cannot access either method explains host-assisted recovery. The operator of the VPS must independently verify ownership, then run `recover-account.bat`, `bash recover-account.sh` or `bun run recover:account` in the private host terminal. The tool issues a private 15-minute single-use link; it does not immediately change the account. It is unavailable to website users and community moderators. Knowing a username alone is insufficient. See the recovery guide for identity checks and private-file handling; never reset the database to recover an account.

## Functionality

- Real accounts, permanent usernames, editable profiles, positioned avatar/banner uploads, presence rings and badges.
- Private verified recovery email, downloadable recovery codes and single-use password resets that revoke existing sessions.
- DMs, public server discovery, roles/permissions, categories and text, announcement, forum, media, voice and stage channels.
- Markdown, mentions, replies, grouping, typing names, unread markers, search, reactions, persistent pins and spoilers.
- Optional per-device system notifications with background Web Push, branded alerts and conversation links.
- Up to 5 GiB per file, resumable uploads, previews, clipboard images, galleries and authorized in-app media viewing.
- Blocking, timed mutes, kick/ban, voice disconnection, server/account deletion and administrative activity.
- Independent microphone/camera/screen/presentation-audio senders, speaking indicators, mute/deafen and incoming calls.
- Per-person listening volume from 0–200%, local mute/reset, plus right-click/long-press menus for members, DMs, servers, channels, categories, messages, forum posts, attachments and editable artwork. Keyboard users can open menus with Shift+F10 and navigate their actions with arrows.
- Attached microphone/speaker/camera selectors and a screen quality/audio menu, plus Settings → Voice & video, local hardware choices and a speaker test.
- Camera/screen targets through 4K, 15–60 FPS and encoding ceilings through 100 Mbps; actual capture/network quality can be lower.
- Responsive layouts, resizable panels, a one-row local profile, sidebar navigation for account/server/channel settings, gestures, themed dropdowns, five dark color palettes and the Nexus/Orbit interface themes.

Microphone/camera permission is requested through normal call and device-selection actions, without separate Allow buttons. Opening Settings alone does not start capture. Temporary device-name discovery releases its tracks; browser/OS consent still controls access and cannot be forced by a website. Per-person volume and local mute are saved for your account on this device and apply to every connection from that user. The selected speaker, deafen, blocks and server restrictions remain authoritative for playback.

Device APIs control microphone, camera and output availability. Unsupported speaker routing is explained in the UI and uses system sound settings. General notification sounds retain their system output. Real-network calls need HTTPS and an appropriate TURN relay; see [voice deployment](docs/VOICE_DEPLOYMENT.md).

## Participant volume and call cards

Volume reductions use the existing received stream and player when the browser supports native element volume. Devices with fixed element volume use an independent gain path; amplification above 100% also uses that path. A private muted raw-stream player keeps the WebRTC receive path active while processed audio plays through the selected speaker. Amplification waits for this input to play; interrupted processing or a refused processed output falls back to native 100% playback with an explanation, while preserving the requested boost for a later user-action retry. Fixed-volume reductions stay silent until their exact lower volume can be applied. Reset restores 100%, clears only that person's local mute and returns playback to the original received stream immediately, including when a processing context is interrupted. The slider thumb, percentage and accessibility value update together. It does not override deafen, blocks, moderation or the selected output.

Each participant has one stable call card. Screen sharing replaces its main camera/avatar view; a simultaneously enabled camera appears inside that same card as a button. Select this smaller picture to swap camera and screen between the large view and inset. Grid, focus and fullscreen retain the participant card and existing main video element. Camera/screen capture and network tracks remain independent. Outside the voice page, one muted preview rotates screen presenters every eight seconds in shuffled rounds; Next preview still allows manual selection.

## Screen sharing with audio

Open the arrow beside Share screen, or Settings → Voice & video, and leave **Share screen audio** enabled. Start sharing and select **Share audio** in the browser picker when offered. For a video, sharing its browser tab avoids recapturing call output. Screen/window/system audio availability depends on the browser and operating system; a source may provide video only. The screen menu reports the actual audio state.

Presentation sound uses its own track and remains audible when the presenter mutes their microphone. Member options offer independent Voice volume and Screen share volume controls from 0–200% where Web Audio is available. Mute for me, selected speakers, local deafen and blocks still apply to both. Reset both restores their live sliders and playback to 100%. Existing saved shared levels migrate to both sources. The screen-audio choice can mute/resume already captured audio live. If the browser did not grant an audio track, stop and share again with an audio-capable source; the setting cannot create or grant one. Stopping screen sharing releases both presentation tracks. Reload all participants after updating so both ends support the new optional audio slot.

## Voice state synchronization

Live room updates are retained if an older workspace request completes later. The join acknowledgement supplies the current authorized participant list before initial peer offers, and completed workspace refreshes reconcile existing audio immediately. Empty rooms, mute/deafen, blocks and stage restrictions remain authoritative; account-specific volume/input choices are not reset. After updating the server, every participant should leave the call, reload Nexus to 2.48.0 and join again so old running clients do not retain the previous synchronization code. See [voice deployment and verification](docs/VOICE_DEPLOYMENT.md).

## Skypixel Framework recovery

**setup-community.bat** and **setup-community.sh**, their importer and the complete editable `setup/` bundle remain included. Run the script against your real installation while Nexus is stopped. It imports the prepared personal server for the verified creator account, including artwork, rules, roles and channels. Normal startup never automatically imports personal content.

See [community setup](docs/COMMUNITY_SETUP.md) and [creator identity](docs/CREATOR_SETUP.md). No account database, password or claim token is shipped.

## Files and verification

| Path | Purpose |
| --- | --- |
| `public/` | Website modules, styles, font, icons and local GIFs |
| `server/`, `server.js` | API, database, permissions, storage and signaling |
| `scripts/` | Release checks, runtime diagnostics, host-only account recovery and community importer |
| `recover-account.bat`, `recover-account.sh` | Host-assisted recovery after independently verifying ownership |
| `setup/`, `setup-community.bat`, `setup-community.sh` | Personal community recovery |
| `deploy/` | HTTPS proxy and systemd examples |
| `test/` | Disposable product regression tests |
| `docs/` | Current setup, feature, security and validation guides |
| `release.json` | Fingerprints for a consistent release |
| `licenses/`, `LICENSE.txt` | Required license material |

Private `.env`, `data/`, backups, installed dependencies, native app projects and historical databases are excluded from the ZIP. The database uses schema 20; existing account IDs, password hashes, servers and messages are retained.

Use `bun run check` and `bun run test`. See [changes](docs/CHANGES.md), [coverage](docs/FEATURE_STATUS.md), [validation](docs/VALIDATION.md), [permissions](docs/PERMISSIONS.md), [context menus](docs/CONTEXT_MENUS.md), [GIF search](docs/GIF_SEARCH.md), [security](docs/SECURITY.md) and [VPS deployment](deploy/README.md).

The original proprietary `LICENSE.txt` and required library/icon/font notices remain intact. Browser-delivered source and viewable images cannot be made uncopyable through DevTools restrictions; secrets and database access stay on the backend.

## Settings navigation

Account and server settings use a persistent left sidebar. On phone-sized screens, the section button opens the same navigation as a drawer; selecting a section returns to the full-width form. Escape closes the drawer first. Up/Down, Home and End move through sections; Enter or Space opens the focused section.

Channel settings group General, Permissions and Messages (or Voice & video) in the same layout. All channel fields stay in one form across these sections. Required-field validation reveals the relevant section before focusing a missing value. Existing save/discard confirmations and account/server drafts remain in place.

The sidebar and content scroll independently. Dialog margins respect browser-provided safe areas around screen cutouts and home indicators. Geometry is configured with the settings variables at the top of `public/styles.css`; its phone breakpoint matches `CONFIG.mobileBreakpoint` in `public/config.js`.
