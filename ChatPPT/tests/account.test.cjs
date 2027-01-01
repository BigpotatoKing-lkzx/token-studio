const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadProfile,limit,credits,resetLabel}=require('../account.js');
const {navigationState}=require('../chat.js');

test('old nicknames survive the update and a malformed profile cannot block startup',()=>{
  assert.equal(loadProfile(null,'小土豆').nickname,'小土豆');
  assert.equal(loadProfile('broken','晓宇').nickname,'晓宇');
  const p=loadProfile('{"nickname":"  ","plan":{},"five":"oops","weekly":-5,"avatar":"https://invalid.test/a.jpg"}');
  assert.equal(p.nickname,'本地用户');
  assert.equal(p.plan,'Plus');
  assert.equal(p.weekly,0);
  assert.equal(p.avatar,'');
  assert.ok(Number.isFinite(p.five));
});
test('display amounts preserve zeroes, accept formatted input and constrain percentages',()=>{
  assert.equal(limit('0%'),0);
  assert.equal(limit('２０％'),20);
  assert.equal(limit(101),100);
  assert.equal(limit(-1),0);
  assert.equal(limit('',87),87);
  assert.equal(credits('1，222,333.80'),1222333.8);
  assert.equal(credits('0'),0);
  assert.equal(credits('no',7),7);
});
test('account preferences and reset labels round-trip independent of the chat history',()=>{
  const values={nickname:'木瓜',plan:'Pro',five:0,weekly:100,credits:20.25,resetTime:'03:04',resetDate:'2027-01-05',avatar:'data:image/webp;base64,QUJD'};
  const stored=loadProfile(JSON.stringify(values));
  for(const k of Object.keys(values))assert.equal(stored[k],values[k]);
  assert.equal(resetLabel(stored.resetDate),'1月5日');
  assert.equal(resetLabel('2026-02-30'),'');
  assert.equal(resetLabel(''), '');
  assert.equal(loadProfile('{"resetTime":"35:10","resetDate":"2026-02-30"}').resetTime,'');
});
test('the title bar owns the sidebar toggle in Chat, Work and Codex, even in drawer mode',()=>{
  assert.equal(typeof navigationState,'function');
  for(const mode of ['chat','work','codex'])for(const drawer of [true,false]){
    assert.deepEqual(navigationState(mode,true,drawer),{top:true,expand:false,create:false});
    assert.deepEqual(navigationState(mode,false,drawer),{top:true,expand:false,create:true});
  }
});
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
test('ChatPPT keeps the previous WebView origin and profile folder',()=>{
  const src=f=>readFileSync(join(__dirname,'..',f),'utf8');
  for(const f of ['page.html','shell.js','settings.html','ui.js','desktop/ChatEngine.cs','desktop/Program.cs','desktop/MainWindow.cs','build.py']){
    assert.ok(src(f).includes('ChatPPT'),f);
    assert.ok(!src(f).includes('轻聊'),f);
  }
  assert.ok(src('desktop/MainWindow.cs').includes('pocket-chat.invalid'));
  assert.ok(src('desktop/Program.cs').includes('"PocketChat"'));
  assert.ok(src('page.html').includes('id="wordmark">ChatGPT</strong>'));
  assert.ok(src('shell.js').includes("code?'Codex':'ChatGPT'"));
  assert.ok(src('shell.js').includes('询问 ChatGPT'));
  assert.ok(src('shell.js').includes('今天想聊点什么？'));
});
test('both sidebars share the new order, only Codex shows code review',()=>{
  const html=readFileSync(join(__dirname,'..','page.html'),'utf8');
  const nav=html.split('<nav id="navigation">')[1].split('</nav>')[0];
  const ids=[...nav.matchAll(/<button id="([^"]+)"/g)].map(x=>x[1]).filter(id=>!['chats','scheduled','sites'].includes(id));
  assert.deepEqual(ids,['new','dot','library','code-review','plugins','finance','more-nav']);
  assert.deepEqual(ids.filter(id=>id!=='code-review'),['new','dot','library','plugins','finance','more-nav']);
  const shell=readFileSync(join(__dirname,'..','shell.js'),'utf8');
  assert.match(shell,/\$\('code-review'\)\.hidden=!code/);
  assert.doesNotMatch(shell,/\$\('finance'\)\.hidden=!chat/);
});
test('approval options are display preferences, with fixed local labels and fallback',()=>{
  const {approvalChoice,approvalOptions}=require('../account.js');
  assert.deepEqual(approvalOptions.map(x=>[x.id,x.label,x.description]),[
    ['ask','请求批准','编辑外部文件和使用互联网时始终询问'],
    ['guardian','帮我批准','仅对检测到的风险操作请求批准']
  ]);
  assert.equal(approvalChoice('ask').id,'ask');
  for(const bad of [null,undefined,'guardian','全局权限','fullAccess','<button>',{}])
    assert.equal(approvalChoice(bad).id,'guardian');
  assert.doesNotMatch(readFileSync(join(__dirname,'..','desktop','ChatEngine.cs'),'utf8'),/\bapprovalChoice\b|\bapprovalMode\b/);
});
test('desktop composer uses current approval wording, keeps permission hints and Codex voice',()=>{
  const {describe:describeButton}=require('../hints.js');
  const ui=readFileSync(join(__dirname,'..','ui.js'),'utf8');
  const shell=readFileSync(join(__dirname,'..','shell.js'),'utf8');
  assert.match(shell,/应如何批准 ChatGPT 操作？/);
  assert.match(shell,/了解更多/);
  assert.match(shell,/menuitemradio/);
  assert.doesNotMatch(shell,/权限显示 · 不执行系统操作/);
  assert.match(ui,/!db\.busy&&!box\.value\.trim\(\)/);
  assert.equal(describeButton('code-review',{expanded:true}),null);
  assert.deepEqual(describeButton('code-review',{expanded:false}),['代码审查']);
  assert.deepEqual(describeButton('permission',{}),['更改权限']);
  assert.deepEqual(describeButton('send',{mode:'codex',voice:true}),['开始语音']);
});
test('meter shows the plan family and values without using a sample percentage',()=>{
  const html=readFileSync(join(__dirname,'..','settings.html'),'utf8').split('id="usage-menu">')[1].split('</template>')[0];
  for(const expected of ['额度来源：你的','data-plan-family','套餐','5 小时限额','每周限额','剩余 ','data-left="weekly"','额度：','data-credits','管理用量'])assert.ok(html.includes(expected),expected);
  assert.doesNotMatch(html,/89%|96%|Pro 500|data-reset|Usage source|Weekly limit|5-hour limit| credits| left/);
});
test('account footer hides the tier and the account popup leaves quota controls to the ring',()=>{
  const source=file=>readFileSync(join(__dirname,'..',file),'utf8');
  const footer=source('page.html').split('<div class="profile">')[1].split('</aside>')[0];
  assert.doesNotMatch(footer,/data-plan|Plus|Pro 500/);
  for(const id of ['prefs','meter','skydive'])assert.ok(footer.includes('id="'+id+'"'));
  assert.ok(!footer.includes('id="download"'));
  const menu=source('settings.html').split('<template id="account-menu">')[1].split('</template>')[0];
  assert.match(menu,/data-plan-family/);
  assert.doesNotMatch(menu,/quota-rows|data-plan>|用量与账单/);
  assert.deepEqual([...menu.matchAll(/<button id="([^"]+)"/g)].map(m=>m[1]),
    ['account-summary','buddy-toggle','invite','personalize','edit-profile','open-settings','menu-help','logout']);
});

test('settings controls never shadow a chat action or another static control',()=>{
  const src=['page.html','settings.html'].map(name=>readFileSync(join(__dirname,'..',name),'utf8')).join('\n');
  const ids=[...src.matchAll(/\sid="([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(ids.filter((key,i)=>ids.indexOf(key)!==i),[]);
});
