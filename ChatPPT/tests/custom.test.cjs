'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {PowerPicker,chatLabel}=require('../power.js');
const Lib=require('../custom-models.js');
const props={plan:'Pro 500',enabled:true};
const make=(mode,slot,raw)=>new PowerPicker(raw,null,{mode,slots:slot?[slot]:[],...props});
function withExtra(power,slot,activate){
  const next=make(power.mode,slot,power.save());
  if(activate)next.select(slot.name);
  return next;
}
test('fictional models are opt-in, settings-only, and do not replace the local GGUF',()=>{
  const lib=Lib.load(null);
  assert.deepEqual(Lib.all(lib).map(x=>x.name),['GPT-Ada','GPT-100 Astra']);
  for(const m of ['chat','codex'])assert.deepEqual(Lib.options(lib,m).slots,[]);
  const fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
  assert.match(read('settings.html'),/data-panel="custom"/);assert.match(read('settings.html'),/id="custom-name"/);
  assert.doesNotMatch(read('page.html'),/id="custom-name"|自定义模型|娱乐模型/);
  assert.doesNotMatch(read('local-models.js'),/DisplayLibrary|pocket.custom-models/);
});
test('allow Chinese, case and spaces, reject empty, controls, collisions, oversized or ambiguous display names',()=>{
  const state=Lib.load(null);
  assert.equal(Lib.validName('  星河  8 🚀 ',state),'星河 8 🚀');
  for(const text of ['',' ','Ada','aDA','ＧＰＴ-６.３ Astra','GPT-6.2 Sol','6.3 Astra','默认','旧版模型','GPT-5.6 Sol','GPT100Astra','GPT-100 Astra','0'.repeat(33),'名\u202e字','hello\nbye','<svg>'])
    assert.throws(()=>Lib.validName(text,state),text);
  const custom=Lib.edit(state,'','名字 1','astra',()=> 'm-xx');
  assert.equal(custom.items.length,1);assert.equal(state.items.length,0);
  assert.throws(()=>Lib.edit(custom,'','名字 1','astra',()=> 'm-xy'));
  assert.throws(()=>Lib.edit(custom,'ada','A','sol',()=> 'x'));
  assert.throws(()=>Lib.remove(custom,'ada'));
  assert.equal(Lib.load('{').items.length,0);
  const dirty=Lib.load(JSON.stringify({items:[{},...custom.items,...custom.items],chat:'does-not-exist'}));
  assert.deepEqual(dirty.items,custom.items);assert.deepEqual(dirty.chat,[]);
});
test('immutable display references, rename by id, and restoring the previous mode after removal',()=>{
  const state=Lib.load(null),model=Lib.all(state)[1];
  const chat=make('chat',null);chat.setIndex(1);const before=chat.save();
  const p=withExtra(chat,model,true);
  assert.equal(chat.save(),before);assert.equal(p.selection,'GPT-100 Astra');
  assert.equal(p.caption,'GPT-100 Astra');assert.equal(p.model,'GPT-6.3 Astra');
  assert.ok(chatLabel(p).startsWith('GPT-100 Astra '));
  assert.ok(p.primaryModels.includes(p.caption));assert.equal(p.speeds.includes('极速'),true);
  p.setSpeed('极速');assert.equal(p.caption,'GPT-100 Astra');assert.equal(p.speed,'极速');
  const again=make('chat',model,p.save());
  assert.equal(again.caption,p.caption);assert.equal(again.effort,p.effort);
  assert.equal(again.speed,'极速');
  assert.equal(withExtra(again,null,false).save(),before);
  assert.equal(make('chat',null,p.save()).save(),before);
  assert.equal(make('codex',null).models.includes('GPT-100 Astra'),false);
  const custom=Lib.edit(state,'','晨风','sol',()=> 'm-demo');
  let power=withExtra(chat,custom.items[0],true);power.setSpeed('极速');
  assert.equal(power.model,'GPT-6.2 Sol Work');assert.equal(power.speed,'极速');
  const changed=Lib.edit(custom,'m-demo','晚霞','sol');
  power=withExtra(power,changed.items[0],false);assert.equal(power.caption,'晚霞');assert.equal(power.speed,'极速');
  power.select('GPT-6.1 Terra');assert.equal(power.caption,'GPT-6.1 Terra');
  assert.equal(withExtra(power,null,false).model,'GPT-6.1 Terra');
  assert.deepEqual(Lib.remove({...changed,chat:['m-demo'],codex:['m-demo']},'m-demo').codex,[]);
});
test('invited GPT-Ada and fictional Astra work independently, changing to a lighter template exits persistent',()=>{
  const [ada,astra]=Lib.all(Lib.load(null));
  const initial=make('codex',null);initial.select('GPT-6.2 Sol');initial.setSpeed('极速');
  const p=withExtra(initial,astra,true);
  p.setPersistent(true);assert.equal(p.effort,'持续');assert.equal(p.caption,astra.name);
  const restored=make('codex',astra,p.save());assert.equal(restored.persistent,true);
  restored.setIndex(0);assert.equal(restored.persistent,false);
  restored.setPersistent(true);
  const changed=withExtra(restored,ada,true);
  assert.equal(changed.caption,'GPT-Ada');assert.equal(changed.canPersist,true);
  const lite=withExtra(changed,{id:'m-light',name:'自定义轻量',template:'luna'},true);
  assert.equal(lite.canPersist,false);assert.equal(lite.persistent,false);
  assert.equal(withExtra(changed,null,false).save(),initial.save());
});
test('0.6.0 single-name preferences migrate to per-mode visibility, keeping the selected model and speed',()=>{
  const lib=Lib.load('{"chat":"ada","codex":"astra100","items":[]}');
  const old=withExtra(make('codex'),Lib.presets[1],true);old.setPersistent(true);old.setSpeed('快速');
  const p=new PowerPicker(old.save(),null,{...props,mode:'codex',...Lib.options(lib,'codex')});
  assert.equal(p.caption,'GPT-100 Astra');assert.ok(p.persistent);assert.equal(p.speed,'快速');
  assert.deepEqual(lib.chat,['ada']);assert.deepEqual(lib.codex,['astra100']);
  assert.deepEqual(Lib.load(JSON.stringify(lib)),lib);
});
test('display checkboxes affect only their own menu and never activate a newly shown model',()=>{
  const first=Lib.load(null);
  let state=Lib.show(first,'chat','ada',true);
  state=Lib.show(state,'chat','astra100',true);
  state=Lib.show(state,'codex','GPT-6.2 Astra',false);
  state=Lib.show(state,'chat','GPT-6.2 Sol Work',false);
  const chat=make('chat'),code=make('codex');
  const a=Lib.attach(chat,state),b=Lib.attach(code,state);
  assert.deepEqual(first.chat,[]);assert.equal(a.save(),chat.save());assert.equal(b.save(),code.save());
  assert.ok(a.models.includes('GPT-Ada')&&a.models.includes('GPT-100 Astra'));
  assert.ok(!b.models.includes('GPT-Ada')&&!b.models.includes('GPT-100 Astra'));
  assert.ok(!b.models.includes('GPT-6.2 Astra')&&a.legacyModels.includes('GPT-6.2 Astra'));
  assert.ok(!a.legacyModels.includes('GPT-6.2 Sol Work'));
  b.select('GPT-6.2 Astra');assert.equal(b.save(),code.save());
  a.select('GPT-Ada');a.setSpeed('极速');a.select('GPT-100 Astra');
  assert.equal(a.caption,'GPT-100 Astra');assert.equal(a.speed,'极速');
  const restored=Lib.attach(a,Lib.load(JSON.stringify(state)));
  assert.equal(restored.caption,a.caption);assert.equal(restored.speed,'极速');
  assert.equal(restored.slot.id,'astra100');
});
test('reset never reintroduces a hidden entry and invalid visibility data cannot leave an empty picker',()=>{
  let s=Lib.load(null);
  const p=make('codex');p.select('GPT-6.2 Astra');
  for(const name of p.models)if(name!==p.selection)s=Lib.show(s,'codex',name,false);
  const filtered=Lib.attach(p,s);filtered.reset();
  assert.deepEqual(filtered.models,['GPT-6.2 Astra']);assert.equal(filtered.selection,'GPT-6.2 Astra');
  s=Lib.show(s,'codex',filtered.selection,false);
  const invalid=Lib.attach(filtered,Lib.load(JSON.stringify(s)));
  assert.ok(invalid.models.length&&invalid.models.includes(invalid.selection));
});
test('settings only manage visibility, not live model, effort or speed selection',()=>{
  const fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
  assert.match(read('settings.html'),/data-page="visibility"/);
  assert.doesNotMatch(read('settings.html'),/model-config|id="custom-(?:chat|codex|apply)"/);
  assert.doesNotMatch(read('settings.js'),/\bpower\.(?:select|setSpeed|setIndex)\(|data-try-speed|切换到 \+slot/);
});

