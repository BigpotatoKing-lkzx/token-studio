'use strict';
const profileKey='pocket.profile';
const person=loadProfile(read(profileKey),read('pocket.nickname'));
const displayOptions={enabled:read('pocket.persistEnabled')==='1',plan:person.plan};
try{displayOptions.visible=JSON.parse(read('pocket.levels'));}catch{}
// Keep existing Work presets as an upgrade fallback without rewriting the old preferences.
const previousChatPower=read('pocket.power.chat')||read('pocket.power.work');
const powers={
  chat:new PowerPicker(previousChatPower,read('pocket.workSpeed'),{...displayOptions,mode:'chat',...DisplayLibrary.options(displayLibrary,'chat')}),
  codex:new PowerPicker(read('pocket.power.codex'),read('pocket.codeSpeed'),{...displayOptions,...DisplayLibrary.options(displayLibrary,'codex')})
};

function feedback(el,frames,duration=160){
  if(document.body.dataset.motion!=='on')return;
  for(const a of el.getAnimations())if(a.id==='feedback')a.cancel();
  el.animate(frames,{id:'feedback',duration,easing:'cubic-bezier(.2,.76,.24,1)'});
}

function speedLabel(){
  const button=$('speed'),value=button.querySelector('span'),power=powers[db.mode];
  const key=db.mode+' '+power.save()+power.caption+power.effort+currentModelName();
  if(button.dataset.selection===key)return;
  const initial=!button.dataset.selection;
  button.dataset.selection=key;
  button.dataset.custom=String(power.alias);
  value.replaceChildren();
  button.dataset.effort=power?.effort||'';
  button.dataset.speed=power?.speed||'';
  if(power.fast)value.append(speedIcon(element('i','fast-icon'),power));
  if(db.mode==='chat'){
    const model=power.shortName;
    const level=chatLabel(power).slice(model.length+1);
    value.append(element('b','',model),element('span','strength',level));
  }else value.append(element('b','',power.caption),element('span','strength',power.persistent?'Persistent':power.effort));
  button.title=power.caption+' · '+(power.persistent?'Persistent':power.effort)+' · '+power.speed+' · 本机 '+currentModelName();
  button.setAttribute('aria-label',(db.mode==='chat'?'选择模型，':'选择推理强度，')+button.title);
  if(!initial)feedback(value,[{opacity:.35,transform:'translateY(2px)'},{opacity:1,transform:'none'}]);
}

function savePower(){
  write('pocket.power.'+db.mode,powers[db.mode].save());
  speedLabel();
}

function pickerCommand(text){
  if(db.mode!=='codex')return text;
  const command=/^\/(persistent|goal)(?:\s+([\s\S]*))?$/i.exec(text.trim());
  if(!command)return text;
  const power=powers.codex;
  if(!power.canPersist){
    toast(power.enabled?'请先选择 GPT-6.3 Astra。':'请先在「设置 → 常规」开启持续模式。');
    return '';
  }
  const prompt=command[2]||'';
  power.setPersistent(!!prompt||command[1].toLowerCase()==='goal'||!power.persistent);
  closePop();savePower();
  if(!prompt){box.value='';resize();box.focus();}
  toast(power.persistent?'已选择持续模式，ChatPPT 只在本机回复一次。':'已退出持续模式');
  return prompt;
}

function speedIcon(target,power){
  const ultra=power.speed==='极速';
  icon(target,ultra?'doubleBolt':'bolt');
  if(ultra){
    const stroke=target.querySelector('path').cloneNode();
    stroke.setAttribute('d','M16.2 3 15.5 6.1M19.2 8.7H22L12 21.5l.4-3.6');
    stroke.setAttribute('fill','none');
    target.querySelector('svg').append(stroke);
  }
  return target;
}
function closeSpeeds(focus=true){
  $('speed-menu').hidden=true;
  $('fast').setAttribute('aria-expanded','false');
  if(focus)$('fast').focus({preventScroll:true});
}
function changeSpeed(power){
  const anchor=$('fast'),list=$('speed-menu');
  if(power.speeds.length===1){
    if(db.mode==='chat'&&power.model===sol62&&power.models.includes(workSol)){
      closePop();
      menu($('speed'),['当前模型只提供标准速度',
        option('切换到 6.2 Sol Work',()=>{power.select(workSol);savePower();openPower();},'bolt','使用旧版模型的速度选项'),
        option('套餐与速度',()=>openSettings('config'),'sliders',person.plan)
      ],'models');
    }else openSettings('config');
    return;
  }
  if(power.speeds.length===2){
    power.fast=!power.fast;
    renderPower();savePower();return;
  }
  if(!list.hidden){closeSpeeds();return;}
  const hint=['默认速度','生成更快，用量更高','优先缩短等待时间，用量最高'];
  list.replaceChildren();
  power.speeds.forEach((name,i)=>{
    const b=element('button'),copy=element('span');
    b.type='button';b.dataset.speed=name;b.setAttribute('role','menuitemradio');
    b.setAttribute('aria-checked',String(name===power.speed));
    copy.append(name,element('small','',hint[i]));
    b.append(copy,icon(element('i'),'check'));
    b.onclick=()=>{
      power.setSpeed(name);closeSpeeds();renderPower();savePower();
      feedback(anchor,[{transform:'scale(.8)'},{transform:'scale(1.1)'},{transform:'none'}],190);
    };
    list.append(b);
  });
  list.hidden=false;
  anchor.setAttribute('aria-expanded','true');
  // Keep the slider, including the infinity handle, reachable while selecting a speed.
  const base=popup.getBoundingClientRect(),gap=8,edge=8;
  list.style.maxHeight='';
  list.setAttribute('aria-orientation','vertical');
  const width=list.offsetWidth;
  const left=base.left-gap-width,right=base.right+gap;
  let x=left,y=base.top;
  if(left<edge){
    if(right+width<=innerWidth-edge)x=right;
    else{
      x=Math.max(edge,Math.min(base.left,innerWidth-width-edge));
      const above=base.top-gap-edge,below=innerHeight-base.bottom-gap-edge;
      if(Math.max(above,below)<list.offsetHeight)list.setAttribute('aria-orientation','horizontal');
      list.style.maxHeight=Math.max(64,Math.max(above,below))+'px';
      y=above>=below?base.top-list.offsetHeight-gap:base.bottom+gap;
    }
  }
  y=Math.max(edge,Math.min(y,innerHeight-list.offsetHeight-edge));
  list.style.left=(x-base.left-popup.clientLeft)+'px';
  list.style.top=(y-base.top-popup.clientTop)+'px';
  const selected=list.querySelector('[aria-checked=true]');
  selected.focus({preventScroll:true});
  list.scrollTop=Math.max(0,selected.offsetTop-(list.clientHeight-selected.offsetHeight)/2);
  feedback(list,[{opacity:0,transform:'scale(.98)'},{opacity:1,transform:'none'}],120);
}
function showModels(){
  const power=powers[db.mode],menu=element('div','model-menu');
  const list=element('div','model-options');
  const sub=element('div','model-submenu');
  sub.id='legacy-models';sub.hidden=true;
  sub.setAttribute('role','menu');sub.setAttribute('aria-label','旧版模型');
  const older=power.legacyModels;
  const heading=(label,back)=>{
    const button=element('button','model-back');
    button.setAttribute('role','menuitem');button.setAttribute('aria-label','返回，'+label);
    button.append(icon(element('i'),'left'),element('span','',label));
    button.onclick=back;return button;
  };
  const backToSlider=()=>{openPower();$('model-list').focus({preventScroll:true});};
  const trigger=element('button','legacy-trigger');
  const closeLegacy=(focus=false)=>{
    sub.hidden=true;menu.inert=false;
    trigger.setAttribute('aria-expanded','false');
    if(focus)trigger.focus({preventScroll:true});
  };
  const addModel=(host,name)=>{
    const button=element('button','model-option'),info=element('span','popup-info');
    button.dataset.model=name;button.setAttribute('role','menuitemradio');
    const selected=power.selection===name;
    button.setAttribute('aria-checked',String(selected));
    info.append(element('span','',name));button.append(info);
    if(selected)button.append(icon(element('i','marked'),'check'));
    button.onclick=()=>{power.select(name);savePower();openPower();};
    host.append(button);
  };
  const focusItem=button=>{
    if(!button)return;
    button.focus({preventScroll:true});
    const r=button.getBoundingClientRect(),p=button.parentElement.getBoundingClientRect();
    if(r.bottom>p.bottom)button.parentElement.scrollTop+=r.bottom-p.bottom;
    else if(r.top<p.top)button.parentElement.scrollTop+=r.top-p.top;
  };
  const openLegacy=(focus=false)=>{
    if(!older.length)return;
    const gap=6,spaceLeft=popup.offsetLeft,spaceRight=innerWidth-spaceLeft-popup.offsetWidth;
    const stack=Math.max(spaceLeft,spaceRight)<233+gap;
    sub.classList.toggle('stacked',stack);
    sub.hidden=false;trigger.setAttribute('aria-expanded','true');
    menu.inert=stack;
    if(stack){
      sub.style.left=sub.style.top='';
    }else{
      const x=spaceRight>=233+gap?popup.clientWidth:-sub.offsetWidth;
      const y=trigger.getBoundingClientRect().top-10;
      sub.style.left=x+'px';
      sub.style.top=(Math.max(8,Math.min(y,innerHeight-sub.offsetHeight-8))-popup.offsetTop-popup.clientTop)+'px';
    }
    if(focus||stack)focusItem(sub.querySelector('[aria-checked=true]')||sub.querySelector('[data-model]'));
  };
  menu.append(heading('选择模型',backToSlider),list);
  for(const model of power.primaryModels)addModel(list,model);
  const fragment=document.createDocumentFragment();
  fragment.append(menu);
  if(older.length){
    const group=element('div','model-options');
    for(const name of older)addModel(group,name);
    sub.append(heading('旧版模型',()=>closeLegacy(true)),group);
    trigger.id='legacy-trigger';trigger.setAttribute('role','menuitem');
    trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-controls',sub.id);
    trigger.setAttribute('aria-expanded','false');
    trigger.append(element('span','','旧版模型'));
    if(older.includes(power.selection))trigger.append(icon(element('i','marked'),'check'));
    trigger.append(icon(element('i'),'right'));
    trigger.onpointerenter=e=>{
      if(e.pointerType==='mouse'&&Math.max(popup.offsetLeft,innerWidth-popup.offsetLeft-popup.offsetWidth)>=239)openLegacy();
    };
    trigger.onclick=()=>openLegacy(true);
    menu.onpointerover=e=>{
      if(!sub.hidden&&!menu.inert&&e.target.closest('button')&&!trigger.contains(e.target))closeLegacy();
    };
    list.append(element('hr'),trigger);
    fragment.append(sub);
  }
  const navigate=e=>{
    const branch=e.currentTarget;
    if(['Escape','ArrowLeft'].includes(e.key)){
      e.preventDefault();e.stopPropagation();
      if(!sub.hidden)closeLegacy(true);else backToSlider();
    }else if(e.key==='ArrowRight'&&e.target===trigger){
      e.preventDefault();e.stopPropagation();openLegacy(true);
    }else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
      e.preventDefault();e.stopPropagation();
      if(branch===menu&&!sub.hidden)closeLegacy();
      const buttons=[...branch.querySelectorAll('.model-options button')];
      const index=buttons.indexOf(e.target),n=buttons.length;
      const next=e.key==='Home'?0:e.key==='End'?n-1:(index+(e.key==='ArrowDown'?1:-1)+n)%n;
      focusItem(buttons[next]);
    }
  };
  sub.onkeydown=menu.onkeydown=navigate;
  showPopup($('speed'),'models',fragment);
  focusItem(list.querySelector('[aria-checked=true]')||trigger);
}
function renderPower(){
  const power=powers[db.mode],input=$('effort');
  const count=power.levels.length;
  const ratio=count===1 ? .5 : power.index/(count-1);
  input.disabled=count===1&&!power.persistent;
  input.setAttribute('aria-label',power.persistent?'选择推理强度并退出持续模式':'推理强度');
  input.max=count-1;
  input.value=power.index;
  const positions=count+Number(power.canPersist);
  const position=power.persistent?positions:power.index+1;
  const text=power.persistent?'Persistent':power.caption+' '+power.effort;
  input.setAttribute('aria-valuetext',text+'，第 '+position+' 项，共 '+positions+' 项。使用左右方向键调整强度');
  const title=power.persistent?'Persistent':power.effort;
  const changed=$('level').textContent && $('level').textContent!==title;
  $('level').textContent=title;
  $('model-name').textContent=power.combined?power.shortName:power.caption;
  popup.dataset.custom=String(power.alias);
  const infinity=$('infinity');
  infinity.hidden=!power.canPersist;
  infinity.setAttribute('aria-pressed',String(power.persistent));
  infinity.setAttribute('aria-label',power.persistent?'退出持续模式':'持续模式');
  popup.classList.toggle('has-infinity',power.canPersist);
  popup.classList.toggle('persistent',power.persistent);
  const fast=speedIcon($('fast'),power);
  popup.dataset.speed=power.speed;
  const menu=power.speeds.length===3;
  fast.title=menu?'选择速度 · '+power.speed:power.speeds.length===1?'仅标准速度 · 查看可选模型':
    power.fast?'快速模式 · 点击切回标准':'标准模式 · 点击切换到快速';
  fast.setAttribute('aria-label',fast.title);
  fast.setAttribute('aria-haspopup',menu||power.speeds.length===1?'menu':'false');
  if(menu||power.speeds.length===1){
    fast.removeAttribute('aria-pressed');
    fast.setAttribute('aria-expanded','false');
  }else{
    fast.removeAttribute('aria-expanded');
    fast.setAttribute('aria-pressed',String(power.fast));
  }
  popup.dataset.effort=power.effort;
  if(changed){
    feedback($('level'),[{opacity:.45,transform:'translateY(2px)'},{opacity:1,transform:'none'}]);
    if(power.effort==='Ultra')feedback($('stars'),[{opacity:0},{opacity:1}],230);
  }
  popup.style.setProperty('--position','calc('+ratio*100+'% + '+(14-ratio*28)+'px)');
  const dots=count===1&&!power.persistent?0:count;
  if($('stops').childElementCount!==dots){
    $('stops').replaceChildren(...Array.from({length:dots},()=>element('i')));
  }
  for(const [i,dot] of [...$('stops').children].entries())dot.classList.toggle('passed',i<power.index);
}
function openPower(){
  // Refresh capabilities from the saved account when opening the picker.
  const current=powers[db.mode];
  if(current.plan!==person.plan){current.setPlan(person.plan);speedLabel();}
  const template=$('effort-template').content.cloneNode(true);
  for(const el of template.querySelectorAll('[data-icon]'))icon(el,el.dataset.icon);
  const stars=template.querySelector('#stars');
  for(let i=0;i<36;i++){
    const star=element('i');
    star.style.cssText='left:'+(3+(i*37)%94)+'%;top:'+(8+(i*29)%79)+'%;--size:'+(1+(i%4)*.42)+'px;--lag:-'+(i*1.27)+'s';
    stars.append(star);
  }
  showPopup($('speed'),'power',template);
  renderPower();
  const power=powers[db.mode],input=$('effort');
  const scale=$('scale');
  function chooseStop(index){
    if(!power.persistent&&index===power.index)return;
    power.setIndex(index);renderPower();savePower();
  }
  function slide(){
    scale.removeAttribute('data-keyboard');popup.classList.add('sliding');
  }
  function finishSlide(){
    if(!popup.classList.contains('sliding'))return;
    popup.classList.remove('sliding');
    feedback(scale.querySelector('.thumb'),[{transform:'scale(1.09)'},{transform:'scale(.96)',offset:.58},{transform:'scale(1)'}],210);
  }
  input.oninput=()=>chooseStop(Number(input.value));
  input.onkeydown=e=>{
    scale.dataset.keyboard='true';
    if(power.persistent&&!e.altKey&&['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','End','Home','PageUp','PageDown'].includes(e.key))
      chooseStop(power.index);
  };
  input.onblur=()=>scale.removeAttribute('data-keyboard');
  input.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    slide();
    // A click on the remembered level will not produce a native input event.
    if(power.persistent)chooseStop(power.index);
    if(input.disabled)finishSlide();
  };
  input.onlostpointercapture=input.onpointerup=input.onpointercancel=finishSlide;
  $('fast').onclick=()=>changeSpeed(power);
  $('speed-menu').onkeydown=e=>{
    const items=[...e.currentTarget.querySelectorAll('button')];
    const i=items.indexOf(e.target);
    if(e.key==='Enter'&&i>=0){
      e.preventDefault();e.stopPropagation();items[i].click();return;
    }
    const horizontal=e.currentTarget.getAttribute('aria-orientation')==='horizontal';
    const previous=horizontal?'ArrowLeft':'ArrowUp',forward=horizontal?'ArrowRight':'ArrowDown';
    if(![previous,forward,'Home','End'].includes(e.key))return;
    e.stopPropagation();e.preventDefault();
    const next=e.key==='Home'?0:e.key==='End'?items.length-1:(i+items.length+(e.key===forward?1:-1))%items.length;
    items[next].focus({preventScroll:true});
  };
  $('speed-menu').onfocusout=e=>{
    if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget)&&!$('fast').contains(e.relatedTarget))closeSpeeds(false);
  };
  const infinity=$('infinity');
  let press=null,dragged=false;
  infinity.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    dragged=false;
    if(!power.persistent)return;
    press={id:e.pointerId,x:e.clientX};
    infinity.setPointerCapture(e.pointerId);
    // The last 12px of the purple bar bridge the regular track and the handle.
    if(e.clientX<infinity.getBoundingClientRect().left){
      dragged=true;slide();chooseStop(power.levels.length-1);
    }
  };
  // Dragging from the white infinity handle and dragging the track should
  // reach the same stops. Keep track width stable throughout the gesture.
  function dragFromHandle(e){
    if(!press||press.id!==e.pointerId||(!dragged&&press.x-e.clientX<5))return;
    if(!dragged){dragged=true;slide();}
    const r=input.getBoundingClientRect();
    const ratio=(e.clientX-r.left-14)/Math.max(1,r.width-28);
    chooseStop(Math.round(Math.max(0,Math.min(1,ratio))*(power.levels.length-1)));
  }
  infinity.onpointermove=dragFromHandle;
  infinity.onpointerup=e=>{
    dragFromHandle(e);press=null;finishSlide();
  };
  infinity.onpointercancel=infinity.onlostpointercapture=()=>{press=null;finishSlide();};
  infinity.onkeydown=e=>{
    if(!power.persistent||e.altKey||!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    chooseStop(e.key==='Home'||e.key==='ArrowRight'||e.key==='ArrowUp'?0:power.levels.length-1);
    scale.dataset.keyboard='true';
    if(!input.disabled)input.focus({preventScroll:true});
  };
  infinity.onclick=e=>{
    if(dragged&&e.detail){dragged=false;return;}
    power.setPersistent(!power.persistent);
    renderPower();savePower();
    feedback(infinity,[{transform:'scale(.91)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],230);
  };
  $('reset-power').onclick=()=>{
    power.reset();renderPower();savePower();
    feedback($('reset-power').querySelector('svg'),[{transform:'rotate(0)'},{transform:'rotate(-360deg)'}],320);
  };
  $('model-list').onclick=showModels;
  (power.persistent?infinity:input.disabled?$('model-list'):input).focus({preventScroll:true});
}
$('speed').onclick=()=>{
  if(owner===$('speed')){closePop();return;}
  openPower();
};
