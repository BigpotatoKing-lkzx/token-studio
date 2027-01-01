// Read state when the hint appears, including controls rebuilt by menus and render().
const describeButton=(()=>{
  const labels={
    collapse:['显示/隐藏侧边栏','Ctrl+Shift+S'],expand:['显示侧边栏','Ctrl+Shift+S'],
    prev:['返回','Alt+←'],next:['前进','Alt+→'],search:['搜索','Ctrl+K'],
    'list-filter':['侧边栏显示选项'],
    add:['添加文件等内容','@'],mic:['听写'],
    branch:['切换分支'],permission:['更改权限'],'reset-power':['重置为默认'],
    download:['在 GitHub 上查看项目'],'settings-return':['返回应用','Esc'],close:['关闭设置','Esc']
  };
  // null suppresses a duplicate tooltip. undefined allows a dynamic accessible label.
  function describe(id,s){
    if(s.disabled)return null;
    switch(id){
      case 'skydive':return [s.skyOpen?'隐藏 Skydive':'打开 Skydive'];
      case 'model':case 'prefs':case 'more-nav':case 'account-summary':case 'edit-profile':case 'open-settings':return null;
      case 'speed':return [s.mode==='chat'?'选择模型':'选择推理强度','Ctrl+Shift+M'];
      case 'new-command':return ['新聊天',s.mode==='codex'?'Ctrl+N':'Ctrl+Shift+O'];
      case 'new':case 'top-new':return s.expanded?null:describe('new-command',s);
      case 'dot':case 'library':case 'plugins':case 'finance':case 'code-review':
        return s.expanded?null:[{dot:'dot',library:'资料空间',plugins:'插件',finance:'财务','code-review':'代码审查'}[id]];
      case 'private':return [s.temporary?'关闭临时聊天':'新建临时聊天'];
      case 'project-select':return [!s.project?'选择项目':s.mode==='codex'?'更改此聊天的项目':'更改项目'];
      case 'runtime':return [s.branch?'在 '+s.branch+' 上工作':'选择位置'];
      case 'send':return s.busy?['停止','Esc']:s.voice?['开始语音']:['发送',s.submit==='enter'?'Enter':'Ctrl+Enter'];
      case 'meter':{
        const short='5 小时 · 剩余 '+s.five+'%',week='每周 · 剩余 '+s.weekly+'%';
        return [s.pro||s.segment==='weekly'?week:s.segment==='five'?short:short+'\n'+week];
      }
      case 'focus-mode':return [s.pressed?'退出专注模式':'进入专注模式'];
      case 'side-view':return [s.mode==='chat'?'切换侧边面板':'显示/隐藏侧边面板'];
      case 'model-list':return null;
      case 'infinity':return [s.pressed?'退出持续模式':'Persistent'];
      case 'fast':
        if(s.canUltra)return ['选择速度\n标准、快速、极速'];
        if(s.mode==='codex'&&s.model==='GPT-6.3 Astra'&&s.speed==='标准'&&s.canFast)return ['1.5 倍速度\n用量更多'];
        return undefined;
      default:return labels[id];
    }
  }
  function placeHint(r,w,h,width,height,prefer,gap=5){
    const edge=6;
    const room={right:width-r.right,left:r.left,bottom:height-r.bottom,top:r.top};
    const opposite={left:'right',right:'left',top:'bottom',bottom:'top'};
    const horizontal=d=>d==='left'||d==='right';
    const fits=d=>room[d]>=(horizontal(d)?w:h)+edge+gap;
    const side=[prefer,opposite[prefer],'top','bottom','right','left'].find(fits)||prefer;
    const x=side==='left'?r.left-gap-w:side==='right'?r.right+gap:(r.left+r.right-w)/2;
    const y=side==='top'?r.top-gap-h:side==='bottom'?r.bottom+gap:(r.top+r.bottom-h)/2;
    const bound=(n,max)=>Math.max(edge,Math.min(n,max-edge));
    return {x:bound(x,width-w),y:bound(y,height-h),side};
  }
  function placeQuotaHint(row,panel,w,h,width,height){
    const edge=6,gap=8;
    const y=Math.max(edge,Math.min((row.top+row.bottom-h)/2,height-h-edge));
    if(panel.right+gap+w<=width-edge)return {x:panel.right+gap,y,side:'right'};
    if(panel.left-gap-w>=edge)return {x:panel.left-gap-w,y,side:'left'};
    // On a narrow screen keep the whole card readable when there is room above it.
    const anchor=panel.top>=h+gap+edge||height-panel.bottom>=h+gap+edge?panel:row;
    return placeHint(anchor,w,h,width,height,'top');
  }
  if(typeof module!=='undefined')module.exports={describe,placeHint,placeQuotaHint};
  if(typeof document==='undefined')return describe;
  const tip=document.createElement('div');
  tip.id='button-hint';tip.hidden=true;tip.setAttribute('role','tooltip');document.body.append(tip);
  let target,timer,lastHide=0,segment='';
  function meterSegment(n,e){
    if(n.id!=='meter'||n.dataset.split!=='true')return '';
    const {top,height}=n.firstElementChild.getBoundingClientRect();
    return PlusQuota.segment((e.clientY-top)/height);
  }
  function dismiss(){
    clearTimeout(timer);
    if(target?.getAttribute('aria-describedby')===tip.id)target.removeAttribute('aria-describedby');
    if(!tip.hidden)lastHide=performance.now();
    tip.hidden=true;target=null;segment='';
  }
  const selector='button,[data-hint],[role=button],#turn-map button';
  function details(n){
    if(n.dataset.quota){
      const reset=PlusQuota.hint(person,n.dataset.quota);
      return reset?[reset]:null;
    }
    const state={mode:db.mode,expanded:n.id!=='top-new'&&isOpen(),disabled:n.disabled,
      project:db.project,temporary:db!==saved&&!db.sample,busy:db.busy,voice:n.dataset.state==='waveform',submit:$('submit-key').value,
      pro:!!proTier(person.plan)||person.plan==='Pro',weekly:person.weekly,five:person.five,pressed:n.getAttribute('aria-pressed')==='true'};
    if(n.id==='skydive')state.skyOpen=state.pressed;
    if(n.id==='meter'&&n.dataset.split==='true')state.segment=segment;
    if(n.id==='fast'){
      const power=powers[db.mode];
      Object.assign(state,{model:power.caption,speed:power.speed,canFast:power.speeds.includes('快速'),canUltra:power.speeds.includes('极速')});
    }
    const key=describe(n.id,state);
    if(key!==undefined)return key;
    if(n.getAttribute('role')==='menuitem'&&n.innerText.trim())return;
    if(n.matches('.item button:first-child,.code-label') && n.scrollWidth<=n.clientWidth&&!n.querySelector('span'))return;
    const label=n.dataset.hint||n.getAttribute('aria-label');
    if(label&&label!==n.innerText.trim())return [label];
  }
  function refreshReset(n){
    if(target!==n||!n.isConnected||!n.getClientRects().length||tip.hidden)return dismiss();
    const label=PlusQuota.hint(person,n.dataset.quota);
    if(!label)return dismiss();
    if(label!==tip.textContent)return show(n);
    timer=setTimeout(()=>refreshReset(n),1000);
  }
  function show(n){
    if(target!==n||!n.isConnected||!n.getClientRects().length||n.closest('[inert]'))return dismiss();
    const content=details(n);
    if(!content?.[0])return dismiss();
    tip.replaceChildren(element('span','',content[0]));
    if(content[1])tip.append(element('kbd','hint-keys',content[1]));
    tip.classList.toggle('with-keys',!!content[1]);
    const host=n.closest('dialog[open]')||document.body;
    if(tip.parentNode!==host)host.append(tip);
    tip.dataset.control=n.dataset.quota?'quota-reset':n.id;
    tip.hidden=false;
    const prefer=n.closest('#turn-map,#navigation,#meter,#top-new')?'right':
      n.closest('#titlebar,.side-top,header')||n.closest('#composer')&&db.mode==='chat'&&$('main').classList.contains('empty')?'bottom':'top';
    const rect=tip.getBoundingClientRect();
    const anchor=n.getBoundingClientRect(),w=Math.ceil(rect.width),h=Math.ceil(rect.height);
    let pos=placeHint(anchor,rect.width,rect.height,innerWidth,innerHeight,prefer,2);
    if(n.dataset.quota){
      pos=placeQuotaHint(anchor,n.closest('#popup').getBoundingClientRect(),rect.width,rect.height,innerWidth,innerHeight);
      n.setAttribute('aria-describedby',tip.id);
      clearTimeout(timer);
      timer=setTimeout(()=>refreshReset(n),1000);
    }
    // In a multi-row composer a top tooltip can cover the draft, especially at large text sizes.
    if(n.closest('#composer')&&box.value){
      const field=box.getBoundingClientRect();
      const coversDraft=p=>p.x<field.right&&p.x+w>field.left&&p.y<field.bottom&&p.y+h>field.top;
      if(coversDraft(pos)){
        const bounds={left:anchor.left,right:anchor.right,top:Math.min(field.top,anchor.top),bottom:Math.max(field.bottom,anchor.bottom)};
        const next=placeHint(bounds,w,h,innerWidth,innerHeight,'top');
        const heading=$('intro').getBoundingClientRect();
        const below=placeHint(bounds,w,h,innerWidth,innerHeight,'bottom');
        pos=heading.height&&next.y<heading.bottom+3&&!coversDraft(below)?below:next;
      }
    }
    tip.dataset.side=pos.side;
    tip.style.left=pos.x+'px';tip.style.top=pos.y+'px';
  }
  function begin(e,keyboard){
    if(e.pointerType==='touch'||e.buttons)return;
    const n=e.target.closest(selector);
    if(!n||n===target)return;
    if(keyboard&&!n.matches(':focus-visible'))return;
    dismiss();
    if(!keyboard)segment=meterSegment(n,e);
    if(!details(n)||n.getAttribute('aria-expanded')==='true'&&n.hasAttribute('aria-haspopup'))return;
    target=n;
    timer=setTimeout(()=>show(n),keyboard?0:(lastHide&&performance.now()-lastHide<260?90:420));
  }
  // Use a single styled bubble. Keep accessible names even when Chromium's native title is removed.
  function collect(node){
    if(!node.hasAttribute('title')||!node.closest('button,[role=button]'))return;
    const n=node.closest('button,[role=button]');
    if(node===n){n.dataset.hint=n.title;if(!n.getAttribute('aria-label')&&!n.textContent.trim())n.setAttribute('aria-label',n.title);}
    node.removeAttribute('title');
    if(target===n&&!tip.hidden)show(n);
  }
  const scan=root=>{collect(root);root.querySelectorAll('[title]').forEach(collect);};
  scan(document.body);
  new MutationObserver(changes=>{
    for(const record of changes){
      if(record.type==='attributes'){
        collect(record.target);
        if(target===record.target&&(target.disabled||target.hidden||target.getAttribute('aria-expanded')==='true'&&target.hasAttribute('aria-haspopup')))dismiss();
      }
      else for(const n of record.addedNodes)if(n.nodeType===1&&n!==tip)scan(n);
    }
    if(target&&(!target.isConnected||!target.getClientRects().length))dismiss();
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['title','hidden','disabled','aria-expanded']});
  document.addEventListener('pointerover',e=>begin(e,false),true);
  $('meter').addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||e.buttons||target!==e.currentTarget)return;
    const value=meterSegment(target,e);
    if(segment===value)return;
    segment=value;
    if(!tip.hidden)show(target);
  });
  document.addEventListener('focusin',e=>begin(e,true),true);
  for(const type of ['pointerout','focusout'])document.addEventListener(type,e=>{
    if(target&&target.contains(e.target)&&!target.contains(e.relatedTarget))dismiss();
  },true);
  for(const type of ['pointerdown','pointercancel','scroll','keydown'])document.addEventListener(type,dismiss,true);
  // Escape restores focus to the menu trigger during bubbling. Cancel the
  // tooltip scheduled by that focus change as well as the original row hint.
  window.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();});
  window.addEventListener('blur',dismiss);window.addEventListener('resize',dismiss);
  return describe;
})();
