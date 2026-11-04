# Installation and floating calls

## Install Nexus

Serve the public website at its HTTPS address. Localhost remains suitable for development. The root manifest provides a stable app identity, start URL/scope, standalone display, Nexus name and 192/512 px artwork. The website is preferred over a store application. No native build or publisher certificate is involved in this browser-managed installation.

The browser decides when its address-bar Install option appears. It may require interaction/time on the site, and will not promote an already-installed app or one blocked by device policy. Nexus keeps one **Install Nexus** entry in its navigation before installation on every device. When `beforeinstallprompt` arrives, that same entry can use the native prompt. The explicit action calls the browser prompt once; dismissal requires a fresh browser opportunity. A later opportunity is not lost while the earlier choice finishes. Native installation confirmation and standalone display hide repeated promotion without leaving a permanent local installation flag that would block reinstallation after uninstalling.

Account contains no duplicate app section. Without a deferred browser prompt, the navigation entry opens the correct browser-menu guidance: Share → Add to Home Screen on iOS/iPadOS; File → Add to Dock in Safari on Mac; the browser Install app/Add to Home Screen command elsewhere. Nexus cannot bypass browser consent or add a missing browser capability.

The existing root notification worker registers on secure startup independently from notification enrollment. Registration does not request notification permission, subscribe to push or cache accounts/messages/uploads. The existing push binding, session/privacy checks and no-fetch-handler policy remain intact. An installed Nexus window uses the same live backend and existing sign-in flow; installation does not make an offline database or maintain calls after the app/page is closed.

## Floating call

Join a room or DM call. **Open floating call** appears once in the green call card when the current browser can provide a usable window. The card appears only while viewing a different page from the active room/DM call. Returning to the main call view hides it completely and releases its phone footer space; the normal voice controls have no duplicate floating button. The same DM text view can still show the background call. Hidden cards release their small video preview while the call tracks keep running. Supporting browsers open a native always-on-top document window. Its controls use the actual active call: microphone, deafen, Return and Leave call. Voice-only sessions show participants and a readable connected state. If published live video exists, a screen share is preferred, then a remote camera, then a local camera. **Next live preview** switches the borrowed video source without recapturing devices. A manual source choice is retained while available.

The window copies the loaded UI styles, uses the bundled Inter font, follows live account palette/theme changes and includes its own responsive viewport. Original audio routes, speaker selection, per-person volumes and screen-share audio remain in the opener. The extra preview contains one borrowed video track and is muted, so it cannot create duplicate audio. Closing the view pauses/detaches that video without stopping the call’s tracks.

The native `enterpictureinpicture` media-session action is registered only for an active account/call with a usable capability. On browsers that authorize automatic entry, leaving the tab or minimizing the page can open the view. Microphone/camera capture, browser automatic-PiP permission, media focus and browser-specific eligibility remain authoritative. Nexus does not call a blocked window API on every visibility change or capture an extra microphone just to qualify. An automatically opened view closes on return to the original page; a manually pinned view remains until closed. A late automatic response after returning is discarded.

Browsers with only video PiP use their native video window when a live source exists. Custom HTML controls are not available there; supported media-session microphone/camera/hangup actions remain registered. A voice-only call in a video-only browser has no unusable pop-out button. Without either capability, ordinary voice/camera/stream behavior remains available. Mobile support is determined by the actual browser APIs, not by a device-name allowlist.

Track ending, unpublishing, blocking and leaving the connected room remove unavailable sources. An account/call change invalidates pending opens and closes late windows. Native request errors remain local to the preview. Call end, sign-out/session expiry and source-page closure release the window; the pop-out cannot outlive its opener. Existing channel and stage permissions remain enforced by the original call controls and backend.

## Configuration and updating

Window size, audio-only height, preview readiness timeout and bundled font path are at the top of `public/call-window.js`. The shared worker location is in `public/app-install.js`. UI spacing is near the top of `public/styles.css`. Browser permissions remain local. Apply the complete ZIP, preserve `.env` and persistent storage, restart the backend and reload clients. There is no database migration or new dependency in this update.

## Primary references

- [PWA installability](https://web.dev/articles/install-criteria)
- [Installation prompts](https://web.dev/learn/pwa/installation-prompt)
- [Document picture-in-picture](https://developer.chrome.com/docs/web-platform/document-picture-in-picture)
- [Automatic picture-in-picture for conferencing](https://developer.chrome.com/blog/automatic-picture-in-picture)
- [Automatic media PiP](https://developer.chrome.com/blog/automatic-picture-in-picture-media-playback)
- [iOS/iPadOS Home Screen installation](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Safari Add to Dock](https://webkit.org/blog/14445/webkit-features-in-safari-17-0/)

## Built-in video overlay controls

Visible call/video-viewer elements set `disablePictureInPicture` before playback, covering camera, screen-share and camera-inset players. The background preview and the video inside a custom floating document already use the same hint. This suppresses duplicate native PiP controls in supporting browsers without hiding Nexus's own floating-call action. Native playback controls, source switching, fullscreen, track ownership and the separate hidden native-video fallback remain available. Browser/OS preferences may override this standard hint; the website does not change those preferences.

Reference: [W3C Disable Picture-in-Picture](https://www.w3.org/TR/picture-in-picture/#disable-pip).
