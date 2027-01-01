'use strict';
// Synthetic, local-only source material. Nothing is inserted into pocket.v1 on startup.
const exampleGroups=[
  ['walk','chat','城市漫游手册',[
    ['沿河散步路线与停留点安排','帮我排一条两小时的河岸散步路线。','从旧钟楼出发，走过白桥，到河滨书屋歇脚。\n\n• 旧钟楼到白桥，慢走 35 分钟\n• 过桥拍照和看水鸟，20 分钟\n• 沿树荫走到书屋，35 分钟\n• 喝茶看书，预留 30 分钟'],
    ['第一版路线试走反馈','试走后发现中途休息太少，怎么调整？','在河湾长椅加一次十分钟的停留，把书屋时间缩短十分钟。把台阶旁的缓坡也标在图上，方便推车的人。'],
    ['给老车站写一段双语导览','给旧车站的入口牌写一句中英双语导览。','从这座小站出发，沿着旧铁轨，听河水讲一段往事。\n\nFollow the old tracks from this little station and listen to the river tell its story.'],
    ['雨天备选路线','河畔下雨，想换一条室内路线。','从钟楼旁的拱廊进入旧车站，参观候车厅的摄影展，再到书屋二层。出发前确认开放时间。'],
    ['街角咖啡店采访提纲','我准备采访街角咖啡店的老板。','可以从三个问题开始。第一杯咖啡卖给了谁？雨天来店里的人会坐在哪里？十年后你最希望街角留下什么？'],
    ['周末摄影清单与时间安排','有哪些画面能让这条路线更有故事感？','上午拍站台长椅的斜影，中午拍桥下的反光。傍晚回到书屋，隔着窗户拍第一盏亮起的灯。'],
    ['折页地图版式调整','三折页的地图放在哪一面？','把连续路线画在打开后的内三面。外侧一面放封面，一面列交通和开放时间，最后一面做空白盖章区。'],
    ['整理步行小组的意见','大家想多休息、少绕路，还希望留时间拍照。','把途中停留集中在白桥和书屋，取消逆行的支线，再在桥边留出固定的拍照时间。'],
    ['试印版检查清单','第一次试印前要检查什么？','核对折线、出血和阅读方向。按实际尺寸打印一份，折好后确认每个地点的名称和编号仍能完整看到。'],
    ['给志愿者的集合通知','写一条给周六试走志愿者的提醒。','周六上午九点在旧钟楼北门集合，带好水和雨具。我们会沿河走两小时，结束后在书屋交换记录。'],
    ['路线封面标题备选','再给三个轻松的封面标题。','《慢慢走到河边》《白桥的另一头》《在小城散个步》'],
    ['无障碍路径标注','地图上怎么表示缓坡？','用实线标示主路，在每个坡道入口加上坡度和通行宽度。图例中单独注明台阶与缓坡。']
  ]],
  ['garden','chat','屋顶花园',[
    ['春季播种计划（第三版）','只有四个花盆，春季该怎么安排？','按日照把四盆分成两组。向阳的位置留给迷迭香和番茄，半阴处尝试薄荷和生菜。'],
    ['花箱布局与通道留空','狭长的屋顶如何安排花箱？','先画出出入口和排水口，把通道留出来。确认屋顶承重与当地要求后，再确定花箱材质和摆放方式。'],
    ['整理一周的浇水记录','浇水记录表应该保留哪些列？','建议记录日期、花盆编号、土壤干湿、用水量和天气，另加一列备注，方便比较阴雨天和晴天。'],
    ['给植物做小名牌','设计一张小名牌的文案。','薄荷 · 喜欢明亮的散射光。靠近一点，闻闻清凉的叶片。'],
    ['种子交换活动海报','想办一次邻里种子交换活动。','带来一包种子，带走一个春天。周日下午，来屋顶交换你收藏的种子和栽培故事。'],
    ['记录新叶的颜色变化','怎么把每周拍的照片整理在一起？','固定同一个角度和拍摄时段，每周挑选一张正面照，用日期命名，月底排成四格。'],
    ['薄荷的生长日记','帮我拟一段简短的自然笔记。','清晨，薄荷顶端展开了两片浅绿的新叶。昨晚的雨珠停在细小的叶脉之间。']
  ]],
  ['radio','chat','周末电台',[
    ['第六期节目提纲','用声音介绍小城的一天，怎么分段？','清晨从菜场的叫卖声开始，午后切到河边的风，夜晚在末班车的报站声里收尾。'],
    ['修改片头旁白','给节目写一句片头。','合上地图，戴上耳机。今天，我们沿着声音走一遍这座城。'],
    ['听众来信选题','帮我列出三个征集来信的主题。','窗外的第一声鸟鸣、一家老店的关门声、你最想留住的日常声音。'],
    ['访谈录音整理','一段访谈录音要怎么整理？','先标记每段话的时间和主题，再选出能独立理解的段落。发布前请受访者确认内容。'],
    ['雨夜录音笔记','给雨夜的片段写一句介绍。','雨沿着铁皮屋檐滑下，敲出一段忽快忽慢的节拍。']
  ]],
  ['clock','codex','桌面时钟',[
    ['修复倒计时误差','倒计时每过一分钟就慢一点，怎么处理？','保存结束时刻。刷新时，用结束时刻减去当前时间重新计算剩余秒数，避免累积每次计时回调的延迟。'],
    ['增加键盘操作','给计时器加两条快捷键建议。','空格键开始或暂停，R 重置。焦点在输入框里时，保留原本的编辑行为。'],
    ['深色主题对比检查','如何验证深色主题？','检查数字、禁用按钮和键盘焦点，加上窄屏和高缩放两组截图，确认分钟和秒之间不会意外换行。']
  ]]
].map(([key,mode,name,entries])=>({key,mode,name,rows:entries.map(([title,question,reply],index)=>({
  id:'example-'+key+'-'+index,mode,title,question,reply,example:true
}))}));
function exampleMatches(row,term){
  return [row.title,row.question,row.reply].some(text=>text.toLowerCase().includes(term.toLowerCase()));
}
function examplesEnabled(value,chat){
  return value===null?!chat.unreadable&&!chat.items.length&&!chat.projects.length:value==='1';
}
function exampleChat(id,Store){
  const row=exampleGroups.flatMap(g=>g.rows).find(r=>r.id===id);
  if(!row)return null;
  const {mode,title}=row;
  const messages=[{role:'user',content:row.question},{role:'assistant',content:row.reply}];
  const session=new Store(JSON.stringify({mode,active:id,items:[{mode,id,title,messages}]}));
  session.sample=true;
  return session;
}
if(typeof module!=='undefined')module.exports={exampleGroups,exampleMatches,examplesEnabled,exampleChat};
const sampleSessions=new Map();
// Only the built-in IDs and flags persist. A sample conversation remains temporary.
const exampleStateKey='pocket.example-flags';
const exampleRows=exampleGroups.flatMap(g=>g.rows);
function loadExampleFlags(value){
  let fields;
  try{fields=JSON.parse(value);}catch{return;}
  for(const row of exampleRows){
    row.pinned=fields?.[row.id]?.pinned===true;
    row.archived=fields?.[row.id]?.archived===true;
  }
}
function saveExampleFlags(){
  const fields=exampleRows.filter(r=>r.pinned||r.archived)
    .map(({id,pinned,archived})=>[id,{pinned,archived}]);
  return write(exampleStateKey,JSON.stringify(Object.fromEntries(fields)));
}
function specialExamples(mode,q,archived){
  if(!showExamples)return [];
  return exampleRows.filter(row=>row.mode===mode&&(archived?row.archived:row.pinned&&!row.archived)&&
    !saved.items.some(i=>i.id===row.id)&&(!q||exampleMatches(row,q)));
}
let showExamples=false;
if(typeof document!=='undefined'){
  loadExampleFlags(read(exampleStateKey));
  const pref=read('pocket.examples');
  showExamples=examplesEnabled(pref,saved);
  if(pref===null&&!saved.unreadable)write('pocket.examples',showExamples?'1':'0');
}
function findExample(id){
  if(!showExamples||!id||!id.startsWith('example-')||saved.items.some(r=>r.id===id))return null;
  if(exampleRows.some(r=>r.id===id&&r.archived))return null;
  if(!sampleSessions.has(id)){
    const tmp=exampleChat(id,Chat);
    if(!tmp)return null;
    sampleSessions.set(id,tmp);
  }
  return sampleSessions.get(id);
}
function exampleHistory(root,term=''){
  if(!showExamples||!term&&!['all','projects'].includes(listScope))return 0;
  let count=0;
  for(const project of exampleGroups.filter(g=>g.mode===db.mode)){
    const list=project.rows.filter(r=>!r.pinned&&!r.archived&&!saved.items.some(item=>item.id===r.id)&&(!term||exampleMatches(r,term)||project.name.includes(term)));
    if(!list.length)continue;
    count+=list.length;
    const groupKey='demo:'+project.key,closed=!term&&folded.has(groupKey);
    const group=element('div','group demo-group');
    const head=element('button',closed?'folded':'',project.name);
    head.dataset.hint='虚构示例项目 · '+(closed?'展开':'收起');
    head.setAttribute('aria-expanded',String(!closed));
    icon(head,'down');head.append(head.querySelector('svg'));
    head.onclick=()=>{if(term)return;if(closed)folded.delete(groupKey);else folded.add(groupKey);historyList();};
    if(term)head.disabled=true;
    group.append(head);root.append(group);
    if(closed)continue;
    const full=term||extended.has(groupKey);
    for(const [index,row] of (full?list:list.slice(0,10)).entries()){
      const current=db.sample&&db.active?.id===row.id;
      const holder=element('div','item example-row'+(current?' current':''));
      const link=element('button','',row.title);
      link.dataset.example=row.id;link.title=row.title;
      link.onclick=()=>openRow(row.id);
      if(current)link.setAttribute('aria-current','page');
      holder.append(link);
      if(index===1&&!sampleSessions.has(row.id)&&!term&&project.key==='walk')holder.append(element('i','sample-dot'));
      addRowTools(holder,row,link);
      root.append(holder);
    }
    if(!term&&list.length>10){
      const more=element('button','expand-sample',full?'收起':'展开显示');
      more.onclick=()=>{if(full)extended.delete(groupKey);else extended.add(groupKey);historyList();};
      root.append(more);
    }
  }
  return count;
}
function toggleExamples(enabled){
  showExamples=enabled;
  if(!enabled){
    if(db.sample){
      if(db.busy)stop();
      db=saved;box.value=drafts.get(draftKey())||'';
      render();resize();track();
    }
    for(const id of sampleSessions.keys())drafts.delete(id);
    sampleSessions.clear();
  }
  historyList();
}
function saveExample(){
  if(!db.sample||db.busy||saved.unreadable)return;
  const row={...db.active,id:uid(),messages:db.active.messages.map(m=>({...m})),project:null};
  saved.items.unshift(row);
  if(box.value)drafts.set(row.id,box.value);
  openRow(row.id);
  toast('已保存为单独的聊天。');
}
