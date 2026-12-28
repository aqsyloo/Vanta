const terrain = new Image();
const sources17 = [
  "flight/terrain.webp",
  "flight/texture1.jpg",
  "flight/texture2.jpg",
  "flight/texture3.jpg",
  "flight/texture4.jpg",
  "flight/texture5.jpg",
  "flight/texture6.jpg",
  "flight/texture7.jpg",
  "flight/texture8.jpg",
  "flight/texture9.jpg",
  "flight/texture10.png",
  "flight/texture11.jpg",
];
const maps = sources17.map((_, k) => (k ? new Image() : terrain));
const pending17 = new Map();
function load17(k) {
  if (!pending17.has(k)) {
    const im = maps[k];
    im.src = sources17[k];
    pending17.set(
      k,
      im
        .decode()
        .then(() => {
          dirty = true;
          wake();
          return true;
        })
        .catch(() => false),
    );
  }
  return pending17.get(k);
}
function prepare(i) {
  if (i === 8) i = 3;
  if (i < 1 || i > 7) return;
  load17(i);
  if (i === 4) {
    load17(8);
    load17(9);
  }
}
const smallWorlds = [
  "flight/world0.webp",
  "flight/world1.webp",
  "flight/world2.webp",
  "flight/world3.webp",
  "flight/world4.webp",
  "flight/world5.webp",
  "flight/world6.webp",
  "flight/world7.webp",
].map((src) => ({ src }));
function initGPU() {
  gl = space.getContext("webgl", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  if (!gl) {
    useFallback();
    return;
  }
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  attach(
    gl.VERTEX_SHADER,
    "attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}",
  );
  attach(
    gl.FRAGMENT_SHADER,
    `precision highp float;
uniform vec2 center,orbit;
uniform float radius,clock,opacity;
uniform int body;
uniform sampler2D terrain, surfaceMap, detailMap, nightMap;
const float PI=3.14159265358979;
float sat(float v){return clamp(v,0.,1.);}
vec3 at(vec2 p){return texture2D(terrain,p).rgb;}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hsh(vec2 a){vec3 b=fract(a.xyx*.1031);b+=dot(b,b.yzx+33.33);return fract((b.x+b.y)*b.z);}
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec2 coord(vec3 n,float lon){
 return vec2(atan(n.x,n.z)/6.2831853+lon,.5-asin(clamp(n.y,-1.,1.))/PI);
}
vec4 belt(float r){
 float u=(r-1.10)/1.16;
 vec4 ring=texture2D(detailMap,vec2(clamp(u,0.,1.),.5));
 ring.a*=smoothstep(0.,.023,u)*(1.-smoothstep(.974,1.,u));
 return ring;
}
void main(){
 vec2 d=(gl_FragCoord.xy-center)/radius;
 float px=1./radius;
 bool hero=body==8; bool saturn=body==3||hero,earth=body==4,rock=body==2||body==5,ice=body==7;
 float tilt=body==1?.36:body==2?-.31:hero?.318:saturn?.50:earth?-.265:ice?.85:body==6?-.24:.12;
 mat2 rot=rotate(tilt);
 vec2 p=rot*d;
 float squash=saturn?.915:ice?.98:body==1?.985:1.;
 vec2 uvDisc=p/vec2(1.,squash);
 float r=length(uvDisc);
 if(r>1.17&&!saturn&&!ice)discard;
 float incl=hero?.274:saturn?.365:ice?.33:earth?.14:body==1?.18:.08;
 incl+=orbit.y*.082;
 float si=sin(incl),co=cos(incl);
 // Only shade the atmosphere or the projected ring ellipse.
 if(r>1.45 && length(vec2(p.x,p.y/si))>2.27)discard;
 vec3 pole=vec3(0.,co,si);
 vec3 sun=normalize(vec3(rot*vec2(mod(float(body),2.)<.5?.86:-.86,earth?.27:.52),earth?.11:body==5?.18:saturn?.58:.39));
 if(hero)sun=normalize(vec3(rot*vec2(-.83,.80),.015));
 if(body==2)sun=normalize(vec3(rot*vec2(.71,.74),.16));
 if(body==6)sun=normalize(vec3(rot*vec2(-.83,.53),.20));
 if(body==1)sun=normalize(vec3(rot*vec2(.73,.68),.34));
 float z=sqrt(max(0.,1.-r*r));
 vec3 pt=vec3(p,z);
 vec3 norm=normalize(vec3(uvDisc.x,uvDisc.y/squash,z));
 vec3 local=vec3(uvDisc.x,co*uvDisc.y+si*z,co*z-si*uvDisc.y);
 sun.xz=rotate(orbit.x*.27)*sun.xz;
 float nd=dot(norm,sun),incidence=max(nd,0.);
 float lit=smoothstep(-.17,.23,nd);
 float coverage=1.-smoothstep(1.-px*.65,1.+px*.65,r);
 float alpha=coverage;
 vec3 rgb=vec3(0.);
 vec3 air=body==1?vec3(.27,.58,1.):body==2?vec3(.92,.44,.22):hero?vec3(.39,.73,1.):saturn?vec3(1.,.82,.57):earth?vec3(.18,.49,1.):body==6?vec3(1.,.79,.43):vec3(.44,.9,1.);
 if(body==6)air=vec3(1.,.51,.18);
 if(ice)air=vec3(.29,1.,.85);
 if(hero)air=vec3(.75,.74,1.);
 float atmosphere=body==5?.13:earth?.93:body==2?.53:hero?.83:saturn?.41:ice?.88:.76;
 if(r<=1.+px){
   float lon=body==1?.595:body==2?.414:earth?.752:body==5?.66:body==6?.64:.42;
   vec2 uv=coord(local,lon+orbit.x*.087+clock*(body==6?-.0017:ice?-.0021:rock?.0019:.003));
   vec3 base=texture2D(surfaceMap,uv).rgb;
   float gloss=0.;
   // Wind bands and eddies on the gas giants, sampled in sphere coordinates.
   if(saturn||ice||body==1||body==6){
     float shear=sin(uv.y*63.+.4*sin(uv.y*94.))*.003;
     vec2 adv=vec2(uv.x*4.+shear*clock*.028,uv.y*11.);
     vec3 field=at(adv);
     vec2 bend=(field.rg-.5)*vec2(.07,.05);
     float filaments=at((adv+bend)*vec2(1.7,4.3)).g-.5;
     float cloud=at(adv*.44+bend).r-.5;
     float stria=sin(uv.y*1000.+filaments*3.+cloud*4.);
     float weather=cloud*.6+filaments*.30+stria*.026+shear*15.;
     base*=1.+weather*(ice?.48:.76);
     if(hero){
       float vein=.42+.36*sin(uv.y*49.+field.r*.54)+.15*cos(uv.y*128.);
       float k=clamp(vein*.36+weather*.68+luma(base)*.78-.04,0.,1.);
       base=mix(vec3(.035,.095,.20),vec3(.30,.58,.84),smoothstep(.15,.83,k));
       base=mix(base,vec3(.86,.95,1.),smoothstep(.60,1.,k));
       base*=.94+weather*.72;
       float storm=.5+.5*cos(uv.y*152.+3.1*field.r+weather);
       base=mix(base,vec3(.97,.63,.36)*(.53+.71*k),(.18+.41*storm)*smoothstep(.42,.82,uv.y));
       base+=vec3(.09,.065,.13)*pow(abs(local.y),3.);
     }
   }
   vec3 night=vec3(0.);
   if(rock){
     vec2 stepUV=vec2(.00049,.00098);
     float h=luma(base);
     vec2 slope=h-vec2(luma(texture2D(surfaceMap,uv+vec2(stepUV.x,0.)).rgb),luma(texture2D(surfaceMap,uv+vec2(0.,stepUV.y)).rgb));
     incidence=clamp(nd+dot(slope,sun.xy)*1.15*smoothstep(-.07,.23,nd),0.,1.);
     if(body==2){
       vec2 dust=uv*vec2(4.,7.)+vec2(.001*clock,0.);
       float wind=at(dust+vec2(0.,.062*at(dust*2.).g)).b;
       base=mix(base,vec3(h),.16)*vec3(1.19,1.07,.95);
       base+=vec3(.32,.095,.023)*smoothstep(.44,.8,wind)*(.3+.7*lit);
       base=mix(base,vec3(1.,.91,.81),smoothstep(.943,.999,abs(local.y)+.034*(wind-.5))*.86);
     }else{
       vec3 metal=mix(vec3(.15,.16,.29),vec3(.88,.97,1.),smoothstep(.18,.67,h));
       base=mix(base,metal,.77);
       base+=vec3(.28,.11,.04)*smoothstep(.3,.56,h)*at(uv*5.).r;
       base*=1.+clamp((slope.x-slope.y)*2.,-.27,.27);
     }
   }
   if(earth){
     float ocean=smoothstep(.04,.18,base.b-base.r)*smoothstep(.02,.12,base.b-base.g);
     vec2 cloudUV=uv+vec2(.0007*clock,0.);
     float cloud=texture2D(detailMap,cloudUV).r;
     float shadow=texture2D(detailMap,cloudUV+sun.xy*vec2(.0016,-.0032)).r;
     base*=mix(vec3(1.06,1.04,1.02),vec3(.44,.66,.92),ocean)*(1.-.39*shadow);
     base=mix(base,vec3(1.07,1.08,1.1),smoothstep(.035,.925,cloud));
     float halfway=max(0.,dot(norm,normalize(sun+vec3(0.,0.,1.))));
     gloss=(pow(halfway,136.)*.78+pow(halfway,32.)*.09)*ocean*(1.-cloud);
     vec3 towns=texture2D(nightMap,uv).rgb;
     night=max(vec3(0.),towns-vec3(.046,.053,.106))*vec3(2.4,1.74,1.04)*(1.-cloud*.73)*(1.-smoothstep(-.32,.02,nd));
   }
   if(body==1){
     base*=vec3(.65,.94,1.38);
     float band=at(vec2(uv.x*2.,uv.y*2.8)).b;
     base*=.91+.165*band;
     float cloudTop=at(vec2(uv.x*2.,uv.y*2.85+band*.062+at(uv*2.).g*.026)).g;
     float streak=smoothstep(.55,.875,cloudTop)*smoothstep(.45,.88,band);
     base+=vec3(.21,.32,.49)*streak;
     vec2 eddy=vec2(fract(uv.x+.35)-.5,uv.y-.60)*vec2(19.,34.);
     float rr=length(eddy);
     vec2 curl=rotate(3.6*exp(-rr*.94)+clock*.018)*eddy;
     base*=1.-.52*exp(-rr*rr);
     base+=vec3(.23,.41,.69)*smoothstep(.42,.64,at(curl*.095).g)*exp(-rr*.65);
     night+=vec3(.04,.21,.65)*pow(1.-z,2.);
   }
   if(body==6){
     float density=at(uv*vec2(4.,8.)+vec2(.002*clock,.05*sin(uv.x*43.))).b;
     float cloudWash=at(uv*vec2(2.,5.)+density*.105).r;
     float k=clamp(luma(base)*.78+.63*cloudWash+.37*density-.36,0.,1.);
     base=mix(vec3(.42,.116,.065),vec3(1.26,.73,.28),smoothstep(.0,.63,k));
     base=mix(base,vec3(1.35,1.12,.8),smoothstep(.51,.91,k));
     night+=vec3(.44,.13,.025)*exp(-abs(nd)*7.);
   }
   if(ice){
     float band=at(vec2(uv.x*2.,uv.y*2.7)).b;
     float stripe=sin(uv.y*110.+band)*.025;
     base*=vec3(.48,1.,.94)*(.93+.19*band+stripe);
     float aurora=exp(-abs(abs(local.y)-.82-.064*(at(uv*5.).r-.5))*36.);
     night+=vec3(.08,.81,.65)*aurora*(.33+.36*sin(uv.x*64.+clock*.56));
   }
   if(saturn){
     float t=-dot(pt,pole)/max(.001,dot(sun,pole));
     float shadow=belt(length(pt+t*sun)).a*smoothstep(.0,.012,t);
     base*=1.-shadow*.64;
   }
   if (saturn && !hero) {
     // Differential winds and latitude bands, fading below pixel resolution.
     float lat=asin(clamp(pt.y,-1.,1.));
     float shear=at(vec2(lat*2.7+.17,clock*.0006)).g-.5;
     float cloud=sin(66.*lat+shear*.55)+.45*sin(183.*lat+shear);
     base*=1.+cloud*.059*smoothstep(50.,210.,radius);
   }
   float diff=pow(incidence,hero?.62:.57);
   float rim=1.-z;
   rgb=base*(.035+1.055*diff)+night+vec3(1.,.93,.77)*gloss;
   rgb+=air*atmosphere*(.14*rim*rim+.76*pow(rim,5.)+.07*pow(rim,12.))*(.04+lit);
   if(earth)rgb+=vec3(1.,.33,.06)*exp(-abs(nd)*12.)*rim*.34;
   float dusk=pow(max(0.,1.-z),2.);
   rgb+=air*(.025+.26*dusk)*smoothstep(-.48,.06,nd)*atmosphere;
   rgb+=vec3(.11,.18,.32)*pow(1.-z,2.)*(1.-lit)*.32;
   if(hero)rgb+=vec3(.17,.30,.58)*(.024+.14*rim*rim);
   rgb*=coverage;
 }
 float falloff=1.-smoothstep(1.07,1.17,r);
 float haze=falloff*atmosphere*(.04+.96*lit)*(.78*exp(-max(0.,r-1.)*94.)+.22*exp(-max(0.,r-1.)*18.))*(1.-coverage);
 rgb+=air*haze*.8;alpha+=haze*.8;
 if(r>1.){
   float scatter=falloff*atmosphere*exp(-(r-1.)*7.)*(.021+.28*pow(sat(nd),2.));
   rgb+=air*scatter;alpha=sat(alpha+scatter);
 }
 if(saturn||ice){
   float ringZ=-p.y*co/si;
   vec3 ringPt=vec3(p,ringZ);
   float q=length(ringPt);
   if(q>1.10&&q<2.27){
     vec4 ring=belt(q);
     if(ice){
       float edge=px*1.5+.003;
       ring=vec4(.71,.91,1.,.22*exp(-abs(q-1.86)/edge)+.095*exp(-abs(q-1.71)/edge));
     }
     float behind=dot(ringPt,sun);
     float shadow=(1.-smoothstep(.94,1.,length(ringPt-behind*sun)))*step(behind,0.);
     float amount=min(1.,ring.a*(hero?1.12:1.04))*(ringZ>0.?1.:1.-coverage);
     // Cassini division and the narrower outer Encke gap.
     if(saturn && !hero) {
       amount*=.18+.82*smoothstep(.021,.043,abs(q-1.985));
       amount*=1.-.53*(1.-smoothstep(.002,.009,abs(q-2.214)))*smoothstep(220.,650.,radius);
       ring.rgb*=1.+.085*cos(q*72.)+.028*cos(q*148.);
     }
     float grain=hsh(floor(vec2(q*1450.,atan(p.x,ringZ)*260.)));
     float gaps=.9175+(.053*cos(q*310.)+.029*cos(q*716.+sin(q*48.))+.058*(grain-.5))*smoothstep(330.,920.,radius);
     if(hero){
       ring.rgb=mix(vec3(.13,.25,.49),vec3(.89,.94,1.),pow(luma(ring.rgb),.88));
       ring.rgb*=1.12;
       ring.rgb=mix(ring.rgb,vec3(1.,.76,.56)*luma(ring.rgb),.58*smoothstep(1.58,2.,q));
       amount*=.17+.83*smoothstep(.014,.038,abs(q-1.955));
       amount*=.45+.55*smoothstep(.001,.008,abs(q-2.164));
     }
     vec3 grains=gaps*ring.rgb*(.92+.06*cos(q*202.)*smoothstep(110.,330.,radius))*(1.-shadow*.91)*1.12;
     rgb=mix(rgb,grains,amount);
     alpha+=amount*(1.-alpha);
   }
 }
 gl_FragColor=vec4(min(rgb,vec3(alpha)),alpha)*opacity;
}
`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const v = gl.getAttribLocation(program, "v");
  gl.enableVertexAttribArray(v);
  gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
  const u = (key) => gl.getUniformLocation(program, key),
    center = u("center"),
    radius = u("radius"),
    body = u("body"),
    clock = u("clock"),
    opacity = u("opacity"),
    orbit = u("orbit");
  // Upload only the visible maps. Keep a small cache for reverse scrolling.
  // The source ring strip is 2048 × 125. WebGL 1 needs power-of-two
  // dimensions for mipmaps so thin bands stay smooth during the flyby.
  const rings = document.createElement("canvas");
  rings.width = 2048;
  rings.height = 16;
  rings.getContext("2d").drawImage(maps[10], 0, 0, rings.width, rings.height);
  const cache = new Map();
  const maxTextures = 11; // All seven worlds are visible inside the glass.
  function bind(slot, index) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    let tex = cache.get(index);
    if (tex) {
      cache.delete(index);
      cache.set(index, tex);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      return;
    }
    tex = gl.createTexture();
    cache.set(index, tex);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      index === 10 ? rings : maps[index],
    );
    const ring = index === 10;
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_S,
      ring ? gl.CLAMP_TO_EDGE : index ? gl.REPEAT : gl.MIRRORED_REPEAT,
    );
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_T,
      index ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT,
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    if (cache.size > maxTextures) {
      const old = cache.keys().next().value;
      gl.deleteTexture(cache.get(old));
      cache.delete(old);
    }
  }
  ["terrain", "surfaceMap", "detailMap", "nightMap"].forEach((key, slot) =>
    gl.uniform1i(u(key), slot),
  );
  // Decode the next chapter in advance and upload at most one map between
  // flights. The current frame rebinds its own textures before drawing.
  const owner = gl;
  let queued = false;
  warmNext = (n) => {
    if (queued || !window.requestIdleCallback || owner !== gl || n < 1 || n > 7)
      return;
    const ids = n === 4 ? [4, 8, 9] : n === 3 ? [3, 10] : [n];
    const id = ids.find(
      (k) => !cache.has(k) && maps[k].complete && maps[k].naturalWidth,
    );
    if (id === undefined) return;
    queued = true;
    requestIdleCallback((deadline) => {
      queued = false;
      if (
        owner === gl &&
        !document.hidden &&
        Math.abs(velocity) < 0.02 &&
        deadline.timeRemaining() >= 2 &&
        !cache.has(id)
      )
        bind(1, id);
    });
  };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  renderPlanet = (i, x, y, r, o) => {
    const size = r * D * (i === 3 || i === 8 ? 2.32 : i === 7 ? 1.95 : 1.55);
    const X = x * D,
      Y = space.height - y * D;
    if (
      X + size < 0 ||
      Y + size < 0 ||
      X - size > space.width ||
      Y - size > space.height
    )
      return;
    prepare(i);
    const surface = maps[i === 8 ? 3 : i];
    if (!surface.naturalWidth || !surface.complete) {
      if (surface.complete && surface.src) useFallback();
      return;
    }
    bind(0, 0);
    bind(1, i === 8 ? 3 : i);
    bind(
      2,
      i === 3 || i === 8
        ? 10
        : i === 4 && maps[8].complete && maps[8].naturalWidth
          ? 8
          : 0,
    );
    bind(3, i === 4 && maps[9].complete && maps[9].naturalWidth ? 9 : 0);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(
      Math.floor(X - size),
      Math.floor(Y - size),
      Math.ceil(size * 2 + 2),
      Math.ceil(size * 2 + 2),
    );
    gl.uniform2f(center, X, Y);
    gl.uniform1f(radius, r * D);
    gl.uniform1i(body, i);
    gl.uniform2f(orbit, yaw, pitch);
    gl.uniform1f(clock, time);
    gl.uniform1f(opacity, o);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  };
}
function useFallback() {
  gl = null;
  space.hidden = true;
  fallback.hidden = false;
  const c = fallback.getContext("2d");
  renderPlanet = (i, x, y, r, o) => {
    if (i === 8) i = 3;
    let im = smallWorlds[i].image;
    if (!im) {
      im = new Image();
      smallWorlds[i].image = im;
      im.onload = () => {
        dirty = true;
        wake();
      };
      im.src = smallWorlds[i].src;
    }
    c.globalAlpha = o;
    if (im?.naturalWidth) {
      if (i === 0)
        c.drawImage(im, x - r * 0.8, y - r * 1.35, r * 1.6, r * 0.92);
      else {
        const size = i === 3 ? 4.7 : i === 7 ? 4 : 3.1;
        c.drawImage(
          im,
          x - (r * size) / 2,
          y - (r * size) / 2,
          r * size,
          r * size,
        );
      }
    } else {
      const grad = c.createRadialGradient(
        x - 0.58 * r,
        y - 0.66 * r,
        0,
        x,
        y,
        r,
      );
      grad.addColorStop(0, tones[i]);
      grad.addColorStop(0.9, "#0a1125");
      grad.addColorStop(1, "#485975");
      c.fillStyle = grad;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  };
  dirty = true;
  wake();
}
