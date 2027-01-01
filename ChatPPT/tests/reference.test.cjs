const test=require('node:test'),assert=require('node:assert/strict');
const {describe,placeHint,placeQuotaHint}=require('../hints.js');
const source=name=>require('node:fs').readFileSync(require('node:path').join(__dirname,'..',name),'utf8');
test('Codex starts with a terminal mark and device then project, leaving the composer last',()=>{
  const page=source('page.html');
  assert.match(page,/id="emblem"[^>]*>\s*<svg/);
  const bar=page.slice(page.indexOf('id="project-ribbon"'),page.indexOf('id="composer"'));
  assert.match(bar,/id="runtime"[^>]*>此计算机[\s\S]+id="project-select"[\s\S]+选择项目/);
  assert.doesNotMatch(bar,/id="branch"/);
  assert.doesNotMatch(page,/id="starters"/);
  assert.ok(source('shell.js').includes("'随心输入'"));
});
test('voice control is four open bars, dictation and sending have separate labels',()=>{
  const path=source('ui.js').match(/waveform:'([^']+)'/)[1];
  assert.equal(path.match(/v/gi).length,4);
  assert.deepEqual(describe('mic',{}),['听写']);
  assert.deepEqual(describe('send',{voice:true}),['开始语音']);
  assert.deepEqual(describe('send',{busy:true,voice:true}),['停止','Esc']);
  assert.deepEqual(describe('send',{submit:'enter'}),['发送','Enter']);
});
test('compact effort hint stays two logical pixels above the trigger, falling back on small screens',()=>{
  const r={left:100.5,right:228.5,top:191.5,bottom:219.5};
  const h=placeHint(r,191,29.33,510,260,'top',2);
  assert.equal(h.side,'top');
  assert.ok(Math.abs(h.x+95.5-164.5)<.05&&Math.abs(h.y+29.33-189.5)<.05);
  const edge=placeHint({...r,left:5,right:28,top:9,bottom:35},193,30,310,180,'top',2);
  assert.equal(edge.side,'bottom');assert.ok(edge.x>=6&&edge.y>=37);
});
test('desktop reset bubble sits beside the entire panel and centres on the active row',()=>{
  const row={left:61,right:313,top:514,bottom:545},panel={left:56,right:317,top:471,bottom:627};
  assert.deepEqual(placeQuotaHint(row,panel,140,30,1120,750),{x:325,y:514.5,side:'right'});
  assert.deepEqual(placeQuotaHint(row,{...panel,left:166,right:427},140,30,480,750),{x:18,y:514.5,side:'left'});
});
test('reset bubble avoids the hovered row in drawers and very short windows',()=>{
  for(const [width,height,top] of [[360,620,365],[390,311,62],[320,230,8],[344,450,208]]){
    const panel={left:12,right:274,top,bottom:top+187};
    for(const dy of [43,74]){
      const row={left:20,right:264,top:top+dy,bottom:top+dy+31};
      const pos=placeQuotaHint(row,panel,191,32,width,height);
      assert.ok(pos.x>=5&&pos.x+191<=width-5&&pos.y>=5&&pos.y+32<=height-5);
      assert.ok(pos.y+32<=row.top||pos.y>=row.bottom);
    }
  }
});
test('shared buttons mirror the observed Chinese labels and chords',()=>{
  const mode='chat';
  for(const [id,text,chord] of [
    ['search','搜索','Ctrl+K'],['collapse','显示/隐藏侧边栏','Ctrl+Shift+S'],
    ['private','新建临时聊天'],['add','添加文件等内容','@'],['mic','听写'],['permission','更改权限']
  ])assert.deepEqual(describe(id,{mode}),chord?[text,chord]:[text]);
  assert.deepEqual(describe('meter',{pro:true,weekly:38}),['每周 · 剩余 38%']);
  assert.deepEqual(describe('meter',{pro:false,weekly:7,five:0}),['5 小时 · 剩余 0%\n每周 · 剩余 7%']);
});
test('expanded text and disabled submit do not echo an accessibility name',()=>{
  for(const id of ['new','dot','model','prefs','more-nav','library','plugins'])assert.equal(describe(id,{mode:'chat',expanded:true}),null,id);
  assert.equal(describe('send',{disabled:true}),null);
  assert.deepEqual(describe('top-new',{mode:'codex',expanded:false}),['新聊天','Ctrl+N']);
});
test('desktop mode, project selection and toggles use the matching Chinese command',()=>{
  const code={mode:'codex'},chat={mode:'chat'};
  assert.deepEqual(describe('side-view',code),['显示/隐藏侧边面板']);
  assert.deepEqual(describe('side-view',chat),['切换侧边面板']);
  assert.deepEqual(describe('runtime',code),['选择位置']);
  assert.deepEqual(describe('project-select',code),['选择项目']);
  assert.deepEqual(describe('project-select',{...code,project:'p'}),['更改此聊天的项目']);
  assert.deepEqual(describe('project-select',{...chat,project:'p'}),['更改项目']);
  assert.deepEqual(describe('reset-power',code),['重置为默认']);
  assert.deepEqual(describe('top-new',chat),['新聊天','Ctrl+Shift+O']);
  assert.deepEqual(describe('infinity',{...code,pressed:true}),['退出持续模式']);
  for(const id of ['mic','send','prev','next','reset-power','runtime'])assert.equal(describe(id,{disabled:true}),null);
});
test('mode-dependent actions use the actual shortcut and respect dialog state',()=>{
  assert.deepEqual(describe('speed',{mode:'chat'}),['选择模型','Ctrl+Shift+M']);
  for(const mode of ['work','codex'])assert.deepEqual(describe('speed',{mode}),['选择推理强度','Ctrl+Shift+M']);
  assert.deepEqual(describe('runtime',{mode:'codex',branch:'main'}),['在 main 上工作']);
});
test('hints prefer their requested edge, flip and clamp to the viewport',()=>{
  const a={left:30,right:60,top:60,bottom:90};
  assert.equal(placeHint(a,124,30,340,200,'bottom').side,'bottom');
  assert.equal(placeHint(a,124,30,340,200,'right').side,'right');
  assert.equal(placeHint({...a,top:1,bottom:31},100,32,340,200,'top').side,'bottom');
  assert.equal(placeHint({...a,left:290,right:320},120,32,340,200,'right').side,'left');
  for(const sw of [260,390,770,980])for(const dir of ['left','right','bottom','top']){
    const pos=placeHint({top:180,bottom:215,left:sw-40,right:sw-6},225,72,sw,225,dir);
    assert.ok(pos.x>=5&&pos.x+225<=sw-5&&pos.y>=5&&pos.y+72<=220);
  }
});
