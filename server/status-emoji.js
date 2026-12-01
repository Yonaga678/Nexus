'use strict';
const {validEmoji}=require('./reactions');
// One native grapheme or an authorized custom emoji; status text stays separate.
const STATUS_EMOJI_LIMIT=24;
const graphemes=new Intl.Segmenter('en',{granularity:'grapheme'});
const STATUS_USER_SELECT=`SELECT u.*,e.id AS statusEmojiId,e.name AS statusEmojiName,e.fileId AS statusEmojiFileId,f.mime AS statusEmojiType FROM users u
 LEFT JOIN server_expressions e ON e.id=CASE WHEN substr(u.customStatusEmoji,1,7)='custom:' THEN substr(u.customStatusEmoji,8) ELSE NULL END AND e.kind='emoji' AND e.deletedAt IS NULL
 AND EXISTS (SELECT 1 FROM members m WHERE m.serverId=e.serverId AND m.userId=u.id)
 LEFT JOIN files f ON f.id=e.fileId`;
function nativeStatusEmoji(value){return typeof value==='string'&&value.length<=STATUS_EMOJI_LIMIT&&validEmoji(value)&&/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value)&&[...graphemes.segment(value)].length===1;}
function publicStatusEmoji(row){
 const value=row.customStatusEmoji||'';
 if(!value.startsWith('custom:'))return {customStatusEmoji:nativeStatusEmoji(value)?value:'',customStatusEmojiAsset:null};
 return row.statusEmojiId?{customStatusEmoji:value,customStatusEmojiAsset:{id:row.statusEmojiId,name:row.statusEmojiName,kind:'emoji',url:`/files/${row.statusEmojiFileId}?status=${encodeURIComponent(row.id)}`,type:row.statusEmojiType}}:{customStatusEmoji:'',customStatusEmojiAsset:null};
}
module.exports={STATUS_USER_SELECT,nativeStatusEmoji,publicStatusEmoji};
