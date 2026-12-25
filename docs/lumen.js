"use strict";
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const ru=new URLSearchParams(location.search).get("lang")==="ru", tr=(en,rs)=>ru?rs:en;
const chapters=[
 ["home","Lumen","Lumen"],
 ["spaces","Neptune","Нептун","Spaces","Пространства","Save the tabs and splits behind a project. Reopen that layout without closing today’s work.","Сохраните вкладки и деление окна. Вернитесь к проекту, сохранив сегодняшнюю работу.","Layouts"],
 ["gaming","Mars","Марс","Performance","Скорость","Choose a profile for smooth motion, gaming or a longer day on battery.","Выберите профиль для плавных переходов, игры или работы от аккумулятора.","Gaming"],
 ["studio","Saturn","Сатурн","Lumen Studio","Lumen Studio","Preview 104 wallpapers. Choose Zen to keep just the logo and search.","Посмотрите 104 варианта обоев. Включите Zen, чтобы оставить только логотип и поиск.","Preview"],
 ["link","Earth","Земля","VANTA Link","VANTA Link","Share a look, a tab or a page position across your local network. You choose what to accept.","Передавайте оформление, вкладки и позицию чтения по локальной сети. Вы решаете, что принять."],
 ["glass","Mercury","Меркурий","Liquid Glass","Liquid Glass","Try four finishes. Move the slider to see the light change behind the address bar.","Попробуйте четыре материала. Перемещайте ползунок и смотрите, как меняется прозрачность."],
 ["privacy","Venus","Венера","Privacy","Приватность","Review a week of blocked requests and choose how long new camera and microphone decisions should last.","Посмотрите статистику блокировок за неделю и задайте срок новых разрешений на камеру и микрофон.","Privacy"],
 ["mobile","Uranus","Уран","Within reach","Всё под рукой","Swipe between tabs from the address bar. Browse on Windows, Android, iPhone or iPad.","Листайте вкладки свайпом по адресной строке. Пользуйтесь VANTA на Windows, Android, iPhone и iPad.","phone"]
];
const space=$("#space"),fallback=$("#fallback"),sky=$("#stars"),story=$("#story"),home=$("#homeTitle"),viewer=$("#viewer"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
let gl,renderPlanet,warmNext,D,W,H,tall,time=0,yaw=0,pitch=0,dirty=true,raf=0,velocity=0,paused=false,cur=-1,p=0,prev=0;
const tones=["#cdcde7","#7fbfff","#ffb38b","#ffdea6","#82f6eb","#d6dcff","#ffc89a","#aff5ff"];
const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
const local=location.protocol==="file:";
if(ru){
 document.documentElement.lang="ru";all("[data-ru]").forEach(el=>el.textContent=el.dataset.ru);
 $("#lang").textContent="EN";$("#lang").href="lumen.html";
 $('a[href="lumen-link.html"]').href="lumen-link.html?lang=ru";
}
if(local){
 $("#location").textContent=tr("Local RC builds. Keep your stable installation.","Локальные сборки RC. Сохраните установленную стабильную версию.");
 all("[data-file]").forEach(el=>{el.href="../../Lumen-RC/"+el.dataset.file;el.setAttribute("download","")})
}else{
 $("#location").textContent=tr("Windows builds from the preview branch. Sign in to GitHub for mobile artifacts.","Исходники Windows в ветке Beta. Для загрузки мобильных сборок войдите в GitHub.");
 for(const a of all("[data-file]").slice(0,2)){a.hidden=true}
}
// Present a suggestion only. Never download or open an installer automatically.
const os29=/Android/i.test(navigator.userAgent)?2:
  /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)?3:
  /Win/.test(navigator.platform)?0:-1;
const suggested=all("[data-file]")[os29];
if(suggested&&!suggested.hidden){
 suggested.classList.add("preferred29");
 const hint=document.createElement("small");
 hint.textContent=tr("This device","Это устройство");
 suggested.prepend(hint);
}
const near29=$("#parallax29");
const setState=(el,on)=>on?el.setAttribute("aria-current","true"):el.removeAttribute("aria-current");
const stops=chapters.map((ch,n)=>{
 const b=document.createElement("button");b.setAttribute("aria-label",n?tr(ch[3],ch[4]):ch[1]);b.onclick=()=>go(n);$("#progress").append(b);return b
});
function go(n){
 n=Math.max(0,Math.min(8,n));scrollTo({top:n*H,behavior:"instant"});dirty=true;wake()
}
function hash(){
 const h=location.hash.slice(1);go(h==="download"?8:chapters.findIndex(ch=>ch[0]===h))
}
all('a[href^="#"]').forEach(el=>el.onclick=e=>{e.preventDefault();history.pushState(null,"",el.getAttribute("href"));hash()});
onpopstate=hash;
$("#next").onclick=()=>go(cur+1);$("#back").onclick=()=>go(cur-1);
function pauseUI(){
 $("#play").hidden=reduced.matches;
 $("#play").textContent=paused?"▶":"Ⅱ";
 $("#play").setAttribute("aria-label",paused?tr("Play","Продолжить"):tr("Pause","Пауза"));
}
$("#play").onclick=()=>{paused=!paused;pauseUI();dirty=true;wake()};
document.addEventListener("keydown",e=>{
 if(viewer.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();go(cur+(e.key==="ArrowRight"?1:-1))}
});
function chapter(n){
 const row=chapters[n];cur=n;
 $("#counter").textContent="0"+(n+1)+" / 08";
 stops.forEach((b,i)=>setState(b,n===i));all("nav a").forEach((a,i)=>setState(a,i===(n===0?0:n===5?1:n===4?3:2)));
 if(n){
  $("#story small").textContent="0"+n+"　 /　"+tr(row[1],row[2]).toUpperCase();
  $("#story h2").textContent=tr(row[3],row[4]);$("#story p").textContent=tr(row[5],row[6]);
  $("#demo").textContent=(n===5?tr("Try the glass","Попробовать"):n===4?tr("Explore Link","Открыть Link"):tr("View in VANTA","Посмотреть в VANTA"))+"　↗"
 }
 prepare(n+1);warmNext?.(n+1);
}
function resize(){
 const box=$(".stage").getBoundingClientRect();W=box.width;H=box.height;tall=(W<=H||W<=650)&&H>520;
 D=Math.min(devicePixelRatio,1.65,Math.sqrt(2350000/(W*H)));
 for(const c of [space,fallback,sky]){c.width=Math.round(W*D);c.height=Math.round(H*D)}
 if(gl)gl.viewport(0,0,space.width,space.height);
 const ctx=sky.getContext("2d");let seed=891;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 ctx.scale(D,D);for(let n=0;n<Math.min(4200,W*H/410);n++){
   const x=W*rand(),y=H*rand(),a=rand()**5;
   ctx.fillStyle="rgba(225,229,255,"+(.08+.74*a)+")";
   ctx.beginPath();ctx.arc(x,y,.23+a*.87,0,Math.PI*2);ctx.fill();
   if(a>.94){const g=ctx.createRadialGradient(x,y,0,x,y,6);g.addColorStop(0,"#ffffff35");g.addColorStop(1,"#ffffff00");ctx.fillStyle=g;ctx.fillRect(x-6,y-6,12,12)}
 }
 // Draw the two star depths once. Only composite the layers on scroll.
 near29.width=sky.width;near29.height=sky.height;
 const near=near29.getContext("2d");near.scale(D,D);
 for(let i=0;i<Math.min(290,W*H/4100);i++){
   const x=rand()*W,y=rand()*H,r=.3+rand()**3*1.35;
   const glow=near.createRadialGradient(x,y,0,x,y,6*r);
   glow.addColorStop(0,"#ffffffbd");glow.addColorStop(.14,"#d1e4ff55");glow.addColorStop(1,"#dae3ff00");
   near.fillStyle=glow;near.fillRect(x-6*r,y-6*r,r*12,r*12);
 }
 fallback.getContext("2d").scale(D,D);dirty=true;wake();
}
function wake(){if(!raf&&!document.hidden&&!viewer.open)raf=requestAnimationFrame(draw)}
function draw(now){
 raf=0;if(viewer.open||document.hidden||scrollY>H*8)return;
 const dt=Math.max(.001,Math.min(.06,(now-prev)/1000));
 const still=paused||reduced.matches,target=Math.min(7,scrollY/H);
 if(!dirty&&still&&Math.abs(target-p)<.001)return;
 if(!dirty&&!still&&Math.abs(target-p)<.001&&(cur===0||!gl))return;
 if(!dirty&&!still&&Math.abs(target-p)<.001&&dt<1/32){wake();return}
 prev=now;dirty=false;
 const old=p;p=reduced.matches?Math.round(target):p+(target-p)*(1-Math.exp(-dt/.145));
 if(Math.abs(target-p)<.001)p=target;
 velocity=(p-old)/dt;
 if(!still)time+=dt;
 const n=Math.round(p);
 if(n!==cur)chapter(n);
 const intro=1-smooth(p/.6);
 home.style.opacity=intro;home.inert=n!==0;home.style.transform="translateY("+(-55*p)+"px)";
 $("#halo").style.opacity=intro;$("#halo").style.transform="scale("+(1+p*.27)+")";
 sky.style.transform="scale("+(1+.055*Math.sin(p*Math.PI)**2)+")";
 if(gl)gl.clear(gl.COLOR_BUFFER_BIT);else fallback.getContext("2d").clearRect(0,0,W,H);
 const drift=reduced.matches?0:Math.sin(p*Math.PI)**2;
 near29.style.transform="translate3d("+(-1.6*drift)+"%,"+(1.45*drift)+"%,0) scale("+(1+.34*drift)+")";
 near29.style.opacity=String(.56+.36*drift);
 const delta=p-n;story.inert=!n;story.style.opacity=n?1-smooth((Math.abs(delta)-.11)/.34):0;
 story.style.transform="translateY(calc("+(tall?"0%":"-50%")+" + "+(-delta*68)+"px))";
 if(renderPlanet)for(const i of [Math.ceil(p),Math.floor(p)]){
   if(i<1||i>7)continue;
   const d=p-i,away=smooth((d-.08)/.88),enter=smooth((-d-.06)/.92),ring=i===3||i===7;
   const r=tall?Math.min(W*(ring?.24:.325),H*(ring?.105:.157)):Math.min(W*(ring?.153:.204),H*(ring?.215:.348));
   const arc=Math.sin(d*Math.PI);
   const x=W*((tall?.5:.723)+away*.72-enter*.16+arc*.038),y=H*((tall?.378:.5)-away*.16+enter*.116+arc*.052);

   yaw=.08*Math.sin(time*.12)+d*.49;
   renderPlanet(i,x,y,r*(1+away*1.55-enter*.84),1-smooth((Math.abs(d)-.24)/.76));
   if(Number.isInteger(p))break
 }
 if(!reduced.matches&&(target!==p||(!paused&&n&&gl)))wake()
}
const video=$("video"),shot=$("#shot"),glass=$("#glassDemo");
function show(k){
 video.hidden=k!==0;shot.hidden=k!==1;glass.hidden=k!==2;
 $("#devices29").hidden=k!==3;
 if(k===3)drawDevices29(0);
 if(!shot.hidden)shot.src="lumen/"+chapters[cur][7]+".png";
 viewer.showModal();if(!video.hidden)video.play().catch(()=>{});
}
function drawDevices29(index){
 $("#ios29").src=index?"lumen/iphone-tabs.png":"lumen/iphone.png";
 $("#android29").src=index?"lumen/android-tabs.png":"lumen/phone.png";
 all(".select29 button").forEach((el,i)=>el.setAttribute("aria-pressed",String(i===index)));
}
all(".select29 button").forEach((el,i)=>el.onclick=()=>drawDevices29(i));
$("#watch").onclick=()=>show(0);
$("#demo").onclick=()=>cur===4?location.assign("lumen-link.html"+(ru?"?lang=ru":"")):show(cur===5?2:cur===7?3:1);
viewer.querySelector("button").onclick=()=>viewer.close();
viewer.onclose=()=>{video.pause();dirty=true;wake()};
let active=3;
function paint(){
 const lens=$("#lens");
 lens.style.backgroundColor="rgba(6,10,26,"+(active===2?.96:1-$("input").value/100)+")";
 lens.style.backdropFilter="blur("+[7,19,0,2][active]+"px) saturate(1.45)";
 lens.style.boxShadow=active===3?"inset 0 1px 3px #fff,inset 0 -2px 6px #bdefff69,0 6px 24px #02041380":"";
 all(".finishes button").forEach((b,i)=>b.setAttribute("aria-pressed",i===active));
}
all(".finishes button").forEach((b,i)=>b.onclick=()=>{active=i;paint()});$("input").oninput=paint;paint();
window.addEventListener("resize",resize);window.addEventListener("scroll",()=>{dirty=true;wake()},{passive:true});
document.addEventListener("visibilitychange",()=>{dirty=true;wake()});
reduced.addEventListener("change",()=>{pauseUI();dirty=true;wake()});
space.addEventListener("webglcontextlost",e=>{e.preventDefault();useFallback()});
resize();pauseUI();if(location.hash)hash();
Promise.all([0,5,10].map(load17)).then(v=>{try{if(!v.every(Boolean)||local)useFallback();else initGPU()}catch{useFallback()}dirty=true;wake()});
