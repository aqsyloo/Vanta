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
const flight=$("#flight"),article=$("article"),last=planets.length-1;
const bodies=planets.map(item=>item.i+1);
bodies[0]=8; // Blue Saturn for the Origin cover, classic Saturn for #studio.
let selected=-1,activeShot="home",section="",timer=0,leg=0,position=0;
const play=$("#autoplay"),orbit=orbitCamera(reduce,bodies,frame);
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
function show(index){
 selected=index;
 const item=planets[index],landing=index===0&&bodies[0]===8;
 home.classList.toggle("detail",!landing);
 document.documentElement.style.setProperty("--accent",landing?"#87baff":item.color);
 $("#waypoint span").textContent="0"+(index+1)+"　 /　07";
 $("#waypoint b").textContent=item.name;
 approach.ariaPressed="false";orbit.zoom(1);controlLabels();
 $("#overline").textContent=landing?"VANTA 3.0":t("Stop","Станция")+" 0"+(selected+1)+" / 0"+planets.length;
 $("em").hidden=!landing;
 $("h1").textContent=landing?"Origin":item.name;
 $("#feature").hidden=landing;$("#feature").textContent=item.feature;
 $("#lead").textContent=landing?t("Explore seven planets to discover HyperGlass, Prisma and the new VANTA Link.","Семь планет — семь возможностей браузера. Откройте HyperGlass, Prisma и новый VANTA Link."):item.lead;
 const next=planets[(selected+1)%planets.length];
 $("#explore").href="#"+next.id;
 $("#explore span").textContent=landing?t("Start flight","Начать полёт"):next.name;
}
function frame(index,delta){
 if(selected!==index)show(index);
 const opacity=1-smoothFlight((Math.abs(delta)-.11)/.34);
 article.style.opacity=String(opacity);
 article.style.transform="translateY("+(-delta*68)+"px)";
 article.inert=opacity<.05
}

// Scrolling is native. The camera follows the fractional scroll position, even
// when the user stops between worlds or changes direction during a flight.
flight.style.setProperty("--flight-length",last*100+(CSS.supports("height","1svh")?"svh":"vh"));
function measure(){
 const next=(flight.offsetHeight-home.offsetHeight)/last;
 if(leg&&next!==leg){
   const pastEnd=Math.max(0,scrollY-last*leg);
   window.scrollTo({top:position*next+pastEnd,behavior:"instant"})
 }
 leg=next
}
measure();
function address(id){
 if(section===id)return;
 section=id;
 const hash="#"+id;
 if(!dlg.open&&location.hash!==hash&&(location.hash||id!=="home"))history.replaceState(null,"",hash);
 $("#lang").href=(ru?"index.html":"?lang=ru")+hash
}
function syncScroll(){
 const value=Math.max(0,Math.min(last,scrollY/leg));
 const next=Math.abs(value-Math.round(value))*leg<1?Math.round(value):value;
 if(next!==position){
   position=next;orbit.seek(position)
 }
 if(scrollY>last*leg+1){address("tour");return}
 const index=Math.round(position);
 address(index===0&&bodies[0]===8?"home":planets[index].id)
}
function visit(id,immediate=false,loop=0){
 if(id==="tour"){
   playback(false);address(id);
   position=last;orbit.seek(last,true);
   $("#tour").scrollIntoView({behavior:"instant"});return
 }
 const index=Math.max(0,planets.findIndex(p=>p.id===id));
 const cover=index===0?(id==="studio"?3:8):bodies[0];
 if(bodies[0]!==cover){bodies[0]=cover;if(selected===0)selected=-1}
 address(index===0&&cover===8?"home":planets[index].id);
 const jump=immediate||position===index||(!loop&&Math.abs(position-index)>1.01);
 position=index;
 window.scrollTo({top:leg*index,behavior:"instant"});
 orbit.seek(index,jump,loop)
}
function move(step,cycle=true){
 // From a partial flight, the first arrow finishes that leg or retraces it.
 const next=step>0?Math.floor(position+.001)+1:Math.ceil(position-.001)-1;
 if(!cycle&&next>last)return visit("tour");
 if(!cycle&&next<0)return visit("home");
 const i=(next+planets.length)%planets.length;
 visit(i===0&&bodies[0]===8?"home":planets[i].id,false,next>last?1:next<0?-1:0)
}
const inFlight=()=>!dlg.open&&scrollY<=last*leg+1;
function manual(){if(timer)playback(false)}
window.addEventListener("scroll",syncScroll,{passive:true});
window.addEventListener("resize",()=>{measure();syncScroll()});
home.addEventListener("wheel",manual,{passive:true});
let start;
home.addEventListener("touchstart",e=>{
 manual();
 start=e.touches.length===1&&inFlight()&&!e.target.closest("header,#light")?e.touches[0]:null
},{passive:true});
home.addEventListener("touchmove",e=>{if(e.touches.length!==1)start=null},{passive:true});
home.addEventListener("touchend",e=>{
 if(!start)return;
 const p=e.changedTouches[0],x=p.clientX-start.clientX,y=p.clientY-start.clientY;
 start=null;
 if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.5)move(x<0?1:-1)
});
home.addEventListener("touchcancel",()=>{start=null});
home.onpointermove=e=>{
 if(reduce.matches||e.pointerType!=="mouse")return;
 const box=home.getBoundingClientRect();
 orbit.pan(e.clientX/box.width*2-1,(e.clientY-box.top)/box.height*2-1)
};
home.addEventListener("pointerleave",()=>orbit.pan(0,0));

const aliases={wallpapers:"studio",downloads:"download",install:"download",shield:"privacy",connect:"link",performance:"gaming"};
function routeChange(){
 const key=location.hash.slice(1)||"home",id=aliases[key]||key;
 manual();
 if(id==="download"){
   if(!section){visit("home",true);history.replaceState(null,"","#download")}
   if(!dlg.open)dlg.showModal();
   return
 }
 if(dlg.open)dlg.close();
 visit(id,!section||section==="tour")
}
function dismiss(){dlg.close()}
dlg.onclose=()=>{if(["download","downloads","install"].includes(location.hash.slice(1)))history.replaceState(null,"","#"+section)};
$(".close").onclick=dismiss;dlg.onclick=e=>{if(e.target===dlg&&e.clientX<dlg.getBoundingClientRect().left)dismiss()};
all('a[href^="#"]').forEach(link=>link.addEventListener("click",e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();manual();
 if(location.hash!==link.hash)history.pushState(null,"",link.hash);
 if(link.id==="explore"&&selected===last)visit("studio",false,1);
 else routeChange()
}));
window.addEventListener("keydown",e=>{
 if(!inFlight()||e.target.matches("input,textarea,select")||e.metaKey||e.ctrlKey||e.altKey)return;
 const direction={ArrowRight:1,ArrowLeft:-1,ArrowDown:1,ArrowUp:-1,PageDown:1,PageUp:-1}[e.key];
 if(!direction)return;
 e.preventDefault();manual();move(direction,e.key==="ArrowRight"||e.key==="ArrowLeft")
});
window.addEventListener("hashchange",routeChange);
routeChange();
})();
