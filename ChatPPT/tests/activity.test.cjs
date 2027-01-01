'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const src=name=>readFileSync(join(__dirname,'..',name),'utf8');
const {Chat,context,ReplyActivity}=require('../chat.js');
test('review budget follows the selected effort and respects low resource mode',()=>{
  for(const value of ['即时','轻度','中'])assert.equal(ReplyActivity.budget(value,'auto',false),0);
  assert.deepEqual(['高','极高','Max','Ultra','Pro','持续'].map(e=>ReplyActivity.budget(e,'auto',false)),[64,96,128,160,160,160]);
  assert.equal(ReplyActivity.budget('中','always',false),64);
  assert.equal(ReplyActivity.budget('即时','always',false),0);
  assert.equal(ReplyActivity.budget('持续','off',false),0);
  assert.equal(ReplyActivity.budget('持续','auto',true),64);
  assert.equal(ReplyActivity.budget('unknown','auto',false),0);
});
test('medium reviews explicit multi-part tasks without slowing simple replies',()=>{
  for(const text of ['列出最重要的三件随身物品，每项解释一句。','用 Python 写一段排序代码','对比两种方法的利弊','List 4 examples of triangle types.']){
    assert.equal(ReplyActivity.budget('中','auto',false,text),64);
    assert.equal(ReplyActivity.budget('即时','always',false,text),0);
    assert.equal(ReplyActivity.budget('中','off',false,text),0);
    assert.equal(ReplyActivity.budget('轻度','auto',false,text),0);
  }
  for(const text of ['你好','两点半出发可以吗？','第 3 条是什么意思？','追问：换成爬山呢？请给我一个简短的清单。'])
    assert.equal(ReplyActivity.budget('中','auto',false,text),0);
});
test('counts only clear requests for a numbered output, never time or model numbers',()=>{
  for(const [prompt,n] of [['骑车 2 小时，列出最重要的三件随身物品',3],['请给出 12 个标题',12],['归纳十条建议',10],['推荐两本书',2],['Give me 5 examples',5],['列举三个例子',3],['解释第 3 条规则',0],['帮我写一篇文章，讲 3 个朋友的故事',0],['推荐 GPT-6.3 的用法',0],['推荐一个 2 小时的行程',0],['列出三个小时内能完成的任务',0],['写至少四个点子',0],['帮我写 3 个字',0],['列出第 2 个问题',0],['列出三到五个例子',0],['帮我列出 3 个问题和 4 个建议',0]]){
    assert.equal(ReplyActivity.listSize(prompt),n,prompt);
  }
});
test('activity describes visible structure and reports discrepancies without claiming correctness',()=>{
  const task='列出三条可行的建议';
  assert.equal(ReplyActivity.structure(task,'1. 开始\n2. 讨论\n3. 复盘'),'按要求列出 3 项');
  assert.equal(ReplyActivity.structure(task,'- 开始\n  - 子项\n- 复盘'),'要求 3 项，检测到 2 个列表项');
  assert.equal(ReplyActivity.structure('示例','```python\n1. fake\n```'),'含 1 个代码块，未执行代码');
  assert.equal(ReplyActivity.structure('示例','```python\n1. unfinished'),'');
  assert.equal(ReplyActivity.structure(task,'我来帮忙。'),'');
  assert.equal(ReplyActivity.structure('hello','hello'),'');
});
test('reply stage durations use the real clock and exclude cold startup',()=>{
  const a=new ReplyActivity(3,1000);
  a.update('正在加载本地模型',1010);
  assert.equal(a.label(6000),'正在加载本地模型');
  a.update('正在拟答',6430);
  assert.equal(a.label(8430),'正在思考 · 2 秒');
  a.update('正在复核',8650);
  assert.equal(a.label(9680),'正在复核 · 3 秒');
  const record=a.finish(10300);
  assert.deepEqual(record,{milliseconds:3870,turns:1,reviewed:true});
  assert.equal(ReplyActivity.caption(record),'已思考 4 秒');
  assert.deepEqual(a.finish(50000),record);
  assert.equal(ReplyActivity.caption({milliseconds:82}),'思考用时不到 1 秒');
  assert.equal(ReplyActivity.caption({milliseconds:71000}),'已思考 1 分 11 秒');
});
test('thinking details only keep validated counters, never a draft or arbitrary log entries',()=>{
  const bad={milliseconds:-1,reviewed:'yes',turns:500,body:'never attribute this to the model'};
  assert.equal(ReplyActivity.read(bad),null);
  const valid=ReplyActivity.read({...bad,milliseconds:810});
  assert.deepEqual(valid,{milliseconds:810,turns:0,reviewed:false});
  const db=new Chat();
  const job=db.send('你好');
  const answer=db.active.messages.at(-1);
  answer.activity=valid;
  db.receive(job.id,'delta','你好！');db.receive(job.id,'done');
  const stored=new Chat(db.save());
  assert.deepEqual(stored.active.messages.at(-1).activity,valid);
  const next=stored.send('继续');
  assert.deepEqual(next.messages[1],{role:'assistant',content:'你好！'});
  assert.ok(!JSON.stringify(next.messages).includes('activity'));
});
test('instant text bypasses review, internal candidate is never streamed, server is offline',()=>{
  const engine=src('desktop/ChatEngine.cs'),ui=src('ui.js');
  assert.match(engine,/job\.reviewTokens/);
  assert.match(engine,/enable_thinking=false/);
  assert.match(engine,/--reasoning off/);
  assert.match(engine,/--offline/);
  assert.match(engine,/candidate\.Append/);
  assert.doesNotMatch(engine,/Emit\([^\n]*candidate/);
  assert.match(ui,/ReplyActivity\.budget/);
  assert.match(ui,/\.effort!=='即时'/);
  assert.match(src('settings.html'),/id="local-review"/);
});
