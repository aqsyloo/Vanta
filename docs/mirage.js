"use strict";
(() => {
  const $ = (q) => document.querySelector(q);
  const all = (q) => [...document.querySelectorAll(q)];
  const ru = new URLSearchParams(location.search).get("lang") === "ru";
  const t = (en, rs) => ru ? rs : en;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const motion = { duration: 285, easing: "cubic-bezier(.22,1,.36,1)" };
  const features = all("#features button");
  const frame = $("#window"), url = $("#url");
  const activeMotions = new Set();

  document.documentElement.lang = ru ? "ru" : "en";
  if (ru) {
    document.title = "Попробовать Mirage · Браузер VANTA";
    $("#lang").textContent = "EN";
    $("#lang").lang = $("#lang").hreflang = "en";
    all("[data-ru]").forEach(el => el.textContent = el.dataset.ru);
    all('a[href$=".html"]').forEach(link => link.href += "?lang=ru");
    all('a[href^="download.html"]').forEach(link => link.href="download-ru.html#install");
    $("#features").ariaLabel="Возможности браузера";
    $("#tabs").ariaLabel="Вкладки демо";
    url.ariaLabel="Адрес в демо";
    $("#clear").ariaLabel="Сбросить черновик";
  }
  $("#reset").ariaLabel = t("Reset demo","Сбросить демо");
  $("#reset").title = $("#reset").ariaLabel;

  const pages = [
    {label:t("Atlas","Атлас"), name:"Atlas", scene:49, color:"#a8defa", level:0},
    {label:"Eventide", name:"Eventide", scene:40, color:"#9982ff", level:1},
    {label:"Lunar Path", name:"Lunar Path", scene:50, color:"#8fa9f3", level:2},
    {label:"Eclipse Bay", name:"Eclipse Bay", scene:46, color:"#4aebdb", level:1},
    {label:"Halo Drift", name:"Halo Drift", scene:45, color:"#ffbeac", level:1}
  ];
  const tips = {
    trails: t("Select a tab in the tree. Close the Eventide branch to remove both related tabs, then restore them.",
      "Выберите вкладку в дереве. Закройте ветку Eventide с двумя связанными вкладками и верните её обратно."),
    peek: t("Preview another page without leaving this one. Open it beside the original or in a separate tab.",
      "Откройте ссылку рядом с исходной страницей или перенесите её в отдельную вкладку."),
    address: t("Start typing in the address bar. Switch tabs, then come back to finish your search.",
      "Начните вводить запрос в адресной строке. Перейдите в другую вкладку и вернитесь к своему тексту."),
    glass: t("Move the slider to change the glass. Simulate a busy PC to see the simpler finish.",
      "Настройте стекло ползунком. Включите имитацию нагрузки, чтобы увидеть упрощённый вариант."),
    updates: t("Try the update flow. On Windows, the default installation can update when you exit.",
      "Попробуйте обновление в демо. В Windows при установке в стандартную папку можно обновляться при выходе.")
  };

  let current=1, mode="", closed=false, extra=false, paired=false, busy=false, staged=false;
  const drafts = new Map();
  const address = i => "atlas.example/" + pages[i].name.toLowerCase().replaceAll(" ","-");
  const image = i => "url(continuum/scene"+pages[i].scene+".webp)";
  const other = () => current===4 ? 3 : 4;
  const tabs = () => pages.map((_,i)=>i).filter(i=>(!closed || (i!==1 && i!==2)) && (i!==4 || extra));
  function fade(node){
    if(reduce.matches || !node.animate) return;
    const animation=node.animate([{opacity:.42},{opacity:1}],motion);
    activeMotions.add(animation);
    animation.onfinish=animation.oncancel=()=>activeMotions.delete(animation);
  }
  reduce.addEventListener("change",()=>{if(reduce.matches)for(const m of activeMotions)m.cancel()});
  function renderTabs(){
    for(const id of ["tabs","tree"]) {
      const area=$("#"+id);
      // Rebuild only when the set changes, retaining keyboard focus otherwise.
      const ids=tabs();
      const key=ids.join(",");
      if(area.dataset.list!==key){
        area.dataset.list=key;
        area.replaceChildren();
        for(const i of ids){
          const button=document.createElement("button"),dot=document.createElement("i");
          button.dataset.page=String(i);
          button.style.setProperty("--indent",String(pages[i].level));
          dot.style.setProperty("--dot",pages[i].color);
          dot.setAttribute("aria-hidden","true");
          if(i===3 && !closed) button.className="tail";
          const caption=document.createElement("span");
          caption.textContent=pages[i].label;
          button.append(dot,caption);
          button.onclick=()=>{current=i;paired=false;render()};
          area.append(button);
        }
      }
      for(const b of area.children)b.setAttribute("aria-pressed",String(+b.dataset.page===current));
    }
    const el=$('#tabs [aria-pressed="true"]');
    if(el)center($("#tabs"),el);
  }
  function center(area,el){
    if(area.scrollWidth>area.clientWidth){
      const offset=el.getBoundingClientRect().left-area.getBoundingClientRect().left;
      area.scrollLeft+=offset+(el.offsetWidth-area.clientWidth)/2;
    }
  }
  function renderGlass(){
    const n=+$("#depth").value;
    $("#depthValue").value=n+"%";
    $("#depth").disabled=busy;
    frame.classList.toggle("lightweight",busy);
    frame.style.setProperty("--soft",(.28*n)+"px");
    frame.style.setProperty("--shade",.87-.005*n);
    $("#load").ariaPressed=String(busy);
    $("#load").textContent=busy?t("Restore glass","Вернуть стекло"):t("Simulate load","Создать нагрузку");
  }
  function renderUpdate(){
    $("#staging").textContent=staged?t("Ready to install on exit","Установка при выходе"):t("Mirage · 1.14.0 available","Доступна Mirage · 1.14.0");
    $("#stage").textContent=staged?t("Reset simulation","Сбросить демо"):t("Update","Обновить");
  }
  function render(){
    const key=[mode,current,paired].join(":");
    const page=pages[current],next=other(),split=paired&&mode==="peek";
    const different=frame.dataset.state!==key;
    frame.dataset.state=key;
    frame.dataset.mode=mode;
    frame.style.setProperty("--image",image(current));
    frame.style.setProperty("--glow",page.color+"4a");
    $("#current strong").textContent=page.label;
    $("#second").hidden=!split;
    $("#second").style.setProperty("--image",image(next));
    $("#second strong").textContent=pages[next].label;
    $(".mini").style.setProperty("--image",image(next));
    $(".mini strong").textContent=pages[next].label;
    url.readOnly=mode!=="address";
    url.value=!url.readOnly && drafts.has(current)?drafts.get(current):address(current);
    $("#clear").hidden=url.readOnly||!drafts.has(current);
    $("#branch").textContent=closed?t("Restore branch","Вернуть ветку"):t("Close branch · 2","Закрыть ветку · 2");
    $("#guide").textContent=split?t("Both pages are open. Select another tab to return to the preview.","Обе страницы открыты. Выберите вкладку, чтобы вернуться к предпросмотру."):tips[mode];
    for(const b of features)b.ariaPressed=String(b.dataset.key===mode);
    for(const pane of all(".sheet"))pane.hidden=pane.id!==mode||split;
    if(different)fade($("#content"));
    renderTabs();
    renderGlass();
    renderUpdate();
  }
  function select(key){
    const button=features.find(b=>b.dataset.key===key)||features[0];
    mode=button.dataset.key;
    paired=false;
    center($("#features"),button);
    $("#lang").href=(ru?"mirage.html":"?lang=ru")+"#"+mode;
    render();
  }
  features.forEach(b=>b.onclick=()=>{
    history.replaceState(null,"","#"+b.dataset.key);
    select(b.dataset.key);
  });
  $("#branch").onclick=()=>{
    closed=!closed;
    if(closed && (current===1||current===2))current=0;
    if(!closed)current=1;
    render();
  };
  $("#split").onclick=()=>{paired=true;render();$('#tabs [aria-pressed=true]').focus({preventScroll:true})};
  $("#open").onclick=()=>{
    extra=true;current=other();paired=false;
    history.replaceState(null,"","#trails");
    select("trails");
    $('#tabs [aria-pressed=true]').focus({preventScroll:true});
  };
  url.addEventListener("focus",()=>{
    if(mode!=="address"){
      history.replaceState(null,"","#address");
      select("address");
      url.select();
    }
  });
  $("#edit").onclick=()=>{url.focus();url.select()};
  function restore(){
    drafts.delete(current);
    url.value=address(current);
    $("#clear").hidden=true;
    url.focus();
    url.select();
  }
  // Drafts have no network or disk path, including on Enter.
  url.oninput=()=>{
    if(url.value===address(current)) drafts.delete(current);
    else drafts.set(current,url.value);
    $("#clear").hidden=!drafts.has(current);
  };
  url.onkeydown=e=>{
    if(e.isComposing||url.readOnly)return;
    if(e.key==="Escape")restore();
    if(e.key==="Enter")url.blur();
  };
  $("#clear").onclick=restore;
  $("#depth").oninput=renderGlass;
  $("#load").onclick=()=>{busy=!busy;renderGlass()};
  $("#stage").onclick=()=>{staged=!staged;renderUpdate()};
  $("#reset").onclick=()=>{
    current=1;paired=busy=closed=extra=staged=false;
    drafts.clear();
    $("#depth").value="70";
    render();
  };
  select(location.hash.slice(1));
  addEventListener("hashchange",()=>{
    if(location.hash!=="#timings")select(location.hash.slice(1))
  });
  const trial=window.mirageBench;
  if(trial?.rows?.length && trial.rows.every(row=>row.length===5&&row.every(Number.isFinite))){
    $("#timings").hidden=$("#speed").hidden=false;
    $("#method").textContent=t(
      "Median / 95th percentile in ms from click to next interface frame. "+trial.switches+" switches per tab count on one PC with "+trial.pages+" local pages loaded. Excludes network time and page rendering.",
      "Медиана и 95-й процентиль в мс от клика до следующего кадра интерфейса. Переключений на каждый замер — "+trial.switches+". Один ПК, загружено локальных страниц — "+trial.pages+". Без учёта сети и отрисовки сайта."
    );
    const fmt=n=>n.toLocaleString(ru?"ru":"en",{maximumFractionDigits:2,minimumFractionDigits:2});
    for(const [count,a,b,c,d] of trial.rows){
      const tr=document.createElement("tr"),th=document.createElement("th");
      th.scope="row";th.textContent=String(count);tr.append(th);
      for(const values of [[a,b],[c,d]]){
        const td=document.createElement("td");
        td.textContent=values.map(fmt).join(" / ");
        tr.append(td);
      }
      $("tbody").append(tr);
    }
    if(location.hash==="#timings")$("#timings").scrollIntoView();
  }
})();
