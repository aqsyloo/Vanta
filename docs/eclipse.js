var VantaScenes=(function(e){Object.defineProperty(e,Symbol.toStringTag,{value:`Module`});function t(e,t,n){let r=1e3/n;return e+.9<t?null:t===0||e-t>r?e+r:t+r}var n=`#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`,r=`#version 300 es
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
vec3 eclipseX(vec2 uv) {
 vec2 p=uv+cursor*.038;
 float t=time*.039;
 vec3 night=vec3(.008,.015,.029)+stars(p,58.)*.75+stars(p,136.)*.53;
 if(scene==51){
   vec3 c=event(uv-vec2(.12,-.055));
   vec2 u=rot(.29)*(uv-vec2(.43,-.235)+cursor*.075);
   float d=length(u),a=atan(u.y,u.x);
   float arc=abs(u.y+.044-.026*exp(-u.x*u.x*17.));
   float v=fbm(vec2(arc*176.,u.x*4.+t));
   float dust=stars(u*(1.-.052/max(.001,d*d)),98.);
   c+=vec3(.68,.77,1.)*dust*smoothstep(.235,.28,d);
   c+=vec3(.89,.81,.72)*exp(-arc*62.)*(.25+v*v*2.)*exp(-abs(u.x)*1.6);
   c+=vec3(.7,.82,1.)*.3*exp(-abs(d-.238)*105.)*(.78+.22*sin(4.*a+t));
   return c;
 }
 if(scene==52){
   vec2 q=p-vec2(.18,-1.23);
   float h=length(q)-1.056;
   vec3 c=night+vec3(.42,.56,.78)*exp(-abs(h)*13.)*.48;
   if(h>0.)return c;
   vec2 u=vec2(atan(q.x,q.y)*6.+t*.22,sqrt(-h)*5.);
   float stone=fbm(u*7.)+.31*noise(u*240.);
   for(int i=1;i<=3;i++){
     vec2 st=u*float(i*i);
     vec2 v=fract(st)-.5;float r=length(v);
     float k=hash(floor(st)),ring=r-.34*k;
     stone+=smoothstep(.15,.55,k)*(.48*exp(-abs(ring)*46.)-.37*(1.-smoothstep(-.08,.01,ring)))*(.4-v.x*2.);
   }
   return vec3(.79,.85,.96)*stone*(.98-smoothstep(-.26,.46,p.x)*.97)*exp(h*4.)+.008;
 }
 if(scene==53){
   float water=fbm(p*vec2(4.,24.)+t);
   float ray=fbm(vec2((p.x+.54)/(1.1-p.y)*9.+t*.65,t*.6));
   float y=clamp(.65+p.y,0.,1.);
   return vec3(.006,.026,.057)+vec3(.03,.61,.8)*y*y*(.13+ray*ray*1.35+water*water*smoothstep(.17,.5,p.y))+stars(p-vec2(.03,t*.04),38.)*.28;
 }
 if(scene==54){
   vec3 col=vec3(.08,.038,.14)+vec3(.53,.09,.31)*exp(-abs(p.y+.09)*6.);
   for(int i=0;i<3;i++){
     float z=float(i);vec2 u=(p+vec2(cursor.x*.025*z,0.))*(12.-z*3.);
     float k=hash(vec2(floor(u.x),z));
     if(p.y<k*.47-.18-z*.13){
       vec2 grid=u*vec2(9.,15.);float w=hash(floor(grid));
       vec3 neon=mix(vec3(.12,.77,1.),vec3(1.,.1,.51),step(.5,k));
       col=vec3(.017,.026,.071)*(2.-.63*z)+neon*step(.74,w)*step(.38,fract(grid.y))*step(.4,fract(grid.x))*.53;
       col+=neon*exp(-abs(fract(u.x)-.08)*83.)*step(.81,k);
     }
   }
   vec2 d=vec2(p.x*185.+p.y*22.,p.y*5.+time*2.9);
   return col+vec3(.46,.64,.82)*step(.92,hash(floor(d)))*step(.89,fract(d.x))*fract(d.y)*.45;
 }
 if(scene==55){
   vec2 u=p-vec2(.53,-.42);float d=length(u)-.41;
   float a=atan(u.y,u.x);
   float gas=fbm(vec2(9.*a,6.*d-t*2.)+fbm(u*6.+t));
   return night*.7+vec3(1.,.32,.08)*exp(-abs(d)*(18.-gas*13.))*(.21+gas*gas*2.)+vec3(1.,.88,.5)*exp(-abs(d)*95.);
 }
 if(scene==56){
   vec2 q=p*4.5+.25*fbm(p*12.+t*.12);
   vec2 f=fract(q);float lo=8.,hi=8.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     vec2 k=vec2(i,j),b=floor(q)+k;
     float d=length(k+vec2(hash(b),hash(b+13.))-f);
     hi=min(hi,max(lo,d));lo=min(lo,d);
   }
   return vec3(.025,.075,.12)+vec3(.49,.81,.94)*(.43*exp(-46.*(hi-lo))+.25*lo)*(.2+fbm(q*8.)+p.x*.5);
 }
 vec2 u=p-vec2(.42,.15);
 float d=length(u);
 vec2 warped=u*(1.-.024/max(.008,d*d));
 return clouds(warped,true)*.8+vec3(.88,.81,1.)*(stars(warped+t*.035,76.)+.24*exp(-abs(d-.165)*65.));
}
void main(){
 vec2 uv=(gl_FragCoord.xy-size*.5)/size.y;
 vec3 c=scene>=51?eclipseX(uv):scene==46?event(uv):scene==47?belt(uv):scene==48?rain(uv):clouds(uv,scene==50);
 c*=1.-.34*smoothstep(.28,1.2,length(uv));
 c+=.013*(hash(gl_FragCoord.xy)-.5);
 color=vec4(c,1.);
}`;function i(){let e=document.createElement(`canvas`),t=e.getContext(`webgl2`,{alpha:!1,antialias:!1,powerPreference:`low-power`});if(!t)return;let i=t.createProgram();for(let[e,a]of[[t.VERTEX_SHADER,n],[t.FRAGMENT_SHADER,r]]){let n=t.createShader(e);if(t.shaderSource(n,a),t.compileShader(n),!t.getShaderParameter(n,t.COMPILE_STATUS)){console.warn(t.getShaderInfoLog(n));return}t.attachShader(i,n),t.deleteShader(n)}if(t.linkProgram(i),!t.getProgramParameter(i,t.LINK_STATUS))return;t.useProgram(i);let a=e=>t.getUniformLocation(i,e),o=a(`size`),s=a(`time`),c=a(`scene`),l=a(`cursor`);return{paint(n,r,i,a,u){let{width:d,height:f}=n.canvas;(e.width!==d||e.height!==f)&&(e.width=d,e.height=f,t.viewport(0,0,d,f)),t.uniform2f(o,d,f),t.uniform1i(c,r),t.uniform1f(s,i),t.uniform2f(l,a,u),t.drawArrays(t.TRIANGLES,0,3),n.drawImage(e,0,0)},dispose(){t.deleteProgram(i),t.getExtension(`WEBGL_lose_context`)?.loseContext()}}}var a,o=0,s=0;return e.mountPulse=function(e,n,r,c,l,u,d,f){let p=e.getContext(`2d`,{alpha:!1});clearTimeout(s),o++;let m=a??=i(),h=0,g=0,_=0,v=0,y=0,b=0,x=0,S=0;function C(){if(m)m.paint(p,n,_,y,b);else{let t=p.createRadialGradient(e.width*.72,e.height*.72,0,e.width*.72,e.height*.72,e.width*.62);t.addColorStop(0,n===50?`#683971`:`#274652`),t.addColorStop(1,`#070b13`),p.fillStyle=t,p.fillRect(0,0,e.width,e.height)}f?.(_)}let w=1,T=0,E=0,D=0,O=!1;function k(){let t=Math.max(2,e.clientWidth),n=Math.max(2,e.clientHeight),r=Math.min(1,(c?228:(l>90?920:1450)*w)/t),i=Math.max(1,Math.floor(t*r)),a=Math.max(1,Math.floor(n*r));O&&e.width===i&&e.height===a||(O=!0,e.width=i,e.height=a,C())}function A(e){x=e.clientX/innerWidth-.5,S=e.clientY/innerHeight-.5}function j(e){let n=t(e,g,l);if(n!==null){g=n;let t=Math.min(.09,(e-v)/1e3);v=e,_+=t*(u||1);let r=1-Math.exp(-t*4);if(y+=(x-y)*r,b+=(S-b)*r,t>Math.max(1/42,1.58/l)&&T++,++E>=Math.min(120,Math.max(30,l*2))){let e=w;T>E*.28?(w=Math.max(.65,w-.175),D=0):T<E*.05?++D===4&&(w=Math.min(1,w+.175),D=0):D=0,T=E=0,e===w?C():k()}else C()}h=requestAnimationFrame(j)}function M(e){cancelAnimationFrame(h),window.removeEventListener(`pointermove`,A),e||c||!m||(v=performance.now(),g=0,d&&window.addEventListener(`pointermove`,A),h=requestAnimationFrame(j))}c||k();let N=new ResizeObserver(k);c||N.observe(e);let P=r,F=!0,I=()=>M(P||!F||document.hidden),L=new IntersectionObserver(([e])=>{c?e.isIntersecting&&(k(),L.disconnect()):F!==e.isIntersecting&&(F=e.isIntersecting,I())},{rootMargin:c?`140px`:`0px`});return L.observe(e),c||document.addEventListener(`visibilitychange`,I),I(),{setPaused(e){P=e,I()},dispose(){M(!0),document.removeEventListener(`visibilitychange`,I),N.disconnect(),L.disconnect(),--o===0&&(s=window.setTimeout(()=>{a?.dispose(),a=void 0},1200))}}},e})({});