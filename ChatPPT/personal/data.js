const Usage = ((profileDefaults={name:'本地玩家',handle:'local-player',storageKey:'token-studio.portable.v2'}) => {
  const DAY=Sim.DAY;
  // Simulated daily cents sum to the example's ¥25.59. Its fourth day is ¥8.12.
  const referenceCost=[52,188,242,812,379,490,190,26,0,37,0,57,15,0,0,0,0,0,0,0,0,37,16,0,0,0,0,0,18,0];
  const serverFeeCents=[0,12,14,36,23];
  const toolFeeCents={7:5,21:2};
  const tokenFields=['cacheHit','cacheMiss','output'];
  // Relative Tokens per call in this local simulation. The account totals are set by the user.
  const billServices=[
    {key:'flash',fee:'flashFee',weight:4},
    {key:'toolSearch',fee:'toolFee',weight:2},
    {key:'serverSearch',fee:'serverFee',weight:3}
  ];
  // Shape weights for the offline example. User-entered totals determine the amounts.
  const flashWeights=[80,130,240,401,150,305,100,15,0,56,0,20,3,0,0,0,0,0,0,0,0,40,12,0,0,0,0,0,5,43];
  const serverWeights=[4,9,20,72,19,30,14,1,0,2,0,7,2,0,0,0,0,0,0,0,0,10,4,0,0,0,0,0,2,6];
  const toolWeights=[0,0,0,11,0,0,0,10,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0];
  const tokenParts=[99187840,1012120,364867];
  const referencePeak=tokenParts.reduce((sum,n)=>sum+n,0);
  const tokenWeights=Sim.distribute(310470956-referencePeak,[33,107,217,0,477,698,478,20,0,40,0,20,20,0,0,0,0,0,0,0,0,20,20,0,0,0,0,0,20,20]);
  tokenWeights[3]=referencePeak;
  const hourlyFlash=[2,1,4,8,16,9,5,7,4,3,3,2,3,4,5,8,5,3,3,4,6,7,4,2];
  const hourlySearch=[0,0,4,12,45,0,5,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  const countFormatter=new Intl.NumberFormat('en-US');
  const amountFormatter=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const referenceBill={tokens:308746179,requests:1780,spend:2559};
  // Offline Flash off-peak prices, in CNY cents per million tokens (2026-12-08).
  // https://api-docs.deepseek.com/zh-cn/quick_start/pricing/
  const flashPrice={cacheHit:2,cacheMiss:100,output:400};
  const workloads={
    chat:{perRequest:4000,parts:[500,400,100]},
    harness:{perRequest:160000,parts:[986,10,4]}
  };
  const pluginCatalog=[
    {id:'writing-style',name:'Writing Style',icon:'nib'},
    {id:'documents',name:'Documents',icon:'document'},
    {id:'pdf',name:'PDF',icon:'pdf'}
  ];
  function example(){
    return {codex:'101.8亿',tokens:String(referenceBill.tokens),spend:(referenceBill.spend/100).toFixed(2),requests:String(referenceBill.requests),balance:'16.80',avatar:'',
      billMatch:'manual',billEditing:'auto',billWorkload:'chat',billSeed:'sample',billPattern:'services',start:'2026-10-19',end:'2026-12-06',peak:'9.2亿',seed:'sample',year:'',
      billEnd:'2026-12-06',theme:'blue',appearance:'dark',profileSurface:profileDefaults.profileSurface||'native',billShade:'ink',name:profileDefaults.name,handle:profileDefaults.handle,minutes:'244',featured:'',plugins:['writing-style'],alertAt:'',
      avatarShape:'circle',chats:'',fastPercent:'4',reasoning:'极高',reasoningPercent:'50',exploredSkills:'32',skillUses:'262'};
  }
  function field(key, fn){
    try{return fn();}catch(e){e.field=key;throw e;}
  }
  function dateTime(date,key){
    return field(key,()=>{
      const time=Date.parse(date+'T00:00:00Z');
      if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(time)||Sim.iso(time)!==date||date<'1000-01-01'||date>'9998-12-31')throw Error('请选择有效的日期。');
      return time;
    });
  }
  function migrate(raw,oldTheme){
    const draft=example();
    draft.theme=theme(oldTheme);
    if(!raw||typeof raw!=='object')return draft;
    for(const key of Object.keys(draft))if(typeof raw[key]==='string')draft[key]=raw[key];
    if(Array.isArray(raw.plugins))draft.plugins=raw.plugins;
    if(typeof raw.start!=='string'){
      const stop=dateTime(draft.end,'end');
      draft.start=Sim.iso(stop-48*DAY);
      draft.peak=String(Math.max(...sampleValues(Sim.tokens(draft.codex))));
      draft.billEnd=draft.end;
    }
    draft.theme=theme(draft.theme);
    draft.profileSurface=raw.profileSurface==='native'?'native':'warm';
    draft.appearance=draft.appearance==='light'?'light':'dark';
    draft.billShade=draft.billShade==='graphite'?'graphite':'ink';
    draft.billMatch=matchMode(draft.billMatch);
    draft.billEditing=draft.billEditing==='manual'?'manual':'auto';
    draft.billWorkload=draft.billWorkload==='harness'?'harness':'chat';
    if(raw.billSeed===undefined){
      let bill=billingInputs(draft);
      if(draft.billEditing==='auto' && bill.billMatch==='manual' && bill.tokens!==referenceBill.tokens
        && bill.requests===referenceBill.requests && bill.spend===referenceBill.spend){
        // Older versions allowed changing just Tokens while leaving both example totals in place.
        draft.billMatch='tokens';
        bill=billingInputs(draft);
        draft.requests=String(bill.requests);
        draft.spend=(bill.spend/100).toFixed(2);
      }
      if(!isExampleBill(bill))draft.billSeed=String(billHash([draft.billEnd,bill.tokens,bill.requests,bill.spend].join('/')));
    }
    if(raw.billPattern===undefined&&draft.billSeed!=='sample')draft.billPattern='classic';
    draft.avatar=localAvatar(draft.avatar);
    return draft;
  }
  function isExampleBill(bill){
    return bill.billMatch==='manual' && bill.tokens===referenceBill.tokens && bill.requests===referenceBill.requests && bill.spend===referenceBill.spend;
  }
  function billHash(text){
    let hash=2166136261;
    for(const char of text)hash=Math.imul(hash^char.charCodeAt(0),16777619);
    return hash>>>0;
  }
  function localAvatar(value){
    return typeof value==='string'&&/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:'';
  }
  function matchMode(value){return ['tokens','requests','spend'].includes(value)?value:'manual';}
  function quantity(value,key){
    const suffix=key==='tokens'?/\s*(?:个\s*)?tokens?$/i:/\s*(?:次(?:请求)?|requests?)$/i;
    const text=String(value).normalize('NFKC').trim().replace(suffix,'').trim().replace(/w$/i,'万').replace(/千$/,'K');
    return field(key,()=>{
      try{return Sim.tokens(text);}
      catch{throw Error((key==='tokens'?'Token 数':'请求次数')+'请填 0 至 1 万亿的整数，可写成 12,000 或 1.2万。');}
    });
  }
  function currency(value,key,label){
    return field(key,()=>{
      const text=String(value).normalize('NFKC').trim().replace(/^(?:人民币|CNY|RMB|¥)\s*/i,'')
        .replace(/\s*(?:人民币|CNY|RMB|元)$/i,'').trim().replace(/^\./,'0.');
      const pieces=/^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(万|亿)?$/.exec(text);
      if(!pieces)throw Error(label+'请填非负金额，例如 ¥1,234.50。');
      const shift=pieces[3]==='万'?4:pieces[3]==='亿'?8:0;
      const fraction=(pieces[2]||'').padEnd(shift,'0');
      const whole=(pieces[1].replaceAll(',','')+fraction.slice(0,shift)).replace(/^0+(?=\d)/,'');
      const remainder=fraction.slice(shift).replace(/0+$/,'');
      return Sim.cents(whole+(remainder?'.'+remainder:''),label);
    });
  }
  function costUnits(hit,miss,output){
    return hit*flashPrice.cacheHit+miss*flashPrice.cacheMiss+output*flashPrice.output;
  }
  function billingInputs(raw){
    const billMatch=matchMode(raw.billMatch),billWorkload=raw.billWorkload==='harness'?'harness':'chat';
    const preset=workloads[billWorkload];
    let tokens,requests,spend;
    if(billMatch==='manual'||billMatch==='tokens')tokens=quantity(raw.tokens,'tokens');
    if(billMatch==='manual'||billMatch==='requests')requests=quantity(raw.requests,'requests');
    if(billMatch==='manual'||billMatch==='spend')spend=currency(raw.spend,'spend','消费金额');
    if(billMatch!=='manual'){
      const limit=1e12,unitsPerThousand=costUnits(...preset.parts);
      if(billMatch==='requests'){
        tokens=field('requests',()=>{
          const max=Math.floor(limit/preset.perRequest);
          if(requests>max)throw Error('此用量场景最多可匹配 '+countFormatter.format(max)+' 次请求（1 万亿 Token）。');
          return requests*preset.perRequest;
        });
      }
      if(billMatch==='spend'){
        tokens=field('spend',()=>{
          const maxCents=Math.round(limit/1e9*unitsPerThousand);
          if(spend>maxCents)throw Error('此用量场景最多可匹配 ¥'+amountFormatter.format(maxCents/100)+'（1 万亿 Token）。');
          return Math.round(spend/unitsPerThousand*1e9);
        });
      }
      if(billMatch!=='requests')requests=tokens?Math.max(1,Math.round(tokens/preset.perRequest)):0;
      if(billMatch!=='spend')spend=Math.round(costUnits(...Sim.distribute(tokens,preset.parts))/1e6);
    }
    return {tokens,requests,spend,billMatch,billWorkload};
  }
  function parse(raw){
    const fixed={...example(),...raw};
    const {start,end,billEnd}=fixed;
    const from=dateTime(start,'start'),stop=dateTime(end,'end'),billStop=dateTime(billEnd,'billEnd');
    const count=(stop-from)/DAY+1;
    field('start',()=>{if(count<1)throw Error('开始日期不能晚于截止日期。');});
    const codex=field('codex',()=>Sim.tokens(fixed.codex));
    const peak=field('peak',()=>{
      const n=Sim.tokens(fixed.peak),min=Math.ceil(codex/count);
      if(n<min||n>codex)throw Error('这段时间共 '+count+' 天，单日峰值可填 '+countFormatter.format(min)+' 至 '+countFormatter.format(codex)+' 个 Token。');
      return n;
    });
    const seed=fixed.seed==='sample'?'sample':field('seed',()=>Sim.integer(fixed.seed,'分布编号',0,4294967295));
    const year=fixed.year>=start.slice(0,4)&&fixed.year<=end.slice(0,4)&&/^\d{4}$/.test(fixed.year)?fixed.year:'';
    return {codex,peak,seed,start,from,count,billEnd,billStop,year,theme:theme(fixed.theme),appearance:fixed.appearance==='light'?'light':'dark',
      profileSurface:fixed.profileSurface==='warm'?'warm':'native',billShade:fixed.billShade==='graphite'?'graphite':'ink',
      billSeed:fixed.billSeed==='sample'?'sample':field('billSeed',()=>Sim.integer(fixed.billSeed,'账单分布编号',0,4294967295)),
      billPattern:fixed.billPattern==='classic'?'classic':'services',
      ...billingInputs(fixed),billEditing:fixed.billEditing==='manual'?'manual':'auto',balance:currency(fixed.balance,'balance','充值余额'),
      minutes:String(fixed.minutes).trim()===''?0:field('minutes',()=>Sim.integer(fixed.minutes,'最长任务分钟数',0,525600)),end,stop,
      chats:String(fixed.chats).trim()===''?null:field('chats',()=>Sim.integer(fixed.chats,'聊天总数',0,Number.MAX_SAFE_INTEGER)),
      avatarShape:['square','flower'].includes(fixed.avatarShape)?fixed.avatarShape:'circle',
      alertAt:String(fixed.alertAt).trim()===''?null:currency(fixed.alertAt,'alertAt','余额预警阈值'),
      name:String(fixed.name).trim().slice(0,36)||'本地用户',handle:String(fixed.handle).trim().replace(/^@+/,'').slice(0,45)||'local',
      featured:String(fixed.featured).trim().slice(0,60),avatar:localAvatar(fixed.avatar),
      fastPercent:field('fastPercent',()=>Sim.integer(fixed.fastPercent,'快速模式占比',0,100)),
      reasoning:['低','中','高','极高'].includes(fixed.reasoning)?fixed.reasoning:'极高',
      reasoningPercent:field('reasoningPercent',()=>Sim.integer(fixed.reasoningPercent,'推理强度占比',0,100)),
      exploredSkills:field('exploredSkills',()=>Sim.integer(fixed.exploredSkills,'已探索技能数',0,Number.MAX_SAFE_INTEGER)),
      skillUses:field('skillUses',()=>Sim.integer(fixed.skillUses,'使用的技能总数',0,Number.MAX_SAFE_INTEGER)),
      plugins:Array.isArray(fixed.plugins)?pluginCatalog.filter(p=>fixed.plugins.includes(p.id)).map(p=>p.id):['writing-style']};
  }
  function sampleValues(total){
    const weights=Array(49).fill(0);
    const active=[];
    for(let ago=48;ago>=0;ago--){
      if(ago<=10||(ago>=12&&ago<=19)||(ago>=23&&ago<=40)||ago>=44)active.push(48-ago);
    }
    const peakIndex=43,sampleIndex=22;
    const other=active.filter(i=>i!==peakIndex&&i!==sampleIndex);
    const parts=Sim.distribute(1018-92-28,other.map(i=>12+((i*31+7)%41)));
    other.forEach((i,j)=>{weights[i]=parts[j];});
    weights[peakIndex]=92;weights[sampleIndex]=28;
    return Sim.distribute(total,weights);
  }
  function generateValues(p){
    const {count,peak,codex:total}=p;
    const values=new Float64Array(count);
    if(!total)return values;
    const random=Sim.randomFor(Number(p.seed)||0);
    const order=Uint32Array.from({length:count},(_,i)=>i);
    const active=Math.min(total-peak+1, Math.max(Math.ceil(total/peak), Math.round(count*(.48+.44*random()))));
    let remaining=total;
    for(let i=0;i<active;i++){
      const next=i===0?(Number(p.seed)||0)%count:i+Math.floor(random()*(count-i));
      const day=order[next];order[next]=order[i];order[i]=day;
      const slots=active-i;
      // Reserve one token and at most one peak for each remaining active day.
      const floor=Math.max(1,remaining-(slots-1)*peak),ceiling=Math.min(peak,remaining-(slots-1));
      const target=i===0?peak:Math.round(remaining/slots*(.18+1.64*random()));
      const n=Math.max(floor,Math.min(ceiling,target));
      values[day]=n;remaining-=n;
    }
    return values;
  }
  function profile(p){
    const sample=p.seed==='sample'&&p.count===49?sampleValues(p.codex):null;
    const values=sample&&Math.max(...sample)===p.peak?sample:generateValues(p);
    let current=0,longest=0;
    for(const n of values){current=n?current+1:0;longest=Math.max(current,longest);}
    const chats=p.chats==null?null:Sim.distribute(p.chats,p.codex?values:Array.from(values,()=>1));
    return {from:p.from,values,total:p.codex,peak:p.peak,current,longest,chats,
      get history(){return Array.from(values,(tokens,i)=>({date:Sim.iso(p.from+i*DAY),tokens}));}};
  }
  function reshuffleSeed(stats,entropy){
    const size=stats.values.length;
    if(stats.peak*size===stats.total)return entropy;
    // Put the next peak on a previously lower day, even for very small ranges.
    const first=entropy%size;
    let day=first;
    while(stats.values[day]===stats.peak)day=(day+1)%size;
    const seed=entropy-first+day;
    return seed>4294967295?seed-size:seed;
  }
  function activityBounds(end,year,startsOn){
    const stop=Date.parse(end+'T00:00:00Z');
    const lastDay=year?Date.parse(year+'-12-31T00:00:00Z'):stop;
    const startOfWeek=t=>t-(new Date(t).getUTCDay()-startsOn+7)%7*DAY;
    const lastStart=startOfWeek(lastDay);
    const january=year?Date.parse(year+'-01-01T00:00:00Z'):0;
    const first=year?startOfWeek(january):lastStart-51*7*DAY;
    const last=lastStart+6*DAY;
    const lastMonth=year?12:new Date(stop).getUTCMonth()+1;
    const months=Array.from({length:12},(_,i)=>(lastMonth+i)%12+1);
    return {first,last,stop,january,through:Math.min(stop,lastDay),months};
  }
  function activityWindow(stats,end,mode,year=''){
    const {first,last,stop,months}=activityBounds(end,year,0);
    const cells=[],days=stats.values,firstIndex=(first-stats.from)/DAY;
    let cumulative=0;
    for(let i=0;i<Math.min(days.length,firstIndex);i++)cumulative+=days[i];
    let weekStart,weekEnd,weekTotal=0;
    for(let time=first;time<=last;time+=DAY){
      const date=Sim.iso(time),weekday=new Date(time).getUTCDay();
      const offset=(time-stats.from)/DAY;
      if(mode==='weekly'&&(time===first||weekday===1)){
        // The first visual row is Sunday. Usage weeks run from Monday through Sunday.
        const monday=time-((weekday+6)%7)*DAY;
        weekStart=Sim.iso(monday);
        weekEnd=Sim.iso(Math.min(monday+6*DAY,stop));
        weekTotal=0;
        for(let t=monday;t<=Math.min(monday+6*DAY,stop);t+=DAY)weekTotal+=days[(t-stats.from)/DAY]||0;
      }
      const daily=days[offset]||0;
      cumulative+=daily;
      const value=mode==='cumulative'?cumulative:mode==='weekly'?weekTotal:daily;
      cells.push({date,inYear:year?date.startsWith(year):time<=stop,value:time<=stop?value:0,weekStart,weekEnd});
    }
    return {cells,months};
  }
  function activityColumns(stats,end,mode,year=''){
    const cumulative=mode==='cumulative';
    // The native weekly view labels Monday starts; its cumulative view labels Sunday starts.
    const {first,last,through,january,months}=activityBounds(end,year,cumulative?0:1);
    const days=stats.values,weeks=[];
    const lower=year?Math.max(first,january):first;
    let running=0,peak=0;
    if(cumulative){
      const count=Math.min(days.length,(lower-stats.from)/DAY);
      for(let i=0;i<count;i++)running+=days[i];
    }
    for(let t=first;t<=last;t+=7*DAY){
      const until=Math.min(t+6*DAY,through),start=Math.max(t,lower);
      let sum=0;
      for(let d=start;d<=until;d+=DAY)sum+=days[(d-stats.from)/DAY]||0;
      running+=sum;
      const available=start<=until,value=available?(cumulative?running:sum):0;
      weeks.push({start:Sim.iso(t),end:available?Sim.iso(until):null,value,available});
      peak=Math.max(peak,value);
    }
    for(const week of weeks)week.height=peak?Math.ceil(week.value/peak*7):0;
    return {weeks,months};
  }
  function calendar(stats,end,mode,year=end.slice(0,4)){
    return activityWindow(stats,end,mode,year).cells;
  }
  function tokenUsage(cacheHit,cacheMiss,output){
    return {cacheHit,cacheMiss,output,tokens:cacheHit+cacheMiss+output};
  }
  function totalUsage(entries){
    return tokenUsage(...tokenFields.map(key=>entries.reduce((sum,entry)=>sum+entry[key],0)));
  }
  function usageCost(usage){return costUnits(usage.cacheHit,usage.cacheMiss,usage.output);}
  function withTotals(row){
    return {...row,...totalUsage(Object.values(row.byService)),requests:row.flash+row.toolSearch+row.serverSearch,
      cents:row.flashFee+row.toolFee+row.serverFee};
  }
  function attributeDay(row,referenceFees,flashOnly=false){
    const weights=billServices.map(s=>row[s.key]*s.weight);
    // A reference peak is a known Flash observation. Manual invoices may also have Tokens but no calls.
    const tokenWeights=flashOnly||!weights.some(Boolean)?[1,0,0]:weights;
    const shares=tokenFields.map(key=>Sim.distribute(row[key],tokenWeights,.5));
    row.byService=Object.fromEntries(billServices.map(({key},i)=>[key,tokenUsage(...shares.map(part=>part[i]))]));
    const costs=billServices.map(s=>usageCost(row.byService[s.key]));
    const fees=referenceFees||Sim.distribute(row.cents,costs.some(Boolean)?costs:tokenWeights,.5);
    billServices.forEach((s,i)=>{row[s.fee]=fees[i];});
    return withTotals(row);
  }
  function manualMonth(p){
    const fees=Sim.distribute(p.spend,referenceCost),tokens=Sim.distribute(p.tokens,tokenWeights);
    const flashTotal=Math.round(p.requests*1555/1780);
    const toolTotal=Math.round((p.requests-flashTotal)*23/225);
    const flashCounts=Sim.distribute(flashTotal,flashWeights),toolCounts=Sim.distribute(toolTotal,toolWeights);
    const serverCounts=Sim.distribute(p.requests-flashTotal-toolTotal,serverWeights);
    return fees.map((cents,i)=>{
      const feePortion=weight=>weight?Number(BigInt(cents)*BigInt(weight)/BigInt(referenceCost[i])):0;
      const serverFee=serverCounts[i]?feePortion(serverFeeCents[i]):0;
      const toolFee=toolCounts[i]?feePortion(toolFeeCents[i]):0;
      const [cacheHit,cacheMiss,output]=Sim.distribute(tokens[i],tokenParts);
      return attributeDay({date:Sim.iso(p.billStop+(i-29)*DAY),cacheHit,cacheMiss,output,
        flash:flashCounts[i],toolSearch:toolCounts[i],serverSearch:serverCounts[i]},
        [cents-toolFee-serverFee,toolFee,serverFee],i===3);
    });
  }
  function activityWeights(count,random){
    const weights=Array.from({length:count},()=>random()<.32?1+Math.floor(random()*5):0);
    const bursts=2+Math.floor(random()*4);
    for(let i=0;i<bursts;i++){
      const center=Math.floor(random()*count),radius=1+Math.floor(random()*4),height=20+random()*65;
      for(let j=Math.max(0,center-radius+1);j<Math.min(count,center+radius);j++){
        weights[j]+=Math.round(height*(1-Math.abs(j-center)/radius)*(.65+random()*.7));
      }
    }
    return weights;
  }
  function searchWeights(activity,frequency,random){
    const active=activity.map((weight,index)=>weight?index:-1).filter(index=>index>=0);
    const anchor=active[Math.floor(random()*active.length)];
    return activity.map((weight,index)=>index===anchor||random()<frequency?weight*(1+Math.floor(random()*12)):0);
  }
  function allocate(rows,key,total,weights,phase){
    const values=total?Sim.distribute(total,weights,phase):Array(rows.length).fill(0);
    rows.forEach((row,i)=>{row[key]=values[i];});
  }
  function allocateCalls(rows,totals,random){
    const activity=random?activityWeights(rows.length,random):hourlyFlash;
    allocate(rows,'flash',totals.flash,activity,random?.()||0);
    for(const [key,frequency] of [['toolSearch',.32],['serverSearch',.65]]){
      const weights=random?searchWeights(activity,frequency,random):hourlySearch;
      allocate(rows,key,totals[key],weights,random?.()||0);
    }
    return activity;
  }
  function accountBuckets(rows,totals,random,classic){
    const activity=allocateCalls(rows,totals,random);
    const lengths=rows.map((row,i)=>{
      const weight=classic?(totals.flash?row.flash:activity[i]):
        (totals.requests?billServices.reduce((sum,s)=>sum+row[s.key]*s.weight,0):activity[i]);
      return weight*(4+Math.floor(random()*14));
    });
    for(const key of tokenFields){
      allocate(rows,key,totals[key],lengths.map(length=>length*(3+Math.floor(random()*8))),random());
    }
    allocate(rows,'cents',totals.cents,tokenFields.some(key=>totals[key]>0)?rows.map(usageCost):lengths,random());
    return rows;
  }
  function randomBillMonth(p){
    const random=Sim.randomFor(billHash(p.billSeed+'/month'));
    const [cacheHit,cacheMiss,output]=Sim.distribute(p.tokens,workloads[p.billWorkload].parts);
    const classic=p.billPattern==='classic';
    const searchShare=p.billWorkload==='harness'?.08+random()*.12:.025+random()*.055;
    const searches=Math.min(Math.max(0,p.requests-1),Math.max(classic?0:2,Math.round(p.requests*searchShare)));
    const estimatedTools=Math.round(searches*(.10+random()*.28));
    const toolSearch=classic?estimatedTools:searches>=2?Math.min(searches-1,Math.max(1,estimatedTools)):0;
    const totals={flash:p.requests-searches,toolSearch,serverSearch:searches-toolSearch,requests:p.requests,cacheHit,cacheMiss,output,cents:p.spend};
    const rows=Array.from({length:30},(_,i)=>({date:Sim.iso(p.billStop+(i-29)*DAY)}));
    const days=accountBuckets(rows,totals,random,classic);
    return classic?days:days.map(row=>attributeDay(row));
  }
  function billSummary(rows){
    const sum=key=>rows.reduce((total,row)=>total+row[key],0);
    const byService=Object.fromEntries(billServices.map(({key})=>[key,totalUsage(rows.map(row=>row.byService[key]))]));
    return withTotals({byService,flash:sum('flash'),toolSearch:sum('toolSearch'),serverSearch:sum('serverSearch'),
      flashFee:sum('flashFee'),toolFee:sum('toolFee'),serverFee:sum('serverFee')});
  }
  function classicHours(day,seed){
    // Old saves encode their hourly account totals in the seed. Attribute these actual buckets before summing days.
    const hours=Array.from({length:24},(_,hour)=>({date:day.date,hour}));
    return accountBuckets(hours,day,Sim.randomFor(billHash(seed+'/'+day.date)),true).map(row=>attributeDay(row));
  }
  function hourlyBill(day,random){
    const hours=Array.from({length:24},(_,hour)=>({date:day.date,hour,byService:{}}));
    const activity=allocateCalls(hours,day,random);
    for(const {key,fee} of billServices){
      const calls=hours.map(h=>h[key]);
      const weights=day[key]?calls:activity;
      const lengths=random?weights.map(w=>w*(4+Math.floor(random()*14))):weights;
      const usage=day.byService[key];
      const shares=tokenFields.map(part=>Sim.distribute(usage[part],lengths,random?.()||0));
      hours.forEach((h,i)=>{h.byService[key]=tokenUsage(...shares.map(part=>part[i]));});
      const costs=hours.map(h=>usageCost(h.byService[key]));
      allocate(hours,fee,day[fee],usage.tokens?costs:lengths,random?.()||0);
    }
    return hours.map(withTotals);
  }
  function billing(p,count=30,selectedDate=p.billEnd){
    if(![1,7,14,30].includes(count))throw Error('请选择有效的时间范围。');
    const reference=p.billSeed==='sample'&&p.billMatch==='manual';
    const classic=!reference&&p.billPattern==='classic';
    const month=reference?manualMonth(p):randomBillMonth(p);
    let days=month.slice(-count);
    if(count===1){
      const day=month.find(row=>row.date===selectedDate);
      if(!day)throw Error('请选择近 30 天内的日期。');
      days=classic?classicHours(day,p.billSeed):hourlyBill(day,reference?null:Sim.randomFor(billHash(p.billSeed+'/'+day.date)));
    }else if(classic){
      days=days.map(day=>({date:day.date,...billSummary(classicHours(day,p.billSeed))}));
    }
    return {days,...billSummary(days),start:days[0].date,end:days.at(-1).date};
  }
  const compact=new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1});
  const short=n=>compact.format(n);
  function metrics(stats,minutes){
    const rows=[[short(stats.total),'累计 ','Token 数'],[short(stats.peak),'Token ','用量峰值']];
    if(stats.total&&minutes){
      const days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24,rest=minutes%60;
      const time=[];
      if(days)time.push(days+' 天');
      if(hours)time.push(hours+' 小时');
      if(!days&&rest)time.push(rest+(hours?' 分':' 分钟'));
      rows.push([time,'最长','任务用时']);
    }
    rows.push([stats.longest+' 天','最长','连续天数'],[stats.current+' 天','当前','连续天数']);
    return rows;
  }
  function scaled(n,digits=1){
    for(const [factor,unit] of [[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']])if(n>=factor)return Number((n/factor).toFixed(digits))+unit;
    return String(Number(n.toFixed(2)));
  }
  function ceiling(max,whole=false){
    if(!max)return whole?2:1;
    const padded=max*1.12,scale=10**Math.floor(Math.log10(padded));
    const tick=([1,1.2,1.4,2,2.5,3,4,5,6,8,9,10].find(n=>n*scale>=padded)||10)*scale;
    return whole?2*Math.ceil(tick/2):tick;
  }
  const theme=id=>['blue','orange','green','purple','rose'].includes(id)?id:'blue';
  return {storageKey:profileDefaults.storageKey,example,migrate,parse,profile,metrics,reshuffleSeed,activityWindow,activityColumns,calendar,billing,billingInputs,isExampleBill,workloads,short,scaled,ceiling,theme,pluginCatalog,int:n=>countFormatter.format(n),yuan:c=>amountFormatter.format(c/100)};
})();
