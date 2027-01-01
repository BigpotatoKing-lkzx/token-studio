'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const src=name=>readFileSync(join(__dirname,'..',name),'utf8');
const {loadProfile,PlusQuota}=require('../account.js');
const {describe}=require('../hints.js');
const sample={plan:'Plus',five:94,weekly:26,pro:false};
test('Plus upper and lower arcs are independent, including empty and full',()=>{
  assert.deepEqual(PlusQuota.arc(94),{dash:'94 100',visible:true});
  assert.deepEqual(PlusQuota.arc(0),{dash:'0 100',visible:false});
  assert.deepEqual(PlusQuota.arc(102),{dash:'100 100',visible:true});
  assert.equal(PlusQuota.arc('26.4%').dash,'26.4 100');
  const html=src('page.html');
  for(const id of ['arc-five','arc-weekly'])assert.ok(html.includes('id="'+id+'"'));
  assert.match(html,/pathLength="100"/);
});
test('Plus hover follows the segment, keyboard reads both, Pro stays weekly',()=>{
  assert.equal(PlusQuota.segment(0.23),'five');
  assert.equal(PlusQuota.segment(0.75),'weekly');
  assert.deepEqual(describe('meter',{...sample,segment:'five'}),['5 小时 · 剩余 94%']);
  assert.deepEqual(describe('meter',{...sample,segment:'weekly'}),['每周 · 剩余 26%']);
  assert.deepEqual(describe('meter',sample),['5 小时 · 剩余 94%\n每周 · 剩余 26%']);
  assert.deepEqual(describe('meter',{...sample,pro:true,segment:'five'}),['每周 · 剩余 26%']);
});
test('Plus popup matches 2x original placement and can fall back above in a narrow window',()=>{
  const rect={left:124,top:582,right:160,bottom:618,width:36};
  const wide=PlusQuota.place(rect,261,187,850,660);
  assert.deepEqual(wide,{left:164,top:431,side:'right'});
  const narrow=PlusQuota.place(rect,261,187,320,660);
  assert.equal(narrow.side,'top');
  assert.ok(narrow.left>=8&&narrow.left+261<=312&&narrow.top+187<582);
});
test('the download control opens only the verified GitHub project, independent of profile data',()=>{
  const url='https://github.com/BigpotatoKing-lkzx/token-studio';
  const desktop=src('desktop/MainWindow.cs'),ui=src('settings.js');
  assert.ok(desktop.includes('const string ProjectUrl = "'+url+'"'));
  assert.match(desktop,/theme == "open-project"/);
  assert.match(desktop,/ProcessStartInfo\(ProjectUrl\)/);
  assert.ok(ui.includes(url));
  assert.match(ui,/bridge\.postMessage\('open-project'\)/);
  assert.doesNotMatch(ui,/['"]download['"]\)\.onclick=.*openSettings\('about'\)/);
  assert.match(describe('download',{})[0],/GitHub/);
});
const hour=3600000,now=Date.UTC(2026,11,31,22,57);
const auto={...loadProfile(null),plan:'Plus',autoQuota:true,five:100,weekly:100,fiveCost:1,weeklyCost:.1};
test('manual is the default and migration is non-destructive',()=>{
  const p=loadProfile('{"plan":"Plus","five":94,"weekly":26,"resetTime":"18:02","resetDate":"2027-01-01"}');
  assert.equal(p.autoQuota,false);
  assert.deepEqual(PlusQuota.charge(p,now),{});
  assert.deepEqual(PlusQuota.refresh(p,now+120*hour),{});
  assert.equal(p.resetTime,'18:02');assert.equal(p.resetDate,'2027-01-01');
  assert.equal(PlusQuota.blocked({...p,five:0},'codex','中'),'');
  assert.equal(PlusQuota.active({...auto,plan:'Pro 500'}),false);
});
test('first completed charge starts both windows, later requests do not extend either',()=>{
  const first={...auto,...PlusQuota.charge(auto,now)};
  assert.deepEqual([first.five,first.weekly,first.fiveUntil,first.weeklyUntil],[99,99.9,now+5*hour,now+168*hour]);
  const second={...first,...PlusQuota.charge(first,now+hour)};
  assert.deepEqual([second.five,second.weekly,second.fiveUntil,second.weeklyUntil],[98,99.8,first.fiveUntil,first.weeklyUntil]);
  const stored=loadProfile(JSON.stringify(second));
  for(const k of ['five','weekly','autoQuota','fiveCost','weeklyCost','fiveUntil','weeklyUntil'])assert.equal(stored[k],second[k]);
  assert.deepEqual(PlusQuota.refresh(stored,now+5*hour-1),{});
  const next={...stored,...PlusQuota.refresh(stored,now+5*hour)};
  assert.deepEqual([next.five,next.weekly,next.fiveUntil,next.weeklyUntil],[100,99.8,0,first.weeklyUntil]);
  const a={...next,...PlusQuota.charge(next,now+6*hour)};
  assert.equal(a.fiveUntil,now+11*hour);assert.equal(a.weeklyUntil,first.weeklyUntil);
});
test('weekly expiry cannot refill the shorter window, including across restart',()=>{
  const p={...auto,five:9,weekly:0,fiveUntil:now+hour,weeklyUntil:now};
  assert.deepEqual(PlusQuota.refresh(p,now),{weekly:100,weeklyUntil:0});
  assert.deepEqual(PlusQuota.refresh(p,now+hour),{weekly:100,weeklyUntil:0,five:100,fiveUntil:0});
  assert.deepEqual(PlusQuota.refresh({...p,plan:'Pro 200'},now+hour),{});
});
test('either exhausted window stops only metered requests, never Instant text',()=>{
  for(const [kind,caption] of [['five','5 小时'],['weekly','每周']]){
    const p={...auto,[kind]:0};
    assert.equal(PlusQuota.blocked(p,'chat','即时'),'');
    assert.equal(PlusQuota.blocked(p,'chat','中'),caption);
    assert.equal(PlusQuota.blocked(p,'codex','中'),caption);
    assert.deepEqual(PlusQuota.charge(p,now),{});
  }
  assert.equal(PlusQuota.metered(auto,'chat','即时'),false);
  assert.equal(PlusQuota.metered(auto,'codex','中'),true);
  const value=PlusQuota.charge({...auto,five:.5,weekly:.8,weeklyCost:5},now);
  assert.equal(value.five,0);assert.equal(value.weekly,0);
});
test('turning on simulated use keeps partial amounts, restart a window when edited to full',()=>{
  const p={...auto,autoQuota:false,five:0,weekly:47};
  const patch=PlusQuota.edit(p,{autoQuota:true},now);
  assert.deepEqual(patch,{autoQuota:true,fiveUntil:now+5*hour,weeklyUntil:now+168*hour});
  const enabled={...p,...patch};
  assert.deepEqual(PlusQuota.edit(enabled,{five:100},now+hour),{five:100,fiveUntil:0});
  assert.deepEqual(PlusQuota.edit(enabled,{autoQuota:false},now+hour),{autoQuota:false,fiveUntil:0,weeklyUntil:0});
  assert.deepEqual(PlusQuota.edit(enabled,{five:1},now+hour),{five:1});
});
test('automatic demo costs, decimal percentages, time display and invalid timestamps',()=>{
  const p=loadProfile(JSON.stringify({autoQuota:1,fiveCost:-4,weeklyCost:150,fiveUntil:1e19,weeklyUntil:'tomorrow'}));
  assert.deepEqual([p.autoQuota,p.fiveCost,p.weeklyCost,p.fiveUntil,p.weeklyUntil],[false,.1,100,0,0]);
  assert.equal(PlusQuota.remaining(now+5*hour,now),'5 小时 0 分钟后重置');
  assert.equal(PlusQuota.remaining(now+168*hour,now),'7 天 0 小时后重置');
  assert.equal(PlusQuota.remaining(0,now),'下一次计量时开始');
  assert.equal(PlusQuota.remaining(now+1,now),'1 分钟后重置');
});
test('manual weekly time is independent of five-hour time, round-trips and updates without changing remaining usage',()=>{
  const date=new Date(2027,0,1,8,30);
  const p=loadProfile(JSON.stringify({plan:'Pro 500',weekly:96,resetDate:'2027-01-08',weeklyResetTime:'06:30',resetTime:'10:05'}));
  const copy=loadProfile(JSON.stringify(p));
  assert.equal(copy.weeklyResetTime,'06:30');
  assert.equal(PlusQuota.hint(copy,'weekly',date.getTime()),'6 天 22 小时后重置');
  assert.equal(PlusQuota.hint(copy,'weekly',new Date(2027,0,7,23,40).getTime()),'6 小时 50 分钟后重置');
  assert.equal(PlusQuota.hint(copy,'weekly',new Date(2027,0,8,6,29,59).getTime()),'1 分钟后重置');
  assert.equal(PlusQuota.hint(copy,'weekly',new Date(2027,0,8,6,30).getTime()),'7 天 0 小时后重置');
  assert.equal(copy.weekly,96);assert.equal(copy.resetTime,'10:05');
});
test('manual deadlines survive old data, expired dates, midnight and a new year',()=>{
  const local=(m,d,h,n)=>new Date(2027,m,d,h,n).getTime();
  const p=loadProfile('{"resetDate":"2026-12-31","resetTime":"01:05","weekly":0}');
  assert.equal(p.weeklyResetTime,'00:00');
  assert.equal(PlusQuota.hint(p,'weekly',local(0,6,23,55)),'5 分钟后重置');
  assert.equal(PlusQuota.hint(p,'five',local(0,6,23,55)),'1 小时 10 分钟后重置');
  assert.equal(PlusQuota.hint(p,'credits',local(0,6,23,55)),'');
  const invalid=loadProfile('{"resetDate":"2027-01-01","weeklyResetTime":"29:43","resetTime":""}');
  assert.equal(invalid.weeklyResetTime,'');
  assert.equal(PlusQuota.hint(invalid,'weekly',local(0,6,23,55)),'尚未设置每周重置时间');
  assert.equal(PlusQuota.hint(invalid,'five',local(0,6,23,55)),'尚未设置 5 小时重置时间');
  assert.equal(PlusQuota.hint({...p,resetDate:''},'weekly',local(0,6,23,55)),'尚未设置每周重置时间');
});
test('automatic Plus tips use the actual independent deadlines, never a stale manual timestamp',()=>{
  const start=new Date(2027,0,2,0,0).getTime();
  const p={plan:'Plus',autoQuota:true,weeklyUntil:start+166*hour,fiveUntil:start+125*60000};
  assert.equal(PlusQuota.hint(p,'weekly',start),'6 天 22 小时后重置');
  assert.equal(PlusQuota.hint(p,'five',start),'2 小时 5 分钟后重置');
  assert.equal(PlusQuota.hint({...p,weeklyUntil:0},'weekly',start),'下一次计量时开始');
  assert.equal(PlusQuota.hint({...p,weeklyUntil:start},'weekly',start),'下一次计量时开始');
  assert.equal(PlusQuota.hint(p,'credits',start),'');
});
test('a focused quota field cannot roll back an automatic refill when it loses focus',()=>{
  const {runInNewContext}=require('node:vm');
  const {limit,credits}=require('../account.js');
  const ui=src('settings.js');
  const refresh=ui.slice(ui.indexOf('function refreshQuota()'),ui.indexOf('function quotaPermit('));
  const handlers=ui.slice(ui.indexOf("for(const field of ['five','weekly','credits','fiveCost','weeklyCost'])"),ui.indexOf("for(const field of ['resetTime','resetDate'"));
  for(const field of ['five','weekly']){
    const person={...auto,[field]:24,[field+'Until']:now};
    const input={id:field,value:'24',selectionStart:0,selectionEnd:2,select(){this.selected=true;}};
    const editProfile=patch=>{Object.assign(person,PlusQuota.edit(person,patch,now));return true;};
    const scope={person,PlusQuota,editProfile,limit,credits,document:{activeElement:input},
      $:id=>id===field?input:{},Date:{now:()=>now}};
    runInNewContext(refresh+handlers+'\nrefreshQuota();',scope);
    assert.equal(String(input.value),'100');
    assert.equal(input.selected,true);
    input.value=String(input.value);input.onblur();
    assert.equal(person[field],100);
    assert.equal(person[field+'Until'],0);
  }
});
