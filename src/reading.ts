import type { Tab } from "./ui";
export type Item = {
  key: string;
  url: string;
  title: string;
  text: string;
  minutes: number;
  at: number;
  space: number;
  progress: number;
};
export function itemKey(t: Tab) {
  return t.space + "|" + t.url;
}
export function article(tab: Tab, body: string) {
  body = body.slice(0, 180000);
  if (
    !/^https?:\/\//i.test(tab.url) ||
    ![0, 1, 2].includes(tab.space) ||
    !body.trim()
  )
    throw Error();
  const entry: Item = {
    key: itemKey(tab),
    url: tab.url,
    space: tab.space,
    text: body.trim(),
    title: tab.title || new URL(tab.url).hostname,
    minutes: Math.ceil(body.trim().split(/\s+/).length / 220),
    at: Date.now(),
    progress: 0,
  };
  return entry;
}
export const zoomSteps = [
  30, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300,
];

export function nextZoom(current: number, direction: number) {
  const at = zoomSteps.indexOf(current);
  if (!direction || at < 0) return 100;
  return zoomSteps[
    Math.min(zoomSteps.length - 1, Math.max(0, at + Math.sign(direction)))
  ];
}
