(() => {
  const $=id=>document.getElementById(id);
  const STORAGE=Usage.storageKey;
  const THEME_KEY=STORAGE+'.profile-theme';
  const pageNames={codex:'Codex 个人主页',deepseek:'DeepSeek 消费页'};
  const icons={
    person:'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM5 20c.2-4.1 2.9-6.5 7-6.5s6.8 2.4 7 6.5',
    bars:'M4 20h16M6.5 16v-4m5.5 4V5m5.5 11V8.5',download:'M12 3.5v11m-4.5-4.3L12 14.8l4.5-4.6M4.5 15.5v3.8h15v-3.8',
    sliders:'M3.5 7h6m4 0h7M3.5 17h9m4 0h4M9.5 4.5v5m7 5v5',close:'m6 6 12 12M18 6 6 18',
    pen:'m5 15 9.6-9.6 4 4L9 19l-5 1 1-5Zm7.8-7.8 4 4',
    nib:'M3.8 20.1 5.6 7.9q.1-1.1 1-1.7l6.5-3.6q1.2-.6 2.1.3l5.5 6.2q.7.9.2 2.1l-3.6 6.4q-.4.8-1.4 1L3.8 20.1Zm.4-.5 7.9-7.9',
    document:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
    pdf:'M5 3h9l5 5v13H5zM14 3v5h5M8 16c3-1 5.2-6.3 3.4-6.3-1.8 0 1.6 7.2 4.6 5.8s-3.6-2-8 .5Z'
  };
  for(const plugin of Usage.pluginCatalog){
    const tile=document.createElement('span'),icon=document.createElement('i');
    tile.className='plugin-icon';tile.dataset.plugin=plugin.id;tile.tabIndex=0;
    tile.setAttribute('role','img');tile.setAttribute('aria-label',plugin.name);
    icon.dataset.icon=plugin.icon;tile.append(icon);$('plugin-list').append(tile);
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.name='plugins';box.value=plugin.id;
    label.append(box,plugin.name);$('plugin-options').append(label);
  }
  const pluginBoxes=[...$('plugin-options').querySelectorAll('input')];
  const pageLinks=document.querySelectorAll('.view-nav a');
  const defaultPortrait=$('portrait').getAttribute('src');
  for(const host of document.querySelectorAll('i[data-icon]')){
    const path=icons[host.dataset.icon];if(!path)continue;
    const svg=Charts.shape('svg',{class:'ui-ico',viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});
    svg.append(Charts.shape('path',{d:path}));
    if(host.dataset.icon==='nib')svg.append(Charts.shape('circle',{cx:12.3,cy:11.7,r:2.1,fill:'currentColor',stroke:'none'}));
    host.append(svg);
  }
  let draft=Usage.example(),mode='daily',count=30,activePage='codex',currentBill,toastTimer,resizeFrame;
  try{
    const stored=JSON.parse(localStorage.getItem(STORAGE)||'null');
    const candidate=Usage.migrate(stored,localStorage.getItem(THEME_KEY));
    candidate.plugins=Usage.parse(candidate).plugins;draft=candidate;
  }catch{ /* A new file or denied storage starts with the reference example. */ }
  let data=Usage.parse(draft),stats=Usage.profile(data);
  function notify(message){
    clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;
    toastTimer=setTimeout(()=>{$('toast').hidden=true;},3000);
  }
  const profileTip=$('profile-tip');
  let inspected=null,heatPointer=null;
  function hideProfileTip(){
    inspected=null;heatPointer=null;
    profileTip.hidden=true;
  }
  function positionProfileTip(){
    if(!inspected)return;
    const anchor=inspected.getBoundingClientRect();
    const width=document.documentElement.clientWidth,height=document.documentElement.clientHeight;
    if(!anchor.width||anchor.bottom<=0||anchor.top>=height){hideProfileTip();return;}
    const isPlugin=profileTip.dataset.kind==='plugin';
    const size=profileTip.getBoundingClientRect(),gap=isPlugin?4:8;
    if(heatPointer&&(heatPointer.x<anchor.left||heatPointer.x>anchor.right||heatPointer.y<anchor.top||heatPointer.y>anchor.bottom)){
      hideProfileTip();return;
    }
    const onColumn=inspected.classList.contains('heat-column');
    const center=onColumn?anchor.left+anchor.width/2:(heatPointer?.x??anchor.left+anchor.width/2);
    const x=Math.min(width-size.width-gap,center-size.width/2);
    const above=(onColumn?anchor.top:(heatPointer?.y??anchor.top))-size.height-(onColumn?3:gap);
    const below=anchor.bottom+gap;
    const y=isPlugin?(below+size.height+gap<=height?below:Math.max(gap,above)):above;
    profileTip.style.left=Math.round(Math.max(gap,x))+'px';
    profileTip.style.top=Math.floor(y)+'px';
  }
  function showProfileTip(target,event){
    if(!target)return;
    const isPlugin=target.hasAttribute('data-plugin');
    if(target!==inspected){
      inspected=target;
      profileTip.dataset.kind=isPlugin?'plugin':'heat';
      $('tip-label').textContent=isPlugin?target.getAttribute('aria-label'):target.dataset.tipLabel;
      $('tip-value').hidden=isPlugin;
      $('tip-value').textContent=isPlugin?'':target.dataset.tipValue;
      profileTip.hidden=false;
    }
    heatPointer=!isPlugin&&event?{x:event.clientX,y:event.clientY}:null;
    positionProfileTip();
  }
  const profileRoot=$('codex');
  const tipTarget=node=>node?.closest?.('#heat [data-date],.plugin-icon[data-plugin]');
  profileRoot.addEventListener('pointerover',e=>{
    if(e.pointerType!=='touch')showProfileTip(tipTarget(e.target),e);
  });
  profileRoot.addEventListener('pointermove',e=>{
    const target=tipTarget(e.target);
    if(e.pointerType!=='touch'&&target?.hasAttribute('data-date'))showProfileTip(target,e);
  });
  profileRoot.addEventListener('pointerout',e=>{
    if(e.pointerType!=='touch'&&inspected&&tipTarget(e.target)===inspected&&tipTarget(e.relatedTarget)!==inspected)hideProfileTip();
  });
  profileRoot.addEventListener('focusin',e=>{
    const target=tipTarget(e.target);
    if(target?.hasAttribute('data-date')&&target.tabIndex!==0){
      const previous=$('heat').querySelector('[tabindex="0"]');
      if(previous)previous.tabIndex=-1;
      target.tabIndex=0;
    }
    showProfileTip(target);
  });
  profileRoot.addEventListener('focusout',e=>{
    if(inspected&&tipTarget(e.target)===inspected)hideProfileTip();
  });
  document.addEventListener('pointerdown',e=>{
    const target=tipTarget(e.target);
    if(!target)hideProfileTip();
    else if(e.pointerType==='touch')showProfileTip(target,e);
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideProfileTip();});
  window.addEventListener('scroll',positionProfileTip,{passive:true});
  window.addEventListener('resize',positionProfileTip);

  const petals=Array.from({length:144},(_,i)=>{
    const a=i*Math.PI/72,r=47+3*Math.cos(a*10);
    return [50+r*Math.cos(a),50+r*Math.sin(a)].map(n=>n.toFixed(2)+'%').join(' ');
  });
  function shapePortrait(image,shape){
    image.style.borderRadius=shape==='square'?'24%':shape==='flower'?'0':'50%';
    image.style.clipPath=shape==='flower'?'polygon('+petals.join(',')+')':'none';
  }
  function profile(){
    const portrait=data.avatar||defaultPortrait;
    if($('portrait').getAttribute('src')!==portrait)$('portrait').src=portrait;
    $('name').textContent=data.name;$('handle').textContent='@'+data.handle;
    shapePortrait($('portrait'),data.avatarShape);
    $('edit-profile').style.borderRadius=data.avatarShape==='square'?'24%':'50%';
    $('chat-row').hidden=data.chats===null;
    $('chat-count').textContent=data.chats===null?'':Usage.int(data.chats);
    const metrics=Usage.metrics(stats,data.minutes);
    $('profile-stats').replaceChildren(...metrics.map(([value,prefix,term])=>{
      const item=document.createElement('div');
      item.className='profile-stat';
      const tag=document.createElement('dt');
      tag.className='stat-label';
      const lead=document.createElement('span'),subject=document.createElement('span');
      lead.textContent=prefix.trimEnd();subject.textContent=term;
      tag.append(lead,prefix.endsWith(' ')?' ':document.createElement('wbr'),subject);
      const definition=document.createElement('dd');
      definition.className='stat-value';
      const number=document.createElement('strong');
      // Wrap a long duration between its hour and minute quantities.
      for(const part of Array.isArray(value)?value:[value]){
        if(number.childNodes.length)number.append(' ');
        const quantity=document.createElement('bdi');
        quantity.textContent=part;
        number.append(quantity);
      }
      definition.append(number);
      item.append(tag,definition);
      return item;
    }));
    $('showcase').dataset.filled=String(Boolean(data.featured));
    $('site-globe').setAttribute('display',data.featured?'none':'inline');
    $('site-monogram').setAttribute('display',data.featured?'inline':'none');
    $('site-initial').textContent=Array.from(data.featured)[0]||'';
    $('work-title').textContent=data.featured||'在你的个人资料中展示站点';
    $('edit-work').textContent=data.featured?'编辑站点':'创建站点';
    $('plugins-area').hidden=data.plugins.length===0;
    for(const tile of $('plugin-list').children)tile.hidden=!data.plugins.includes(tile.dataset.plugin);
    $('fast-share').textContent=data.fastPercent+'%';
    $('reasoning-summary').textContent=data.reasoning+' · '+data.reasoningPercent+'%';
    $('explored-skills').textContent=Usage.int(data.exploredSkills);
    $('skill-uses').textContent=Usage.int(data.skillUses);
    heatmap();
  }
  const monthDay=date=>Number(date.slice(5,7))+'月'+Number(date.slice(8))+'日';
  function describeUsage(node,date,value,tipLabel,period,lastDay,chats){
    node.dataset.date=date;
    node.dataset.tipLabel=tipLabel;
    const extra=chats==null?'':Usage.int(chats)+' 次聊天';
    node.dataset.tipValue=(extra?extra+'\n':'')+Usage.short(value)+' 个 Token';
    node.setAttribute('aria-label',[period,extra,Usage.int(value)+' 个 Token'].filter(Boolean).join('，'));
    node.setAttribute('role','img');
    node.tabIndex=date===lastDay?0:-1;
  }
  function dailyActivity(grid,year,lastDay){
    const {cells,months}=Usage.activityWindow(stats,data.end,'daily',data.year);
    const chatCells=stats.chats&&Usage.activityWindow({from:stats.from,values:stats.chats},data.end,'daily',data.year).cells;
    const max=Math.max(1,...cells.filter(d=>d.inYear).map(d=>d.value));
    grid.style.setProperty('--columns',cells.length/7);
    grid.replaceChildren(...cells.map((d,i)=>{
      const square=document.createElement('span');
      const available=d.inYear&&d.date<=data.end;
      square.className=available?'heat-cell':'heat-cell outside';
      square.dataset.level=String(d.value?1+[.19,.29,.38].filter(t=>d.value/max>=t).length:0);
      if(available){
        const showYear=data.start.slice(0,4)!==data.end.slice(0,4)||!d.date.startsWith(year);
        describeUsage(square,d.date,d.value,(showYear?d.date.slice(0,4)+'年':'')+monthDay(d.date),d.date,lastDay,chatCells?.[i].value);
      }else square.setAttribute('aria-hidden','true');
      return square;
    }));
    return months;
  }
  function weeklyActivity(grid,lastDay){
    const {weeks,months}=Usage.activityColumns(stats,data.end,mode,data.year);
    const chatWeeks=stats.chats&&Usage.activityColumns({from:stats.from,values:stats.chats},data.end,mode,data.year).weeks;
    const prefix=mode==='cumulative'?'累计至 ':'';
    grid.style.setProperty('--columns',weeks.length);
    grid.replaceChildren(...weeks.map((week,i)=>{
      const column=document.createElement('span');
      column.className='heat-column';
      column.dataset.weekStart=week.start;
      if(week.available){
        const label=prefix+week.start.slice(0,4)+'年'+monthDay(week.start)+'起的一周';
        describeUsage(column,week.end,week.value,label,prefix+week.start+' 至 '+week.end,lastDay,chatWeeks?.[i].value);
      }else column.setAttribute('aria-hidden','true');
      for(let row=0;row<7;row++){
        const tile=document.createElement('span');
        tile.className='heat-cell';
        if(row>=7-week.height)tile.classList.add('filled');
        tile.setAttribute('aria-hidden','true');
        column.append(tile);
      }
      return column;
    }));
    return months;
  }
  function heatmap(){
    hideProfileTip();
    const grid=$('heat'),year=data.year||data.end.slice(0,4);
    const lastDay=year===data.end.slice(0,4)?data.end:year+'-12-31';
    grid.dataset.view=mode;
    const heading=stats.chats?'活动':'Token 活动';
    $('activity-title').textContent=heading;
    grid.setAttribute('aria-label',(data.year?year+' 年':'截至 '+data.end+' 的最近 52 周')+' '+heading+' · '+({daily:'每天',weekly:'每周',cumulative:'累计总量'})[mode]);
    const months=mode==='daily'?dailyActivity(grid,year,lastDay):weeklyActivity(grid,lastDay);
    $('months').replaceChildren(...months.map((month,i)=>{
      const label=document.createElement('span');label.textContent=month+'月';
      if(i===months.length-1)label.className='last-month';
      return label;
    }));
    for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  }
  $('heat').addEventListener('keydown',e=>{
    const offset={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1}[e.key];
    if(!offset||!e.target.dataset.date)return;
    if(e.target.classList.contains('heat-column')){
      e.preventDefault();
      const neighbor=offset<0?e.target.previousElementSibling:e.target.nextElementSibling;
      if(neighbor?.hasAttribute('data-date'))neighbor.focus();
      return;
    }
    const next=Sim.iso(Date.parse(e.target.dataset.date+'T00:00:00Z')+offset*Sim.DAY);
    const node=$('heat').querySelector('[data-date="'+next+'"]');
    e.preventDefault();
    if(node)node.focus();
  });
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;heatmap();};
  function plots(){
    if(activePage!=='deepseek'||!currentBill)return;
    Charts.draw($('cost-plot'),currentBill.days,'fee');Charts.draw($('req-plot'),currentBill.days,'requests');
    const flashDays=currentBill.days.map(({date,hour,byService})=>({date,hour,...byService.flash}));
    Charts.draw($('token-plot'),flashDays,'tokens');
    Charts.draw($('tool-plot'),currentBill.days,'requests','toolSearch');Charts.draw($('server-plot'),currentBill.days,'requests','serverSearch');
  }
  function billing(){
    const day=$('bill-day');
    day.min=Sim.iso(data.billStop-29*Sim.DAY);day.max=data.billEnd;
    if(!day.value||!day.validity.valid)day.value=data.billEnd;
    day.setAttribute('value',day.value);
    $('bill-day-field').hidden=count!==1;
    currentBill=Usage.billing(data,count,day.value);const b=currentBill;
    $('bill-period').textContent=b.start===b.end?b.start:b.start+' — '+b.end;
    $('balance').textContent='¥'+Usage.yuan(data.balance);
    $('balance-status').textContent=data.alertAt===null?'余额预警未开启':data.balance<data.alertAt?'余额低于预警值':'余额预警已开启';
    $('spend').textContent=$('chart-fee').textContent='¥'+Usage.yuan(b.cents);
    $('requests').textContent=Usage.int(b.requests);
    $('tokens').textContent=Usage.int(b.tokens);
    $('flash-tokens').textContent=Usage.int(b.byService.flash.tokens);
    $('tool-tokens').textContent=Usage.int(b.byService.toolSearch.tokens);
    $('server-tokens').textContent=Usage.int(b.byService.serverSearch.tokens);
    $('flash-requests').textContent=Usage.int(b.flash);
    $('tool-requests').textContent=Usage.int(b.toolSearch);
    $('server-requests').textContent=Usage.int(b.serverSearch);
    for(const n of document.querySelectorAll('.bill-stat'))n.classList.toggle('large-value',n.querySelector('strong').textContent.length>=13);
    $('range').value=String(count);plots();
  }
  function paintTheme(){
    const accent=activePage==='codex'?data.theme:'orange';
    for(const root of [document.documentElement,$('scene')]){
      root.dataset.view=activePage;
      root.dataset.accent=accent;
      root.dataset.appearance=data.appearance;
      root.dataset.profileSurface=data.profileSurface;
    }
    $('scene').dataset.billShade=data.billShade;
  }
  function render(){
    hideProfileTip();
    Charts.dismiss();
    activePage=location.hash==='#deepseek'?'deepseek':'codex';
    const isCodex=activePage==='codex';
    $('codex').hidden=!isCodex;$('deepseek').hidden=isCodex;
    $('scene').className='scene '+(isCodex?'profile-scene':'bill-scene');
    paintTheme();
    for(const a of pageLinks){
      if(a.dataset.page===activePage)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    }
    document.title=pageNames[activePage]+' · Token Studio';
    if(isCodex)profile();else billing();
  }
  function navigate(){
    if(dialog.open)dialog.close();
    render();window.scrollTo({top:0,behavior:'instant'});
  }
  for(const link of pageLinks)link.addEventListener('click',event=>{
    if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    if(location.hash!==link.hash)history.pushState(null,'',link.hash);
    navigate();
  });
  window.addEventListener('hashchange',navigate);
  $('range').onchange=()=>{count=Number($('range').value);billing();};
  $('bill-day').onchange=()=>{if($('bill-day').reportValidity())billing();};
  $('bill-day').onblur=()=>{if(!$('bill-day').validity.valid)$('bill-day').value=currentBill.end;};
  const billDetails=[...document.querySelectorAll('#deepseek details')];
  function closeBillDetails(){for(const node of billDetails)node.open=false;}
  document.addEventListener('pointerdown',event=>{
    for(const node of billDetails)if(node.open&&!node.contains(event.target))node.open=false;
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const open=billDetails.find(node=>node.open);
    if(open){open.open=false;open.querySelector('summary').focus();}
  });
  let lastWidth=-1,lastHeight=-1;
  new ResizeObserver(entries=>{
    const box=entries[0].contentRect,width=Math.round(box.width),height=Math.round(box.height);
    if(activePage!=='deepseek'||!width||(width===lastWidth&&height===lastHeight))return;
    lastWidth=width;lastHeight=height;
    cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(plots);
  }).observe($('cost-plot'));
  const form=$('settings-form'),dialog=$('settings');
  const keys={codex:['codex','peak','start','end','year','name','handle','minutes','featured','theme','appearance','profileSurface',
      'avatarShape','chats','fastPercent','reasoning','reasoningPercent','exploredSkills','skillUses'],
    deepseek:['tokens','spend','requests','balance','alertAt','billEnd','appearance','billShade','billEditing','billWorkload']};
  const billNumbers=['tokens','requests','spend'];
  const billEditors=[...billNumbers,'balance','alertAt'];
  const editorNumber=(key,parsed)=>parsed[key]===null?'':key==='tokens'||key==='requests'?String(parsed[key]):(parsed[key]/100).toFixed(2);
  // The saved bill keeps its original breakdown until a billing number is edited.
  let billDriver='manual',lastBillValues={};
  function rememberBillValues(){
    lastBillValues=Object.fromEntries(billNumbers.map(key=>[key,form.elements[key].value]));
  }
  function stripGrouping(input){
    const text=input.value;
    if(!/[,，]/.test(text))return;
    const clean=value=>value.replace(/[,，]/g,'');
    const {selectionStart:start,selectionEnd:end,selectionDirection:direction}=input;
    input.value=clean(text);
    if(start!==null)input.setSelectionRange(clean(text.slice(0,start)).length,clean(text.slice(0,end)).length,direction);
  }
  function billOptions(){
    const fields=form.elements;
    $('bill-workload-field').hidden=fields.billEditing.value!=='auto';
    const scenario=Usage.workloads[fields.billWorkload.value];
    const [hit,miss,output]=scenario.parts.map(part=>part/10+'%');
    $('bill-match-hint').textContent='每次请求约 '+Usage.int(scenario.perRequest)+' Token，按 Flash 空闲价估算。输入缓存命中占 '+hit+'，未命中占 '+miss+'，输出占 '+output+'。';
  }
  function estimateBilling(driver){
    const fields=form.elements;
    billDriver=driver;
    let estimate;
    try{estimate=Usage.billingInputs({billMatch:driver,billWorkload:fields.billWorkload.value,[driver]:fields[driver].value});}
    catch{ /* Typing can leave a value incomplete; submit reports the field error. */ }
    for(const key of billNumbers)if(key!==driver)fields[key].value=estimate?editorNumber(key,estimate):'';
    rememberBillValues();
  }
  let pendingAvatar='',avatarJob=0;
  form.elements.avatarShape.onchange=()=>shapePortrait($('avatar-preview'),form.elements.avatarShape.value);
  function showAvatarPreview(value){
    pendingAvatar=value;
    $('avatar-preview').src=value||defaultPortrait;
    $('avatar-reset').disabled=!value;
  }
  function resetAvatarDraft(value){
    avatarJob++;
    $('avatar-file').value='';$('avatar-error').hidden=true;
    $('apply-edit').disabled=false;showAvatarPreview(value);
  }
  $('avatar-choose').onclick=()=>$('avatar-file').click();
  $('avatar-reset').onclick=()=>resetAvatarDraft('');
  $('avatar-file').onchange=async event=>{
    const file=event.target.files[0];
    if(!file)return;
    const job=++avatarJob;
    event.target.value='';$('avatar-error').hidden=true;$('apply-edit').disabled=true;$('avatar-reset').disabled=false;
    let image;
    try{
      image=await createImageBitmap(file);
      if(job!==avatarJob||!dialog.open)return;
      const side=Math.min(image.width,image.height),canvas=document.createElement('canvas');
      canvas.width=canvas.height=384;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,384,384);
      showAvatarPreview(canvas.toDataURL('image/png'));
    }catch{
      if(job===avatarJob&&dialog.open){
        $('avatar-error').textContent='无法读取这张图片，请重新选择 PNG、JPG 或 WebP 图片。';$('avatar-error').hidden=false;
      }
    }finally{
      image?.close();
      if(job===avatarJob){$('apply-edit').disabled=false;$('avatar-reset').disabled=!pendingAvatar;}
    }
  };
  dialog.addEventListener('close',()=>{if(!dialog.open){avatarJob++;$('apply-edit').disabled=false;}});
  let pendingSeed,pendingBillSeed;
  const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const activityChanged=p=>p.codex!==data.codex||p.peak!==data.peak||p.start!==data.start||p.end!==data.end;
  function readDraft(siteOnly){
    const next={...draft};
    if(activePage==='deepseek'){
      for(const key of billEditors)stripGrouping(form.elements[key]);
      const changed=billNumbers.find(key=>form.elements[key].value!==lastBillValues[key]);
      const automatic=form.elements.billEditing.value==='auto';
      if(automatic&&changed)estimateBilling(changed);
      next.billMatch=automatic?billDriver:'manual';
      next.billSeed=pendingBillSeed;
    }
    for(const k of siteOnly?['featured']:keys[activePage])next[k]=form.elements.namedItem(k).value;
    if(activePage==='codex'&&!siteOnly){
      next.avatar=pendingAvatar;next.seed=pendingSeed;next.plugins=pluginBoxes.filter(box=>box.checked).map(box=>box.value);
    }
    return next;
  }
  function showFieldError(name,message){
    const error=$('form-error'),input=form.elements.namedItem(name);
    const container=input?.closest('.field')||form.querySelector('.dialog-fields');
    container.append(error);error.textContent=message;error.hidden=false;
    if(input){input.setAttribute('aria-invalid','true');input.setAttribute('aria-errormessage','form-error');input.focus();}
    error.scrollIntoView({block:'nearest'});
  }
  function validateDraft(next){
    try{return Usage.parse(next);}catch(err){showFieldError(err.field,err.message);return null;}
  }
  function yearOptions(selected=form.elements.year.value){
    const {start,end,year}=form.elements;
    const first=Number(start.value.slice(0,4)),last=Number(end.value.slice(0,4));
    const valid=first>=1000&&first<=last&&last<=9998;
    $('activity-year-field').hidden=!valid;
    const options=[new Option('截至所选日期的最近 52 周','')];
    if(valid)for(let y=last;y>=first;y--)options.push(new Option(String(y)+' 年',String(y)));
    year.replaceChildren(...options);
    year.value=valid&&Number(selected)>=first&&Number(selected)<=last?selected:'';
  }
  for(const name of ['start','end'])form.elements.namedItem(name).addEventListener('change',()=>yearOptions());
  function clearError(){
    $('form-error').hidden=true;
    for(const field of form.querySelectorAll('[aria-invalid]')){
      field.removeAttribute('aria-invalid');field.removeAttribute('aria-errormessage');
    }
  }
  function fill(raw){
    for(const k of keys[activePage])form.elements.namedItem(k).value=raw[k];
    if(activePage==='codex'){
      resetAvatarDraft(raw.avatar||'');
      shapePortrait($('avatar-preview'),raw.avatarShape);
      yearOptions(raw.year);pendingSeed=raw.seed;
      $('distribution-status').textContent='';
      for(const box of pluginBoxes)box.checked=raw.plugins.includes(box.value);
    }else{
      const parsed=Usage.parse(raw);
      for(const key of billEditors)form.elements[key].value=editorNumber(key,parsed);
      pendingBillSeed=raw.billSeed;
      $('bill-distribution-status').textContent='';
      billDriver=parsed.billMatch;billOptions();rememberBillValues();
    }
    clearError();
  }
  function openSettings(focusKey){
    hideProfileTip();
    Charts.dismiss();
    dialog.dataset.page=activePage;
    const siteOnly=focusKey==='featured';
    dialog.dataset.scope=siteOnly?'site':'page';
    const siteAction=data.featured?'编辑站点':'创建站点';
    $('settings-title').textContent=siteOnly?siteAction:'设置';
    $('apply-edit').textContent=siteOnly?(data.featured?'保存修改':'创建站点'):'应用修改';
    $('codex-fields').hidden=activePage!=='codex';$('deepseek-fields').hidden=activePage!=='deepseek';
    $('accent-field').hidden=activePage!=='codex';
    $('edit-scope').textContent=siteOnly?'站点名称将显示在本地个人主页的精选作品中。':pageNames[activePage];
    fill(draft);dialog.showModal();
    const driver=activePage==='deepseek'&&data.billMatch!=='manual'?data.billMatch:keys[activePage][0];
    const input=focusKey==='avatar'?$('avatar-choose'):form.elements.namedItem(focusKey||driver);input.focus();input.select?.();
  }
  $('edit').onclick=()=>openSettings();$('edit-work').onclick=()=>openSettings('featured');
  $('edit-profile').onclick=()=>openSettings('avatar');
  $('balance-alert').onclick=()=>openSettings('alertAt');
  $('bill-settings').onclick=()=>{closeBillDetails();openSettings();};
  $('close-settings').onclick=$('cancel').onclick=()=>dialog.close();$('reset-view').onclick=()=>fill(Usage.example());
  $('regenerate').onclick=()=>{
    clearError();
    const p=validateDraft(readDraft(false));
    if(!p)return;
    if(p.peak*p.count===p.codex){
      $('distribution-status').textContent='这些条件只允许一种每日分布。';return;
    }
    pendingSeed=String(activityChanged(p)?freshSeed():Usage.reshuffleSeed(stats,freshSeed()));
    $('distribution-status').textContent='应用修改后保存新分布。';
  };
  $('regenerate-bill').onclick=()=>{
    clearError();
    const p=validateDraft(readDraft(false));
    if(!p)return;
    if(!p.tokens&&!p.requests&&!p.spend){
      $('bill-distribution-status').textContent='当前总量为零，每个时段的用量都是 0。';
      return;
    }
    const next=freshSeed();
    pendingBillSeed=String(String(next)===pendingBillSeed?(next+1)>>>0:next);
    $('bill-distribution-status').textContent='点「应用修改」保存这次分配。';
  };
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  form.addEventListener('input',clearError);
  function editBilling(event){
    if(event.isComposing)return;
    const input=event.target,key=input.name,automatic=form.elements.billEditing.value==='auto';
    if(billEditors.includes(key))stripGrouping(input);
    if(key==='billEditing'||key==='billWorkload'){
      if(event.type!=='change')return;
      clearError();billOptions();
      if(automatic)estimateBilling(billDriver==='manual'?'tokens':billDriver);
      else{billDriver='manual';rememberBillValues();}
    }else if(billNumbers.includes(key)&&(input.value!==lastBillValues[key]||(automatic&&billDriver==='manual'&&event.type==='input'))){
      if(automatic)estimateBilling(key);else rememberBillValues();
    }
  }
  for(const event of ['input','change','compositionend'])$('deepseek-fields').addEventListener(event,editBilling);
  form.onsubmit=e=>{
    e.preventDefault();if($('apply-edit').disabled)return;clearError();
    const siteOnly=dialog.dataset.scope==='site';
    const next=readDraft(siteOnly);
    if(siteOnly&&!data.featured&&!next.featured.trim()){
      showFieldError('featured','请输入站点名称。');return;
    }
    const parsed=validateDraft(next);
    if(!parsed)return;
    if(activePage==='deepseek'){
      for(const key of billEditors)next[key]=editorNumber(key,parsed);
      if(parsed.billSeed==='sample'&&!Usage.isExampleBill(parsed)){
        parsed.billSeed=freshSeed();
        next.billSeed=String(parsed.billSeed);
      }
      if(['billSeed','billWorkload','tokens','requests','spend'].some(key=>parsed[key]!==data[key])){
        parsed.billPattern=next.billPattern='services';
      }
    }
    const changed=activityChanged(parsed);
    if(parsed.seed==='sample'&&changed){
      const sample=Usage.example();
      if(!(parsed.start===sample.start&&parsed.end===sample.end&&parsed.codex===Sim.tokens(sample.codex)&&parsed.peak===Sim.tokens(sample.peak))){
        parsed.seed=freshSeed();next.seed=String(parsed.seed);
      }
    }
    if(changed||parsed.seed!==data.seed||parsed.chats!==data.chats)stats=Usage.profile(parsed);
    draft=next;data=parsed;
    let saved=true;try{localStorage.setItem(STORAGE,JSON.stringify(draft));}catch{saved=false;}
    if(activePage==='deepseek'){count=30;$('bill-day').value=data.billEnd;}
    dialog.close();render();notify((siteOnly?'精选站点已更新':'模拟数据已更新')+(saved?'':' · 仅本次打开有效'));
  };
  async function exportImage(){
    if($('export').disabled)return;
    hideProfileTip();
    closeBillDetails();
    const picture=$('scene'),page=activePage,until=page==='codex'?data.end:data.billEnd;
    $('export').disabled=$('bill-export').disabled=true;
    Charts.dismiss();
    try{const dimensions=await Snapshot.save(picture,'TokenStudio-'+page+'-'+until+'.png');notify('已生成 PNG · '+dimensions);}
    catch{notify('图片保存失败，请在本机浏览器中重新打开此文件再试。');}
    finally{$('export').disabled=$('bill-export').disabled=false;}
  }
  $('export').onclick=$('bill-export').onclick=exportImage;
  $('bill-csv').onclick=()=>{
    const b=currentBill;
    const rows=[['日期','时段','消费金额（CNY）','API 请求次数','deepseek-flash','tool-search','server-tool-search','Tokens','输入（命中缓存）','输入（未命中缓存）','输出',
      'deepseek-flash Tokens','tool-search Tokens','server-tool-search Tokens','deepseek-flash 消费金额（CNY）','tool-search 消费金额（CNY）','server-tool-search 消费金额（CNY）']];
    for(const d of b.days)rows.push([d.date,d.hour===undefined?'全天':Charts.hourRange(d.hour),(d.cents/100).toFixed(2),d.requests,d.flash,d.toolSearch,d.serverSearch,d.tokens,d.cacheHit,d.cacheMiss,d.output,
      d.byService.flash.tokens,d.byService.toolSearch.tokens,d.byService.serverSearch.tokens,(d.flashFee/100).toFixed(2),(d.toolFee/100).toFixed(2),(d.serverFee/100).toFixed(2)]);
    const csv='\uFEFF'+rows.map(row=>row.join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='TokenStudio-DeepSeek-'+b.start+(b.start===b.end?'':'_'+b.end)+'.csv';
    closeBillDetails();document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('bill-more').querySelector('summary').focus({preventScroll:true});
  };
  render();
})();
