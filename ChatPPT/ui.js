'use strict';
const $=id=>document.getElementById(id);
const paths={
  finance:'M8.5 3.1c1.4-2.2 5.6-2.2 7 0 2.7-.25 5.2 2.2 5.2 5 2.2 1.5 2.2 5.8 0 7.4-.1 3.2-2.7 5.6-5.3 5.3-1.6 2-5.5 2-7 0-2.8.1-5.3-2.4-5.3-5.3-2.2-1.5-2.2-5.9 0-7.4C3.2 5.3 5.6 2.9 8.5 3.1ZM14.6 8.6c-1.4-1.6-5.1-1.3-5.1.8 0 2.6 5.2 1.9 5.2 4.8 0 2.2-3.9 2.8-5.5.9M12 6.2v1.4m0 8.8v1.4',
  privateChat:'M2.5 12.1C6.4 8.5 17.6 8.5 21.5 12.1M5 10.7l1.4-5.2Q7 3 9.7 3h4.6q2.7 0 3.3 2.5l1.4 5.2M10.4 17.3a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0Zm9.8 0a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0M10.4 17q1.6-1.2 3.2 0',
  waveform:'M4.333 9.333v5.334 M9.667 4v16 M14.917 7v10 M20.083 10v4',
  reviewBranch:'M7 9v6M9.25 6.5a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm0 11a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm10 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0ZM19 12V9.5Q19 6.5 16 6.5H13.5m2.25-2.25L13.5 6.5l2.25 2.25',
  like:'M7.5 10v10H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h2.5Zm0 0c2-1.6 3.2-4.2 3.8-6.7C11.7 2 14 2.7 14 5.3L13.6 9H19c1.4 0 2.2 1 2 2.3l-1.4 6.4q-.5 2.3-3 2.3H7.5',
  panelRight:'M7 4.25h10q4 0 4 4v7.5q0 4-4 4H7q-4 0-4-4v-7.5q0-4 4-4Z M16 7.6v8.8',
  playLocal:'M8 5.5q0-1.5 1.4-.7l10 6.4q1.2.8 0 1.6l-10 6.4q-1.4.8-1.4-.7Z',
  user:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM15.5 9a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M5.8 19.5a6.8 5 0 0 1 12.4 0',
  gauge:'M5 19a10 10 0 1 1 14 0M11 13l5-5m-2 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  chart:'M3 20h18M6 16v-5m6 5V4m6 12V8',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.4',
  keys:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M9 15h6',
  sliders:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  eye:'M2 12Q5.5 5 12 5T22 12Q18.5 19 12 19T2 12ZM15.2 12A3.2 3.2 0 1 1 8.8 12A3.2 3.2 0 1 1 15.2 12Z',
  paint:'M20 4 9 14H6l1-3L17 2l3 2ZM8 14q1 6-6 7c2-2 0-6 4-7M12 20h9',
  bolt:'M13.7 1.9a1 1 0 0 1 1.6.95L14 9h6.1q1.6 0 .6 1.5L10.2 22.1a1 1 0 0 1-1.6-.95L10 15H4q-1.65 0-.6-1.5Z',
  infinity:'M12 12C9.6 9.4 7.8 7.9 5.9 7.9a4.1 4.1 0 1 0 0 8.2c4 0 8.2-8.2 12.2-8.2a4.1 4.1 0 1 1 0 8.2C16.2 16.1 14.4 14.6 12 12Z',
  doubleBolt:'M11.5 2 1.6 13.5h6L6.9 21 17 9.5h-6.2L11.5 2Z',
  buddy:'M12 2.4c-4 0-7.5 5.9-7.5 10.8S7 21.6 12 21.6s7.5-3.6 7.5-8.4S16 2.4 12 2.4ZM10 12v1m4-1v1',
  invite:'M4.4 9.2 19 3.1c1.5-.6 2.5.4 1.9 2l-5.7 14.8c-.5 1.3-2.1 1.4-2.8.1l-2.9-5.8-5.4-2.3c-1.4-.6-1.2-2.1.3-2.7ZM9.5 14.2 16 8',
  compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM15.5 8.5l-2 5-5 2 2-5 5-2Z',
  circleUser:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-6.3-2.4a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 1 1 5.4 0ZM6.5 18.6c.5-2.8 2.6-4 5.5-4s5 1.2 5.5 4',
  lifebuoy:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4.7 4.7 9 9m6 6 4.3 4.3m0-14.6L15 9m-6 6-4.3 4.3',
  logout:'M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M10 12h11m-5-5 5 5-5 5',
  download:'M12 3v11M7.5 10l4.5 4.5 4.5-4.5M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  branch:'M6 9v6m0 1c0-5 12-1 12-7M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0m0 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  left:'M14.8 5 8 12l6.8 7',right:'M9 5l7 7-7 7',min:'M5 12h14',max:'M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1Z',
  restore:'M9 8V5h10v10h-3M5 9h10v10H5Z',rightPanel:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM15 4v16',
  screen:'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 15h10',
  laptop:'M3 16V6.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2V16M3 16h18l1 2a1.4 1.4 0 0 1-1.25 2H3.25A1.4 1.4 0 0 1 2 18Z',
  folder:'M3 7a2 2 0 0 1 2-2h4l2.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  clock:'M4 7a8.8 8.8 0 1 1-1 7M12 6v6l-3 2',
  plug:'M17.2 19.35A9 9 0 1 1 21 12c0 3.9-3.45 5.5-6.25 3.2M8.05 13.1l5.1-5.1 1.7 1.7a3.6 3.6 0 0 1-5.1 5.1ZM9.3 11.85l-1.6-1.6m4.3-1.1-1.6-1.6',
  tiles:'M4 3h6v8H3V4q0-1 1-1M15 3h5v5h-5ZM3 15h6v6H3ZM13 12h8v8q0 1-1 1h-7Z',
  chat:'M5 17a8.5 8.5 0 1 1 4 3l-5 1ZM9 12h6m-3-3v6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.5 9a2.6 2.6 0 0 1 5.1.6c0 2-2.6 2-2.6 4M12 17v.1',
  shield:'M12 2 20 6v6q0 6-8 10-8-4-8-10V6ZM8.8 12l2 2 4.5-5',
  mic:'M8 6.333a4 4 0 0 1 8 0v4.334a4 4 0 0 1-8 0ZM4.667 13.667a7.94 7.94 0 0 0 14.666 0M12 18.667V22',
  dots:'M5 12h.2m6.6 0h.2m6.8 0h.2',check:'M5 12l5 5L20 6',
  pin:'M12 4l8 8m-1-1-5 5v4l-10-10h4l5-5M9 15l-6 6',
  thumbtack:'M16.6 1.95c1.46-.27 4.97 3.18 5.4 4.83.26 1.07-.14 1.9-.74 2.32l-4.6 3.23-1.03 5.16c-.39 2.19-2.27 3.27-4.03 1.51l-2.57-2.55-5.88 5.39a.94.94 0 0 1-1.34-1.34l5.43-5.84L4.76 12.2C3.22 10.6 3.8 8.72 6.1 8.31l5.03-.98 3.56-4.55a2.3 2.3 0 0 1 1.91-.83Z',
  unpin:'m3 3 18 18M5.8 8.1l-1 .2c-1.7.35-1.7 1.6-.65 2.7l8.85 8.8c1.09 1.1 2.4 1 2.7-.65l.17-.9M10 14l-7.1 7.12M10 6.1l4.65-4c.8-.65 1.65-.7 2.39 0L22 7a1.5 1.5 0 0 1-.05 2.1l-4.45 4.3',
  archive:'M3 9v8.2A3.8 3.8 0 0 0 6.8 21h10.4a3.8 3.8 0 0 0 3.8-3.8V9M9.5 12.5h5M4.3 3h15.4C21.36 3 22 3.8 22 5.7v1.6A1.55 1.55 0 0 1 20.4 9H3.6A1.55 1.55 0 0 1 2 7.3V5.7C2 3.8 2.64 3 4.3 3Z',
  restore:'M3 14v4a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-4M12 15V3m-5 5 5-5 5 5',
  text:'M5 3h10l4 4v14H5ZM9 11h6M9 15h6M14 3v5h5',
  code:'m7 6-6 6 6 6m10-12 6 6-6 6m-3-15-4 18',
  calendar:'M3 8h18M7 3v4m10-4v4M5 5H19a2 2 0 0 1 2 2v12q0 2-2 2H5a2 2 0 0 1-2-2V7q0-2 2-2Z',
  brand:'M12 4A8 8 0 0 1 20 12Q20 20 12 20H4L5.4 16A8 8 0 0 1 12 4Z M8.3 12h.2m3.4 0h.2m3.4 0h.2',
  panel:'M5 3.8h14a2.2 2.2 0 0 1 2.2 2.2v12a2.2 2.2 0 0 1-2.2 2.2H5A2.2 2.2 0 0 1 2.8 18V6A2.2 2.2 0 0 1 5 3.8Z M9 4v16',
  codePanel:'M6.8 4.2h10.4q3.8 0 3.8 3.8v8q0 3.8-3.8 3.8H6.8Q3 19.8 3 16V8q0-3.8 3.8-3.8Z M8.1 4.3v15.4',
  funnel:'M3 6h18M6 12h12M9 18h6',
  library:'M8.7 5.95q.16-3.5 3.3-3.25l5.95.48q3.05.25 2.8 3.56l-.66 8.08q-.18 2.16-2.14 2.74M6.65 6.67l5-.32q1.06-.07 1.84.64l3.45 3.02q.8.7.86 1.8l.36 5.48q.2 3.24-3 3.46l-7.1.44q-3.26.22-3.49-3.02l-.53-8.08q-.2-3.21 2.61-3.42ZM12.3 6.6l.14 2.3q.12 1.94 2.08 1.81l2.64-.16',
  moreGrid:'M3.85 7a3.15 3.15 0 1 1 6.3 0 3.15 3.15 0 1 1-6.3 0ZM13.85 7a3.15 3.15 0 1 1 6.3 0 3.15 3.15 0 1 1-6.3 0ZM3.85 17a3.15 3.15 0 1 1 6.3 0 3.15 3.15 0 1 1-6.3 0ZM13.85 17a3.15 3.15 0 1 1 6.3 0 3.15 3.15 0 1 1-6.3 0Z',
  draft:'M5 10V5q0-2 2-2h10q2 0 2 2v5M4 11h16a1.5 1.5 0 0 1 0 3H4a1.5 1.5 0 0 1 0-3ZM4 21h.1M8 21h.1M12 21h.1M16 21h.1M20 21h.1',
  dot:'M6.3 6.4c.8-3.5 4.6-4.9 7.65-2.3 4-.61 7 2.39 6.06 6.1 2.41 2.79 1.07 6.3-2.08 7.55-.95 3.43-4.76 4.76-7.54 2.3-4 .65-6.99-2.06-6.1-6.16-2.49-2.82-1.26-6.27 2.01-7.49ZM6.7 11.4q.98-2.3 3.26-.77m3.22-.74q1.15-2.33 3.2-.86',
  edit:'M9.85 4.82H7.7q-3.88 0-3.88 3.88v8.45q0 3.88 3.88 3.88h8.3q3.9 0 3.9-3.88V15M8.9 15.87l.79-3.6 6.85-6.86a2.36 2.36 0 0 1 3.34 3.34l-6.85 6.85Z',
  search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5',
  gear:'M10 3l.5-1h3l1.1 2.6 2 .9 2.7-.9 2 3.2-1.9 2.2.1 2.7 2 2.3-2 3.4-2.9-.6-2.2 1.5-.6 2.7h-3.6l-.8-2.7-2-1.3-3 .6-1.8-3.4 1.9-2.3V10L2.7 8l1.7-3.4 3 .9 2.1-1Z M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0',
  down:'M6 9l6 6 6-6',
  ghost:'M3 11a9 9 0 0 1 1-3.3M6.5 5a9 9 0 0 1 3-1.7M13 3a9 9 0 0 1 3.5 1.2M19 6.3a9 9 0 0 1 1.7 3.3M21 13a9 9 0 0 1-1.1 3.5M17.6 19a9 9 0 0 1-3.5 1.8M11 21l-2.7-1.2-5.1 1.1L4 16l-.7-1.4',
  plus:'M4 12h16M12 4v16', send:'M12 20V4m-7 7 7-7 7 7',
  stop:'M6 6h12v12H6z', close:'M6 6l12 12M6 18 18 6',
  copy:'M9 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM4 16a2 2 0 0 1-1-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2',
  retry:'M3.5 11a8.5 8.5 0 1 1 2.2 7M3.5 4.5V11H10',
  trash:'M3 6h18 M9 6V3h6v3M5 6l1.2 13q.1 2 2 2h7.6q1.9 0 2-2L19 6M10 10v7m4-7v7'
};
function icon(el,name,label){
  el.querySelector('svg')?.remove();
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name]);
  if(name==='stop'||name==='thumbtack')path.setAttribute('fill','currentColor');
  if(name==='thumbtack')path.setAttribute('stroke','none');
  svg.append(path);el.prepend(svg);
  if(label)el.setAttribute('aria-label',label);
  if(el.hasAttribute('aria-label'))el.title=el.getAttribute('aria-label');
  return el;
}
for(const el of document.querySelectorAll('[data-icon]'))icon(el,el.dataset.icon);
function element(tag,cls='',text=''){
  const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
}
function action(name,label,onclick){
  const n=icon(element('button','icon'),name,label);n.onclick=onclick;return n;
}
const key='pocket.v1',bridge=window.chrome?.webview;
function read(k){try{return localStorage.getItem(k);}catch{return null;}}
const saved=new Chat(read(key));
let db=saved,toastTimer,replyEl,lazySave,removeId,skyBusy=false;
const box=$('prompt'),thread=$('thread'),small=matchMedia('(max-width:800px)');
function toast(msg){
  $('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').hidden=true,3500);
}
function write(k,v){
  try{localStorage.setItem(k,v);return true;}catch{toast('本地空间不足，最近的更改可能无法保存。');return false;}
}
function persist(){
  clearTimeout(lazySave);lazySave=null;
  if(db===saved&&!saved.unreadable)write(key,saved.save());
}
window.addEventListener('pagehide',persist);
const system=matchMedia('(prefers-color-scheme:dark)');
function theme(){
  const v=$('theme').value;
  document.documentElement.dataset.appearance=v==='auto'?(system.matches?'dark':'light'):v;
  for(const b of document.querySelectorAll('[data-skin]'))b.setAttribute('aria-pressed',String(b.dataset.skin===v));
}
$('theme').value=read('pocket.theme')||'dark';
$('theme').onchange=()=>{write('pocket.theme',$('theme').value);theme();};
system.onchange=theme;theme();
$('power').value=read('pocket.power')==='lean'?'lean':'normal';
const lessMotion=matchMedia('(prefers-reduced-motion: reduce)');
const preferredMotion=read('pocket.motion');
$('motion').value=['on','auto','off'].includes(preferredMotion)?preferredMotion:'on';
function syncMotion(){
  const option=$('motion').value;
  const off=(option==='auto'&&lessMotion.matches)||$('power').value==='lean'||option==='off';
  document.body.dataset.motion=off?'off':'on';
  if(off)for(const a of document.getAnimations())if(a.id==='feedback')a.cancel();
}
lessMotion.onchange=syncMotion;
$('motion').onchange=()=>{write('pocket.motion',$('motion').value);syncMotion();};
function budget(){
  syncMotion();
  const lean=$('power').value==='lean';
  saved.lean=db.lean=lean;
  $('budget').textContent=lean?'最多 2 个 CPU 线程，2,048 Token 上下文。空闲 1 分钟后释放模型内存。':'最多 4 个 CPU 线程，4,096 Token 上下文。空闲 5 分钟后释放模型内存。';
}
$('power').onchange=()=>{
  budget();write('pocket.power',$('power').value);
  bridge?.postMessage(JSON.stringify({type:'unload',id:'mode'}));
};
budget();
for(const d of document.querySelectorAll('dialog'))d.onclick=e=>{
  const r=d.getBoundingClientRect();
  if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
};
function rail(open){
  if(small.matches)document.body.classList.toggle('drawer',open);
  else{document.body.classList.toggle('compact',!open);write('pocket.side',open?'open':'closed');}
  document.dispatchEvent(new Event('railchange'));
}
if(read('pocket.side')==='closed')document.body.classList.add('compact');
small.onchange=()=>document.body.classList.remove('drawer');
$('expand').onclick=()=>rail(true);
$('keep').onclick=()=>$('remove').close();
$('confirm').onclick=()=>{
  $('remove').close();
  if(saved.active?.id===removeId&&saved.busy)stop();
  saved.remove(removeId);
  if(!saved.unreadable)write(key,saved.save());
  render();
};
function filter(show){
  $('filter').hidden=!show;
  if(show){rail(true);$('query').focus();$('query').select();}
  else{$('query').value='';historyList();}
}
$('search').onclick=()=>filter($('filter').hidden);
$('query').oninput=()=>historyList();
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&!$('popup').hidden){
    if($('speed-menu')&&!$('speed-menu').hidden){e.preventDefault();closeSpeeds();return;}
    const trigger=popup.dataset.mention?box:owner;
    closePop();trigger?.focus({preventScroll:true});return;
  }
  if(e.ctrlKey&&e.code==='Comma'){e.preventDefault();openSettings();return;}
  if(!$('settings').hidden){
    if(e.key==='Escape'){e.preventDefault();closeSettings();}
    return;
  }
  if(e.isComposing||e.keyCode===229)return;
  if(e.ctrlKey&&!e.altKey&&((e.shiftKey&&e.code==='KeyS')||(!e.shiftKey&&e.code==='KeyB'))){
    e.preventDefault();rail(!isOpen());return;
  }
  if(e.ctrlKey&&e.shiftKey&&!e.altKey&&e.code==='KeyM'){
    e.preventDefault();$('speed').click();return;
  }
  if(e.ctrlKey&&e.key.toLowerCase()==='k'){e.preventDefault();filter(true);}
  if(e.ctrlKey&&((e.shiftKey&&e.code==='KeyO')||(!e.shiftKey&&e.code==='KeyN'))){
    e.preventDefault();$('new').click();return;
  }
  if(e.altKey&&!e.ctrlKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();$(e.key==='ArrowLeft'?'prev':'next').click();return;
  }
  if(e.key==='Escape'){
    if(!$('filter').hidden)filter(false);
    else if(document.body.classList.contains('drawer'))rail(false);
    else if(db.busy)stop();
  }
});
function formatted(node,source){
  node.replaceChildren();
  const tick=String.fromCharCode(96);
  source.split(tick.repeat(3)).forEach((section,i)=>{
    if(i%2){
      const pre=element('pre');
      pre.append(element('code','',section.replace(/^[\w+#.-]*\n/,'').trimEnd()));
      node.append(pre);return;
    }
    const chunks=section.replace(/^#{1,5}\s+(.+)$/gm,'**$1**').split(/(\*\*.+?\*\*|\x60[^\x60\n]+\x60)/g);
    for(const c of chunks){
      if(c.startsWith('**')&&c.endsWith('**')&&c.length>4)node.append(element('strong','',c.slice(2,-2)));
      else if(c.startsWith(tick)&&c.endsWith(tick)&&c.length>2)node.append(element('code','',c.slice(1,-1)));
      else node.append(document.createTextNode(c));
    }
  });
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);toast('已复制');}
  catch{toast('复制失败，请选中文字后按 Ctrl + C。');}
}
let replyActivity=null,activityTimer;
const expandedActivities=new WeakSet();
function updateActivity(details,a,stored){
  const result=a?.result||stored;
  const running=!!a&&!result;
  const heading=details.querySelector('summary span');
  const label=running?a.label(performance.now()):ReplyActivity.caption(result);
  if(heading.textContent!==label)heading.textContent=label;
  details.classList.toggle('running',running);
  const {turns,reviewed}=a||stored;
  const context=turns?'已参考前 '+turns+' 轮对话':'已读取本轮问题';
  const count=a?.listItems;
  const progress=a?.loading?'正在准备本地模型':
    running?(reviewed?(count?'正在核对内容和 '+count+' 项清单要求':'正在按原问题核对候选回答'):
      count?'正在整理 '+count+' 个要点':'正在组织回答'):
    reviewed?'已在本机完成拟答与复核':a?'正在输出回答':'已在本机生成回答';
  const body=details.lastElementChild;
  if(body.children[1]?.textContent!==progress)
    body.replaceChildren(element('div','',context),element('div','',progress));
}
function activityPanel(msg,question){
  const a=msg.pending?replyActivity:null;
  const stored=ReplyActivity.read(msg.activity);
  if(!a&&!stored)return null;
  const details=element('details','reply-activity'),heading=element('summary');
  heading.append(element('span'));details.append(heading,element('div','activity-list'));
  details.open=expandedActivities.has(msg);
  details.ontoggle=()=>{if(details.open)expandedActivities.add(msg);else expandedActivities.delete(msg);};
  updateActivity(details,a,stored);
  if(!msg.pending&&!msg.stopped&&!msg.error){
    const check=ReplyActivity.structure(question,msg.content);
    if(check)details.lastElementChild.append(element('div','',check));
  }
  return details;
}
function paintActivity(){
  const panel=replyEl?.previousElementSibling;
  if(replyActivity&&panel?.classList.contains('reply-activity'))updateActivity(panel,replyActivity,null);
}
function clearActivity(){
  clearInterval(activityTimer);replyActivity=null;
}
function showMessage(msg,last,question){
  const turn=element('section','turn '+msg.role),bubble=element('div','bubble');
  turn.append(bubble);
  if(msg.role==='user'){bubble.textContent=msg.content;return turn;}
  const activity=activityPanel(msg,question);
  if(activity)turn.prepend(activity);
  if(msg.pending){
    bubble.classList.add('pending');bubble.textContent=msg.content;
    bubble.dataset.status='正在回复';replyEl=bubble;
    return turn;
  }
  formatted(bubble,msg.content);
  if(msg.error||msg.stopped)turn.append(element('div',msg.error?'note error':'note',msg.error||'已停止生成'));
  const tools=element('div','tools');
  if(msg.content)tools.append(action('copy','复制',()=>copy(msg.content)));
  if(db.mode==='codex'&&msg.content&&!msg.stopped&&!msg.error){
    const like=action('like','有帮助',()=>{
      msg.helpful=!msg.helpful;
      like.setAttribute('aria-pressed',String(msg.helpful));
      persist();
      toast(msg.helpful?'已在本机标为有帮助':'已取消标记');
    });
    like.setAttribute('aria-pressed',String(!!msg.helpful));
    tools.append(like);
  }
  if(last)tools.append(action('retry','重新生成',()=>attempt(()=>db.retry())));
  turn.append(tools);return turn;
}
function bottom(){thread.scrollTop=thread.scrollHeight;}
function atEnd(){return thread.scrollTop+thread.clientHeight>=thread.scrollHeight-85;}
function update(){
  const btn=$('send');
  const voice=!db.busy&&!box.value.trim();
  const state=db.busy?'stop':voice?'waveform':'send';
  btn.disabled=false;
  if(btn.dataset.state!==state){
    btn.dataset.state=state;
    icon(btn,state,db.busy?'停止生成':voice?'开始语音':'发送消息');
  }
  $('copy-example').disabled=db.busy||saved.unreadable;
  updateLocalLocks();
}
function resize(){
  const composer=$('composer');
  composer.classList.remove('long');box.style.height='auto';
  if(db.mode==='chat'){
    const css=getComputedStyle(box);
    const single=parseFloat(css.lineHeight)+parseFloat(css.paddingTop)+parseFloat(css.paddingBottom);
    if(box.scrollHeight>Math.max(single,parseFloat(css.minHeight))+1)composer.classList.add('long');
  }
  box.style.height=box.scrollHeight+'px';update();
  if(db.mode==='chat'){
    // The composer grows around its centre, so move the greeting by half the increase.
    const rise=Math.max(0,(composer.getBoundingClientRect().height-44)/2);
    $('main').style.setProperty('--intro-rise',rise+'px');
  }
}
function render(scroll=true){
  const row=db.active,tmp=db!==saved&&!db.sample;
  const before=thread.scrollTop;
  $('main').classList.toggle('empty',!row);
  updateShell(tmp,row);
  $('private').setAttribute('aria-pressed',String(tmp));
  $('private').title=tmp?'关闭临时聊天':'新建临时聊天';
  $('private').setAttribute('aria-label',$('private').title);
  $('sample-info').hidden=!db.sample;
  $('hint').hidden=!tmp;
  $('hint').textContent=tmp?'这次对话不会保存在聊天记录中。':'ChatPPT 在本机运行，重要信息请核实。';
  document.title=(tmp?'临时聊天':row?.title||'ChatPPT')+' · 本地助手';
  const msgs=row?.messages||[];
  $('messages').replaceChildren(...msgs.map((m,i)=>showMessage(m,i===msgs.length-1,msgs[i-1]?.content)));
  historyList();turnMap();update();
  if(scroll)bottom();else thread.scrollTop=before;
}
let quotaJobId=null;
function attempt(fn){
  if(!bridge){toast('请打开文件夹里的「ChatPPT.exe」使用离线模型。');return;}
  if(skyBusy){toast('Skydive 正在回复。请等它完成或在浮窗中停止。');return;}
  try{
    const wasEmpty=!db.active;
    if(!ensureLocalModel())return;
    const permit=quotaPermit(db.mode,powers[db.mode].effort);
    if(!permit)return;
    const job=Object.assign(fn(),localOptions(modelPreferencesLocal,db.lean));
    quotaJobId=permit.count?job.id:null;
    clearActivity();
    const chosen=powers[db.mode];
    const question=job.messages.at(-1).content;
    job.reviewTokens=ReplyActivity.budget(chosen.effort,$('local-review').value,job.lean,question);
    job.listItems=ReplyActivity.listSize(question);
    if(chosen.effort!=='即时'){
      replyActivity=new ReplyActivity(job.messages.length,performance.now());
      replyActivity.listItems=job.listItems;
      activityTimer=setInterval(paintActivity,450);
    }
    if(wasEmpty&&db===saved)track();
    box.value='';resize();persist();render();
    bridge.postMessage(JSON.stringify(job));box.focus();
  }catch(e){if(!db.busy)clearActivity();toast(e.message);}
}
function stop(){
  const event=db.stop();
  clearActivity();
  quotaJobId=null;
  if(event){bridge?.postMessage(JSON.stringify(event));persist();render(atEnd());}
}
function send(){
  if(db.busy||!box.value.trim())return;
  const prompt=pickerCommand(box.value);
  if(prompt)attempt(()=>db.send(prompt));
}
$('send').onclick=()=>db.busy?stop():$('send').dataset.state==='waveform'?
  pick('语音模式',[],'离线版暂不支持语音对话。你可以使用系统听写，将语音转换成文字后发送。ChatPPT 不会开启麦克风。'):send();
box.oninput=e=>{
  resize();
  if(e.isComposing)return;
  const before=box.value.slice(0,box.selectionStart);
  if(e.inputType==='insertText'&&e.data==='@'&&/(^|\s)@$/.test(before)){
    if(owner!==$('add'))$('add').click();
    popup.dataset.mention=String(box.selectionStart);
  }else if(popup.dataset.mention)closePop();
};
box.onkeydown=e=>{
  const submit=$('submit-key').value==='enter'||e.ctrlKey;
  if(e.key==='Enter'&&submit&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();send();}
};

$('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(file.size>2800||!/\.(txt|md)$/i.test(file.name)){toast('请选择 2.7 KB 以内的 TXT 或 Markdown 文件。');return;}
  try{
    const next=box.value+(box.value?'\n':'')+await file.text();
    if(bytes(next)>2800){toast('合并后的消息太长了，请分段发送。');return;}
    box.value=next;resize();box.focus();
  }catch{toast('无法读取这份文本。');}
};
bridge?.addEventListener('message',({data})=>{
  if(!db.job||db.job.id!==data.id)return;
  if(data.type==='status'){
    replyEl.dataset.status=data.value;
    replyActivity?.update(data.value,performance.now());paintActivity();return;
  }
  const stick=atEnd();
  if(!db.receive(data.id,data.type,data.value))return;
  if(db.busy){
    if(replyActivity&&!replyActivity.result&&data.type==='delta'&&data.value){
      db.active.messages.at(-1).activity=replyActivity.finish(performance.now());
      clearInterval(activityTimer);paintActivity();
    }
    replyEl.textContent=db.active.messages.at(-1).content;
    if(stick)bottom();
    if(!lazySave)lazySave=setTimeout(()=>{lazySave=null;persist();},850);
  }else{
    clearActivity();
    const charge=quotaJobId===data.id&&data.type==='done'&&!db.active.messages.at(-1).error;
    quotaJobId=null;
    if(charge)completeQuota();
    persist();lazySave=null;render(stick);
  }
});
