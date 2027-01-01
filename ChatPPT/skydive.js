'use strict';
// Allow a single explicit integer operation, or a direct continuation of it.
// Do not interpret arbitrary text or evaluate code from the question or answer.
function verifiedArithmetic(text,previous=null){
  if(typeof text!=='string'||text.length>100)return null;
  if(/^\d{4}-(?:0[1-9]|1[0-2])$/.test(text.trim()))return null;
  const term=text.replace(/\s/g,'').replace(/(?:[。？！?，,]|只告诉我答案|只要答案|是多少|等于多少|=|呢)+$/g,'')
    .replace(/加上?/g,'+').replace(/减去?/g,'-').replace(/[×乘]以?/g,'*').replace(/÷|除以/g,'/');
  const full=/^(-?\d{1,9})([+\-*/])(-?\d{1,9})$/.exec(term);
  const follow=/^再([+\-*/])(-?\d{1,9})$/.exec(term);
  if(!full&&(!follow||!Number.isSafeInteger(previous)))return null;
  const left=full?Number(full[1]):previous,op=full?full[2]:follow[1],right=Number(full?full[3]:follow[2]);
  const result=op==='+'?left+right:op==='-'?left-right:op==='*'?left*right:left/right;
  return Number.isSafeInteger(result)?result:null;
}
if(typeof module!=='undefined')module.exports={verifiedArithmetic};
// An ephemeral session uses the same one-at-a-time GGUF engine as the main chat.
// Never put its draft or transcript in the sidebar, profile or local storage.
(function(){
  if(typeof document==='undefined')return;
  const button=$('skydive'),preview=$('sky-preview'),conversation=new Chat();
  let visible=false,ready=false,chargeId=null,status='',previous=null,expected=null;
  function showState(open){
    visible=open;
    button.setAttribute('aria-pressed',String(open));
    button.setAttribute('aria-label',open?'隐藏 Skydive':'打开 Skydive');
  }
  function sendPanel(payload){
    if(!ready||!visible)return;
    if(bridge)bridge.postMessage('skydive:state:'+JSON.stringify(payload));
    else preview.contentWindow?.postMessage(payload,'*');
  }
  function appearance(){
    const style=getComputedStyle(document.body);
    return {dark:document.documentElement.dataset.appearance==='dark',font:style.fontFamily,
      size:Number($('text-size').value)||14,submit:$('submit-key').value};
  }
  function present(flags={}){
    skyBusy=conversation.busy;
    updateLocalLocks();
    const messages=conversation.active?.messages||[];
    sendPanel({messages:messages.slice(-40),busy:skyBusy,status,appearance:appearance(),...flags});
  }
  function notice(text){sendPanel({notice:text});}
  function stopSky(){
    const event=conversation.stop();
    if(event)bridge?.postMessage(JSON.stringify(event));
    chargeId=previous=expected=null;status='';present({focus:true});
  }
  function request(text){
    if(!bridge){notice('请打开 ChatPPT.exe 使用本地模型。');return;}
    if(conversation.busy){notice('请先停止当前回复。');return;}
    if(db.busy||modelTest){notice('本地模型正在使用中。请等上一条回复或测试结束。');return;}
    if(catalog&&(!catalog.runtime||!activeModel())){
      notice('本地模型不可用。请到主窗口的「设置 → 本地模型」检查。');return;
    }
    try{
      const question=text.trim();
      conversation.lean=saved.lean;
      conversation.validate(question);
      const level=powers.chat.effort;
      const permit=quotaPermit('chat',level);
      if(!permit){notice('模拟额度已用完，请在「用量与账单」中调整。');return;}
      const job=Object.assign(conversation.send(question),localOptions(modelPreferencesLocal,conversation.lean));
      expected=verifiedArithmetic(question,previous);
      chargeId=permit.count?job.id:null;
      job.reviewTokens=ReplyActivity.budget(level,$('local-review').value,job.lean,question);
      job.listItems=ReplyActivity.listSize(question);
      status='正在回复…';
      present({accepted:question,focus:true});
      bridge.postMessage(JSON.stringify(job));
    }catch(error){
      if(conversation.busy)stopSky();
      notice(error.message);
    }
  }
  function command(value){
    if(typeof value!=='string')return;
    if(value==='opened'){
      ready=true;showState(true);present({focus:true});return;
    }
    if(value==='hidden'){showState(false);return;}
    if(value==='error'){
      ready=false;showState(false);
      if(conversation.busy)stopSky();
      toast('未能打开 Skydive，请重试。');return;
    }
    if(!visible)return;
    if(value==='stop'){stopSky();return;}
    if(value==='reset'&&!conversation.busy){
      conversation.start('chat');conversation.items=[];status='';previous=expected=null;
      present({focus:true,reset:true});return;
    }
    if(value.startsWith('send:'))request(value.slice(5));
  }
  bridge?.addEventListener('message',({data})=>{
    if(data?.type==='skydive'){command(data.value);return;}
    if(!conversation.job||conversation.job.id!==data?.id)return;
    if(data.type==='status'){
      status=data.value;sendPanel({stream:true,status});return;
    }
    if(!conversation.receive(data.id,data.type,data.value))return;
    const last=conversation.active.messages.at(-1);
    if(conversation.busy){
      if(expected===null)sendPanel({stream:true,content:last.content});
      return;
    }
    previous=null;
    if(expected!==null&&data.type==='done'&&!last.error){
      previous=expected;
      const finalNumber=/(?:^|=)\s*(-?\d+)[.。]?\s*$/.exec(last.content);
      if(!finalNumber||Number(finalNumber[1])!==expected){
        last.content=String(expected);last.checked=true;
      }
    }
    expected=null;
    if(chargeId===data.id&&data.type==='done'&&!last.error)completeQuota();
    status='';chargeId=null;present();
  });
  function sync(){sendPanel({appearance:appearance()});}
  const observer=new MutationObserver(sync);
  observer.observe(document.body,{attributes:true,attributeFilter:['data-font']});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  for(const id of ['text-size','submit-key'])$(id).addEventListener('change',sync);

  // Static previews use the same view, without access to the native bridge.
  let previewOrigin=null;
  function movePreview(value){
    if(value==='drag:start'){previewOrigin=preview.getBoundingClientRect();return;}
    if(value==='drag:end'){previewOrigin=null;return;}
    if(!previewOrigin||!/^drag:-?\d+,-?\d+$/.test(value))return;
    const [dx,dy]=value.slice(5).split(',').map(v=>Number(v)/devicePixelRatio);
    preview.style.transform='none';
    preview.style.left=Math.max(8,Math.min(innerWidth-preview.offsetWidth-8,previewOrigin.left+dx))+'px';
    preview.style.top=Math.max(8,Math.min(innerHeight-preview.offsetHeight-8,previewOrigin.top+dy))+'px';
  }
  if(!bridge)window.addEventListener('message',e=>{
    if(e.source!==preview.contentWindow||typeof e.data!=='string')return;
    if(e.data==='ready')command('opened');
    else if(e.data==='hide'){preview.hidden=true;command('hidden');}
    else if(e.data.startsWith('drag:'))movePreview(e.data);
    else if(e.data.startsWith('height:'))preview.style.height=Math.min(456,Math.max(60,Number(e.data.slice(7))/devicePixelRatio||60))+'px';
    else command(e.data);
  });
  button.onclick=()=>{
    closePop();
    if(bridge){bridge.postMessage(visible?'skydive:hide':'skydive:open');return;}
    if(visible){preview.hidden=true;command('hidden');return;}
    preview.hidden=false;
    if(ready)command('opened');
    else preview.srcdoc=new TextDecoder().decode(Uint8Array.from(atob($('skydive-document').textContent),c=>c.charCodeAt(0)));
  };
})();
