"use strict";
// Beyond Glass. The bevelled prisms and irradiance pass are built by sculpt.py.
const opticalStill = new Image(), opticalLight = new Image();
opticalStill.src=opticalMaps.prism; opticalLight.src=opticalMaps.cut;
const glassEase=(a,b,x)=>smoothFlight((x-a)/(b-a));
const glassMix=(a,b,t)=>a+(b-a)*t;

function hyperglassRenderer(g){
 const original=g.getParameter(g.CURRENT_PROGRAM), quad=g.getParameter(g.ARRAY_BUFFER_BINDING);
 const planetPosition=g.getAttribLocation(original,"v");
 function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
 function buffer(target,data){
   const b=g.createBuffer();g.bindBuffer(target,b);g.bufferData(target,data,g.STATIC_DRAW);return b
 }
 function program(vs,fs){
   const p=g.createProgram();
   for(const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
     const sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);
     if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));
     g.attachShader(p,sh);g.deleteShader(sh)
   }
   g.linkProgram(p);
   if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
   const u={};
   for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){
     const n=g.getActiveUniform(p,i).name;u[n]=g.getUniformLocation(p,n)
   }
   return {p,u}
 }
 const vertex=buffer(g.ARRAY_BUFFER,bytes(vantaPrism.vertices));
 const ind=bytes(vantaPrism.indices),indices=buffer(g.ELEMENT_ARRAY_BUFFER,ind);
 const count=ind.byteLength/2;
 function texture(){
   const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);
   for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
   for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);
   return t
 }
 const light=texture();
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,opticalLight);
 const interior=texture(),fb=g.createFramebuffer();
 let tw=0,th=0;
 const model=program(
 'attribute vec3 vertex,normal;uniform vec2 size,center;uniform mat3 spin;uniform float zoom;'+
 'varying vec3 N,P,local;void main(){local=vertex*.0001; P=spin*local; N=spin*normal;'+
 'float w=1.-P.z/8.;vec2 xy=2.*(center*w+zoom*P.xy)/size-w;gl_Position=vec4(xy,-P.z*.15,w);}',
 'precision highp float; varying vec3 N,P,local;uniform sampler2D light,inside;'+
 'uniform vec2 size;uniform float zoom,clock,alpha,metal,reveal;'+GLASS_LIGHT+
 'void main(){'+
 ' vec3 n=normalize(N),eye=normalize(vec3(0.,0.,8.)-P);'+
 ' vec3 beam=reflect(-eye,n);float rim=1.-abs(dot(n,eye));float bevel=pow(rim,.52);'+
 ' vec2 uv=gl_FragCoord.xy/size;vec2 st=vec2(.5)+vec2(local.x,-local.y)/4.64;'+
 ' vec2 bend=clamp(refract(-eye,n,.68).xy,-.65,.65)*zoom*.137/size;'+
 ' vec4 sky=texture2D(light,st);vec3 studio=sky.rgb*sky.a;'+
 ' vec4 a=texture2D(inside,uv+bend*1.12);vec4 b=texture2D(inside,uv+bend);vec4 c=texture2D(inside,uv+bend*.84);'+
 ' vec3 worlds=vec3(a.r,b.g,c.b);vec3 dye=vec3(.025,.055,.135);'+
 ' vec3 col=mix(dye,studio,.68)+vec3(.005,.015,.045)+.04*vec3(.35,.68,1.)*sin(local.y*3.+clock*.31);'+
 ' col=col*(1.-b.a*.97)+worlds*1.17;'+
 ' vec3 lights=panels(beam,clock);vec3 chrome=lights+vec3(.032,.055,.10);'+
 ' float streak=abs(dot(beam,vec3(.77,.39,.2))-.25*sin(clock*.63)-.1);'+
 ' float cover=1.-.86*b.a;col+=(lights*(.032+.74*bevel*bevel)+vec3(.12,.22,.52)*bevel)*cover;'+
 ' col+=vec3(.24,.41,.8)*exp(-streak*88.)*(.25+bevel)*cover;'+
 ' col+=studio*bevel*.58*cover; col=mix(col,chrome,metal);'+
 ' col=mix(col,worlds,reveal*.74*b.a);gl_FragColor=vec4(col*alpha,alpha);}'
 );
 const v=g.getAttribLocation(model.p,"vertex"),n=g.getAttribLocation(model.p,"normal");
 const liquid=g.getExtension("OES_standard_derivatives")?fluidProgram(program):null;
 function restore(){
   g.disableVertexAttribArray(v);g.disableVertexAttribArray(n);
   g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
   g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,null);g.useProgram(original);
   g.bindBuffer(g.ARRAY_BUFFER,quad);g.enableVertexAttribArray(planetPosition);
   g.vertexAttribPointer(planetPosition,2,g.FLOAT,false,0,0)
 }
 restore();
 function compose(frame,drawWorlds,drawOutside){
   const {w,h,cx,cy,spin,k,open,birth,t}=frame;
   if(tw!==w||th!==h){
     tw=w;th=h;
     g.bindTexture(g.TEXTURE_2D,interior);
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
     g.bindFramebuffer(g.FRAMEBUFFER,fb);
     g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,interior,0)
   }
   g.bindFramebuffer(g.FRAMEBUFFER,fb);g.clear(g.COLOR_BUFFER_BIT);
   drawWorlds();
   g.bindFramebuffer(g.FRAMEBUFFER,null);
   g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   if(open>0)drawOutside();
   const blend=liquid?glassEase(.46,.61,birth):1;
   if(blend>0&&open<1){
     const {u,p}=model;g.useProgram(p);
     g.uniform2f(u.size,w,h);g.uniform2f(u.center,cx,cy);g.uniformMatrix3fv(u.spin,false,spin);
     g.uniform1f(u.zoom,k);g.uniform1f(u.clock,t);g.uniform1f(u.alpha,blend*(1-open));
     g.uniform1f(u.reveal,open);g.uniform1f(u.metal,1-glassEase(.56,.91,birth));
     g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,light);g.uniform1i(u.light,0);
     g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,interior);g.uniform1i(u.inside,1);
     g.bindBuffer(g.ARRAY_BUFFER,vertex);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,indices);
     g.enableVertexAttribArray(v);g.enableVertexAttribArray(n);
     g.vertexAttribPointer(v,3,g.SHORT,false,14,0);g.vertexAttribPointer(n,3,g.SHORT,true,14,6);
     g.enable(g.CULL_FACE);g.enable(g.DEPTH_TEST);g.drawElements(g.TRIANGLES,count,g.UNSIGNED_SHORT,0);
     restore()
   }
   if(blend<1){
     const {u,p}=liquid;g.useProgram(p);
     g.uniform2f(u.center,cx,cy);g.uniform1f(u.zoom,k);g.uniform1f(u.clock,t);
     g.uniform1f(u.phase,birth);g.uniform1f(u.alpha,1-blend);
     g.scissor(Math.floor(cx-3*k),Math.floor(cy-2.6*k),Math.ceil(k*6),Math.ceil(k*5.2));
     g.enable(g.SCISSOR_TEST);g.bindBuffer(g.ARRAY_BUFFER,quad);
     const a=g.getAttribLocation(p,'pos');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
     g.drawArrays(g.TRIANGLES,0,3);g.disableVertexAttribArray(a);g.disable(g.SCISSOR_TEST);
     restore()
   }
 }
 return compose
}

const GLASS_LIGHT=[
 'vec3 panels(vec3 r,float t){',
 ' float a=r.y+.48*r.x+.1*sin(t*.71);float b=r.x-.47*r.y+.075*cos(t*.49);',
 ' vec3 c=vec3(.03,.07,.17)+vec3(.13,.25,.48)*smoothstep(-.2,.53,r.y);',
 ' c+=vec3(.72,.86,1.)*(1.9*exp(-abs(a-.41)*14.)+2.7*exp(-abs(a-.57)*97.)+.47*exp(-abs(a+.74)*12.));',
 ' c+=vec3(.35,.68,1.)*(1.3*exp(-abs(b+.69)*17.)+3.*exp(-abs(b+.53)*85.));',
 ' c+=vec3(.89,.71,1.)*1.7*exp(-abs(a+.29)*51.)+vec3(.53,.43,1.)*exp(-abs(b-.37)*14.);',
 ' c+=vec3(.75,.86,1.)*1.12*exp(-abs(b-.7)*48.);return c;}'
].join('\n');

// Liquid chrome intro. Signed distances from the original three paths and
// merging drops drive the surface, then the bevelled Blender mesh takes over.
function fluidProgram(make){
 const paths=[[[-2.06,1.81],[-0.56,1.24],[-0.15,0.53],[-0.37,0.16],[-0.83,0.95],[-1.23,1.1],[-0.39,-0.35],[-0.96,-0.13]],[[-0.23,-0.1],[0.55,1.24],[2.07,1.81],[0.96,-0.13],[0.39,-0.35],[1.22,1.1],[0.83,0.95],[0,-0.49]],[[-0.76,-0.49],[-0.19,-0.7],[0,-1.03],[0.19,-0.7],[0.76,-0.49],[0,-1.81]]];
 const line=(x,y)=>"vec2("+x.toFixed(3)+","+y.toFixed(3)+")";
 const edges=paths.map(points=>points.map((a,i)=>"edge(q,"+line(...a)+","+line(...points[(i+1)%points.length])+ ",d,side);").join("\n")).join("\n");
 const drops=vantaPrism.worlds.map(([,x,y,r],j)=>{
   const at=line((x-640)/100,(535-y)/100),dir=line(Math.sin(j*8.6),Math.cos(j*8.6));
   return "pool=join(pool,length(q-"+at+"-"+dir+"*scatter*.95)-"+(r*.011).toFixed(3)+"*(1.0+.76*fall),.15);";
 }).join("\n");
 const shader=[
   '#extension GL_OES_standard_derivatives : enable',
   'precision highp float;uniform vec2 center;uniform float clock,phase,zoom,alpha;',
   GLASS_LIGHT,
   'void edge(vec2 p,vec2 a,vec2 b,inout float d,inout float s){',
   ' vec2 v=b-a,w=p-a;vec2 nearest=w-v*clamp(dot(w,v)/dot(v,v),0.,1.);d=min(d,dot(nearest,nearest));',
   ' bvec3 c=bvec3(p.y>=a.y,p.y<b.y,v.x*w.y>v.y*w.x);if(all(c)||all(not(c)))s=-s;}',
   'float join(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-.25*h*h*k;}',
   'void main(){vec2 q=(gl_FragCoord.xy-center)/zoom;',
   'float fall=smoothstep(.0,.37,phase),scatter=1.-fall,fill=smoothstep(.16,.53,phase);',
   'float pool=8.,d=100.,side=1.;',drops,edges,
   'float dist=side*sqrt(d);float sd=mix(pool,dist,fill);',
   'float facet=clamp(-sd/.105,0.,1.);float wave=sin(q.x*4.+9.*clock)*.8+cos(q.y*7.-clock*4.)*.4;',
   'float z=sqrt(max(.0,-sd*(.48+sd)))*(1.-fill)+.155*sqrt(max(.0,facet*(2.-facet)))*fill;',
   'z+=wave*(1.-fill)*.037+.008*sin(6.*q.y+5.*q.x-4.*clock);',
   'vec3 n=normalize(vec3(-dFdx(z)*zoom,-dFdy(z)*zoom,1.));',
   'float a=alpha*(1.-smoothstep(-1.,1.,sd*zoom));if(a<.003)discard;',
   'vec3 r=reflect(normalize(vec3(q,-7.)),n);vec3 c=panels(r,clock)+vec3(.11,.15,.22);',
   'c+=vec3(.74,.87,1.)*pow(1.-n.z,3.);gl_FragColor=vec4(c*a,a);}'
 ].join('\n');
 return make('attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}',shader)
}

function glassShot(renderer,out,width,height,pan,tilt,zoom,opening,reduced,elapsed){
 const w=space.width,h=space.height;
 const compact=width<=760&&!(width>=500&&height<=490);
 const t=reduced?0:time,beat=smoothFlight(out);
 const birth=reduced||!opening?1:Math.min(1,Math.max(elapsed/2.65,glassEase(0,.27,out)));
 const arc=Math.sin(beat*Math.PI),unlocked=glassEase(.52,.92,birth);
 const ang=unlocked*((.18*Math.sin(t*.54-.36)+pan*.35)*(1-beat)+.39*arc*(opening?1:-1));
 const phi=unlocked*((.082*Math.cos(t*.55)-tilt*.23)*(1-beat)-.17*arc);
 const ca=Math.cos(ang),sa=Math.sin(ang),cp=Math.cos(phi),sp=Math.sin(phi);
 const spin=new Float32Array([ca,0,-sa,sa*sp,cp,ca*sp,sa*cp,-sp,ca*cp]);
 // Projection is shared by the glass mesh and each sphere in the offscreen sky.
 function at(x,y){
   const f=1/(1-(spin[2]*x+spin[5]*y)/8);
   return [(spin[0]*x+spin[3]*y)*f,(spin[1]*x+spin[4]*y)*f,f]
 }
 const hero=vantaPrism.worlds[opening?3:6];
 const focus=at((hero[1]-640)/100,(535-hero[2])/100);
 const unit=(compact?Math.min(width*.176,height*.095):Math.min(width*.102,height*(height<491?.087:.1025)))*D;
 const start=unit*(1+(zoom-1)*(1-beat));
 const base=compact?Math.min(width*.345,height*(height<700?.183:.207)):Math.min(width*.258,height*(height<600?.255:.302));
 const goal=base*D*(opening?(compact?.75:.865):1)/(hero[3]*.01);
 const k=start*Math.pow(goal/start,beat);
 const targetX=width*(.5)+pan*12;
 const targetY=height*(compact?(height<700?.359:.373):.427)+tilt*8+3*Math.sin(.53*t);
 const trace=glassEase(.0,.72,out);
 const cx=glassMix(width*.5,targetX,beat)*D-focus[0]*k*trace;
 const cy=h-glassMix(height*(compact?.332:.339),targetY,beat)*D-focus[1]*k*trace;
 const open=glassEase(.55,.955,out);
 function world([id,x,y,r]){
   const [u,v,f]=at((x-640)/100,(535-y)/100),px=(cx+k*u)/D,py=(h-cy-k*v)/D;
   const radius=r*.01*k*f/D;
   if(px+radius*2.35<0||py+radius*2.35<0||px-radius*2.35>width||py-radius*2.35>height)return;
   yaw=pan+.08*Math.sin(t*.12)+.85*arc;pitch=tilt;
   renderPlanet(id,px,py,radius,1)
 }
 if(renderer&&gl){
   if(open===1)world(hero);
   else renderer({w,h,cx,cy,spin,k,open,birth,t},()=>{
     if(birth>.54)for(const p of vantaPrism.worlds)world(p)
   },()=>world(hero))
 }else{
   if(open>0)world(hero);
   if(open<1&&opticalStill.naturalWidth){
     const l=4.64*k/D;
     const c=fallback.getContext('2d');c.save();c.globalAlpha=1-open;
     c.drawImage(opticalStill,cx/D-l/2,(h-cy)/D-l/2,l,l);c.restore()
   }
 }
 if(out>.61)return {cx:(cx+k*focus[0])/D,cy:(h-cy-k*focus[1])/D,r:hero[3]*.01*k*focus[2]/D,angle:yaw,compact};
}
