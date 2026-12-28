import test from "node:test";
import assert from "node:assert/strict";
import {createCanvas,loadImage} from "@napi-rs/canvas";
import {accepts32,region32,commit32,paint32} from "./src/studio32.ts";

const mark=(kind,x=6.9,y=7.1)=>({kind,from:{x,y},to:{x:1.1,y:.3},ink:"#9ee5ff",weight:2,label:"VANTA"});
test("reverse drag covers fractional edge pixels, empty gestures do not enter history",()=>{
  assert.deepEqual(region32(mark("hide")),{x:1,y:0,w:6,h:8});
  assert.equal(accepts32(mark("crop",1,1)),false);
  assert.equal(accepts32(mark("arrow",1,8)),true);
  assert.equal(accepts32(mark("number",1,1)),true);
  assert.equal(accepts32({...mark("label"),label:" "}),false);
});
test("redo branch only discarded on valid changes, history bounded",()=>{
  const initial=[mark("arrow"),mark("box")];
  assert.equal(commit32(initial,1,mark("crop",1,1)),initial);
  assert.deepEqual(commit32(initial,1,mark("hide")),[initial[0],mark("hide")]);
  const full=Array(64).fill(mark("box"));
  assert.equal(commit32(full,64,mark("hide")),full);
  assert.equal(commit32(full,63,mark("hide")).length,64);
});
test("PNG round trip strips masked pixels after reverse crop and redo",async ()=>{
  const c=createCanvas(11,10),g=c.getContext("2d");
  g.fillStyle="#fecaca";g.fillRect(0,0,11,10);
  const source=await loadImage(c.toBuffer("image/png"));
  const steps=[mark("hide"),mark("crop",9,9)];
  const pixel=(x,y)=>[...g.getImageData(x,y,1,1).data];
  paint32(c,source,steps,0);assert.deepEqual(pixel(1,1),[254,202,202,255]);
  paint32(c,source,steps,2);assert.equal(c.width,8);assert.equal(c.height,9);
  paint32(c,source,steps,1);assert.equal(c.width,11);assert.deepEqual(pixel(0,0),[254,202,202,255]);
  paint32(c,source,steps,2);
  const png=await loadImage(c.toBuffer("image/png"));
  g.drawImage(png,0,0);
  for(let y=0;y<8;y++)for(let x=0;x<6;x++)assert.deepEqual(pixel(x,y),[16,19,34,255]);
  assert.deepEqual(pixel(6,7),[254,202,202,255]);
});
import {browse32,stash32,media32,category,saveCopy32} from "./src/workbench.ts";
test("file sort is natural, filters by relative path, keeps input order untouched",()=>{
  const files=[new File(["ab"],"img10.jpg",{lastModified:1}),new File(["abc"],"img2.jpg",{lastModified:3}),new File(["abcde"],"a.mp3",{lastModified:2})];
  Object.defineProperty(files[2],"webkitRelativePath",{value:"Музыка/a.mp3"});
  assert.deepEqual(browse32(files,"","image","path"),[files[1],files[0]]);
  assert.deepEqual(browse32(files," МуЗЫКА ","media","kind"),[files[2]]);
  assert.deepEqual(browse32(files,"","","size"),[files[2],files[1],files[0]]);
  assert.deepEqual(browse32(files,"","","date"),[files[1],files[2],files[0]]);
  assert.equal(files[0].name,"img10.jpg");
});
test("local media preview accepts only known extensions",()=>{
  assert.equal(media32("a.WEBM"),"video/webm");assert.equal(media32("song.m4a"),"audio/mp4");
  assert.equal(media32("song.mp4.exe"),undefined);assert.equal(media32("constructor"),undefined);
  assert.equal(category("svg.svg"),"other");
});
test("session shelf deduplicates selected handles and never retains more than twelve",()=>{
  const list=Array.from({length:15},(_,i)=>new File([],String(i)));
  const shelf=list.reduce(stash32,[]);
  assert.equal(shelf.length,12);assert.equal(shelf.at(-1),list[3]);
  assert.deepEqual(stash32(shelf,list[3]),[list[3],...shelf.slice(0,11)]);
});
test("user-selected copy closes after a successful write and aborts on failure",async()=>{
  const f=new File(["demo"],"demo.txt"),calls=[];
  const target={createWritable:async()=>({write:async file=>calls.push(await file.text()),close:async()=>calls.push("closed"),abort:async()=>calls.push("aborted")})};
  await saveCopy32(f,target);assert.deepEqual(calls,["demo","closed"]);
  const bad={...await target.createWritable(),write:async()=>{throw Error("disk")}};
  await assert.rejects(saveCopy32(f,{createWritable:async()=>bad}),/disk/);
  assert.deepEqual(calls,["demo","closed","aborted"]);
});
import {group32,traffic32} from "./src/downloads32.ts";
import folders from "./src/folders32.json" with {type:"json"};
test("Windows and the panel share a unique extension table, including mobile packages",()=>{
  assert.equal(folders.length,5);
  assert.equal(new Set(folders.flat()).size,folders.flat().length);
  for(const [name,index] of Object.entries({"a.TIFF":0,"b.M4A":1,"demo.tar.gz":2,"user.CSV":3,"app.ipa":4,"test.APK":4,".exe":5,"none":5,"x.abc":5})){
    assert.equal(group32(name),index);
  }
});
test("paused downloads do not contribute stale rates, unknown totals keep progress indeterminate",()=>{
  const items=[{done:10,total:12,speed:4,paused:true},{done:2,total:12,speed:3,paused:false}];
  assert.deepEqual(traffic32(items),{active:1,paused:1,rate:3,done:12,total:24,unknown:0});
  assert.equal(traffic32([...items,{done:9,total:-1,speed:50,paused:false}]).total,null);
});
