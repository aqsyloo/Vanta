export function platform38(filename:string) {
  const name=filename.split(/[\\/]/).at(-1)||"";
  if(!name||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(name)||name.lastIndexOf(".")<1)return "";
  const ext=name.slice(name.lastIndexOf(".")+1).toLowerCase();
  if(["exe","msi","msix","msixbundle","appx","appxbundle"].includes(ext))return "Windows";
  return ext==="apk"?"Android":ext==="ipa"?"iOS":"";
}
export function compare38(actual:string,expected:string){
  const key=expected.trim().toLowerCase();
  if(!key)return "empty";
  if(!/^[a-f0-9]{64}$/.test(key))return "invalid";
  return key===actual.toLowerCase()?"match":"mismatch";
}
export function bulk38(rows:{state:string}[]){
  return {pause:rows.filter(r=>["active","queued"].includes(r.state)).length,
    resume:rows.filter(r=>r.state==="paused").length,stopping:rows.some(r=>r.state==="stopping")};
}
