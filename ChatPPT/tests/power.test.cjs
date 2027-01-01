const {test}=require('node:test');
const assert=require('node:assert/strict');
const {PowerPicker,proTier}=require('../power.js');

test('Pro tiers use weekly allowance regardless of formatting or extra credits',()=>{
  for(const name of ['Pro 500','PRO500','Pro $500','pro 500'])
    assert.equal(proTier(name),500);
  for(const other of ['Plus','Pro','Enterprise','Pro 5000','500','Pro 50'])assert.equal(proTier(other),0);
  assert.equal(proTier('Pro 200'),200);
  assert.equal(proTier('Pro 100'),100);
});

test('Pro 500 offers the third speed only on eligible models and keeps it separate from Ultra',()=>{
  const p=new PowerPicker(null,null,{plan:'Pro 500',enabled:true});
  p.select('GPT-6 Luna');
  assert.deepEqual(p.speeds,['标准','快速']);
  p.setSpeed('极速');assert.equal(p.speed,'标准');
  for(const model of ['GPT-6.3 Astra','GPT-6.2 Sol','GPT-6.2 Astra','GPT-6 Astra','GPT-6.1 Sol']){
    p.select(model);assert.deepEqual(p.speeds,['标准','快速','极速']);
    p.setSpeed('极速');assert.equal(p.speed,'极速');
    p.setIndex(5);assert.equal(p.effort,'Ultra');assert.equal(p.speed,'极速');
  }
  const saved=p.save();
  assert.equal(new PowerPicker(saved,null,{plan:'Pro 500'}).speed,'极速');
  assert.equal(new PowerPicker(saved,null,{plan:'Plus'}).speed,'标准');
  p.select('GPT-6.3 Astra');assert.equal(p.speed,'极速');
  p.setPersistent(true);p.setSpeed('快速');assert.equal(p.effort,'持续');
  p.reset();assert.equal(p.speed,'标准');
});

test('plan and model changes remove stale Ultrafast without affecting old Fast settings',()=>{
  for(const mode of ['codex','work']){
    const p=new PowerPicker('{"model":"GPT-6.2 Astra","fast":true}',null,{mode,plan:'Pro 200'});
    assert.equal(p.speed,'快速');assert.equal(p.speeds.length,2);
    p.select('GPT-6.2 Sol');assert.equal(p.speeds.length,3);
    p.setSpeed('极速');p.setPlan('Plus');assert.equal(p.speed,'标准');
    p.setPlan('Pro 500');assert.equal(p.speed,'标准');
    p.setPlan('Pro 100');assert.equal(p.speeds.length,2);
  }
});

test('Plus has no Ultrafast or Ultra left over from a Pro 500 selection',()=>{
  const p=new PowerPicker(null,null,{plan:'Pro 500'});
  p.select('GPT-6.2 Astra');p.setIndex(5);p.setSpeed('极速');p.setPlan('Plus');
  assert.deepEqual([p.speed,p.effort],['标准','Max']);
  p.select('GPT-6.3 Astra');assert.equal(p.levels.includes('Ultra'),false);
  p.setPlan('Pro 500');assert.equal(p.effort,'Ultra');
});

test('Work and Codex keep model, effort and fast selection separately after reopening',()=>{
  const codex=new PowerPicker(null,null,{plan:'Pro'});
  const work=new PowerPicker(null,null,{mode:'work',plan:'Plus'});
  codex.select('GPT-6.2 Astra');
  codex.setIndex(5);
  codex.fast=true;
  const next=new PowerPicker(codex.save(),null,{plan:'Pro'});
  assert.deepEqual([next.model,next.effort,next.fast],['GPT-6.2 Astra','Ultra',true]);
  assert.deepEqual([work.model,work.effort,work.fast],['GPT-6.3 Astra','轻度',false]);
});

test('picker clamps levels, handles bad data and migrates older effort',()=>{
  const state=new PowerPicker('{','高',{plan:'Pro'});
  assert.equal(state.index,2);
  state.setIndex(100);
  assert.equal(state.effort,'Ultra');
  state.setIndex(-1);
  assert.equal(state.effort,'轻度');
  state.select('unknown');
  assert.equal(state.model,'GPT-6.3 Astra');
  assert.equal(new PowerPicker('{"model":42,"effort":-1,"fast":"no"}').effort,'极高');
});

test('an Ultra selection maps to the nearest available level on a smaller model',()=>{
  const state=new PowerPicker(null,null,{plan:'Pro'});
  state.setIndex(5);
  state.select('GPT-6 Luna');
  assert.equal(state.effort,'Max');
  assert.equal(state.levels.length,5);
  state.reset();
  assert.equal(state.model,'GPT-6.3 Astra');
  assert.equal(state.effort,'极高');
});

test('Work defaults respect the local plan but never overwrite a saved selection',()=>{
  const make=(plan,raw)=>new PowerPicker(raw,null,{mode:'work',plan});
  assert.equal(make('Pro').effort,'中');
  assert.equal(make('Business').model,'GPT-6.2 Sol');
  assert.equal(make('Enterprise').effort,'中');
  const saved=make('Plus','{"model":"GPT-6.2 Sol","effort":"Max","fast":true}');
  assert.deepEqual([saved.model,saved.effort,saved.fast],['GPT-6.2 Sol','Max',true]);
});

test('infinity is opt-in, separate from Ultra and limited to Codex 6.3',()=>{
  const p=new PowerPicker(null,null,{plan:'Pro'});
  assert.equal(p.canPersist,false);
  p.setPersistent(true);assert.equal(p.persistent,false);
  p.configure({enabled:true});
  assert.equal(p.canPersist,true);
  assert.equal(p.levels.length,6);
  p.setIndex(5);p.setPersistent(true);
  p.setIndex(NaN);assert.equal(p.effort,'持续');
  assert.equal(p.index,5);
  const restored=new PowerPicker(p.save(),null,{enabled:true,plan:'Pro'});
  assert.equal(restored.effort,'持续');
  restored.setPersistent(false);assert.equal(restored.effort,'Ultra');
  assert.equal(new PowerPicker(p.save(),null,{plan:'Pro'}).effort,'Ultra');
  assert.equal(new PowerPicker(p.save(),null,{mode:'work',enabled:true}).canPersist,false);
  p.select('GPT-6.2 Astra');assert.equal(p.canPersist,false);assert.equal(p.effort,'Ultra');
  p.select('GPT-6.3 Astra');assert.equal(p.persistent,false);
  p.setPersistent(true);p.configure({enabled:false});p.configure({enabled:true});
  assert.equal(p.persistent,false);
  p.setPersistent(true);p.reset();assert.equal(p.effort,'极高');
});

test('filter levels in canonical order, remember hidden choices and handle a single visible stop',()=>{
  const p=new PowerPicker(null,null,{plan:'Pro'});
  p.configure({visible:['Ultra','轻度','轻度','invalid','高']});
  assert.deepEqual(p.levels,['轻度','高','Ultra']);
  assert.equal(p.effort,'高');
  p.configure({visible:['Max']});
  assert.equal(p.index,0);assert.equal(p.effort,'Max');
  p.select('GPT-6.1 Terra');
  assert.ok(p.levels.length);assert.equal(p.effort,'极高');
  p.configure({visible:[]});assert.equal(p.levels.length,4);
  p.select('GPT-6.3 Astra');p.setIndex(5);
  p.configure({visible:['中','高']});assert.equal(p.effort,'高');
  const saved=new PowerPicker(p.save(),null,{plan:'Pro'});assert.equal(saved.effort,'Ultra');
  p.setIndex(0);assert.equal(p.effort,'中');
  p.configure({visible:null});assert.equal(p.effort,'中');
});

test('an explicit slider selection exits persistent even at the previous stop and survives relaunch',()=>{
  for(const plan of ['Plus','Pro 500']){
    const p=new PowerPicker(null,null,{plan,enabled:true});
    const original=p.index;
    for(const i of [original,0,p.levels.length-1,1]){
      p.setPersistent(true);p.setSpeed('快速');assert.equal(p.effort,'持续');
      p.setIndex(i);
      assert.equal(p.persistent,false);assert.equal(p.index,i);
      assert.equal(p.effort,p.levels[i]);assert.equal(p.speed,'快速');
      const relaunched=new PowerPicker(p.save(),null,{plan,enabled:true});
      assert.equal(relaunched.effort,p.levels[i]);assert.equal(relaunched.persistent,false);
    }
    p.configure({enabled:true,visible:['中']});p.setPersistent(true);
    p.setIndex(0);assert.equal(p.effort,'中');
  }
});
