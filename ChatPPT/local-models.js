'use strict';
const defaultModel='Qwen3-0.6B-Q4_K_M.gguf';
const enginePreferenceKey='pocket.local-model.v1';
function localOptions(value,lean=false){
  const name=value?.model;
  const valid=typeof name==='string'&&name.length<=160&&name.trim()===name&&
    /^[^.<>:"/\\|?*\x00-\x1f][^<>:"/\\|?*\x00-\x1f]*\.gguf$/i.test(name);
  const cap=[64,128,256,512].includes(value?.maxTokens)?value.maxTokens:512;
  return {model:valid?name:defaultModel,
    temperature:[0,0.2,0.5,0.7,1].includes(value?.temperature)?value.temperature:0.2,
    maxTokens:lean?Math.min(256,cap):cap};
}
if(typeof module!=='undefined')module.exports={localOptions,defaultModel};
let modelPreferencesLocal=localOptions();
if(typeof document!=='undefined'){
  try{modelPreferencesLocal=localOptions(JSON.parse(read(enginePreferenceKey)));}catch{}
}
let catalog=null,scanPending=false,modelTest=null;
function currentModelName(name=modelPreferencesLocal.model){
  return name===defaultModel?'Qwen3 0.6B · Q4_K_M':name.replace(/\.gguf$/i,'');
}
function activeModel(){
  return catalog?.items.find(row=>row.name===modelPreferencesLocal.model);
}
function localNotice(text,failed=false){
  const note=$('model-notice');
  note.hidden=!text;note.textContent=text||'';note.classList.toggle('error',failed);
}
function updateLocalLocks(){
  const locked=db.busy||skyBusy||!!modelTest;
  for(const id of ['power','local-power','local-model','token-limit','local-temperature','local-reset'])
    $(id).disabled=locked||scanPending;
  for(const id of ['scan-models','import-model'])$(id).disabled=!bridge||locked||scanPending;
  $('local-test').disabled=!modelTest&&(locked||!catalog?.runtime||!activeModel()||scanPending);
}
function refreshLocal(){
  const select=$('local-model'),item=activeModel(),name=modelPreferencesLocal.model;
  select.replaceChildren();
  for(const entry of catalog?.items||[]){
    const option=element('option','',currentModelName(entry.name));
    option.value=entry.name;select.append(option);
  }
  if(!item){
    const missing=element('option','',currentModelName(name)+(catalog?' · 缺失':''));
    missing.value=name;missing.disabled=true;select.prepend(missing);
  }
  select.value=name;select.title=name;
  const state=$('local-state');
  const ready=!!(item&&catalog?.runtime);
  state.textContent=!bridge?'仅界面预览':!catalog?'检查中':!catalog.runtime?'运行库不完整':!item?'模型不可用':'已就绪';
  state.classList.toggle('available',ready);
  $('local-size').textContent=item?item.source+' · '+(item.bytes/1048576).toFixed(1)+' MiB · CPU':'离线运行 · 无需密钥';
  $('local-summary').textContent=currentModelName()+((catalog&&!ready)?' · 请检查':'');
  $('local-power').value=$('power').value;
  $('local-budget').textContent=$('budget').textContent;
  const options=localOptions(modelPreferencesLocal,saved.lean);
  $('token-limit').value=String(options.maxTokens);
  $('token-limit').querySelector('[value="512"]').disabled=saved.lean;
  $('local-temperature').value=String(options.temperature);
  if(!bridge)localNotice('要使用本地模型，请在完整包中启动 ChatPPT.exe。');
  else if(catalog&&!catalog.runtime)localNotice('缺少运行库。请重新解压完整 Windows 包，保留 runtime 文件夹。',true);
  else if(catalog&&!item)localNotice('未找到可用的所选模型。请切换模型、导入本机 GGUF，或重新解压完整包后点「重新扫描」。',true);
  updateLocalLocks();speedLabel();
}
function changeLocal(patch,reset=false){
  const old=modelPreferencesLocal.model;
  modelPreferencesLocal=localOptions(reset?null:{...modelPreferencesLocal,...patch});
  if(old!==modelPreferencesLocal.model)bridge?.postMessage(JSON.stringify({type:'unload',id:'model'}));
  $('test-response').hidden=true;
  localNotice('');
  reportSave(write(enginePreferenceKey,JSON.stringify(modelPreferencesLocal))?'已保存':'未保存');
  refreshLocal();
}
function scanModels(importFile=false){
  if(!bridge||scanPending||modelTest){refreshLocal();return;}
  scanPending=true;updateLocalLocks();
  localNotice(importFile?'请选择本地 GGUF 文件。':'正在检查程序目录和个人目录…');
  bridge.postMessage(importFile?'models:import':'models:scan');
}
function ensureLocalModel(){
  if(modelTest){toast('请先停止模型测试。');return false;}
  if(catalog&&(!catalog.runtime||!activeModel())){openSettings('local');return false;}
  return true;
}
function testButton(active){
  const b=$('local-test');b.textContent=active?'停止测试':'开始测试';
  icon(b,active?'stop':'playLocal');updateLocalLocks();
}
function cancelLocalTest(){
  if(!modelTest)return;
  bridge.postMessage(JSON.stringify({type:'stop',id:modelTest.id}));
  $('test-state').textContent='测试已停止';
  modelTest=null;testButton(false);
}
function runLocalTest(){
  if(modelTest){cancelLocalTest();return;}
  if(!bridge||db.busy||skyBusy||!catalog?.runtime||!activeModel()||scanPending)return;
  const cfg=localOptions(modelPreferencesLocal,saved.lean);
  const job={...cfg,id:uid(),type:'send',mode:'chat',lean:saved.lean,maxTokens:Math.min(cfg.maxTokens,64),
    messages:[{role:'user',content:'请只回复四个字：运行正常'}]};
  modelTest={id:job.id,start:performance.now()};
  $('test-output').textContent='';$('test-state').textContent='正在启动本地推理…';
  $('test-response').hidden=false;testButton(true);
  $('test-response').scrollIntoView({block:'nearest'});
  bridge.postMessage(JSON.stringify(job));
}
function initLocalModels(){
  $('to-local').onclick=()=>openSettings('local');
  $('scan-models').onclick=()=>scanModels();
  $('import-model').onclick=()=>scanModels(true);
  $('local-model').onchange=e=>changeLocal({model:e.target.value});
  $('token-limit').onchange=e=>changeLocal({maxTokens:Number(e.target.value)});
  $('local-temperature').onchange=e=>changeLocal({temperature:Number(e.target.value)});
  const reviewKey='pocket.local-review';
  const reviewPolicy=()=>['auto','always','off'].includes(read(reviewKey))?read(reviewKey):'auto';
  $('local-review').value=reviewPolicy();
  $('local-review').onchange=e=>{
    if(write(reviewKey,e.target.value))reportSave();
    else e.target.value=reviewPolicy();
  };
  $('power').addEventListener('change',()=>{$('test-response').hidden=true;refreshLocal();});
  $('local-power').onchange=e=>{
    $('power').value=e.target.value;$('power').dispatchEvent(new Event('change'));
  };
  $('local-reset').onclick=()=>{
    $('power').value='normal';$('power').dispatchEvent(new Event('change'));
    $('local-review').value='auto';$('local-review').dispatchEvent(new Event('change'));
    changeLocal({},true);scanModels();
  };
  $('local-test').onclick=runLocalTest;
  bridge?.addEventListener('message',({data})=>{
    if(data?.type==='model-copying'){localNotice('正在复制模型。完成前请保持窗口打开。');return;}
    if(data?.type==='local-models'){
      scanPending=false;catalog=data;
      if(data.installed)changeLocal({model:data.installed});
      const skipped=data.skipped?'已跳过 '+data.skipped+' 个重复、不可读或无效的文件。':'';
      localNotice((data.notice||'')+skipped,!!data.failed);
      refreshLocal();
      if(data.failed)localNotice(data.notice+skipped,true);
      return;
    }
    if(!modelTest||modelTest.id!==data?.id)return;
    const line=$('test-state'),text=$('test-output');
    if(data.type==='status')line.textContent=data.value+'…';
    if(data.type==='delta')text.textContent+=data.value;
    if(data.type==='done'||data.type==='error'){
      const elapsed=((performance.now()-modelTest.start)/1000).toFixed(1);
      line.textContent=data.type==='error'?data.value:text.textContent.trim()?
        '收到回复 · '+elapsed+' 秒 · '+currentModelName():'模型没有返回文字，请确认模型和聊天模板兼容。';
      modelTest=null;testButton(false);
    }
  });
  refreshLocal();scanModels();
}
