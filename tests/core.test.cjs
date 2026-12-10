const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const here = p => path.resolve(__dirname,p);
function engine() {
  return vm.runInNewContext(fs.readFileSync(here('../src/model.js'),'utf8')+'\nSim');
}
test('token units, exact fractional units and maximum',()=>{
  const m=engine();
  for(const [str,n] of [['0',0],['1',1],['8亿',8e8],['12.5M',12500000],['1万亿',1e12],['1T',1e12],['１．２万',12000],['1,234',1234]]) assert.equal(m.tokens(str),n);
  for(const invalid of ['1,23','1.5','-1','1.01万亿','','1e6','0.00001万']) assert.throws(()=>m.tokens(invalid));
});
test('conservation across every date, model, and period',()=>{
  const m=engine();
  for(const total of ['0','1','17','8亿','1万亿']) for(const period of [7,30,90,365]) for(const share of [0,78,100]) {
    const s={...m.defaults('2024-03-01'),total,period,share,cost:'25.59',requests:'1780'};
    const r=m.calculate(s), rows=r.days;
    assert.equal(rows.length,period); assert.equal(rows.at(-2).date,'2024-02-29');
    assert.equal(rows.at(-1).date,'2024-03-01'); assert.equal(r.tokens,m.tokens(total));
    assert.equal(r.cents,2559); assert.equal(r.requests,1780);
    for(const k of ['tokens','input','output','cents','requests']) {
      assert.equal(rows.reduce((a,b)=>a+b[k],0),r[k],k);
      assert.ok(rows.every(d=>d.models.reduce((a,b)=>a+b[k],0)===d[k]),k);
    }
    for(const day of rows) for(const model of day.models) assert.equal(model.input+model.output,model.tokens);
    assert.equal(r.current<=r.longest && r.longest<=period,true);
  }
});
test('repeatable history, valid dates and editable money and quota fields',()=>{
  const m=engine(),s=m.defaults('2026-12-06');
  assert.deepEqual(m.calculate(s).days,m.calculate(s).days);
  assert.notDeepEqual(m.calculate(s).days,m.calculate({...s,seed:901}).days);
  for(const change of [{end:'2026-02-30'},{cost:'0.001'},{balance:'-1'},{requests:'1.3'},{period:8},{five:103},{week:-1},{share:110},{task:'0.4'}]) assert.throws(()=>m.calculate({...s,...change}));
  assert.equal(m.calculate({...s,total:'0',cost:'',requests:''}).cents,0);
});
test('both pages load under the offline content policy', () => {
  const html = fs.readFileSync(here('../src/page.html'), 'utf8');
  for (const id of ['codex', 'deepseek']) {
    assert.ok(html.includes('id="' + id + '"'));
  }
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i);
});
test('Claude USD fees and cache categories are conserved at daily and monthly level',()=>{
  const m=engine(), s=m.defaults('2026-12-06');
  const r=m.calculate({...s,usd:'91.07'});
  const rows=m.claudeRows(r,'daily'), months=m.claudeRows(r,'monthly');
  for(const group of [rows,months]) {
    assert.equal(group.reduce((a,b)=>a+b.usd,0),9107);
    assert.equal(group.reduce((a,b)=>a+b.tokens,0),r.tokens);
    assert.ok(group.every(b=>b.input+b.output+b.write+b.read===b.tokens));
  }
  assert.throws(()=>m.calculate({...s,usd:'-2'}));
});
test('wide timelines use dated chart buckets with conserved per-model integers',()=>{
  const m=engine();
  for(const period of [7,30,90,365]){
    const r=m.calculate({...m.defaults('2026-12-06'),period,total:'1万亿'});
    const chart=m.plotDays(r.days);
    assert.ok(chart.length<=31);
    assert.equal(chart[0].date,r.start);
    for(const [i] of r.days[0].models.entries()){
      for(const k of ['tokens','input','output','cents','requests']){
        assert.equal(chart.reduce((a,d)=>a+d.models[i][k],0),r.days.reduce((a,d)=>a+d.models[i][k],0));
      }
    }
  }
});
