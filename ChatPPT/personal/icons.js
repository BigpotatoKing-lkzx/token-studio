const Charts = (() => {
  const ns='http://www.w3.org/2000/svg';
  function shape(tag,attrs={},text){
    const n=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
    if(text!==undefined)n.textContent=text;
    return n;
  }
  return {shape};
})();
