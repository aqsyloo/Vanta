"use strict";
(()=>{
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const ru=new URLSearchParams(location.search).get("lang")==="ru",t=(en,r)=>ru?r:en;
function worlds(t) {
 return [
  ["spaces",t("Neptune","Нептун"),"#68a3ff",t("Spaces","Пространства"),t("Keep work tabs separate from personal ones. Reopen a project with its saved layout.","Разделите личные и рабочие вкладки. Возвращайтесь к проекту с сохранённой раскладкой.")],
  ["gaming",t("Mars","Марс"),"#ff825a","Argus",t("Check memory use and switch profiles when starting a game.","Следите за расходом памяти и переключайте профили перед игрой.")],
  ["studio",t("Saturn","Сатурн"),"#fac991",t("Studio","Студия"),t("Preview wallpapers before choosing a background for the new tab.","Посмотрите, как меняется новая вкладка с разными обоями.")],
  ["link",t("Earth","Земля"),"#64ddd1","VANTA Link",t("Pass links and text between your devices over your local network.","Передавайте ссылки и текст между устройствами по локальной сети.")],
  ["glass",t("Mercury","Меркурий"),"#c4ceea","HyperGlass",t("See the wallpaper through layers of frosted glass on the start page.","Рассмотрите обои сквозь слои матового стекла на главной странице.")],
  ["privacy",t("Venus","Венера"),"#ffae62",t("Privacy","Приватность"),t("Private tabs hide your personal shortcuts and recent activity.","В приватных вкладках скрыты личные ярлыки и недавние действия.")],
  ["mobile",t("Uranus","Уран"),"#81d9ff",t("Mobile","На телефоне"),t("Reach your tabs and the central VANTA menu with one hand.","Переключайте вкладки и открывайте центральное меню VANTA одной рукой.")]
 ].map(([id,name,color,feature,lead],i)=>({id,name,color,feature,lead,i}));
}

const catalog=worlds(t),planets=[2,3,1,5,4,6,0].map(i=>catalog[i]),reduce=matchMedia("(prefers-reduced-motion: reduce)");
const home=$("#home"),dlg=$("dialog");
let selected=0,lastSection="",previous="",activeShot="home";
const play=$("#autoplay"),orbit=orbitCamera(reduce);
let timer=0,scrollAt=0,wheelDelta=0,wheelAt=0,dir=1;
function playback(enable){
 clearInterval(timer);timer=0;
 if(enable)timer=setInterval(()=>move(1),6400);
 play.textContent=enable?"Ⅱ":"▶";play.setAttribute("aria-pressed",String(enable));
 play.ariaLabel=enable?t("Pause","Пауза"):t("Play tour","Автопоказ");play.title=play.ariaLabel;
}
playback(false);play.onclick=()=>playback(!timer);
document.addEventListener("visibilitychange",()=>{if(document.hidden)playback(false)});
if(ru){
 document.documentElement.lang="ru";
 all("[data-ru]").forEach(el=>el.textContent=el.dataset.ru);
 $("#lang span").textContent="EN";$("#lang").ariaLabel="English";
 $(".download").ariaLabel="Скачать";
 $(".close").ariaLabel="Закрыть";$("#light").ariaLabel="Управление планетой";$(".tabs").ariaLabel="Снимки экрана";
}
const shots={
 home:["origin-home.jpg",t("The central V opens your tools. On a new tab, Prisma, Link and Files sit just below your favorites.","Нажмите V между вкладками, чтобы открыть инструменты. На главной Prisma, Link и «Файлы» находятся прямо под избранным.")],
 prisma:["origin-prisma.jpg",t("One field for direct downloads. Choose the number of streams and a speed limit or queue the file for later.","Одно поле для прямой ссылки. Задайте число потоков и лимит скорости или отложите загрузку.")],
 android:["origin-android.png",t("The same three shortcuts on Android, with horizontal tabs and the address bar within thumb’s reach.","Те же три кнопки на Android. Вкладки расположены горизонтально, а адресная строка — внизу экрана.")]
};
function shot(key){
 activeShot=key;
 all("[data-shot]").forEach(el=>el.setAttribute("aria-pressed",el.dataset.shot===key));
 $("#shot").src=shots[key][0];$("#caption").textContent=shots[key][1];
 $("#shot").alt=t("VANTA screenshot · ","Снимок VANTA · ")+key;
}
all("[data-shot]").forEach(el=>el.onclick=()=>shot(el.dataset.shot));
shot("home");
function stars(){
 const canvas=$("#stars"),c=canvas.getContext("2d");canvas.width=home.clientWidth;canvas.height=home.clientHeight;
 let seed=99;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<720;i++){c.fillStyle="rgba(220,241,255,"+rnd()*.85+")";c.beginPath();c.arc(rnd()*canvas.width,rnd()*canvas.height,.18+rnd(),0,Math.PI*2);c.fill()}
}
const freeze=$("#freeze"),approach=$("#approach");
function controlLabels(){
 freeze.ariaLabel=freeze.title=freeze.ariaPressed==="true"?t("Resume rotation","Продолжить вращение"):t("Pause rotation","Остановить вращение");
 approach.ariaLabel=approach.title=approach.ariaPressed==="true"?t("Zoom out","Отдалить"):t("Zoom in","Приблизить");
}
controlLabels();
freeze.onclick=()=>{
 const stop=freeze.ariaPressed!=="true";freeze.ariaPressed=String(stop);
orbit.stop(stop);controlLabels();
};
approach.onclick=()=>{
 const zoom=approach.ariaPressed!=="true";approach.ariaPressed=String(zoom);
 orbit.zoom(zoom?1.32:1);controlLabels();
};
function move(n){
 const idx=(selected+n+planets.length)%planets.length;
 dir=Math.sign(n);history.replaceState(null,"","#"+planets[idx].id);routeChange();
}
let start;
const allowTravel=()=>!dlg.open&&window.scrollY<=1;
function travel(n){
 if(!allowTravel())return false;
 if(n>0&&selected===planets.length-1){location.hash="tour";return true}
 if(n<0&&selected===0)return false;
 playback(false);move(n);return true
}
home.addEventListener("wheel",e=>{
 if(e.ctrlKey||e.altKey||!allowTravel()||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
 const now=performance.now(),delta=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1);
 if(!delta)return;
 if(now-wheelAt>190||wheelDelta*delta<0)wheelDelta=0;
 wheelAt=now;
 if(now<scrollAt){e.preventDefault();return}
 if(delta<0&&selected===0)return;
 e.preventDefault();wheelDelta+=delta;
 if(Math.abs(wheelDelta)>=38){
  const n=Math.sign(wheelDelta);wheelDelta=0;scrollAt=now+(reduce.matches?250:820);travel(n)
 }
},{passive:false});
home.addEventListener("touchstart",e=>{
 start=null;
 if(e.touches.length!==1||!allowTravel()||e.target.closest("header,#light"))return;
 const p=e.touches[0];start={x:p.clientX,y:p.clientY};
},{passive:true});
home.addEventListener("touchmove",e=>{
 if(!start||e.touches.length!==1){start=null;return}
 const p=e.touches[0],x=p.clientX-start.x,y=p.clientY-start.y;
 if(Math.abs(x)+Math.abs(y)>6&&e.cancelable)e.preventDefault();
 orbit.pan(x/120,y/120);

},{passive:false});
home.addEventListener("touchend",e=>{
 if(!start)return;
 const p=e.changedTouches[0],x=p.clientX-start.x,y=p.clientY-start.y;
 start=null;orbit.pan(0,0);
 if(Math.max(Math.abs(x),Math.abs(y))<45)return;
 if(Math.abs(x)>Math.abs(y)){playback(false);move(x<0?1:-1)}
 else travel(y<0?1:-1)
});
home.addEventListener("touchcancel",()=>{start=null;orbit.pan(0,0)});
home.onpointermove=e=>{
 if(reduce.matches||e.pointerType!=="mouse")return;
 const x=e.clientX/home.clientWidth*2-1,y=(e.clientY+scrollY)/home.clientHeight*2-1;
 orbit.pan(x,y);
};
home.addEventListener("pointerleave",()=>orbit.pan(0,0));
function show(id){
 const found=planets.findIndex(p=>p.id===id),landing=found<0,prior=selected;
 selected=landing?0:found;
 const item=planets[selected];
 home.classList.toggle("detail",!landing);
   const color=landing?"#87baff":item.color;
   document.documentElement.style.setProperty("--accent",color);
   $("#waypoint span").textContent="0"+(selected+1)+"　 /　07";
   $("#waypoint b").textContent=item.name;
   approach.ariaPressed="false";controlLabels();
   orbit.show(item.i,Math.abs(selected-prior)===1?Math.sign(selected-prior):dir,landing);
 $("#overline").textContent=landing?"VANTA 3.0":t("Stop","Станция")+" 0"+(selected+1)+" / 0"+planets.length;
 $("em").hidden=!landing;
 $("h1").textContent=landing?"Origin":item.name;
 $("#feature").hidden=landing;$("#feature").textContent=item.feature;
 $("#lead").textContent=landing?t("Explore seven planets to discover HyperGlass, Prisma and the new VANTA Link.","Семь планет — семь возможностей браузера. Откройте HyperGlass, Prisma и новый VANTA Link."):item.lead;
 const next=planets[(selected+1)%planets.length];
 $("#explore").href="#"+next.id;
 $("#explore span").textContent=landing?t("Start flight","Начать полёт"):next.name;
 if(!reduce.matches)$("article").animate([{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"none"}],{duration:420});
}
function routeChange(){
 const key=location.hash.slice(1)||"home",id=({wallpapers:"studio",downloads:"download",install:"download",shield:"privacy",connect:"link",performance:"gaming"})[key]||key;
 $("#lang").href=(ru?"index.html":"?lang=ru")+location.hash;
 if(id==="download"){
  playback(false);
  if(!lastSection)show("home");
  if(!dlg.open)dlg.showModal();return
 }
 if(dlg.open)dlg.close();
 if(id==="tour")playback(false);
 const gallery=id==="tour";
 if(!gallery||!lastSection)show(gallery?"home":id);
 lastSection=gallery?"tour":(planets.some(p=>p.id===id)?id:"home");
 if(gallery){if(!previous)shot(activeShot);$("#tour").scrollIntoView()}else window.scrollTo({top:0,behavior:"instant"});
 previous=key;
}
function dismiss(){dlg.close()}
dlg.onclose=()=>{if(["download","downloads","install"].includes(location.hash.slice(1)))history.replaceState(null,"","#"+(lastSection||"home"))};
$(".close").onclick=dismiss;dlg.onclick=e=>{if(e.target===dlg&&e.clientX<dlg.getBoundingClientRect().left)dismiss()};
window.addEventListener("keydown",e=>{
 if(dlg.open)return;
 if(e.target.matches("input,textarea,select")||e.metaKey||e.ctrlKey||e.altKey)return;
 if(allowTravel()&&["ArrowUp","ArrowDown","PageDown","PageUp"].includes(e.key)){
    e.preventDefault();travel(["ArrowDown","PageDown"].includes(e.key)?1:-1)
 }else if(["ArrowLeft","ArrowRight"].includes(e.key)&&home.getBoundingClientRect().bottom>innerHeight/2){
    e.preventDefault();playback(false);move(e.key==="ArrowLeft"?-1:1)
 }
});
window.addEventListener("resize",stars);stars();
window.addEventListener("hashchange",routeChange);
routeChange();
})();
