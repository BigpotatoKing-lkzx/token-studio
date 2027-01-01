'use strict';

const settings=$('settings');
const panels=[...settings.querySelectorAll('[data-panel]')];
const tabs=[...settings.querySelectorAll('[data-page]')];
const formatter=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
let statusTimer,focusBeforeSettings;
function reportSave(text='已保存'){
  clearTimeout(statusTimer);
  $('save-status').textContent=text;
  statusTimer=setTimeout(()=>$('save-status').textContent='',2900);
}
function paintProfile(){
  const all=(selector,fn)=>document.querySelectorAll(selector).forEach(fn);
  all('[data-nickname]',n=>{n.textContent=person.nickname;n.title=person.nickname;});
  all('[data-plan]',n=>{n.textContent=person.plan;n.title=person.plan;});
  const tier=proTier(person.plan),isPro=!!tier||person.plan==='Pro';
  all('[data-plan-family]',n=>n.textContent=isPro?'Pro':person.plan);
  all('[data-avatar]',n=>{
    if(n.firstChild&&n.firstChild.tagName==='IMG'&&n.firstChild.src===person.avatar)return;
    if(person.avatar){
      const img=new Image();img.src=person.avatar;img.alt='';n.replaceChildren(img);
    }else if(!n.querySelector('svg'))n.replaceChildren($('fallback-face').content.cloneNode(true));
  });
  $('avatar-default').hidden=!person.avatar;
  all('[data-credits]',n=>n.textContent=formatter.format(person.credits));
  all('[data-progress]',n=>n.value=person[n.dataset.progress]);
  all('[data-left]',n=>n.textContent=person[n.dataset.left]+'%');
  all('[data-reset]',n=>n.textContent=n.dataset.reset==='five'?person.resetTime:resetLabel(person.resetDate));
  $('five-hour').hidden=isPro;
  all('[data-quota="five"]',n=>n.hidden=isPro);
  const detail=$('plan-speeds');
  detail.hidden=false;
  detail.textContent=planDetails(person.plan);
  $('meter').style.setProperty('--quota',(isPro?person.weekly:person.five)+'%');
  $('meter').dataset.split=String(person.plan==='Plus');
  for(const field of ['five','weekly']){
    const path=$('arc-'+field),arc=PlusQuota.arc(person[field]);
    path.setAttribute('stroke-dasharray',arc.dash);
    path.style.visibility=arc.visible?'visible':'hidden';
  }
  $('meter').title=(isPro?'':'5 小时剩余 '+person.five+'% · ')+'1 周剩余 '+person.weekly+'%';
  $('meter').setAttribute('aria-label',$('meter').title);
  $('prefs').setAttribute('aria-label','账户菜单，'+person.nickname);
  paintQuotaControls();
}
function editProfile(changes){
  changes=PlusQuota.edit(person,changes,Date.now());
  const next=loadProfile(JSON.stringify({...person,...changes}));
  if(!write(profileKey,JSON.stringify(next))){reportSave('存储空间不足，未保存');return false;}
  Object.assign(person,next);syncPersonalIdentity(changes,person);paintProfile();
  if('plan' in changes){
    for(const [mode,power] of Object.entries(powers)){
      const speed=power.speed;
      power.setPlan(person.plan);
      if(power.speed!==speed)write('pocket.power.'+mode,power.save());
    }
    if(!read('pocket.power.chat')&&!previousChatPower&&!read('pocket.workSpeed'))powers.chat.reset();
    refreshLevels();
    speedLabel();
  }
  if(!settings.hidden)reportSave();
  return true;
}
function fillProfile(){
  $('nickname').value=person.nickname;
  const builtin=[...$('account-plan').options].some(o=>o.value!=='custom'&&o.value===person.plan);
  $('account-plan').value=builtin?person.plan:'custom';
  $('custom-plan').hidden=builtin;
  $('custom-plan').value=builtin?'':person.plan;
  for(const field of ['five','weekly','resetTime','resetDate','weeklyResetTime','credits','fiveCost','weeklyCost'])$(field).value=person[field];
  paintProfile();
}
let quotaTimer;
function paintQuotaControls(){
  const enabled=PlusQuota.active(person),now=Date.now(),plus=person.plan==='Plus';
  $('plus-demo').hidden=!plus;
  $('quota-switch').checked=enabled;
  $('quota-costs').hidden=!enabled;
  $('demo-rates').hidden=!enabled;
  $('quota-manual').hidden=enabled;
  for(const field of ['five','weekly']){
    const time=$(field+'-countdown');
    time.hidden=!enabled;
    $(field+'-manual').hidden=enabled;
    if(enabled)time.textContent=PlusQuota.remaining(person[field+'Until'],now);
    for(const id of [field,field+'Cost']){
      if(document.activeElement!==$(id))$(id).value=person[id];
    }
  }
  clearTimeout(quotaTimer);
  if(enabled){
    const dates=[person.fiveUntil,person.weeklyUntil].filter(d=>d>0);
    if(dates.length)quotaTimer=setTimeout(refreshQuota,Math.max(100,Math.min(30000,Math.min(...dates)-now+10)));
  }
}
function refreshQuota(){
  const changes=PlusQuota.refresh(person,Date.now());
  if(Object.keys(changes).length){
    // The focused input normally keeps its draft. Don't let a displayed pre-reset
    // balance get committed again on blur if the clock rolls over during editing.
    const input=document.activeElement,field=input?.id;
    const sync=(field==='five'||field==='weekly')&&field in changes&&
      limit(input.value,NaN)===person[field];
    const selected=sync&&input.selectionStart===0&&input.selectionEnd===input.value.length;
    if(!editProfile(changes))return false;
    if(sync){
      input.value=person[field];
      if(selected)input.select();
    }
  }else paintQuotaControls();
  return true;
}
function quotaPermit(mode,effort){
  if(!PlusQuota.metered(person,mode,effort))return {count:false};
  if(!refreshQuota())return null;
  const reason=PlusQuota.blocked(person,mode,effort);
  if(reason){
    toast(reason+'模拟额度已用完。可切到 ChatGPT 即时，或在「用量与账单」调整。');
    return null;
  }
  return {count:true};
}
function completeQuota(){
  if(!PlusQuota.active(person)||!refreshQuota())return;
  const changes=PlusQuota.charge(person,Date.now());
  if(Object.keys(changes).length&&!editProfile(changes))toast('本次模拟用量未能保存。');
}
$('quota-switch').onchange=e=>{
  if(!editProfile({autoQuota:e.target.checked}))paintQuotaControls();
};
window.addEventListener('focus',()=>{if(PlusQuota.active(person))refreshQuota();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&PlusQuota.active(person))refreshQuota();});
if(!read(profileKey))write(profileKey,JSON.stringify(person));
fillProfile();
refreshQuota();

function openAccount(anchor){
  if(owner===anchor&&!popup.hidden){closePop();return;}
  const usage=anchor===$('meter');
  const panel=$(usage?'usage-menu':'account-menu').content.cloneNode(true);
  for(const el of panel.querySelectorAll('[data-icon]'))icon(el,el.dataset.icon);
  const split=usage&&person.plan==='Plus';
  showPopup(anchor,usage?'account limits'+(split?' plus-limits':''):'account profile-menu',panel);
  const place=()=>{
    const base=anchor.getBoundingClientRect();
    const width=$('sidebar').getBoundingClientRect().width;
    // #popup is shared with the model picker, search and other menus.
    popup.style.setProperty('--account-width',Math.min(usage?261.3333:width-13,innerWidth-16)+'px');
    if(split){
      const pos=PlusQuota.place(base,popup.offsetWidth,popup.offsetHeight,innerWidth,innerHeight);
      popup.style.left=pos.left+'px';popup.style.top=pos.top+'px';
      popup.style.transformOrigin=pos.side==='right'?'left bottom':'center bottom';
      return;
    }
    const left=usage?base.left+(base.width-parseFloat(getComputedStyle(popup).width))/2:base.left;
    popup.style.left=Math.max(8,Math.min(left,innerWidth-popup.offsetWidth-8))+'px';
    popup.style.top=Math.max(8,base.top-popup.offsetHeight-5)+'px';
    popup.style.transformOrigin=usage?'center bottom':'left bottom';
  };
  if(!usage){
    const hidden=read('pocket.hideBuddy')==='1';
    $('buddy-toggle').querySelector('span').textContent=hidden?'显示智能伙伴':'隐藏智能伙伴';
    $('buddy-toggle').onclick=()=>{
      closePop();
      if(write('pocket.hideBuddy',hidden?'0':'1'))$('dot').hidden=!hidden;
    };
    $('invite').onclick=()=>{
      closePop();
      pick('邀请好友',[],'将 ChatPPT 的完整 ZIP 发给朋友即可。个人聊天、头像和套餐保存在本机。');
    };
    $('personalize').onclick=()=>openSettings('appearance');
    $('open-settings').onclick=()=>openSettings();
    $('account-summary').onclick=()=>openSettings('account');
    $('edit-profile').onclick=openPersonalPage;
    $('menu-help').onclick=()=>{closePop();help();};
    $('logout').onclick=()=>{closePop();toast('ChatPPT 在本地运行，当前没有登录在线账户。');};
    paintProfile();place();return;
  }
  $('open-usage').onclick=()=>openSettings('usage');
  for(const row of popup.querySelectorAll('[data-quota]'))row.onclick=()=>{
    openSettings('usage');const field=$(row.dataset.quota);field.focus();field.select();
  };
  paintProfile();place();
}
$('prefs').onclick=()=>openAccount($('prefs'));
$('meter').onclick=()=>openAccount($('meter'));
const projectUrl='https://github.com/BigpotatoKing-lkzx/token-studio';
$('download').onclick=()=>{
  closePop();
  if(bridge)bridge.postMessage('open-project');
  else window.open(projectUrl,'_blank','noopener,noreferrer');
};
bridge?.addEventListener('message',({data})=>{
  if(data==='project-open-failed')toast('未能打开默认浏览器，请访问 '+projectUrl);
});
for(const trigger of [$('prefs'),$('meter')])trigger.onkeydown=e=>{
  if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
  e.preventDefault();
  if(popup.hidden||owner!==trigger)trigger.click();
  const buttons=[...popup.querySelectorAll('button')].filter(n=>n.getClientRects().length);
  buttons.at(e.key==='ArrowUp'?-1:0)?.focus();
};

// Decode only a local file. Re-encoding the centre square bounds storage and drops EXIF.
let avatarRevision=0;
$('avatar-view').onclick=$('avatar-new').onclick=()=>$('avatar-file').click();
$('avatar-default').onclick=()=>{avatarRevision++;editProfile({avatar:''});};
$('avatar-file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  const revision=++avatarRevision;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024){
    reportSave('请选 12 MB 以内的 PNG、JPG 或 WebP');return;
  }
  let image;
  try{
    image=await createImageBitmap(file);
    if(revision!==avatarRevision)return;
    const avatar=avatarThumbnail(image,document.createElement('canvas'));
    editProfile({avatar});
  }catch{reportSave('图片无法读取，请换一张');}finally{image?.close();}
};
function editText(input,key,fallback){
  input.oninput=e=>{if(!e.isComposing)editProfile({[key]:input.value.trim()||fallback});};
  input.oncompositionend=()=>input.oninput({});
  input.onblur=()=>{input.value=person[key];};
}
editText($('nickname'),'nickname','本地用户');
editText($('custom-plan'),'plan','Plus');
$('account-plan').onchange=()=>{
  const custom=$('account-plan').value==='custom';
  $('custom-plan').hidden=!custom;
  if(custom){$('custom-plan').focus();$('custom-plan').select();}
  else editProfile({plan:$('account-plan').value});
};
for(const field of ['five','weekly','credits','fiveCost','weeklyCost']){
  const input=$(field);
  const parse=field==='credits'?credits:limit;
  const commit=()=>{
    if(input.value.trim())editProfile({[field]:parse(input.value,person[field])});
    input.value=person[field];
  };
  input.oninput=e=>{
    if(e.isComposing)return;
    const value=parse(input.value,NaN);
    if(Number.isFinite(value))editProfile({[field]:value});
  };
  input.onblur=commit;
  input.onkeydown=e=>{if(e.key==='Enter')input.blur();};
}
for(const field of ['resetTime','resetDate','weeklyResetTime'])$(field).onchange=()=>editProfile({[field]:$(field).value});

function settingsPage(name,showContent=true){
  const picked=tabs.find(t=>t.dataset.page===name);
  for(const t of tabs)t.setAttribute('aria-current',t===picked?'page':'false');
  for(const p of panels)p.hidden=p.dataset.panel!==name;
  $('page-title').textContent=picked?.textContent||'搜索结果';
  $('no-results').hidden=!!picked;
  if(name==='account'||name==='usage'||name==='general')fillProfile();
  if(name==='config')modelPreferences();
  if(name==='visibility')drawModelVisibility();
  if(name==='custom')showCustomModels();
  if(name==='local')scanModels();else cancelLocalTest();
  if(name==='shortcuts')shortcutList();
  if(showContent)settings.classList.add('detail');
  $('setting-scroll').scrollTop=0;
}
function findSettings(){
  const q=$('setting-search').value.trim().toLowerCase();
  for(const t of tabs)t.hidden=!(t.textContent+' '+t.dataset.terms).toLowerCase().includes(q);
  for(const label of $('setting-tabs').querySelectorAll('div'))label.hidden=!!q;
  settingsPage(tabs.find(t=>!t.hidden)?.dataset.page,false);
  $('setting-tabs').dataset.empty=String(tabs.every(t=>t.hidden));
}
$('setting-search').oninput=findSettings;
$('setting-search').onkeydown=e=>{
  if(e.key==='Enter')tabs.find(t=>!t.hidden)?.click();
};
function openSettings(name='general'){
  closePop();
  if(settings.hidden){
    focusBeforeSettings=document.activeElement;
    for(const id of ['sidebar','main','inspector'])$(id).inert=true;
  }
  settings.hidden=false;
  document.body.classList.add('in-settings');
  $('setting-search').value='';findSettings();settingsPage(name);
  $('save-status').textContent='';
  if(innerWidth>700)$('close').focus({preventScroll:true});
  else $('page-list').focus({preventScroll:true});
}
function closeSettings(){
  if(settings.hidden)return;
  cancelLocalTest();
  document.activeElement?.blur();
  settings.hidden=true;
  document.body.classList.remove('in-settings');
  for(const id of ['main','inspector','sidebar'])$(id).inert=false;
  document.body.classList.remove('drawer');
  resize();layoutHeader();
  if(focusBeforeSettings?.isConnected&&focusBeforeSettings.getClientRects().length)focusBeforeSettings.focus();
  else box.focus();
}
$('close').onclick=closeSettings;
$('settings-return').onclick=()=>$('personal-frame').hidden?closeSettings():closePersonalPage();
$('page-list').onclick=()=>settings.classList.remove('detail');
for(const t of tabs)t.onclick=()=>settingsPage(t.dataset.page);
for(const b of document.querySelectorAll('[data-skin]'))b.onclick=()=>{setTheme(b.dataset.skin);reportSave();};
$('profile-usage').onclick=()=>openSettings('usage');
$('change-plan').onclick=()=>openSettings('account');
$('rail-reset').onclick=()=>{edge.ondblclick();reportSave('已恢复默认宽度');};

function preference(id,key,fallback,apply=()=>{}){
  const node=$(id),toggle=node.type==='checkbox';
  const initial=read(key)??fallback;
  if(toggle)node.checked=initial==='1';
  else node.value=[...node.options].some(o=>o.value===initial)?initial:fallback;
  const get=()=>toggle?node.checked?'1':'0':node.value;
  node.onchange=()=>{apply(get());reportSave(write(key,get())?'已保存':'未保存');};
  apply(get());
}
preference('show-examples','pocket.examples',showExamples?'1':'0',value=>toggleExamples(value==='1'));
preference('submit-key','pocket.submit','enter',()=>{});
preference('text-size','pocket.fontSize','14',v=>{
  $('messages').style.fontSize=box.style.fontSize=v+'px';
  resize();
});
preference('ui-font','pocket.fontFamily','default',v=>{
  document.body.dataset.font=v;
  layoutHeader();resize();
});
function setupAccents(){
  const choices=$('accent-choices');
  const names={default:'默认',blue:'蓝色',green:'绿色',yellow:'黄色',pink:'粉色',orange:'橙色',purple:'紫色',neutral:'黑白'};
  function apply(name){
    document.body.dataset.accent=name;
    $('accent-value').textContent=names[name];
    for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.accent===name));
  }
  for(const [key,label] of Object.entries(names)){
    const b=element('button');
    b.type='button';b.dataset.accent=key;b.title=label;b.setAttribute('aria-label',label);
    b.onclick=()=>{apply(key);reportSave(write('pocket.accent',key)?'已保存':'未保存');};
    choices.append(b);
  }
  const saved=read('pocket.accent');
  apply(Object.hasOwn(names,saved)?saved:'default');
}
setupAccents();
preference('show-suggestions','pocket.starters','1');
preference('allow-infinity','pocket.persistEnabled','0',v=>{
  const p=powers.codex,wasActive=p.persistent;
  p.configure({enabled:v==='1'});
  if(wasActive&&!p.persistent)write('pocket.power.codex',p.save());
  speedLabel();
});
function levelPreferences(){
  const button=$('level-filter'),choices=$('level-choices');
  button.onclick=()=>{
    choices.hidden=!choices.hidden;
    button.setAttribute('aria-expanded',String(!choices.hidden));
  };
  const refresh=()=>{
    const allowed=powers.codex.planLevels;
    const selected=allowed.filter(v=>powers.codex.visible.includes(v));
    button.querySelector('span').textContent=!selected.length?'默认档位':selected.length===allowed.length?'全部档位':'已选 '+selected.length+' 项';
    for(const input of choices.querySelectorAll('input')){
      input.parentNode.hidden=!allowed.includes(input.value);
      input.checked=selected.includes(input.value);
      input.disabled=input.checked&&selected.length===1;
    }
  };
  for(const step of powerSteps){
    const label=element('label'),box=element('input');
    box.type='checkbox';box.value=step;
    label.append(box,step);choices.append(label);
  }
  choices.onchange=()=>{
    const visible=[...choices.querySelectorAll('input:checked')].map(n=>n.value);
    visible.push(...powers.codex.visible.filter(v=>!powers.codex.planLevels.includes(v)));
    if(visible.length&&write('pocket.levels',JSON.stringify(visible))){
      for(const power of Object.values(powers))power.configure({visible});
      speedLabel();reportSave();
    }else reportSave('未保存');
    refresh();
  };
  refresh();
  return refresh;
}
const refreshLevels=levelPreferences();
initLocalModels();
for(const id of ['motion','power'])$(id).addEventListener('change',()=>reportSave());

function shortcutList(){
  const rows=[['发送消息',$('submit-key').value==='enter'?'Enter':'Ctrl + Enter'],['换行','Shift + Enter'],['新聊天','Ctrl + Shift + O'],['新聊天（Codex）','Ctrl + N'],['返回','Alt + ←'],['前进','Alt + →'],['搜索','Ctrl + K'],['显示/隐藏侧边栏','Ctrl + Shift + S'],['切换侧边栏（兼容）','Ctrl + B'],['选择推理强度','Ctrl + Shift + M'],['添加文件等内容','@'],['打开设置','Ctrl + ,'],['返回应用或停止生成','Esc']];
  const list=$('shortcut-list');list.replaceChildren();
  for(const [label,combo] of rows){
    const line=element('div'),keys=element('span','keycaps');
    for(const key of combo.split(' + '))keys.append(element('kbd','',key));
    line.append(element('span','',label),keys);list.append(line);
  }
}
for(const b of document.querySelectorAll('.open-tiers'))b.onclick=()=>openSettings('config');
$('other-plans').onclick=()=>openSettings('account');
for(const b of $('tier-buttons').querySelectorAll('button')){
  b.onclick=()=>{
    if(editProfile({plan:b.dataset.tier})){
      fillProfile();modelPreferences();reportSave('演示套餐已切换');
    }
  };
}
function modelPreferences(){
  for(const b of $('tier-buttons').querySelectorAll('button'))
    b.setAttribute('aria-pressed',String(b.dataset.tier===person.plan));
  $('tier-details').textContent=planDetails(person.plan);
}
// Only change the contents of the menus here. A checkbox never selects a model.
for(const link of document.querySelectorAll('.open-visibility'))link.onclick=()=>openSettings('visibility');
$('manage-custom').onclick=()=>openSettings('custom');
function drawModelVisibility(){
  const extra=$('display-extras'),builtins=$('display-builtins');
  const heading=(body,title)=>{
    const row=element('tr','display-heading'),cell=element('th','',title);
    cell.scope='rowgroup';cell.colSpan=3;row.append(cell);body.replaceChildren(row);
  };
  const add=(body,key,name,builtin)=>{
    const row=element('tr'),label=element('th','',name);
    label.scope='row';row.append(label);
    for(const mode of customModes){
      const p=powers[mode],cell=element('td');
      row.append(cell);
      if(builtin&&!p.builtins.includes(name)){
        cell.append(element('span','display-unavailable','—'));continue;
      }
      const surface=mode==='chat'?'ChatGPT':'Codex';
      const field=element('input'),wrap=element('label');
      field.type='checkbox';field.checked=p.models.includes(name);
      field.dataset.surface=mode;field.dataset.entry=key;
      field.disabled=p.selection===name;
      field.setAttribute('aria-label',surface+' 显示 '+name+(field.disabled?'，使用中':''));
      wrap.append(field);cell.append(wrap);
      if(field.disabled){
        wrap.append(element('small','','使用中'));
        wrap.dataset.hint='请先在 '+surface+' 主界面切换模型';
      }
      field.onchange=()=>{
        const change=DisplayLibrary.show(displayLibrary,mode,key,field.checked);
        if(!saveCustomLibrary(change))field.checked=!field.checked;
      };
    }
    body.append(row);
  };
  heading(extra,'预设与自定义');
  for(const item of DisplayLibrary.all(displayLibrary))add(extra,item.id,item.name,false);
  heading(builtins,'内置模型');
  for(const name of new Set([...powers.chat.builtins,...powers.codex.builtins]))add(builtins,name,name,true);
}


// Only this settings panel edits the display library. The main picker receives ordinary model options.
let customEditId='',pendingRemoval='';
const customModes=['chat','codex'];
function customMessage(message,error=false){
  $('custom-message').textContent=message;
  $('custom-message').classList.toggle('error',error);
}
function resetCustomEditor(){
  customEditId='';pendingRemoval='';
  $('custom-name').value='';$('custom-base').value='astra';
  $('custom-save').textContent='添加模型';$('custom-cancel').hidden=true;
  customMessage('可用档位仍取决于演示套餐和常规设置。');
}
function saveCustomLibrary(next){
  const nextPowers={},updates=[];
  for(const mode of customModes){
    const updated=DisplayLibrary.attach(powers[mode],next);
    nextPowers[mode]=updated;
    const value=updated.save();
    if(value!==powers[mode].save())updates.push(['pocket.power.'+mode,value]);
  }
  updates.push([displayLibraryKey,JSON.stringify(next)]);
  const savedValues=[];
  try{
    for(const [k,v] of updates){
      const old=localStorage.getItem(k);
      localStorage.setItem(k,v);
      savedValues.push([k,old]);
    }
  }catch{
    // Revert only writes in this edit. Keep the working picker intact if storage is full.
    for(const [k,old] of savedValues.reverse()){
      try{if(old===null)localStorage.removeItem(k);else localStorage.setItem(k,old);}catch{}
    }
    reportSave('未保存');customMessage('本地存储不可用，未更改模型。',true);return false;
  }
  displayLibrary=next;
  Object.assign(powers,nextPowers);
  pendingRemoval='';
  speedLabel();resize();drawCustomRows();reportSave();
  return true;
}
function drawCustomRows(){
  const rows=$('custom-rows');
  rows.replaceChildren();rows.hidden=!displayLibrary.items.length;
  const labels={astra:'Astra',sol:'Sol Work',luna:'Luna'};
  for(const item of displayLibrary.items){
    const row=element('div'),text=element('span','custom-description',item.name);
    const used=customModes.filter(mode=>displayLibrary[mode].includes(item.id)).map(mode=>mode==='chat'?'ChatGPT':'Codex');
    text.append(element('small','',labels[item.template]+' · '+(used.join('、')||'仅保存')));
    const buttons=element('span','custom-actions');
    const editing=pendingRemoval===item.id;
    const edit=element('button','soft',editing?'取消':'编辑');
    edit.onclick=()=>{
      if(editing){pendingRemoval='';drawCustomRows();return;}
      pendingRemoval='';customEditId=item.id;
      $('custom-name').value=item.name;$('custom-base').value=item.template;
      $('custom-save').textContent='保存修改';$('custom-cancel').hidden=false;
      customMessage('编辑会同步到使用这个名称的界面。');
      $('custom-editor').scrollIntoView({block:'nearest'});
      $('custom-name').focus();$('custom-name').select();
      drawCustomRows();
    };
    const remove=element('button','soft custom-remove',editing?'确认移除':'移除');
    if(customModes.some(mode=>powers[mode].slot?.id===item.id)){
      remove.disabled=true;
      text.append(element('small','','正在使用，请先在主界面切换再移除。'));
    }
    remove.onclick=()=>{
      if(!editing){pendingRemoval=item.id;drawCustomRows();return;}
      if(saveCustomLibrary(DisplayLibrary.remove(displayLibrary,item.id))){
        if(customEditId===item.id)resetCustomEditor();
        customMessage('已移除名称。实际模型文件与个人聊天未改变。');
      }
    };
    buttons.append(edit,remove);row.append(text,buttons);rows.append(row);
  }
}
function showCustomModels(){
  resetCustomEditor();drawCustomRows();
}
$('custom-cancel').onclick=()=>{resetCustomEditor();drawCustomRows();};
$('custom-save').onclick=()=>{
  try{
    const editing=!!customEditId;
    let next=DisplayLibrary.edit(displayLibrary,customEditId,$('custom-name').value,$('custom-base').value,()=>'m-'+uid());
    if(!editing)next=DisplayLibrary.show(next,db.mode,next.items.at(-1).id,true);
    if(!saveCustomLibrary(next))return;
    resetCustomEditor();
    const surface=db.mode==='chat'?'ChatGPT':'Codex';
    customMessage(editing?'已保存修改。':'已加入 '+surface+' 的模型菜单。可在「模型显示」里更改显示范围。');
    $('custom-message').scrollIntoView({block:'nearest'});
  }catch(e){customMessage(e.message,true);$('custom-name').focus();}
};
$('custom-name').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();e.stopPropagation();$('custom-save').click();}
};

