const Charts = (() => {
  const ns='http://www.w3.org/2000/svg';
  function shape(tag,attrs={},text){
    const n=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
    if(text!==undefined)n.textContent=text;
    return n;
  }
  function axisNumber(value,kind){
    return kind==='fee'&&value<1e5?String(Number(value.toFixed(2))):Usage.scaled(value,2);
  }
  const md=date=>Number(date.slice(5,7))+'/'+Number(date.slice(8));
  const hourLabel=hour=>String(hour).padStart(2,'0')+':00';
  const hourRange=hour=>hourLabel(hour)+' ~ '+hourLabel(hour+1);
  const periodTitle=day=>day.hour===undefined?day.date:hourRange(day.hour);
  const money=cents=>'¥'+Usage.yuan(cents);
  const kinds={
    fee:{label:'消费金额',val:d=>d.cents/100,display:d=>money(d.cents),format:money},
    requests:{label:'API 请求次数',val:(d,field)=>d[field],display:(d,field)=>Usage.int(d[field])+' 次'},
    tokens:{label:'Tokens',val:d=>d.tokens,display:d=>Usage.int(d.tokens),format:Usage.int}
  };
  function tipNode(parent,className,content){
    const node=document.createElement('span');
    node.className=className;
    if(content!==undefined)node.textContent=content;
    parent.append(node);
    return node;
  }
  function renderTip(tip,day,kind,field,series){
    const def=kinds[kind];
    tip.classList.toggle('empty-fee',kind==='fee'&&day.cents===0);
    const header=tipNode(tip,'tip-head');
    tipNode(header,'tip-date',periodTitle(day));
    if(kind==='requests'){
      const row=tipNode(tip,'tip-row');
      tipNode(row,'tip-name','请求次数');tipNode(row,'tip-amount',Usage.int(day[field]));
      return;
    }
    tipNode(header,'tip-amount',def.display(day));
    for(const service of series){
      if(kind==='fee'&&!day[service.key])continue;
      const row=tipNode(tip,'tip-row');
      row.dataset.service=service.key;
      const label=tipNode(row,'tip-service');
      const swatch=tipNode(label,'tip-swatch');
      swatch.style.backgroundColor=service.color;
      tipNode(label,'tip-name',service.name);
      tipNode(row,'tip-amount',def.format(day[service.key]));
    }
  }
  let activeChart=null;
  function dismiss(){if(activeChart)activeChart.hide();}
  document.addEventListener('pointerdown',e=>{if(activeChart&&!activeChart.container.contains(e.target))dismiss();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();});
  function draw(container,days,kind,requestField='flash'){
    if(activeChart?.container===container)dismiss();
    const def=kinds[kind];
    const isFee=kind==='fee';
    const root=shape('svg',{class:'plot-svg',role:'group',tabindex:-1,'aria-label':def.label+'趋势图'}),tip=document.createElement('div');
    tip.className='chart-tip '+(isFee?'fee':kind)+'-tip';tip.setAttribute('role','tooltip');tip.hidden=true;container.replaceChildren(root,tip);
    const box=root.getBoundingClientRect(),w=Math.max(200,Math.round(box.width)),h=Math.round(box.height)||180;
    root.setAttribute('viewBox','0 0 '+w+' '+h);
    const values=days.map(d=>def.val(d,requestField));
    const max=Usage.ceiling(Math.max(...values),!isFee);
    const style=getComputedStyle(root),font=parseFloat(style.fontSize)||12;
    const tone=(name,fallback)=>style.getPropertyValue(name).trim()||fallback;
    const series=isFee?[
      {key:'serverFee',name:'server-tool-search',color:tone('--chart-search','#ffda78')},
      {key:'toolFee',name:'tool-search',color:'#800026'},
      {key:'flashFee',name:'deepseek-flash',color:tone('--chart-fee','#ff9a42')}
    ]:kind==='tokens'?[
      {key:'cacheHit',name:'输入（命中缓存）',color:tone('--chart-bar','#9fd7f6')},
      {key:'cacheMiss',name:'输入（未命中缓存）',color:tone('--chart-miss','#68bfff')},
      {key:'output',name:'输出',color:tone('--chart-output','#107aff')}
    ]:[];
    const labelColor=tone('--axis-label','#a6a6a7');
    const text=(x,y,t,anchor)=>shape('text',{x,y,fill:labelColor,'font-size':'1em','text-anchor':anchor},t);
    const top=Math.round(.8*font),bottom=h-Math.round(2*font),ph=bottom-top;
    const yTicks=[0,.5,1].map(t=>{
      const y=bottom-ph*t,label=text(0,y+font*.33,axisNumber(t*max,kind),'start');
      root.append(label);
      return {y,width:label.getComputedTextLength()};
    });
    const labelWidth=Math.max(...yTicks.map(tick=>tick.width));
    const left=Math.ceil(Math.max(labelWidth+font*2/3,isFee?font*10/3:0));
    const right=w-font,pw=right-left;
    const step=pw/days.length,width=step*.72;
    const xpos=i=>left+(i+.5)*step;
    const ypos=value=>bottom-(value/max)*ph;
    for(const {y} of yTicks){
      const stroke=y===bottom?tone('--axis-base','#6d6d6f'):tone('--axis-grid','#565658');
      root.append(shape('line',{x1:left,x2:right,y1:y,y2:y,stroke,'stroke-width':1}));
    }
    const ticks=Math.max(2,Math.min(4,Math.floor(pw/(font*5))));
    const positions=Array.from({length:ticks},(_,i)=>Math.round((days.length-1)*i/(ticks-1)));
    for(const i of [...new Set(positions)]){
      const tick=days[i].hour===undefined?md(days[i].date):hourLabel(days[i].hour);
      const halfLabel=tick.length*font*.29;
      root.append(text(Math.min(w-halfLabel,Math.max(halfLabel,xpos(i))),h-5,tick,'middle'));
    }
    if(kind==='requests'){
      const coords=values.map((value,i)=>[xpos(i),ypos(value)]);
      const slopes=coords.slice(1).map((p,i)=>p[1]-coords[i][1]);
      const tangents=coords.map((p,i)=>{
        if(i===0)return slopes[0];
        if(i===coords.length-1)return slopes[i-1];
        const before=slopes[i-1],after=slopes[i];
        return before*after<=0?0:2*before*after/(before+after);
      });
      let path='M'+coords[0].join(' ');
      for(let i=1;i<coords.length;i++){
        const a=coords[i-1],b=coords[i];
        path+=' C'+(a[0]+step/3)+' '+(a[1]+tangents[i-1]/3)+' '+(b[0]-step/3)+' '+(b[1]-tangents[i]/3)+' '+b.join(' ');
      }
      root.append(shape('path',{d:path+' L'+coords.at(-1)[0]+' '+bottom+' L'+coords[0][0]+' '+bottom+' Z',fill:tone('--chart-area','#679ad4')}),
        shape('path',{d:path,fill:'none',stroke:tone('--chart-blue','#107aff'),'stroke-width':1.5,'stroke-linecap':'round'}));
    }else{
      const defs=shape('defs');root.append(defs);
      const bottomUp=[...series].reverse();
      days.forEach((d,i)=>{
        const value=values[i];if(!value)return;
        const x=xpos(i)-width/2,y=ypos(value),height=bottom-y,r=Math.min(3,width/4,height/2);
        const path='M'+x+' '+bottom+' V'+(y+r)+' Q'+x+' '+y+' '+(x+r)+' '+y+' H'+(x+width-r)+' Q'+(x+width)+' '+y+' '+(x+width)+' '+(y+r)+' V'+bottom+' Z';
        const id=container.id+'-bar-'+i,clip=shape('clipPath',{id});
        clip.append(shape('path',{d:path}));defs.append(clip);
        const bar=shape('g',{'data-series':kind,'clip-path':'url(#'+id+')'});root.append(bar);
        const total=isFee?d.cents:d.tokens;
        let stacked=0;
        for(const part of bottomUp){
          if(!d[part.key])continue;
          const partHeight=height*d[part.key]/total;
          stacked+=partHeight;
          bar.append(shape('rect',{x,y:bottom-stacked,width,height:partHeight,fill:part.color,'data-part':part.key}));
        }
      });
    }
    const guide=shape('line',{class:'plot-guide',y1:top,y2:bottom,stroke:labelColor,'stroke-opacity':.38,'stroke-dasharray':'3 3','pointer-events':'none','aria-hidden':'true',hidden:''});
    root.append(guide);
    const point=kind==='requests'?shape('circle',{class:'plot-point',r:2.9,fill:'#d9dce3',stroke:'#5379e7','stroke-width':2,'pointer-events':'none',hidden:''}):null;
    if(point)root.append(point);
    const hits=days.map((day,i)=>{
      const target=shape('rect',{class:'plot-hit',x:left+i*step,y:top,width:step,height:ph,tabindex:i===0?0:-1,
        role:'img','data-index':i,'data-date':day.date,'aria-label':[periodTitle(day),def.label+' '+def.display(day,requestField),
          ...series.filter(part=>!isFee||day[part.key]).map(part=>part.name+' '+def.format(day[part.key]))].join('，')});
      root.append(target);return target;
    });
    let shown=-1,tabStop=0;
    function hide(){
      tip.hidden=true;guide.setAttribute('hidden','');shown=-1;
      point?.setAttribute('hidden','');
      if(activeChart?.container===container)activeChart=null;
    }
    const chart={container,hide};
    function show(e){
      const target=e.target;
      if(!target.classList.contains('plot-hit')){hide();return;}
      const i=Number(target.dataset.index),x=xpos(i);
      if(activeChart!==chart){dismiss();activeChart=chart;}
      if(shown!==i){
        const day=days[i];tip.replaceChildren();
        renderTip(tip,day,kind,requestField,series);
        guide.setAttribute('x1',x);guide.setAttribute('x2',x);guide.removeAttribute('hidden');
        if(point){point.setAttribute('cx',x);point.setAttribute('cy',ypos(values[i]));point.removeAttribute('hidden');}
        tip.hidden=false;shown=i;
      }
      const tw=tip.offsetWidth,th=tip.offsetHeight,gap=isFee&&days[i].cents?font*.95:font*5/6;
      const before=x-gap-tw,after=x+gap;
      const tx=(x>w/2&&before>=2)||after+tw>w-2?before:after;
      const anchorY=typeof e.clientY==='number'?e.clientY-root.getBoundingClientRect().top:(ypos(values[i])+bottom)/2;
      const ty=anchorY-th*.45;
      tip.style.left=Math.max(2,Math.min(tx,w-tw-2))+'px';
      tip.style.top=Math.max(2,Math.min(ty,h-th-2))+'px';
    }
    root.addEventListener('pointerover',show);root.addEventListener('pointermove',show);root.addEventListener('pointerdown',show);
    root.addEventListener('focusin',e=>{
      if(!e.target.classList.contains('plot-hit'))return;
      hits[tabStop].setAttribute('tabindex','-1');tabStop=Number(e.target.dataset.index);
      hits[tabStop].setAttribute('tabindex','0');show(e);
    });
    root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget))hide();});
    root.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hide();});
    root.addEventListener('keydown',e=>{
      const direction={ArrowLeft:-1,ArrowRight:1}[e.key];
      if(!direction||!e.target.classList.contains('plot-hit'))return;
      e.preventDefault();
      hits[Number(e.target.dataset.index)+direction]?.focus();
    });
  }
  return {draw,shape,dismiss,hourRange};
})();
