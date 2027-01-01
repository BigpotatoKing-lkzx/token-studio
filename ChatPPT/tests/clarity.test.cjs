const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('interface text uses real font weights, without artificial outlines or condensed glyphs',()=>{
  const css=read('style.css')+'\n'+read('settings.css');
  const overrides=css.match(/-webkit-text-stroke\s*:[^;}]+|scaleX\([^)]+\)|BIZ UDGothic/gi)||[];
  assert.deepEqual(overrides,[]);
});

test('Windows shell icon has native frames for common taskbar and Explorer sizes',()=>{
  const ico=fs.readFileSync(path.join(__dirname,'../desktop/app.ico'));
  assert.equal(ico.readUInt16LE(2),1);
  const sizes=[];
  for(let i=0;i<ico.readUInt16LE(4);i++){
    const p=6+i*16;
    assert.equal(ico[p],ico[p+1]);
    assert.ok(ico.readUInt32LE(p+12)+ico.readUInt32LE(p+8)<=ico.length);
    sizes.push(ico[p]||256);
  }
  assert.deepEqual([16,20,24,32,40,48,64,128,256].filter(n=>!sizes.includes(n)),[]);
});

test('small sidebar icons retain a legible stroke and square drawing area',()=>{
  const rule=read('style.css').match(/\[data-mode\] #navigation svg\{([^}]+)\}/)[1];
  assert.match(rule,/width:20px;height:20px/);
  assert.match(rule,/stroke-width:1\.8/);
});

test('avatar crop never upscales and keeps sharp graphics lossless when they fit',()=>{
  const {avatarThumbnail,loadProfile}=require('../account.js');
  for(const [width,height,expected] of [[32,48,32],[720,480,256],[129,96,96]]){
    let draw,quality;
    const canvas={getContext(){return {set imageSmoothingQuality(v){quality=v},drawImage(...args){draw=args}}},toDataURL(type){return 'data:'+type+';base64,QUJD'}};
    const photo={width,height},side=Math.min(width,height);
    const avatar=avatarThumbnail(photo,canvas);
    assert.equal(canvas.width,expected);assert.equal(canvas.height,expected);
    assert.equal(quality,'high');
    assert.deepEqual(draw,[photo,(width-side)/2,(height-side)/2,side,side,0,0,expected,expected]);
    assert.equal(avatar,'data:image/png;base64,QUJD');
    assert.equal(loadProfile(JSON.stringify({avatar})).avatar,avatar);
  }
});

test('complex photos fit the existing avatar budget and decode after re-opening',()=>{
  const {avatarThumbnail,loadProfile}=require('../account.js');
  const canvas={getContext(){return {drawImage(){}}},toDataURL(type){
    return 'data:'+type+';base64,'+(type==='image/png'?'A'.repeat(260000):'QUJD');
  }};
  const avatar=avatarThumbnail({width:512,height:512},canvas);
  assert.equal(avatar,'data:image/webp;base64,QUJD');
  assert.equal(loadProfile(JSON.stringify({avatar})).avatar,avatar);
  canvas.toDataURL=()=>'data:image/png;base64,'+'A'.repeat(260000);
  assert.throws(()=>avatarThumbnail({width:512,height:512},canvas));
});

