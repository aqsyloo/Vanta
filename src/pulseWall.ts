import { nextFrame } from "./motion";

// All coordinates are in viewport heights. Only visible live canvases own a GL context.
const vertex = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const source = `#version 300 es
precision highp float;
uniform vec2 size, cursor;
uniform float time;
uniform int scene;
out vec4 color;
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
float fbm(vec2 p){
 float s=0.,a=.53;
 for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.7,-1.23,1.23,1.7)*p+17.1;a*=.5;}
 return s;
}
float stars(vec2 p,float d){
 vec2 q=p*d,g=floor(q);float k=hash(g);
 float r=length(fract(q)-.1-.8*vec2(hash(g+2.),hash(g+6.)));
 return step(.88,k)*pow(k,14.)*(.06*exp(-r*14.)+(1.-smoothstep(.0,.082,r))*.6);
}
// Continuum. Coordinates in viewport heights, origin at the centre.
float glow(float distanceToLine,float width){
 return exp(-abs(distanceToLine)/width);
}
vec3 sky17(vec2 p,float t){
 return vec3(.005,.009,.023)+vec3(.62,.81,1.)*(stars(p,48.)*.47+stars(p,113.)*.3+stars(p,18.)*(.6+.3*sin(t+p.x*25.)));
}
vec3 dusk(vec2 p,float t,int n){
 bool frost=n==16, forest=n==8;
 vec3 light=n==4?vec3(1.,.51,.19):forest?vec3(.39,.91,.72):n==19?vec3(1.,.48,.26):n==2?vec3(.95,.58,.68):vec3(.42,.66,1.);
 vec3 air=n==4?vec3(.31,.075,.035):forest?vec3(.022,.11,.14):n==19?vec3(.09,.025,.11):vec3(.03,.055,.15);
 float seed=float(n)*7.3;
 vec2 sun=vec2(min(.26,.26*size.x/size.y)*sin(seed*3.),n==4?.165:.19);
 float horizon=-.115;
 bool ocean=n==2 && p.y<horizon;
 float wav=0.;
 if(ocean){
   float d=horizon-p.y;
   wav=noise(vec2(p.x*24.,p.y*250.+t*1.7)+noise(p*10.+t*.08)*3.)-.5;
   p.y=2.*horizon-p.y+wav*.088;
   p.x+=wav*.078;
 }
 float r=length(sun-p);
 float cloud=fbm(p*vec2(2.4,8.)+vec2(seed+t*.028,0.));
 vec3 c=mix(air*.31,air+light*.56,exp(-abs(p.y-.05)*4.));
 c+=light*(.28*exp(-r*4.)+.56*exp(-r*16.));
 c+=cloud*cloud*(air+light*.27);
 if(n!=4)c+=sky17(p,t)*smoothstep(.06,.38,p.y);
 float disc=n==3?.068:n==4?.043:.036;
 c=mix(c,light*1.27+.16,(1.-smoothstep(disc-.001,disc+.001,r))*(.96-cloud*.3));
 for(int i=0;i<6;i++){
   float k=float(i);
   float x=p.x+seed+k*9.+cursor.x*.012*k;
   float h=.054-k*(n==2?.032:.081);
   float ridge=fbm(vec2(x*(2.+.24*k),seed));
   float rough=fbm(vec2(x*19.,13.));
   h+=(ridge-.48)*.35;
   if(n==3||frost)h+=abs(ridge-.5)*.24+rough*.034;
   if(n==4)h+=.085*sin(x*5.+k*.8)-.036*ridge;
   float tree=0.;
   if(forest||frost||n==19){
     float u=x*(155.-k*22.);
     float shape=1.-abs(fract(u)*2.-1.);
     tree=shape*(.2+.8*hash(vec2(floor(u),k)))*(.014+k*k*.003);
     tree*=.78+.22*sin(p.y*535.);
   }
   float z=h+tree-p.y;
   if(z>0.){
     float haze=exp(-k*.48);
     vec3 base=(air+light*.51)*haze;
     if(n==3||frost){
       float rock=fbm(vec2(x*20.+p.y*18.,p.y*9.));
       float snow=smoothstep(.085,.18,h-z*.87+rock*.14+noise(p*90.)*.035);
       base=mix(base,light*vec3(.85,.96,1.)*(.25+.78*rock*rock)*exp(-k*.2),snow);
       if(frost)base*=.74+.26*noise(p*43.);
     }
     if(n==4){
       float drift=sin(x*4.+z*6.+k);
       base=mix(vec3(.073,.017,.024),light*.84,smoothstep(-.6,.65,drift))*(.51+.52*haze);
       base*=.81+.19*cos(z*580.+ridge*94.+t*.26);
     }else base+=light*.098*smoothstep(.0,.11,z)*haze;
     c=base;
   }
 }
 if(ocean)c=c*.66+light*(.055+wav*.10+pow(max(0.,wav+.5),4.)*.88*exp(-abs(p.x-sun.x)*12.));
 if(n==16){
   for(int i=0;i<3;i++){
     float k=float(i);
     vec2 q=(p+vec2(sin(t*.29+k)*.03,t*(.024+.008*k)))*(16.+k*13.);
     vec2 v=fract(q)-.18-.64*vec2(hash(floor(q)),hash(floor(q)+71.));
     c+=vec3(.79,.88,1.)*exp(-length(v)*(43.-8.*k))*hash(floor(q)+29.);
   }
 }
 if(n==19){
   for(int i=0;i<3;i++){
     float j=float(i);
     vec2 q=p*(4.+j*3.)+vec2(.18*sin(t*.4+j+p.y),-t*(.09+j*.02));
     float k=hash(floor(q)+j);
     vec2 v=rot(k*.4-.2)*(fract(q)-.21-.58*vec2(k,hash(floor(q)+24.)));
     float box=max(abs(v.x)-.048,abs(v.y)-.07);
     c+=vec3(1.,.28,.045)*(exp(-length(v)*10.)*.7+1.6*(1.-smoothstep(-.006,.006,box)))*step(.64,k);
   }
 }
 return c;
}
vec3 continuum(vec2 p,float t,int n){
 vec3 c=sky17(p,t);
 vec2 q=p+cursor*.034;
 float wide=smoothstep(.52,1.42,size.x/size.y);
 if(n==2||n==3||n==4||n==8||n==16||n==19)return dusk(q,t,n);
 if(n==1){
   q=rot(-.39)*q;
   for(int i=0;i<3;i++){
     float j=float(i),a=q.x*4.+t*.24+j*2.0944;
     float f=q.y-.19*sin(a)-.054*sin(q.x*6.-t*.15);
     float w=.036+.12*(.5+.5*cos(a+.85));
     float v=f/w;
     float rib=pow(.5+.5*cos(v*60.+sin(a)*6.),12.);
     vec3 hue=mix(vec3(.051,.58,.96),vec3(.81,.17,.98),.5+.5*sin(a*.6+j));
     c+=hue*(glow(f,w*1.8)*.16+glow(abs(f)-w,.004)*.67+(1.-smoothstep(.88,1.,abs(v)))*(.11+.44*rib+.36*v*v));
   }
 }else if(n==5){
   for(int i=0;i<8;i++){
     float j=float(i),r=.088+.17*hash(vec2(j,8.));
     vec2 v=q-vec2(.65*sin(j*4.4+.3+t*.037),.365*cos(j*2.3+t*.08));
     float l=length(v)/r;
     if(l<1.){
       vec3 N=vec3(v/r,sqrt(max(0.,1.-l*l)));
       vec3 col=.52+.47*cos(9.*N.z+3.*N.y+t*.17+vec3(0.,2.,4.));
       float k=pow(l,6.);
       c=mix(c,col*(.12+k*.86),.85)+vec3(.97,.94,1.)*(glow(dot(N,normalize(vec3(-.6,.7,.32)))-.92,.025)*.66+k*k*.41);
     }
   }
 }else if(n==6||n==20){
   q=rot(n==6?.18*sin(t*.13):0.)*q;
   vec2 v=abs(q);
   float r=n==6?length(max(v-vec2(.17,.14),0.))+.18:max(v.x*.68,v.y);
   float f=log(max(.021,r))*4.-t*.42;
   float k=fract(f);
   vec3 tint=n==6?mix(vec3(.82,.055,.36),vec3(.05,.49,1.),.5+.5*cos(floor(f)*1.3)):vec3(.88,.7,.41);
   if(n==6){
     float border=length(max(v-vec2(.12,.10),0.));
     c+=tint*(glow(k-.6,.018)+.19*glow(k-.6,.28))*smoothstep(.0,.05,border);
   }else{
     float d=.37/max(.001,v.x),y=q.y*d;
     float g=fract(d+t*.24);
     float wall=step(abs(y),.4);
     c+=tint*(glow(g-.5,.03)*1.42+.26*glow(g-.5,.21))*wall/(.35+d*.71);
     c+=vec3(.41,.52,.76)*(.011/max(.012,length(v))+.24*glow(fract(v.x/max(.001,v.y)*8.)-.5,.055)*(1.-wall));
   }
 }else if(n==7||n==14){
   vec3 ember=vec3(1.,.26,.051);
   if(n==7){
     q=(q-vec2(.29*wide,mix(.12,-.16,wide)))*mix(1.63,1.,wide);float r=length(q),a=atan(q.y,q.x);
     float h=fbm(vec2(cos(a),sin(a))*6.+t*.08+vec2(r*4.,t*.03));
     c+=ember*(.4*glow(r-.32,.125)+1.8*glow(r-.32,.025+h*h*.046)*h);
     if(r<.32){
       vec3 w=vec3(q/.32,sqrt(1.-pow(r/.32,2.)));
       vec2 s=vec2(atan(w.x,w.z)+t*.05,asin(w.y))*6.;
       float f=fbm(s+fbm(s*3.+t*.27)*2.);
       c=ember*(1.9*f+.5)+vec3(.54,.46,.13)*pow(f*1.6,4.);
     }
   }else{
     vec2 u=q*5.+fbm(q*4.+t*.08)*1.2;
     float a=9.,b=9.;
     for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
       vec2 e=vec2(float(i),float(j)),v=e+hash(floor(u)+e)*.75+.12-fract(u);
       float h=dot(v,v);b=min(b,max(a,h));a=min(a,h);
     }
     float l=b-a;
     c=vec3(.055,.041,.045)*fbm(q*60.)+ember*(.1+.83*noise(q*5.+t*.17))*(glow(l,.015)*1.5+glow(l,.19)*.36);
   }
 }else if(n==9){
   vec2 v=q*mix(1.52,1.,wide)+vec2(mix(.032,.09,wide),.025);
   float tri=max(-v.y-.126,abs(v.x)*.866+.5*v.y-.125);
   c+=vec3(.6,.81,1.)*(glow(tri,.0018)+.145*glow(tri,.023));
   if(tri<0.)c+=vec3(.13,.22,.33)*(.42+.35*sin(v.x*12.+t*.35));
   if(v.x<0.)c+=vec3(.74,.87,1.)*(glow(v.y+.13*v.x,.002)+.11*glow(v.y+.13*v.x,.032));
   else{
     float y=v.y/max(.0001,v.x)+.065*sin(t*.57);
     c+=(.5+.5*cos(y*8.+vec3(.5,2.5,4.5)))*glow(y,.52)*smoothstep(.0,.15,v.x)*.92;
   }
 }else if(n==10||n==15){
   bool road=n==10;float y=q.y+.08;
   float skyY=abs(y);
   float s=length(vec2(q.x-(road?mix(.042,.24,wide):mix(-.06,-.15,wide)),skyY-(road?.11:.245)))-(road?.144:.058);
   c+=vec3(.63,.08,.28)*exp(-skyY*4.)+vec3(.08,.14,.51)*exp(-abs(skyY-.24)*7.);
   if(s<0. && (!road||skyY>.137||fract(skyY*58.-t*.18)>.29)) c=vec3(1.,.16+skyY*2.5,.19);
   if(!road)c=c.bgr*vec3(.86,1.1,.84);
   if(y>=0.||!road){
     float x=q.x+(y<0.?(noise(q*vec2(65.,344.)+t*.6)-.5)*.034:0.);
     for(int i=0;i<3;i++){
       float k=float(i),u=x*(32.-k*7.)+k*123.;
       float h=.02+pow(hash(vec2(floor(u),k)),2.)*(.35-k*.09);
       if(road)h*=smoothstep(.04,.65,abs(x));
       if(skyY<h){
         vec2 g=vec2(u,skyY*24.)*vec2(6.,4.);
         float lamp=step(.73,hash(floor(g)))*step(.46,fract(g.x))*step(.46,fract(g.y));
         c=vec3(.07,.034,.14)/(1.+k)+mix(vec3(.04,.54,.92),vec3(1.,.48,.21),hash(vec2(5.,floor(u))))*lamp*.86;
       }
     }
     if(y<0.)c*=.46+noise(q*vec2(21.,480.)+t*.75)*.38;
   }else{
     vec2 g=vec2(.52*q.x,.29)/max(.001,-y);
     c=vec3(.045,.018,.12)+vec3(.77,.06,.47)*(glow(fract(g.x)-.5,.018)+glow(fract(g.y-t*.63)-.5,.033));
   }
 }else if(n==11){
   float d=length(q-vec2(-.29*wide,.185));
   c=mix(vec3(.067,.20,.49),vec3(.99,.48,.41),exp(-abs(q.y)*4.))+vec3(1.,.75,.39)*exp(-d*11.);
   for(int i=0;i<6;i++){
     float j=float(i);
     vec2 v=q*vec2(2.5,4.)+vec2(t*.026+j*9.,j*.91);
     float a=fbm(v+fbm(v*2.7+t*.048)*.85)-.47-q.y-j*.051;
     vec3 tone=mix(vec3(.15,.125,.32),vec3(1.,.84,.77),exp(-max(0.,a)*5.));
     c=mix(c,tone*(1.-.10*j),smoothstep(-.05,.05,a));
   }
 }else if(n==12){
   float v=fbm(q*2.2+vec2(cos(t*.11),sin(t*.084))+.5*fbm(q*3.1+t*.09));
   vec3 tint=mix(vec3(.05,.33,.41),vec3(.94,.88,.57),smoothstep(.31,.77,v));
   c+=tint*(glow(fract(v*37.)-.5,.075)*.81+glow(fract(v*7.4)-.5,.04)+v*v*.26);
 }else if(n==13){
   q*=mix(1.91,1.,wide);
   float a=atan(q.y,q.x),r=length(q);
   for(int i=0;i<13;i++){
     float j=float(i),angle=a+.28*j+t*.037;
     float f=r-(.047+j*.029)*(.88+.21*sin(angle*8.+r*5.+sin(t*.42)));
     vec3 tone=.5+.5*cos(j*.33+vec3(.1,2.1,4.1)+t*.13);
     c+=tone*(.43*glow(f,.013)+.77*glow(f,.0023))*.75;
   }
 }else if(n==17){
   q=rot(.36)*q;
   for(int i=0;i<8;i++){
     float j=float(i),z=q.y+.63-j*.14+.18*sin(q.x*4.+t*.2+j*.45)+.06*sin(q.x*7.+j);
     if(z<0.)continue;
     float f=cos(3.*q.x+5.*z+t*.24+j*.55);
     c=mix(vec3(.013,.021,.036),vec3(.58,.71,.9),pow(abs(f),8.))*(.21+.79*exp(-z*8.));
     c+=vec3(.65,.85,1.)*glow(z,.002)+vec3(.41,.19,.075)*glow(z-.008,.005);
   }
 }else{
   vec2 v=(q-vec2(.18*wide,0.))*mix(1.92,1.,wide);
   for(int i=0;i<7;i++){
     float j=float(i),a=t*(.15+.04*j)+j;
     vec2 u=rot(j*.65+t*.046)*v;
     float w=.17+j*.049;
     vec2 scale=vec2(1.,.26+j*.045);
     float ring=length(u/scale)-w,b=length(u-w*vec2(cos(a),sin(a))*scale);
     vec3 tint=mix(vec3(.23,.44,1.),vec3(.98,.56,.27),j/6.);
     c+=tint*(glow(ring,.0015)*.8+glow(b,.024)+.2*glow(ring,.011));
     if(b<.013)c=vec3(1.);
   }
   c+=vec3(.46,.79,1.)*exp(-length(v)*16.);
 }
 return c;
}
void main(){
 vec2 uv=(gl_FragCoord.xy-size*.5)/size.y;
 vec3 c=continuum(uv,time,scene);
 c*=1.-.42*smoothstep(.22,1.08,length(uv));
 c+=.013*(hash(gl_FragCoord.xy)-.5);
 color=vec4(c,1.);
}`;

function renderer() {
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const p = gl.createProgram()!;
  for (const [type, body] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, source],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, body);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      return;
    }
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
  gl.useProgram(p);
  const loc = (name: string) => gl.getUniformLocation(p, name),
    size = loc("size"),
    time = loc("time"),
    scene = loc("scene"),
    cursor = loc("cursor");
  return {
    paint(
      ctx: CanvasRenderingContext2D,
      id: number,
      t: number,
      x: number,
      y: number,
    ) {
      const { width: w, height: h } = ctx.canvas;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(size, w, h);
      gl.uniform1i(scene, id);
      gl.uniform1f(time, t);
      gl.uniform2f(cursor, x, y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.drawImage(c, 0, 0);
    },
    dispose() {
      gl.deleteProgram(p);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
let shared: ReturnType<typeof renderer>,
  clients = 0,
  cleanup = 0;
export function mountPulse(
  c: HTMLCanvasElement,
  id: number,
  paused: boolean,
  small: boolean,
  fps: number,
  pace: number,
  follow: boolean,
  overlay?: (time: number) => void,
) {
  const ctx = c.getContext("2d", { alpha: false })!;
  clearTimeout(cleanup);
  clients++;
  const device = shared ?? (shared = renderer());
  let raf = 0,
    deadline = 0,
    t = 3.2,
    last = 0,
    x = 0,
    y = 0,
    dx = 0,
    dy = 0;
  // Static artwork is shipped in the app as well as on the preview site.
  const poster = device ? null : new Image();
  function paint() {
    if (device) device.paint(ctx, id, t, x, y);
    else if (poster?.naturalWidth) {
      const zoom = Math.max(
        c.width / poster.naturalWidth,
        c.height / poster.naturalHeight,
      );
      const w = poster.naturalWidth * zoom,
        h = poster.naturalHeight * zoom;
      ctx.drawImage(poster, (c.width - w) / 2, (c.height - h) / 2, w, h);
    } else {
      const g = ctx.createRadialGradient(
        c.width * 0.72,
        c.height * 0.72,
        0,
        c.width * 0.72,
        c.height * 0.72,
        c.width * 0.62,
      );
      g.addColorStop(0, id % 2 ? "#362657" : "#193644");
      g.addColorStop(1, "#070b13");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    overlay?.(t);
  }
  // Reduce the framebuffer only after sustained missed deadlines. Use a
  // separate recovery window so ordinary cursor movement never causes resize churn.
  let pixelBudget = 1,
    missed = 0,
    frames = 0,
    clean = 0;
  let initialized = false;
  function resize() {
    const w = Math.max(2, c.clientWidth),
      h = Math.max(2, c.clientHeight);
    const k = Math.min(
      1,
      (small ? 228 : (fps > 90 ? 920 : 1450) * pixelBudget) / w,
    );
    const width = Math.max(1, Math.floor(w * k)),
      height = Math.max(1, Math.floor(h * k));
    if (initialized && c.width === width && c.height === height) return;
    initialized = true;
    c.width = width;
    c.height = height;
    paint();
  }
  function pointer(e: PointerEvent) {
    dx = e.clientX / innerWidth - 0.5;
    dy = e.clientY / innerHeight - 0.5;
  }
  function tick(now: number) {
    const next = nextFrame(now, deadline, fps);
    if (next !== null) {
      deadline = next;
      const dt = Math.min(0.09, (now - last) / 1000);
      last = now;
      t += dt * (pace || 1);
      const k = 1 - Math.exp(-dt * 4);
      x += (dx - x) * k;
      y += (dy - y) * k;
      // A low-refresh monitor alone should not force lower image quality.
      if (dt > Math.max(1 / 42, 1.58 / fps)) missed++;
      if (++frames >= Math.min(120, Math.max(30, fps * 2))) {
        const previous = pixelBudget;
        if (missed > frames * 0.28) {
          pixelBudget = Math.max(0.65, pixelBudget - 0.175);
          clean = 0;
        } else if (missed < frames * 0.05) {
          if (++clean === 4) {
            pixelBudget = Math.min(1, pixelBudget + 0.175);
            clean = 0;
          }
        } else clean = 0;
        missed = frames = 0;
        if (previous !== pixelBudget) resize();
        else paint();
      } else paint();
    }
    raf = requestAnimationFrame(tick);
  }
  function pause(value: boolean) {
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", pointer);
    if (value || small || !device) return;
    last = performance.now();
    deadline = 0;
    if (follow) window.addEventListener("pointermove", pointer);
    raf = requestAnimationFrame(tick);
  }
  if (poster) {
    poster.onload = paint;
    poster.src = "continuum/scene" + id + ".webp";
  }
  if (!small) resize();
  const observer = new ResizeObserver(resize);
  if (!small) observer.observe(c);
  let stopped = paused,
    visible = true;
  const refresh = () => pause(stopped || !visible || document.hidden);
  const visibility = new IntersectionObserver(
    ([entry]) => {
      if (small) {
        if (entry.isIntersecting) {
          resize();
          visibility.disconnect();
        }
        return;
      }
      if (visible !== entry.isIntersecting) {
        visible = entry.isIntersecting;
        refresh();
      }
    },
    { rootMargin: small ? "140px" : "0px" },
  );
  visibility.observe(c);
  if (!small) document.addEventListener("visibilitychange", refresh);
  refresh();
  return {
    setPaused(value: boolean) {
      stopped = value;
      refresh();
    },
    dispose() {
      pause(true);
      document.removeEventListener("visibilitychange", refresh);
      if (poster) poster.onload = null;
      observer.disconnect();
      visibility.disconnect();
      if (--clients === 0)
        cleanup = window.setTimeout(() => {
          shared?.dispose();
          shared = undefined;
        }, 1200);
    },
  };
}
