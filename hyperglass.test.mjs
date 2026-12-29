import test from "node:test";
import assert from "node:assert/strict";
import {makeBevel,readHyper,hyperDefaults,optics,spring,flowLens,encodeGlass,decodeGlass,revealFrames} from "./src/hyperGlass.ts";
import {metrics,grouped,zipList,directURL,category,size} from "./src/workbench.ts";
import {rest} from "./src/lumenMotion.ts";
test("Legacy profiles inherit HyperGlass with bounded values",()=>{
  assert.deepEqual(readHyper(null),hyperDefaults);
  const x=readHyper({hgBend:-1,hgLight:121,hgEdge:Infinity,hgSpring:"100",hgBloom:false,hgWave:2});
  assert.equal(x.hgBend,0);assert.equal(x.hgLight,100);assert.equal(x.hgEdge,50);
  assert.equal(x.hgSpring,46);assert.equal(x.hgBloom,false);assert.equal(x.hgWave,true);
});
test("Appearance codes include only the named display values",()=>{
  const data={...hyperDefaults,hgLight:91,stars:["private"]};
  const text=encodeGlass(data);
  assert.equal(text.includes("private"),false);
  assert.deepEqual(decodeGlass(text),readHyper(data));
  for(const x of [text+";",text.replace("91","222"),"VANTA:HG1:null",text.replace("{",'{"secret":0,')])
    assert.equal(decodeGlass(x),null);
});
test("Economy, opacity and motion switches",()=>{
  for(const [enabled,quiet] of [[false,false],[false,true],[true,true]])
    assert.deepEqual(optics(hyperDefaults,enabled,quiet,210),{active:false,motion:false,glow:0,bend:0});
  assert.equal(optics(hyperDefaults,true,false,0).motion,false);
  assert.equal(optics({...hyperDefaults,hgMotion:false},true,false,210).motion,false);
});
test("Flat center and mirrored normal field at physical edges",()=>{
  const data=makeBevel(256,64,70);
  const pixel=(x,y,n)=>data[(y*256+x)*4+n];
  for(let n=0;n<2;n++)assert.equal(pixel(120,32,n),128);
  assert.ok(pixel(0,32,0)>240);assert.ok(pixel(255,32,0)<16);
  assert.ok(pixel(120,0,1)>240);assert.ok(pixel(120,63,1)<16);
  for(let x=0;x<128;x++)assert.ok(Math.abs(pixel(x,32,0)+pixel(255-x,32,0)-256)<=1);
  assert.ok(makeBevel(256,64,0)[(12*256+100)*4+1]<makeBevel(256,64,100)[(12*256+100)*4+1]);
});
test("Retargeting preserves spring position and momentum",()=>{
  for(const b of [0,1,25,56,100]){
    const f=spring(rest(5),95,48,210,b);
    assert.deepEqual(spring(f,-110,0,240,b),f);
    const v=(spring(f,-110,.0001,240,b).x-f.x)/.0001;
    assert.ok(Math.abs(v-f.v)<.001);
    assert.deepEqual(spring(f,-110,240,240,b),rest(-110));
    assert.deepEqual(spring(f,-110,2,0,b),rest(-110));
  }
});
test("Liquid tabs stretch and arrive at precise bounds",()=>{
  const f={left:rest(0),width:rest(80)};
  const mid=flowLens(f,280,80,40,210,65);
  assert.ok(mid.width.x>80);
  const back=flowLens(mid,0,80,0,210,65);
  assert.ok(Math.abs(mid.width.v-back.width.v)<.00001);
  assert.deepEqual(flowLens(mid,0,80,210,210,65),f);
  assert.equal(revealFrames(15,35,340,750,50,true).at(-1).clipPath,"none");
});
test("Prism only accepts direct HTTPS addresses",()=>{
  assert.equal(directURL("https://example.org/a.zip"),"https://example.org/a.zip");
  for(const x of ["https://a:b@host.net/a","https://example.org/a?s=x","file:///c:/a","http://host.com/a",
    "https://127.0.0.1/x","https://machine.local/file","https://site.org/a#token","https://internal/a","https://example.org/a --json"])assert.equal(directURL(x),"");
});
test("Process data are grouped by PID without double counting",()=>{
  const rows=[1,2,3,4].map(id=>({id}));
  const groups=grouped(rows,{1:{pid:5,mb:200},2:{pid:5,mb:200},3:{pid:7,mb:30}});
  assert.equal(groups.length,2);assert.deepEqual(groups[0].ids,[1,2]);assert.equal(groups[0].mb,200);
  assert.equal(metrics([],"gpu").last,undefined);
  const h=[{at:0,mb:100,ram:30,cpu:20,gpu:null},{at:5,mb:121,ram:25,cpu:30,gpu:5}];
  assert.equal(metrics(h,"mb").delta,21);assert.equal(metrics(h,"gpu").average,5);
  assert.equal(metrics(h,"cpu").average,25);
});
test("Bounded archive listing does not inflate data",async()=>{
  const bytes=new Uint8Array(46+5+22);
  const d=new DataView(bytes.buffer);
  d.setUint32(0,0x02014b50,true);d.setUint16(28,5,true);
  bytes.set(new TextEncoder().encode("a.txt"),46);
  d.setUint32(51,0x06054b50,true);d.setUint16(61,1,true);d.setUint32(63,51,true);
  assert.deepEqual(await zipList(new Blob([bytes])),["a.txt"]);
  d.setUint32(63,0xffffffff,true);
  await assert.rejects(zipList(new Blob([bytes])));
  await assert.rejects(zipList(new Blob(["not a zip"])));
  assert.equal(category("setup.MSI"),"setup");assert.equal(size(1048576),"1.0 MiB");
});
