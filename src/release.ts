export const published = "2.0.0";
export const build = "3.1.0-light.1";
export const site = "https://aqsyloo.github.io/Vanta/";
export const repository = "https://github.com/aqsyloo/Vanta";

export function releaseTags(value: string) {
  const [first, stable] = value.split("|");
  const valid = (tag: string) =>
    /^v\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(tag) ? tag : "";
  return { latest: previewTag(first) ? first : valid(first), stable: valid(stable) };
}
export const previewTag=(tag:string)=>/^v\d{1,5}\.\d{1,5}\.\d{1,5}-(?:rc|beta|light)\.[1-9]\d{0,3}$/.test(tag);
export function releaseNotes(raw:string){
  try{
    const encoded=raw.split("|")[2]||"";
    if(encoded.length>8750)return "";
    return new TextDecoder().decode(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))).slice(0,1600);
  }catch{return ""}
}
export function newer(tag: string, current = build) {
  if (!previewTag(tag) && !/^v\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(tag)) return false;
  const a = tag.slice(1).split("-")[0].split(".").map(Number),
    b = current.split("-")[0].split(".").map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  if(!current.includes("-"))return false;
  if(!previewTag(tag))return true;
  const rank=(s:string)=> (s.includes("-rc.")?10000:0)+Number(s.split(".").pop());
  return rank(tag)>rank(current);
}
