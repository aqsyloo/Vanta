// Run from the repository root after packaging and writing SHA256SUMS.txt.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const name='Vanta-Setup-x64.exe', file=path.join(process.argv[2]||'.',name);
const tag='v'+fs.readFileSync('Cargo.toml','utf8').match(/^version = "([0-9.]+)"/m)[1];
const digest=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if(!fs.readFileSync('SHA256SUMS.txt','utf8').split(/\r?\n/).includes(digest.toUpperCase()+"  "+name))throw Error("Setup digest does not match");
const body=fs.readFileSync('CHANGELOG.md','utf8').split(/^## /m)[1];
if(!body.startsWith(tag.slice(1)+' '))throw Error("Add release notes first");
const feed={draft:false,prerelease:false,tag_name:tag,body:body.trim(),assets:[{
 name,size:fs.statSync(file).size,state:'uploaded',digest:'sha256:'+digest,
 browser_download_url:'https://github.com/aqsyloo/Vanta/releases/download/'+tag+'/'+name
}]};
fs.writeFileSync('docs/windows-update.json',JSON.stringify(feed,null,2)+'\n');
