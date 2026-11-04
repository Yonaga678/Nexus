// Outside clicks and sheet gestures are reserved for read-only dialogs.
// Unknown/new dialog types keep their contents until an explicit close request.
export const MODAL_POLICY = Object.freeze({
  passiveTypes: Object.freeze(['profile', 'image-viewer', 'server-rules', 'channel-topic', 'search', 'incoming', 'release-notes']),
});
export function canDismissModal({ type = '', hasForm = false, dirty = false, busy = false } = {}, reason = 'explicit') {
  if (busy) return false;
  if (reason === 'explicit' || reason === 'escape') return true;
  return !hasForm && !dirty && MODAL_POLICY.passiveTypes.includes(type.split(':')[0]);
}
