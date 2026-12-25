'use strict';
const $=id=>document.getElementById(id);
const kinds={all:'全部',animal:'动物横穿',site:'道路施工',machine:'异型工程车',person:'招手停车'};
const cam={L0:'左前',F0:'前视',R0:'右前',L1:'左侧',R1:'右侧',L2:'左后',B0:'后视',R2:'右后'};
const grid=['L0','edit','R0','L1','F0','R1','L2','B0','R2'];
const modes={all:'九宫格',compare:'前视对比',edit:'编辑成片',F0:'前视原片'};
const desc={...cam,...modes,orig:'原视频',ref:'参考图'};
const editions=[['all','全部'],['a','A 批 · 48'],['b','B 批 · 18'],['c','C 近景 · 32']];
const pad=n=>String(n).padStart(2,'0');
let rows=[],list=[],current=null,batch='all',cat='all',mode='all',videos=[],seq=0,playing=false,ready=false,frame=0,speed=1,timer,autoresume=false;
const tag=(name,text,cls)=>{const node=document.createElement(name);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node};
const btn=(txt,action,cls)=>{const b=tag('button',txt,cls);b.onclick=action;return b};
function icon(k){const v=document.createElementNS('http://www.w3.org/2000/svg','svg');const u=document.createElementNS(v.namespaceURI,'use');u.setAttribute('href','#i-'+k);v.append(u);v.setAttribute('aria-hidden','true');return v}
function url(k,c=current){
 const root='media/';
 if(k==='orig')return root+c.src+'/original.mp4';
 if(k in cam)return root+c.src+'/'+k+'.mp4';
 const assets={thumb:'thumb.webp',ref:'ref.png',small:'ref.webp',poster:'poster.webp',all:'all.mp4',edit:'edit.mp4'};
 // C reuses the matching A reference. All camera paths already share the source ID.
 const owner=(k==='small'||k==='ref')&&c.id[0]==='c'?c.pair:c.id;
 return root+owner+'/'+assets[k];
}
function dl(a,k){
 a.href=url(k);
 const name=({'orig':'前视原视频','F0':'前视原片_网页版本','all':'九宫格同步','edit':'编辑成片','ref':'参考图'})[k]||cam[k]+'实拍_CAM_'+k;
 a.download=current.id.toUpperCase()+'_'+current.label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]+/g,'_')+'_'+name+(k==='ref'?'.png':'.mp4');
 return a;
}
function files(){
 const box=$('fileList');box.replaceChildren();
 $('fileTitle').textContent=current.id.toUpperCase()+' · '+current.label;
 for(const k of ['orig','edit','L0','R0','L1','R1','L2','R2','B0','all','ref']){
  const a=dl(tag('a',({orig:'前视原视频',edit:'前视编辑成片',all:'同步九宫格',ref:'参考图原图 · PNG'})[k]||cam[k]+'实拍'),k);
  a.append(icon('dl'));a.dataset.stream=k;box.append(a);
 }
 showDialog('files');
}
function filter(resetScroll=false){
 const s=$('query').value.trim().toLowerCase();
 const matches=c=>!s||(c.label+c.id+kinds[c.kind]+(c.id[0]==='c'?'近景':'')).toLowerCase().includes(s);
 const scope=rows.filter(c=>batch==='all'||c.id[0]===batch);
 if(!scope.some(c=>cat==='all'||c.kind===cat))cat='all';
 const selected=scope.filter(c=>cat==='all'||c.kind===cat);
 list=selected.filter(matches);$('total').textContent=list.length+' 组';
 const cats=Object.entries(kinds).map(([k,name])=>{
  const b=btn(name,()=>{cat=k;filter(true)});
  const num=scope.filter(c=>k==='all'||k===c.kind).length;
  b.disabled=num===0;b.dataset.kind=k;b.setAttribute('aria-pressed',String(k===cat));b.append(tag('span',num));return b;
 });
 $('categories').replaceChildren(...cats);
 $('batches').replaceChildren(...editions.map(([k,name])=>{
  const b=btn(name,()=>{batch=k;filter(true)});b.dataset.batch=k;b.setAttribute('aria-pressed',String(k===batch));return b;
 }));
 $('list').replaceChildren(...list.map(c=>{
  const b=btn(null,()=>{select(c,true);if(matchMedia('(max-width:820px)').matches)window.scrollTo({top:0,behavior:'smooth'})},'entry');
  b.dataset.id=c.id;b.title=c.label;
  const t=tag('img');t.loading='lazy';t.decoding='async';t.src=url('thumb',c);t.alt='';
  const label=tag('div');label.append(tag('small',c.id.toUpperCase()+'  ·  '+kinds[c.kind]+(c.id[0]==='c'?' · 近景':'')),tag('b',c.label));b.append(t,label);return b;
 }));
 if(resetScroll)$('list').scrollTop=0;
 $('stage').hidden=!list.length;$('none').hidden=!!list.length;
 if(!list.length){stop();return;}
 $('prev').disabled=$('next').disabled=list.length<2;
 if(!list.includes(current))select(list[0],true);
 else if(!videos.length)select(current,true);
 else {highlight();syncLocation();}
}
function highlight(){
 for(const el of $('list').children)el.setAttribute('aria-current',String(el.dataset.id===current.id));
 if(window.innerWidth>820){
  const b=$('list').querySelector('[aria-current=true]'),box=$('list');
  if(b){const br=b.getBoundingClientRect(),r=box.getBoundingClientRect();
   if(br.bottom>r.bottom||br.top<r.top)box.scrollTop+=br.top-r.top-(r.height-br.height)*.45;}
 }
}
function syncLocation(){
 const u=new URL(location.href);
 if(batch==='all')u.searchParams.delete('batch');
 else u.searchParams.set('batch',batch);
 u.searchParams.set('case',current.id);
 if(location.href!==u.href)history.replaceState({},'',u);
}
function variantFor(row){
 const id=row.id[0]==='c'?row.pair:row.id[0]==='a'?'c'+row.id.slice(1):null;
 return rows.find(c=>c.id===id&&c.src===row.src);
}
function select(row,autoplay=true,at=0){
 current=row;highlight();
 const code=row.id.toUpperCase();
 $('code').textContent=code;$('label').textContent=(row.id[0]==='c'?'近景 · ':'')+row.label;
 document.title=code+' · '+row.label+' | Roadview';
 $('ref').src=url('small');$('ref').alt=row.label+'参考图';
 dl($('original'),'orig');dl($('edit'),'edit');dl($('refDL'),'ref');
 const c=row.credit;
 $('source').replaceChildren(credit(c));
 $('byline').replaceChildren(credit(c));
 if(c.author)$('byline').append(' · '+c.author);
 if(c.license)$('byline').append(' · '+c.license);
 // Preserve the historical A/B links, even when the same A also has a closer edit.
 $('twin').hidden=!row.pair||row.id[0]==='c';
 if(!$('twin').hidden)$('twin').querySelector('span').textContent='同一原片 · 查看 '+row.pair.toUpperCase();
 const peer=variantFor(row),link=$('variant');
 link.hidden=!peer;
 if(peer){
  link.href='?batch='+peer.id[0]+'&case='+peer.id;
  link.dataset.variant=peer.id;
  link.querySelector('span').textContent=(peer.id[0]==='c'?'看近景 ':'看原版 ')+peer.id.toUpperCase();
  link.title='在同一帧切换到 '+peer.id.toUpperCase();
 }else{
  link.removeAttribute('href');delete link.dataset.variant;
 }
 syncLocation();
 playMode(mode,at,autoplay);
}
function credit(c){
 if(c.url&&/^https?:\/\//.test(c.url)){
  const a=tag('a',c.source+' ↗');a.href=c.url;a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 return tag('span',c.source);
}
function step(d){
 if(list.length<2)return;
 select(list[(list.indexOf(current)+d+list.length)%list.length]);
}
function showFrame(n){
 frame=Math.max(0,Math.min(56,n));$('time').textContent=pad(frame+1)+' / 57';$('line').value=frame;$('line').style.setProperty('--done',frame/56*100+'%');
}
function status(on){
 playing=on;$('play').setAttribute('aria-label',on?'暂停':'播放');
 $('play').replaceChildren(icon(on?'pause':'play'));
}
function stop(){
 status(false);videos.forEach(v=>v.pause());
}
function start(){
 if(!videos.length)return;
 status(true);if(!ready)return;
 const id=seq;
 Promise.all(videos.map(v=>v.play())).catch(err=>{
  if(id===seq&&err.name!=='AbortError'){stop();if(err.name!=='NotAllowedError')$('retry').hidden=false;}
 });
}
function toggle(){playing?stop():start()}
function jump(n){
 const target=Math.max(0,Math.min(n,56));
 showFrame(target);videos.forEach(v=>{if(v.readyState>=1)v.currentTime=target/8;});
}
function tick(){
 const v=videos[0];
 if(playing&&ready&&v&&!v.seeking&&v.readyState>=2){
  const t=v.currentTime;const n=Math.min(56,Math.floor(t*8+.0001));if(n!==frame)showFrame(n);
  if(videos.length===2){
   const b=videos[1];
   if(!b.seeking&&b.readyState>=2&&Math.abs(b.currentTime-t)>.0625)b.currentTime=t;
  }
 }
 requestAnimationFrame(tick);
}
function pick(k){playMode(k,frame,playing)}
function controls(){
 $('modes').replaceChildren(...Object.entries(modes).map(([key,text])=>{
  const b=btn(text,()=>pick(key));b.dataset.mode=key;
  if(key==='all'||key==='compare')b.prepend(icon(key==='all'?'grid':'compare'));
  if(key==='edit')b.prepend(tag('i',null,'dot'));
  b.setAttribute('aria-pressed',String(key===mode));return b;
 }));
 const cams=grid.map(k=>{
  if(k==='F0'){
   const car=tag('div',null,'car');
   car.innerHTML='<svg viewBox="0 0 24 34" aria-hidden="true"><rect x="4.5" y="2" width="15" height="30" rx="5" fill="#2a3538"/><path d="M7 10Q12 7 17 10l-1 4H8zM8 23h8l1 4Q12 29 7 27z" fill="currentColor"/><path d="M2 13h2m16 0h2"/></svg>';return car;
  }
  const key=k==='edit'?'F0':k;
  const b=btn(cam[key],()=>pick(key));b.title='查看'+cam[key]+'相机实拍';b.dataset.camera=key;b.setAttribute('aria-pressed',String(mode===key));return b;
 });
 $('cams').replaceChildren(...cams);
 const d=mode==='compare'?'edit':mode;
 dl($('download'),d);$('download').querySelector('span').textContent='下载'+desc[d];
 $('viewInfo').textContent=mode==='all'?'上方正中为前视成片 · 其余 8 路实拍':mode==='compare'?'左侧原片 · 右侧成片 · 8 fps':mode==='edit'?'前视成片 · 832 × 480 · 8 fps':cam[mode]+'实拍  ·  CAM_'+mode+'  ·  8 fps';
}
function playMode(k,at,go){
 const g=++seq;
 stop();ready=false;clearTimeout(timer);
 for(const v of videos){v.removeAttribute('src');v.load();}
 videos=[];mode=k;status(go);controls();showFrame(at);
 const screen=$('screen');
 screen.className=k==='compare'?'compare':'';
 screen.replaceChildren();
 $('loading').hidden=$('retry').hidden=true;
 timer=setTimeout(()=>{if(g===seq&&!ready&&$('retry').hidden)$('loading').hidden=false;},450);
 const streams=k==='compare'?['F0','edit']:[k];
 const loaded=()=>{
  if(g!==seq||ready||videos.length!==streams.length||videos.some(v=>v.readyState<2))return;
  ready=true;clearTimeout(timer);$('loading').hidden=true;
  if(frame!==0)jump(frame);
  if(playing)start();
 };
 for(const stream of streams){
  const v=tag('video');v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;v.preload='auto';
  v.defaultPlaybackRate=v.playbackRate=speed;v.title=desc[stream];v.setAttribute('aria-label',desc[stream]);
  v.addEventListener('loadeddata',loaded);v.addEventListener('canplay',loaded);
  v.addEventListener('error',()=>{if(g===seq){stop();clearTimeout(timer);$('loading').hidden=true;$('retry').hidden=false;}});
  v.onclick=toggle;if(stream==='all')v.poster=url('poster');
  v.src=url(stream);videos.push(v);screen.append(v);
 }
 if(k==='all'){
  grid.forEach((key,i)=>{
   const b=btn(null,()=>pick(key),'tile'+(key==='edit'?' edited':''));
   b.style.top=(Math.floor(i/3)*100/3)+'%';b.style.left=((i%3)*100/3)+'%';
   b.dataset.focus=key;b.title='放大'+desc[key];
   b.append(tag('span',desc[key]),icon('zoom'));screen.append(b);
  });
 }else{
  streams.forEach(key=>screen.append(tag('span',desc[key]+(key in cam&&key!=='F0'?' · 实拍':''),'tag'+(key==='edit'?' edited':''))));
 }
}
function showDialog(id){
 autoresume=playing;stop();$(id).showModal();
}
for(const d of document.querySelectorAll('dialog')){
 d.onclose=()=>{if(autoresume)start();};
 d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}};
}
$('help').onclick=()=>showDialog('guide');
$('downloads').onclick=files;
$('refZoom').onclick=$('reference').onclick=()=>{$('large').src=url('ref');showDialog('photo')};
$('next').onclick=()=>step(1);$('prev').onclick=()=>step(-1);
$('line').oninput=()=>{stop();jump(+$('line').value)};
$('rate').onchange=()=>{speed=+$('rate').value;videos.forEach(v=>v.playbackRate=speed)};
$('back').onclick=()=>{stop();jump(frame-1)};
$('forward').onclick=()=>{stop();jump(frame+1)};
$('play').onclick=toggle;$('retry').onclick=()=>playMode(mode,frame,true);
$('query').oninput=()=>filter(true);
function reset(){cat=batch='all';$('query').value='';filter(true)}
$('reset').onclick=reset;
$('variant').onclick=e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
 const peer=variantFor(current);
 if(!peer)return;
 e.preventDefault();
 const at=frame,go=playing;
 current=peer;batch=peer.id[0];$('query').value='';
 filter(true);select(peer,go,at);
};
$('twin').onclick=()=>{current=rows.find(r=>r.id===current.pair);reset();select(current)};
$('full').onclick=async()=>{
 const p=$('player');
 if(document.fullscreenElement){await document.exitFullscreen();return;}
 if(p.classList.contains('big')){p.classList.remove('big');return}
 try{await p.requestFullscreen();}catch{p.classList.add('big');}
};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')$('player').classList.remove('big');
 if(e.target.matches('input,select,textarea')||document.querySelector('dialog[open]')||$('stage').hidden)return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();stop();jump(frame+(e.key==='ArrowLeft'?-1:1))}
});
(async()=>{
 try{
  const r=await fetch('data.json?v=98-1',{cache:'no-cache'});if(!r.ok)throw Error('index');
  rows=await r.json();if(rows.length!==98)throw Error('cases');
  const params=new URL(location.href).searchParams;
  const id=(params.get('case')||'').toLowerCase();
  const requested=(params.get('batch')||'').toLowerCase();
  batch=editions.some(([key])=>requested===key)?requested:'all';
  const scope=rows.filter(c=>batch==='all'||c.id[0]===batch);
  current=scope.find(row=>row.id===id)||scope[0];
  filter();tick();
 }catch(e){$('label').textContent='场景加载失败，请刷新重试';console.error(e)}
})();
