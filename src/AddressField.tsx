import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { shortcut24 } from "./mirage24";
import { cleanTracking } from "./candidate";
import { Layers, History, Star, Search, Equal, Command, Copy, ClipboardPaste } from "lucide-react";
import { suggest } from "./responsiveness";
import { risk } from "./instruments";
import type { Entry, Tab } from "./ui";

type Props = {
  remember:(value:string|null)=>void;
  restore:()=>string|undefined;
  slot:number;
  feedback:(message:string)=>void;
  field: React.RefObject<HTMLInputElement | null>;
  url: string;
  focus: boolean;
  edit: (active: boolean) => void;
  send: (op: string, data?: object) => void;
  streamer: boolean;
  search: string;
  engine: string;
  engines: string[];
  switchEngine: (name:string) => void;
  safeLinks: boolean;
  rows: Tab[];
  stars: Entry[];
  history: Entry[];
  answer: (query: string) => string;
  matches: (query: string) => string[];
  names: Record<string, string>;
  go: (query: string) => void;
  select: (id: number) => void;
  openPanel: (key: string) => void;
  tr: (ru: string, en: string) => string;
};

// Keep edits local. Neither a stats tick nor a navigation event should replace
// the draft or selection. The popup follows toolbar geometry, not key events.
export function AddressField({
  remember,restore,feedback,slot,
  field,
  url,
  focus,
  edit,
  send,
  streamer,
  search,
  engine, engines, switchEngine,
  safeLinks,
  rows,
  stars,
  history,
  answer,
  matches,
  names,
  go,
  select,
  openPanel,
  tr,
}: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const initial = useRef(url);
  const firstPress = useRef(false);
  const [active, highlight] = useState(-1);
  const menu = useRef<HTMLDivElement>(null);
  const host = focus
    ? field.current?.closest(".app")?.querySelector("main")
    : null;
  const query = host && draft !== null ? draft.trim() : "";
  const visible = !!query;
  useLayoutEffect(() => {
    if (!focus) {
      setDraft(null);
      highlight(-1);
      if (field.current === document.activeElement) field.current?.blur();
    }
  }, [focus, field]);
  useLayoutEffect(() => {
    const box = field.current?.parentElement,
      list = menu.current;
    if (!visible || !box || !list || !host) return;
    function align() {
      const rect = box!.getBoundingClientRect();
      list!.style.left = rect.left - host!.getBoundingClientRect().left + "px";
      list!.style.width = rect.width + "px";
    }
    align();
    const observer = new ResizeObserver(align);
    observer.observe(box);
    observer.observe(host);
    // Only the shell can send this IPC. Measure after layout, in the same
    // physical pixels as the native child windows, including display scaling.
    const native = !!url;
    const clip = new ResizeObserver(() => {
      if (!list.isConnected) return;
      const r = list.getBoundingClientRect();
      send("addressPopup", {
        rect: [r.left, r.top, r.right, r.bottom, 42].map((n) =>
          Math.round(n * window.devicePixelRatio),
        ),
      });
    });
    if (native) {
      clip.observe(list);
      clip.observe(host);
    }
    return () => {
      observer.disconnect();
      clip.disconnect();
      if (native) send("addressPopup");
    };
  }, [visible, host, field, !!url, send]);
  useLayoutEffect(() => {
    if (active >= 0)
      menu.current
        ?.querySelector("[aria-selected=true]")
        ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  function change(text: string) {
    remember(text);
    setDraft(text);
    highlight(-1);
  }
  const options: { icon: React.ReactNode; label: string; run: () => void }[] =
    [];
  if (query) {
    const site=shortcut24(query);
    const result = answer(query);
    if (result)
      options.push({
        icon: <Equal />,
        label: result,
        run: () => change(result),
      });
    options.push({
      icon: <Search />,
      label: site ? site.name + "  ·  " + site.text : engine + "  ·  " + query,
      run: () => go(query),
    });
    if (query.startsWith(">")) {
      for (const k of matches(query).slice(0, 5))
        options.push({
          icon: <Command />,
          label: names[k],
          run: () => {
            field.current?.blur();
            openPanel(k);
          },
        });
    }
    for (const x of suggest<Entry>(query, rows, stars, history)) {
      options.push({
        icon: "icon" in x && typeof x.icon === "string" && x.icon.startsWith("data:image/") ?
          <img width="18" height="18" src={x.icon} alt="" /> :
          "id" in x ? <Layers /> : stars.includes(x) ? <Star /> : <History />,
        label: x.title + "　" + x.url,
        run: () => ("id" in x ? select(Number(x.id)) : go(x.url)),
      });
    }
  }
  const chosen = options[active] ? active : -1;
  return (
    <>
      <input
        data-slot={slot}
        aria-label="URL"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? "address-options" : undefined}
        aria-activedescendant={chosen >= 0 ? "address-" + chosen : undefined}
        spellCheck={false}
        autoComplete="off"
        ref={field}
        placeholder={search}
        value={focus ? (draft ?? initial.current) : streamer ? "" : url}
        onMouseDown={(e) => {
          firstPress.current = e.button === 0 && !e.shiftKey && !focus;
        }}
        onFocus={(e) => {
          if (focus) return;
          const saved=restore();
          if(saved!==undefined)setDraft(saved);
          initial.current = saved??url;
          edit(true);
          // WebView2 can restore the old range during focus, even after Escape.
          // Collapse it here so a new drag anchors at the pressed character.
          if (firstPress.current) e.currentTarget.setSelectionRange(0, 0);
          else e.currentTarget.select();
        }}
        onClick={(e) => {
          const input = e.currentTarget;
          if (firstPress.current && e.detail === 1 && input.selectionStart === input.selectionEnd)
            input.select();
          firstPress.current = false;
        }}
        onBlur={() => {
          firstPress.current = false;
          edit(false);
        }}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) {
            e.stopPropagation();
            return;
          }
          if(e.key==="Escape")remember(null);
          if(e.key==="Tab" && !e.shiftKey && chosen<0 && query && !/[\s@]/.test(query)){
            const item=[...rows,...stars,...history].find(x=>x.url.replace(/^https?:\/\/(www\.)?/i,"").toLowerCase().startsWith(query.toLowerCase()));
            if(item){e.preventDefault();change(item.url);return;}
          }
          if (e.altKey && e.key === "ArrowDown") {
            e.preventDefault();
            e.stopPropagation();
            switchEngine(engines[(engines.indexOf(engine)+1)%engines.length]);
          } else if (visible && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            highlight(
              e.key === "ArrowDown"
                ? (chosen + 1) % options.length
                : chosen <= 0
                  ? options.length - 1
                  : chosen - 1,
            );
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (options.length) options[Math.max(0, chosen)].run();
            else if (e.currentTarget.value.trim()) go(e.currentTarget.value);
          }
        }}
      />
      <button type="button" className="addressTool24" title={tr("Вставить и перейти","Paste and go")}
        onMouseDown={e=>e.preventDefault()} onClick={async()=>{
          const live=field.current, identity=live?.dataset.slot;
          try{
            const value=await navigator.clipboard.readText();
            if(!live||!live.isConnected||live.dataset.slot!==identity)return;
            if(value.trim()&&!value.trim().startsWith(">"))go(value.trim());
            else feedback(tr("В буфере нет адреса или запроса","No address or search in clipboard"));
          }catch{feedback(tr("Нажмите Ctrl+V для вставки","Press Ctrl+V to paste"))}
        }}><ClipboardPaste size={15}/></button>
      {url&&!streamer&&<button type="button" className="addressTool24" title={tr("Скопировать без меток отслеживания","Copy without tracking tags")}
        onMouseDown={e=>e.preventDefault()} onClick={async()=>{
          try{await navigator.clipboard.writeText(cleanTracking(url));feedback(tr("Ссылка скопирована","Link copied"))}
          catch{feedback(tr("Не удалось скопировать","Could not copy link"))}
        }}><Copy size={15}/></button>}
      <button type="button" className="engine21"
          title={tr("Сменить поисковик","Switch search engine")+" · Alt + ↓"}
          aria-label={tr("Сменить поисковик","Switch search engine")+" · "+engine}
          onMouseDown={e=>e.preventDefault()}
          onClick={()=>switchEngine(engines[(engines.indexOf(engine)+1)%engines.length])}>
          <span>{engine}</span> ⌄
        </button>
      {host &&
        visible &&
        createPortal(
          <div
            ref={menu}
            className="suggest glassSuggestions"
            role="listbox"
            aria-label={tr("Подсказки", "Suggestions")}
            id="address-options"
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((item, index) => (
              <button
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={index === chosen}
                key={index}
                id={"address-" + index}
                onClick={item.run}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            {safeLinks && risk(query) && (
              <p>
                ⚠{" "}
                {tr(
                  "Проверьте адрес перед переходом",
                  "Check this address before navigating",
                )}
              </p>
            )}
          </div>,
          host,
        )}
    </>
  );
}
