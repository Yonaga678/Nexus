# Update announcements

Settings → Preferences → Updates → Update announcements is enabled by default. Turning it off suppresses automatic What's new dialogs. This is an account preference and uses the existing immediate/offline preference sync. Settings search can find the option by its name, update, changelog or release terms.

## Display and acknowledgment

A complete running client uses its HTML version/build metadata. The current notes come from the bundled `public/release-notes.json`; their version must match that client. Data is bounded, validated and escaped before display. A mismatched source is ignored and is not repeatedly fetched on subsequent view changes. Network failures can retry after a bounded delay.

Automatic presentation requires a signed-in, connected foreground client with no active call/join, modal/popover, upload, pending attachment, message draft or focused editor. It waits rather than replacing a form or interrupting media. Eligible checks resume on normal navigation, dialog closure, preference updates, focus/visibility and call changes.

The dialog records `seenReleaseVersion` only after it is displayed. This uses the normal per-account preference queue, immediate flush and server persistence, so reloads and other signed-in devices retain the acknowledgment. An in-page guard also prevents re-display before a queued acknowledgment reaches the server. Disabling and re-enabling does not repeat an already acknowledged current version. A previously unseen version remains eligible when the preference is enabled.

The server accepts an acknowledgment only for its current release version. A stale open tab may still update other preferences but cannot roll the seen version back. Signing into a different account uses that account's preference/queue ownership. Schema 18 is retained; no separate media job, announcement polling table or destructive migration is added.

## Preparing a future release

Update package/package-lock version metadata and `public/release-notes.json` together. The JSON contains the same version, one brief member-facing summary and up to twelve title/body highlights. Keep implementation/deployment details in `docs/CHANGES.md`; retain its earlier history. Add translations for new source-owned note text to the existing four non-English catalogs; English remains the default.

`npm run check` rejects missing or mismatched current-version notes. The release manifest and full ZIP must include the source/controller, JSON data and translations. Existing clients retain their current complete build until normal safe reload; busy calls/forms keep the existing Reload notice. A new running version then becomes eligible once under the preference above.

Announcement delay/retry/validation limits are configurable near the top of `public/release-announcements.js`. Styling uses the existing modal shell and the release-note size variable near the top of `public/styles.css`. The read-only dialog supports its normal close/keyboard controls and header dismissal on touch. Original file storage, uploads, calls, notifications and installation are independent.
