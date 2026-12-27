import { t } from './i18n.js';
// Decode large snapshots in bounded batches and yield to input between busy frames.
export const DIRECTORY_CONFIG=Object.freeze({batchSize:250,frameBudgetMs:6});
export async function expandDirectory(value,current=()=>true) {
  if(Array.isArray(value))return value;
  const {fields,rows}=value;
  let start=performance.now();
  for(let offset=0;offset<rows.length;offset+=DIRECTORY_CONFIG.batchSize) {
    if(!current())return [];
    const end=Math.min(rows.length,offset+DIRECTORY_CONFIG.batchSize);
    for(let i=offset;i<end;i++) {
      const row=rows[i];
      if(!row)continue;
      const user={};
      for(let j=0;j<fields.length;j++)user[fields[j]]=row[j];
      rows[i]=user;
    }
    if(end<rows.length && performance.now()-start>=DIRECTORY_CONFIG.frameBudgetMs) {
      await new Promise(resolve=>setTimeout(resolve,0));start=performance.now();
    }
  }
  return rows;
}
const memberOrder = new Intl.Collator(undefined,{sensitivity:'base'});
export const OWNER_DISPLAY_ID = '__owner__';
export function orderedRoles(server) {
  return [{id:OWNER_DISPLAY_ID,name:server.ownerRoleName||t('Server owner'),icon:server.ownerRoleIcon||'crown',iconCrop:server.ownerRoleIconCrop,color:server.ownerRoleColor||'#e6bf70',position:server.ownerRolePosition||0,displayMembers:Boolean(server.ownerRoleDisplay),ownerRole:true},...(server.roles||[])].sort((a,b)=>(a.position||0)-(b.position||0)||a.id.localeCompare(b.id));
}
// Each online member appears once, under their first enabled role in server order.
export function memberGroups(server,users) {
  const roles=orderedRoles(server).filter(role=>role.displayMembers),groups=roles.map(role=>({key:role.id,label:role.name,role,members:[]})),online={key:'online',label:t('Online'),members:[]},offline={key:'offline',label:t('Offline'),members:[]};
  const byId=new Map(users.map(user=>[user.id,user]));
  for(const member of server.members){const user={...(byId.get(member.userId)||{id:member.userId,displayName:'Nexus user',status:'offline'}),role:member.role,roleIds:member.roleIds||[],assignedRoles:member.roleIds?.length ? (server.roles||[]).filter(role=>member.roleIds.includes(role.id)) : []};
    if(['offline','invisible'].includes(user.status)){offline.members.push(user);continue;}
    const group=groups.find(group=>group.role.ownerRole?member.role==='owner':member.roleIds?.includes(group.key));(group||online).members.push(user);
  }
  for(const group of [...groups,online,offline])group.members.sort((a,b)=>memberOrder.compare(a.displayName,b.displayName)||a.id.localeCompare(b.id));
  return [...groups,online,offline].filter(group=>group.members.length);
}
