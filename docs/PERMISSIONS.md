# Server permission model

The 47-capability authoritative registry is `server/permissions.js`. `/api/config` supplies the same definitions to the grouped settings editor. Client controls reflect current capabilities; routes and Socket.IO handlers enforce them independently.

## Resolution

1. Start with the basic member permissions marked Allow below. A server can override these defaults in Permissions; administrative powers cannot be granted as member defaults.
2. Add Allow grants from assigned roles.
3. Apply explicit role Deny entries before expanding broad capabilities.
4. Expand non-denied broad grants: Manage messages includes Pin messages, Manage topics, announcement publishing, read-only/attachment bypass and channel cooldown bypass; Manage channels includes channel creation/editing/deletion/order/private access, category management and stage speaking; Manage roles includes Assign member roles; Manage all member moderation includes Kick, Ban and Timeout; Manage server includes View activity.
5. Apply explicit Deny entries again. Deny wins over inherited, explicit and implied grants.
6. The server owner always retains all capabilities. Private-channel allow lists, channel-specific settings, blocks, server timeouts and stage audience restrictions still apply as defined by their handlers.

Use server default means that a role supplies neither Allow nor Deny for that capability. Roles have a saved display order for member groups; that order does not change permission resolution or create a numeric hierarchy. A Deny from any assigned role wins. The UI stores basic member defaults as booleans and role overrides as separate allow/deny arrays.

| Key | Label | Group | Initial member default |
| --- | --- | --- | --- |
| `viewChannels` | View channels | Access | Allow |
| `sendMessages` | Send messages | Messages | Allow |
| `attachFiles` | Attach files and GIFs | Messages | Allow |
| `downloadFiles` | Download files | Messages | Allow |
| `addReactions` | Add reactions | Messages | Allow |
| `pinMessages` | Pin messages | Messages | Deny |
| `mentionEveryone` | Mention everyone | Messages | Deny |
| `manageMessages` | Manage messages | Messages | Deny |
| `createTopics` | Create forum posts | Forum | Allow |
| `replyToTopics` | Reply to forum posts | Forum | Allow |
| `manageTopics` | Manage forum posts | Forum | Deny |
| `connectVoice` | Connect to voice | Voice | Allow |
| `speak` | Use microphone | Voice | Allow |
| `useVideo` | Use camera | Voice | Allow |
| `shareScreen` | Share screen | Voice | Allow |
| `inviteMembers` | Invite members | Community | Deny |
| `manageInvites` | Replace invitations | Community | Deny |
| `kickMembers` | Kick members | Moderation | Deny |
| `banMembers` | Ban members | Moderation | Deny |
| `timeoutMembers` | Temporarily mute members | Moderation | Deny |
| `disconnectMembers` | Disconnect members from voice | Moderation | Deny |
| `moderateMembers` | Manage all member moderation | Moderation | Deny |
| `manageChannels` | Manage channels and categories | Administration | Deny |
| `manageRoles` | Manage roles | Administration | Deny |
| `viewAuditLog` | View activity log | Administration | Deny |
| `manageServer` | Manage server settings | Administration | Deny |
| `readMessageHistory` | Read message history | Access | Allow |
| `replyToMessages` | Reply to messages | Messages | Allow |
| `editOwnMessages` | Edit own messages | Messages | Allow |
| `deleteOwnMessages` | Delete own messages | Messages | Allow |
| `useExternalGifs` | Send provider GIFs | Messages | Allow |
| `useSpoilers` | Use attachment spoilers | Messages | Allow |
| `mentionMembers` | Mention individual members | Messages | Allow |
| `publishAnnouncements` | Publish announcements | Messages | Deny |
| `bypassSlowmode` | Bypass channel cooldown | Messages | Deny |
| `bypassReadOnly` | Bypass read-only channels | Messages | Deny |
| `bypassAttachmentRestrictions` | Bypass channel attachment restrictions | Messages | Deny |
| `uploadMedia` | Publish in media galleries | Forum | Allow |
| `connectStage` | Join stage rooms | Voice | Allow |
| `speakOnStage` | Speak on stage | Voice | Deny |
| `createChannels` | Create channels | Administration | Deny |
| `editChannels` | Edit channel details | Administration | Deny |
| `deleteChannels` | Delete channels | Administration | Deny |
| `manageChannelOrder` | Arrange channels | Administration | Deny |
| `manageChannelPermissions` | Edit private channel access | Administration | Deny |
| `manageCategories` | Manage categories | Administration | Deny |
| `assignRoles` | Assign member roles | Administration | Deny |

## Delegation and compatibility

Only the owner can delegate protected management powers: Manage server, Manage roles, Manage channels, Manage all member moderation, Kick, Ban and Timeout. A non-owner role manager cannot edit/delete a protected role, edit a role they hold, assign roles to themselves or change the owner's assignments. They cannot grant a permission they do not hold. Assignment changes check every added or removed role. Role icons use a separate role upload purpose, so managing harmless roles does not require managing channel/server artwork.

Broad capabilities from older releases retain compatible implied behavior, subject to explicit denial. The schema-6 migration adds Manage invites to existing Invite members roles once, preserving their previous ability to rotate invites. A marker prevents a restart from restoring a permission the owner later removed. Version-five migration tests preserve messages, existing role grants and invitation codes, and verify that later invitation denials survive another restart.

## Enforcement

Posting requires Send messages. Forum roots additionally require Create topics, and replies require Reply to topics. Collections require an appropriate attachment. File/GIF posting requires Attach files and the channel attachment setting. Read-only and slowmode bypass each have a separate permission, included by Manage messages unless explicitly denied; an explicit Send denial still prevents posting. Pin messages and Add reactions are checked independently. Mention everyone is a separate non-basic role grant. A server `@everyone` ping reaches only members authorized to view that channel and excludes blocked contacts; group pings have a separate rate limit. It never exposes a private channel to other members. DM `@here` reaches only that conversation’s eligible participant.

Download files applies to explicit server file downloads and generic binary file access. Inline media needed to display/play a permitted message remains readable, so this permission is not DRM. The stricter image policy additionally limits the application's image Download action to DMs and Media channels. See SECURITY.md.

Voice connection, microphone, camera and screen sharing are checked separately. A denied microphone does not implicitly deny permitted screen sharing in an ordinary voice room. Stages require Join stage rooms; stage publishing also requires Speak on stage and the relevant microphone/camera/screen capability. Revoking required room/capture access removes an affected active participant and stops their capture; they must rejoin with valid rights.

Invite members controls reading/sharing the current invitation; Manage invites controls replacing it. Channel creation, details, deletion, ordering, private access and category management have separate grants, included by Manage channels unless explicitly denied. Assign member roles is separate from editing role definitions; protected roles remain owner-managed. Server details/basic defaults use Manage server. Activity uses View activity. Moderation checks the specific Kick/Ban/Timeout capability; non-owners cannot moderate protected managers or the owner.

Permission changes invalidate a bounded server/user cache, refresh bootstrap capabilities and socket room access, and disconnect affected voice access. Blocks have a separate bounded cache invalidated on change. Neither cache replaces route-level authentication.

## Extending the model

Add a capability to the registry with an explicit default, wire it into the relevant server route/socket event, expose an appropriate grouped control and verify permission denial plus live revocation. Existing JSON grants remain compatible with additive capabilities because unknown keys are ignored. Per-channel action overrides, an authority hierarchy and member-specific permission explanations remain future work; do not infer them from the current private-channel allow list.

## Member display order

A role's Display separately flag controls an online member-list group. An online member appears only under their first enabled assigned role in saved order. Other online members use Online; every offline/invisible member uses Offline. A special owner display entry follows the current owner automatically. Only the owner can reorder entries or change the reserved owner name, color, icon and display switch; ordinary role display flags follow existing role-edit authorization. Order/display changes never grant capabilities, alter private-channel access or transfer ownership.

## Voice disconnection and account lifecycle

`disconnectMembers` is an administrative moderation permission, included by `moderateMembers`. It removes the target from their current room or stage; it does not ban them from rejoining. Only the owner may moderate another protected moderator. A server timeout is separate and blocks messages plus joining any server voice/stage room until expiry.

Permanent server deletion requires ownership and the exact server name; a management role alone cannot delete it. Account deletion applies only to the authenticated account, requires its current password and username, and requires explicit consent to delete owned servers if ownership has not been transferred.

## Cooldown and account safeguards

`bypassSlowmode` bypasses only a channel message delay. The immutable account ID bound as project creator has the same channel-delay exception. It does not gain private-channel access, ownership or moderation rights, and a matching display name does not count. Account-wide burst, minute, duplicate and group-mention limits remain active for every account.

The server returns `messagePolicy` deadlines and `retryAfterMs` with 429 responses. The client converts server time to local elapsed time, disables sending during the delay, retains the draft and replaces only the composer hint. Delays synchronize to the account's connected sessions. Send times are stored separately from messages, so deletion and application restarts do not remove an active channel cooldown. This is an additive SQLite table; existing data is preserved.

## Community previews and welcomes

Both public and invitation joins check bans and current nonempty-rule acknowledgment before creating membership. Private join previews require the invitation or existing membership and omit private channel/member metadata. Welcome settings require Manage server, point only to a public text channel in the same server and post only if the newcomer can view it. Clients cannot forge or self-edit a system welcome; deletion requires message-moderation permission. The reserved owner display stays linked to real ownership and cannot be assigned through the member-role API.

## Reading reaction identities

The reaction people endpoint reuses authenticated message access, current channel/DM participation and Read message history. Add reactions remains a separate mutation grant. A read-only reaction can still open the people dialog; normal activation cannot bypass the write permission. Both directions of a block filter listed people and reaction counts. No identity list is exposed for an inaccessible/deleted message or an outsider to a private conversation.
