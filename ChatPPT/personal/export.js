const Snapshot = (() => {
    const markers=['color','fill','stroke','stroke-width','fill-opacity','stroke-opacity','font-family','font-size'];
  const loadImage=url=>new Promise((ok,fail)=>{const img=new Image();img.onload=()=>ok(img);img.onerror=()=>fail(Error('图像内容无法解码'));img.src=url;});
  const svgUrl=xml=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
  async function drawFallback(ctx,root){
    const parent=root.getBoundingClientRect();
    const box=node=>{const r=node.getBoundingClientRect();return [r.left-parent.left,r.top-parent.top,r.width,r.height];};
    const range=document.createRange();
    function paintText(node,style){
      if(!node.textContent.trim())return;
      ctx.fillStyle=style.color;ctx.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');ctx.textBaseline='middle';
      const draw=(start,end)=>{
        range.setStart(node,start);range.setEnd(node,end);
        const r=range.getBoundingClientRect();if(!r.width||!r.height)return;
        ctx.fillText(node.textContent.slice(start,end),r.left-parent.left,r.top-parent.top+r.height*.52);
      };
      range.selectNodeContents(node);
      if(range.getClientRects().length<=1){draw(0,node.length);return;}
      let start=0,top=null;
      for(let i=0;i<node.length;i++){range.setStart(node,i);range.setEnd(node,i+1);const y=range.getBoundingClientRect().top;
        if(top!==null&&Math.abs(top-y)>2){draw(start,i);start=i;}top=y;}
      draw(start,node.length);
    }
    async function visit(node){
      if(node.nodeType===Node.TEXT_NODE){paintText(node,getComputedStyle(node.parentElement));return;}
      if(node.nodeType!==Node.ELEMENT_NODE)return;
      const st=getComputedStyle(node),[x,y,w,h]=box(node);
      if(st.display==='none'||st.visibility==='hidden'||!w||!h)return;
      if(node.localName==='img' && node.naturalWidth){
        ctx.save();ctx.beginPath();
        if(st.clipPath.startsWith('polygon(')){
          st.clipPath.slice(8,-1).split(',').forEach((pair,i)=>{
            const [a,b]=pair.trim().split(/\s+/).map(parseFloat);
            ctx[i?'lineTo':'moveTo'](x+w*a/100,y+h*b/100);
          });
        }else{
          const radius=parseFloat(st.borderTopLeftRadius);
          ctx.roundRect(x,y,w,h,st.borderTopLeftRadius.endsWith('%')?w*radius/100:radius);
        }
        ctx.clip();ctx.drawImage(node,x,y,w,h);ctx.restore();return;
      }
      if(node.localName==='svg'){
        const copy=node.cloneNode(true),src=[node,...node.querySelectorAll('*')],dst=[copy,...copy.querySelectorAll('*')];
        src.forEach((n,i)=>{const s=getComputedStyle(n);for(const k of markers)if(s.getPropertyValue(k))dst[i].style.setProperty(k,s.getPropertyValue(k));});
        copy.setAttribute('width',w);copy.setAttribute('height',h);
        ctx.drawImage(await loadImage(svgUrl(new XMLSerializer().serializeToString(copy))),x,y,w,h);return;
      }
      ctx.save();const radius=Math.min(parseFloat(st.borderTopLeftRadius)||0,w/2,h/2);
      ctx.beginPath();ctx.roundRect(x,y,w,h,radius);
      if(st.backgroundColor!=='rgba(0, 0, 0, 0)'){ctx.fillStyle=st.backgroundColor;ctx.fill();}
      if(parseFloat(st.borderTopWidth)&&st.borderTopStyle!=='none'){ctx.strokeStyle=st.borderTopColor;ctx.lineWidth=parseFloat(st.borderTopWidth);ctx.stroke();}
      if(st.overflow==='hidden')ctx.clip();
      if(node.localName==='select'){
        ctx.fillStyle=st.color;ctx.textBaseline='middle';ctx.font=st.fontSize+' '+st.fontFamily;
        ctx.fillText(node.selectedOptions[0]?.textContent||'',x+6,y+h/2);
      } else for(const child of node.childNodes)await visit(child);
      ctx.restore();
    }
    await visit(root);
  }

  async function save(root, filename) {
    await Promise.all([...root.querySelectorAll('img')].filter(img=>img.getClientRects().length).map(img=>img.decode()));
    const w=Math.ceil(root.getBoundingClientRect().width),h=Math.ceil(root.getBoundingClientRect().height);
    const ratio=Math.min(2,3200/w,6400/h),canvas=document.createElement('canvas');
    canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);
    const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
    const clone=root.cloneNode(true);
    [...clone.querySelectorAll('select')].forEach((node,i)=>{
      const raw=root.querySelectorAll('select')[i];for(const opt of node.options)opt.toggleAttribute('selected',opt.value===raw.value);
    });
    for(const hidden of clone.querySelectorAll('[hidden],.chart-tip'))hidden.remove();
    clone.style.minHeight=h+'px';
    const wrap=document.createElement('div');wrap.className='export-wrap';
    wrap.dataset.appearance=root.dataset.appearance;wrap.dataset.accent=root.dataset.accent;
    wrap.dataset.view=root.dataset.view;
    wrap.dataset.profileSurface=root.dataset.profileSurface;
    const style=document.createElement('style');style.textContent=document.getElementById('page-style').textContent;
    wrap.append(style,clone);
    const content=new XMLSerializer().serializeToString(wrap);
    const rootFont=getComputedStyle(document.documentElement).fontSize;
    const xml='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" style="font-size:'+rootFont+'" viewBox="0 0 '+w+' '+h+'"><foreignObject x="0" y="0" width="100%" height="100%">'+content+'</foreignObject></svg>';
    try {
      const image=await loadImage(svgUrl(xml));ctx.drawImage(image,0,0);
      if(ctx.getImageData(1,1,1,1).data[3]===0)throw Error('empty render');
    }catch {
      canvas.width=canvas.width;ctx.scale(ratio,ratio);await drawFallback(ctx,root);
    }
    const blob=await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('图片生成失败')),'image/png'));
    const link=document.createElement('a'),url=URL.createObjectURL(blob);
    link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    return canvas.width+' × '+canvas.height;
  }
  return {save};
})();
