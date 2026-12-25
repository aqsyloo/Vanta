// Run from the repository with Playwright, Edge and ffmpeg on PATH.
// The first argument is the directory of beta QA captures, the second is a movie path.
const {chromium}=require("playwright-core"),fs=require("fs"),path=require("path"),{spawn}=require("child_process"),{once}=require("events");
const dir=path.resolve(process.argv[2]),video=path.resolve(process.argv[3]);
async function film(){
const browser=await chromium.launch({channel:"msedge",headless:true});
try{
const page=await browser.newPage();
const images=["docs/mark.svg","docs/wordmark.svg","docs/continuum/scene100.webp","docs/continuum/scene93.webp",...["Home-EN.png","Diamond-EN.png","Layouts-EN.png","Preview-EN.png","iPhone/iPhone-tabs.png","AndroidScreens/phone.png","iPhone/iPhone.png","Zen-EN.png","AndroidScreens/overview.png","AndroidScreens/glideCollection.png"].map(f=>path.join(dir,f))];
const urls=images.map(p=>"data:image/"+(p.endsWith(".svg")?"svg+xml":path.extname(p).slice(1))+";base64,"+fs.readFileSync(p).toString("base64"));
await page.setContent('<style>'+fs.readFileSync("docs/spectra-fonts.css","utf8")+'</style><canvas width="1920" height="1080"></canvas>');
await page.evaluate(async urls=>{
 const pics=await Promise.all(urls.map(async u=>{let i=new Image();i.src=u;await i.decode();return i}));
 await document.fonts.load('500 110px Outfit');await document.fonts.ready;
 const c=document.querySelector("canvas"),g=c.getContext("2d",{alpha:false,willReadFrequently:true});
 const zoom=x=>Math.min(1,Math.max(0,x)),smooth=x=>zoom(x)**2*(3-2*zoom(x));
 const title=(s,x,y,px,weight=450,color="white",center=false)=>{
   g.fillStyle=color;g.textAlign=center?"center":"left";g.font=weight+" "+px+"px Outfit, Segoe UI";g.fillText(s,x,y)
 }
 const show=(i,x,y,w,r=0,h=w*pics[i].naturalHeight/pics[i].naturalWidth)=>{
   g.save();g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);
   if(r){g.shadowColor="#0009";g.shadowBlur=44;g.shadowOffsetY=14;g.fillStyle="#10111d";g.fill();g.shadowBlur=0;g.shadowOffsetY=0;}
   g.clip();g.drawImage(pics[i],x-w/2,y-h/2,w,h);g.restore();
   if(r){g.strokeStyle="#ffffff55";g.lineWidth=1.5;g.stroke()}
 }
 const copy=[
 ["","",""],
 ["01   /   ZEN","Room to","focus.","Keep just the logo and search on your new tab."],
 ["02   /   LIQUID GLASS","Light in","motion.","Four finishes. Your choice of tint and motion."],
 ["03   /   SPACES","Keep your","place.","Save a layout. Bring back your groups and split views."],
 ["04   /   LUMEN STUDIO","From dawn","to orbit.","Preview 104 scenes. Choose a new horizon in Lumen Studio."],
 ["05   /   MOBILE","One hand.","Every tab.","Swipe between tabs. Pick up a link on another device."],
 ["","",""]];
 const times=[0,3.3,7.6,11.8,16,20.2,25.9,30];
 function scene(i,t){
   const dt=t-times[i], d=times[i+1]-times[i], k=zoom(dt/d), rise=1-(1-zoom((dt+.25)/1.35))**4;
   if(i===0||i===6){
     g.save();g.globalAlpha*=smooth((dt+.2)/1.1);show(0,960,388-30*rise,191+9*k,0,191+9*k);
     g.globalAlpha*=smooth((dt-.18)/.9);show(1,960,600-35*rise,775+28*k,0,141+5*k);
     g.globalAlpha*=smooth((dt-.6)/.7);
     title(i?"L U M E N    /    2 . 0 . 0    R C":"I N T R O D U C I N G     L U M E N",960,760,30,420,"#dae3ff",true);g.restore();return
   }
   const [label,a,b,desc]=copy[i];
   g.save();g.translate(0,40*(1-rise));show(0,167,191,65,0,65);show(1,289,191,144,0,26);
   title(label,139,337,23,520,"#a4caff");title(a,132,498,106,460);title(b,132,603,106,460);
   const words=desc.split(" ");let s="",y=710;
   for (let w of words){if((s+w).length>31){title(s,140,y,34,350,"#cad3e4");y+=48;s=""}s+=w+" "}
   title(s,140,y,34,350,"#cad3e4");g.restore();
   g.save();g.translate(0,66*(1-rise));
   if(i<5) {
      const w=1040+75*smooth(k);
      const x=1323-9*smooth(k),y=537;
      show(3+i,x,y,w,28);
      if(i===1){
        g.save();g.globalAlpha*=smooth((dt-1.42)/.92);show(11,x,y,w,28);g.restore();
      }else if(i===4){
        const lift=smooth((dt-1.1)/.94);
        g.save();g.globalAlpha*=lift;show(13,1005,562+62*(1-lift),267+8*k,39);g.restore();
      }
   } else {
      const turn=smooth((dt-2.22)/1.04);
      g.save();g.globalAlpha*=1-turn;
      show(10,1145,560,328+18*k,44);show(9,1560,526,355+15*k,49);g.restore();
      g.save();g.globalAlpha*=turn;
      show(8,1145,560,328+18*k,44);show(12,1560,526,355+15*k,49);g.restore()
   }
   g.restore();
 }
 window.draw=t=>{
  g.fillStyle="#05060c";g.fillRect(0,0,1920,1080);
  g.globalAlpha=.22+.24*(1-smooth((t-2)/2)+smooth((t-25)/2));
  show(3,980,550,2160+170*Math.sin(t*.165),0,1360);
  g.globalAlpha=.6*(1-smooth((t-1.7)/2)+smooth((t-25.3)/2));
  show(2,960,590+45*Math.cos(.18*t),1980+40*Math.cos(t*.17),0,1130);
  g.globalAlpha=1;
  let grd=g.createLinearGradient(0,0,1920,0);grd.addColorStop(0,"#04061299");grd.addColorStop(1,"#070b1c22");g.fillStyle=grd;g.fillRect(0,0,1920,1080);
  for(let i=0;i<7;i++){const alpha=smooth((t-times[i]+.37)/.74)*smooth((times[i+1]-t+.37)/.74);if(alpha>0){g.save();g.globalAlpha=alpha;scene(i,t);g.restore()}}
  if(t>29.49){g.fillStyle="rgba(5,6,12,"+smooth((t-29.49)/.5)+")";g.fillRect(0,0,1920,1080)}
  return c.toDataURL("image/jpeg",.965).split(",")[1]
 };
},urls)
const enc=spawn(process.env.FFMPEG||"ffmpeg",["-hide_banner","-loglevel","error","-y","-f","image2pipe","-c:v","mjpeg","-r","60","-i","pipe:0","-an","-threads","4","-c:v","libx264","-preset","veryfast","-crf","16","-pix_fmt","yuv420p","-movflags","+faststart",video],{windowsHide:true,stdio:["pipe","ignore","inherit"]});
const end=once(enc,"close");
try{for(let i=0;i<1800;i++){
 const raw=Buffer.from(await page.evaluate(t=>window.draw(t),i/60),"base64");
 if([110,282,400,582,818,1100,1302,1468,1680].includes(i)){fs.writeFileSync(path.join(dir,"frame"+i+".jpg"),raw);console.log(i)}
 if(!enc.stdin.write(raw))await once(enc.stdin,"drain")
}}finally{enc.stdin.end()}
if((await end)[0]!==0)throw Error("Encoding failed")
}finally{await browser.close()}}
film().catch(e=>{console.error(e);process.exitCode=1});
