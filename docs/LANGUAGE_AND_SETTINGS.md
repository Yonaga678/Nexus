# Language, time and settings search

## Account preferences

Open **Settings → Preferences**. **Language & time** follows **Notifications · Always on**, before Chat. English is the default. The initial language list is English, Română, Magyar, Polski and 简体中文 (Simplified Chinese). The picker keeps native language names and bundles actual SVG flags, so it does not depend on operating-system flag emoji. Enhanced menus preserve their native selects and keyboard/form semantics.

The initial clock is 24-hour, retaining previous behavior. Choose 12-hour or Device default to change presentation. The selected language controls date/month/day-period labels; Device default obtains the hour cycle from the device locale. All formatting retains the device time zone. Server timestamps remain unchanged ISO values. Message metadata/tooltips, date separators, profile membership dates, moderation expiry and activity timestamps share `public/date-time.js`.

Language and clock choices use the existing per-account preference snapshot/revision and partial-patch queue. They apply immediately; pending edits survive an offline reload and synchronize after reconnection. Account changes ignore late responses from a previous session. OS notification permissions and media-device choices retain their existing device scope.

## Search settings

Account, server and channel dialogs have one search field below the navigation title. On a phone, open the sections drawer to reach it. Search source English labels, translated labels, native language names or common aliases. Latin accents are ignored; Chinese queries retain their characters. Results show the option and its section. Selecting a result opens that section, scrolls to the option and highlights it without activating the control.

Only available navigation sections enter the index. Server permission definitions add direct results only to the permitted Roles/default-permission sections. Search does not index profile/server drafts, passwords, member data or arbitrary saved content. It never grants permission, enables a disabled control or submits a form. Existing unsaved-edit guards continue to apply when closing a dialog.

Use Enter from the field to select the first result, Arrow Up/Down or Home/End to move among results, and Escape to clear a query. Tab keeps normal navigation. Selecting a result focuses the row/page rather than an editor, avoiding an unsolicited mobile keyboard. The search query stays available across settings sections.

## Translation boundaries

`public/i18n.js` owns the supported languages, time-format choices and source-text translation helpers. `public/locales.js` bundles all four non-English catalogs with the same keys. `t()` translates explicit UI labels; the HTML tag translates only source-owned visible text and accessibility attributes. Dynamic values keep their existing escaping. Class names, data attributes, IDs, URLs, permission keys and saved form values are not localized. Code snippets and user-written messages/rules/names remain as written. Unrecognized server/provider error text falls back to English.

No DOM-wide text substitution or remote translation service is used. The catalogs share the immutable client build with the interface modules. Changing a language reconciles existing panels, restores unsaved controls/selection/scroll and retains live media elements. Floating-call controls and accessibility labels follow the same language.

Configurable limits live at the top of `public/settings-search.js`; the option registry lists source-owned labels, aliases and target selectors. Server definitions come from the existing permission registry. Search/picker styles reuse the existing settings breakpoints and palette tokens. Add future languages to both client and server allowlists, provide a complete catalog and local flag, then run the locale/placeholder and live-layout checks.

## Update and validation

Apply the complete release archive using the existing manual-update workflow. Preserve `.env`, `data/`, uploads and any external database paths. Restart Nexus and reload clients to receive the matching interface and catalogs. No database migration or new package is required.

Run `npm run check` and `npm test`. The test command preloads `scripts/browser-test-import.mjs`: existing instrumented data-URL tests can resolve shared browser dependencies through a temporary ESM copy, without repeated nested base64 catalog copies. It is test-only and does not change the production module graph. See [validation](VALIDATION.md) for tested layouts and update preservation.
