import { html as uiHTML, t } from './i18n.js';
import * as UI from './ui.js';
import { icon } from './icons.js';

// Reader geometry lives in styles.css; thresholds apply to both scroll layouts.
export const COMMUNITY_VIEW_CONFIG=Object.freeze({endTolerance:3,topicLimit:8000,sectionInset:20});
export function channelTopicMarkup(state,server,channel) {
  return uiHTML`<header class="topic-heading"><span>${UI.channelGlyph(channel,20)}</span><div><h2 id="modal-title">Channel topic</h2><p class="topic-channel-name" title="${UI.escape(channel.name)}">#${UI.escape(channel.name)}</p></div></header><article class="topic-document prose" tabindex="0" aria-label="Full channel topic">${UI.serverMarkdown(state,channel.topic||t('This channel has no topic yet.'),server)}</article>`;
}
export function rulesDialogMarkup(state,server,{join=false,invite=''}={}) {
  const sections=[],hasRules=Boolean(server.rules?.trim());
  const text=hasRules?server.rules:t('The owner has not added server rules yet.');
  const content=UI.serverMarkdown(state,text,server,{document:true,interactive:!join}).replace(/<h([1-6])>(.*?)<\/h\1>/g,(html,level,title)=>{
    const id='rules-section-'+sections.length;sections.push({id,title:title.replace(/<[^>]*>/g,'')});return uiHTML`<h${level} id="${id}">${title}</h${level}>`;
  });
  const sectionLinks=sections.map(section=>uiHTML`<button type="button" data-action="rules-section" data-id="${section.id}">${section.title}</button>`).join('');
  const description=UI.serverMarkdown(state,server.description||t('A place for your community.'),server,{interactive:false});
  const memberCount=Number(server.memberCount??server.members?.length??0),members=`${memberCount.toLocaleString('en-US')} ${memberCount===1?t('member'):t('members')}`;
  return uiHTML`<div class="community-rules-layout" data-rules-version="${UI.escape(server.rulesVersion||'')}" data-server="${UI.escape(server.id)}" data-invite="${UI.escape(invite)}" data-join-required="${join}">
    <aside class="community-rules-sidebar"><div class="community-rules-server">${UI.serverImagePreview(server,{verified:true})}</div><div class="community-rules-details"><div class="prose">${description}</div><p>${members}</p></div>${sections.length>1?uiHTML`<details class="community-rule-sections" open><summary>Sections</summary><nav aria-label="Rule sections">${sectionLinks}</nav></details>`:''}</aside>
    <section class="community-rules-main"><header><h2 id="modal-title">${join?t('Before you join'):t('Server rules')}</h2><p>${join?(hasRules?t('Read the rules before joining.'):t('Meet this community before joining.')):t('Guidelines for this community.')}</p></header>
      <div class="community-rules-scroll" data-join-rule-scroll tabindex="0" aria-label="Server rules">
        <details class="rules-mobile-summary"><summary>${UI.serverAvatar(server)}<span><span class="server-reader-name"><strong>${UI.escape(server.name)}</strong>${UI.serverBadgeMarkup(server,{compact:true})}</span><small>${members}</small></span>${icon('chevron',18)}</summary><div class="rules-mobile-about"><div class="prose">${description}</div>${sections.length>1?uiHTML`<nav aria-label="Rule sections">${sectionLinks}</nav>`:''}</div></details>
        <article class="server-rules prose">${content}</article>
      </div>
      ${join?uiHTML`<footer class="community-rules-footer">${hasRules?uiHTML`<p class="field-hint" data-rules-progress role="status">Scroll to the end to continue.</p><label class="checkbox-row join-rule-ack"><input type="checkbox" data-rules-accepted disabled><span>I have read and agree to the server rules.</span></label>`:''}<div class="modal-footer"><button type="button" class="button-secondary" data-action="close-modal">Cancel</button><button type="button" class="button-primary" data-action="confirm-server-join" data-id="${UI.escape(server.id)}" ${hasRules?'disabled':''}>Join server ${icon('arrow',18)}</button></div></footer>`:''}
    </section></div>`;
}
export function scrollToRuleSection(root,id,{smooth=false}={}) {
  if(!/^rules-section-\d+$/.test(id||''))return false;
  const target=root?.querySelector('#'+id),reader=target?.closest('.community-rules-scroll');if(!reader)return false;
  const summary=reader.querySelector('.rules-mobile-summary');
  if(summary&&getComputedStyle(summary).display!=='none')summary.open=false;
  const main=reader.closest('.community-rules-main'),surface=main&&getComputedStyle(main).overflowY==='auto'?main:reader;
  const top=surface.scrollTop+target.getBoundingClientRect().top-surface.getBoundingClientRect().top-COMMUNITY_VIEW_CONFIG.sectionInset;
  surface.scrollTo({top:Math.max(0,top),behavior:smooth?'smooth':'instant'});return true;
}
export class JoinRuleReader {
  constructor(getRoot) {this.getRoot=getRoot;this.cleanup=null;}
  attach() {
    this.detach();const root=this.getRoot(),layout=root?.querySelector('[data-join-required="true"]');if(!layout)return;
    const reader=layout.querySelector('[data-join-rule-scroll]'),checkbox=layout.querySelector('[data-rules-accepted]'),join=layout.querySelector('[data-action=confirm-server-join]'),progress=layout.querySelector('[data-rules-progress]');
    // Empty rulebooks have no acceptance gate. The backend verifies real rules.
    if(!checkbox)return;
    const main=reader.closest?.('.community-rules-main');let reached=false;
    const update=()=>{
      if(!reader.isConnected)return;
      // Very short/keyboard viewports use one continuous main scroller, keeping
      // the whole document usable instead of leaving a few pixels for reading.
      const continuous=main&&getComputedStyle(main).overflowY==='auto';
      const atEnd=continuous?reader.getBoundingClientRect().bottom<=main.getBoundingClientRect().bottom+COMMUNITY_VIEW_CONFIG.endTolerance:reader.scrollHeight-reader.clientHeight-reader.scrollTop<=COMMUNITY_VIEW_CONFIG.endTolerance;
      reached ||= atEnd;checkbox.disabled=!reached;join.disabled=!reached||!checkbox.checked;
      const text=reached?t('Ready to join when you confirm.'):t('Scroll to the end to continue.');if(progress.textContent!==text)progress.textContent=text;
    };
    reader.addEventListener('scroll',update,{passive:true});main?.addEventListener('scroll',update,{passive:true});checkbox.addEventListener('change',update);
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(update):null;observer?.observe(reader);if(reader.firstElementChild)observer?.observe(reader.firstElementChild);if(reader.lastElementChild)observer?.observe(reader.lastElementChild);if(main)observer?.observe(main);
    update();this.cleanup=()=>{reader.removeEventListener('scroll',update);main?.removeEventListener('scroll',update);checkbox.removeEventListener('change',update);observer?.disconnect();};
  }
  accepted() {const root=this.getRoot();return Boolean(root?.querySelector('[data-rules-accepted]:checked:not(:disabled)'));}
  detach() {this.cleanup?.();this.cleanup=null;}
}
