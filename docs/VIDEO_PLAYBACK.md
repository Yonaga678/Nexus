# Original file playback and image controls

Nexus 2.56.0 stores and serves uploaded files unchanged. The server does not decode, transcode, resize, recompress or create playback copies. It does not spawn FFmpeg or any external media command. Live camera/screen calls continue through the existing WebRTC engine.

## Storage and resource use

Multipart uploads stream to the configured upload directory. Resumable uploads retain their existing bounded chunk workflow. Commit stores a file record containing name, MIME type, size, owner, purpose, conversation and access references. SQLite does not hold the uploaded media payload. Signature checks read a small bounded header to classify supported containers; they do not decode the file.

`/files/:id` serves the stored original with its original MIME type. Native HTTP byte ranges and HEAD requests remain available, so the browser can seek without the application loading the entire movie into memory. Files, images and documents still consume disk, bandwidth and metadata operations. Removing conversion is not a guarantee that a small host supports hundreds of simultaneous large transfers. Keep the existing upload size, disk reserve, resumable-part and rate limits in `server/config.js` appropriate for the host.

No background worker, durable conversion enqueue, historical file scan, conversion retry, compatibility cache maintenance or viewer status timer runs. There are no active FFmpeg/VIDEO_COMPAT/VIDEO_CACHE settings in `.env.example` or server configuration.

## Viewer behavior and access

The in-app viewer opens the original URL. Browser-native audio/video controls provide play, pause and seeking. Decoded video dimensions are contained within the available viewport, including short landscape screens. Opening and navigating media retains the existing access, spoiler and attachment restrictions.

A file extension/container does not guarantee browser codec support. Unsupported or damaged original video produces a clear decoding message instead of waiting for a converted file. A permitted Download action retrieves the same original for a compatible local player. The viewer does not offer a download when channel permissions prohibit it. Browser/OS codecs determine which videos can play; Nexus does not alter the source to add codec compatibility.

All streams and download tickets retain authentication, conversation membership, private-channel, block and download-policy checks. Knowing a file URL does not grant access. Original files remain private/no-store and are not added to a service-worker offline cache. Profile/server artwork continues to use stored positioning metadata and CSS crop geometry without rewriting the uploaded image.

For images, use the wheel to zoom around the cursor and the primary mouse button to pan within the enlarged bounds. Fit resets zoom and scroll. Closing or navigating removes image interactions. Browser Ctrl/pinch zoom and native touch scrolling remain available; image gestures are not attached to audio/video controls.

## Updating an existing installation

Apply the complete ZIP, preserve the private `.env`, `data/` and configured external paths, restart the Node service and reload clients. Existing accounts, channels, file IDs, original uploads and all other schema-18 records remain compatible. No database reset or media migration is required. Old private FFmpeg/video settings are ignored.

The historical `video_jobs` schema is retained for data compatibility. Old job rows and any old private cache directories are left untouched; no new code schedules, scans or resumes them, and no route serves a cached derivative. Old `?variant=compat` file links now resolve to the authorized original. Legacy playback-status endpoints retain access checks and return a terminal `ORIGINAL_ONLY` response, so older viewers stop waiting rather than restarting work.

These unused historical files can be handled separately by the host after backup; this update does not delete user storage. Image-viewer changes do not affect camera capture, microphone/screen tracks, WebRTC encoding or live-call navigation.
