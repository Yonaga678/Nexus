# Third-party notices

Nexus retains its proprietary project license. The components below retain their own license rights and notices.

| Component | Version | License |
| --- | --- | --- |
| Fastify | 5.12.10 | MIT |
| @fastify/cookie | 11.1.6 | MIT |
| @fastify/multipart | 10.1.10 | MIT |
| @fastify/proxy-addr | 6.0.0 | MIT |
| @fastify/static | 11.0.0 | MIT |
| negotiator | 1.1.0 | MIT |
| Nodemailer | 11.4.0 | MIT-0 |
| web-push | 4.0.0 | MPL-2.0 |
| Socket.IO | 4.8.4 | MIT |
| ws | 8.23.4 | MIT |
| Twemoji SVG artwork | 17.0.3 | CC BY 4.0, copyright Twitter, Inc. and other contributors |
| Inter variable font | 4.1 | SIL Open Font License 1.1, copyright 2016 The Inter Project Authors |
| Feather SVG adaptations | Locally maintained subset | MIT, copyright 2013–2023 Cole Bemis |

The bundled, unmodified Inter font is from the official rsms/inter v4.1 release tree. Its complete license is in `licenses/inter-font.txt` and `public/assets/fonts/LICENSE.txt`.

The Nodemailer notice is in `licenses/nodemailer.txt`. The full Feather notice is in `licenses/feather-icons.txt`. Exact license files from installed production dependencies are collected in `licenses/runtime-dependencies.txt`. The app serves the same notices at `/third-party-notices.txt`.

Dependencies installed by Bun retain their original license files. Rebuild the notice inventory when updating the dependency graph. No third-party trademark endorsement is implied.

The unmodified web-push package provides Web Push encryption and VAPID signing. Its full license is in `licenses/web-push.txt`; source is available from https://github.com/web-push-libs/web-push and the exact npm package version pinned above. Transitive cryptography/transport dependencies retain their included license texts.

The unmodified Twemoji SVG artwork is from https://github.com/jdecked/twemoji/tree/v17.0.3/assets/svg and is licensed under https://creativecommons.org/licenses/by/4.0/. Complete notices and attribution are in `public/assets/emoji/twemoji-17.0.3/`. Nexus uses its own small renderer; no Twemoji JavaScript runtime dependency is installed.

