'use strict';
// An alias has a stable ID and a display template. Never pass a display name to the native engine.
const DisplayLibrary=(()=>{
  const Picker=typeof module!=='undefined'?require('./power.js').PowerPicker:PowerPicker;
  const presets=Object.freeze([
    Object.freeze({id:'ada',name:'GPT-Ada',template:'astra'}),
    Object.freeze({id:'astra100',name:'GPT-100 Astra',template:'astra'})
  ]);
  const templates=['luna','astra','sol'];
  const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/[\s‐‑–—_-]/gu,'');
  const protectedNames=['默认','旧版模型','选择模型','不添加','不使用','GPT-5.6 Sol','Ada','100 Astra',
    ...new Picker(null,null,{mode:'chat'}).models,...new Picker().models];
  const reserved=new Set(protectedNames.flatMap(s=>[s,s.replace(/^GPT-/,'')]).map(normalized));
  const all=state=>[...presets,...state.items];
  const modes=['chat','codex'];
  const builtins=Object.fromEntries(modes.map(mode=>[mode,new Set([...new Picker(null,null,{mode}).models,'GPT-5.6 Sol'])]));
  function options(state,mode){
    return {slots:all(state).filter(item=>state[mode].includes(item.id)),hiddenModels:state.hidden[mode]};
  }
  function show(state,mode,key,checked){
    if(!modes.includes(mode))throw Error('请选择 ChatGPT 或 Codex。');
    const update=(values,add)=>add?[...new Set([...values,key])]:values.filter(item=>item!==key);
    if(builtins[mode].has(key))return {...state,hidden:{...state.hidden,[mode]:update(state.hidden[mode],!checked)}};
    if(!all(state).some(item=>item.id===key))throw Error('没有找到这个模型。');
    return {...state,[mode]:update(state[mode],checked)};
  }
  function validName(value,state,except=''){
    if(typeof value!=='string'||/[\p{Cc}\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069<>]/u.test(value))
      throw Error('名称中不能含有控制字符或尖括号。');
    const name=value.trim().replace(/\s+/gu,' '),key=normalized(name);
    if(!key.replace(/\p{Cf}/gu,'')||Array.from(name).length>32)throw Error('请输入 1 到 32 个字符的名称。');
    if(reserved.has(key)||all(state).some(x=>x.id!==except&&normalized(x.name)===key))
      throw Error('已有同名模型，请换一个名称。');
    return name;
  }
  function load(raw){
    const state={chat:[],codex:[],hidden:{chat:[],codex:[]},items:[]};
    let obj;
    try{obj=JSON.parse(raw);}catch{return state;}
    for(const item of (Array.isArray(obj?.items)?obj.items:[]).slice(0,32)){
      if(!item||typeof item.id!=='string'||!/^m-[\w-]{1,80}$/.test(item.id)
        ||!templates.includes(item.template)||state.items.some(x=>x.id===item.id))continue;
      try{state.items.push({id:item.id,name:validName(item.name,state),template:item.template});}catch{}
    }
    for(const mode of modes){
      // In 0.6.0 each interface held a single extra model id.
      const ids=Array.isArray(obj?.[mode])?obj[mode]:[obj?.[mode]];
      state[mode]=all(state).filter(item=>ids.includes(item.id)).map(item=>item.id);
      const hidden=obj?.hidden?.[mode];
      if(Array.isArray(hidden))state.hidden[mode]=[...builtins[mode]].filter(name=>hidden.includes(name));
      if(!state[mode].length&&[...builtins[mode]].every(name=>name==='GPT-5.6 Sol'||state.hidden[mode].includes(name)))
        state.hidden[mode]=[];
    }
    return state;
  }
  function edit(state,id,value,template,generate){
    const name=validName(value,state,id);
    if(!templates.includes(template))throw Error('请选择档位模板。');
    if(id&&!state.items.some(x=>x.id===id))throw Error('只能修改自己添加的模型。');
    if(!id&&state.items.length>=32)throw Error('最多可以添加 32 个名称。');
    const row={id:id||generate(),name,template};
    return {...state,items:id?state.items.map(x=>x.id===id?row:x):[...state.items,row]};
  }
  function remove(state,id){
    if(!state.items.some(x=>x.id===id))throw Error('只能移除自己添加的模型。');
    const next={...state,items:state.items.filter(x=>x.id!==id)};
    for(const mode of modes)next[mode]=next[mode].filter(value=>value!==id);
    return next;
  }
  function attach(power,state){
    return new Picker(power.save(),null,{mode:power.mode,visible:power.visible,
      plan:power.plan,enabled:power.enabled,...options(state,power.mode)});
  }
  return {presets,all,options,show,validName,load,edit,remove,attach};
})();
if(typeof module!=='undefined')module.exports=DisplayLibrary;
const displayLibraryKey='pocket.custom-models.v1';
let displayLibrary=DisplayLibrary.load(typeof document==='undefined'?null:read(displayLibraryKey));

