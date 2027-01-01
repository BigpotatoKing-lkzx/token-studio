// The personal page has its own document, so its chart styles and IDs stay local.
const personalFields=('codex peak start end year minutes featured theme profileSurface avatarShape chats fastPercent reasoning '+
  'reasoningPercent exploredSkills skillUses plugins seed name handle avatar').split(' ');
function mergeProfile(raw,account,appearance){
  const result={};
  for(const key of personalFields){
    if(typeof raw?.[key]==='string'||(key==='plugins'&&Array.isArray(raw?.plugins)))result[key]=raw[key];
  }
  if(!result.name||account.nickname!=='本地用户')result.name=account.nickname;
  if(account.avatar||!result.avatar)result.avatar=account.avatar;
  result.appearance=appearance;
  return result;
}
if(typeof module!=='undefined')module.exports={mergeProfile};

const personalKey='pocket.personal.codex.v1';
let personalGeneration=0;
function savePersonalData(value){
  const next=mergeProfile(value,{nickname:value.name,avatar:value.avatar},value.appearance);
  return write(personalKey,JSON.stringify(next));
}
// A reset from account settings must also clear a previously imported portrait.
function syncPersonalIdentity(changes,account){
  if(!('nickname' in changes||'avatar' in changes))return;
  const stored=read(personalKey);
  if(!stored)return;
  let profile;
  try{profile=JSON.parse(stored);}catch{return;}
  if(!profile||typeof profile!=='object')return;
  if('nickname' in changes)profile.name=account.nickname;
  if('avatar' in changes)profile.avatar=account.avatar;
  if(JSON.stringify(profile)!==stored)savePersonalData(profile);
}
function readLegacyUsage(){
  if(!bridge)return Promise.resolve({status:'empty'});
  return new Promise(resolve=>{
    const finish=value=>{clearTimeout(timer);bridge.removeEventListener('message',receive);resolve(value);};
    function receive({data}){if(data?.type==='studio-import')finish(data);}
    const timer=setTimeout(()=>finish({status:'unavailable'}),6000);
    bridge.addEventListener('message',receive);
    bridge.postMessage('studio-import');
  });
}
function closePersonalPage(){
  const frame=$('personal-frame');
  if(frame.hidden)return;
  ++personalGeneration;
  frame.hidden=true;frame.removeAttribute('srcdoc');
  document.body.classList.remove('in-personal');
  for(const id of ['main','sidebar','inspector'])$(id).inert=false;
  $('settings-return').lastChild.textContent='设置';
  document.body.classList.remove('drawer');
  resize();layoutHeader();box.focus({preventScroll:true});
}
async function openPersonalPage(){
  closePop();
  if(!settings.hidden)closeSettings();
  const frame=$('personal-frame'),generation=++personalGeneration;
  document.body.classList.add('in-personal');
  for(const id of ['main','sidebar','inspector'])$(id).inert=true;
  $('settings-return').lastChild.textContent='个人资料';
  frame.hidden=false;$('settings-return').focus();
  const stored=read(personalKey);
  if(!stored)frame.srcdoc='<body style="font:14px system-ui;color:#888;display:grid;place-items:center;margin:0">正在读取本机个人资料…</body>';
  let raw=null,notice='';
  try{
    if(stored)raw=JSON.parse(stored);
    else{
      const legacy=await readLegacyUsage();
      if(legacy.status==='ok'&&legacy.value){
        raw=JSON.parse(legacy.value);
        if(!raw||typeof raw.codex!=='string')throw Error();
        notice='已导入 Token Studio 的个人用量，原数据保留。';
      }else if(legacy.status==='unavailable'){
        notice='暂时无法读取旧用量。关闭 Token Studio 后重新进入可重试。';
      }
    }
  }catch{notice='旧用量格式无法识别，暂时显示示例。';raw=null;}
  if(generation!==personalGeneration)return;
  const profile=mergeProfile(raw,person,document.documentElement.dataset.appearance);
  window.personalHost={
    initial:profile,hasData:!!raw,notice,fontFamily:getComputedStyle(document.body).fontFamily,
    back:closePersonalPage,
    imported(valid){
      if(generation===personalGeneration&&!stored&&raw)return savePersonalData(valid);
      return true;
    },
    save(value,identity){
      if(generation!==personalGeneration)return false;
      const previous=read(personalKey);
      if(!savePersonalData(value))return false;
      if(Object.keys(identity).length&&!editProfile(identity)){
        if(previous!==null)write(personalKey,previous);
        else try{localStorage.removeItem(personalKey);}catch{}
        return false;
      }
      return true;
    }
  };
  const encoded=$('personal-document').textContent.trim();
  frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)));
}
if(typeof document!=='undefined')document.addEventListener('keydown',event=>{
  if(!$('personal-frame').hidden){
    if(event.key==='Escape'||(event.altKey&&event.key==='ArrowLeft')){
      event.preventDefault();closePersonalPage();
    }
    event.stopImmediatePropagation();
  }
},true);

