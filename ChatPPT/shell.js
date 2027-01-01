'use strict';
const popup=$('popup');
let owner=null;
function closePop(){
  delete popup.dataset.mention;
  popup.removeAttribute('aria-labelledby');
  if(owner){owner.setAttribute('aria-expanded','false');owner=null;}
  popup.hidden=true;
}
function showPopup(anchor,style='',content){
  closePop();
  owner=anchor;
  owner.setAttribute('aria-expanded','true');
  popup.className=style;
  popup.setAttribute('role',style==='power'?'group':'menu');
  popup.replaceChildren(content);
  popup.hidden=false;
  const r=anchor.getBoundingClientRect(),{height:h,width:w}=popup.getBoundingClientRect();
  const endAligned=style==='power'||style==='models'||anchor===$('speed');
  const flyout=style==='more'&&r.right+w+10<innerWidth;
  const x=flyout?r.right+4:style==='mode'?6:endAligned?r.right-w:style==='approval'?r.left+1.3333:r.left;
  const gap=style==='mode'||style==='approval'?6:style==='power'?9:endAligned?8:3;
  const preferAbove=endAligned||style==='approval';
  const above=(preferAbove&&r.top>=h+gap+8)||(r.bottom+gap+h>innerHeight-6&&r.top>innerHeight-r.bottom);
  const y=flyout?r.top-5:above?r.top-h-gap:r.bottom+gap;
  popup.style.left=Math.max(6,Math.min(x,innerWidth-w-8))+'px';
  popup.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+'px';
  popup.style.transformOrigin=(endAligned?'right':'left')+(above?' bottom':' top');
  popup.scrollTop=0;
  feedback(popup,[{opacity:0,transform:'translateY('+(above?3:-3)+'px) scale(.965)'},{opacity:1,transform:'none'}],135);
}
function option(label,run,symbol='',meta='',selected=false){return {label,run,symbol,meta,selected};}
function menu(anchor,items,style=''){
  if(owner===anchor&&!popup.hidden){closePop();return;}
  const content=document.createDocumentFragment();
  for(const item of items){
    if(!item){content.append(element('hr'));continue;}
    if(typeof item==='string'){content.append(element('div','subtitle',item));continue;}
    const btn=element('button',item.symbol==='trash'?'danger':'');
    btn.setAttribute('role','menuitem');
    if(item.symbol)icon(btn,item.symbol);
    const info=element('span','popup-info');
    info.append(element('span','',item.label));
    if(item.meta)info.append(element('small','',item.meta));
    btn.append(info);
    if(item.selected)btn.append(icon(element('i','marked'),'check'));
    btn.onclick=()=>{
      const at=Number(popup.dataset.mention);
      if(at&&owner===$('add')&&box.value[at-1]==='@'){
        box.setRangeText('',at-1,at,'end');resize();
      }
      closePop();item.run();
    };
    content.append(btn);
  }
  showPopup(anchor,style,content);
}
document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target)&&!owner?.contains(e.target))closePop();});
window.addEventListener('resize',closePop);
popup.onkeydown=e=>{
  if(e.target.type==='range')return;
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  const buttons=popup.classList.contains('approval')?'[role=menuitemradio]':'button:enabled';
  const btns=[...popup.querySelectorAll(buttons)].filter(btn=>btn.getClientRects().length);
  if(!btns.length)return;
  e.preventDefault();
  const pos=btns.indexOf(document.activeElement);
  btns[(pos+(e.key==='ArrowDown'?1:-1)+btns.length)%btns.length].focus();
};
function pick(title,items,note=''){
  const list=$('pick-content');
  $('pick-title').textContent=title;
  list.replaceChildren();
  if(note)list.append(element('p','',note));
  for(const item of items){
    const btn=element('button','tool-row');
    if(item.symbol)icon(btn,item.symbol);
    const text=element('span','',item.label);
    if(item.meta)text.append(element('small','',item.meta));
    btn.append(text);btn.onclick=()=>{$('picker').close();item.run();};list.append(btn);
  }
  $('picker').showModal();
}
$('picker').querySelector('button').onclick=()=>$('picker').close();
function entry(title,value,save){
  $('entry-title').textContent=title;
  $('entry-value').value=value;
  $('entry-form').onsubmit=e=>{
    e.preventDefault();const str=$('entry-value').value.trim();
    if(!str)return;
    $('entry').close();save(str);
  };
  $('entry').showModal();$('entry-value').select();
}
$('entry-cancel').onclick=()=>$('entry').close();
const drafts=new Map();
const stack=[];let cursor=-1;
function locationState(){return {id:db.active?.id||null,mode:db.mode,project:db.project};}
function buttons(){
  $('prev').disabled=cursor<=0;
  $('next').disabled=cursor>=stack.length-1;
}
function track(){
  const here=locationState(),prev=stack[cursor];
  if(!prev||prev.id!==here.id||prev.mode!==here.mode||prev.project!==here.project){
    stack.splice(cursor+1);cursor=stack.push(here)-1;
  }
  buttons();
}
function draftKey(){return db.active?.id||db.mode+'_'+(db.project||'');}
function openRow(id,temporary=false,mode=db.mode,project=null,remember=true){
  const previousMode=db.mode;
  if(!$('settings').hidden)closeSettings();
  if(db.busy)stop();
  if(db===saved||db.sample){
    const k=draftKey();
    if(box.value)drafts.set(k,box.value);else drafts.delete(k);
  }
  closePop();
  db=temporary?new Chat():findExample(id)||saved;
  db.lean=saved.lean;
  if(id&&db.items.some(i=>i.id===id))db.open(id);else db.start(mode,project);
  if(db.mode!==previousMode)listScope='all';
  if(!temporary&&remember)track();
  box.value=temporary?'':drafts.get(draftKey())||'';
  filter(false);persist();
  document.body.classList.remove('drawer');
  render();resize();box.focus();
}
function go(delta){
  const dest=stack[cursor+delta];
  if(!dest)return;
  cursor+=delta;buttons();
  openRow(dest.id,false,dest.mode,dest.project,false);
}
$('prev').onclick=()=>go(-1);$('next').onclick=()=>go(1);
function switchMode(mode){
  if(mode===db.mode&&!db.active&&db===saved)return;
  openRow(null,false,mode,mode==='codex'||db.mode==='codex'?null:db.project);
}
$('model').onclick=()=>menu($('model'),[
  option('ChatGPT',()=>switchMode('chat'),'','创建、学习和探索',db.mode!=='codex'),
  option('Codex',()=>switchMode('codex'),'','构建、调试和发布',db.mode==='codex')
],'mode');
for(const id of ['top-new','new'])$(id).onclick=()=>openRow(null,false,db.mode,db.project);
$('private').onclick=()=>openRow(null,db===saved||db.sample,'chat');
$('chats').onclick=()=>switchMode('chat');
$('copy-example').onclick=saveExample;
$('dot').onclick=()=>db.mode==='codex'?switchMode('chat'):pick('dot',[
  template('整理想法','请把我的想法整理成几个有先后顺序的要点。','edit'),
  template('拆解目标','请给出今天就能开始的三个小步骤。我的目标是','calendar')
],'这是本机的提示词示例，不会在后台操作电脑。');
$('finance').onclick=()=>pick('财务',[
  template('活动预算','请把以下活动支出按类别整理成预算表，并计算总计。','chart'),
  template('对比两种方案','请按一次性费用和每月成本列出两种方案的区别。','text')
],'本地演示使用你输入的文字，不连接银行账户。请勿输入卡号等敏感信息。');
const isOpen=()=>small.matches?document.body.classList.contains('drawer'):!document.body.classList.contains('compact');
function layoutHeader(){
  const open=isOpen(),state=navigationState(db.mode,open,small.matches);
  $('collapse').hidden=!state.top;
  $('expand').hidden=!state.expand;
  $('top-new').hidden=!state.create;
  for(const id of ['collapse','expand'])$(id).setAttribute('aria-expanded',String(open));
  $('collapse').setAttribute('aria-label',open?'隐藏侧边栏':'显示侧边栏');
  $('top-new').setAttribute('aria-label','新聊天');
}
document.addEventListener('railchange',()=>{closePop();layoutHeader();resize();});
small.addEventListener('change',layoutHeader);
$('sidebar').addEventListener('transitionend',e=>{if(e.target===$('sidebar'))resize();});
$('collapse').onclick=()=>rail(!isOpen());
$('backdrop').onclick=()=>rail(false);
const folded=new Set();
const extended=new Set();
let listScope='all';
const railScroll=$('history').closest('.side-scroll');
function updateRailFade(){
  railScroll.classList.toggle('more-below',railScroll.scrollHeight-railScroll.clientHeight-railScroll.scrollTop>1);
}
railScroll.addEventListener('scroll',updateRailFade,{passive:true});
const railObserver=new ResizeObserver(updateRailFade);
for(const section of [railScroll,$('history'),$('navigation')])railObserver.observe(section);
const sectionsKey='pocket.codex.folds';
function loadSections(){
  try{
    const data=JSON.parse(read(sectionsKey));
    return new Map(Object.entries(data||{}).filter(([,collapsed])=>typeof collapsed==='boolean'));
  }catch{return new Map();}
}
const sectionFolds=loadSections();
function setFold(id,collapsed){
  sectionFolds.set(id,collapsed);
  write(sectionsKey,JSON.stringify(Object.fromEntries(sectionFolds)));
}
function startProject(id){
  setFold(id,false);
  listScope='all';
  openRow(null,false,'codex',id);
}
$('list-filter').onclick=()=>menu($('list-filter'),[
  ...[['all','全部聊天'],['recent','未分组'],['projects','项目'],['pinned','置顶'],['archived','已归档的聊天']].map(([id,label])=>
    option(label,()=>{listScope=id;filter(false);$('history').closest('.side-scroll').scrollTop=0;},'','',listScope===id)),
  null,option('新建项目',createFolder,'plus'),
  option('已安排',()=>$('scheduled').click(),'clock'),
  option('插件',plugins,'plug')
]);
function folderName(id){return db.folders().find(f=>f.id===id)?.name;}
function createFolder(){
  entry('新建项目','',name=>{
    if(db!==saved)openRow(null);
    const id=saved.addProject(name);
    if(db.mode==='codex')startProject(id);else openRow(null,false,db.mode,id);
  });
}
function chooseProject(){
  if(db!==saved)openRow(null);
  const opts=[option('新建项目',createFolder,'plus')];
  for(const f of saved.folders(db.mode))opts.push(option(f.name,()=>openRow(null,false,db.mode,f.id),'folder','',db.project===f.id));
  if(db.project)opts.push(option('不在项目中工作',()=>openRow(null,false,db.mode),'close'));
  return opts;
}
function openProjects(){pick('项目',chooseProject(),'在本机按项目整理聊天。');}
$('library').onclick=()=>pick('资料空间',[
  option('笔记',()=>{if(small.matches)rail(false);showNotes(true);},'rightPanel'),
  option('项目',openProjects,'folder'),
  option('搜索聊天',()=>filter(true),'search')
],'查看本机的笔记、项目和聊天。');
const more=$('more-nav');
function openMore(){menu(more,[
  option('项目',openProjects,'folder'),
  option('已安排',()=>$('scheduled').click(),'clock'),
  option('站点',()=>$('sites').click(),'tiles')
],'more');}
let moreTimer,hoverOpened=false;
function cancelMoreTimer(){clearTimeout(moreTimer);}
more.addEventListener('pointerenter',e=>{
  cancelMoreTimer();
  if(e.pointerType!=='mouse'||e.buttons||owner)return;
  moreTimer=setTimeout(()=>{
    if(!owner&&more.matches(':hover')&&more.getClientRects().length){
      openMore();hoverOpened=true;
    }
  },300);
});
function leaveMore(){
  cancelMoreTimer();
  if(hoverOpened&&owner===more)moreTimer=setTimeout(()=>{
    if(owner===more&&!popup.matches(':hover')&&!more.matches(':hover')&&!popup.contains(document.activeElement))closePop();
  },220);
}
more.addEventListener('pointerleave',leaveMore);
popup.addEventListener('pointerenter',cancelMoreTimer);
popup.addEventListener('pointerleave',leaveMore);
more.onclick=()=>{
  cancelMoreTimer();
  if(hoverOpened&&owner===more){hoverOpened=false;return;}
  hoverOpened=false;openMore();
};
$('project-select').onclick=()=>menu($('project-select'),chooseProject());
$('runtime').onclick=()=>menu($('runtime'),[
  option('此计算机',()=>box.focus(),'laptop','本地模型只读你发来的内容',true),
  option('main',()=>box.focus(),'branch','演示分支，未关联 Git 仓库'),
  option('打开设置',()=>openSettings(),'gear')
]);
function setThreadFlag(row,field,value){
  const isArchive=field==='archived',active=db.active?.id===row.id;
  if(isArchive&&active&&db.busy){toast('请先停止当前回复，再归档聊天。');return;}
  if(!row.example&&(saved.unreadable||!saved.items.includes(row)))return;
  const before=row[field],oldActive=saved.active,project=saved.project;
  if(row.example)row[field]=value;
  else if(isArchive){
    if(!saved.setArchived(row.id,value))return;
  }else if(!row.archived)row.pinned=value;
  if(!(row.example?saveExampleFlags():write(key,saved.save()))){
    row[field]=before;saved.active=oldActive;saved.project=project;return;
  }
  if(!isArchive&&value){
    folded.delete('置顶');setFold('pinned',false);extended.add('pinned');
  }
  if(isArchive&&active){
    if(box.value)drafts.set(row.id,box.value);else drafts.delete(row.id);
    if(db.sample){db=saved;db.start(row.mode);persist();}
    box.value=drafts.get(draftKey())||'';
    track();render();resize();
  }else historyList();
  if(isArchive){
    toast(value?'聊天已归档':'聊天已恢复');
    const undo=element('button','undo-archive','撤销');
    undo.onclick=()=>{if(!!row.archived===value)setThreadFlag(row,field,!value);};
    $('toast').append(undo);
  }else toast(value?'已置顶聊天':'已取消置顶');
}
function addRowTools(holder,row,link){
  holder.dataset.thread=row.id;
  const archive=()=>setThreadFlag(row,'archived',!row.archived);
  const pin=()=>setThreadFlag(row,'pinned',!row.pinned);
  if(!row.archived){
    const toggle=action(row.pinned?'unpin':'thumbtack',row.pinned?'取消置顶聊天':'置顶聊天',pin);
    toggle.classList.add('pin-chat');toggle.setAttribute('aria-pressed',String(!!row.pinned));
    holder.append(toggle);
  }
  const boxAction=action(row.archived?'restore':'archive',row.archived?'恢复聊天':'归档聊天',archive);
  boxAction.classList.add('archive-chat');
  if(row.archived)boxAction.classList.add('restore-chat');
  holder.append(boxAction);
  function contextMenu(){
    if(row.archived)return menu(link,[option('恢复聊天',archive,'restore')]);
    if(row.example)return menu(link,[option(row.pinned?'取消置顶':'置顶',pin,'pin'),option('归档聊天',archive,'archive')]);
    rowActions(link,row);
  }
  holder.oncontextmenu=e=>{e.preventDefault();contextMenu();};
  link.onkeydown=e=>{
    if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();contextMenu();}
  };
  if(!row.example&&!row.archived){
    const more=action('dots','更多操作',()=>rowActions(more,row));
    more.classList.add('more-chat');holder.append(more);
  }
}
function rowActions(btn,row){
  if(!row)return;
  const save=()=>{write(key,saved.save());render(false);};
  menu(btn,[
    option(row.pinned?'取消置顶':'置顶',()=>setThreadFlag(row,'pinned',!row.pinned),'pin'),
    option('重命名',()=>entry('重命名',row.title,s=>{row.title=s;save();}),'edit'),
    option('移动到项目',()=>pick('移动到项目',[
      option('不使用项目',()=>{row.project=null;if(row===db.active)db.project=null;save();},'close'),
      ...saved.folders(db.mode).map(p=>option(p.name,()=>{row.project=p.id;if(row===db.active)db.project=p.id;save();},'folder')),
      option('新建项目',()=>entry('新建项目','',s=>{row.project=saved.addProject(s);if(row===db.active)db.project=row.project;save();}),'plus')
    ]),'folder'),
    null,option('归档聊天',()=>setThreadFlag(row,'archived',true),'archive'),
    option('删除',()=>{
      removeId=row.id;
      $('remove-title').textContent='将从本机删除「'+row.title+'」，此操作无法撤销。';
      $('remove').showModal();
    },'trash')
  ]);
}
$('topic-menu').onclick=()=>rowActions($('topic-menu'),db.active);
function codexHistory(root,rows,append){
  const sections=codexSections(rows,saved.folders(db.mode),listScope,extended);
  if(!sections.length){
    const add=element('button','code-empty',listScope==='all'?'新建项目':'显示全部聊天');
    icon(add,listScope==='all'?'plus':'funnel');
    add.onclick=listScope==='all'?createFolder:()=>{listScope='all';historyList();};
    root.append(add);
    return;
  }
  for(const s of sections){
    const collapsed=sectionFolds.get(s.id)??(s.project&&!s.items.length);
    if(s.title){
      const head=element('div','code-section');
      const label=element('button','code-label');
      label.setAttribute('aria-expanded',String(!collapsed));
      label.title=s.title;
      label.append(element('span','',s.title),icon(element('i'),'right'));
      label.onclick=()=>{setFold(s.id,!collapsed);historyList();};
      head.append(label);
      if(s.project)head.append(action('plus','在此项目中新建聊天',()=>startProject(s.id)));
      root.append(head);
      if(collapsed)continue;
    }
    if(!s.items.length){
      const start=element('button','code-empty','新聊天');
      icon(start,'edit');start.onclick=()=>startProject(s.id);root.append(start);
    }
    for(const item of s.items)append(item);
    if(s.more){
      const all=extended.has(s.id);
      const more=element('button','show-more',all?'收起':'展开显示');
      more.setAttribute('aria-expanded',String(all));
      more.onclick=()=>{if(all)extended.delete(s.id);else extended.add(s.id);historyList();};
      root.append(more);
    }
  }
}
function turnMap(){
  const bar=$('turn-map');
  bar.replaceChildren();
  const turns=db.mode==='codex'?[...$('messages').querySelectorAll('.turn.user')]:[];
  bar.hidden=turns.length<2;
  if(bar.hidden)return;
  const map=document.createDocumentFragment();
  for(const [index,turn] of turns.entries()){
    const jump=element('button');
    jump.title=(index+1)+' · '+turn.textContent.slice(0,72);
    jump.setAttribute('aria-label',jump.title);
    jump.onclick=()=>thread.scrollTo({
      top:turn.getBoundingClientRect().top-thread.getBoundingClientRect().top+thread.scrollTop-12,
      behavior:document.body.dataset.motion==='on'?'smooth':'instant'
    });
    map.append(jump);
  }
  bar.append(map);
}
function historyList(){
  const q=$('query').value.trim(),archived=listScope==='archived',root=$('history');
  const rows=saved.visible(q,db.mode,archived).concat(specialExamples(db.mode,q,archived));
  root.replaceChildren();
  $('list-filter').classList.toggle('filtered',listScope!=='all'&&!q);
  const group=(label,count,plus)=>{
    const head=element('div','group');
    const btn=element('button',folded.has(label)?'folded':'',label);
    icon(btn,'down');btn.append(btn.querySelector('svg'));
    btn.onclick=()=>{if(folded.has(label))folded.delete(label);else folded.add(label);historyList();};
    head.append(btn);
    if(plus)head.append(action('plus','新建项目',createFolder));
    root.append(head);
    return !folded.has(label)&&count;
  };
  function append(row,child=false){
    const holder=element('div','item'+(row.id===db.active?.id?' current':'')+(child?' child':''));
    const link=element('button','',row.title);
    if(row.example)link.dataset.example=row.id;
    link.title=row.title;
    link.onclick=()=>archived?menu(link,[option('恢复聊天',()=>setThreadFlag(row,'archived',false),'restore')]):openRow(row.id);
    holder.append(link);
    if(row.mode==='codex'&&!row.example&&!archived){
      const last=row.messages.at(-1);
      if(last?.pending||last?.stopped){
        const state=element('span',last.pending?'row-busy':'row-stopped');
        state.title=last.pending?'正在回复':'已停止生成';holder.append(state);
      }else if(row!==db.active&&drafts.has(row.id)){
        const draft=icon(element('i','row-draft'),'draft');
        draft.title='本机草稿';holder.append(draft);
      }
    }
    addRowTools(holder,row,link);root.append(holder);
  }
  if(archived){
    const back=icon(element('button','archive-back','已归档的聊天'),'left','返回全部聊天');
    back.onclick=()=>{listScope='all';filter(false);root.closest('.side-scroll').scrollTop=0;};
    root.append(back);
    for(const r of rows)append(r);
    if(!rows.length)root.append(element('p','archive-empty',q?'没有匹配的已归档聊天':'暂无已归档的聊天'));
    return;
  }
  const pinned=rows.filter(i=>i.pinned),recent=rows.filter(i=>!i.pinned&&!i.project);
  if(q){
    if(rows.length)group('搜索结果',rows.length);
    for(const r of rows)append(r);
    if(!exampleHistory(root,q)&&!rows.length)group('没有找到相关聊天',0);
    return;
  }
  if(db.mode==='codex'){codexHistory(root,rows,append);exampleHistory(root);return;}
  if(['pinned','all'].includes(listScope)&&pinned.length&&group('置顶',pinned.length))pinned.forEach(r=>append(r));
  const folders=saved.folders(db.mode);
  if(['projects','all'].includes(listScope)&&(folders.length||db.mode!=='chat'||listScope==='projects')&&group('项目',folders.length,true)){
    for(const f of folders){
      const folder=element('button','folder'+(db.project===f.id?' selected':''));
      icon(folder,'folder');folder.append(element('span','',f.name));
      folder.onclick=()=>openRow(null,false,db.mode,f.id);
      root.append(folder);
      for(const r of rows)if(r.project===f.id&&!r.pinned)append(r,true);
    }
  }
  if(['recent','all'].includes(listScope)&&recent.length&&group('最近使用',recent.length))recent.forEach(r=>append(r));
  exampleHistory(root);
  if(listScope!=='all'&&!root.childElementCount){
    const reset=element('button','code-empty','显示全部聊天');
    reset.onclick=()=>{listScope='all';historyList();};root.append(reset);
  }
}
function updateShell(tmp,row){
  const mode=db.mode,chat=mode==='chat',code=mode==='codex';
  document.body.dataset.mode=mode;
  layoutHeader();
  const panel='codePanel';
  if($('collapse').dataset.icon!==panel){
    $('collapse').dataset.icon=panel;icon($('collapse'),panel);
  }
  $('wordmark').textContent=code?'Codex':'ChatGPT';
  $('model').setAttribute('aria-label','切换模式，当前模式：'+$('wordmark').textContent);
  $('new').classList.toggle('current',!row&&!tmp);
  if(!row&&!tmp)$('new').setAttribute('aria-current','page');else $('new').removeAttribute('aria-current');
  $('sites').hidden=$('chats').hidden=$('scheduled').hidden=true;
  $('code-review').hidden=!code;
  $('dot').hidden=read('pocket.hideBuddy')==='1';
  $('focus-mode').hidden=chat||!row;
  const rightShape=chat||!row?'panelRight':'rightPanel';
  if($('side-view').dataset.icon!==rightShape){$('side-view').dataset.icon=rightShape;icon($('side-view'),rightShape);}
  $('list-filter').hidden=false;
  $('topic').textContent=tmp?'临时聊天':row?.title||'';
  $('topic-menu').hidden=tmp||!!db.sample||!row;
  const folder=folderName(db.project);
  $('project-select').setAttribute('aria-label',folder?'切换项目：'+folder:'选择项目');
  $('side-view').setAttribute('aria-label',chat?'切换侧边面板':'显示/隐藏侧边面板');
  $('top-new').setAttribute('aria-keyshortcuts',chat?'Control+Shift+O':'Control+N');
  $('new').setAttribute('aria-keyshortcuts',chat?'Control+Shift+O':'Control+N');
  const heading=folder?'要在 '+folder+' 中构建什么？':'我们要构建什么？';
  $('welcome').textContent=tmp?'临时聊天':chat?'今天想聊点什么？':heading;
  $('project-select').querySelector('span').textContent=folder||'选择项目';
  box.placeholder=chat?'询问 ChatGPT':row?'使用 ChatGPT 工作':'随心输入';
  speedLabel();
}
function insert(text){
  if(small.matches)rail(false);
  box.value+=(box.value?'\n':'')+text;resize();box.focus();
}
function template(title,prompt,symbol){return option(title,()=>insert(prompt),symbol,prompt);}
function plugins(){
  pick('插件',[
    template('Writing Style','润色下文，保留我的语气和原意。','edit'),
    template('摘要','提炼下文的三条要点。','text'),
    template('代码审查','读这段代码，指出最需要修正的地方，并给出示例。','code')
  ],'本地写作和代码提示词，选择后可在输入框里补充内容。');
}
$('plugins').onclick=plugins;
const planTask=()=>insert('请把下面的需求拆成开发步骤，并列出每一步的验收办法。\n');
const reviewCode=()=>insert('请检查下面的代码，说明问题并给出最小修复示例。\n');
$('code-review').onclick=()=>pick('代码审查',[
  option('检查一段代码',reviewCode,'reviewBranch','找出可能的错误并给出修改建议'),
  option('审查改动',()=>insert('请审查下面的代码改动，指出可能影响现有功能的地方和修改建议。\n'),'branch','检查改动是否影响现有功能'),
  option('补充测试',()=>insert('请根据下面的代码列出正常和边界情况，并给出可运行的测试示例。\n'),'code','为常见输入和边界情况编写测试')
],'选一项，再粘贴代码。不会读取仓库或执行代码。');
$('sites').onclick=()=>pick('站点',[
  template('个人主页','用一个 HTML 文件写一个简洁的个人主页。','screen'),
  template('项目展示','请写一个自适应的项目展示页，用原生 HTML 和 CSS。','code')
],'在本地起草网页代码，不会发布站点。');
$('scheduled').onclick=()=>pick('已安排',[
  template('拆分工作','将以下目标拆分为按天安排的任务清单。','calendar'),
  template('本周计划','按优先级帮我列一份本周计划。','clock')
],'没有已安排的任务。离线版可起草计划，暂不支持定时执行。');
$('add').onclick=()=>menu($('add'),[
  option('添加文件',()=>$('file').click(),'text'),
  option('插件',plugins,'plug'),
  option('添加笔记',()=>showNotes(true),'edit'),
  ...(db.mode==='codex'&&!db.active&&$('show-suggestions').checked?[null,
    option('拆分开发步骤',planTask,'brand'),
    option('检查一段代码',reviewCode,'reviewBranch')
  ]:[]),
  ...(db.mode==='chat'?[null,
    option('规划任务',()=>$('scheduled').click(),'calendar'),
    option('制作演示文稿',()=>insert('请按页拟定演示文稿大纲，写出标题、核心观点和配图建议。'),'tiles'),
    option('创建站点',()=>$('sites').click(),'code')
  ]:[])
]);
const approvalKey='pocket.codex.approval';
const approvalButton=$('permission');
function paintApproval(){
  const choice=approvalChoice(read(approvalKey));
  approvalButton.querySelector('span').textContent=choice.label;
  approvalButton.setAttribute('aria-label','更改权限，当前为'+choice.label);
  return choice;
}
function openApproval(focus){
  if(db.mode!=='codex')return;
  if(owner===approvalButton&&!popup.hidden){closePop();return;}
  const current=paintApproval(),content=document.createDocumentFragment();
  const heading=element('div','approval-head'),title=element('span','','应如何批准 ChatGPT 操作？');
  title.id='approval-title';
  const learn=element('button','','了解更多');
  learn.setAttribute('role','menuitem');
  learn.onclick=()=>{
    closePop();
    pick('应如何批准 ChatGPT 操作？',[
      option('知道了',()=>approvalButton.focus({preventScroll:true}),'check')
    ],'请求批准会在编辑外部文件和使用互联网前询问。帮我批准只会在检测到风险时询问。ChatPPT 仅演示这两种选择，不授予系统权限，不会让本地模型操作电脑或联网。');
  };
  heading.append(title,learn);content.append(heading);
  for(const item of approvalOptions){
    const row=element('button','approval-row'),text=element('span','popup-info');
    row.setAttribute('role','menuitemradio');
    row.setAttribute('aria-checked',String(current===item));
    row.dataset.approval=item.id;
    text.append(element('span','',item.label),element('small','',item.description));
    row.append(text);
    if(item===current)row.append(icon(element('i','marked'),'check'));
    row.onclick=()=>{
      if(item!==current&&!write(approvalKey,item.id))return;
      paintApproval();closePop();approvalButton.focus({preventScroll:true});
    };
    content.append(row);
  }
  showPopup(approvalButton,'approval',content);
  popup.setAttribute('aria-labelledby',title.id);
  if(focus)popup.querySelector('[aria-checked=true]').focus({preventScroll:true});
}
paintApproval();
approvalButton.onclick=e=>openApproval(e.detail===0);
approvalButton.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  if(owner!==approvalButton||popup.hidden)openApproval(true);
  else popup.querySelector('[aria-checked=true]').focus({preventScroll:true});
};
$('mic').onclick=()=>toast('离线预览版暂不支持语音输入。');
function showNotes(show){
  $('inspector').hidden=!show;
  $('side-view').setAttribute('aria-pressed',String(show));
  if(show)$('notes').focus();
}
$('notes').value=read('pocket.notes')||'';
$('notes').oninput=()=>write('pocket.notes',$('notes').value);
$('side-view').onclick=()=>showNotes($('inspector').hidden);
$('hide-notes').onclick=()=>showNotes(false);
$('insert-note').onclick=()=>{
  if(!$('notes').value.trim())return $('notes').focus();
  insert($('notes').value);
  if(innerWidth<=800)showNotes(false);
};
$('focus-mode').onclick=()=>{
  const focused=$('focus-mode').getAttribute('aria-pressed')==='true';
  $('focus-mode').setAttribute('aria-pressed',String(!focused));
  if(!focused)showNotes(false);
  rail(focused);box.focus();
};
function newChatOption(){
  const [name,shortcut]=describeButton('new-command',{mode:db.mode});
  return option(name,()=>$('new').click(),'edit',shortcut.split('+').join(' + '));
}
function help(){
  pick('ChatPPT · 本地预览版',[
    newChatOption(),
    option('搜索聊天',()=>filter(true),'search','Ctrl + K'),
    option('设置',()=>openSettings(),'gear','外观、运行方式与本地模型')
  ],'本机模型为 '+currentModelName()+'。ChatPPT 是独立离线演示，未接入 OpenAI 服务。');
}
$('file-menu').onclick=()=>menu($('file-menu'),[
  newChatOption(),
  option('新建项目',createFolder,'folder'),
  option('打开文本文件',()=>$('file').click(),'text'),null,
  option('设置',()=>openSettings(),'gear'),option('退出',()=>win('close'),'close')
]);
$('edit-menu').onclick=()=>menu($('edit-menu'),[
  option('在聊天记录中搜索',()=>filter(true),'search'),
  option('全选输入内容',()=>{box.focus();box.select();},'text'),
  option('复制输入内容',()=>copy(box.value),'copy')
]);
$('view-menu').onclick=()=>menu($('view-menu'),[
  option('切换边栏',()=>$('collapse').click(),'panel'),
  option('打开笔记',()=>showNotes(true),'rightPanel'),
  option('专注模式',()=>$('focus-mode').click(),'screen','',$('focus-mode').getAttribute('aria-pressed')==='true'),
  option('浅色',()=>setTheme('light'),'', '',$('theme').value==='light'),
  option('深色',()=>setTheme('dark'),'','',$('theme').value==='dark'),
  option('跟随系统',()=>setTheme('auto'),'','',$('theme').value==='auto')
]);
function setTheme(t){$('theme').value=t;$('theme').onchange();}
$('help-menu').onclick=help;
const edge=$('split');
function setWidth(n){
  const width=Math.round(Math.min(Math.max(n,214),Math.min(innerWidth*.43,480)));
  document.body.style.setProperty('--sidewidth',width+'px');edge.setAttribute('aria-valuenow',width);
}
if(Number(read('pocket.railWidth'))>0)setWidth(Number(read('pocket.railWidth')));
edge.onpointerdown=e=>edge.setPointerCapture(e.pointerId);
edge.onpointermove=e=>{if(edge.hasPointerCapture(e.pointerId))setWidth(e.clientX);};
edge.onpointerup=()=>write('pocket.railWidth',edge.getAttribute('aria-valuenow')||'');
edge.ondblclick=()=>{write('pocket.railWidth','');document.body.style.removeProperty('--sidewidth');};
edge.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){setWidth($('sidebar').offsetWidth+(e.key==='ArrowLeft'?-8:8));edge.onpointerup();}};
function win(cmd){bridge?.postMessage('window:'+cmd);}
$('minimize').onclick=()=>win('min');
$('maximize').onclick=()=>win('max');
$('quit').onclick=()=>win('close');
bridge?.addEventListener('message',({data})=>{
  if(typeof data?.maxed!=='boolean')return;
  document.body.dataset.maxed=String(data.maxed);
  icon($('maximize'),data.maxed?'restore':'max',data.maxed?'还原':'最大化');
});
let startDrag;
$('titlebar').onpointerdown=e=>{
  if(e.target.closest('button')||e.button!==0)return;
  startDrag=[e.screenX,e.screenY];
};
window.addEventListener('pointerup',()=>startDrag=null);
window.addEventListener('pointermove',e=>{
  if(startDrag&&e.buttons===1&&Math.hypot(e.screenX-startDrag[0],e.screenY-startDrag[1])>3){
    startDrag=null;win('drag');
  }
});
$('titlebar').ondblclick=e=>{if(!e.target.closest('button'))win('max');};
const edges=element('div');edges.id='resize-frame';document.body.append(edges);
for(const direction of ['n','e','s','w','nw','ne','sw','se']){
  const side=element('span',direction.length===2?'corner':'ns'.includes(direction)?'v':'h');
  side.dataset.direction=direction;
  if(direction.length===2)side.style.cursor=['nw','se'].includes(direction)?'nwse-resize':'nesw-resize';
  side.onpointerdown=e=>{if(e.button===0)win(direction);};
  edges.append(side);
}
track();render();resize();box.focus();
window.addEventListener('resize',resize);
if(saved.unreadable)toast('旧记录无法读取。为保护原数据，本次对话仅临时保留。');
