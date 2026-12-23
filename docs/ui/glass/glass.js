(() => {
  const NS='http://www.w3.org/2000/svg', root=document.documentElement;
  const svg=document.createElementNS(NS,'svg'); svg.setAttribute('width',0); svg.setAttribute('height',0); svg.style.position='absolute'; const defs=document.createElementNS(NS,'defs'); svg.append(defs); document.body.append(svg);
  let uid=0; const R=62, D=.13;
  function map(w,h,r,bezel){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h),d=im.data,hw=w/2,hh=h/2;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const px=i+.5-hw,py=j+.5-hh,ax=Math.abs(px),ay=Math.abs(py),qx=ax-(hw-r),qy=ay-(hh-r);let s,nx,ny;
      if(qx>0&&qy>0){const L=Math.hypot(qx,qy)||1;s=r-L;nx=qx/L;ny=qy/L}else if(qx>qy){s=hw-ax;nx=1;ny=0}else{s=hh-ay;nx=0;ny=1}
      nx*=px<0?-1:1;ny*=py<0?-1:1;const m=s<bezel?Math.pow(1-Math.max(0,s)/bezel,2.4):0,k=(j*w+i)*4;d[k]=128-nx*m*127;d[k+1]=128-ny*m*127;d[k+2]=128;d[k+3]=255}
    x.putImageData(im,0,0);return c.toDataURL()}
  const ch=(n,row)=>`<feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" type="matrix" values="${row}" result="${n}"/>`;
  function build(el){const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(!w||!h)return;const r=Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0,w/2,h/2);
    const f=document.createElementNS(NS,'filter');f.id='lg-'+(++uid);for(const[k,v]of[['color-interpolation-filters','sRGB'],['filterUnits','userSpaceOnUse'],['primitiveUnits','userSpaceOnUse'],['x',0],['y',0],['width',w],['height',h]])f.setAttribute(k,v);
    f.innerHTML='<feImage result="map" preserveAspectRatio="none"/>'+ch('r','1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0')+ch('g','0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0')+ch('b','0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0')+'<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>';
    const im=f.firstChild;for(const[k,v]of[['x',0],['y',0],['width',w],['height',h]])im.setAttribute(k,v);const bez=Math.min(Math.max(r,14)*1.05,Math.min(w,h)/2);im.setAttribute('href',map(w,h,r,bez));
    const s=R*Math.min(1,bez/30);[1+D,1,1-D].forEach((k,i)=>f.querySelectorAll('feDisplacementMap')[i].setAttribute('scale',(s*k).toFixed(1)));defs.append(f);el.style.setProperty('--lg',`url(#${f.id})`)}
  const pick='.side,.rail,.tabs,.depb,.menu,.clip,.panel,.pc,.find-box,.palette';
  const t=document.querySelector('.top'); if(t&&document.documentElement.dataset.size==='phone'){t.classList.add('lgt');const p=t.querySelector('.p');const rest=[...t.children].filter(x=>x!==p&&p&&(p.compareDocumentPosition(x)&4));p?.classList.add('pc');if(rest.length){const d=document.createElement('div');d.className='pair pc';t.append(d);rest.forEach(r=>d.append(r))}}
  const wrap=(el)=>{if(el.classList.contains('lgx'))return;el.classList.add('lgx');for(const k of['lg-b','lg-r']){const i=document.createElement('i');i.className=k;i.setAttribute('aria-hidden','true');el.append(i)}build(el)};
  root.classList.add('lg-on');
  if(document.querySelector('.side,.rail')){const a=document.createElement('div');a.className='aura';document.body.append(a)}
  document.querySelectorAll(pick).forEach(wrap);
  new MutationObserver(()=>document.querySelectorAll(pick).forEach(wrap)).observe(document.body,{childList:true,subtree:true});
})();
