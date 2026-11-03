# Context menus

Right-click a supported item with a mouse, use Shift+F10 or the Context Menu key on a focused item, or press and hold it on a touch screen. Arrow keys move through menu actions; Home/End select the first/last action, Escape closes it, and Tab returns to normal navigation. Scrolling the surrounding surface dismisses a context menu. Long presses cancel when the finger moves so normal vertical scrolling continues.

| Surface | Useful actions |
| --- | --- |
| Joined server | Open, overview, rules, mark unread activity as read, invitations and permitted management; leave or owner deletion |
| Public discovery card | View the public server and copy its name |
| Text/voice/stage channel | Open or join, mark as read, copy name/ID; settings, order and deletion when allowed |
| Reaction emoji | Opens the read-only people dialog directly; select a name to view their profile |
| Category | Expand/collapse, copy name; create channel here, edit, move and confirmed delete when allowed |
| Empty server channel list | Create channel/category when allowed |
| DM row | Open, view profile, call, copy username, mark as read, block and deletion |
| Member/avatar/call tile | Profile, message/call, copy username; per-person listening controls during calls and allowed moderation |
| Own sidebar profile | Profile/settings, username copy and presence selection |
| Message or forum post | Reply/open post, copy text/ID, reaction, view reaction people, pin; own editing and permitted deletion |
| Attachment/gallery item | Reveal spoiler, open, permitted download and filename copy, plus message actions |
| Editable profile/server artwork | Upload, adjust and remove the draft image |

A context menu is a shortcut to existing actions, not additional authority. Server permissions and current targets are resolved again on selection; API authorization still enforces ownership, membership, blocks and channel policy. Destructive message, DM, channel and server actions retain confirmation dialogs. A menu for another server/channel acts on that clicked target.

Hidden spoilers do not offer open/download actions. Image download remains limited to DMs and Media channels, and server download permission still applies. User avatars, server icons/banners and forum covers do not gain download actions. Text editors, selected text, ordinary links and native audio/video controls retain their browser menus. Only the server channel-list empty surface adds a creation menu; other blank application surfaces retain their existing behavior.

Touch gestures remain enabled. Responsive browser verification is not physical-device certification; test real touch, keyboard and assistive technology in the deployment environment.

Reaction people are available through right-click, Shift+F10/Context Menu and touch hold. Inspecting them does not toggle the emoji. The release click is consumed across dialog retargeting, preventing accidental profile activation. Add reactions controls mutation, while existing message/history/DM/private-channel and block checks control reader access.
