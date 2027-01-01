'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {Chat}=require('../chat.js');
const {PowerPicker,chatLabel}=require('../power.js');
const {describe}=require('../hints.js');
const src=file=>readFileSync(path.resolve(__dirname,'..',file),'utf8');

test('old Work keeps its project, id, messages, pin and metadata, and opens in unified chat',()=>{
  const row={id:'a',project:'p',mode:'work',pinned:true,title:'历史任务',messages:[
    {role:'user',content:'请列计划'},{role:'assistant',content:'先确定验收标准。'}]};
  const raw={active:'a',mode:'work',items:[row],projects:[{area:'chat',name:'旧项目',id:'p'}]};
  const chat=new Chat(JSON.stringify(raw));
  assert.equal(chat.mode,'chat');assert.equal(chat.project,'p');assert.equal(chat.folders().length,1);
  assert.deepEqual(chat.active,row);
  const job=chat.send('再说一步');
  assert.equal(job.mode,'chat');assert.equal(job.messages[0].content,row.messages[0].content);
  chat.receive(job.id,'delta','再画草图。');chat.receive(job.id,'done');
  const reopened=new Chat(chat.save());assert.equal(reopened.mode,'chat');
  assert.equal(reopened.active.messages.length,4);assert.equal(reopened.active.pinned,true);
  assert.equal(reopened.items.length,1);assert.equal(reopened.active.mode,'work');
  reopened.start('codex');assert.equal(reopened.visible().length,0);
});
test('desktop shell has one composer and routes useful work actions without a second tab',()=>{
  const page=src('page.html'),shell=src('shell.js');
  assert.doesNotMatch(page,/id="(modes|work-mode|chat-mode)"/);
  assert.match(page,/今天想聊点什么？/);assert.match(page,/询问 ChatGPT/);
  assert.match(page,/id="finance"/);assert.match(page,/data-icon="privateChat"/);
  assert.match(shell,/option\('规划任务'/);assert.match(shell,/option\('专注模式'/);
  assert.match(src('settings.html'),/id="show-examples"/);
});
test('fresh chat uses screenshot label and slider independently of Codex and old custom levels',()=>{
  const chat=new PowerPicker(null,null,{mode:'chat',plan:'Plus'});
  assert.equal(chatLabel(chat),'6.3 Astra Medium');
  chat.setIndex(3);assert.equal(chatLabel(chat),'6.3 Astra Light');
  const restored=new PowerPicker(chat.save(),null,{mode:'chat',plan:'Plus'});
  assert.equal(restored.effort,'轻度');assert.equal(restored.canPersist,false);
  const code=new PowerPicker(null,null,{mode:'codex',plan:'Plus'});
  assert.equal(code.effort,'极高');
});
test('empty voice, send, stop and finance hints describe current actions',()=>{
  assert.deepEqual(describe('send',{voice:true}),['开始语音']);
  assert.deepEqual(describe('send',{voice:true,busy:true}),['停止','Esc']);
  assert.deepEqual(describe('send',{submit:'ctrl'}),['发送','Ctrl+Enter']);
  assert.deepEqual(describe('finance',{expanded:false}),['财务']);
  assert.equal(describe('finance',{expanded:true}),null);
});
test('example groups are fictional, searchable, resettable and separate from actual saved data',()=>{
  const {exampleGroups,exampleChat,exampleMatches,examplesEnabled}=require('../examples.js');
  const personal=new Chat();const pristine=personal.save();
  assert.equal(examplesEnabled(null,personal),true);
  assert.ok(exampleGroups.length>=2);
  const rows=exampleGroups.flatMap(g=>g.rows);
  assert.ok(rows.length>10);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  for(const row of rows){
    const ex=exampleChat(row.id,Chat);
    assert.equal(ex.active.id,row.id);assert.ok(ex.sample);
    assert.equal(ex.active.messages.length,2);assert.ok(exampleMatches(row,row.title));
    assert.ok(!exampleMatches(row,'/does not occur/'));
    ex.send('这是临时的');ex.stop();
    assert.equal(exampleChat(row.id,Chat).active.messages.length,2);
    assert.equal(personal.save(),pristine);
  }
  personal.addProject('私有项目');assert.equal(examplesEnabled(null,personal),false);
  assert.equal(examplesEnabled('1',personal),true);
  assert.equal(examplesEnabled('0',new Chat()),false);
});
test('settings passes a boolean when initializing and toggling the examples checkbox',()=>{
  const vm=require('node:vm'),settings=src('settings.js');
  const start=settings.indexOf('function preference('),end=settings.indexOf("preference('submit-key'");
  assert.ok(start>=0&&end>start);
  for(const initial of [null,'0','1']){
    const checkbox={type:'checkbox'},states=[],writes=[];
    vm.runInNewContext(settings.slice(start,end),{
      $:()=>checkbox,read:()=>initial,showExamples:false,reportSave(){},
      write:(key,val)=>writes.push([key,val]),toggleExamples:enabled=>states.push(enabled)
    });
    const enabled=initial==='1';
    assert.equal(checkbox.checked,enabled);
    checkbox.checked=!enabled;checkbox.onchange();
    assert.deepEqual(states,[enabled,!enabled]);
    assert.deepEqual(writes,[['pocket.examples',enabled?'0':'1']]);
  }
});
test('real local model preferences whitelist file names and cap generation independently of display presets',()=>{
  const {localOptions,defaultModel}=require('../local-models.js');
  const defaults={model:defaultModel,temperature:0.2,maxTokens:512};
  assert.deepEqual(localOptions(null,false),defaults);
  assert.deepEqual(localOptions({model:'..\\escape.gguf',temperature:-10,maxTokens:99999},false),defaults);
  for(const model of ['D:\\x.gguf','./x.gguf','remote:123','bad"file.gguf','x.bin','file.gguf\n',' a/本地.gguf']){
    assert.equal(localOptions({model}).model,defaultModel);
  }
  const choice={model:'小型 模型.gguf',temperature:0.7,maxTokens:128};
  assert.deepEqual(localOptions(choice,false),choice);
  assert.equal(localOptions({...choice,maxTokens:512},true).maxTokens,256);
  assert.equal(localOptions({...choice,maxTokens:64},true).maxTokens,64);
  assert.match(src('ui.js'),/localOptions\(/);assert.match(src('settings.html'),/data-page="local"/);
});
test('GGUF installation is local, validates headers, does not overwrite and has an offline failure path',()=>{
  const host=src('desktop/ModelCatalog.cs'),engine=src('desktop/ChatEngine.cs');
  assert.match(host,/OpenFileDialog/);assert.match(host,/FileMode\.CreateNew/);
  assert.match(host,/GGUF/);assert.match(host,/File\.Move\(/);
  assert.match(engine,/ModelCatalog\.Resolve/);assert.match(engine,/job\.maxTokens/);
  assert.match(engine,/job\.temperature/);
  assert.match(engine,/--offline --no-webui/);assert.match(engine,/127\.0\.0\.1/);
  assert.doesNotMatch(host,/HttpClient|WebClient|DownloadFile/);
});
