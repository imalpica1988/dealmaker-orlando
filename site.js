/* Dealmaker Orlando homepage: nav, next-meetup logic, scroll film, videos, county map */
(function(){
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,$=function(s){return document.querySelector(s)},$$=function(s){return [].slice.call(document.querySelectorAll(s))};

/* nav */
var nav=$('#nav'),tg=$('.nav-toggle'),nl=$('#navlinks');
function navState(){nav.classList.toggle('solid',scrollY>40||nl.classList.contains('open'));}
addEventListener('scroll',navState,{passive:true});navState();
function menu(o){nl.classList.toggle('open',o);tg.setAttribute('aria-expanded',o);tg.textContent=o?'Close':'Menu';navState();}
tg.addEventListener('click',function(){menu(!nl.classList.contains('open'));});
nl.addEventListener('click',function(e){if(e.target.tagName==='A')menu(false);});

/* next meetup: dates come from the .season list, so the page moves on by itself after each one */
(function(){
var items=$$('.season li[data-date]'),now=Date.now(),next=null;
items.forEach(function(li,i){var end=Date.parse(li.dataset.date);if(end<now)li.classList.add('past');else if(!next)next={li:li,i:i,end:end};});
function later(){$$('[data-promo-first]').forEach(function(x){x.remove();});$$('[data-promo-after]').forEach(function(x){x.hidden=false;});}
if(!next){document.documentElement.classList.add('no-pb');later();return;}
next.li.classList.add('next');
var start=next.end-2.5*3600e3,d=new Date(start),days=Math.floor((start-now)/864e5),same=new Date().toDateString()===d.toDateString();
var f=function(o){o.timeZone='America/New_York';return d.toLocaleDateString('en-US',o);};
$('[data-countdown]').textContent=start<=now?'Happening now':days<=0?(same?'Tonight':'Tomorrow'):days===1?'In 1 day':days+' days out';
$('[data-promo-date]').textContent=f({weekday:'short',month:'short',day:'numeric'});
if(next.i>0){later();
var url=next.li.querySelector('a').href;
$$('[data-next-url]').forEach(function(a){a.href=url;});
$$('[data-next-label]').forEach(function(x){x.textContent='Next meetup';});
$$('[data-next-date]').forEach(function(x){x.textContent=f({weekday:'long',month:'long',day:'numeric',year:'numeric'});});}
})();

/* next-meetup banner: repeat the text until it fills the strip, then run it at a steady speed */
(function(){
var bar=document.querySelector('.promo');if(!bar||reduce)return;
var tr=bar.querySelector('.promo-track'),one=tr.firstElementChild,btn=bar.querySelector('.promo-pause'),last=0;
function fill(){
var w=one.offsetWidth;if(!w||(w===last&&tr.offsetWidth/2>=bar.offsetWidth))return;last=w;
while(tr.children.length>1)tr.lastChild.remove();
var n=Math.ceil(bar.offsetWidth/w)*2;
for(var i=1;i<n;i++){var c=one.cloneNode(true);c.setAttribute('aria-hidden','true');tr.appendChild(c);}
tr.style.setProperty('--dur',(w*n/2/55)+'s');tr.classList.add('go');
}
fill();addEventListener('resize',fill);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fill);
btn.addEventListener('click',function(){var h=bar.classList.toggle('hold');btn.setAttribute('aria-label',h?'Play the moving text':'Pause the moving text');});
})();


/* scroll film: still frames drawn on a canvas, so scrolling plays the flight forwards and backwards */
(function(){
var film=$('#film'),cv=$('#film-cv'),ctx=cv.getContext('2d'),chaps=$$('.chap');
var tall=matchMedia('(max-aspect-ratio:1/1)'),SET,N,im,cur=0,want=0,goal=0,raf=0,run=0,lastKey='';
/* frames travel in six packs per screen shape: pack 0 holds every sixth frame, the rest fill the gaps */
function put(i,src,then){var x=new Image(),r=run;x.decoding='async';x.onload=function(){if(r!==run)return;x.ok=true;im[i]=x;lastKey='';kick();then&&then();};x.onerror=function(){then&&then();};x.src=src;}
function pack(k,then){var r=run;fetch('film/'+SET+'-'+k+'.json').then(function(q){if(!q.ok)throw 0;return q.json();}).then(function(o){if(r!==run)return;
 Object.keys(o).forEach(function(i){if(im[i])return;var b=atob(o[i]),u=new Uint8Array(b.length);for(var j=0;j<b.length;j++)u[j]=b.charCodeAt(j);put(+i,URL.createObjectURL(new Blob([u],{type:'image/webp'})));});then&&then();}).catch(function(){then&&then();});}
function start(){
 SET=tall.matches?'tall':'wide';N=SET==='tall'?96:132;im=[];lastKey='';run++;
 cv.width=SET==='tall'?720:1440;cv.height=SET==='tall'?1280:810;
 put(0,'film/'+SET+'-first.webp',function(){if(reduce)return;var r=run;
  pack(0,function(){var q=[3,1,4,2,5];if(saver)return;function go(){if(r!==run||!q.length)return;pack(q.shift(),go);}
   if(moved)go();else waiting.push(go);});});
}
var saver=navigator.connection&&navigator.connection.saveData,moved=false,waiting=[];
function wake(){if(moved)return;moved=true;waiting.splice(0).forEach(function(g){g();});}
function near(i){for(var d=0;d<N;d++){if(im[i-d]&&im[i-d].ok)return i-d;if(im[i+d]&&im[i+d].ok)return i+d;}return -1;}
function draw(p){
 var x=p*(N-1),a=Math.floor(x),f=x-a,A=near(a),B=im[a+1]&&im[a+1].ok&&A===a?a+1:-1,key=A+':'+(B<0?0:f.toFixed(2));
 if(A<0||key===lastKey)return;lastKey=key;
 ctx.globalAlpha=1;ctx.drawImage(im[A],0,0,cv.width,cv.height);
 if(B>0&&f>.02){ctx.globalAlpha=f;ctx.drawImage(im[B],0,0,cv.width,cv.height);ctx.globalAlpha=1;}
}
function read(){var r=film.getBoundingClientRect();want=Math.max(0,Math.min(1,-r.top/Math.max(1,r.height-innerHeight)));goal=Math.round(want*(N-1))/(N-1);/* rest on a whole frame so the picture stays sharp */
 film.classList.toggle('moved',want>.01);
 var c=want<.24?0:want>.33&&want<.53?1:want>.62?2:-1;chaps.forEach(function(x,i){x.classList.toggle('on',i===c);});}
function tick(){raf=0;cur+=(goal-cur)*.16;if(Math.abs(goal-cur)<.0006)cur=goal;draw(cur);if(cur!==goal)kick();}
function kick(){if(!raf)raf=requestAnimationFrame(tick);}
if(reduce)film.classList.add('static');
else{addEventListener('scroll',function(){wake();read();kick();},{passive:true});addEventListener('resize',function(){read();kick();});}
tall.addEventListener('change',start);start();if(!reduce){read();cur=goal;kick();if(want>0)wake();}
})();

/* films: poster button starts one and pauses the other */
$$('[data-play]').forEach(function(b){var v=document.getElementById(b.dataset.play);
b.addEventListener('click',function(){v.play();v.focus();});
v.addEventListener('play',function(){b.hidden=true;v.controls=true;$$('.phone video').forEach(function(o){if(o!==v)o.pause();});});
v.addEventListener('ended',function(){b.hidden=false;v.controls=false;v.load();});});

/* ticket and membership card follow the pointer */
if(!reduce&&matchMedia('(hover:hover)').matches)[[$('.ticket'),$('.ticket-stage'),16],[$('.member'),$('.member'),4]].forEach(function(q){var t=q[0],st=q[1];
st.addEventListener('pointermove',function(e){var r=st.getBoundingClientRect();t.classList.add('live');t.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*q[2]+'deg');t.style.setProperty('--rx',-((e.clientY-r.top)/r.height-.5)*q[2]*.8+'deg');});
st.addEventListener('pointerleave',function(){t.classList.remove('live');t.style.removeProperty('--ry');t.style.removeProperty('--rx');});});

/* county map: every town wired to the room in Altamonte Springs */
(function(){
var cv=$('#scene'),ctx=cv.getContext('2d'),hero=cv.parentNode;
var LAT0=28.661,LON0=-81.366,S=14,K=Math.cos(LAT0*Math.PI/180);
var COL={Seminole:'#F9C21B',Orange:'#F5921E',Osceola:'#F13E00',Polk:'#C98A4B',Lake:'#19B85C',Volusia:'#2BA3F0',Brevard:'#22C493'};
/* name, lat, lon, county, label rank (2 always, 1 wide screens, 0 never) */
var TOWNS=[
['Orlando',28.538,-81.379,'Orange',2],['Winter Park',28.600,-81.339,'Orange',0],['Apopka',28.676,-81.512,'Orange',0],['Winter Garden',28.565,-81.586,'Orange',0],['Ocoee',28.569,-81.544,'Orange',0],
['Sanford',28.800,-81.273,'Seminole',2],['Lake Mary',28.759,-81.318,'Seminole',0],['Oviedo',28.670,-81.208,'Seminole',0],['Longwood',28.703,-81.338,'Seminole',0],
['Kissimmee',28.292,-81.408,'Osceola',2],['St. Cloud',28.249,-81.281,'Osceola',0],['Poinciana',28.140,-81.458,'Osceola',0],
['Clermont',28.549,-81.773,'Lake',1],['Leesburg',28.811,-81.878,'Lake',1],['Mount Dora',28.802,-81.644,'Lake',0],['Eustis',28.853,-81.685,'Lake',0],
['Daytona Beach',29.211,-81.023,'Volusia',2],['DeLand',29.028,-81.303,'Volusia',1],['Deltona',28.900,-81.264,'Volusia',0],['New Smyrna Beach',29.026,-80.927,'Volusia',0],
['Lakeland',28.039,-81.950,'Polk',2],['Winter Haven',28.022,-81.733,'Polk',1],['Haines City',28.114,-81.618,'Polk',0],['Davenport',28.161,-81.602,'Polk',0],
['Melbourne',28.084,-80.608,'Brevard',2],['Titusville',28.612,-80.808,'Brevard',1],['Cocoa',28.386,-80.742,'Brevard',0],['Palm Bay',28.034,-80.589,'Brevard',0]];
var COAST=[[29.42,-81.10],[29.21,-81.00],[29.03,-80.90],[28.85,-80.78],[28.70,-80.68],[28.50,-80.60],[28.30,-80.60],[28.08,-80.57],[27.86,-80.45]];
function wx(lon){return (lon-LON0)*K*S;} function wz(lat){return -(lat-LAT0)*S;}
var N=34,towns=TOWNS.map(function(t,i){
  var x=wx(t[2]),z=wz(t[1]),d=Math.sqrt(x*x+z*z),h=.7+d*.3,pts=[];
  for(var k=0;k<=N;k++){var u=k/N;pts.push([x*(1-u),h*4*u*(1-u),z*(1-u)]);}
  return {n:t[0],x:x,z:z,c:t[3],col:COL[t[3]],rank:t[4],star:t[0]==='Orlando',bh:t[0]==='Orlando'?3.1:(t[4]?1.5:.7),d:d,pts:pts,ph:(i*.6180339)%1,sp:.75+((i*7)%5)*.09};
});
var coast=COAST.map(function(c){return [wx(c[1]),0,wz(c[0])];});
var near=[];towns.forEach(function(a,i){var best=[];towns.forEach(function(b,j){if(i!==j)best.push([Math.pow(a.x-b.x,2)+Math.pow(a.z-b.z,2),j]);});best.sort(function(p,q){return p[0]-q[0];});for(var k=0;k<2;k++)if(best[k][1]>i||true)near.push([i,best[k][1]]);});
var dust=[];for(var i=0;i<90;i++)dust.push([(Math.random()-.5)*36,Math.random()*9,(Math.random()-.5)*36,Math.random()]);
var W=0,H=0,DPR=1,wide=true,F=800,cx=0,cy=0,gt=0,cam={},hl=null,px=0,py=0,tx=0,ty=0;
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=hero.clientWidth;H=hero.clientHeight;cv.width=W*DPR;cv.height=H*DPR;wide=W>860;
  F=wide?Math.min(W*.82,H*1.5):W*1.55;cx=wide?W*.68:W*.5;cy=wide?H*.62:H*.72;
  }
function setCam(th,el,dist){var ce=Math.cos(el),C=[dist*ce*Math.sin(th),dist*Math.sin(el)+1.2,dist*ce*Math.cos(th)],T=[0,1.2,0];
  var f=[T[0]-C[0],T[1]-C[1],T[2]-C[2]],l=Math.sqrt(f[0]*f[0]+f[1]*f[1]+f[2]*f[2]);f=[f[0]/l,f[1]/l,f[2]/l];
  var r=[-f[2],0,f[0]],rl=Math.sqrt(r[0]*r[0]+r[2]*r[2])||1;r=[r[0]/rl,0,r[2]/rl];
  var u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];cam={C:C,f:f,r:r,u:u};}
function P(p){var dx=p[0]-cam.C[0],dy=p[1]-cam.C[1],dz=p[2]-cam.C[2],z=dx*cam.f[0]+dy*cam.f[1]+dz*cam.f[2];if(z<1)return null;
  return [cx+(dx*cam.r[0]+dz*cam.r[2])/z*F,cy-(dx*cam.u[0]+dy*cam.u[1]+dz*cam.u[2])/z*F,z];}
function ease(t){t=Math.max(0,Math.min(1,t));return 1-Math.pow(1-t,3);}
function line(a,b){var p=P(a),q=P(b);if(!p||!q)return;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();}
function dot(p,r){ctx.beginPath();ctx.arc(p[0],p[1],r,0,6.2832);ctx.fill();}
function draw(t){
  var s=0,e=ease(t/3.6);
  px+=(tx-px)*.05;py+=(ty-py)*.05;
  var th=(-1.15)*(1-e)+(.32*Math.sin(t*.085)+.18+px*.16)*e;
  var el=1.38*(1-e)+(.40-py*.05)*e+s*.5,dist=78*(1-e)+31*e+s*20;
  setCam(th,Math.min(el,1.5),dist);
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  var G=(1-s*.85)*Math.min(1,t/1.2);if(G<=.01)return;
  ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  /* ground grid */
  ctx.fillStyle='#F4F1EC';
  for(var gx=-18;gx<=18;gx++)for(var gz=-18;gz<=18;gz++){var rr=Math.sqrt(gx*gx+gz*gz);if(rr>18)continue;var p=P([gx,0,gz]);if(!p)continue;
    ctx.globalAlpha=G*.26*(1-rr/18);var sz=Math.max(.6,Math.min(2.2,F/p[2]*.03));ctx.fillRect(p[0]-sz/2,p[1]-sz/2,sz,sz);}
  /* coastline */
  ctx.strokeStyle='#2BA3F0';ctx.lineWidth=1;ctx.globalAlpha=G*.22;ctx.beginPath();
  coast.forEach(function(c,i){var p=P(c);if(!p)return;if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);});ctx.stroke();
  /* ground links between neighbouring towns */
  ctx.strokeStyle='#F4F1EC';ctx.lineWidth=.8;ctx.globalAlpha=G*.12*e;
  near.forEach(function(n){var a=towns[n[0]],b=towns[n[1]];line([a.x,0,a.z],[b.x,0,b.z]);});
  /* arcs into the room */
  towns.forEach(function(tw){
    var on=!hl||hl===tw.c,A=on?1:.12,prog=ease((t-1.5-tw.d*.07)/1.5),last=Math.floor(N*prog);
    ctx.strokeStyle=tw.col;ctx.fillStyle=tw.col;
    if(last>0){ctx.beginPath();for(var k=0;k<=last;k++){var p=P(tw.pts[k]);if(!p)continue;if(k)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);}
      ctx.globalAlpha=G*A*.62;ctx.lineWidth=hl&&on?2:1.25;ctx.stroke();ctx.globalAlpha=G*A*.11;ctx.lineWidth=6;ctx.stroke();}
    var g=P([tw.x,0,tw.z]);if(g){var r=Math.max(1.3,Math.min(tw.star?7:5,F/g[2]*(tw.star?.17:tw.rank?.11:.075)));
      ctx.globalAlpha=G*A*.95;dot(g,r);ctx.globalAlpha=G*A*.16;dot(g,r*3.2);
      ctx.globalAlpha=G*A*(tw.star?.85:.4);ctx.lineWidth=tw.star?1.8:1;line([tw.x,0,tw.z],[tw.x,tw.bh,tw.z]);}
    if(prog>=1&&!reduce){var u=((t*.16*tw.sp)+tw.ph)%1;
      for(var j=0;j<7;j++){var uu=u-j*.014;if(uu<0)continue;var idx=uu*N,i0=Math.floor(idx),fr=idx-i0,a=tw.pts[i0],b=tw.pts[Math.min(N,i0+1)];
        var p=P([a[0]+(b[0]-a[0])*fr,a[1]+(b[1]-a[1])*fr,a[2]+(b[2]-a[2])*fr]);if(!p)continue;
        var pr=Math.max(1.2,Math.min(3.6,F/p[2]*.07))*(1-j*.1);ctx.fillStyle=j?tw.col:'#FFFFFF';ctx.globalAlpha=G*A*(1-j/7)*.95;dot(p,pr);
        if(!j){ctx.fillStyle=tw.col;ctx.globalAlpha=G*A*.22;dot(p,pr*4);}}}
  });
  /* the room */
  var base=P([0,0,0]),top=P([0,6.5,0]);
  if(base&&top){var gr=ctx.createLinearGradient(base[0],base[1],top[0],top[1]);gr.addColorStop(0,'rgba(249,194,27,1)');gr.addColorStop(1,'rgba(249,194,27,0)');
    ctx.strokeStyle=gr;ctx.globalAlpha=G*e;ctx.lineWidth=2.2;line([0,0,0],[0,6.5,0]);ctx.globalAlpha=G*e*.14;ctx.lineWidth=14;line([0,0,0],[0,6.5,0]);
    ctx.fillStyle='#FFFFFF';ctx.globalAlpha=G*e;dot(base,Math.max(2.5,F/base[2]*.16));ctx.fillStyle='#F9C21B';ctx.globalAlpha=G*e*.25;dot(base,Math.max(8,F/base[2]*.7));
    ctx.strokeStyle='#F9C21B';ctx.lineWidth=1.3;
    for(var k=0;k<3;k++){var fr=reduce?(k+1)/3.4:((t*.22+k/3)%1),R=fr*3.6;ctx.globalAlpha=G*e*(1-fr)*.7;ctx.beginPath();
      for(var a=0;a<=44;a++){var an=a/44*6.2832,p=P([Math.cos(an)*R,0,Math.sin(an)*R]);if(!p)continue;if(a)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);}ctx.stroke();}}
  /* drifting dust for depth */
  ctx.fillStyle='#F4F1EC';
  dust.forEach(function(d){var y=reduce?d[1]:(d[1]+t*.12*(.4+d[3]))%9,p=P([d[0],y,d[2]]);if(!p)return;ctx.globalAlpha=G*.22*(.4+d[3]*.6);dot(p,Math.max(.5,Math.min(2,F/p[2]*.022)));});
  /* labels */
  ctx.globalCompositeOperation='source-over';ctx.textBaseline='middle';
  var la=ease((t-3)/1.2)*G;
  if(la>.01){ctx.font='500 12px Inter,system-ui,sans-serif';
    towns.forEach(function(tw){if(tw.star||tw.rank<(wide?1:2))return;var p=P([tw.x,tw.bh,tw.z]);if(!p)return;if(!wide&&p[1]<0)return;
      ctx.globalAlpha=la*((!hl||hl===tw.c)?.85:.2);ctx.fillStyle=hl===tw.c?'#F4F1EC':'#A6A6AF';ctx.fillText(tw.n,p[0]+8,p[1]-2);});
    towns.forEach(function(tw){if(!tw.star)return;var p=P([tw.x,tw.bh,tw.z]);if(!p)return;
      ctx.font='800 '+(wide?19:17)+'px Poppins,system-ui,sans-serif';ctx.globalAlpha=la*((!hl||hl===tw.c)?1:.35);
      ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='rgba(10,10,11,.92)';ctx.strokeText('ORLANDO',p[0]+10,p[1]);
      ctx.fillStyle='#FFFFFF';ctx.fillText('ORLANDO',p[0]+10,p[1]);
      ctx.fillStyle='#F5921E';ctx.beginPath();ctx.arc(p[0],p[1],3.2,0,6.2832);ctx.fill();});
    if(top&&true){ctx.globalAlpha=la;ctx.fillStyle='#F4F1EC';ctx.font='600 14px Poppins,system-ui,sans-serif';ctx.fillText('The room',top[0]+12,top[1]+4);
      ctx.fillStyle='#F9C21B';ctx.font='500 12px Inter,system-ui,sans-serif';ctx.fillText('Altamonte Springs',top[0]+12,top[1]+22);}}
  ctx.globalAlpha=1;
}
var t0=0,vis=false,raf=0;
function frame(now){raf=0;if(!vis||document.hidden)return;draw((now-t0)/1000);raf=requestAnimationFrame(frame);}
function kick(){if(reduce){draw(30);return;}if(!raf)raf=requestAnimationFrame(frame);}
resize();addEventListener('resize',function(){resize();kick();});
if('IntersectionObserver' in window)new IntersectionObserver(function(es){vis=es[0].isIntersecting;if(vis&&!t0)t0=performance.now()-1500;kick();}).observe(hero);
document.addEventListener('visibilitychange',kick);
hero.addEventListener('pointermove',function(e){tx=(e.clientX/W-.5)*2;ty=(e.clientY/H-.5)*2;});
var pick=null,btns=[].slice.call(document.querySelectorAll('.counties button'));
btns.forEach(function(b){var c=b.getAttribute('data-county');b.setAttribute('aria-pressed','false');
b.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'){hl=c;kick();}});b.addEventListener('pointerleave',function(){hl=pick;kick();});
b.addEventListener('click',function(){pick=pick===c?null:c;hl=pick;btns.forEach(function(x){x.setAttribute('aria-pressed',x===b&&!!pick);});kick();});});
})();

/* First-month business price: goes back to $300 by itself after February 21, 2027 (Orlando time) */
if(Date.now()>=Date.parse('2027-02-22T00:00:00-05:00')){$$('.offer-on').forEach(function(e){e.hidden=true;});$$('.offer-off').forEach(function(e){e.hidden=false;});}

/* background music: browsers only allow sound after a tap, click or key press, so it starts on the first one.
   The mp3 repeats itself past the loop end, so the loop points below play without a gap. */
(function(){
var AC=window.AudioContext||window.webkitAudioContext,b=$('#snd');if(!b)return;if(!AC){b.hidden=true;return;}
var LOOP={'after-hours':46.829268,'city-lights':50.526316,'your-move':43.636364},IN=.3,VOL=.45,KEY='dmo_music';
var track=b.dataset.track,want=true,begun=false,ctx,gain,src,bufs={},failed=false,t=$('.snd-t');
try{want=localStorage.getItem(KEY)!=='off';}catch(e){}
function save(){try{localStorage.setItem(KEY,want?'on':'off');}catch(e){}}
function video(){return $$('video').some(function(v){return !v.paused&&!v.ended&&!v.muted;});}
function load(n){return bufs[n]||(bufs[n]=fetch('audio/'+n+'.mp3').then(function(r){if(!r.ok)throw 0;return r.arrayBuffer();}).then(function(a){return new Promise(function(y,x){ctx.decodeAudioData(a,y,x);});}).catch(function(e){delete bufs[n];throw e;}));}
function draw(){var on=want&&begun&&!failed,held=on&&video();
b.classList.toggle('on',on&&!held);b.setAttribute('aria-pressed',on);
t.textContent=failed?'Music unavailable':held?'Paused for video':on?'Music on':want?'Play music':'Music off';
b.setAttribute('aria-label',on?'Turn the music off':'Turn the music on');}
function level(){if(!ctx)return;var up=want&&begun&&!document.hidden&&!video(),now=ctx.currentTime;
gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(up?VOL:0,now,up?.5:.08);
clearTimeout(level.t);if(up)ctx.resume();else level.t=setTimeout(function(){ctx.suspend();},500);draw();}
function play(){var n=track;load(n).then(function(buf){if(n!==track)return;failed=false;if(src)src.stop();
src=ctx.createBufferSource();src.buffer=buf;src.loop=true;src.loopStart=IN;src.loopEnd=IN+LOOP[n];src.connect(gain);src.start(0,IN);level();},function(){failed=true;draw();});}
function begin(){if(!ctx){ctx=new AC();gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination);}
ctx.resume();if(!begun){begun=true;play();}level();}
function first(e){if(begun||!want)return;if(e.type==='keydown'&&/^(Tab|Shift|Control|Alt|Meta|Escape)$/.test(e.key))return;
if(e.target.closest&&e.target.closest('#snd,[data-tune]'))return;begin();}
document.addEventListener('click',first,true);document.addEventListener('keydown',first,true);
b.addEventListener('click',function(){if(failed){failed=false;begun=false;want=true;}else want=!(want&&begun);save();if(want)begin();else level();});
$$('video').forEach(function(v){['play','pause','ended','emptied','volumechange'].forEach(function(n){v.addEventListener(n,level);});});
document.addEventListener('visibilitychange',level);
$$('[data-tune]').forEach(function(x){x.addEventListener('click',function(){track=x.dataset.tune;$$('[data-tune]').forEach(function(o){o.setAttribute('aria-pressed',o===x);});want=true;save();if(begun)play();begin();});});
draw();
})();
})();
