import { createInitialState, reduce, activeListing, activePhoto, getStats, visibleListings, openCount, validateLocalMetadata, ALLOWED_TYPES, MAX_BYTES } from './model.mjs';

const root = document.querySelector('#app');
const stats = document.querySelector('#stats');
const live = document.querySelector('#live');
const localUrls = new Set();
let state = createInitialState();
let fileJob = 0;
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
const icon = (name, size = 17) => {
  const paths = {
    check:'<path d="m5 12 4 4 10-10"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    warning:'<path d="M12 8v5m0 4h.01"/><path d="M10.3 4.7 2.8 18a1.5 1.5 0 0 0 1.3 2.2h15.8a1.5 1.5 0 0 0 1.3-2.2L13.7 4.7a2 2 0 0 0-3.4 0z"/>',
    upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
    undo:'<path d="M8 6 3 11l5 5M3 11h11a5 5 0 0 1 5 5v2"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 5 5 3-3 4 4"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    layers:'<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>'
  };
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
};
const button = (label, action, kind = 'secondary', options = {}) => '<button type="button" class="button '+kind+'" data-action="'+action+'" data-focus="'+(options.focus ?? action)+'"'+(options.disabled?' disabled':'')+'>'+ (options.icon?icon(options.icon):'')+escape(label)+'</button>';
const picture = (photo, className = '') => '<div class="picture '+className+'"><img src="'+escape(photo.src)+'" alt="'+escape(photo.alt)+'" decoding="async"></div>';
function photoState(photo) {
  if (photo.status === 'reviewed') return { text:'Reviewed', tone:'good', glyph:'check' };
  if (photo.status === 'clear') return { text:'No issue', tone:'neutral', glyph:'check' };
  return { text: photo.issue.severity === 'blocking' ? 'Action needed' : 'Review suggested', tone:photo.issue.severity === 'blocking' ? 'critical':'caution', glyph:'warning' };
}
function pill(text, tone, glyph) { return '<span class="pill '+tone+'">'+(glyph?icon(glyph,13):'')+escape(text)+'</span>'; }
function thumb(photo) {
  const active = photo.id === state.photoId, badge = photoState(photo);
  return '<button class="photo-card'+(active?' selected':'')+'" type="button" data-action="select-photo" data-id="'+escape(photo.id)+'" data-focus="photo-'+escape(photo.id)+'" aria-pressed="'+active+'" aria-label="'+escape(photo.label+', '+badge.text)+'">'+
    '<div class="thumb-image"><img src="'+escape(photo.src)+'" alt="" decoding="async"><span class="thumb-status '+badge.tone+'">'+icon(badge.glyph,15)+'</span></div>'+
    '<span class="thumb-label">'+escape(photo.label)+'</span><span class="thumb-caption">'+escape(badge.text)+'</span></button>';
}
function item(listing) {
  const count = openCount(listing), selected=listing.id===state.listingId;
  return '<button class="listing-row'+(selected?' selected':'')+'" type="button" data-action="select-listing" data-id="'+listing.id+'" data-focus="listing-'+listing.id+'" aria-pressed="'+selected+'" aria-label="'+escape(listing.title+', '+(count?count+' photos need guidance':'no open guidance'))+'">'+
    '<img src="'+escape(listing.photos[0].src)+'" alt="" width="45" height="45"><span class="listing-copy"><strong>'+escape(listing.title)+'</strong><span>'+escape(listing.code)+' · '+listing.photos.length+' photos</span></span>'+
    (count?'<span class="listing-count" aria-hidden="true">'+count+'</span>':'<span class="listing-ok" aria-hidden="true">'+icon('check')+'</span>')+'</button>';
}
function renderStats() {
  const data = getStats(state);
  stats.innerHTML = '<div><dt>Listings</dt><dd>'+String(data.listings).padStart(2,'0')+'</dd></div>'+
    '<div class="stat-attention"><dt>Need guidance</dt><dd>'+String(data.needsAttention).padStart(2,'0')+'</dd></div>'+
    '<div><dt>Reviewed here</dt><dd>'+String(data.reviewed).padStart(2,'0')+'</dd></div>';
}
function renderSidebar(listing) {
  const items = visibleListings(state);
  const filters = [['all','All'],['needs','Needs guidance'],['clear','No open guidance']];
  return '<aside class="listings" aria-label="Listings"><div class="sidebar-head"><p class="eyebrow">LISTINGS</p><h2>Review queue</h2><p>Choose an item to see individual feedback.</p></div>'+
    '<div class="filters" role="group" aria-label="Filter listings">'+filters.map(([id,label])=>'<button type="button" class="filter'+(state.filter===id?' active':'')+'" data-action="filter" data-id="'+id+'" data-focus="filter-'+id+'" aria-pressed="'+(state.filter===id)+'">'+label+'</button>').join('')+'</div>'+
    '<div class="listing-list">'+(items.length?items.map(item).join(''):'<p class="queue-empty">No listings match this filter.</p>')+'</div>'+
    '<div class="sidebar-note">'+icon('info')+'<p><strong>Demo data only</strong><br>Changes stay in this tab. No photos leave your device.</p></div></aside>';
}
function renderPreview(photo) {
  const preview=state.preview;
  return '<section class="preview-panel" aria-labelledby="preview-title"><div class="panel-top"><span class="step-index">02</span><div><h2 id="preview-title" tabindex="-1">Preview the replacement</h2><p>Compare the original and the proposed image before confirming.</p></div>'+pill('Not saved','caution')+'</div>'+
    '<div class="compare"><figure><figcaption><span>BEFORE</span> Original photo</figcaption>'+picture(photo,'compare-image')+'</figure><figure><figcaption><span>AFTER</span> Proposed replacement</figcaption>'+picture(preview,'compare-image after')+'</figure></div>'+
    '<div class="preview-info">'+icon('info')+'<div><strong>'+ (preview.kind==='local'?'File checks passed, content not evaluated':'Illustrated example of the recommended change')+'</strong><p>'+ (preview.kind==='local'?escape(preview.width+' × '+preview.height+' pixels. Check the original guidance yourself; no image analysis is performed.'):'This is a hand-authored synthetic example. Review the change yourself.')+'</p></div></div>'+
    '<div class="preview-actions">'+button('Cancel preview','cancel','secondary')+button('Confirm replacement','confirm','primary',{icon:'check'})+'</div></section>';
}
function renderError() {
  return state.error ? '<div class="error" role="alert" id="file-error" tabindex="-1">'+icon('warning')+'<div><strong>Photo not ready for preview</strong><p>'+escape(state.error)+'</p>'+button('Choose another image','upload','text',{icon:'upload'})+button('Dismiss','dismiss-error','text')+'</div></div>' : '';
}
function renderInspector(photo) {
  if (photo.status==='reviewed') return '<section class="inspector reviewed" aria-labelledby="inspector-title"><span class="step-index good-index">'+icon('check',22)+'</span><p class="eyebrow">REVIEW COMPLETE</p><h3 id="inspector-title" tabindex="-1">Replacement confirmed</h3><p class="inspector-text">You reviewed this photo in the prototype. This is not a marketplace approval.</p><div class="guidance">Your previous photo is available until you reset this demo.</div><div class="stack-actions">'+button('Review next issue','next','primary',{icon:'arrow'})+button('Undo replacement','undo','secondary',{icon:'undo'})+'</div></section>';
  if (photo.status==='clear') return '<section class="inspector reviewed" aria-labelledby="inspector-title"><span class="step-index good-index">'+icon('check',22)+'</span><p class="eyebrow">NO SAMPLE ISSUE</p><h3 id="inspector-title" tabindex="-1">Nothing to change here</h3><p class="inspector-text">This synthetic image has no predefined issue. It was not checked by a live moderation service.</p><div class="stack-actions">'+button('Review next issue','next','primary',{icon:'arrow'})+'</div></section>';
  const badge=photoState(photo);
  return '<section class="inspector" aria-labelledby="inspector-title"><div class="inspector-top"><span class="step-index">01</span>'+pill(badge.text,badge.tone,badge.glyph)+'</div><p class="eyebrow">PHOTO FEEDBACK</p><h3 id="inspector-title" tabindex="-1">'+escape(photo.issue.title)+'</h3><p class="inspector-text">'+escape(photo.issue.detail)+'</p>'+
    '<div class="guidance"><span>'+icon('check',19)+' WHAT TO CHANGE</span><p>'+escape(photo.issue.guidance)+'</p></div>'+
    renderError()+
    '<div class="stack-actions">'+button('Preview example','preview','primary',{icon:'arrow'})+button('Replace with local photo','upload','secondary',{icon:'upload'})+'</div><p class="small-note">JPEG, PNG or WebP · 10 MB max · 800 × 800 pixels minimum.<br>File checks are local; no automatic quality scoring.</p></section>';
}
function renderWorkspace(listing, photo) {
  if (!listing || !photo) return '<section class="workspace-panel empty" aria-labelledby="empty-title"><div class="empty-art">'+icon('layers',45)+'</div><p class="eyebrow">REVIEW QUEUE</p><h2 id="empty-title" tabindex="-1">No open guidance</h2><p>There are no listings in this filter. You can return to all listings, review your changes, or reset the demo.</p><div class="preview-actions">'+button('View all listings','all','primary')+'</div></section>';
  const badge=photoState(photo),issues=openCount(listing);
  return '<article class="workspace-panel" aria-labelledby="listing-title"><header class="listing-header"><div><p class="eyebrow">LISTING / '+escape(listing.code)+'</p><h2 id="listing-title">'+escape(listing.title)+'</h2><p>'+listing.photos.length+' photos · '+(issues?issues+' with open guidance':'No open guidance')+'</p></div>'+pill(issues?issues+' to review':'No open guidance',issues?'critical':'good',issues?'warning':'check')+'</header>'+
    '<div class="media-section"><div class="media-title"><h3>Listing photos</h3><span>Individual feedback</span></div><div class="photo-grid" role="group" aria-label="Listing photos">'+listing.photos.map(thumb).join('')+'</div></div>'+
    (state.preview? renderPreview(photo):
      '<div class="review-grid"><section class="photo-display" aria-label="Selected photo"><div class="display-head"><span>'+icon('image',18)+' '+escape(photo.label)+'</span>'+pill(badge.text,badge.tone,badge.glyph)+'</div>'+picture(photo,'main-image')+
      '<p class="photo-caption">'+(photo.status==='reviewed'?'Reviewed replacement in this local demo':photo.status==='clear'?'Synthetic photo with no predefined issue':'Original synthetic sample')+'</p></section>'+renderInspector(photo)+'</div>')+
    (state.preview?renderError():'')+
    '<input type="file" id="local-file" class="screen-reader-only" aria-label="Select replacement image from your device" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" tabindex="-1">'+
    '<div class="workspace-bottom"><span>'+icon('info',15)+' Review one photo at a time. Preview and cancel actions never change the listing.</span><span>01 / PHOTO DESK</span></div></article>';
}
function revokeUnused() {
  const active = new Set(state.listings.flatMap(l=>l.photos.flatMap(p=>[p.src,p.previous?.src])).filter(Boolean));
  if (state.preview) active.add(state.preview.src);
  for (const url of localUrls) if(!active.has(url)){URL.revokeObjectURL(url);localUrls.delete(url);}
}
function render(focus = '', announcement = state.notice) {
  renderStats();
  root.innerHTML = '<div class="desk-grid">'+renderSidebar(activeListing(state))+renderWorkspace(activeListing(state),activePhoto(state))+'</div>';
  if (announcement) live.textContent=announcement;
  revokeUnused();
  if (focus) {
    const target=focus.startsWith('#')?document.querySelector(focus):[...root.querySelectorAll('[data-focus]')].find(el=>el.dataset.focus===focus);
    if(target) target.focus({preventScroll:false});
    else if(focus==='#inspector-title')document.querySelector('#empty-title')?.focus();
  }
}
function dispatch(action, focus = '') {
  state=reduce(state,action);
  render(focus);
}
root.addEventListener('click', event => {
  const el=event.target.closest('button[data-action]');
  if(!el)return;
  switch(el.dataset.action) {
    case 'select-listing': dispatch({type:'SELECT_LISTING',id:el.dataset.id},el.dataset.focus); break;
    case 'select-photo': dispatch({type:'SELECT_PHOTO',id:el.dataset.id},el.dataset.focus); break;
    case 'filter': dispatch({type:'FILTER',value:el.dataset.id},el.dataset.focus); break;
    case 'all': dispatch({type:'FILTER',value:'all'},'filter-all'); break;
    case 'preview': dispatch({type:'PREVIEW_DEMO'},'#preview-title'); break;
    case 'cancel': dispatch({type:'CANCEL_PREVIEW'},'preview'); break;
    case 'confirm': dispatch({type:'CONFIRM_PREVIEW'},'#inspector-title'); break;
    case 'undo': dispatch({type:'UNDO'},'#inspector-title'); break;
    case 'next': dispatch({type:'NEXT_ISSUE'},activePhoto(state)?'#inspector-title':'#empty-title'); break;
    case 'dismiss-error': dispatch({type:'CLEAR_ERROR'},'upload'); break;
    case 'upload': document.querySelector('#local-file')?.click(); break;
  }
});
root.addEventListener('change', async event => {
  if(event.target.id!=='local-file') return;
  const file=event.target.files?.[0];if(!file)return;
  const ticket=++fileJob, listingId=state.listingId, photoId=state.photoId;
  const stillCurrent=()=>ticket===fileJob&&listingId===state.listingId&&photoId===state.photoId;
  if(!ALLOWED_TYPES.includes(file.type)||file.size<=0||file.size>MAX_BYTES) {
    const message=validateLocalMetadata({type:file.type,size:file.size,width:800,height:800});
    if(stillCurrent())dispatch({type:'FILE_ERROR',message},'#file-error');
    return;
  }
  const url=URL.createObjectURL(file);localUrls.add(url);
  try {
    const img=new Image();
    const loaded=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;});
    img.src=url;await loaded;
    if(!stillCurrent()){revokeUnused();return;}
    const metadata={type:file.type,size:file.size,width:img.naturalWidth,height:img.naturalHeight};
    const error=validateLocalMetadata(metadata);
    dispatch(error?{type:'FILE_ERROR',message:error}:{type:'PREVIEW_LOCAL',src:url,metadata},error?'#file-error':'#preview-title');
  }catch{
    if(stillCurrent())dispatch({type:'FILE_ERROR',message:'This image could not be opened. Choose another image and retry.'},'#file-error');else revokeUnused();
  }
});
document.querySelector('#reset-demo').addEventListener('click',()=>{
  ++fileJob;dispatch({type:'RESET'},'#listing-title');
  document.querySelector('#reset-demo').focus();
});
window.addEventListener('pagehide',()=>{for(const url of localUrls)URL.revokeObjectURL(url);});
render();
