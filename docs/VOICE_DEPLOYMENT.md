# Voice, camera and screen deployment

The application implements authenticated WebRTC signaling, separate microphone/camera/screen/presentation-audio tracks with offered-m-line adoption on the answering peer, offer-collision handling, queued early ICE, bounded connection recovery persistent media elements, explicit microphone/camera/screen/presentation-audio MID metadata and later renegotiation handling. A joined room is distinct from an established media connection.

Only an initiating peer allocates the four local transceivers. The optional screen-audio slot is appended after the original microphone/camera/screen slots. Three-slot legacy offers still work for their original media; every participant should reload after this update to exchange presentation audio. An answerer binds the offered slots instead of creating and stopping speculative slots, which could keep negotiation looping. Rolled-back orphan slots stay inactive, queued offers recheck stable state and receiver streams discard obsolete tracks without stopping call-owned media. Empty audio streams are not attached to a player before track arrival. Muting/deafening, stage permissions and blocks are applied per peer; another member joining cannot enable a different member's microphone.

## Share gameplay from a second computer

1. Connect the gaming PC's HDMI output to the card and the card's USB connection to the streaming PC. Send game sound to that HDMI output. A capture driver must expose the video and, for separate audio, an audio input to the browser.
2. On the streaming PC, use HTTPS or localhost. Set your personal microphone and camera in **Settings → Voice & video**. If the card is the system default, choose the actual microphone and webcam explicitly first.
3. Join the call and click **Share screen**. Choose **Screen / Window** for browser sharing or **Capture Device** for a card. Screen sharing permissions and stage rules still apply. The card requires camera permission. Game sound requires audio permission.
4. Choose **Find devices** if the list has no labels. The permission check closes its temporary tracks. Select the video device and the matching HDMI or USB sound input. A generic name is fine. **No game audio** is the initial choice. Default audio aliases and active personal inputs are excluded.
5. Choose 720p or 1080p and 30 or 60 FPS. **Preview** is local and silent. Check the picture, the reported mode and the game audio meter. Hardware and browser support vary. A lower negotiated mode can appear in the preview. The receiver's frame rate also depends on encoding and network capacity.
6. Press **Share**. The preview tracks transfer to the presentation senders after server approval. The arrow beside Share screen opens **Pause video**, **Resume video**, the audio input selector and **Apply audio**. Choose **No game audio** and apply it to release the audio track. Pausing video keeps the input active and sends black frames. **Stop sharing** releases both game inputs.
7. A listener can open the participant menu and adjust **Voice volume** and **Screen share volume** independently. Headphones help keep the game out of the microphone.

If HDMI audio disappears, video continues. If the card's video disappears, sharing stops. A reconnected call does not automatically restart the capture. A browser cannot select hardware the operating system does not expose. Check OS privacy settings, USB bandwidth, supported card modes, and other apps using the input. Verify the setup with a real listener before going live.

## Device selection and streaming quality

Use the attached arrows on microphone, deafen, camera and screen controls, or open Settings → Voice & video. Opening an input chooser or selecting an input requests browser access automatically when device names are not available. There is no separate Allow button; the browser/operating system still requires the user's consent. Temporary discovery tracks are stopped after enumeration. Selecting an input uses its exact device ID; an unavailable device produces a useful error instead of silently choosing a different microphone or camera. Current and future peer audio uses the selected speaker when setSinkId is supported. Browser permission may be required through selectAudioOutput. Otherwise Nexus explains that output is controlled by system sound settings. The speaker test uses the selected output; general notification sounds retain their system output.

Device choices, input processing and quality stay local for each account/browser. They do not sync to another computer's hardware. Opening Settings only enumerates devices; using an input chooser can briefly capture that input to reveal its names. Joining a call starts microphone capture, and turning the camera on starts video capture. Active input switches retain the old track until sender replacement succeeds, preserve mute/deafen/stage restrictions and keep screen sharing independent. Failed changes preserve the working input. Disconnecting hardware prompts the user to choose a connected input.

Camera defaults to a 1080p/30 FPS capture target and a 6 Mbps automatic sender ceiling; screen sharing defaults to 1080p/60 FPS with a 12 Mbps ceiling. Both offer 480p, 720p, 1080p, 1440p and 4K; frame rates are 15, 24, 30 and 60. Manual video bitrate ceilings are 2, 4, 8, 12, 20, 40, 60, 80 and 100 Mbps. Microphone sender audio is capped at 128 kbps; presentation audio has a separate 192 kbps ceiling. These are upper limits/preferences, not reserved bandwidth. Actual capture dimensions/FPS are shown separately; actual encoded throughput can be lower. Every remote peer adds mesh upload traffic.

Live quality changes apply constraints to existing tracks and update negotiated sender parameters. A failed constraint change restores the previous constraints. Screen constraints scale the user's selected surface, never bypass its permission chooser. Sharing starts from a deliberate click, as required by browsers.

Output, capture and sender API support is detected at runtime. Physical microphone/camera changes, Bluetooth routes and WebRTC delivery still require deployment testing on the intended browsers/devices.

## Presentation audio

Share screen audio is enabled by default and saved per account/browser beside the other capture preferences. The screen-control arrow and Settings → Voice & video expose the same setting. The browser picker still decides which source/audio permissions are available. Nexus requests optional audio, includes system audio in the offered choices where supported and prefers window-only audio for a window share. A video-only result remains a valid presentation. No permission is bypassed, and Nexus cannot capture audio that the selected source or browser does not provide.

For a video, choose its browser tab and enable Share audio in the picker. Capturing all system audio can include other people in the call, causing feedback; sharing just the video tab avoids that. Microphone echo cancellation, noise suppression and automatic gain are not applied to presentation sound, and local source playback is not suppressed by Nexus.

The captured audio is sent on its own optional RTP transceiver and received in a separate stable stream, with validated MID metadata forwarded by the authenticated server. Existing and later peers bind the presentation track independently of microphone or camera replacements. Video previews remain muted, so they never duplicate the audio output. The speaking indicator measures the microphone only.

Muting the presenter's microphone leaves their presentation sound running. The listener has separate Voice volume and Screen share volume controls; Mute for me affects both sources; local deafen, blocking, stage restrictions and output-routing failures gate the appropriate sources. The presentation checkbox disables/enables an existing captured audio track immediately without reopening the picker. If no audio track was granted, enabling it applies to the next capture. The status text distinguishes actual audio, muted audio and a video-only source. Ending capture, leaving, rejected publication and a late permission result release both screen tracks without stopping the microphone.

## Per-person listening volume

Right-click a participant's tile, avatar or member row, use Shift+F10 on it, or use the tile's member-options button. Touch devices also support the options button and a long press. When you share an active call, the menu exposes separate 0–200% Voice volume and Screen share volume sliders, Mute for me and Reset both. The same user keeps their setting after reconnection, even if their socket ID changes. Changes affect only your listening audio and stay local to your account/device.

Reductions retain the original received stream and use the existing HTML audio element when its volume is writable. Fixed-volume devices and amplification use an independent Web Audio gain and generated MediaStream for each peer. A generated stream still plays through the existing HTML audio element and selected speaker; no gain node connects directly to physical output. Deafen, blocks, stage/server restrictions and unavailable output routes silence that element immediately. Disconnecting removes generated graphs/tracks without stopping the original received tracks. Reset both clears only the selected person's local mute, restores both live sliders to 100% and removes that person's processing graphs so playback immediately returns to the received stream. It remains subject to every external silence gate. Browsers without Web Audio expose reductions through their native volume control, up to 100%.

A private detached HTML audio input retains the raw received stream while a gain graph is active. It is always muted, default-muted and zero-volume; it never becomes a second speaker. This preserves native WebRTC playout while the existing routed output plays the processed stream. The input must start before handover. Reset, track replacement, leave and account changes pause and detach it without stopping the borrowed remote track.

An interrupted or unavailable amplification graph, a failed input start or a rejected processed-output play falls back to native 100% playback, preserving mute/deafen/block/moderation/output gates. A failed start reports the fallback once. The requested 101–200% preference remains saved; a new volume/menu/Enable call audio gesture can retry it. Fixed-volume reductions cannot safely fall back to a louder level and remain gated until their exact setting is available.

The existing Enable call audio action resumes blocked playback when needed. Amplification can make a quiet signal louder, but cannot repair clipped or distorted microphone input.

## Selecting the large view and preview rotation

When a participant publishes both camera and screen, their smaller video is an accessible button. Click/tap it, or focus it and press Enter, to exchange the large view and inset. The participant card, both video elements and network tracks are reused. The chosen card becomes focused without stopping either publication. If a source is turned off, the remaining source takes over; the choice is local to this call and is cleared when the call changes.

Outside the active voice page, the existing muted preview rotates every eight seconds among available screen shares in shuffled complete rounds, avoiding an immediate repeat. It falls back to cameras when no screen is available. The Next preview action still permits manual selection and restarts the dwell time. Identity, presence and layout updates retain the current source/player. Ended, unpublished, blocked or disconnected sources are excluded. Rotation and preview playback stop while the page is hidden, while viewing the active call page, or after leaving the call. Only one preview player is used, and it stays muted so no second presentation-audio output is created.

Voice/screen volume settings remain per listener account and remote user on this device. They survive a remote socket reconnect. A legacy saved volume initializes both sources to retain the listener's earlier sound level, including silence; subsequent changes are independent. Reset both does not reset another participant's settings or external silence gates.

## Required hosting configuration

1. Serve the Node application over HTTPS with WebSocket upgrades and persistent storage. Localhost is suitable for development. A plain HTTP address on another device generally cannot capture microphone or camera media.
2. Configure the external service origin and HTTPS cookies in your private environment settings. Trust proxy headers only behind a reverse proxy you control.
3. Obtain a real TURN relay from your hosting or relay provider. An HTTPS application tunnel or a WebSocket endpoint is not itself a TURN relay.
4. Fill `TURN_URLS`, `TURN_USERNAME` and `TURN_CREDENTIAL` in `.env` with the actual endpoints and issued credentials. `TURN_URLS` accepts comma-separated `turn:` or `turns:` endpoints. Endpoint transport and ports must match the provider configuration. For coturn REST authentication, configure TURN_SHARED_SECRET to match static-auth-secret instead of static TURN_USERNAME/TURN_CREDENTIAL; Nexus issues one-hour HMAC credentials to signed-in users and never exposes the secret.
5. Alternatively, supply the provider's complete RTCIceServer array in `ICE_SERVERS`. The authenticated client receives its media configuration from `/api/config`. Never use an administrative account password as a relay credential.
6. Restart the application and reload the clients after changing configuration.

Leaving the TURN settings empty retains STUN-only development behavior. STUN cannot provide a relay when a direct peer path is unavailable. The project does not provision an external relay or invent working credentials.

## Speaking feedback

A local-only Web Audio analyser measures input energy from your live microphone and received peer audio. Speaking tiles use a green outline and animated bars. Mute, deafening, stage permissions, blocks and leaving stop the corresponding indicators. This does not send audio samples or speaking telemetry to the server. Enable call audio if the browser suspends playback/analysis. A local speaking indicator proves local input energy; it does not prove another device received the stream.

Speaking bars, the green outline, names and separate mute/deafen icons occupy explicit layers above camera/screen pixels. The main screen/camera view and camera inset share one participant card and audio state; sidebar occupants display it too.

## Uploaded video files

Uploaded files use a separate workflow from WebRTC calls. Nexus stores their original bytes on disk and serves authorized originals with HTTP range support. There is no FFmpeg dependency or background conversion queue. The native browser player must support the uploaded codec; otherwise the viewer explains the limitation and retains original download where allowed. SQLite stores file metadata and access references, not media content. See [original file playback](VIDEO_PLAYBACK.md).

The viewer contains the picture and retains playback controls in short landscape layouts. Live phone cameras use primary-orientation constraints with an envelope that accepts either rotation. Orientation events refresh the existing track; decoded resize events update the displayed aspect without recapturing the camera or microphone. This does not force unsupported browser/OS capture behavior. Verify physical rotation in both directions on the intended devices.

## Device checks

Use two physical devices connected to different networks for the deployment check. Confirm audio in both directions, then camera video in both directions. Start screen sharing while the camera remains on; the shared screen should become the main presentation and the camera should remain as an inset in that same participant card. Expand the shared screen to inspect text at a larger size.

If the browser blocks audio autoplay, use **Enable call audio** after joining. Confirm the tab is not muted and that the intended output device is selected. Microphone and camera permission are controlled by the browser and operating system.

Screen capture availability varies by browser and operating system. Unsupported browsers display a clear capture message and can still receive a remote shared screen when their WebRTC connection works. Browser-native fullscreen is used when available; an expanded viewport view remains available when native fullscreen is unavailable.

## Interpreting connection failures

- A working account, live text chat or a room participant list proves HTTP/signaling connectivity, not audio/video transport.
- A local camera or screen preview proves local capture and rendering, not delivery to another device.
- No ICE candidates or no inbound media requires checking the actual network and relay configuration. The client reports a bounded connection failure instead of marking media as connected.
- A network change can trigger bounded ICE recovery. If signaling is lost, the previous call reconnects with fresh microphone/camera tracks after the connection returns. Browser screen capture must be started again with a user gesture.

The current architecture is an eight-participant mesh. Larger voice rooms need an SFU and dedicated media infrastructure.

## Voice roster timing and account state

The room list is part of the audio authorization gates. A late HTTP bootstrap must not replace a newer voice event with an absent participant or an old muted flag. In 2.36, request-scoped room guards merge current live changes, preserve empty-room removals and release their memory when the request settles. Current workspace access still filters the result. Join acknowledgements carry the full authorized roster, including the local participant and current stage/speak restrictions, before initial media offers are created. Repeated joins retain the same policy metadata.

This is independent of a display name, username or creator badge. Saved microphone selection, local mute/deafen and per-person volume are preserved. It does not bypass permissions or force an intentionally muted account audible. Restart the updated server, then have every participant leave and reload Nexus to 2.38.0 before rejoining; old in-memory clients retain old response handlers until reloaded.

The native renderer check uses synthetic local tones and a real HTML audio element. It verifies that playback remains unmuted and advancing through a stale snapshot before any third arrival. The separate peer check reaches stable sendrecv negotiation but gathers zero ICE candidates in this QA environment, so it does not certify remote audio reception. See [current validation](VALIDATION.md).

## Verification boundary for this archive

The 2.9 regression test models the native rule that an answerer’s pre-created addTransceiver slots are not reused by an offer. It verifies that actual offered slots carry the microphone, camera and screen, while unused slots are stopped. Automated tests also cover independent camera/screen senders, early signaling, offer collisions, capture cancellation, permission revocation and bounded ICE recovery. Browser QA verified simultaneous local camera/screen rendering, a large presentation stage and unchanged video mount count while toggling mute, using synthetic test media.

In the 2.9 native browser check, both peers reached stable signaling, but the QA browser still gathered zero ICE candidates and received zero inbound media bytes/decoded frames. Remote audio/video across two physical devices is therefore not marked as passed. It requires the chosen HTTPS deployment, actual relay credentials and real device validation.

Primary references:

- https://webrtc.org/getting-started/turn-server
- https://webrtc.org/getting-started/peer-connections
- https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Perfect_negotiation

For relay diagnostics, set RTC_RELAY_ONLY=true with a real relay configuration and restart. Verify inbound media on both devices; then restore the desired policy. This setting does not create a relay.

The m-line association rule is defined in the W3C WebRTC RTP Media API: https://www.w3.org/TR/webrtc/#rtp-media-api

Device and capture references:

- https://www.w3.org/TR/audio-output/
- https://www.w3.org/TR/screen-capture/
- https://www.w3.org/TR/mediacapture-streams/


## Responsive call controls

Focus, fullscreen and participant options share one responsive tile toolbar; audio-only participants keep member options. Live tile updates reconcile labels while retaining media elements. Phone media scrolls independently from the footer, so a short viewport does not place call controls over a participant. Expanded tiles escape the scroll pane and container sizing to retain the fullscreen fallback.

Tune `--tile-action-size`, `--tile-action-gap`, `--tile-action-inset` and `--tile-speaking-bottom` near the top of public/styles.css. Narrow thumbnails shrink controls together to keep the row inside their bounds. Physical capture, network quality and browser permission rules are unchanged.

## Return-to-call navigation

While browsing away from an active call, a compact green card sits above the local profile in the desktop sidebar. On phones it owns a footer row below the composer instead of overlaying messages, channel lists or call controls. Very short screens use a smaller thumbnail. Opening the active call or disconnecting hides the card and recovers its space. Long labels truncate while retaining their complete accessible description.

An active published screenshare or camera can appear as one muted live preview. Screen sharing has initial priority; the next-preview button cycles available streams. Navigation, member/presence updates and sidebar resizing retain the existing preview player. Stopping publication or ending the track removes it immediately, falling back to another available source. No media source means only return/disconnect controls remain.

The preview reuses tracks already received by the connected call. It never captures a device, creates a second audio path, joins another room or grants permission to view a disconnected/private room. Leaving the call clears the preview without stopping tracks owned by a different component. Safari/Android playback and real remote-media quality still require physical-device and deployment checks.

## Single participant cards

A screen share becomes the main view in the existing participant card instead of adding another card for that person. When their camera remains on, a bounded camera inset appears inside the same card. The card key and primary video element remain stable through camera/screen transitions and focus/grid changes. Stopping a share restores the camera/avatar view; it does not stop another call-owned track. The inset respects control/label space in short landscape windows.

## Local device checks

Voice & video updates the device list automatically on device changes, window focus and while the section is visible. There is no manual refresh button. The microphone meter uses the selected input, requesting access from Test microphone if the browser has not already granted it. It does not send or store the test. Leaving the section or hiding the document releases test-only input; an active call retains its own stream. The output meter measures Nexus call audio or the selected-output speaker test, not the whole operating-system audio mix. Unsupported output selection falls back to the system sound settings, without pretending a different output was selected.
