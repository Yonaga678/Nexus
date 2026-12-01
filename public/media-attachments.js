// Expressions stay inline; only member-uploaded pictures and videos use the viewer.
export function isExpressionMedia(file={}) {return Boolean(file.kind==='sticker'||file.expressionId||file.gifId||file.provider||String(file.id||'').startsWith('giphy:')||String(file.url||'').startsWith('/assets/gifs/'));}
export function isViewerAttachment(file={}) {return !isExpressionMedia(file)&&/^(image|video)\//.test(file.type||'')&&/^\/files\/[a-zA-Z0-9_-]+$/.test(file.url||'');}
