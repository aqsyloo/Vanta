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
vec3 event(vec2 uv) {
 vec2 p=rot(.29)*(uv-vec2(.31,-.18)+cursor*.075);
 float r=length(p),a=atan(p.y,p.x),rd=.231;
 float halo=abs(r-rd);
 vec2 warped=p*(1.-.033/max(.012,r*r));
 float sky=stars(warped,53.)+stars(warped,105.)*.48;
 vec3 c=vec3(.008,.014,.028)+sky*vec3(.85,.96,1.);
 vec3 silver=mix(vec3(.21,.56,.67),vec3(.74,.82,1.),.5+.5*cos(a+.7));
 c+=silver*.19*exp(-halo*3.)*(.4+noise(p*6.));
 float lens=abs(length(vec2(p.x,p.y*1.14))-.3);
 float bands=fbm(vec2(lens*90.-time*.24,sin(a*2.-time*.16)*1.3));
 float upper=smoothstep(-.05,.2,p.y);
 c+=silver*upper*(.014/(.012+lens))*(.15+bands*1.65);
 c+=silver*(.0018/(.0016+halo))*1.36;
 c=mix(vec3(.003,.005,.009),c,smoothstep(rd-.003,rd+.006,r));
 float h=p.y+.021+.034*exp(-8.*p.x*p.x);
 float disk=length(vec2(p.x,h*5.8));
 float rings=noise(vec2(90.*disk,time*.24))*noise(vec2(320.*disk+1.6*sin(a*3.+time*.25),1.));
 float light=exp(-abs(h)*27.)*(.18+1.24*rings)*exp(-abs(p.x)*1.4);
 light*=smoothstep(.20,.245,disk)*smoothstep(-.9,.05,-h)*(1.-smoothstep(-.009,.013,h-max(0.,r-rd)));
 c+=silver*light*1.95;
 c+=silver*.16*exp(-abs(h)*125.)*smoothstep(.215,.24,r);
 return c;
}
vec3 belt(vec2 p) {
 vec3 c=vec3(.016,.023,.042)+vec3(.2,.31,.38)*pow(max(0.,1.-length(p-.12)),3.)*.52;
 c+=stars(p,90.)*.7+stars(p,42.);
 for(int i=0;i<11;i++){
   float z=fract((float(i)-time*.22)/11.);
   float scale=.1+z*2.7;
   vec2 q=p*scale*3.+float(i)*7.+cursor*.2;
   vec2 id=floor(q);float k=hash(id);
   vec2 u=(fract(q)-.2-.60*vec2(hash(id+3.),hash(id+6.)))/(.055+.083*k);
   u=rot(k*10.+time*.08)*u;u.x*=.76+.6*k;
   if(length(u)<1.17){
     float f=fbm(u*3.1+k*214.);
     float d=length(u)+.63*(f-.5);
     float l=max(0.,dot(normalize(vec3(u,sqrt(max(0.,1.-d*d)))),normalize(vec3(-.72,.47,.12))));
     vec3 stone=vec3(.014,.019,.027)+vec3(.62,.67,.75)*l*(.4+f)*(.3+noise(u*24.));
     c=mix(c,stone,(1.-smoothstep(.92,1.01,d))*smoothstep(0.,.17,z)*(1.-smoothstep(.72,1.,z)));
   }
 }
 return c;
}
vec3 rain(vec2 p){
 vec3 c=vec3(.018,.04,.067);
 p+=cursor*.027;
 for(int i=0;i<3;i++){
   vec2 q=p*(4.+float(i)*2.)+float(i)*5.;
   vec2 id=floor(q);float tint=hash(id);
   float d=length(fract(q)-.34-.32*vec2(hash(id+.3),hash(id+5.)));
   c+=mix(vec3(.14,.66,.9),vec3(1.,.43,.21),step(.7,tint))*pow(tint,3.)*(1.-smoothstep(.08,.33,d))*.48;
 }
 for(int j=0;j<3;j++){
   float layer=float(j);vec2 q=p*vec2(24.,6.)*(1.+layer*.95);
   q.x+=sin(p.y*8.)*.095;
   q.y+=time*(.45+.19*layer)+hash(vec2(floor(q.x),layer))*10.;
   float k=hash(floor(q));
   vec2 v=fract(q)-vec2(.24+.52*k,.32+.44*k);
   v.x+=.048*sin(20.*v.y+time+k);v.y*=3.4;v/=.085+.14*k;
   float d=length(v);
   c+=vec3(.46,.79,.97)*(.75*exp(-length(v-vec2(-.26,.45))*7.)+.39*exp(-abs(d-.88)*13.)*max(0.,-v.y)-.10*(1.-smoothstep(.83,.95,d)));
   c+=vec3(.02,.035,.046)*exp(-abs(v.x)*3.)*smoothstep(1.,2.,v.y);
 }
 return c;
}
vec3 clouds(vec2 p,bool nebula) {
 p+=cursor*.04;float t=time*.025;
 vec2 u=rot(.55)*p*1.9;
 float w=fbm(u-vec2(t,.1*t)),v=fbm(u+2.7*w+vec2(0.,t));
 float n=fbm(u*1.7+v*2.9-t);
 float density=pow(n,2.)*(.2+1.8*v)*exp(-abs(u.y+.1)*.92);
 vec3 c=vec3(.009,.013,.028);
 if(nebula){
   c+=mix(vec3(.55,.21,.76),vec3(.09,.86,.92),smoothstep(.15,.83,w))*density*1.5;
   c+=vec3(.91,.67,.77)*pow(v*n,3.)+stars(p,59.)+stars(p,145.)*.55;
 }else c+=vec3(.54,.65,.76)*density*.82;
 return c;
}
void main(){
 vec2 uv=(gl_FragCoord.xy-size*.5)/size.y;
 vec3 c=scene==46?event(uv):scene==47?belt(uv):scene==48?rain(uv):clouds(uv,scene==50);
 c*=1.-.34*smoothstep(.28,1.2,length(uv));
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
    t = 0,
    last = 0,
    x = 0,
    y = 0,
    dx = 0,
    dy = 0;
  function paint() {
    if (device) device.paint(ctx, id, t, x, y);
    else {
      const g = ctx.createRadialGradient(
        c.width * 0.72,
        c.height * 0.72,
        0,
        c.width * 0.72,
        c.height * 0.72,
        c.width * 0.62,
      );
      g.addColorStop(0, id === 50 ? "#683971" : "#274652");
      g.addColorStop(1, "#070b13");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    overlay?.(t);
  }
  let initialized = false;
  function resize() {
    const w = Math.max(2, c.clientWidth),
      h = Math.max(2, c.clientHeight);
    const k = Math.min(1, (small ? 228 : fps > 90 ? 920 : 1450) / w);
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
      paint();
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
  resize();
  const observer = new ResizeObserver(resize);
  if (!small) observer.observe(c);
  let stopped = paused;
  const refresh = () => pause(stopped || document.hidden);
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
      observer.disconnect();
      if (--clients === 0)
        cleanup = window.setTimeout(() => {
          shared?.dispose();
          shared = undefined;
        }, 1200);
    },
  };
}
