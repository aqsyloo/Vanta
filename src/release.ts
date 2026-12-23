export const published = "1.2.0";
export const build = "1.3.0-beta.1";
export const site = "https://aqsyloo.github.io/Vanta/";
export const repository = "https://github.com/aqsyloo/Vanta";

export function releaseTags(value: string) {
  const [first, stable] = value.split("|");
  const valid = (tag: string) =>
    /^v\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(tag) ? tag : "";
  return { latest: valid(first), stable: valid(stable) };
}
export function newer(tag: string, current = build) {
  if (!/^v\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(tag)) return false;
  const a = tag.slice(1).split(".").map(Number),
    b = current.split("-")[0].split(".").map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return current.includes("-");
}
