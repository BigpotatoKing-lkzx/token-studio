(() => {
  const $=id=>document.getElementById(id);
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
  const defaultPortrait=$('portrait').getAttribute('src');
  for(const host of document.querySelectorAll('i[data-icon]')){
    const path=icons[host.dataset.icon];if(!path)continue;
    const svg=Charts.shape('svg',{class:'ui-ico',viewBox:'0 0 24 24','aria-hidden':'true',focusable:'false'});
    svg.append(Charts.shape('path',{d:path}));
    if(host.dataset.icon==='nib')svg.append(Charts.shape('circle',{cx:12.3,cy:11.7,r:2.1,fill:'currentColor',stroke:'none'}));
    host.append(svg);
  }

  const host=parent.personalHost;
  document.documentElement.style.setProperty('--app-font',host.fontFamily);
  let draft=Usage.example(),mode='daily',toastTimer;
  const defaults={...draft,profileSurface:'warm',...host.initial};
  try{
    const candidate=Usage.migrate(defaults,defaults.theme);
    candidate.plugins=Usage.parse(candidate).plugins;
    draft=candidate;
    if(host.hasData&&!host.imported(draft))host.notice='用量已载入，空间不足，未保存。';
  }catch{
    draft.appearance=host.initial.appearance;
    host.notice='旧用量参数不完整，本次显示示例。';
  }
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
    const top=document.querySelector('.top').getBoundingClientRect().bottom+gap;
    const useBelow=isPlugin?below+size.height+gap<=height:above<top;
    const y=Math.max(top,Math.min(height-gap-size.height,useBelow?below:above));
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

  function render(){
    hideProfileTip();
    for(const root of [document.documentElement,$('scene')]){
      root.dataset.view='codex';root.dataset.accent=data.theme;
      root.dataset.appearance=data.appearance;root.dataset.profileSurface=data.profileSurface;
    }
    profile();
  }
  const form=$('settings-form'),dialog=$('settings');
  const keys=['codex','peak','start','end','year','name','handle','minutes','featured','theme','appearance','profileSurface',
      'avatarShape','chats','fastPercent','reasoning','reasoningPercent','exploredSkills','skillUses'];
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
      const canvas=document.createElement('canvas');
      showAvatarPreview(parent.avatarThumbnail(image,canvas));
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

  let pendingSeed;
  const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const activityChanged=p=>p.codex!==data.codex||p.peak!==data.peak||p.start!==data.start||p.end!==data.end;
  function readDraft(siteOnly){
    const next={...draft};
    for(const k of siteOnly?['featured']:keys)next[k]=form.elements.namedItem(k).value;
    if(!siteOnly){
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
    for(const k of keys)form.elements.namedItem(k).value=raw[k];
    resetAvatarDraft(raw.avatar||'');
    shapePortrait($('avatar-preview'),raw.avatarShape);
    yearOptions(raw.year);pendingSeed=raw.seed;
    $('distribution-status').textContent='';
    for(const option of pluginBoxes)option.checked=raw.plugins.includes(option.value);
    clearError();
  }
  function openSettings(focusKey){
    hideProfileTip();
    dialog.dataset.page='codex';
    const siteOnly=focusKey==='featured';
    dialog.dataset.scope=siteOnly?'site':'page';
    const siteAction=data.featured?'编辑站点':'创建站点';
    $('settings-title').textContent=siteOnly?siteAction:'编辑个人资料';
    $('apply-edit').textContent=siteOnly?(data.featured?'保存修改':'创建站点'):'应用修改';
    $('edit-scope').textContent=siteOnly?'仅在本机展示。':'模拟用量仅在本机保存。头像和昵称与聊天共用。';
    fill(draft);dialog.showModal();
    const input=focusKey==='avatar'?$('avatar-choose'):form.elements.namedItem(focusKey||'codex');
    input.focus();input.select?.();
  }
  $('edit').onclick=()=>openSettings();$('edit-work').onclick=()=>openSettings('featured');
  $('edit-profile').onclick=()=>openSettings('avatar');
  $('close-settings').onclick=$('cancel').onclick=()=>dialog.close();
  $('reset-view').onclick=()=>fill({...Usage.example(),name:data.name,avatar:data.avatar,handle:data.handle,appearance:data.appearance});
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
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  form.addEventListener('input',clearError);
  form.onsubmit=e=>{
    e.preventDefault();if($('apply-edit').disabled)return;clearError();
    const siteOnly=dialog.dataset.scope==='site';
    const next=readDraft(siteOnly);
    if(siteOnly&&!data.featured&&!next.featured.trim()){
      showFieldError('featured','请输入站点名称。');return;
    }
    const parsed=validateDraft(next);
    if(!parsed)return;
    const changed=activityChanged(parsed);
    if(parsed.seed==='sample'&&changed){
      const sample=Usage.example();
      if(!(parsed.start===sample.start&&parsed.end===sample.end&&parsed.codex===Sim.tokens(sample.codex)&&parsed.peak===Sim.tokens(sample.peak))){
        parsed.seed=freshSeed();next.seed=String(parsed.seed);
      }
    }

    const identity={};
    if(parsed.name!==data.name)identity.nickname=parsed.name;
    if(parsed.avatar!==data.avatar)identity.avatar=parsed.avatar;
    if(!host.save(next,identity)){
      showFieldError('','本地空间不足，未能保存修改。');return;
    }
    if(changed||parsed.seed!==data.seed||parsed.chats!==data.chats)stats=Usage.profile(parsed);
    draft=next;data=parsed;dialog.close();render();notify(siteOnly?'精选站点已更新':'个人资料已保存');
  };
  $('export').onclick=async()=>{
    hideProfileTip();$('export').disabled=true;
    try{const size=await Snapshot.save($('scene'),'Codex-'+data.end+'.png');notify('已生成 PNG · '+size);}
    catch{notify('保存图片失败，请重试。');}
    finally{$('export').disabled=false;}
  };
  window.addEventListener('keydown',e=>{
    if(dialog.open)return;
    if(e.key==='Escape'||(e.altKey&&e.key==='ArrowLeft')){e.preventDefault();host.back();}
  });
  render();
  if(host.notice)notify(host.notice);
})();
