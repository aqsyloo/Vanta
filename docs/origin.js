"use strict";
(()=>{
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const ru=new URLSearchParams(location.search).get("lang")==="ru",t=(en,r)=>ru?r:en;
function worlds(t) {
 return [
  ["spaces",t("Neptune","Нептун"),"#68a3ff","Prisma · RustyFiles",t("Queue downloads in Prisma and open their folders in RustyFiles.","Соберите очередь загрузок в Prisma и откройте папку с файлами в RustyFiles.")],
  ["gaming",t("Mars","Марс"),"#ff825a","Argus",t("Check memory use and switch profiles when starting a game.","Следите за расходом памяти и переключайте профили перед игрой.")],
  ["studio",t("Saturn","Сатурн"),"#c4d7ff",t("Studio","Студия"),t("Preview wallpapers before choosing a background for the new tab.","Посмотрите, как меняется новая вкладка с разными обоями.")],
  ["link",t("Earth","Земля"),"#64ddd1","VANTA Link",t("Pass links and text between your devices over your local network.","Передавайте ссылки и текст между устройствами по локальной сети.")],
  ["glass",t("Mercury","Меркурий"),"#c4ceea","HyperGlass",t("See the wallpaper through layers of frosted glass on the start page.","Рассмотрите обои сквозь слои матового стекла на главной странице.")],
  ["privacy",t("Venus","Венера"),"#ffae62",t("Privacy","Приватность"),t("Private tabs hide your personal shortcuts and recent activity.","В приватных вкладках скрыты личные ярлыки и недавние действия.")],
  ["mobile",t("Uranus","Уран"),"#80f4e3",t("Mobile","На телефоне"),t("Reach your tabs and the central VANTA menu with one hand.","Переключайте вкладки и открывайте центральное меню VANTA одной рукой.")]
 ].map(([id,name,color,feature,lead],i)=>({id,name,color,feature,lead,i}));
}

const catalog=worlds(t),planets=[{id:"home",i:-1,name:"Light",color:"#87baff"},
 ...[2,3,1,5,4,6,0].map(i=>catalog[i]),{id:"return",i:-1,name:"VANTA",color:"#a1caff"}],reduce=matchMedia("(prefers-reduced-motion: reduce)");
const home=$("#home"),dlg=$("dialog.get"),viewer=$(".viewer");
const flight=$("#flight"),article=$("article"),last=planets.length-1;
const bodies=planets.map(item=>item.i+1);
bodies[1]=8;
let selected=-1,activeShot="home",section="",timer=0,leg=0,position=0;
const play=$("#autoplay"),orbit=orbitCamera(reduce,bodies,frame);
function playback(enable){
 clearInterval(timer);timer=0;
 if(enable)timer=setInterval(()=>{if(position===last)playback(false);else move(1)},6400);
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
 all(".close").forEach(b=>b.ariaLabel="Закрыть");
 $(".systems").ariaLabel="Платформа";viewer.ariaLabel="Снимок экрана";
 $(".zoom-shot").ariaLabel="Увеличить снимок";
 $("#light").ariaLabel="Управление планетой";$(".tabs").ariaLabel="Снимки экрана";
}
const bar=$("header");
for (const link of bar.querySelectorAll("nav a")) {
 const label=link.querySelector("span").textContent;
 link.setAttribute("aria-label",label);link.title=label
}
bar.addEventListener("pointermove",e=>{
 if(reduce.matches||e.pointerType!=="mouse")return;
 bar.style.setProperty("--glint",Math.round(e.clientX-bar.getBoundingClientRect().left)+"px")
});
bar.addEventListener("pointerleave",()=>bar.style.removeProperty("--glint"));
const shots={
 home:["light-home.png",t("Hover over a tab to preview it. Click the V at the center for the tab map and quick actions.","Наведите курсор на вкладку для предпросмотра. Нажмите V в центре, чтобы открыть карту вкладок и быстрые действия.")],
 prisma:["origin-prisma.jpg",t("One field for direct downloads. Choose the number of streams and a speed limit or queue the file for later.","Одно поле для прямой ссылки. Задайте число потоков и лимит скорости или отложите загрузку.")],
 android:["light-android.png",t("When the Android tab bar fills up, the active tab keeps its title. Tap a compact tab to expand it.","На Android свёрнутые вкладки освобождают место для заголовка активной страницы. Коснитесь значка, чтобы развернуть вкладку.")]
};
function tabs(group,panel,attribute,select){
 const buttons=all(group+" [role=tab]");
 function activate(key){
   const index=buttons.findIndex(b=>b.dataset[attribute]===key);
   if(index===-1)return;
   buttons.forEach((b,i)=>{
     b.setAttribute("aria-selected",String(i===index));b.tabIndex=i===index?0:-1
   });
   $(group).style.setProperty("--tab",index);
   $(panel).setAttribute("aria-labelledby",buttons[index].id);
   select(key);
 }
 buttons.forEach((btn,i)=>{
   btn.onclick=()=>activate(btn.dataset[attribute]);
   btn.onkeydown=e=>{
     const count=buttons.length;
     const j={ArrowLeft:(i+count-1)%count,ArrowRight:(i+1)%count,Home:0,End:count-1}[e.key];
     if(j===undefined)return;
     e.preventDefault();e.stopPropagation();buttons[j].focus({preventScroll:true});buttons[j].click()
   }
 });
 return activate
}
const shot=tabs(".tabs","#preview","shot",key=>{
 activeShot=key;
 $("#tour").dataset.view=key;
 $(".tour figure").dataset.preview=key;$("#shot").src=shots[key][0];$("#caption").textContent=shots[key][1];
 $("#shot").alt=t("VANTA screenshot · ","Снимок VANTA · ")+key;
 if(!reduce.matches)$("#preview").animate([{opacity:.42,transform:"translateY(7px)"},{opacity:1,transform:"translateY(0)"}],{duration:380,easing:"ease-out"});
});
shot("home");
$(".zoom-shot").onclick=()=>{
 const full=viewer.querySelector("img");
 full.src=$("#shot").src;full.alt=$("#shot").alt;
 viewer.showModal()
};
viewer.onclick=e=>{if(!e.target.matches("img"))viewer.close()};
const chooseSystem=tabs(".systems",".files","system",os=>{
 all(".files a").forEach(a=>{
   const visible=a.dataset.file.endsWith(os==="ios"?".ipa":os==="android"?".apk":".exe")||os==="win"&&a.dataset.file.endsWith(".zip");
   a.hidden=!visible;a.toggleAttribute("data-active",visible)
 });
 $("#file-note").textContent={
   win:t("The Windows builds are unsigned.","Сборки Windows без цифровой подписи."),
   android:t("Light updates Origin 3.0 in place. Lumen 2.0 remains separate.","Light обновит Origin 3.0 с сохранением профиля. Lumen 2.0 останется отдельным приложением."),
   ios:t("Sign the IPA before installing it on iPhone or iPad.","Перед установкой на iPhone или iPad подпишите файл IPA.")
 }[os];
});
chooseSystem("win");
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
const stage=$(".stage"),controls=$("#light");
$(".shuttle.back").onclick=()=>{manual();move(-1)};
$(".shuttle.forward").onclick=()=>{manual();move(1)};
function show(index){
 selected=index;
 const item=planets[index],landing=index===0,final=index===last;
 const inside=!landing&&!final;
 home.dataset.chapter=item.id;
 if(inside){
   if(controls.parentElement!==article)article.append(controls);
   $(".shuttle.back").ariaLabel=t("Back to ","Назад — ")+planets[index-1].name;
   $(".shuttle.forward").ariaLabel=t("Next — ","Дальше — ")+planets[index+1].name;
 }else if(controls.parentElement!==stage)stage.append(controls);
 article.classList.toggle("glass",inside);
 home.classList.toggle("detail",!landing&&!final);
 document.documentElement.style.setProperty("--accent",item.color);
 $("#waypoint span").textContent=landing?"VANTA 3.1":final?"07　/　07":"0"+index+"　/　07";
 $("#waypoint b").textContent=landing?t("Stable","Релиз"):final?"Light":item.name;
 approach.ariaPressed="false";orbit.zoom(1);controlLabels();
 $("#overline").textContent=landing?"VANTA 3.1":final?"VANTA 3.1　/　LIGHT":t("Orbit","Орбита")+" 0"+index+" / 07";
 $("em").hidden=!landing;
 if(landing||final)$("h1").innerHTML="VANTA <span>Light</span>";
 else $("h1").textContent=item.name;
 if(section!=="tour")markSection(landing?"home":"studio");
 $("#feature").hidden=landing||final;$("#feature").textContent=item.feature||"";
 $("#lead").textContent=landing?t("Compact tabs, a quicker return to your session and a lighter touch with memory.","Компактные вкладки, быстрый возврат к работе и меньше памяти для миниатюр."):
 final?t("Download VANTA 3.1 Light for Windows, Android, iPhone and iPad.","Скачайте VANTA 3.1 Light для Windows, Android, iPhone и iPad."):item.lead;
 const next=planets[index+1];
 $("#explore").href=final?"#download":"#"+next.id;
 $("#explore span").textContent=landing?t("Start flight","Начать полёт"):final?t("Download","Скачать"):index===last-1?t("Return","Вернуться"):next.name;
 const more=$(".actions .more");
 more.href=final?"#home":"#tour";
 more.querySelector("span").textContent=final?t("Fly again","Ещё раз"):t("See the browser","Обзор браузера");
}
function frame(index,delta){
 if(selected!==index)show(index);
 const portal=(index===0||index===last||index===1&&delta<0||index===last-1&&delta>0);
 const opacity=1-smoothFlight(portal?(Math.abs(delta)-.048)/.25:(Math.abs(delta)-.11)/.34);
 article.style.opacity=String(opacity);
 home.style.setProperty("--station",String(opacity));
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
function markSection(id){
 const key=id==="home"||id==="tour"?id:"studio";
 bar.dataset.section=key;
 all("nav a").forEach(a=>{
   if(a.hash==="#"+key)a.setAttribute("aria-current","location");
   else a.removeAttribute("aria-current")
 })
}
function address(id){
 if(section===id)return;
 section=id;
 if(id==="tour"||home.dataset.chapter===id||id==="return")markSection(id);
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
 address(planets[index].id)
}
function visit(id,immediate=false){
 if(id==="tour"){
   playback(false);address(id);
   position=last;orbit.seek(last,true);
   $("#tour").scrollIntoView({behavior:"instant"});return
 }
 const index=Math.max(0,planets.findIndex(p=>p.id===id));
 address(planets[index].id);
 const jump=immediate||position===index||Math.abs(position-index)>1.01;
 position=index;
 window.scrollTo({top:leg*index,behavior:"instant"});
 orbit.seek(index,jump,true)
}
function move(step,cycle=true){
 // From a partial flight, the first arrow finishes that leg or retraces it.
 const next=step>0?Math.floor(position+.001)+1:Math.ceil(position-.001)-1;
 if(!cycle&&next>last)return visit("tour");
 if(!cycle&&next<0)return visit("home");
 const i=(next+planets.length)%planets.length;
 visit(planets[i].id)
}
const inFlight=()=>!viewer.open&&!dlg.open&&scrollY<=last*leg+1;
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
 if(viewer.open)viewer.close();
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
$(".close").onclick=dismiss;dlg.onclick=e=>{
 const b=dlg.getBoundingClientRect();
 if(e.target===dlg&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dismiss()
};
all('a[href^="#"]').forEach(link=>link.addEventListener("click",e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();manual();
 if(link.hash==="#download"){
   chooseSystem(link.dataset.os||"win");
 }
 if(location.hash!==link.hash)history.pushState(null,"",link.hash);
 routeChange()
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
