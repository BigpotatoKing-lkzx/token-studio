'use strict';
const {test}=require("node:test"),assert=require("node:assert/strict");
const {PowerPicker,chatLabel,speedsFor}=require('../power.js');
const make=(mode='chat',plan='Plus',raw=null)=>new PowerPicker(raw,null,{mode,plan,enabled:true});

test('combined desktop slider uses model/effort pairs and remembers which Medium',()=>{
  const chat=make('chat','Pro 500');
  const expected=['6.2 Sol Instant','6.2 Sol Medium','6.2 Sol High','6.3 Astra Light','6.3 Astra Medium','6.3 Astra Pro'];
  assert.equal(chat.selection,'默认');assert.equal(chatLabel(chat),expected[4]);
  for(const [index,name] of expected.entries()){
    chat.setIndex(index);
    assert.equal(chatLabel(chat),name);
    const reopened=make('chat','Pro 500',chat.save());
    assert.equal(chatLabel(reopened),name);assert.equal(reopened.index,index);
  }
  chat.setPlan('Plus');assert.equal(chat.levels.length,5);assert.equal(chat.effort,'中');
  chat.setPlan('Pro 200');assert.equal(chat.effort,'Pro');
  chat.select('GPT-6.3 Astra');chat.setIndex(5);assert.equal(chat.effort,'Pro');
  assert.equal(make('codex','Pro 500').levels.at(-1),'Ultra');
});
test('Pro 100, 200, 500 map to 0, 1, 5 Ultrafast display models with correct Sol names',()=>{
  for(const mode of ['chat','codex']){
    for(const [plan,n] of [['Plus',0],['Pro 100',0],['Pro 200',1],['Pro 500',5]]){
      const power=make(mode,plan);
      const allowed=power.models.filter(m=>m!=='默认'&&speedsFor(plan,m,mode).includes('极速'));
      assert.equal(allowed.length,n,mode+' '+plan);
      if(n)assert.ok(allowed.includes(mode==='chat'?'GPT-6.2 Sol Work':'GPT-6.2 Sol'));
      if(n===5)for(const model of ['GPT-6.1 Sol','GPT-6.2 Astra','GPT-6 Astra'])assert.ok(allowed.includes(model));
      assert.equal(allowed.includes('GPT-6.3 Astra'),plan==='Pro 500');
      for(const model of allowed){
        power.select(model);power.setSpeed('极速');assert.equal(power.speed,'极速');
        assert.equal(make(mode,plan,power.save()).speed,'极速');
      }
      power.select('GPT-6.3 Astra');assert.equal(power.speed,n===5?'极速':'标准');power.setSpeed('快速');
      assert.equal(power.speed,'快速');assert.equal(power.speeds.includes('极速'),n===5);
    }
  }
});
test('switching plans exposes the 6.3 speed without changing a current effort, preset or saved Fast setting',()=>{
  for(const mode of ['chat','codex']){
    const p=make(mode,'Pro 200');
    p.select('GPT-6.3 Astra');p.setIndex(2);p.setSpeed('快速');p.setPersistent(mode==='codex');
    const current=[p.selection,p.effort,p.index];
    assert.deepEqual(p.speeds,['标准','快速']);
    p.setPlan('Pro 500');
    assert.deepEqual(p.speeds,['标准','快速','极速']);assert.equal(p.speed,'快速');
    assert.deepEqual([p.selection,p.effort,p.index],current);
    p.setSpeed('极速');
    const restored=make(mode,'Pro 500',p.save());
    assert.deepEqual([restored.selection,restored.effort,restored.index],current);
    assert.equal(restored.speed,'极速');
    restored.setPlan('Pro 200');assert.equal(restored.speed,'标准');
    assert.deepEqual(restored.speeds,['标准','快速']);
    assert.deepEqual([restored.selection,restored.effort,restored.index],current);
  }
});
test('the combined ChatGPT picker exposes Ultrafast on 6.3 only in the Pro 500 preset',()=>{
  const p=make('chat','Pro 500');p.select('默认');p.setIndex(4);
  assert.equal(p.model,'GPT-6.3 Astra');p.setSpeed('极速');assert.equal(p.speed,'极速');
  assert.equal(make('chat','Pro 500',p.save()).speed,'极速');
  p.setIndex(0);assert.equal(p.model,'GPT-6.2 Sol');
  assert.deepEqual(p.speeds,['标准']);assert.equal(p.speed,'标准');
});
test('the two versions of Sol have distinct speed options and older Work selections migrate intact',()=>{
  const chat=make('chat','Pro 500');
  chat.select('GPT-6.2 Sol');
  assert.deepEqual(chat.speeds,['标准']);assert.deepEqual(chat.levels,['即时','中','高']);
  chat.setSpeed('快速');assert.equal(chat.fast,false);
  chat.select('GPT-6.2 Sol Work');chat.setSpeed('极速');assert.equal(chat.speed,'极速');
  chat.setPlan('Pro 100');assert.equal(chat.speed,'标准');
  chat.select('默认');chat.setIndex(4);chat.setSpeed('快速');chat.setIndex(1);
  assert.deepEqual([chat.model,chat.effort,chat.speed],['GPT-6.2 Sol','中','标准']);
  const old=make('chat','Pro 200',JSON.stringify({model:'GPT-6.2 Sol',effort:'高',speed:'极速'}));
  assert.deepEqual([old.selection,old.effort,old.speed],['GPT-6.2 Sol Work','高','极速']);
  const fixed=make('chat','Pro 200');fixed.select('GPT-6.2 Sol');
  assert.equal(make('chat','Pro 200',fixed.save()).selection,'GPT-6.2 Sol');
});
test('filtered levels cannot leave a stale fast option on the standard-only part of the slider',()=>{
  const chat=make('chat','Pro 500');chat.setSpeed('快速');chat.configure({visible:['高']});
  assert.deepEqual(chat.levels,['即时','高']);assert.equal(chat.speed,'标准');
  assert.equal(chat.model,'GPT-6.2 Sol');assert.equal(chat.index,1);
});

test('chat has five primary choices and a separate seven-item legacy list, Codex shows nine directly',()=>{
  const chat=make('chat','Pro 500'),codex=make('codex','Pro 500');
  assert.deepEqual(chat.primaryModels,['默认','GPT-6.3 Astra','GPT-6.2 Sol','GPT-6.1 Terra','GPT-6 Luna']);
  assert.deepEqual(chat.legacyModels,['GPT-6.2 Astra','GPT-6.2 Sol Work','GPT-6.1 Sol','GPT-6 Astra','GPT-6 Sol','GPT-6','GPT-5.6 Luna']);
  assert.deepEqual(codex.models,['GPT-6.3 Astra','GPT-6.2 Astra','GPT-6.2 Sol','GPT-6.1 Terra','GPT-6.1 Sol','GPT-6 Astra','GPT-6 Sol','GPT-6 Luna','GPT-5.6 Luna']);
  assert.deepEqual(codex.legacyModels,[]);
  for(const p of [chat,codex]){
    assert.equal(new Set(p.models).size,p.models.length);
    for(const model of p.models){
      p.select(model);
      assert.equal(p.selection,model);
      assert.ok(p.stops.length&&p.effort);assert.equal(make(p.mode,'Pro 500',p.save()).selection,model);
    }
  }
});
test('0.5.4-specific saved model survives migration without introducing a new default model',()=>{
  for(const mode of ['codex','chat']){
    const old=make(mode,'Pro 200',JSON.stringify({model:'GPT-5.6 Sol',effort:'Max',speed:'快速'}));
    assert.equal(old.model,'GPT-5.6 Sol');assert.equal(old.effort,'Max');assert.equal(old.speed,'快速');
    assert.equal(make(mode,'Pro 200',old.save()).model,'GPT-5.6 Sol');
    assert.ok(!make(mode,'Pro 200').models.includes('GPT-5.6 Sol'));
  }
});
test('Codex Astra 6.3 tooltip copy matches the visible controls, without leaking to unrelated models',()=>{
  const {describe}=require('../hints.js');
  assert.deepEqual(describe('infinity',{}),['Persistent']);
  assert.deepEqual(describe('fast',{mode:'codex',model:'GPT-6.3 Astra',speed:'标准',canFast:true,canUltra:true}),['选择速度\n标准、快速、极速']);
  assert.deepEqual(describe('fast',{mode:'codex',model:'GPT-6.3 Astra',speed:'标准',canFast:true}),['1.5 倍速度\n用量更多']);
  assert.equal(describe('fast',{mode:'codex',model:'GPT-6.3 Astra',speed:'快速',canFast:true}),undefined);
  assert.equal(describe('fast',{mode:'codex',model:'GPT-6 Astra',speed:'标准',canFast:true}),undefined);
  assert.equal(describe('model-list',{}),null);
});
