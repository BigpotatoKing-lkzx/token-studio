const test=require('node:test');
const assert=require('node:assert/strict');
const {Chat,context}=require('../chat.js');
test('the low-resource mode shortens context and never drops the previous answer on a rejected retry',()=>{
  const db=new Chat(),first=db.send('你'.repeat(600));
  db.receive(first.id,'delta','好');
  db.receive(first.id,'done');
  db.lean=true;
  const saved=db.save();
  assert.throws(()=>db.retry(),/低配置/);
  assert.equal(db.save(),saved);
  const b=db.send('简短一点。');
  assert.equal(b.lean,true);
  assert.equal(b.messages.length,1);
  assert.equal(db.active.messages.length,4);
});

test('a new session is only stored after sending; Chinese text survives a restart',()=>{
  const db=new Chat();
  assert.equal(db.items.length,0);
  assert.throws(()=>db.send('  '));
  const first=db.send('  今天吃什么？ ');
  assert.equal(db.active.title,'今天吃什么？');
  db.receive(first.id,'delta','麦当');
  db.receive(first.id,'delta','劳');
  db.receive(first.id,'done');
  const next=new Chat(db.save());
  assert.equal(next.items.length,1);
  assert.equal(next.active.messages.at(-1).content,'麦当劳');
  assert.ok(!next.busy);
  assert.equal(next.send('为什么？').messages[1].content,'麦当劳');
});
test('stopping preserves partial text; late events and interrupted prompts cannot contaminate a new turn',()=>{
  const db=new Chat(),a=db.send('帮我解释一下牛顿定律');
  db.receive(a.id,'delta','惯性');
  assert.throws(()=>db.send('other'));
  db.stop();
  const b=db.send('再讲一次');
  assert.equal(db.receive(a.id,'delta','late'),false);
  assert.equal(b.messages.length,1);
  db.receive(b.id,'error','缺少模型文件');
  assert.equal(db.active.messages.at(-1).error,'缺少模型文件');
  const c=db.retry();
  assert.equal(c.messages.at(-1).content,'再讲一次');
  assert.equal(db.active.messages.length,4);
  db.receive(c.id,'delta','继续');
  db.receive(c.id,'done');
  const saved=db.save();
  assert.equal(new Chat(saved).active.messages[1].content,'惯性');
});
test('history search, opening, removing and corrupt local state',()=>{
  const db=new Chat('not-json');
  for(const q of ['AI 接口','物联网']){
    db.open(null);
    const job=db.send(q);
    db.receive(job.id,'delta',q+' 答案');
    db.receive(job.id,'done');
  }
  const hit=db.search('ai')[0];
  db.open(hit.id);
  assert.equal(db.active.title,'AI 接口');
  db.remove(hit.id);
  assert.equal(db.items.length,1);
  assert.equal(db.search('接口').length,0);
  assert.equal(new Chat(db.save()).items[0].title,'物联网');
});
test('context respects UTF-8 byte limit without truncating a message or keeping an orphan reply',()=>{
  const pair=[{role:'user',content:'甲'.repeat(200)},{role:'assistant',content:'乙'.repeat(200)}];
  const input=[...pair,...pair,{role:'user',content:'你好'}];
  const out=context(input,1500);
  assert.equal(out.length,3);
  assert.deepEqual(out.at(-1),input.at(-1));
  assert.throws(()=>new Chat().send('字'.repeat(1600)));
  const db=new Chat();
  db.send('未完成的问题');
  const copy=new Chat(db.save());
  assert.equal(copy.busy,false);
  assert.ok(copy.active.messages.at(-1).stopped);
});
