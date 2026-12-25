# Community customization

## Channels and categories

Right-click a category, use Shift+F10 on a focused category control, or use its touch context menu to create a channel there, edit the category, move it or delete it. Deleting a category requires confirmation and keeps its channels outside categories. The visible plus beside a category creates a channel in that category. Right-click the empty channel-list surface to create a channel or category. Each action requires its existing server capability; ordinary members do not gain management actions.

Select the channel name or topic in the conversation header to read the complete topic, including on phones. Create/Edit channel uses a vertically resizable multiline topic field, limited to 8,000 characters. Messages, topics, server descriptions, rules and welcome posts share the safe Markdown renderer. It supports headings, emphasis, lists, quotes, code, emoji shortcodes and HTTP(S) links. It escapes raw HTML and does not load executable embeds or arbitrary Markdown plugins.

In server text, write `#general` or choose an authorized channel suggestion while composing. Channels with decorated/spaced names also have normalized aliases, such as `#announcements` or `#project-chat`. The copied reference `<#channel-id>` remains stable after renaming. Ambiguous aliases remain text; inaccessible channels cannot become links. Code and escaped references stay literal. Selecting a channel reference opens that channel; a voice/stage destination retains the normal explicit join flow. Unsaved editing dialogs are protected from navigation.

## Welcome messages

Open **Server settings → General → Member welcome messages**. Choose an optional public text channel and save a template. **Disabled** sends no automatic welcome. The newcomer must be able to view the chosen channel. Private channels and voice/stage/forum/media destinations cannot be selected. Making the selected channel private, changing its type or deleting it clears the target.

Use `{user}`, `{server}` and `{memberCount}` in a template of up to 2,000 characters. `{user}` mentions the new member and renders their display name as a profile link. The automatic event counts as unread/incoming for that member, including live and push mention alerts subject to normal device permissions, DND and read/access gates. Ordinary self-authored messages do not alert their author. Safe Markdown and channel references work in the post. Nexus marks it as an automatic welcome; a client cannot forge that marker, and the joined member cannot edit/delete it as an ordinary self-authored message. Message moderators may delete it.

Choose **Welcome icon** from the same grid style used for roles/channels. Its 24 presets include Nexus, the actual server picture, bundled glyphs, Community and Rocket. **Upload custom icon** opens the same square positioning editor used for roles; **Adjust icon** reopens the saved custom image. PNG, JPEG, WebP and GIF are supported. The crop is numeric presentation metadata, so original bytes and GIF frames remain intact. Cancelling the editor preserves the previous selection. Keyboard/touch selection and custom positioning retain the draft when switching sections; **Save changes** persists it.

The Server icon option follows the current server picture and crop, including old welcome events with missing/stale image snapshots. Custom image events retain their own image and crop. Managed poster loading errors do not erase a valid source image. Real failed artwork keeps a safe fallback. The setting requires Manage server and accepts only bundled choices or a local server-purpose image uploaded for that same server; arbitrary URLs and markup are rejected. Referenced custom images are retained by saved settings or historical welcome messages, even after selecting another preset. Account deletion clears that uploader’s custom references safely.

Joins and welcomes commit together. Every actual leave/rejoin sends another welcome when the configured public text channel is visible to that member. Joining twice while already a member creates no duplicate event. The existing 30-join-per-account-per-minute limit still applies; there is no additional hour-long welcome suppression or server-wide welcome bucket. Expanded templates remain bounded by the normal message limit. Join thresholds live in `server/membership.js`.

## Rules before joining

The invitation/public-server preview places server identity and section navigation beside a roomy rules reader. Existing-member rule views have only the X close control. Short content and empty communities retain the same familiar, taller dialog proportions as full rulebooks. On small screens, community details and the outline become a disclosure inside the document rather than a second fixed section. Section links close this disclosure and move only the reader. Landscape/keyboard-sized viewports use one continuous main scroll surface, keeping all text and actions reachable. Other layouts keep the header and join controls outside the internal document scroller.

Reaching the end enables **I have read and agree to the server rules**. Checking it enables **Join server**. Both invitation and discovery joins validate the accepted current rules fingerprint on the backend. A changed rulebook requires a fresh confirmation; bans remain authoritative. The server records acceptance with the membership. This records acknowledgment, not proof that a person understood the text. Servers with no written rules can join directly from their server preview; the interface does not ask members to accept nonexistent text. If rules are added or changed while a preview is open, the backend requires reviewing the current version.

Private previews require a valid invitation or existing membership. Preview responses expose only join information and public channel references a newcomer could view, not invitation codes, member rosters or private channel details. Read-only rules for existing members support clickable authorized channel references.

## Owner identity and administration

Owner artwork is stored separately from assignable roles. A saved owner or regular role image remains available to server members and protected from upload cleanup. Removed or unreadable files show a crown for the owner and a shield for other roles. Profiles and server pictures use initials. Failed previews cannot be applied in the crop editor. Select another built-in icon or upload a replacement to change the saved choice.

In **Server settings → Roles**, the actual owner can edit the reserved owner's name, color, glyph/custom icon and separate-member-group setting. It follows ownership automatically and cannot be assigned, duplicated or used to grant permissions. Ownership transfer remains a separate operation. The Members section shows a contained transfer card with a distinct action; changing the display never transfers the server.

**Blocked users** supports name/`@username` search and 20 visible results per page. **Server settings → Moderation** searches bans and mutes, filters their kind and requests bounded pages from the backend. Moderation access and revocation still require the relevant capabilities. Search queries use bound SQL values.

## Appearance and preferences

**Appearance → Interface color** offers Original, Ocean, Violet, Forest and Graphite, in that order. Original retains the project's coral accent. **Interface theme** chooses Nexus (the continuous workspace) or Orbit (floating panels). Theme and color remain independent, local and account-synced. Saved Dusk/Mono choices map to Nexus; removed colors map to a supported nearby palette. Other preferences are retained, including offline changes. **Preferences → Content & motion → Show scrollbars** continues to synchronize; hiding scrollbars preserves wheel, touch and keyboard scrolling.

Voice & video opens the selected-input meter automatically and releases settings-only capture when leaving. Browser microphone permission is still required. The redundant Test microphone control is removed; Test speakers and the output meter remain. Preferences omits the duplicate Sounds/Test sound and Touch gestures/Always on blocks; sound stays at 100% and gestures remain enabled. Notification delivery and its connection/permission details remain available.

The account-settings sidebar contains **Support Nexus**, an optional external donation link to the project's supplied Revolut page. It opens separately and does not change accounts, access or server permissions.

## Updating

Apply the complete archive, preserve `.env` and persistent storage, restart the backend and reload clients. Schema 18 adds welcome-icon crop metadata after schema 17’s icon column, retaining the existing community tables without clearing existing accounts, servers, messages or files. Existing servers default to no automated welcome; existing accounts keep the original Nexus theme and visible scrollbars until changed. `setup-community.bat`, `setup-community.sh` and the editable revision-3 community bundle remain included. See [community setup](COMMUNITY_SETUP.md) for previews, backups and safe refresh behavior.

## Overview and profile consistency

**Server overview** and **Server rules** are the fixed first two channel-style destinations above all categories. They scroll normally with the list; fixed means their order cannot change. Both are absent from the server dropdown/context menu and have only an Open context action. They never enter editable channel/category data, so channel edit/delete/layout endpoints cannot move, categorize or delete them. Server rules opens the existing reader and preserves the current conversation. Actual joins open Overview; later visits restore a valid local last channel, otherwise Overview. The reserved browser-history key remains `NAVIGATION_CONFIG.overviewId` in `public/navigation.js`. Calls remain connected when navigating there.

Shared sidebar geometry is configured near the top of `public/styles.css`: settings allow 1440 × 920 px and a 248–320 px sidebar; rules/join readers allow 1320 × 900 px and a 280–380 px sidebar. Matching column insets align identity/description/section links and heading/document. The reader heading and banner use a shared 112 px header size where text fits, and grow naturally if translation wraps. All sizes remain viewport-bounded. Phone drawers, mobile outline, safe areas and continuous short-height scrolling remain available.

Server overview shows a compact **Members** indicator. It sits at the far right of the server identity row, aligned with the banner and channel grid; narrow content panels move it below the identity while retaining right alignment. The first number remains online members and the second the total; hover or an assistive reader gives that explanation. Presence events update the existing number and its accessible label in place. A verified official badge appears beside the server name when supplied by the backend, using the same renderer as discovery cards.

The profile editor preview, View profile and DM profile panel share the same custom-status bubble. It grows only as needed, stays vertically centered beside the avatar, wraps long plain text and hides when empty. Changes received while editing do not overwrite the unsaved preview. Saving/resetting still uses the existing profile flow.

Sidebar dragging tracks displacement from the initial panel width, so the rail or floating-panel gaps do not cause a jump. Resizing by keyboard, double-click reset and existing account/device layout preferences remain available. Themes change CSS geometry on the existing conversation nodes; no new messages, captures or network dependencies are created by selecting one.

## Reaction people and compact topic reading

Right-click an emoji reaction, hold it on a touch screen or choose **View reactions** from message options. The dialog lists public identities for the selected emoji, 30 per page, and a name opens the person's profile. Switch emoji using the selector. Current message/conversation/history access is required, including private channels and DMs; Add reactions is required only to change a reaction. Both block directions filter the people and history counts.

The backend reader is read-only, rate limited and uses bounded, parameterized SQL. Live refresh coalesces while open; stale replies from another emoji, message or account are discarded. Removed last-page entries return to a valid page. An error clears the list and pauses automatic reads until Try again. Reader limits are in `server/reactions.js`; refresh timing is in `public/reactions.js`.

A touch hold consumes the release click even when the new dialog changes what sits under the finger. The next deliberate tap remains enabled. Topic dialogs now size to their content with a small channel label; long topics scroll within the document instead of the outer dialog. Theme and reader geometry remains configurable near the top of `public/styles.css`.

## Profile and server picture frames

User and server pictures share a 30% rounded-square radius. User presence sits entirely outside the image: a 2 px opaque dark separator, a 3 px status ring (4 px on large profile pictures) and a 1 px dark outer keyline. The native outer spreads follow the picture corners without uneven gaps. Status colors do not depend on the accent palette. Menu indicators retain a square 20 px box with clearance around their full 3 px stroke.

Server pictures have no user-presence gap. Discovery cards use only a 4 px dark external backing where the picture crosses the banner, without a pale outline; the image itself remains fully covered. The sidebar identity uses 52 px, discovery cards 64 px, overview 72 px and the server image editor 64 px across all four themes. Ordinary and Welcome message artwork share the same 40 px desktop / 34 px phone footprint and corner shape. Images keep cover sizing, saved crops and an opaque backing for transparent source pixels. Shape, dimensions and frame thickness are configurable near the top of `public/styles.css`.

## Administration layout and avatar visibility

Role actions retain the same order/Edit/Delete columns for the owner and ordinary roles. The owner row has no delete action; the layout reserves its final column without adding a hidden button. Long names wrap, and narrow layouts put the summary and actions below the badge. Discovery cards align their member counts and arrows at the bottom.

Blocked users and server moderation display each current avatar with its saved crop. The image URL is scoped to the owning block list or an authorized reader of an active restriction in that exact server. Normal blocked profile/media access stays hidden. Directory avatars remain 40 px squares on phones; the identity text owns wrapping/minimum width.

## Touch publishing, profile actions and reader identity

Forum Create post, media Publish and chat Send buttons all count as explicit submits. The device's Enter setting controls the keyboard shortcut rather than whether a real submit button works. Post/attachment permissions, slowmode and account safeguards still apply; mobile Enter remains multiline.

The official mark in rule/join readers is a compact, accessible shield in the name row on both layouts. It no longer creates a detached badge below the description. Other discovery badges keep their full labels. A server menu with only Leave server has no empty top separator.

Profile banners and identity rows expose the same member actions by hold/right-click as other member surfaces. Downward gestures on read-only profile/reader/topic/viewer headers dismiss their dialog. Editable forms and unsaved drafts remain protected; readable content keeps native scrolling/pinch/selection. Interactive summaries avoid native tap highlighting/double-tap activation. Pointer cancellation and cleanup release capture; sheet/player changes wait until the native release frame.

See [update announcements](UPDATE_ANNOUNCEMENTS.md) for the optional current-version notes dialog.
