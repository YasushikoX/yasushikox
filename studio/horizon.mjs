// The landscape. One ridge per month of the last year; busier days make higher peaks.
export const W=830,H=440,Y=342,T=60;
const rnd=seed=>()=>((seed=(seed*16807)%2147483647)-1)/2147483646, r1=n=>Math.round(n*10)/10;
const hex=(a,b,t)=>{const p=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),A=p(a),B=p(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const noise=seed=>{const r=rnd(seed),v=Array.from({length:997},r);return x=>{const i=Math.floor(x),s=smooth(x-i);return v[((i%997)+997)%997]*(1-s)+v[(((i+1)%997)+997)%997]*s}};
// each list is one colour through sunset, night, first light and morning
export const themes={
 dark:{sky:[['#1d1a4a','#070b20','#1a2154','#2b2a66'],['#43307a','#0c1638','#3a4a90','#5a4f9c'],['#8c4a94','#162a5c','#7a78bb','#a873ab'],['#e2718f','#27457f','#d79bb8','#f0949c'],['#ffc08a','#4f74aa','#ffdcc0','#ffd3a2']],
  near:['#120d2b','#040814','#12152f','#17122f'],warm:['#ffb48a','#9fc0ff','#ffd9c4','#ffc9a0'],cool:['#2a1650','#050a1e','#262a63','#2f1f55'],snow:['#ffd9cf','#b9cdf5','#ffeaea','#ffe2cf'],ink:['#fff','#eef3ff','#fff','#fff'],cloud:['#ff9fa0','#2f4a86','#f3b9c8','#ffb7a4'],water:['#241a48','#060c20','#23285a','#2c2454'],night:1},
 light:{sky:[['#4f83cf','#3d86d6','#4b82d2','#5d80cf'],['#86aee6','#6eaeea','#83ade8','#97a9e2'],['#dcdcf0','#b7d9f6','#dbdcf2','#e6d5e8'],['#f9d8d2','#d8ebf9','#f6dadb','#fbd0c6'],['#ffe9c8','#eff8fd','#fff0dc','#ffe3b8']],
  near:['#27325f','#1c4260','#2a3566','#33305f'],warm:['#fff0d6','#ffffff','#ffeedd','#ffe6c8'],cool:['#54619c','#3f78a6','#5865a4','#6a5f9c'],snow:['#fffaf4','#ffffff','#fffaf8','#fff6ec'],ink:['#fff','#fff','#fff','#fff'],cloud:['#fff1ea','#ffffff','#fff3f0','#ffeadf'],water:['#7f97c6','#6fa9d3','#8398ca','#8d92c4'],night:0}};
export function scene({days,theme='dark',name,label,view=[0,0,W,H],caption=''}){
 const C=themes[theme]; let css='',defs='';
 const K=C.night?'0%,8%{A}26%,54%{B}70%,76%{C}90%{D}100%{A}':'0%,6%{A}22%,40%{D}56%{C}76%,82%{B}100%{A}';
 const key=(n,p,c)=>{css+=`@keyframes ${n}{${K.replace(/[ABCD](?=})/g,m=>`${p}:${c['ABCD'.indexOf(m)]}`)}}.${n}{${p}:${c[0]};animation:${n} ${T}s linear infinite}`};
 C.sky.forEach((c,i)=>key('s'+i,'stop-color',c)); key('wm','stop-color',C.warm);key('cl','stop-color',C.cool);key('sn','fill',C.snow);key('cd','stop-color',C.cloud);key('wt','fill',C.water);key('nr','fill',C.near);
 // light comes from the right at sunset, from above at night, from the left in the morning
 key('lr','opacity',[1,.5,.12,.6]);key('ll','opacity',[.12,.42,1,.7]);
 defs+=`<linearGradient id="sky" x1="0" y1="0" x2="0" y2="${Y}" gradientUnits="userSpaceOnUse">${[0,.3,.58,.82,1].map((o,i)=>`<stop offset="${o}" class="s${i}"/>`).join('')}</linearGradient>
<linearGradient id="W" x1="0" y1="0" x2="0" y2="1"><stop class="wm" stop-opacity=".62"/><stop offset=".55" class="wm" stop-opacity=".2"/><stop offset="1" class="wm" stop-opacity="0"/></linearGradient>
<linearGradient id="C" x1="0" y1="0" x2="0" y2="1"><stop class="cl" stop-opacity=".62"/><stop offset=".6" class="cl" stop-opacity=".22"/><stop offset="1" class="cl" stop-opacity="0"/></linearGradient>
<linearGradient id="cg"><stop class="cd" stop-opacity="0"/><stop offset=".5" class="cd" stop-opacity=".75"/><stop offset="1" class="cd" stop-opacity="0"/></linearGradient>
<radialGradient id="mist"><stop class="s4" stop-opacity=".5"/><stop offset=".5" class="s4" stop-opacity=".2"/><stop offset="1" class="s4" stop-opacity="0"/></radialGradient>`;
 // ---------- ridges ----------
 const days360=days.slice(-360),months=Array.from({length:12},(_,k)=>days360.slice(k*30,k*30+30)), max=Math.log1p(Math.max(1,...days.map(d=>d.contributionCount)));
 const ridges=months.map((m,k)=>{
  const c=m.map(d=>Math.log1p(d.contributionCount)/max); while(c.length<28)c.push(c.at(-1)??0);
  const n=noise(911+k*77),far=k/(months.length-1); // 1 = this month, farthest away
  const at=x=>{const p=Math.max(0,Math.min(1,(x-60)/710))*(c.length-1);let s=0,w=0;c.forEach((v,i)=>{const g=Math.exp(-((i-p)**2)/3.2);s+=v*g;w+=g});return s/w};
  const pts=[],stepX=far>.6?3:2.5;
  for(let x=-24;x<=W+24;x+=stepX){let f=0,amp=.55,fr=1/(92+far*30);for(let o=0;o<7;o++){const v=1-Math.abs(2*n(x*fr+o*61+40)-1);f+=v*v*amp;amp*=.46;fr*=2.07}
   const tall=218*far**1.15+30; let y=Y-Math.max(3,tall*(.18+at(x)*.95)*(.22+f*.8)+far*12+(1-far)*3);
   // summits may touch the name, never cover it
   const open=smooth((Math.abs(x-415)-300)/50),roof=143-open*48,soft=34;if(y<roof+soft)y=roof+soft*Math.exp(-(roof+soft-y)/soft);pts.push([x,y])}
  return {far,pts,seed:k*131+7}}).reverse();
 const poly=p=>'M'+p.map(a=>r1(a[0])+' '+r1(a[1])).join('L')+'z';
 function faces(r){ // split every summit into a lit and a shaded side, with spurs running down both
  const p=r.pts,R=rnd(r.seed+3),peaks=[];const reach=r.far>.7?9:6;
  for(let i=reach;i<p.length-reach;i++){let top=true;for(let j=-reach;j<=reach;j++)if(p[i+j][1]<p[i][1]||(p[i+j][1]===p[i][1]&&j<0))top=false;if(top&&Y-p[i][1]>24&&(!peaks.length||i-peaks.at(-1)>reach*1.6))peaks.push(i)}
  let W_='',C_='',S='',L_='';const crease=(x,y,k)=>{const o=[[x,y]];let dir=R()<.5?-1:1;const lean=(R()-.5)*.4,h=Y-y;while(y<Y){const dy=(3+R()*9)*(h/90+.45);y=Math.min(Y,y+dy);x+=dir*dy*(.2+R()*.7)*k+lean*dy*k;if(R()<.8)dir=-dir;o.push([x,y])}return o};
  // valleys between summits are creased too, so neighbouring faces meet along a broken line
  const low=(u,v)=>{let m=u;for(let j=u;j<=v;j++)if(p[j][1]>p[m][1])m=j;return m},val=peaks.map((i,q)=>low(q?peaks[q-1]:0,i));val.push(low(peaks.at(-1)??0,p.length-1));
  const gully=val.map(i=>crease(p[i][0],p[i][1],.8));
  peaks.forEach((i,q)=>{const a=val[q],b=val[q+1],[px,py]=p[i],h=Y-py,spine=crease(px,py,1);
   W_+=poly([...p.slice(i,b+1),...gully[q+1],...[...spine].reverse()]);L_+=poly([...p.slice(a,i+1),...spine,...[...gully[q]].reverse()]);
   for(let k=1;k<spine.length-1;k++){const [sx,sy]=spine[k],wR=(p[b][0]-px)*((sy-py)/h),wL=(px-p[a][0])*((sy-py)/h),d=(Y-sy)*(.2+R()*.38);if(sy>Y-14)break;
    if(wR>4)C_+=poly([[sx,sy],[sx+wR*(.35+R()*.3),sy+d*.55],[sx+wR*(.5+R()*.4),sy+d],[sx+wR*.16,sy+d*.5]]);
    if(wL>4)C_+=poly([[sx,sy],[sx-wL*(.35+R()*.3),sy+d*.55],[sx-wL*(.5+R()*.4),sy+d],[sx-wL*.16,sy+d*.5]])}
   if(r.far>.66&&Y-py>92){ // snow: a cap with long and short tongues, then loose streaks in the gullies
    const deep=(Y-py-70)*.36,line=py+deep;let l=i,m=i;while(l>a&&p[l][1]<line)l--;while(m<b&&p[m][1]<line)m++;const x0=p[l][0],x1=p[m][0],edge=[];let x=x1,down=true;
    while(true){x-=2.5+R()*7;if(x<=x0+2)break;const e=Math.min(1,4*(x-x0)*(x1-x)/((x1-x0)**2)+.12);edge.push([x,down?line+(2+R()**2.2*deep*.95)*e:line-(3+R()*deep*.42)*e]);down=!down}
    S+=poly([...p.slice(l,m+1),...edge]);
    for(let k=0;k<5;k++){const sx=x0+(x1-x0)*R(),sy=line+deep*(.15+R()*.8),hh=4+R()*deep*.5,side=sx>px?1:-1;S+=poly([[sx,sy],[sx+side*hh*.34+1,sy+hh*.5],[sx+side*hh*.62,sy+hh],[sx+side*hh*.16-.6,sy+hh*.52]])}}});
  return {W_,C_,S,L_}}
 const pine=(x,y,h,R)=>{let d=`M${r1(x)} ${r1(y-h)}`;const n=h>26?7:h>12?5:3,side=[];for(let i=1;i<=n;i++){const t=i/n,w=h*.2*t**.85*(.8+R()*.4)+.5;side.push([w,y-h+h*.93*t],[w*.5,y-h+h*.93*t-h*.035])}side.forEach(([w,yy],i)=>d+=`L${r1(x+w)} ${r1(yy)}`);d+=`L${r1(x+.5)} ${r1(y+1)}L${r1(x-.5)} ${r1(y+1)}`;side.reverse().forEach(([w,yy])=>d+=`L${r1(x-w*(.85+R()*.3))} ${r1(yy)}`);return d+'z'};
 const total=ridges.length;
 ridges.forEach((r,i)=>{const t=i/(total-1);const base=[0,1,2,3].map(p=>hex(hex(C.sky[3][p],C.sky[1][p],.42+.12*t),C.near[p],.05+t**1.05*.95)),foot=[0,1,2,3].map(p=>hex(base[p],C.sky[4][p],.62*(1-t)**1.2+.02));
  key('a'+i,'stop-color',base);key('b'+i,'stop-color',foot);const top=Math.min(...r.pts.map(p=>p[1]));
  defs+=`<linearGradient id="g${i}" x1="0" y1="${r1(top)}" x2="0" y2="${Y}" gradientUnits="userSpaceOnUse"><stop class="a${i}"/><stop offset="1" class="b${i}"/></linearGradient>`;
  const d='M-24 '+(Y+2)+r.pts.map(p=>`L${r1(p[0])} ${r1(p[1])}`).join('')+`L${W+24} ${Y+2}z`;let extra='';
  if(r.far>.42){const f=faces(r),o=(.4+.6*smooth((r.far-.42)/.4));defs+=`<clipPath id="k${i}"><path d="${d}"/></clipPath>`;
   extra=`<g clip-path="url(#k${i})" opacity="${r1(o)}">${f.S?`<path d="${f.S}" class="sn" opacity=".92"/>`:""}<g class="lr"><path d="${f.W_}" fill="url(#W)"/><path d="${f.L_}" fill="url(#C)"/></g><g class="ll"><path d="${f.L_}" fill="url(#W)"/><path d="${f.W_}" fill="url(#C)"/></g><path d="${f.C_}" fill="url(#C)" opacity=".55"/></g>`}
  let trees='';if(r.far<.5){const R=rnd(r.seed+9),n=noise(r.seed+21),big=3.5+(1-r.far)*7;for(let x=-10;x<W+10;x+=1.4+R()*big*.5){const g=n(x/34)*.7+n(x/11)*.3;if(g<.42+r.far*.25)continue;const q=r.pts[Math.min(r.pts.length-1,Math.max(0,Math.round((x+24)/2.5)))];trees+=pine(x,q[1]+1.5,big*(.55+R()*.75)*(.6+g*.7),R)}}
  r.svg=`<g class="r" style="--d:${r1(1+t*5)}px"><path d="${d}${trees}" fill="url(#g${i})"/>${extra}</g>`});
 // the sun sets in the deepest gap of the skyline, whatever this year's mountains look like
 const skyline=x=>Math.min(...ridges.map(r=>r.pts.reduce((a,b)=>Math.abs(b[0]-x)<Math.abs(a[0]-x)?b:a)[1]));let gap=560,best=-1;for(let x=500;x<=620;x+=5){const v=(skyline(x-22)+skyline(x-11)+skyline(x)*2+skyline(x+11)+skyline(x+22))/6-Math.abs(x-560)*.06;if(v>best){best=v;gap=x}}
 // Sun and moon each ride a real circle at a constant speed: up on the left, down on the right.
 // The sun's circle peaks just under the name, the moon's passes over it.
 const orbit=(cy,R,end,rise,set,now)=>{ // degrees from the top of the circle, by percent of the loop
  const speed=now===undefined?2*end/(set-rise):(now+end)/(100-rise),down=now===undefined?set:(end-now)/speed;
  const at=now===undefined?t=>t<rise||t>down?null:-end+(t-rise)*speed:t=>t<=down?now+t*speed:t<rise?null:-end+(t-rise)*speed;
  const f=n=>n.toFixed(2),fade=now===undefined?`0%,${f(rise)}%{opacity:0}${f(rise+6)}%,${f(down-6)}%{opacity:1}${f(down)}%,100%{opacity:0}`:`0%,${f(down-5)}%{opacity:1}${f(down)}%,${f(rise)}%{opacity:0}${f(rise+5)}%,100%{opacity:1}`,turn=now===undefined?`0%,${f(rise)}%{transform:rotate(${-end}deg)}${f(down)}%,100%{transform:rotate(${end}deg)}`:`0%{transform:rotate(${f(now)}deg)}${f(down)}%{transform:rotate(${end}deg)}${f(down+.01)}%,${f(rise)}%{transform:rotate(${-end}deg)}100%{transform:rotate(${f(now)}deg)}`;
  // its light on the water stays right below it
  let glide='';for(let t=0;t<=100;t+=2){const g=at(t);glide+=g===null?`${t}%{transform:translateX(${t<rise&&now===undefined||now!==undefined&&t>(down+rise)/2?-90:920}px);opacity:0}`:`${t}%{transform:translateX(${r1(415+R*Math.sin(g*Math.PI/180))}px);opacity:${r1(smooth((end-Math.abs(g))/14))}}`}
  return {turn:turn+fade,glide,top:cy-R,cy,start:now??-end}};
 const now=Math.asin((gap-415)/415)*180/Math.PI,sun=orbit(600,415,55,C.night?66:36,0,now),moon=orbit(1085,1045,25.5,17,67);
 // ---------- foreground: two wooded banks frame the lake ----------
 const R=rnd(4242);const [vx,vy,vw,vh]=view,rx=vx+vw-W;let bankL=`M-10 ${Y+7}V${Y-14}C40 ${Y-15} 92 ${Y-8} 150 ${Y-3}C186 ${Y} 214 ${Y+1} 236 ${Y+3}C160 ${Y+6} 60 ${Y+8} -10 ${Y+7}z`,bankR=`M${W+10} ${Y+7}V${Y-18}C${W-46} ${Y-18} ${W-96} ${Y-9} ${W-140} ${Y-4}C${W-170} ${Y-1} ${W-190} ${Y+1} ${W-206} ${Y+3}C${W-140} ${Y+6} ${W-60} ${Y+8} ${W+10} ${Y+7}z`;
 for(const [x0,x1,h0,h1,n] of [[-6,150,74,12,30],[W-138,W+6,14,92,28]])for(let i=0;i<n;i++){const t=(i+R()*.8)/n,x=x0+(x1-x0)*t,h=(h0+(h1-h0)*t)*(.5+R()*.62),e=x0<0?t:1-t;const tree=pine(x,Y-12+e*10,h,R);x0<0?bankL+=tree:bankR+=tree}
 // ---------- sky ----------
 const q=rnd(77),dot=(x,y,r,o)=>`<circle cx="${r1(x)}" cy="${r1(y)}" r="${r.toFixed(2)}" opacity="${r1(o)}"/>`;
 const stars=C.night?`<g class="nt"><g transform="rotate(-24 415 130)"><ellipse cx="430" cy="120" rx="470" ry="46" fill="url(#mw)"/><ellipse cx="470" cy="116" rx="260" ry="20" fill="url(#mw)"/><g fill="#dfe8ff">${Array.from({length:230},()=>dot(430+(q()+q()-1)*470,120+(q()+q()+q()-1.5)*48,.28+q()**4*.6,.3+q()*.6)).join('')}</g></g>${[0,1,2,3].map(g=>`<g class="tw" fill="${['#fff','#dbe6ff','#fff3e0','#fff'][g]}" style="animation-delay:${-g*1.6}s">${Array.from({length:36},()=>dot(q()*W,6+q()**1.3*225,.4+q()**4*1.1,.4+q()*.6)).join('')}</g>`).join('')}<path d="M0 0h78" stroke="url(#met)" stroke-width="1.4" stroke-linecap="round" class="met"/></g>`:'';
 const cr=rnd(303);const lens=(x,y,w,h)=>{let d=`M${r1(x-w)} ${r1(y)}`;const n=6;for(let i=1;i<=n;i++){const t=i/n,e=Math.sin(t*Math.PI)*h*(.6+cr()*.6);d+=`Q${r1(x-w+2*w*(t-.5/n))} ${r1(y-e*1.3-h*.12)} ${r1(x-w+2*w*t)} ${r1(i===n?y:y-e*.8)}`}return d+`Q${r1(x)} ${r1(y+h*.35)} ${r1(x-w)} ${r1(y)}z`};
 const clouds=[0,1,2].map(g=>`<g class="cl${g}">${Array.from({length:[6,7,6][g]},()=>{const y=[60,170,232][g]+cr()*[70,52,40][g];return `<path d="${lens(cr()*W*1.1-40,y,50+cr()*150,3+cr()*[6,8,7][g])}" opacity="${r1([.22,.4,.5][g]*(.5+cr()*.6))}"/>`}).join('')}</g>`);
 const mist=(x,y,rx,ry,i)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#mist)" class="m" style="animation-duration:${41+i*11}s;animation-delay:${-i*17}s"/>`;
 const bird=(x,y,s,i)=>`<path d="M${x-s} ${y-s*.35}q${s*.55} ${-s*.35} ${s} ${s*.35}q${s*.45} ${-s*.7} ${s} ${-s*.35}" class="bd" style="animation-delay:${-i*.37}s;transform-origin:${x}px ${y}px"/>`;
 const birds=`<g class="fly"><g fill="none" stroke-linecap="round" class="bs" stroke-width="1.1">${[[0,0,5],[15,-7,4.6],[17,8,4.8],[31,-13,4.2],[35,15,4.4],[49,-18,3.8]].map((b,i)=>bird(b[0],b[1],b[2],i)).join('')}</g></g>`;
 const group=(a,b)=>ridges.slice(a,b).map(r=>r.svg).join('');const n=total;
 const land=`${group(0,2)}${mist(500,Y-44,330,26,1)}${group(2,4)}${mist(220,Y-30,330,22,2)}${group(4,7)}${mist(600,Y-17,340,13,3)}${group(7,10)}${mist(300,Y-9,360,8,4)}${group(10,n)}<g class="nr"><path d="${bankL}" transform="translate(${vx} 0)"/><path d="${bankR}" transform="translate(${rx} 0)"/></g>`;
 // ---------- water ----------
 const w=rnd(5),depth=H-Y;const rip=(count,spread,cls)=>Array.from({length:count},(_,i)=>{const t=((i+w()*.7)/count)**1.35,y=Y+5+t*(depth-6),l=(6+t*46)*(.4+w());return `<path d="M${r1(spread(t))} ${r1(y)}h${r1(l)}" stroke-width="${r1(.5+t*1.3)}" style="animation-delay:${r1(-w()*7)}s;animation-duration:${r1(2.6+w()*3.4)}s"/>`}).join('');
 const glit=rip(58,t=>(w()+w()-1)*(12+t*66)-14),moonG=rip(44,t=>(w()+w()-1)*(8+t*44)-10),calm=rip(80,()=>w()*W*1.04-20),dark=rip(90,()=>w()*W*1.04-30);
 defs+=`<g id="mir" transform="translate(0 ${Y*2+2}) scale(1 -1)"><rect x="-20" width="${W+40}" height="${Y+4}" fill="url(#sky)"/>${name?`<g opacity=".5">${name}</g>`:''}<use href="#land"/></g>`;
 const text=label;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.join(' ')}" width="${vw}" height="${vh}" role="img" aria-label="${text}"><title>${text}</title><style>${css}
.r{animation:sw 46s ease-in-out infinite alternate}@keyframes sw{from{transform:translateX(calc(var(--d)*-1))}to{transform:translateX(var(--d))}}
.m{animation:mi 41s ease-in-out infinite alternate}@keyframes mi{from{transform:translateX(-80px)}to{transform:translateX(80px)}}
.sun{transform-origin:415px ${sun.cy}px;transform:rotate(${r1(sun.start)}deg);animation:sun ${T}s linear infinite}@keyframes sun{${sun.turn}}
.sx{transform:translateX(${gap}px);animation:sx ${T}s linear infinite}@keyframes sx{${sun.glide}}
.mo{transform-origin:415px ${moon.cy}px;transform:rotate(${r1(moon.start)}deg);animation:mo ${T}s linear infinite}@keyframes mo{${moon.turn}}
.mx{opacity:0;animation:mx ${T}s linear infinite}@keyframes mx{${moon.glide}}
.nt{opacity:0;animation:nt ${T}s linear infinite}@keyframes nt{0%,13%{opacity:0}28%,56%{opacity:1}71%,100%{opacity:0}}
.tw{animation:tw 4.8s ease-in-out infinite alternate}@keyframes tw{from{opacity:1}to{opacity:.35}}
.met{opacity:0;animation:met 20s ease-in infinite}@keyframes met{0%,55%{transform:translate(650px,30px) rotate(152deg);opacity:0}56%{opacity:1}60%,100%{transform:translate(360px,184px) rotate(152deg);opacity:0}}
.cl0{animation:c0 90s linear infinite alternate}@keyframes c0{to{transform:translateX(70px)}}.cl1{animation:c1 80s linear infinite alternate}@keyframes c1{to{transform:translateX(-60px)}}.cl2{animation:c2 70s linear infinite alternate}@keyframes c2{to{transform:translateX(44px)}}
.fly{opacity:0;animation:fly ${T}s linear infinite}@keyframes fly{0%{transform:translate(330px,226px);opacity:.8}14%{transform:translate(120px,176px);opacity:.8}19%{transform:translate(50px,160px);opacity:0}80%{transform:translate(640px,250px);opacity:0}86%{opacity:.8}100%{transform:translate(330px,226px);opacity:.8}}
.bs{stroke:${C.near[0]}}.bd{animation:bd .9s ease-in-out infinite alternate}@keyframes bd{from{transform:scaleY(1.1)}to{transform:scaleY(-.35)}}
.wv{transform-origin:415px ${Y+2}px;animation:wv 5.5s ease-in-out infinite alternate}@keyframes wv{from{transform:skewX(-1.3deg) scaleY(.992)}to{transform:skewX(1.3deg) scaleY(1.012)}}
.rp path{animation:rp 4s ease-in-out infinite alternate}@keyframes rp{from{opacity:.04;transform:translateX(-5px)}to{opacity:1;transform:translateX(5px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs>${defs}<radialGradient id="gl"><stop stop-color="#fff0cf" stop-opacity=".95"/><stop offset=".12" stop-color="#ffdca6" stop-opacity=".62"/><stop offset=".36" stop-color="${C.night?'#ff9f86':'#ffe2b0'}" stop-opacity=".26"/><stop offset="1" stop-color="${C.night?'#ff7f8d':'#fff'}" stop-opacity="0"/></radialGradient>
<radialGradient id="mg"><stop stop-color="#d6e4ff" stop-opacity=".62"/><stop offset=".3" stop-color="#9fbcff" stop-opacity=".2"/><stop offset="1" stop-color="#8fb0ff" stop-opacity="0"/></radialGradient>
<radialGradient id="mw"><stop stop-color="#8fa8ee" stop-opacity=".26"/><stop offset=".6" stop-color="#7a86d8" stop-opacity=".09"/><stop offset="1" stop-color="#7a86d8" stop-opacity="0"/></radialGradient>
<linearGradient id="met"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="nm" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>
<linearGradient id="dp" x1="0" y1="${Y}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse"><stop stop-color="${C.near[1]}" stop-opacity="${C.night?.3:.12}"/><stop offset=".3" stop-color="${C.near[1]}" stop-opacity="${C.night?.16:.05}"/><stop offset="1" stop-color="${C.near[1]}" stop-opacity="${C.night?.62:.3}"/></linearGradient>
<clipPath id="fr"><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" rx="12"/></clipPath><clipPath id="wc"><rect y="${Y+2}" width="${W}" height="${H-Y}"/></clipPath></defs>
<g clip-path="url(#fr)"><rect width="${W}" height="${Y+4}" fill="url(#sky)"/>${stars}
<g fill="url(#cg)">${clouds[0]}</g><g class="sun"><g transform="translate(415 ${sun.top})"><circle r="230" fill="url(#gl)"/><circle r="25" fill="#fff6e2"/></g></g>${C.night?'<g class="mo"><g transform="translate(415 '+moon.top+')"><circle r="130" fill="url(#mg)"/><circle r="14.500" fill="#f4f7ff"/><g fill="#c3d0ec" opacity=".34"><circle cx="-4" cy="-3" r="3.600"/><circle cx="4.500" cy="3.500" r="2.600"/><circle cx="3" cy="-6" r="1.700"/><circle cx="-5" cy="6" r="1.800"/></g></g></g>':''}
<g fill="url(#cg)">${clouds[1]}${clouds[2]}</g>${name}${birds}<g id="land">${land}</g>
<g clip-path="url(#wc)"><rect y="${Y}" width="${W}" height="${H-Y}" class="wt"/><use href="#mir" class="wv"/><rect y="${Y}" width="${W}" height="${H-Y}" fill="url(#dp)"/><rect y="${Y}" width="${W}" height="4.5" class="nr"/>
<g fill="none" stroke-linecap="round"><g class="rp" stroke="${C.near[0]}" stroke-opacity="${C.night?.42:.2}">${dark}</g><g class="rp" stroke="#fff" stroke-opacity=".2">${calm}</g><g class="sx"><g class="rp" stroke="#ffe3b6" stroke-opacity=".8">${glit}</g></g>${C.night?`<g class="mx"><g class="rp" stroke="#dbe7ff" stroke-opacity=".75">${moonG}</g></g>`:''}</g></g>${caption}</g></svg>`}
