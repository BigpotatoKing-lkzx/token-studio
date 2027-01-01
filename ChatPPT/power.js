'use strict';

// Local display presets only. These settings never change the engine request.
const astra63='GPT-6.3 Astra';
const displayModels = new Map([
  [astra63,6], ['GPT-6.2 Sol',6], ['GPT-6.2 Astra',6],
  ['GPT-6.1 Sol',6], ['GPT-6.1 Terra',4], ['GPT-6 Astra',6],
  ['GPT-6 Luna',5], ['GPT-6 Sol',6], ['GPT-6',6], ['GPT-5.6 Luna',5], ['GPT-5.6 Sol',6]
]);
const powerSteps = ['轻度','中','高','极高','Max','Ultra'];
function proTier(name){
  return Number(/^Pro\s*\$?\s*(100|200|500)$/i.exec(String(name).trim())?.[1])||0;
}
// Source references and scope are in README.md. These are UI presets, not entitlements.
const sol62='GPT-6.2 Sol',workSol='GPT-6.2 Sol Work';
const chatPrimary=['默认',astra63,sol62,'GPT-6.1 Terra','GPT-6 Luna'];
const chatLegacy=['GPT-6.2 Astra',workSol,'GPT-6.1 Sol','GPT-6 Astra','GPT-6 Sol','GPT-6','GPT-5.6 Luna'];
const codePrimary=[astra63,'GPT-6.2 Astra',sol62,'GPT-6.1 Terra','GPT-6.1 Sol','GPT-6 Astra','GPT-6 Sol','GPT-6 Luna','GPT-5.6 Luna'];
const ultraModels=new Set([astra63,'GPT-6.2 Astra',sol62,'GPT-6 Astra','GPT-6.1 Sol']);
const mixedStops=[[sol62,'即时'],[sol62,'中'],[sol62,'高'],[astra63,'轻度'],[astra63,'中'],[astra63,'Ultra']];
function speedsFor(plan,model,mode){
  if((mode==='chat'&&model===sol62)||/^(Free|Go)$/i.test(plan))return ['标准'];
  const tier=proTier(plan),id=model===workSol?sol62:model;
  const ultra=tier===500&&ultraModels.has(id)||tier===200&&id===sol62;
  return ultra?['标准','快速','极速']:['标准','快速'];
}
function planDetails(plan){
  const tier=proTier(plan);
  if(tier===500)return '6.3 Astra 已开放极速。6.2 Sol Work、6.1 Sol、6.2 Astra 和 6 Astra 也可选极速。Codex 中的 6.2 Sol 对应 Sol Work。';
  if(tier===200)return '极速只在 6.2 Sol Work 上可用。在 Codex 中选择 6.2 Sol。';
  if(/^(Free|Go)$/i.test(plan))return '此本地预设使用标准速度。';
  return '支持的模型可在标准与快速之间切换。试用极速，请选 Pro 200 或 Pro 500。';
}
function visibleSteps(list){
  const known=powerSteps.filter(s=>Array.isArray(list)&&list.includes(s));
  return known.length?known:powerSteps.slice();
}
class PowerPicker {
  constructor(raw,previous,{mode='codex',plan='Plus',enabled=false,visible,slots=[],hiddenModels=[]}={}) {
    let v;
    try { v=JSON.parse(raw); } catch {}
    this.mode=mode;
    this.slots=slots;
    this.hiddenModels=new Set(hiddenModels);
    const slot=this.slots.find(item=>item.id===v?.aliasId);
    if(v?.aliasId&&!slot)v=v.prior||null;
    // Retain the former local-only preset for existing users who chose it.
    this.restoredNames=v?.model==='GPT-5.6 Sol'||v?.prior?.model==='GPT-5.6 Sol'?['GPT-5.6 Sol']:[];
    if(!this.models.length)this.hiddenModels.clear();
    this.plan=plan;
    this.visible=visibleSteps(visible);
    this.enabled=enabled===true;
    this.reset();
    if(v && typeof v==='object'){
      // Old Work used the unqualified Sol name. Its speed choice belongs to Sol Work.
      if(slot&&v.aliasId===slot.id){
        this.select(slot.name);
        if(v.prior&&typeof v.prior==='object'&&!v.prior.aliasId)this.prior=v.prior;
      }else if(mode==='chat'&&v.combined===true&&[sol62,astra63].includes(v.model)){
        if(!this.hiddenModels.has('默认')){this.combined=true;this.chosenModel=v.model;}
      }else this.select(mode==='chat'&&v.combined===undefined&&v.model===sol62?workSol:v.model);
    }
    const old=v?.effort ?? previous;
    const level=old==='低'?'轻度':old;
    if(powerSteps.includes(level)||mode==='chat'&&level==='即时')this.preferred=level;
    this.setSpeed(v?.speed??(v?.fast===true?'快速':'标准'));
    this.setPersistent(v?.persistent===true);
  }
  get primaryBuiltins(){return this.mode==='chat'?[...chatPrimary]:[...codePrimary,...this.restoredNames];}
  get legacyBuiltins(){return this.mode==='chat'?[...chatLegacy,...this.restoredNames]:[];}
  get builtins(){return [...this.primaryBuiltins,...this.legacyBuiltins];}
  get primaryModels(){
    return [...this.primaryBuiltins.filter(name=>!this.hiddenModels.has(name)),...this.slots.map(item=>item.name)];
  }
  get legacyModels(){return this.legacyBuiltins.filter(name=>!this.hiddenModels.has(name));}
  get models(){return [...this.primaryModels,...this.legacyModels];}
  get selection(){return this.alias?this.slot.name:this.combined?'默认':this.chosenModel;}
  get caption(){return this.alias?this.slot.name:this.model;}
  get shortName(){return this.alias?this.slot.name:this.model.replace(/^GPT-/,'');}
  get canPersist(){return this.enabled&&this.mode==='codex'&&this.model===astra63;}
  get planLevels(){return /^(Plus|Free|Go)$/i.test(this.plan)?powerSteps.slice(0,5):powerSteps;}
  get speeds(){return speedsFor(this.plan,this.model,this.mode);}
  get fast(){return this.speed!=='标准';}
  set fast(value){this.setSpeed(value?'快速':'标准');}
  setSpeed(speed){this.speed=this.speeds.includes(speed)?speed:'标准';}
  setPlan(plan){this.plan=plan;this.setSpeed(this.speed);}
  setPersistent(active){this.persistent=this.canPersist&&active===true;}
  configure({enabled=this.enabled,visible=this.visible}){
    this.enabled=enabled===true;
    this.visible=visibleSteps(visible);
    this.setPersistent(this.persistent);
    this.setSpeed(this.speed);
  }
  get stops(){
    if(this.combined||this.mode==='chat'&&this.chosenModel===sol62){
      // Instant is always reachable. There are two distinct Medium positions.
      return mixedStops.filter(([model,effort])=>(this.combined||model===sol62)&&
        (effort==='即时'||this.planLevels.includes(effort)&&this.visible.includes(effort)));
    }
    const count=Math.min(this.planLevels.length,displayModels.get(this.chosenModel===workSol?sol62:this.chosenModel));
    const visible=this.visible.filter(level=>powerSteps.indexOf(level)<count);
    return (visible.length?visible:[powerSteps[count-1]]).map(level=>[this.chosenModel,level]);
  }
  get model(){return this.stops[this.index][0];}
  get levels(){return this.stops.map(([,level])=>this.mode==='chat'&&level==='Ultra'?'Pro':level);}
  get effortOptions(){
    const names=this.levels;
    return this.stops.map(([model],i)=>this.combined?model+' · '+names[i]:names[i]);
  }
  get index(){
    // Keep the preferred stop while a plan change or visibility filter hides it.
    const choices=this.stops;
    const rank=([model,level])=>this.combined?
      mixedStops.findIndex(([m,l])=>m===model&&l===level):powerSteps.indexOf(level);
    const target=rank([this.chosenModel,this.preferred]);
    const distance=i=>Math.abs(rank(choices[i])-target);
    return choices.reduce((best,_,i)=>distance(i)<distance(best)?i:best,0);
  }
  get effort(){return this.persistent?'持续':this.levels[this.index];}
  setIndex(n){
    if(!Number.isFinite(n))return;
    // Explicitly choosing a regular stop leaves persistent mode, even if the
    // selected stop was the one remembered before entering it.
    this.setPersistent(false);
    const stops=this.stops;
    [this.chosenModel,this.preferred]=stops[Math.min(stops.length-1,Math.max(0,Math.round(n)))];
    this.setSpeed(this.speed);
  }
  select(model){
    if(!this.models.includes(model))return;
    const extra=this.slots.find(item=>item.name===model);
    if(extra&&!this.alias)this.prior=JSON.parse(this.save());
    if(!extra)this.prior=null;
    this.slot=extra||null;
    this.alias=!!extra;
    if(extra)model=this.slot.template==='sol'?(this.mode==='chat'?workSol:sol62):
      this.slot.template==='luna'?'GPT-6 Luna':astra63;
    this.combined=model==='默认';
    this.chosenModel=this.combined?sol62:model;
    if(this.combined)this.preferred='即时';
    else if(this.mode==='chat'&&model===sol62&&!['即时','中','高'].includes(this.preferred))this.preferred='中';
    else if(model!==sol62&&this.preferred==='即时')this.preferred='中';
    this.setSpeed(this.speed);
    this.setPersistent(this.persistent);
  }
  reset(){
    const work=this.mode==='work',chat=this.mode==='chat';
    this.alias=false;this.slot=null;this.prior=null;
    const basic=chat&&/^(Free|Go)$/i.test(this.plan);
    this.combined=chat&&!basic;
    this.chosenModel=basic?'GPT-6 Luna':work&&['Business','Enterprise'].includes(this.plan)?sol62:astra63;
    this.preferred=chat?'中':work?(this.plan==='Plus'?'轻度':'中'):'极高';
    this.persistent=false;
    this.speed='标准';
    if(!this.models.includes(this.selection))this.select(this.models[0]);
  }
  save(){
    const state={model:this.chosenModel,combined:this.combined,effort:this.preferred,speed:this.speed,fast:this.fast,persistent:this.persistent};
    if(this.alias){state.aliasId=this.slot.id;state.prior=this.prior;}
    return JSON.stringify(state);
  }
}
const effortName={'即时':'Instant','轻度':'Light','中':'Medium','高':'High','极高':'Extra High'};
function chatLabel(power){
  return power.shortName+' '+(effortName[power.effort]||power.effort);
}
if(typeof module!=='undefined')module.exports={PowerPicker,proTier,chatLabel,speedsFor,planDetails};
