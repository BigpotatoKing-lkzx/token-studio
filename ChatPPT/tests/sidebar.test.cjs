const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Chat,codexSections}=require('../chat.js');
function sample(){
  const db=new Chat();
  db.start('codex');
  const project=db.addProject('设计');
  const empty=db.addProject('待办');
  for(let i=1;i<=10;i++){
    db.start('codex',i<4?project:null);
    db.send('任务'+i);db.receive(db.job.id,'done','ok');
  }
  db.pin(db.items.find(i=>i.title==='任务2').id);
  return {db,project,empty};
}
test('the compact list previews four recent chats and keeps pins out of projects',()=>{
  const {db,project,empty}=sample();
  assert.equal(typeof codexSections,'function');
  const list=codexSections(db.visible(),db.folders());
  assert.deepEqual(list.map(s=>s.id),['pinned','recent',empty,project]);
  assert.deepEqual(list[0].items.map(r=>r.title),['任务2']);
  assert.deepEqual(list[1].items.map(r=>r.title),['任务10','任务9','任务8','任务7']);
  assert.equal(list[1].more,3);
  assert.equal(list[2].items.length,0);
  assert.deepEqual(list[3].items.map(r=>r.title),['任务3','任务1']);
});
test('expanded sections and filters are independent and do not change saved chats',()=>{
  const {db,project}=sample(), before=db.save();
  assert.equal(typeof codexSections,'function');
  const list=codexSections(db.visible(),db.folders(),'all',new Set(['recent']));
  assert.equal(list.find(s=>s.id==='recent').items.length,7);
  assert.deepEqual(codexSections(db.visible(),db.folders(),'pinned').map(s=>s.id),['pinned']);
  assert.deepEqual(codexSections(db.visible(),db.folders(),'recent').map(s=>s.id),['recent']);
  assert.deepEqual(codexSections(db.visible(),db.folders(),'projects').flatMap(s=>s.items.map(r=>r.project)),[project,project]);
  assert.equal(db.save(),before);
});
test('a missing project does not make old local conversations disappear',()=>{
  const {db}=sample();
  assert.equal(typeof codexSections,'function');
  const list=codexSections(db.visible(),[],'all',new Set(['recent']));
  assert.equal(new Set(list.flatMap(s=>s.items.map(i=>i.id))).size,10);
});
