const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
function load() {
  const source = p => readFileSync(join(__dirname,p),'utf8');
  return runInNewContext(source('../src/model.js')+'\n'+source('../src/data.js')+'\nUsage');
}
const sum = (rows, k) => rows.reduce((s, r) => s+r[k],0);
test('the compact profile keeps the default five statistics and omits an unspecified duration',()=>{
  const u=load(),raw=u.example();
  function metrics(minutes,codex='123456789',peak='11111111'){
    const p=u.parse({...raw,minutes,codex,peak});
    return u.metrics(u.profile(p),p.minutes);
  }
  const rows=metrics('244');
  assert.equal(rows.length,5);
  assert.equal(rows[0][0],'1.2亿');
  assert.equal(rows[1][0],'1111.1万');
  assert.equal(rows[1].slice(1).join(''),'Token 用量峰值');
  assert.equal(rows[2][0].join(' '),'4 小时 4 分');
  assert.equal(metrics('45')[2][0].join(' '),'45 分钟');
  assert.equal(metrics('1510')[2][0].join(' '),'1 天 1 小时');
  assert.equal(metrics('1440')[2][0].join(' '),'1 天');
  for(const duration of ['','0'])assert.equal(metrics(duration).length,4);
  assert.equal(metrics('10','0','0').length,4);
});
test('optional chats preserve old settings and add up across daily, weekly and cumulative views',()=>{
  const u=load(),legacy=u.example();
  delete legacy.chats;delete legacy.avatarShape;
  const p=u.parse(u.migrate(legacy)),previous=u.profile(p);
  assert.equal(p.avatarShape,'circle');
  assert.equal(previous.chats,null);
  for(const codex of [legacy.codex,'0']){
    const q=u.parse(u.migrate({...legacy,codex,peak:codex==='0'?'0':legacy.peak,chats:'107',avatarShape:'flower'}));
    assert.equal(q.avatarShape,'flower');
    const next=u.profile(q);
    if(q.codex)assert.deepEqual(next.values,previous.values);
    assert.equal(next.chats.reduce((a,b)=>a+b),107);
    const activity={from:q.from,values:next.chats};
    assert.equal(sum(u.activityWindow(activity,q.end,'daily').cells,'value'),107);
    assert.equal(sum(u.activityColumns(activity,q.end,'weekly').weeks,'value'),107);
    assert.equal(u.activityColumns(activity,q.end,'cumulative').weeks.at(-1).value,107);
  }
  assert.throws(()=>u.parse({...u.example(),chats:'-1'}));
});
test('an existing saved bill keeps every daily and hourly account total when services are added',()=>{
  const u=load(),stored={...u.example(),tokens:'22222222222',requests:'97003',spend:'135.70',billMatch:'manual',billSeed:'112'};
  delete stored.billPattern;
  const p=u.parse(u.migrate(stored)),month=u.billing(p);
  const hours=month.days.flatMap(d=>u.billing(p,1,d.date).days);
  const keys=['flash','toolSearch','serverSearch','cacheHit','cacheMiss','output','cents'];
  const digest=rows=>require('node:crypto').createHash('sha256').update(JSON.stringify(rows.map(r=>keys.map(k=>r[k])))).digest('hex');
  // Account-level fingerprints from the previous portable release for this saved configuration.
  assert.equal(digest(month.days),'048ab38c66dc05fb349bd7406bcc01b6f16646804b2aec574a7623e6b2873951');
  assert.equal(digest(hours),'b1d73b5c3a692cc130366f0fc3fc751a3c13c0d60765a5d0cee423eb1c05781b');
  for(const service of ['flash','toolSearch','serverSearch']){
    assert.ok(month.byService[service].tokens>0);
    assert.equal(month.byService[service].tokens,hours.reduce((n,h)=>n+h.byService[service].tokens,0));
  }
});
test('the reference tooltip on Nov 14 has exactly five cents of tool search and 21 cents of Flash',()=>{
  const u=load(),p=u.parse(u.example()),month=u.billing(p);
  const day=month.days.find(d=>d.date==='2026-11-14');
  assert.deepEqual([day.cents,day.toolFee,day.flashFee,day.serverFee],[26,5,21,0]);
  assert.ok(day.toolSearch>0);
  assert.equal(month.cents,2559);
  const hours=u.billing(p,1,day.date).days;
  assert.deepEqual(['cents','toolFee','flashFee','serverFee'].map(k=>sum(hours,k)),[26,5,21,0]);
});
test('each service owns its tokens, cache parts and cost across views and billing seeds',()=>{
  const u=load(),services=['flash','toolSearch','serverSearch'],fees=['flashFee','toolFee','serverFee'];
  const parts=['cacheHit','cacheMiss','output','tokens'];
  for(const options of [{},{billMatch:'tokens',tokens:'1000000000',billSeed:'42'},
      {billMatch:'manual',tokens:'1万亿',requests:'9800',spend:'986.72',billSeed:'314'}]){
    const p=u.parse({...u.example(),...options}),month=u.billing(p);
    assert.ok(month.byService,'missing service attribution');
    assert.ok(services.every(s=>month.byService[s].tokens>0),'all three services are active');
    assert.ok(fees.every(key=>month[key]>0),'all three services have fees');
    for(const count of [7,14,30]){
      const bill=u.billing(p,count);
      for(const s of services)for(const k of parts)
        assert.equal(bill.byService[s][k],bill.days.reduce((n,d)=>n+d.byService[s][k],0));
    }
    for(const day of month.days){
      const hours=u.billing(p,1,day.date).days;
      for(const s of services)for(const k of parts)
        assert.equal(day.byService[s][k],hours.reduce((n,h)=>n+h.byService[s][k],0),day.date+' '+s+' '+k);
      for(const key of fees)assert.equal(day[key],sum(hours,key));
      for(const row of [day,...hours]){
        for(const k of parts)assert.equal(row[k],services.reduce((n,s)=>n+row.byService[s][k],0));
        assert.equal(row.cents,fees.reduce((n,k)=>n+row[k],0));
        for(const s of services){
          const usage=row.byService[s];
          assert.equal(usage.tokens,usage.cacheHit+usage.cacheMiss+usage.output);
          assert.ok(usage.tokens===0||row[s]>0,s+' used tokens without calls');
        }
      }
    }
  }
});
test('a saved activity period has the chosen exact total and peak, with repeatable days and real streaks',()=>{
  const u=load();
  for(const [start,end,total,peak] of [
    ['2024-02-29','2024-02-29',7,7],['2024-02-28','2024-03-01',0,0],
    ['2025-12-30','2026-01-02',10,3],['2026-01-01','2026-12-31',1e12,10000000003],
    ['2025-12-01','2026-02-04',1,1],['2025-12-30','2026-01-02',12,3]
  ]){
    for(const seed of ['17','229','4294967295']){
      const input={...u.example(),start,end,codex:String(total),peak:String(peak),seed};
      const p=u.parse(input),s=u.profile(p),days=s.history;
      assert.equal(days[0].date,start);assert.equal(days.at(-1).date,end);
      assert.equal(days.length,(Date.parse(end)-Date.parse(start))/86400000+1);
      assert.equal(sum(days,'tokens'),total);assert.equal(Math.max(...days.map(d=>d.tokens)),peak);
      let streak=0,longest=0;
      for(const d of days){assert.ok(Number.isSafeInteger(d.tokens)&&d.tokens>=0);streak=d.tokens?streak+1:0;longest=Math.max(longest,streak);}
      assert.deepEqual([s.peak,s.current,s.longest],[peak,streak,longest]);
      assert.deepEqual(s.history,u.profile(u.parse(JSON.parse(JSON.stringify(input)))).history);
      for(const year of new Set([start.slice(0,4),end.slice(0,4)])){
        const c=u.calendar(s,end,'cumulative',year),date=year===end.slice(0,4)?end:year+'-12-31';
        assert.equal(c.find(d=>d.date===date).value,sum(days.filter(d=>d.date<=date),'tokens'));
      }
    }
  }
  const input={...u.example(),start:'2026-08-01',end:'2026-09-30',codex:'10亿',peak:'1亿'};
  assert.notDeepEqual(u.profile(u.parse({...input,seed:'120'})).history,u.profile(u.parse({...input,seed:'121'})).history);
});
test('rejects impossible peaks, backward dates and invalid starts at the editable field',()=>{
  const u=load(),input={...u.example(),start:'2026-12-01',end:'2026-12-03',codex:'10',peak:'4'};
  for(const [changes,key] of [[{peak:'3'},'peak'],[{peak:'11'},'peak'],[{peak:'0'},'peak'],
    [{start:'2026-02-30'},'start'],[{start:'2026-12-04'},'start'],[{codex:'0',peak:'1'},'peak']]){
    assert.throws(()=>u.parse({...input,...changes}),e=>e.field===key);
  }
});
test('choosing a new distribution swaps even a single token between two possible days',()=>{
  const u=load(),raw={...u.example(),codex:'1',peak:'1',start:'2026-02-01',end:'2026-02-02',seed:'0'};
  let before=u.profile(u.parse(raw));
  for(const entropy of [0,1,23,4294967295]){
    raw.seed=String(u.reshuffleSeed(before,entropy));
    const after=u.profile(u.parse(raw));
    assert.notDeepEqual(after.history,before.history);
    assert.equal(after.total,1);before=after;
  }
  const forced=u.profile(u.parse({...raw,codex:'2'}));
  assert.equal(u.reshuffleSeed(forced,123),123);
});
test('migrates saved v2 totals, cutoff, heatmap and separate palette before editing',()=>{
  const u=load(),old={name:'旧用户',end:'2025-02-28',codex:'101.8亿',tokens:'77'};
  const raw=u.migrate(old,'rose'),p=u.parse(raw),s=u.profile(p);
  assert.deepEqual([p.name,p.start,p.end,p.billEnd,raw.theme,raw.appearance],['旧用户','2025-01-11','2025-02-28','2025-02-28','rose','dark']);
  assert.deepEqual([s.peak,s.current,s.longest,u.billing(p).tokens],[920000000,11,18,77]);
});
test('legacy profiles default to Writing Style and local plugin choices are ordered and optional',()=>{
  const u=load(),old=u.migrate({name:'我的旧资料',codex:'9亿',end:'2026-12-06'});
  delete old.plugins;
  const oldProfile=u.parse(old);
  assert.equal(oldProfile.name,'我的旧资料');assert.equal(oldProfile.codex,900000000);
  assert.deepEqual(Array.from(oldProfile.plugins),['writing-style']);
  assert.deepEqual(Array.from(u.parse({...old,plugins:['pdf','unknown','documents','pdf']}).plugins),['documents','pdf']);
  assert.deepEqual(Array.from(u.parse({...old,plugins:[]}).plugins),[]);
});
test('the two reference pages have separate defaults and actual derived profile records',()=>{
  const u=load(), p=u.parse(u.example()), d=u.profile(p), b=u.billing(p);
  assert.equal(d.total,10180000000);assert.equal(d.peak,920000000);
  assert.equal(d.longest,18);assert.equal(d.current,11);assert.equal(p.minutes,244);
  assert.equal(b.tokens,308746179);assert.equal(b.cents,2559);assert.equal(b.requests,1780);assert.equal(b.flash,1555);assert.equal(p.balance,1680);
  assert.equal(d.history.find(day=>day.date==='2026-11-10').tokens,280000000);
  const sample=b.days.find(day=>day.date==='2026-11-10');
  assert.deepEqual([sample.cents,sample.serverFee,sample.flashFee],[812,36,776]);
  assert.deepEqual([b.toolSearch,b.serverSearch],[23,202]);
  assert.equal(sum(b.days,'tokens'),b.tokens);assert.equal(sum(d.history,'tokens'),d.total);
});
test('edited numbers, cents and model requests reconcile in every available window',()=>{
  const u=load();
  for(const value of ['0','1','8亿','1万亿']){
    const p=u.parse({...u.example(),codex:value,peak:value,tokens:value,spend:'1234.56',requests:'2,323',start:'2024-02-01',end:'2024-03-01',billEnd:'2024-03-01'});
    const d=u.profile(p);
    assert.equal(sum(d.history,'tokens'),p.codex);
    assert.equal(d.peak,Math.max(...d.history.map(x=>x.tokens)));
    for(const count of [7,14,30]){
      const b=u.billing(p,count);
      assert.equal(b.days.length,count);assert.equal(b.days.at(-2).date,'2024-02-29');
      for(const k of ['tokens','requests','cents','flash','toolSearch','serverSearch'])assert.equal(b[k],sum(b.days,k));
      assert.ok(b.days.every(x=>x.flash+x.toolSearch+x.serverSearch===x.requests&&x.flashFee+x.toolFee+x.serverFee===x.cents));
      if(count===30){assert.equal(b.tokens,p.tokens);assert.equal(b.cents,123456);assert.equal(b.requests,2323);}
    }
  }
});
test('the fee breakdown scales in cents and survives zero totals',()=>{
  const u=load();
  for(const [spend,requests,expected] of [['51.18','3560',[1624,72,1552]],['0','0',[0,0,0]],['25.59','1',[812,0,812]]]){
    const b=u.billing(u.parse({...u.example(),spend,requests}));
    const day=b.days.find(d=>d.date==='2026-11-10');
    assert.deepEqual([day.cents,day.serverFee,day.flashFee],expected);
    assert.equal(b.flash+b.toolSearch+b.serverSearch,Number(requests));
    assert.ok(b.days.every(d=>d.flash>=0&&d.toolSearch>=0&&d.serverSearch>=0));
  }
});
test('daily Token parts and hourly usage add back to the selected day for every service',()=>{
  const u=load();
  for(const [tokens,requests,spend] of [['310470956','1780','25.59'],['1','1','0.01'],['0','0','0'],['1万亿','1000000000000','999999999999.99']]){
    const p=u.parse({...u.example(),tokens,requests,spend}),month=u.billing(p,30);
    for(const day of month.days){
      assert.equal(day.cacheHit+day.cacheMiss+day.output,day.tokens);
      const single=u.billing(p,1,day.date);
      assert.equal(single.start,day.date);assert.equal(single.end,day.date);
      assert.deepEqual(Array.from(single.days,h=>h.hour),Array.from({length:24},(_,i)=>i));
      for(const field of ['tokens','cacheHit','cacheMiss','output','requests','flash','toolSearch','serverSearch','cents','flashFee','toolFee','serverFee']){
        assert.equal(sum(single.days,field),day[field],day.date+' '+field);
      }
      for(const hour of single.days){
        assert.equal(hour.date,day.date);
        assert.equal(hour.flash+hour.toolSearch+hour.serverSearch,hour.requests);
        assert.equal(hour.cacheHit+hour.cacheMiss+hour.output,hour.tokens);
        assert.equal(hour.toolFee+hour.serverFee+hour.flashFee,hour.cents);
      }
    }
  }
  const p=u.parse({...u.example(),tokens:'310470956',requests:'1832'});
  const peak=u.billing(p).days.find(d=>d.date==='2026-11-10');
  assert.deepEqual([peak.flash,peak.tokens,peak.cacheHit,peak.cacheMiss,peak.output],[401,100564827,99187840,1012120,364867]);
  const single=u.billing(u.parse(u.example()),1,'2026-11-10');
  assert.deepEqual([single.serverSearch,single.days[4].serverSearch],[72,45]);
  assert.throws(()=>u.billing(p,1,'2026-09-01'));
  assert.deepEqual([u.ceiling(401,true),u.ceiling(100564827,true),u.ceiling(45,true)],[500,120000000,60]);
});
test('activity calendar includes leap day and January history without inventing future activity',()=>{
  const u=load(), p=u.parse({...u.example(),start:'2023-12-01',end:'2024-01-08'}), d=u.profile(p);
  for(const mode of ['daily','weekly','cumulative']){
    const c=u.calendar(d,p.end,mode);
    assert.equal(c.filter(x=>x.inYear).length,366);
    assert.ok(c.some(x=>x.date==='2024-02-29'));
    assert.ok(c.filter(x=>x.date>p.end).every(x=>x.value===0));
    if(mode==='cumulative')assert.equal(c.find(x=>x.date===p.end).value,p.codex);
  }
});
test('activity view uses 52 Sunday-first columns and preserves dated values across the year boundary',()=>{
  const u=load(),p=u.parse({...u.example(),start:'2025-12-01',end:'2026-12-06'}),stats=u.profile(p);
  const view=u.activityWindow(stats,p.end,'daily');
  assert.equal(view.cells.length,52*7);
  assert.equal(view.cells[0].date,'2025-12-14');
  assert.equal(view.cells[51*7].date,p.end);
  assert.equal(view.cells.filter(c=>c.inYear&&c.date>p.end).length,0);
  assert.equal(view.months.join(','),'1,2,3,4,5,6,7,8,9,10,11,12');
  assert.equal(view.cells.find(c=>c.date==='2025-12-25').value,stats.values[24]);
  const weekly=u.activityWindow(stats,p.end,'weekly').cells.at(-7);
  assert.equal(weekly.weekStart,'2026-11-30');
  assert.equal(weekly.weekEnd,p.end);
  const history=u.activityWindow(stats,p.end,'daily','2025');
  assert.equal(history.cells.filter(c=>c.inYear).length,365);
  const leap=u.activityWindow(stats,'2024-03-01','daily','2024');
  assert.ok(leap.cells.some(c=>c.inYear&&c.date==='2024-02-29'));
  assert.equal(u.activityWindow(stats,'2026-03-07','daily').months.join(','),'4,5,6,7,8,9,10,11,12,1,2,3');
});
test('single-color activity columns aggregate each week, carry lifetime totals, and use seven height steps',()=>{
  const u=load(),day=86400000,from=Date.UTC(2026,10,1),values=[10,0,0,0,0,0,0,7,7,0,0,0,0,0,14,2];
  const stats={from,values},end='2026-11-16';
  const weekly=u.activityColumns(stats,end,'weekly'),cumulative=u.activityColumns(stats,end,'cumulative');
  assert.equal(weekly.weeks.length,52);
  assert.equal(cumulative.weeks.length,52);
  const weeks=weekly.weeks.slice(-4);
  assert.deepEqual(Array.from(weeks,w=>[w.start,w.end,w.value,w.height]),[
    ['2026-10-26','2026-11-01',10,4],['2026-11-02','2026-11-08',7,3],
    ['2026-11-09','2026-11-15',21,7],['2026-11-16','2026-11-16',2,1]
  ]);
  assert.deepEqual(Array.from(cumulative.weeks.slice(-3),w=>[w.start,w.value,w.height]),[
    ['2026-11-01',10,2],['2026-11-08',24,5],['2026-11-15',40,7]
  ]);
  const historic={from:Date.UTC(2023,11,31),values:new Array(370).fill(1)};
  const yr=u.activityColumns(historic,'2025-01-03','weekly','2024');
  assert.equal(yr.weeks.reduce((s,w)=>s+w.value,0),366);
  const total=u.activityColumns(historic,'2024-01-07','cumulative','2024');
  assert.equal(total.weeks.filter(w=>w.available).at(-1).value,8);
  assert.ok(total.weeks.filter(w=>!w.available).every(w=>!w.value&&!w.height));
  const older={from:from-400*day,values:new Array(401).fill(1)};
  assert.equal(u.activityColumns(older,end,'cumulative').weeks.at(-1).value,401);
  assert.ok(u.activityColumns({from,values:[]},end,'weekly').weeks.every(w=>w.height===0));
});
test('validates ranges and rejects invalid input without affecting the other account',()=>{
  const u=load(), raw=u.example();
  for(const invalid of [{end:'2026-02-30'},{codex:'-1'},{tokens:'1.1'},{requests:'1,2'},{spend:'2.005'},{balance:'-2'}])assert.throws(()=>u.parse({...raw,...invalid}));
  const p=u.parse({...raw,tokens:'1,000',spend:'0.01',requests:'0'});
  assert.equal(u.profile(p).total,10180000000);assert.equal(u.billing(p).tokens,1000);
});
test('profile surfaces preserve earlier profiles and keep the native default for a fresh installation',()=>{
  const u=load();
  assert.equal(u.migrate(null).profileSurface,'native');
  const saved=u.example();
  delete saved.profileSurface;
  assert.equal(u.migrate(saved).profileSurface,'warm');
  for(const surface of ['native','warm']){
    const draft={...saved,profileSurface:surface};
    assert.equal(u.parse(u.migrate(draft)).profileSurface,surface);
  }
});
test('profile themes default to blue, remember supported choices, and recover from stale options',()=>{
  const u=load();
  for(const id of ['blue','orange','green','purple','rose'])assert.equal(u.theme(id),id);
  for(const v of [undefined,'','invalid','toString'])assert.equal(u.theme(v),'blue');
});
test('balance alert is optional and uses integer cents',()=>{
  const u=load();
  assert.equal(u.parse(u.example()).alertAt,null);
  assert.equal(u.parse({...u.example(),alertAt:'20.01'}).alertAt,2001);
  assert.throws(()=>u.parse({...u.example(),alertAt:'0.001'}));
});

test('manual billing accepts pasted dashboard amounts, Chinese units and full-width input',()=>{
  const u=load();
  const raw={...u.example(),tokens:'１．２亿 个 Tokens',requests:'1.2 万次',spend:'￥１，２３４．５０ 元',balance:'0.5万元',alertAt:'¥.50'};
  const p=u.parse(raw),month=u.billing(p);
  assert.deepEqual([month.tokens,month.requests,month.cents,p.balance,p.alertAt],[120000000,12000,123450,500000,50]);
  for(const [key,value] of [['requests','1,23'],['spend','1,23.56'],['tokens','1.5 个 Token'],['balance','1.009元']]){
    assert.throws(()=>u.parse({...raw,[key]:value}),err=>err.field===key);
  }
});

test('automatic Flash estimates agree from any of the three editable starting values',()=>{
  const u=load(),raw={...u.example(),billWorkload:'chat'};
  for(const [driver,value] of [['tokens','100万'],['requests','250'],['spend','￥0.81']]){
    const p=u.parse({...raw,tokens:'',requests:'',spend:'',billMatch:driver,[driver]:value});
    const b=u.billing(p);
    assert.deepEqual([b.tokens,b.requests,b.cents],[1000000,250,81]);
    assert.deepEqual(['cacheHit','cacheMiss','output'].map(k=>sum(b.days,k)),[500000,400000,100000]);
    assert.equal(b.flashFee+b.toolFee+b.serverFee,81);
  }
  const harness=u.parse({...raw,billWorkload:'harness',billMatch:'requests',requests:'100'});
  assert.deepEqual([harness.tokens,harness.spend],[16000000,73]);
  assert.equal(u.parse(u.migrate({...raw,billMatch:'tokens'})).billMatch,'tokens');
  assert.equal(u.parse(u.migrate({...raw,billMatch:'obsolete'})).billMatch,'manual');
  for(const [key,value] of [['requests','250000001'],['spend','810000.01']]){
    assert.throws(()=>u.parse({...raw,billMatch:key,[key]:value}),err=>err.field===key);
  }
});

test('matched billing allocates usage only to actual model calls and reconciles each hour and day',()=>{
  const u=load();
  for(const tokens of ['0','1','160001','1500000','1万亿'])for(const billWorkload of ['chat','harness']){
    const p=u.parse({...u.example(),billMatch:'tokens',billWorkload,tokens});
    const month=u.billing(p);
    assert.equal(month.requests,p.tokens===0?0:Math.max(1,Math.round(p.tokens/(billWorkload==='chat'?4000:160000))));
    assert.equal(month.tokens,p.tokens);
    for(const day of month.days){
      const hours=u.billing(p,1,day.date).days;
      for(const key of ['tokens','requests','cents','flash','toolSearch','serverSearch','cacheHit','cacheMiss','output','flashFee','toolFee','serverFee']){
        assert.equal(sum(hours,key),day[key],day.date+' '+key);
      }
      for(const row of [day,...hours]){
        assert.ok(!row.tokens||row.requests>0,'Tokens require a service call');
        assert.ok(!row.cents||row.tokens>0,'Estimated cost requires tokens');
        assert.equal(row.cents,row.flashFee+row.toolFee+row.serverFee);
        const exact=(2*row.cacheHit+100*row.cacheMiss+400*row.output)/1e6;
        assert.ok(Math.abs(exact-row.cents)<2,'integer cent allocation');
      }
    }
  }
});

test('profile insights use the four reference values, keep saved edits and accept both percentage endpoints',()=>{
  const u=load(),legacy=u.migrate({name:'旧用户',start:'2026-10-19'}),p=u.parse(legacy);
  assert.deepEqual([p.fastPercent,p.reasoning,p.reasoningPercent,p.exploredSkills,p.skillUses],[4,'极高',50,32,262]);
  const raw={...legacy,fastPercent:'0',reasoning:'高',reasoningPercent:'100',exploredSkills:'0',skillUses:'26'};
  const saved=u.parse(u.migrate(JSON.parse(JSON.stringify(raw))));
  assert.deepEqual([saved.fastPercent,saved.reasoning,saved.reasoningPercent,saved.exploredSkills,saved.skillUses],[0,'高',100,0,26]);
  for(const [key,value] of Object.entries({fastPercent:'-1',reasoningPercent:'101',exploredSkills:'-3',skillUses:'2.5'})){
    assert.throws(()=>u.parse({...raw,[key]:value}),e=>e.field===key);
  }
});

test('upgrading enables live price edits without repricing a saved manual invoice on open',()=>{
  const u=load(),old={...u.example(),tokens:'1,234',spend:'40.25',requests:'9,999',billMatch:'manual'};
  delete old.billEditing;
  const upgraded=u.migrate(old);
  assert.equal(upgraded.billEditing,'auto');
  assert.deepEqual([u.billing(u.parse(upgraded)).cents,u.parse(upgraded).requests],[4025,9999]);
  assert.equal(u.migrate({...old,billEditing:'manual'}).billEditing,'manual');
});

test('a legacy Token-only edit updates both summary cards and keeps explicitly manual totals intact',()=>{
  const u=load();
  const old={...u.example(),tokens:'22,222,222,222'};
  delete old.billSeed;
  const updated=u.migrate(old);
  const month=u.billing(u.parse(updated));
  assert.deepEqual([month.tokens,month.cents,month.requests],[22222222222,1800000,5555556]);
  assert.notEqual(updated.billSeed,'sample');
  assert.deepEqual(u.billing(u.parse(u.migrate(old))),month);
  assert.deepEqual(u.billing(u.parse(u.migrate(JSON.parse(JSON.stringify(updated))))),month);
  for(const extra of [{billEditing:'manual'}, {requests:'900'}, {spend:'123.45'}]){
    const kept=u.parse(u.migrate({...old,...extra}));
    assert.equal(kept.billMatch,'manual');
    assert.equal(kept.requests,Number(extra.requests||1780));
    assert.equal(kept.spend,extra.spend?12345:2559);
  }
  const reference=u.example();delete reference.billSeed;
  assert.equal(u.migrate(reference).billSeed,'sample');
});

test('stored bill seeds vary the four plotted series and service counts while conserving the selected totals',()=>{
  const u=load();
  for(const billMatch of ['manual','tokens'])for(const billWorkload of ['chat','harness']){
    const raw={...u.example(),tokens:'22222222222',requests:'97003',spend:'135.70',billMatch,billWorkload};
    const ledger=seed=>u.billing(u.parse({...raw,billSeed:String(seed)}));
    const a=ledger(112),b=ledger(365);
    assert.deepEqual(ledger(112),a);
    assert.deepEqual([a.tokens,a.cents,a.requests],[b.tokens,b.cents,b.requests]);
    for(const key of ['flash','toolSearch','serverSearch']){
      assert.ok(a[key]>0 && b[key]>0,key);
      assert.notEqual(a[key],b[key],'service split changes: '+key);
    }
    for(const key of ['flash','tokens','toolSearch','serverSearch','cents']){
      assert.ok(a.days.some((row,i)=>row[key]!==b.days[i][key]),'new chart: '+key);
    }
    const active=rows=>rows.map((row,i)=>row.flash?i:-1).filter(i=>i>=0);
    assert.notDeepEqual(active(a.days),active(b.days),'peak locations and idle days vary');
    const p=u.parse({...raw,billSeed:'112'});
    for(const count of [7,14])assert.deepEqual(u.billing(p,count).days,a.days.slice(-count));
    for(const day of a.days){
      const hours=u.billing(p,1,day.date).days;
      assert.equal(hours.length,24);
      for(const key of ['cents','requests','tokens','flash','toolSearch','serverSearch','cacheHit','cacheMiss','output','flashFee','toolFee','serverFee'])
        assert.equal(sum(hours,key),day[key],day.date+' '+key);
      for(const row of [day,...hours]){
        assert.equal(row.flash+row.toolSearch+row.serverSearch,row.requests);
        assert.equal(row.cacheHit+row.cacheMiss+row.output,row.tokens);
        assert.equal(row.flashFee+row.toolFee+row.serverFee,row.cents);
      }
    }
  }
});

test('seeded ledgers support zero, single and maximum amounts including independent manual inputs',()=>{
  const u=load();
  for(const [tokens,requests,spend] of [['0','0','0'],['1','1','0.01'],['17','0','0.05'],['0','0','0.01'],['1万亿','1万亿','999999999999.99']]){
    const p=u.parse({...u.example(),billSeed:'0',tokens,requests,spend});
    const month=u.billing(p),keys=['tokens','requests','cents'];
    assert.deepEqual(keys.map(k=>month[k]),[p.tokens,p.requests,p.spend]);
    for(const day of month.days){
      const hours=u.billing(p,1,day.date).days;
      for(const key of keys){
        assert.equal(sum(hours,key),day[key]);
        assert.ok(hours.every(h=>Number.isSafeInteger(h[key])&&h[key]>=0));
      }
    }
  }
});

test('a single model call can land throughout the month and throughout the day',()=>{
  const u=load(),days=new Set(),hours=new Set();
  for(let seed=0;seed<240;seed++){
    const p=u.parse({...u.example(),billSeed:String(seed),billMatch:'tokens',tokens:'1'});
    const day=u.billing(p).days.find(row=>row.tokens===1);
    days.add(day.date);
    hours.add(u.billing(p,1,day.date).days.find(row=>row.tokens===1).hour);
  }
  assert.ok(days.size>=27,'days reached: '+days.size);
  assert.ok(hours.size>=22,'hours reached: '+hours.size);
});

test('legacy profiles get the built-in portrait and a saved local PNG survives migration',()=>{
  const u=load(),png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j3QAAAABJRU5ErkJggg==';
  assert.equal(u.parse(u.migrate({name:'旧用户'})).avatar,'');
  assert.equal(u.parse(u.migrate({...u.example(),avatar:png})).avatar,png);
  assert.equal(u.parse({...u.example(),avatar:'https://example.com/portrait.png'}).avatar,'');
});
