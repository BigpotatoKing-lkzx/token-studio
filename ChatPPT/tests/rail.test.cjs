'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Chat,codexSections}=require('../chat.js');
const {describe}=require('../hints.js');
const {verifiedArithmetic}=require('../skydive.js');
const {readFileSync}=require('node:fs');
const read=name=>readFileSync(require('node:path').join(__dirname,'..',name),'utf8');
function fixture(mode='chat'){
  const db=new Chat();
  db.start(mode);const folder=db.addProject('项目甲');
  db.start(mode,folder);
  const job=db.send('问题甲');db.receive(job.id,'delta','答复甲');db.receive(job.id,'done');
  return {db,folder,id:db.active.id};
}
for(const mode of ['chat','codex'])test(mode+' archive survives restart and restores pin, messages and project',()=>{
  const {db,id,folder}=fixture(mode);db.pin(id);
  assert.equal(db.setArchived(id,true),true);
  assert.equal(db.active,null);
  assert.equal(db.visible().length,0);
  assert.equal(db.search('甲').length,0);
  assert.equal(db.visible('答复',mode,true)[0].id,id);
  assert.equal(db.visible('',mode==='chat'?'codex':'chat',true).length,0);
  const back=new Chat(db.save());
  back.open(id);assert.equal(back.active,null);
  back.pin(id);assert.equal(back.items[0].pinned,true);
  assert.equal(back.setArchived(id,false),true);
  assert.equal(back.visible('',mode,true).length,0);
  back.open(id);assert.equal(back.project,folder);assert.equal(back.active.pinned,true);
  assert.equal(back.active.messages[1].content,'答复甲');
  assert.equal(back.setArchived('unknown',true),false);
});
test('an active stream cannot be archived or interrupted via the row action',()=>{
  const {db,id}=fixture('codex');
  const job=db.send('继续');
  assert.equal(db.setArchived(id,true),false);
  assert.equal(db.active.id,id);assert.equal(db.job.id,job.id);
  db.receive(job.id,'done');
  assert.equal(db.setArchived(id,true),true);
  assert.equal(codexSections(db.items,[]).length,0);
});
test('archiving another row preserves current tab, text, and legacy Work scope',()=>{
  const {db,id}=fixture();db.active.mode='work';db.start('codex');
  const job=db.send('不切换');const id2=db.active.id;
  assert.equal(db.setArchived(id,true),true);
  assert.equal(db.active.id,id2);assert.equal(db.job.id,job.id);
  assert.equal(db.visible('问题甲','chat',true).length,1);
  assert.equal(db.setArchived(id,false),true);
  assert.equal(db.visible('问题甲','chat')[0].mode,'work');
});
test('old saved chats are live by default, malformed archive states stay visible',()=>{
  const {db}=fixture();db.active.archived='false';
  assert.equal(new Chat(db.save()).visible().length,1);
});
test('Skydive labels follow panel status and the single project link lives in settings',()=>{
  assert.deepEqual(describe('skydive',{}),['打开 Skydive']);
  assert.deepEqual(describe('skydive',{skyOpen:true}),['隐藏 Skydive']);
  assert.match(read('page.html'),/id="skydive"/);
  assert.doesNotMatch(read('page.html'),/id="download"/);
  assert.match(read('settings.html'),/data-panel="about"[\s\S]*id="download"/);
});
test('Skydive checks plain integer arithmetic and unambiguous follow-up questions locally',()=>{
  const first=verifiedArithmetic('19 加 23 是多少？只告诉我答案。');
  assert.equal(first,42);assert.equal(verifiedArithmetic('再加 8 呢？',first),50);
  assert.equal(verifiedArithmetic('再减去 35',first),7);
  assert.equal(verifiedArithmetic('42 / 6 = ?'),7);
  assert.equal(verifiedArithmetic('-2 × 8'),-16);
  assert.equal(verifiedArithmetic('0 + 0'),0);
});
test('the numeric check ignores prose, unsafe numbers, unrelated context and non-integer division',()=>{
  for(const s of ['写一句话，包含 1+1','1 + 2 再加两倍','2027-01-01','2027-01','1/0','2/3','再加 3','999999999 * 999999999','alert(1)'])
    assert.equal(verifiedArithmetic(s),null,s);
});
test('Skydive sends screen deltas for one captured pointer, including a quick release at 150% scale',()=>{
  const html=read('skydive.html'),src=html.slice(html.indexOf('for(const el of document.querySelectorAll(\'[data-drag]\')'),html.indexOf('new ResizeObserver(size)'));
  const out=[],handles=[{},{}];
  for(const h of handles)h.setPointerCapture=id=>{h.captured=id;};
  require('node:vm').runInNewContext(src,{document:{querySelectorAll:()=>handles},post:v=>out.push(v),devicePixelRatio:1.5});
  for(const el of handles){
    out.length=0;
    const event=(screenX,screenY,pointerId=6,button=0)=>({screenX,screenY,pointerId,button,preventDefault(){}});
    el.onpointerdown(event(0,0,3,2));assert.equal(out.length,0);
    el.onpointerdown(event(-100,30));assert.equal(el.captured,6);
    el.onpointermove(event(-75,50,9));el.onpointermove(event(-80,50));
    el.onpointerup(event(-60,20));el.onpointermove(event(10,20));
    assert.deepEqual(out,['drag:start','drag:30,30','drag:60,-15','drag:end']);
    out.length=0;el.onpointerdown(event(100,30));el.onpointerup(event(120,34));
    assert.deepEqual(out,['drag:start','drag:30,6','drag:end']);
    out.length=0;el.onpointerdown(event(0,0));el.onpointercancel(event(5,2));el.onlostpointercapture(event(9,0));
    assert.deepEqual(out,['drag:start','drag:end']);
  }
});
