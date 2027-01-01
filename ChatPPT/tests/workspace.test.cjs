const test=require('node:test');
const assert=require('node:assert/strict');
const {Chat}=require('../chat.js');

function talk(db,prompt){
  const job=db.send(prompt);
  db.receive(job.id,'delta','本地回复');
  db.receive(job.id,'done');
  return db.active.id;
}

test('Chat and Work share Recents, Codex has its own history and search',()=>{
  const db=new Chat();
  const first=talk(db,'写方案');
  db.start('work');
  talk(db,'方案二');
  assert.equal(db.visible('方案').length,2);
  db.start('codex');
  assert.equal(db.visible('').length,0);
  const id=talk(db,'代码方案');
  const restored=new Chat(db.save());
  assert.equal(restored.mode,'codex');
  assert.equal(restored.visible('方案')[0].id,id);
  restored.open(first);
  assert.equal(restored.mode,'chat');
  assert.equal(restored.visible('').length,2);
});
test('opening the previous release preserves conversations and pins; projects are isolated by workspace',()=>{
  const old=new Chat();
  const id=talk(old,'原来的对话');
  const v1=JSON.parse(old.save());
  delete v1.mode;delete v1.items[0].mode;delete v1.projects;
  const db=new Chat(JSON.stringify(v1));
  assert.equal(db.mode,'chat');
  db.pin(id);
  const project=db.addProject('  计划  ');
  db.start('work',project);
  const task=talk(db,'今天的计划');
  db.start('codex');
  assert.equal(db.folders().length,0);
  db.start('chat');
  const restore=new Chat(db.save());
  assert.equal(restore.folders()[0].name,'计划');
  assert.equal(restore.items.find(i=>i.id===id).pinned,true);
  restore.open(task);
  assert.equal(restore.mode,'chat');
  assert.equal(restore.project,project);
  assert.throws(()=>restore.addProject('  '));
});
test('a view switch never moves the current assistant message to another workspace',()=>{
  const db=new Chat();
  const job=db.send('初始消息');
  assert.throws(()=>db.start('codex'));
  assert.equal(db.mode,'chat');
  db.stop();
  db.start('codex');
  assert.equal(db.receive(job.id,'delta','迟到的消息'),false);
  assert.equal(db.visible('').length,0);
});
