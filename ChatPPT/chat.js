'use strict';
const bytes=s=>new TextEncoder().encode(s).length;
// Keep complete exchanges. The server reserves the rest of its 4096 tokens for
// role delimiters, the system message, and the answer.
function context(messages,limit=2900){
  const clean=m=>({role:m.role,content:m.content});
  const last=messages.at(-1);
  const out=[clean(last)];
  let left=limit-bytes(last.content);
  for(let i=messages.length-2;i>0&&out.length<15;i-=2){
    const question=messages[i-1],answer=messages[i];
    if(answer.error||answer.stopped||answer.pending||!answer.content)continue;
    left-=bytes(question.content)+bytes(answer.content);
    if(left<0)break;
    out.unshift(clean(question),clean(answer));
  }
  return out;
}
const uid=()=>crypto.randomUUID();
const modeOf=m=>m==='work'||m==='codex'?m:'chat';
const area=m=>m==='codex'?'codex':'chat';
function navigationState(mode,open,drawer){
  return {top:true,expand:false,create:!open};
}
// Rows are already in most-recent-first order. Classify each once, without
// changing the user's project or the ordering saved in the conversation store.
function codexSections(rows,folders,filter='all',expanded=new Set()){
  const groups=new Map(folders.map(f=>[f.id,{id:f.id,title:f.name,project:true,items:[]}]));
  const pins={id:'pinned',title:'置顶',items:[]},recent={id:'recent',title:'',items:[]};
  for(const row of rows){
    if(row.archived===true)continue;
    const section=row.pinned?pins:groups.get(row.project)||recent;
    section.items.push(row);
  }
  return [pins,recent,...groups.values()].filter(s=>
    (s.project||s.items.length)&&(filter==='all'||filter===(s.project?'projects':s.id))
  ).map(s=>({...s,more:Math.max(0,s.items.length-4),items:expanded.has(s.id)?s.items:s.items.slice(0,4)}));
}
// Only the duration and observable work are stored. Text from the first local
// completion stays in the native engine and never enters the conversation.
class ReplyActivity{
  // Only a direct request to enumerate items is treated as a count. Never
  // infer one from dates, durations, model numbers, ranges or multiple lists.
  static listSize(prompt=''){
    if(typeof prompt!=='string'||!prompt||prompt.length>3000)return 0;
    const text=prompt.normalize('NFKC');
    const counts=[...text.matchAll(/([1-9]\d?|[两二三四五六七八九十])\s*(?:个|条|项|种|本|件|点|步|张|道|组|份|首|句|段|款|篇|样)/gu)];
    const english=[...text.matchAll(/\b(?:list|give(?: me)?|provide|suggest|recommend|write|name)\s+(?:exactly\s+)?([1-9]\d?)\s+(?:examples?|ideas?|items?|options?|steps?|reasons?|tips?|ways?|names?|books?|questions?|suggestions?)\b/gi)];
    if(counts.length+english.length!==1)return 0;
    if(english.length)return +english[0][1];
    const [match]=counts;
    if(!/(?:列出|列举|列|给出|给我|推荐|整理|归纳|提出|提供|总结|准备|设计|举出|举|写出|写|想|挑选|说说)\s*(?:最重要的|最常见的|下面的|以下|恰好|其中的)?\s*$/u.test(text.slice(0,match.index)))return 0;
    if(/^(?:小时|半|分钟|月|星期|礼拜|字|字符|汉字|钟|钟头|以内|以上|左右|到|至|多)/u.test(text.slice(match.index+match[0].length).trimStart()))return 0;
    return Number(match[1])||({两:2,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10})[match[1]]||0;
  }
  static structure(prompt,answer){
    if(!answer||typeof answer!=='string')return '';
    let fence='',blocks=0,items=0,indent=Infinity;
    for(const line of answer.split(/\r?\n/)){
      const mark=line.match(/^\s*(`{3,}|~{3,})(.*)$/);
      if(fence){
        if(mark&&mark[1].startsWith(fence)&&!mark[2].trim()){blocks++;fence='';}
        continue;
      }
      if(mark){fence=mark[1];continue;}
      const item=line.match(/^( {0,3})(?:\d{1,3}[.)、]|[-+*•])\s+\S/);
      if(!item)continue;
      const depth=item[1].length;
      if(depth<indent){indent=depth;items=0;}
      if(depth===indent)items++;
    }
    const n=this.listSize(prompt);
    if(n&&items)return n===items?'按要求列出 '+n+' 项':'要求 '+n+' 项，检测到 '+items+' 个列表项';
    if(blocks)return '含 '+blocks+' 个代码块，未执行代码';
    return items>=2?'整理为 '+items+' 个列表项':'';
  }
  static budget(level,policy,lean,prompt=''){
    if(level==='即时'||policy==='off')return 0;
    const limits=new Map([['高',64],['极高',96],['Max',128],['Ultra',160],['Pro',160],['持续',160]]);
    const complex=level==='中'&&(this.listSize(prompt)>1||/对比|比较.{0,36}(?:利弊|优缺点|差异)|(?:编写|写|修改|调试|修复).{0,24}(?:代码|函数|脚本|程序)|\b(?:compare|debug|implement)\b/iu.test(prompt));
    const tokens=limits.get(level)||(policy==='always'||(policy==='auto'&&complex)?64:0);
    return lean?Math.min(64,tokens):tokens;
  }
  static read(data){
    if(!Number.isInteger(data?.milliseconds)||data.milliseconds<0||data.milliseconds>3600000)return null;
    const turns=Number.isInteger(data.turns)&&data.turns>=0&&data.turns<=7?data.turns:0;
    return {milliseconds:data.milliseconds,turns,reviewed:data.reviewed===true};
  }
  static caption(data){
    if(data.milliseconds<1000)return '思考用时不到 1 秒';
    const seconds=Math.round(data.milliseconds/1000);
    const time=seconds<60?seconds+' 秒':Math.floor(seconds/60)+' 分'+(seconds%60?' '+seconds%60+' 秒':'');
    return '已思考 '+time;
  }
  constructor(count,now){
    this.started=now;this.turns=(count-1)/2;this.reviewed=false;
    this.loading=false;this.result=null;
  }
  update(stage,now){
    if(this.result)return;
    if(stage==='正在加载本地模型'){this.loading=true;return;}
    if(this.loading){this.loading=false;this.started=now;}
    if(stage==='正在复核')this.reviewed=true;
  }
  label(now){
    if(this.result)return ReplyActivity.caption(this.result);
    if(this.loading)return '正在加载本地模型';
    const t=Math.floor((now-this.started)/1000);
    return (this.reviewed?'正在复核':'正在思考')+(t>=1?' · '+t+' 秒':'');
  }
  finish(now){
    if(!this.result)this.result={milliseconds:Math.max(0,Math.round(now-this.started)),turns:this.turns,reviewed:this.reviewed};
    return this.result;
  }
}
class Chat{
  constructor(saved){
    this.items=[];this.active=null;this.job=null;
    this.mode='chat';this.project=null;this.projects=[];
    if(!saved)return;
    try{
      const raw=JSON.parse(saved);
      this.mode=area(raw.mode);
      this.projects=Array.isArray(raw.projects)?raw.projects.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'):[];
      this.items=raw.items.filter(row=>row&&typeof row.title==='string'&&typeof row.id==='string'&&
        Array.isArray(row.messages)&&row.messages.length>0&&row.messages.length%2===0&&
        row.messages.every((m,i)=>m&&typeof m.content==='string'&&m.role===(i%2?'assistant':'user')));
      for(const item of this.items){
        item.mode=modeOf(item.mode);
        if(item.archived!==true)delete item.archived;
        const last=item.messages.at(-1);
        if(last.pending){delete last.pending;last.stopped=true;}
      }
      this.open(raw.active);
      if(!this.active&&this.folders().some(p=>p.id===raw.project))this.project=raw.project;
    }catch{this.unreadable=true;}
  }
  get busy(){return !!this.job;}
  save(){return JSON.stringify({items:this.items,active:this.active?.id||null,mode:this.mode,projects:this.projects,project:this.project});}
  folders(mode=this.mode){return this.projects.filter(p=>p.area===area(mode));}
  addProject(name){
    name=name.trim().slice(0,64);
    if(!name)throw Error('请输入项目名称。');
    const found=this.folders().find(p=>p.name===name);
    if(found)return found.id;
    const id=uid();
    this.projects.unshift({id,name,area:area(this.mode)});
    return id;
  }
  start(mode,project=null){
    this.open(null);
    this.mode=area(mode);
    this.project=this.folders().some(p=>p.id===project)?project:null;
  }
  visible(term='',mode=this.mode,archived=false){return this.search(term,archived).filter(i=>area(i.mode)===area(mode));}
  pin(id){
    const item=this.items.find(i=>i.id===id);
    if(item&&!item.archived)item.pinned=!item.pinned;
  }
  setArchived(id,on){
    const item=this.items.find(i=>i.id===id);
    if(!item||typeof on!=='boolean'||!!item.archived===on)return false;
    if(this.active===item){
      if(this.busy)return false;
      this.start(this.mode,this.project);
    }
    if(on)item.archived=true;else delete item.archived;
    return true;
  }
  search(term,archived=false){
    const q=term.trim().toLowerCase();
    return this.items.filter(item=>!!item.archived===archived&&(!q||item.title.toLowerCase().includes(q)||item.messages.some(m=>m.content.toLowerCase().includes(q))));
  }
  open(id){
    if(this.busy)throw Error('请先停止当前回复。');
    this.active=this.items.find(row=>row.id===id&&!row.archived)||null;
    // Keep the original row mode for backwards compatibility, but use a single chat interface.
    if(this.active)this.mode=area(this.active.mode);
    this.project=this.active?.project||null;
  }
  remove(id){
    if(this.active?.id===id)this.open(null);
    this.items=this.items.filter(row=>row.id!==id);
  }
  validate(text){
    if(this.busy)throw Error('当前正在回复。');
    if(!text)throw Error('先写点什么吧。');
    if(this.lean&&bytes(text)>1300)throw Error('低配置模式每次约 430 个汉字，请缩短消息或切回标准模式。');
    if(bytes(text)>2800)throw Error('这条消息太长了，请拆成几段再发（每次约 900 个汉字）。');
  }
  send(text){
    text=text.trim();
    this.validate(text);
    if(!this.active)this.active={id:uid(),mode:this.mode,project:this.project,title:Array.from(text.replace(/\s+/g,' ')).slice(0,28).join(''),messages:[]};
    this.items=[this.active,...this.items.filter(item=>item!==this.active)];
    const messages=this.active.messages;
    messages.push({role:'user',content:text});
    this.job={type:'send',id:uid(),mode:this.mode,lean:!!this.lean,messages:context(messages,this.lean?1300:2900)};
    messages.push({role:'assistant',content:'',pending:true});
    return this.job;
  }
  receive(id,type,value=''){
    if(this.job?.id!==id)return false;
    const reply=this.active.messages.at(-1);
    if(type==='delta')reply.content+=value;
    else if(['error','stopped','done'].includes(type)){
      delete reply.pending;
      if(type==='error')reply.error=value;
      if(type==='stopped')reply.stopped=true;
      if(type==='done'&&!reply.content.trim())reply.error='模型没有返回文字，请重试。';
      this.job=null;
    }else return false;
    return true;
  }
  stop(){
    if(!this.busy)return null;
    const id=this.job.id;
    this.receive(id,'stopped');
    return {type:'stop',id};
  }
  retry(){
    if(this.busy||!this.active)throw Error('请先等待回复结束。');
    this.validate(this.active.messages.at(-2).content);
    const [last]=this.active.messages.splice(-2);
    return this.send(last.content);
  }
}
if(typeof module!=='undefined')module.exports={Chat,context,navigationState,codexSections,ReplyActivity};
