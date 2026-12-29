import {test} from "node:test";
import assert from "node:assert/strict";
import {stripLayout,clusters,position30,step30,packProject,unpackProject,pushMoment,clipboardText,recordPid,report30} from "./src/workspace30.ts";
import {pageWindow} from "./src/ultimate.ts";
import {recordMoment} from "./src/lumen.ts";

const pages=[
  {id:3,space:0,title:"Docs",folder:"Dev",url:"https://docs.example.org/",pin:true},
  {id:8,space:0,title:"Draft",folder:"Dev",url:"https://www.example.org/preview?x=1"},
  {id:12,space:0,title:"Notes",folder:"Art",url:"https://example.org/a"},
  {id:13,space:1,title:"Elsewhere",url:"https://other.example.org/"},
  {id:14,space:3,title:"Private",url:"https://private.example.org/"},
  {id:15,space:0,title:"Window",url:"https://window.example.org/",detached:true}
];
const moment=recordMoment(pages,0,[12,3,8],.4,.6,93,"test",10001);
test("The active tab stays on the current page with equal left and right capacity",()=>{
  const all=Array.from({length:101},(_,i)=>({id:i+1}));
  for(const w of [480,610,659,660,840,979,980,1100,1280,1920,3840]){
    const {size,rail}=stripLayout(w);
    assert.ok(size>=2&&size<=16&&size%2===0);
    assert.ok((w-2*rail-48-size*6)/size>=66);
    for(const tab of all){
      const p=pageWindow(all,tab.id,undefined,size);
      assert.ok(p.shown.includes(tab));
      assert.ok(p.shown.length<=size);
      if(p.next)assert.equal(pageWindow(all,p.next,undefined,size).previous,p.shown.at(-1).id);
      if(p.previous)assert.equal(pageWindow(all,p.previous,undefined,size).next,p.shown[0].id);
    }
  }
  assert.equal(pageWindow(all,1).shown.length,16);
});
test("Tab map filters spaces, detached windows and private tabs",()=>{
  assert.deepEqual(clusters(pages,0,"",false,"Home").map(g=>g.list.length),[2,1]);
  assert.equal(clusters(pages,0,"docs",false,"Home")[0].list[0].id,3);
  assert.deepEqual(clusters(pages,0,"",true,"Home").map(g=>g.list.length),[1,2]);
  assert.deepEqual(clusters(pages,3,"",true,"Home"),[]);
  assert.deepEqual(clusters(pages,0,"private",false,"Home"),[]);
});
test("Map navigation wraps and keeps all six points inside the orbit",()=>{
  assert.equal(step30(0,7,-1),6);
  assert.equal(step30(6,7,1),0);
  assert.equal(step30(0,0,1),0);
  for(let n=1;n<=6;n++)for(let k=0;k<n;k++){
    const {x,y}=position30(k,n);
    assert.ok(Math.abs(Math.hypot(x-50,y-50)-35)<0.001);
  }
});
test("Portable workspace preserves layout and remaps only shareable URLs",()=>{
  const p=packProject(moment);
  assert.equal(p.skipped,1);
  assert.doesNotMatch(p.data,/Draft|Private|Elsewhere|preview|Window|Notes/);
  const target=unpackProject(p.data,2,123);
  assert.equal(target.space,2);
  assert.deepEqual(target.panes,[2,1]);
  assert.equal(target.pages[0].pin,true);
  assert.equal(target.pages[1].folder,"Art");
  assert.deepEqual([target.x,target.y,target.wall],[.4,.6,93]);
  assert.equal(unpackProject(p.data,3),null);
  assert.equal(packProject({...moment,space:3}),null);
});
test("Invalid projects and non-public link fields are rejected before restore",()=>{
  const p=JSON.parse(packProject(moment).data);
  const bad=obj=>assert.equal(unpackProject(JSON.stringify(obj),0),null);
  for(const url of ["https://a:b@example.org/","http://example.org","https://example.org/?token=test","https://example.org/#a","https:example.org","file:///tmp/x","javascript:alert(1)","https://a.org/\u202e"]){
    bad({...p,pages:[{...p.pages[0],url}],panes:[]});
  }
  bad({...p,panes:[2,2]});bad({...p,panes:[9]});bad({...p,version:2});
  bad({...p,pages:[...p.pages,p.pages[0]]});
  bad({...p,pages:[{...p.pages[0],folder:"a\u202eb"}],panes:[]});
  assert.equal(unpackProject(" ".repeat(524289),0),null);
  assert.equal(unpackProject("{",0),null);
});
test("Automatic snapshots ignore duplicate states and retain at most twelve",()=>{
  let list=[moment];
  assert.equal(pushMoment(list,{...moment,when:20000}),list);
  for(let i=0;i<15;i++)list=pushMoment(list,{...moment,when:30000+i,wall:i+1});
  assert.equal(list.length,12);assert.equal(list[0].wall,15);
});
test("Manual clipboard rejects obvious secrets and oversized input",()=>{
  for(const value of ["","password=test","пароль: тест","https://a:b@example.org/","https://example.org/?token=x","a"+" ".repeat(8192),"a\0b"])assert.equal(clipboardText(value),"");
  assert.equal(clipboardText("  VANTA 3.0\n"),"  VANTA 3.0\n");
});
test("Process measurements are bounded and restart after a sampling gap",()=>{
  const m=new Map();
  for(let i=0;i<500;i++)recordPid(m,9,i,i*1100);
  assert.equal(m.get(9).length,360);
  recordPid(m,9,888,700000);recordPid(m,9,999,700200);
  assert.deepEqual(m.get(9),[{mb:888,at:700000}]);
  for(let i=1;i<=200;i++)recordPid(m,i,1,700000);
  assert.equal(m.size,96);
});
test("CSV reports contain only numeric metrics and never tab titles or URLs",()=>{
  const m=new Map();recordPid(m,13,98,2000);
  const csv=report30([{at:2800,cpu:20,ram:55,gpu:null,mb:660}],
    [{pid:13,ids:[1,2],title:"Secret",url:"https://example.org/",mb:105,cpu:4}],m);
  const lines=csv.trim().split("\r\n");
  assert.equal(lines.length,4);
  for(const l of lines)assert.equal(l.split(",").length,9);
  assert.equal(lines[1],"2800,20,55,,660,,,,");
  assert.equal(lines[3],"2800,,,,,13,105,4,2");
  assert.doesNotMatch(csv,/Secret|https|example/);
});
