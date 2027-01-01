const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const source=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
test('the existing profile item opens the personal page, account and ring remain distinct',()=>{
  const s=source('settings.js');
  assert.match(s,/\$\('edit-profile'\)\.onclick\s*=\s*openPersonalPage/);
  assert.match(s,/\$\('account-summary'\)\.onclick\s*=\s*\(\)=>openSettings\('account'\)/);
  assert.ok(s.includes("$('open-usage').onclick=()=>openSettings('usage')"));
});
test('hover labels follow mode, temporary state and send preference',()=>{
  const {describe}=require('../hints.js');
  const s={mode:'chat',submit:'enter',weekly:64,five:78,pro:false};
  assert.equal(describe('work-mode',s),undefined);
  assert.deepEqual(describe('send',s),['发送','Enter']);
  assert.deepEqual(describe('send',{...s,busy:true}),['停止','Esc']);
  assert.deepEqual(describe('send',{...s,submit:'ctrl'}),['发送','Ctrl+Enter']);
  assert.deepEqual(describe('private',{...s,temporary:true}),['关闭临时聊天']);
  assert.match(describe('meter',s)[0],/78%.*64%/s);
  assert.doesNotMatch(describe('meter',{...s,pro:true})[0],/78%/);
});
test('profile merge keeps the Codex fields only and protects an existing custom identity',()=>{
  const {mergeProfile}=require('../personal.js');
  const raw={name:'旧名称',codex:'5亿',peak:'1500万',seed:'1234',plugins:['pdf'],handle:'demo',tokens:'3900',spend:'58.76',bogus:'test'};
  const next=mergeProfile(raw,{nickname:'现有昵称',avatar:''},'dark');
  assert.equal(next.codex,'5亿');assert.equal(next.seed,'1234');assert.equal(next.name,'现有昵称');
  assert.equal(next.handle,'demo');assert.deepEqual(next.plugins,['pdf']);assert.equal(next.appearance,'dark');
  for(const key of ['tokens','spend','bogus'])assert.ok(!(key in next));
  assert.equal(mergeProfile(null,{nickname:'我的名字',avatar:''},'light').name,'我的名字');
});
test('the integrated page is offline and rebuilt into a self-contained executable',()=>{
  assert.match(source('build.py'),/personal/);
  assert.match(source('page.html'),/\{\{personal\.js\}\}/);
  assert.match(source('desktop/MainWindow.cs'),/studio-import/);
  assert.match(source('page.html'),/connect-src 'none'/);
});

test('personal page scripts compile together and keep invalid entries in the editor',()=>{
  const {Script}=require('node:vm');
  const js=['model.js','data.js','icons.js','export.js','app.js'].map(k=>source('personal/'+k)).join('\n');
  assert.doesNotThrow(()=>new Script(js));
  assert.ok(js.includes('if(!parsed)return;'));
});

test('new and picker hints describe the current surface',()=>{
  const {describe}=require('../hints.js');
  for(const [mode,action,keys] of [['chat','新聊天','Ctrl+Shift+O'],['codex','新聊天','Ctrl+N']]){
    assert.deepEqual(describe('new-command',{mode}),[action,keys]);
    assert.deepEqual(describe('top-new',{mode}),[action,keys]);
    assert.deepEqual(describe('speed',{mode}),[mode==='chat'?'选择模型':'选择推理强度','Ctrl+Shift+M']);
  }
});
test('editing an account updates just the changed identity fields in saved usage',()=>{
  const vm=require('node:vm');
  let state=JSON.stringify({name:'原名称',codex:'12亿',peak:'3亿',avatar:'abc',handle:'demo',seed:'111'});
  const sandbox={read:()=>state,write:(_,value)=>{state=value;return true;}};
  vm.runInNewContext(source('personal.js'),sandbox);
  sandbox.syncPersonalIdentity({avatar:''},{avatar:'',nickname:'本地用户'});
  assert.deepEqual(JSON.parse(state),{name:'原名称',codex:'12亿',peak:'3亿',avatar:'',handle:'demo',seed:'111'});
  sandbox.syncPersonalIdentity({nickname:'新名字'},{avatar:'',nickname:'新名字'});
  assert.equal(JSON.parse(state).name,'新名字');
  state=null;
  sandbox.syncPersonalIdentity({nickname:'新名字'},{avatar:'',nickname:'新名字'});
  assert.equal(state,null);
});
