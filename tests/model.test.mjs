import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState,reduce,activePhoto,activeListing,getStats,visibleListings,validateLocalMetadata,MIN_PIXELS,MAX_BYTES} from '../src/model.mjs';
const go=(s,type,extra={})=>reduce(s,{type,...extra});
test('synthetic catalog has per-photo issues, separate listings and exact review counts',()=>{
 const s=createInitialState();assert.deepEqual(getStats(s),{listings:3,needsAttention:3,reviewed:0,clear:4});
 assert.equal(activeListing(s).id,'field-lamp');assert.equal(activePhoto(s).issue.title,'Product is cut off');
 const next=go(s,'SELECT_PHOTO',{id:'lamp-detail'});assert.equal(activePhoto(next).issue.title,'Detail is hard to see');
});
test('preview is reversible; no mutation or premature change',()=>{
 const s=createInitialState(),original=activePhoto(s).src;
 let n=go(s,'PREVIEW_DEMO');
 assert.equal(activePhoto(n).src,original);assert.equal(activePhoto(n).status,'needs-review');assert.equal(n.preview.src,'assets/lamp-main-fixed.svg');
 assert.equal(getStats(n).needsAttention,3);assert.equal(go(n,'SELECT_LISTING',{id:'pour-over'}).listingId,'field-lamp');
 n=go(n,'CANCEL_PREVIEW');assert.equal(n.preview,null);assert.equal(activePhoto(n).src,original);assert.equal(getStats(n).reviewed,0);assert.equal(s.preview,null);
});
test('explicit confirmation changes one photo only; undo restores its original and feedback',()=>{
 let s=createInitialState(),unrelated=s.listings[0].photos[1];
 s=go(go(s,'PREVIEW_DEMO'),'CONFIRM_PREVIEW');
 assert.equal(activePhoto(s).status,'reviewed');assert.equal(activePhoto(s).src,'assets/lamp-main-fixed.svg');assert.deepEqual(s.listings[0].photos[1],unrelated);
 assert.deepEqual(getStats(s),{listings:3,needsAttention:2,reviewed:1,clear:4});
 s=go(s,'UNDO');assert.equal(activePhoto(s).src,'assets/lamp-main.svg');assert.equal(activePhoto(s).issue.code,'frame-crop');assert.equal(getStats(s).needsAttention,3);
});
test('file validation rejects unsupported, oversized, unreadable and low-resolution images',()=>{
 assert.match(validateLocalMetadata({type:'text/plain',size:4,width:900,height:900}),/JPEG/);
 assert.match(validateLocalMetadata({type:'image/png',size:MAX_BYTES+1,width:900,height:900}),/10 MB/);
 assert.match(validateLocalMetadata({type:'image/png',size:30,width:MIN_PIXELS-1,height:900}),/800/);
 assert.equal(validateLocalMetadata({type:'image/png',size:100,width:900,height:900}),null);
 let s=go(createInitialState(),'PREVIEW_LOCAL',{src:'https://example.invalid/x',metadata:{type:'image/png',size:100,width:900,height:900}});assert(s.error);assert.equal(s.preview,null);
 s=go(s,'FILE_ERROR',{message:'Image could not be opened.'});assert.match(s.error,/opened/);assert.equal(getStats(s).needsAttention,3);
 s=go(s,'CLEAR_ERROR');assert.equal(s.error,'');
});
test('local replacement remains a blob preview until human confirmation and has no AI scoring',()=>{
 let s=createInitialState();s=go(s,'PREVIEW_LOCAL',{src:'blob:example',metadata:{type:'image/webp',size:10,width:800,height:900}});
 assert.equal(s.preview.kind,'local');assert.equal(activePhoto(s).src,'assets/lamp-main.svg');
 s=go(s,'CONFIRM_PREVIEW');assert.equal(activePhoto(s).replacementKind,'local');assert.equal(activePhoto(s).status,'reviewed');
 s=go(s,'UNDO');assert.equal(activePhoto(s).replacementKind,null);assert.equal(activePhoto(s).status,'needs-review');
});
test('filters and next issue lead to an empty review queue after all manual reviews',()=>{
 let s=go(createInitialState(),'FILTER',{value:'clear'});assert.deepEqual(visibleListings(s).map(l=>l.id),['weekender']);
 s=go(s,'FILTER',{value:'needs'});assert.deepEqual(visibleListings(s).map(l=>l.id),['field-lamp','pour-over']);
 for(let i=0;i<3;i++){s=go(go(go(s,'PREVIEW_DEMO'),'CONFIRM_PREVIEW'),'NEXT_ISSUE')}
 assert.equal(getStats(s).needsAttention,0);assert.equal(getStats(s).reviewed,3);assert.equal(visibleListings(s).length,0);assert.equal(activePhoto(s),null);
 s=go(s,'FILTER',{value:'all'});assert.equal(visibleListings(s).length,3);assert(activePhoto(s));
 s=go(s,'RESET');assert.deepEqual(getStats(s),{listings:3,needsAttention:3,reviewed:0,clear:4});
});
test('confirmation with no staged preview cannot alter state; clear photos cannot be replaced implicitly',()=>{
 let s=createInitialState();assert.equal(go(s,'CONFIRM_PREVIEW'),s);
 s=go(s,'SELECT_PHOTO',{id:'lamp-angle'});assert.equal(go(s,'PREVIEW_DEMO'),s);assert.equal(go(s,'UNDO'),s);
});
test('navigation and filtering never silently discard pending preview',()=>{
 let s=go(createInitialState(),'PREVIEW_DEMO');const staged=s.preview;
 s=go(s,'FILTER',{value:'clear'});assert.equal(s.filter,'all');assert.equal(s.preview,staged);assert.match(s.notice,/cancel/);
 s=go(s,'NEXT_ISSUE');assert.equal(s.photoId,'lamp-main');assert.equal(s.preview,staged);
});
