'use strict';
// Kept independent of the desktop bridge and conversation database.
function amount(value, fallback, max, precision){
  const text=String(value??'').normalize('NFKC').replace(/[,%\s]/g,'');
  if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))return fallback;
  return Math.round(Math.min(max,Math.max(0,Number(text)))*precision)/precision;
}
function limit(value,fallback=0){return amount(value,fallback,100,10);}
function credits(value,fallback=0){return amount(value,fallback,999999999.99,100);}
function clockValue(value){
  return typeof value==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)?value:'';
}
// The optional demo has no network/account dependency. Durations are elapsed
// hours: crossing midnight or a daylight-saving boundary must not move a reset.
const PlusQuota=(()=>{
  const periods=[['five',5],['weekly',168]],hour=3600000;
  const active=p=>p.plan==='Plus'&&p.autoQuota===true;
  const metered=(p,mode,level)=>active(p)&&!(mode==='chat'&&level==='即时');
  const blocked=(p,mode,level)=>metered(p,mode,level)?(!p.weekly?'每周':!p.five?'5 小时':''):'';
  function arc(percent){
    const left=limit(percent);
    return {dash:left+' 100',visible:left>0};
  }
  function place(rect,w,h,vw,vh){
    const side=rect.right+4+w<=vw-8?'right':'top';
    const left=side==='right'?rect.right+4:rect.left+(rect.width-w)/2;
    const top=side==='right'?rect.bottom-h:rect.top-h-5;
    return {left:Math.max(8,Math.min(left,vw-w-8)),top:Math.max(8,Math.min(top,vh-h-1)),side};
  }
  function refresh(p,now){
    const out={};
    if(active(p))for(const [name] of periods){
      const key=name+'Until';
      if(p[key]&&p[key]<=now){out[name]=100;out[key]=0;}
    }
    return out;
  }
  function edit(p,patch,now){
    const out={...patch},next={...p,...patch};
    if('autoQuota' in patch&&!patch.autoQuota)return {...out,fiveUntil:0,weeklyUntil:0};
    if(active(next))for(const [name,duration] of periods){
      const key=name+'Until';
      if(key in patch||!(name in patch||'autoQuota' in patch||'plan' in patch))continue;
      if(next[name]===100)out[key]=0;
      else if(!next[key])out[key]=now+duration*hour;
    }
    return out;
  }
  function charge(p,now){
    if(!active(p)||p.five<=0||p.weekly<=0)return {};
    const out={};
    for(const [name,duration] of periods){
      out[name]=limit(p[name]-p[name+'Cost']);
      out[name+'Until']=p[name+'Until']||now+duration*hour;
    }
    return out;
  }
  function remaining(deadline,now){
    if(!deadline)return '下一次计量时开始';
    const minutes=Math.max(1,Math.ceil((deadline-now)/60000)),hours=Math.floor(minutes/60);
    if(hours>=24)return Math.floor(hours/24)+' 天 '+hours%24+' 小时后重置';
    return (hours?hours+' 小时 ':'')+minutes%60+' 分钟后重置';
  }
  // Manual profiles store a local time of day and a weekly calendar date.
  // A past date repeats on its weekday but never changes the displayed balance.
  function hint(p,field,now=Date.now()){
    if(field!=='five'&&field!=='weekly')return '';
    if(active(p)){
      const until=p[field+'Until'];
      return remaining(until>now?until:0,now);
    }
    const week=field==='weekly';
    const clock=clockValue(week?p.weeklyResetTime:p.resetTime);
    if(!clock||(week&&!resetLabel(p.resetDate)))return week?'尚未设置每周重置时间':'尚未设置 5 小时重置时间';
    const [h,m]=clock.split(':').map(Number);
    const target=week?new Date(p.resetDate+'T'+clock+':00'):new Date(now);
    if(!week)target.setHours(h,m,0,0);
    if(target.getTime()<=now){
      const day=target.getDay();
      target.setTime(now);
      if(week)target.setDate(target.getDate()+(day-target.getDay()+7)%7);
      target.setHours(h,m,0,0);
      if(target.getTime()<=now)target.setDate(target.getDate()+(week?7:1));
    }
    return remaining(target.getTime(),now);
  }
  return {active,metered,blocked,arc,place,segment:ratio=>ratio<.4?'five':'weekly',refresh,edit,charge,remaining,hint};
})();
function resetLabel(day){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return '';
  const d=new Date(day+'T00:00:00Z');
  if(!Number.isFinite(d.valueOf())||d.toISOString().slice(0,10)!==day)return '';
  return (d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日';
}
const avatarLimit=250000;

function avatarThumbnail(image,canvas){
  const side=Math.min(image.width,image.height),size=Math.min(side,256);
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,size,size);

  // Keep flat colours and line art lossless. Limit larger photos to the existing profile budget.
  const png=canvas.toDataURL('image/png');
  if(png.length<avatarLimit)return png;
  const webp=canvas.toDataURL('image/webp',.95);
  if(webp.length<avatarLimit)return webp;
  throw new Error('Avatar exceeds profile limit');
}

function loadProfile(raw,oldNickname,now=new Date()){
  let p;
  try{p=JSON.parse(raw);}catch{}
  if(!p||typeof p!=='object')p={};
  const text=(s,max)=>typeof s==='string'?Array.from(s.trim()).slice(0,max).join(''):'';
  const later=new Date(now.getTime()+150*60000);
  const weekly=new Date(now.getTime()+(166*60+30)*60000);
  const pad=n=>String(n).padStart(2,'0');
  const resetTime=p.resetTime??pad(later.getHours())+':'+pad(later.getMinutes());
  const timestamp=t=>Number.isSafeInteger(t)&&t>0&&t<8640000000000000?t:0;
  const resetDate=p.resetDate??[weekly.getFullYear(),pad(weekly.getMonth()+1),pad(weekly.getDate())].join('-');
  const weeklyResetTime=p.weeklyResetTime??(p.resetDate!=null?'00:00':pad(weekly.getHours())+':'+pad(weekly.getMinutes()));
  const avatar=typeof p.avatar==='string'&&p.avatar.length<avatarLimit&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(p.avatar)?p.avatar:'';
  return {
    nickname:text(p.nickname,24)||text(oldNickname,24)||'本地用户',
    plan:text(p.plan,22)||'Plus',avatar,
    five:limit(p.five,87),weekly:limit(p.weekly,63),credits:credits(p.credits,0),
    autoQuota:p.autoQuota===true,fiveCost:Math.max(.1,limit(p.fiveCost,1)),weeklyCost:Math.max(.1,limit(p.weeklyCost,.1)),
    fiveUntil:timestamp(p.fiveUntil),weeklyUntil:timestamp(p.weeklyUntil),
    resetTime:clockValue(resetTime),weeklyResetTime:clockValue(weeklyResetTime),
    resetDate:resetLabel(resetDate)?resetDate:'',
    expanded:p.expanded!==false
  };
}
// Only used for the illustrated approval picker. This value is never part of an inference request.
const approvalOptions=[
  {id:'ask',label:'请求批准',description:'编辑外部文件和使用互联网时始终询问'},
  {id:'guardian',label:'帮我批准',description:'仅对检测到的风险操作请求批准'}
];
function approvalChoice(key){
  return approvalOptions.find(item=>item.id===key)||approvalOptions[1];
}
if(typeof module!=='undefined')module.exports={loadProfile,limit,credits,resetLabel,avatarThumbnail,PlusQuota,approvalChoice,approvalOptions};
