import type { Tab } from "./ui";

// Keep the original tabs in session order. Only the derived strip is regrouped.
// Identity invalidates this cache when a title or a URL is patched.
const topics = [
  ["Игры","Games","#85e3ac",/\b(game[s]?|gaming|steam(?:community|powered)?|epicgames|twitch|xbox|playstation|gog|itch|roblox|minecraft)\b|игр[аыуе]|гейм/i],
  ["Медиа","Media","#f4a1bf",/\b(youtube|youtu|video|music|spotify|vimeo|soundcloud|netflix|kinopoisk|rutube)\b|видео|музык|кино/i],
  ["Разработка","Dev","#99c5ff",/\b(github|gitlab|code|bitbucket|npmjs|crates|rust|developer|stackoverflow|api|programming|swift)\b|программир|разработ/i],
  ["Работа","Work","#d4b8ff",/\b(docs|notion|calendar|drive|figma|meet|slack|office|jira|teams|trello|mail|sheets|linear)\b|почта|задач|работ/i],
  ["Покупки","Shopping","#f2ca89",/\b(amazon|ebay|shop|shopping|market|store|wildberries|ozon|aliexpress|avito)\b|купить|магазин/i],
  ["Чтение","Reading","#8ce5e6",/\b(news|medium|wiki|wikipedia|blog|habr|book[s]?|article|substack)\b|стать[ия]|новост|книг/i],
] as const;
export const topicLabels = topics.map(([ru,en,tone])=>({ru,en,tone}));
type Item = Pick<Tab,"id"|"url"|"title"|"pin"|"folder"|"space"|"protected"|"detached">;
const cached = new WeakMap<Item,number>();
export function topic(tab: Item) {
  if (!tab.url || tab.folder || tab.pin || tab.space===3 || tab.protected || tab.detached) return -1;
  const hit = cached.get(tab);
  if (hit !== undefined) return hit;
  let key = -1;
  try {
    const url = new URL(tab.url);
    if (url.protocol==="https:" || url.protocol==="http:") {
      const byHost = topics.findIndex(row=>row[3].test(url.hostname));
      key = byHost>=0 ? byHost : topics.findIndex(row=>row[3].test((tab.title||"").slice(0,164)));
    }
  } catch { /* Invalid imported addresses stay ungrouped. */ }
  cached.set(tab,key);
  return key;
}
export function byTopic<T extends Item>(rows:T[]) {
  const groups = new Map<number,T[]>();
  for (const t of rows) {
    const key=topic(t);
    if (key<0) continue;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(t);
  }
  const sequence=Array.from(groups.values()).flat();
  let i=0;
  return rows.map(t=>topic(t)<0?t:sequence[i++]);
}
export const avatars=["◒","✦","☾","❖","✿","✧"];
export function profileLabels(value:unknown) {
  return [0,1,2,3].map(n=>{
    const row=Array.isArray(value)?value[n]:null;
    return {name:typeof row?.name==="string"?row.name.trim().slice(0,24):"",
      avatar:Number.isInteger(row?.avatar)&&avatars[row.avatar]?row.avatar:n};
  });
}
