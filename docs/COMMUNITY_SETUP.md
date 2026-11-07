# Skypixel Framework community setup

The optional setup builds or refreshes MaxUltimat3's personal community on an existing Nexus installation. Normal startup, registration and ordinary server creation never import it. No account, password, database or member activity is bundled.

## Run it

1. Apply the complete Nexus release while preserving your `.env`, `data/` and any external database/upload paths. Install the pinned dependencies if this is a new installation.
2. Start Nexus once and identify your existing creator account as described in [CREATOR_SETUP.md](CREATOR_SETUP.md). The saved account ID determines ownership; matching a display name does not.
3. Stop Nexus before running setup against that installation.
4. On Windows, open **setup-community.bat**. On Linux or macOS, run:

```sh
./setup-community.sh
```

If your extraction tool did not preserve executable permissions, use `sh setup-community.sh`, or run `chmod +x setup-community.sh` first. The wrapper finds its own Nexus folder, including paths with spaces, checks the supported Node version, reads `.env` and forwards arguments.

An equivalent command on any supported host is:

```sh
npm run setup:community
```

5. Restart Nexus and sign in with the creator account. The actual setup runs where your database and uploads live; downloading this archive does not change another installation.

Preview first when useful:

```sh
./setup-community.sh --dry-run
npm run setup:community -- --dry-run
```

The preview validates the complete bundle, reports additions and preserved custom fields, and makes no community changes, upload copies or backup. `--help` explains the command. A trusted custom manifest can be supplied as the first argument. Do not run setup against a live backend.

## Recreate after deleting the server

Stop Nexus and run **setup-community.bat** or **setup-community.sh** again. Both launchers include `--recreate`. If the previously imported server is missing, setup creates a completely fresh community from the current bundle with a new server ID, new channel/role IDs, all 19 channels, all 6 roles, all 15 starting posts and fresh original artwork records. Old revision/state markers no longer block the rebuild or suppress its guides.

For the direct npm command, explicitly opt in:

```sh
npm run setup:community -- --recreate
```

Preview a rebuild with `setup-community.bat --dry-run`, `./setup-community.sh --dry-run`, or `npm run setup:community -- --recreate --dry-run`. The preview does not modify the database or create a backup.

Recreation applies only when the bound imported server was deleted. It never deletes or resets a server that still exists, and it never adopts a different same-name server in place of the deleted bound community. To start over with a currently existing imported server, delete that server through Nexus first, then stop Nexus and run setup. Other servers, accounts, private configuration and unrelated files stay untouched.

A backup of the current database is made before rebuilding. New content and the replacement binding commit together; a failed rebuild leaves the earlier deletion marker/state intact. The normal app deletion path removes the old official binding; a stale binding to that same deleted ID is also safely replaced, while another official server retains its binding. Repeated setup returns to the normal no-op behavior once the community is ready. A rebuild creates prepared content, not previously deleted member conversations or memberships. Normal Nexus startup never performs recreation.

## Prepared community

The immutable **Server overview** and **Rules** entries remain the first two ordinary scrolling destinations outside categories. They are supplied by Nexus itself, not duplicated as database channels.

| Category | Channels and purpose |
| --- | --- |
| START HERE | **start-here**: announcement and community map; **community-guide**: practical Nexus guide; **updates**: staff announcements; **arrivals**: automatic welcomes, read-only for members |
| COMMUNITY | **general**: conversation; **introductions**: text-only introductions; **showcase**: gallery for images, video, audio and documents |
| BUILD & TEST | **support**, **bug-reports**, **ideas**, **projects**: focused public forums; **testing-chat**: coordination; **testing-lab**: private forum for Admin, Moderator and Tester |
| LIVE ROOMS | **The lounge**: voice, 8 people; **Co-working**: voice, 6 people; **Community stage**: hosted conversation, normal host capacity |
| TEAM | **staff-chat**, **Staff room** (4 people), **staff-notes**: private coordination for Admin, Moderator and the owner |

There are **19 channels**, **5 categories**, **6 custom roles** and **15 pinned starting posts**. Every written space has a useful guide. Voice/stage spaces have detailed topics, appropriate capacity and camera/screen sharing enabled. The six forums share an original community banner as their cover. The gallery starts with the original icon and banner as real downloadable media items; there are no fabricated member messages, releases, incidents or scheduled events.

Normal members may post, create/reply to forum discussions, publish media, react and join public live rooms under the existing Nexus permission rules. Announcements and arrivals remain read-only. Short channel delays apply to general conversation, introductions, uploads and public forums. The stage starts with members as listeners; its limit follows `maxVoiceParticipants` (8 by default), not an unlimited broadcast service.

## Roles and onboarding

| Role | Purpose |
| --- | --- |
| Founder | Reserved owner identity on a fresh server; existing customized names/colors such as CEO stay unchanged |
| Admin | Trusted server, role, channel and moderation administration |
| Moderator | Message/member moderation, invitations, activity review and authorized stage speaking |
| Stage host | Stage speaking only, in addition to ordinary member capabilities; no moderation or administration |
| Tester | Recognition and access to the private testing lab; no moderation powers |
| Contributor | Recognition; no extra administrative permissions |
| Member | Optional recognition; no extra administrative permissions |

Assign roles to real people through **Server settings → Members**. Setup does not invent members, assign roles automatically or change existing role assignments. Explicit role denials keep their normal precedence. The creator/official badges remain separate from community roles.

Discovery is enabled on a fresh community and notification defaults are mentions only. The empty-channel greeting and starting guides include stable links to the actual channel IDs. Overview cards use each channel’s configured glyph and actual type. **arrivals** uses the live server icon and the `{user}`, `{server}` and `{memberCount}` tokens. Every actual join/rejoin welcomes the member; repeated requests for an existing membership do not create duplicate welcomes. Normal rule acceptance, bans, privacy, rate limits and notification settings still apply.

## Safe refresh and backups

This bundle is **revision 3**. The stored community ID binds later runs to the same server, even after renaming. On a first import, setup adopts the earliest creator-owned server with the exact community name or creates one. Custom content is preserved by default; `replaceExistingContent: true` is an explicit operator option for initial description/rules/welcome replacement.

Before a real change, setup validates the bundle and writes a consistent SQLite snapshot to **community-backups/** beside `DATABASE_PATH`, with private directory/file permissions where supported. A failed snapshot stops setup before any import. Backups are kept without automatic deletion. Existing original uploads are never removed by the importer.

To restore a snapshot, stop Nexus, retain the current database and its WAL/SHM sidecars somewhere safe, replace the configured database with the standalone snapshot, and keep the original upload directory. Restart Nexus afterward. A database snapshot is not a separate copy of your uploads: include those in your ordinary full backups.

For earlier revision-2 imports:

- Existing channel, server, role and message IDs remain stable. **welcome → start-here** and **rules → community-guide** happen only when the original names remain unchanged; history, replies, reactions, reads, attachments and assignments are retained.
- Supplied topics, settings and role grants update only when they still match the previous supplied values. Custom text, channel order/category edits, permissions/denials, owner identity and artwork/crops stay in place.
- Unedited original guide messages refresh in place. Edited, unpinned or deliberately deleted managed guides are kept as the owner left them. Pin counters remain monotonic.
- New channels and guides are added. Existing private allowlists that conflict with the prepared team/lab access stop preflight for review rather than exposing material or silently widening customized access.
- Legacy **Best Tester** assignments transfer to **Tester**. Its old explicit private-channel grants are removed rather than granted to all Testers.

Same-revision runs against an existing community do nothing and make no extra backup. A deleted imported server stays deleted until an explicit setup run enables `--recreate`; the supplied BAT/SH launchers enable it. A future explicit bundle revision can add missing prepared channels; ordinary startup and same-revision reruns do not restore them. Unknown custom channels, roles and content are not removed. Setup changes and its revision/state marker commit together; failed imports roll back database changes and remove only newly copied setup files.

## Edit the reusable bundle

- `setup/community.json`: server configuration, owner identity, roles, channel keys/order, settings, covers and posts.
- `setup/rules.md`: the official rulebook used by the dedicated Rules reader and join preview.
- `setup/posts/`: actual starting guides. `{{channel:key}}` becomes a stable reference to that installed channel, including preserved custom names.
- `setup/legacy-v2.json`: previous supplied values and original guide hashes, used only for safe legacy updates.
- `setup/assets/`: original PNG/GIF bytes. Setup copies originals without conversion or FFmpeg. This supplied GIF has one frame; Nexus still supports multi-frame GIFs.
- `scripts/setup-community.js`, `server/community-template.js`: generic local CLI and transaction-safe importer.

Keep keys stable, increment `revision` for intentional future bundle updates, and use `--dry-run` before applying an edited bundle. Setup assets have independent bounded size limits near the top of the importer; they do not reduce normal Nexus upload limits. Template paths, including symbolic links, must remain inside the setup folder. Routine community changes belong in Nexus server settings.
