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
uniform sampler2D earthLights;
vec3 aurora19(vec2 p,float t,int n){
 vec3 bg=sky17(p,t);
 vec2 q=p+cursor*.038;
 float w=smoothstep(.57,1.35,size.x/size.y);
 if(n==21 || n==27){
   vec3 c=bg+vec3(.012,.036,.085)*exp(-abs(q.y+.16)*3.);
   for(int i=0;i<3;i++){
     float j=float(i),x=q.x+j*3.;
     float y=q.y+.12-.13*j+.16*sin(4.*x+t*.13)+.043*sin(13.*x+t*.23);
     float f=fbm(vec2(x*7.+t*.22,1.+y*.7));
     float l=y+.21*f;
     c+=mix(n==21?vec3(.04,1.,.61):vec3(.18,.44,1.),vec3(.61,.15,.98),smoothstep(.0,.32,l))*
         smoothstep(-.05,.02,l)*exp(-max(l,0.)*7.)*(.08+f*f*1.6)*(.58+.42*noise(vec2(x*180.+t*.3,y)));
   }
   float ground=q.y+.26+.05*sin(q.x*10.)-.17*fbm(q*vec2(8.,1.));
   return mix(vec3(.006,.011,.021)+.023*fbm(p*24.),c,smoothstep(.0,.004,ground));
 }
 if(n==22||n==26){
   vec2 v=rot(n==22?.19:-.07)*(q-vec2(.26*w,-.08));float r=length(v);
   vec3 gold=n==22?vec3(1.,.42,.12):vec3(.81,.89,1.);
   float a=atan(v.y,v.x);
   float corona=noise(vec2(a*30.,t*.11))+.25*noise(vec2(a*220.,t*.31));
   vec3 c=bg+gold*(.18+corona*.32)*glow(r-.195,.068);
   if(n==22){
     float lens=.23*exp(-abs(v.x)*6.8);
     float d=length(vec2(v.x,v.y*7.));
     float arc=length(v*vec2(.88,1.12));
     float ring=min(abs(v.y)*.86,abs(arc-.21)*.51);
     float swirls=noise(vec2(ring*590.+sin(13.*a),cos(a+t*.35)*2.));
     c+=gold*(glow(ring,.037)*(.4+swirls)+glow(ring,.003))*(1.-smoothstep(.12,.7,abs(v.x)));
     c+=vec3(1.,.84,.61)*glow(v.y,.007)*exp(-abs(v.x)*3.2);
     c*=smoothstep(.165,.173,r);
     c+=gold*glow(r-.173,.003);
     c+=vec3(1.,.8,.47)*glow(v.y+.05*lens,.004)*glow(d-.19,.28);
   }else{
     c*=smoothstep(.191,.193,r);
     c+=gold*glow(r-.193,.003);
     vec2 b=v-vec2(-.155,.115);
     c+=vec3(1.,.85,.59)*(glow(length(b),.028)*2.+glow(b.y,.0017)*glow(b.x,.42));
   }
   return c;
 }
 if(n==23){
   vec2 v=rot(-.26)*(q-vec2(.24*w,-.19))/.43;
   float r=length(v),z=sqrt(max(0.,1.-r*r));
   vec2 uv=vec2(atan(v.x,z)*.159155+.52+t*.003, .5-asin(clamp(v.y,-1.,1.))*.31831);
   vec3 lights=texture(earthLights,uv).rgb;
   vec3 air=vec3(.15,.55,1.);
   vec3 c=mix(lights*1.6+air*(.012+.21*pow(1.-z,5.)),bg,smoothstep(.998,1.,r));
   return c+air*(.42*glow(r-1.,.018)+.12*glow(r-1.,.13));
 }
 if(n==24){
   vec3 c=vec3(.013,.029,.08);
   for(int i=0;i<3;i++){
     float k=float(i);
     vec2 h=q*vec2(14.+k*9.,7.+k*6.);
     h.y+=hash(vec2(floor(h.x)))*5.+t*(.3+k*.48);
     vec2 v=fract(h)-.5;
     v.x+=.22*sin(hash(floor(h))*84.);
     float d=length(v*vec2(1.,1.7));
     c+=mix(vec3(.035,.59,1.),vec3(1.,.25,.1),hash(floor(h)+.02))*glow(d,.23)*(.15+step(.75,hash(floor(h))))*.55;
     c+=vec3(.63,.8,1.)*glow(d-.144,.021)*smoothstep(-.12,.1,-v.y)*.65;
   }
   return c;
 }
 if(n==25||n==29){
   vec2 v=q*3.1;
   for(int i=1;i<=5;i++){float k=float(i);v+=.56/k*sin(v.yx*k+vec2(.3,1.1)*t*.25+k);}
   float m=.5+.5*cos(v.x*2.+v.y*3.);
   vec3 metal=n==25?vec3(.63,.73,.83):vec3(.91,.34,.22);
   return metal*(.03+.31*m*m+.54*pow(m,9.))+vec3(1.,.93,.84)*glow(m-.83,.037);
 }
 if(n==28){
   float h=fbm(q*5.+t*.05);
   float u=fbm(q*vec2(4.,8.)+h*5.-t*.04);
   return bg+mix(vec3(.04,.31,.89),vec3(.97,.22,.46),smoothstep(-.4,.4,q.x))*pow(u,3.)*3.4+vec3(.6,.81,1.)*pow(u,9.)*5.;
 }
 if(n==30){
   vec3 c=vec3(.008,.04,.063)*(.9+q.y);
   for(int i=0;i<3;i++){
     float x=q.x+q.y*.38+float(i);
     c+=vec3(.02,.49,.59)*pow(noise(vec2(x*15.,t*.19)),3.)*pow(max(q.y+.58,0.),2.)*.52;
   }
   c+=vec3(.12,.7,.87)*glow(q.y-.41,.023)*fbm(q*vec2(14.,55.)+t*.4);
   return c+vec3(.39,.92,.89)*stars(q+vec2(.0,-t*.008),18.);
 }
 vec3 ink=n==31?vec3(.41,.21,.97):n==32?vec3(.02,.88,.64):n==33?vec3(.99,.31,.12):n==34?vec3(.94,.39,.84):vec3(.45,.66,1.);
 vec3 c=vec3(0.);
 for(int i=0;i<6;i++){
   float k=float(i);
   vec2 v=rot(.11*k+.16*sin(t*.17)+float(n))*(q-vec2(.13*w,.08));
   float r=n==31?abs(v.y+.15*sin(v.x*4.+t*.24)-.029*k):
      n==32?abs(length(v*vec2(.52,1.4))-.27-.006*k):
      n==33?abs(max(abs(v.x)*.83+v.y*.5,-v.y)-.14-k*.016):
      n==34?abs(length(v)-.29-.12*cos(3.*atan(v.y,v.x)+t*.16)):
      abs(v.y-.22*cos(v.x*2.+k*.52+t*.2));
   c+=mix(ink,ink.bgr,k*.08)*(.64*glow(r,.0017)+.09*glow(r,.016));
 }
 return c;
}
// Mirage: smooth time, no per-frame CPU geometry or additional textures.
vec3 mirage24(vec2 p,float t,int n){
 vec2 q=p+cursor*.023;
 float w=smoothstep(.64,1.56,size.x/size.y), k=t*.105;
 vec3 ice=vec3(.39,.8,1.),gold=vec3(1.,.51,.22),rose=vec3(1.,.31,.53);
 vec3 c=sky17(p,t)*.67;
 if(n==36 || n==40 || n==42 || n==46 || n==50){
   bool lake=n!=36&&n!=40;
   float x=q.x,h=q.y+.143,a=abs(h);
   float phase=n==40?-.85:n==42?.22:n==50?-.25:1.;
   vec3 tint=n==36?vec3(.94,.47,.29):n==40?vec3(.57,.4,1.):n==42?vec3(1.,.67,.43):n==46?vec3(.35,.91,.92):vec3(.68,.75,1.);
   vec2 center=vec2(phase*(.125+w*.195),n==50?.34:n==46?.26:n==40?.48:.225);
   vec2 u=vec2(x,lake?a:h);
   float rough=0.;
   if(lake&&h<0.){
     rough=noise(vec2(24.*x,380.*h+t*1.8))-.5;
     u+=vec2(.34,.063)*rough*(.22+2.*a);
   }
   vec2 v=u-center; float r=length(v), b=n==46?.126:n==50?.075:.097;
   float clouds=fbm(u*vec2(4.,12.)+k*.4);
   c+=mix(vec3(.02,.025,.085),tint,exp(-abs(u.y)*5.))*(.36+.7*clouds);
   c+=tint*(.32*exp(-abs(r-b)*9.)+.52*glow(r-b,.012));
   vec3 disk=n==46?vec3(.011,.026,.067):mix(tint,vec3(1.),.66+.21*clouds);
   if(n==50)disk*=.64+.53*fbm(119.*v);
   c=mix(c,disk,1.-smoothstep(b,b+.0016,r));
   for(int i=0;i<5;i++){
     float j=float(i), d=1.+j*3.2;
     float ridge=.11-j*(lake?.029:.119)+(.15+.014*j)*sin(2.6*x+.64*j+float(n)+k*.13);
     ridge+=(n==36?.055:.12)*noise(vec2(x*d+k*.13,j+14.));
     if(n!=36)ridge+=.036*noise(vec2(x*39.,j));
     if(lake)ridge=max(.0,ridge*.61-.021);
     float y=u.y-ridge;
     vec3 land=mix(vec3(.013,.021,.057),tint,exp(-.65*j)*(.31-.13*sin(3.*x+j)));
     c=mix(c,land+tint*.29*exp(-abs(y)*62.),1.-smoothstep(-.002,.001,y));
   }
   if(lake&&h<0.)c=c*(.37+rough*.36)+tint*.38*glow(v.x,.066+a*.11)*smoothstep(.20,.45,rough);
   if(n==40||n==50)c+=ice*.34*glow(q.y-.29+.26*q.x,.0008)*glow(x-.38+mod(k*.49,3.),.14);
 }else if(n==37||n==39||n==47||n==48){
   q=rot(n==37?-.39:n==39?.09:n==47?.57:-.77)*q;
   for(int i=0;i<5;i++){
     float j=float(i),z=q.x*(n==39?4.7:2.6)+k+j*.58;
     float d=q.y-.19*sin(z)-.082*sin(z*1.73-k*.5)-j*.065+.13;
     vec3 hue=n==37?mix(rose,gold,.5+.5*cos(z)):n==47?mix(ice,vec3(.2,.14,.95),.54+.43*sin(z)):n==48?mix(gold,vec3(.99,.88,.48),.24*j):.55+.45*cos(j+.85*z+vec3(1.,3.,5.));
     float mesh=pow(.5+.5*cos(480.*d+9.*cos(z)),12.);
     float f=n==48?.16+.84*mesh:n==47?.5+.29*noise(vec2(z*130.,k)):n==37?.54:.06+.9*mesh;
     c+=hue*(glow(d,.092)*(.20+.8*f)*(.47+.38*cos(z))+.38*glow(d,.0016));
   }
 }else if(n==38||n==44){
   vec2 u=q*2.35; if(n==44)u=abs(rot(.68)*u);
   vec2 warp=vec2(fbm(u+k*.38),fbm(u-3.1-k*.19));
   float r=fbm(1.7*u+warp*3.4+k*.34);
   vec3 ink=n==38?mix(ice,vec3(.16,.18,.61),warp.y):mix(rose,vec3(.67,.31,1.),warp.x);
   float seam=n==44?abs(fract(r*7.)-.5):abs(r-.55)*1.8;
   c+=ink*(r*r*1.53+glow(seam,.034)*.41)+vec3(.76,.71,.67)*glow(seam,.008)*.35;
 }else if(n==41){
   q=rot(.36)*q;
   for(int i=0;i<11;i++){
     float j=float(i),y=q.y+sqrt(max(.0,1.15-q.x*q.x))-.77+.045*j-.026*sin(4.*q.x+j+k);
     float d=y-.34;
     c+=mix(vec3(.2,.35,.85),ice,.5+.5*cos(j+k+q.x*4.))*(glow(d,.0023)+glow(d,.031)*(.20+.17*cos(j*.4+k)));
   }
 }else if(n==43){
   vec2 u=rot(-.26)*q;
   for(int i=0;i<3;i++){
     float j=float(i),x=u.x*(27.+j*18.);
     float seed=hash(vec2(floor(x),j)),y=fract(u.y*.75+k*(.8+seed)+seed*8.);
     c+=mix(ice,vec3(.17,.18,1.),seed)*glow(fract(x)-.5,.063+.029*j)*exp(-y*(3.+7.*seed))*(.8+seed)+ice*.027*exp(-abs(u.x+.4*sin(k+j)));
   }
 }else if(n==45){
   q*=mix(1.58,1.,w);
   for(int i=0;i<6;i++){
     float j=float(i);vec2 u=rot(k*.2+j*.45)*q;
     u.y*=1.+.45*j;
     float r=length(u)-.284-.072*j;
     vec3 light=mix(vec3(.08,.58,.84),vec3(.92,.44,.69),j*.20);
     c+=light*(glow(r,.0025)+.22*glow(r,.033))*(.62+.52*sin(atan(u.y,u.x)+k+j));
   }
 }else{
   vec2 u=q-vec2(.16*w,0.); float r=length(u);
   float R=.246+.012*sin(k); vec2 l=vec2(cos(k*.8),sin(k*.8));
   float spec=pow(max(0.,dot(u/max(.0001,r),l)),12.);
   c+=vec3(.6,.69,.8)*exp(-abs(r-R)*10.)*(.25+spec*.76);
   if(r<R)c=vec3(.003,.007,.013)+ice*.35*pow(r/R,8.)*(1.-spec);
   c+=mix(ice,vec3(1.),spec)*glow(r-R,.0023)*(1.+2.*spec);
   c+=vec3(1.)*glow(u.y-R*l.y,.0015)*glow(u.x-R*l.x,.22);
 }
 return c;
}
vec3 continuum(vec2 p,float t,int n){
 if(n>35)return mirage24(p,t,n);
 if(n>20)return aurora19(p,t,n);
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
// Lumen optics
// Lumen. Five families with six individually composed light studies.
// Lumen RC. All distances in viewport heights, layers ordered back to front.
vec3 prismRC(vec2 p,float timeSec,int n) {
 float v=float((n-93)%3), t=timeSec*.095;
 vec2 q=p+cursor*.014;
 vec3 ice=vec3(.39,.73,1.),mag=vec3(1.,.34,.54),a=ice,b=vec3(.39,.18,.89);
 if(n<96){
   if(n==94){a=mag;b=vec3(.96,.54,.35);}
   if(n==95){a=vec3(.23,1.,.84);b=vec3(.24,.57,1.);}
   q=rot(.27-.31*v)*q;
   vec3 c=.018*a+.019*b;
   for(int i=0;i<6;i++){
     float j=float(i),angle=.68+v*.78+.11*j+sin(t+j*.3)*.035;
     vec2 u=rot(angle)*(q-vec2(.13*(j-2.5),-.11+.02*j));
     float d=length(u*vec2(.62,1.22))-.35-.026*j;
     float f=.5+.5*cos(atan(u.y,u.x)*3.+t-j*.5);
     vec3 k=mix(a,b,f);
     vec3 foil=k*(.045+.36*f*glow(d,.125))+.32*b*glow(d+.003,.014);
     c+=.11*k*glow(d,.046);
     c=mix(c,c*.38+foil,smoothstep(-.001,.001,-d));
     c+=k*(.35+.77*f)*glow(d,.00165)+vec3(.9,.95,1.)*pow(f,7.)*glow(d,.005);
     c+=.12*a*glow(d-.012,.001);
   }
   return c;
 }
 if(n<99){
   a=v<.5?vec3(.44,.55,.91):v<1.5?vec3(.15,.83,.68):vec3(1.,.52,.23);
   b=v<.5?vec3(.62,.47,.86):v<1.5?vec3(.19,.42,.66):vec3(.64,.22,.35);
   vec2 sun=vec2(.34-.33*v,.13+v*.06);
   float r=length(sun-q);
   vec3 c=.006+.12*b+.27*a*glow(q.y-.01,.25)+a*.45*glow(r,.154);
   c+=.53*vec3(1.,.86,.8)*(1.-smoothstep(.056,.057,r))+.33*stars(q,47.);
   for(int i=0;i<8;i++){
     float j=float(i),x=q.x+.3*j+v*1.6;
     float h=.123-.077*j+.111*sin(3.*x-.37*j+t*.4)+.065*sin(6.7*x-.75*j-t*.21);
     h+=.026*(noise(vec2(x*19.,j+v))-.45)*(1.-j/8.);
     float d=q.y-h;
     vec3 k=mix(a,b,j*.125);
     vec3 face=k*(.035+.22*glow(d,.085)+.22*glow(d,.011))*(.23+.82*glow(q.x-sun.x,.37));
     face+=k*.075*glow(d,.087)*pow(.5+.5*cos(565.*d),6.);
     c=mix(c,face+(7.-j)*k*.019,smoothstep(-.001,.001,-d));
     c+=.32*k*glow(d,.002)*glow(q.x-sun.x,.41);
   }
   return c;
 }
 if(n<102){
   a=v<.5?vec3(.66,.59,1.):v<1.5?vec3(1.,.48,.21):vec3(.37,.74,1.);
   q=rot(-.22+v*.25)*q;
   vec3 c=.012*a+a*.092*fbm(4.*q+t*.11)+stars(q,34.)+.52*stars(q,91.);
   vec2 u=q-vec2(.26*(1.-v),-.60);
   float d=length(u)-.671, x=q.x-.45*(v-1.);
   c+=a*(.11*glow(d,.24)+.34*glow(d,.034));
   vec2 moon=q-vec2(.42*(1.-v),.21);
   float m=length(moon)-.084;
   c=mix(c,.067*a+.38*a*glow(m,.015),1.-smoothstep(-.001,.001,m));
   if(n==100)c+=a*.9*glow(length(q-vec2(-.21,.17)),.052);
   if(n==101)c+=.55*a*glow(length(moon*vec2(.52,2.4))-.081,.001)*step(0.,max(m,-moon.y));
   float spark=glow(x,.085);
   c=mix(c,.017*a+.18*a*glow(d,.038)*fbm(u*25.),1.-smoothstep(-.001,.001,d));
   c+=a*(.59+spark)*glow(d,.006)+vec3(1.)*glow(d,.0018)+spark*glow(d,.057)*1.6;
   return c;
 }
 a=v<.5?vec3(.71,.81,1.):v<1.5?vec3(.71,.28,1.):vec3(.26,.46,1.);
 b=v<.5?vec3(.38,.47,.68):v<1.5?mag:vec3(.45,.22,.93);
 vec3 c=.017*a;
 for(int i=0;i<5;i++){
   float j=float(i);
   vec2 u=rot(.25*v+j*.24-.64)*q;
   float x=u.x*4.+t+j*.72;
   float h=u.y+.16*cos(x)+.14*sin(u.x*2.-t)-.071*(j-2.);
   float f=.5+.5*sin(x-1.42);
   vec3 shade=mix(a,b,f);
   float w=.017+.091*f;
   c+=shade*(.31*glow(h,w)+.065*glow(h,.31));
   c+=shade*.26*glow(h,w)*pow(.5+.5*cos(h*652.),4.);
   c=mix(c,.12*b+.34*c,smoothstep(-.002,.002,-h));
   c+=a*(.26+.54*f)*glow(h,.003);
 }
 return c;
}
vec3 lumen(vec2 p,float t,int n) {
 if(n>=93)return prismRC(p,t,n);
 int i=n-63, group=i/6;
 float v=float(i%6), a=v*2.39, h=t*.082;
 vec3 pigments[30]=vec3[30](vec3(0.561,0.839,1.000),
 vec3(0.412,0.624,1.000),
 vec3(0.471,1.000,0.882),
 vec3(1.000,0.580,0.808),
 vec3(1.000,0.714,0.325),
 vec3(0.725,0.584,1.000),
 vec3(0.714,0.796,1.000),
 vec3(0.976,0.745,0.439),
 vec3(0.494,0.667,1.000),
 vec3(0.918,0.894,1.000),
 vec3(1.000,0.525,0.408),
 vec3(0.545,0.957,0.839),
 vec3(0.514,0.776,1.000),
 vec3(0.447,0.890,0.871),
 vec3(1.000,0.580,0.525),
 vec3(0.686,0.643,1.000),
 vec3(1.000,0.784,0.525),
 vec3(0.922,0.494,0.690),
 vec3(0.525,0.671,1.000),
 vec3(1.000,0.816,0.616),
 vec3(0.588,0.922,1.000),
 vec3(0.545,0.875,0.710),
 vec3(0.804,0.627,1.000),
 vec3(0.969,0.624,0.514),
 vec3(0.792,0.863,1.000),
 vec3(0.408,0.976,0.859),
 vec3(0.580,0.596,1.000),
 vec3(1.000,0.686,0.443),
 vec3(0.412,0.796,1.000),
 vec3(0.929,0.549,0.776));
 vec3 light=pigments[i],body=light*light*light;
 vec3 counter= mix(light.brg,vec3(.37,.45,1.),.24);
 float aspect=min(1.,size.x/size.y*.68);
 vec2 q=p+cursor*.042;
 vec3 c=vec3(.009,.016,.042)+body*.044;
 if(group==0){
   // Folded, dispersive optic ribbons. Tilt the normal across each caustic.
   q=rot(.29*sin(a+.32)+.06*cos(h))*(q+vec2(.07*cos(a),.04*sin(h)));
   float u=q.x;
   for(int k=0;k<4;k++){
      float j=float(k);
      float y=.26*sin(3.75*u+a+h*.37+.64*j)+.087*cos(6.7*u-.43*j+h)+.07*(j-1.6);
      float d=q.y-y, f=smoothstep(-.004,.003,d);
      float z=sin(4.5*u-.93*j+h);
      vec3 ink=mix(body*.86,counter*.95,.5+.48*z);
      c*=1.-.56*f;
      c+=ink*(.38*glow(d,.127)+.43*glow(d-.019,.048)*f);
      c+=light*(.67+.33*z)*glow(d-.005,.009)+vec3(.9,1.,1.)*glow(d,.00145);
      c+=counter*.48*glow(d+.0035,.0017);
      c+=light*.27*glow(d-.052-.026*z,.004)*(.5+.5*cos(u*7.+j+h));
   }
   c*=.81+.19*smoothstep(.04,.44,abs(q.x));
 }else if(group==1){
   // Planet limb with displaced bands, scattering, eclipses and inclined rings.
   vec2 b=rot(.46*cos(a)+.11)*(q-vec2(.37*aspect*cos(a+.2),.185*sin(a)-.085));
   float r=length(b),R=.255+.094*cos(1.2*a);
   if(i==10||i==11){b=q-vec2(.16*sin(a),-1.14);R=1.09;r=length(b);}
   vec2 dir=vec2(sin(a+.52),cos(a+.52));
   float phase=max(.0,dot(b/max(.0001,r),dir));
   c=sky17(p,t)+body*(.17+.59*phase)*glow(r-R,.076)+.053*light*fbm(4.*q+v);
   vec2 ring=vec2(b.x,b.y*4.3);float arc=length(ring)/R;
   vec3 dust=light*(.11+.48*noise(vec2(arc*280.,v)))*smoothstep(1.12,1.19,arc)*(1.-smoothstep(1.94,2.,arc))*(.4+.6*smoothstep(.006,.021,abs(arc-1.63)));
   if((i==7||i==8)&&b.y>=0.)c+=dust;
   if(r<R) {
     vec3 normal=vec3(b/R,sqrt(max(0.,1.-r*r/(R*R))));
     float mu=max(0.,dot(normal,normalize(vec3(dir,i==6?-.78:-.32+.36*sin(a)))));
     float storms=noise(normal.xy*14.+h*.6);
     float cloud=fbm(normal.xy*vec2(4.,i==8?37.:7.)+normal.z*2.+v*4.+storms*.27+vec2(h*.18,0.));
     c=vec3(.006,.009,.023)+mix(body*.1,light,cloud*cloud*1.65)*mu;
     if(i==10||i==11)c+=light*.38*pow(noise(b*140.),10.)*cloud*(1.-mu);
   }
   if((i==7||i==8)&&b.y<0.)c+=dust;
   c+=light*(.1+.94*phase)*(glow(r-R,.0045)+.52*glow(r-R,.016));
   float beacon=length(b-dir*R);
   c+=vec3(.83,.9,1.)*glow(beacon,.024)*1.62+light*.53*glow(b.y-dir.y*R,.002)*glow(b.x-dir.x*R,.22);
 }else if(group==2){
   float sea=-.174+.03*cos(a);
   float depth=max(sea-q.y,0.);
   float rip=noise(q*vec2(12.,370.)+vec2(h,h*4.))-.5;
   q.y+=2.*depth+rip*depth*.21;
   float x=q.x-.48*cos(a)*aspect;
   float sun=length(vec2(x,q.y-.105-.063*cos(a)));
   c+=light*(.42+.37*fbm(q*vec2(2.,7.)+a+h*.28))*exp(-abs(q.y+.014)*3.9);
   c+=counter*.18*glow(q.y-.16,.19)+light*.44*glow(sun,.115);
   c=mix(c,vec3(1.,.98,.93),1.-smoothstep(.043+.016*cos(a),.045+.016*cos(a),sun));
   for(int k=0;k<5;k++) {
     float j=float(k),xx=q.x+.013*cursor.x*j+j*72.3+v*18.;
     float ridge=.025-.046*j+.085*sin(xx*5.)+.245*(fbm(vec2(3.7*xx,j))-.5)+.023*noise(vec2(49.*xx,j));
     float fog=exp(-j*.62);
     c=mix(c,vec3(.012,.019,.045)+light*fog*(.44+.22*glow(q.y-ridge,.072))+.12*light*glow(q.y-sea,.05),1.-smoothstep(-.001,.001,q.y-ridge));
   }
   if(depth>0.)c=c*.68+light*(.03+.25*rip*glow(x,.36)+glow(x,.074)*pow(.51+rip,3.));
   c+=light*.29*glow(q.y-sea,.038);
 }else if(group==3){
   // Brushed mineral surfaces with a narrow interference edge.
   vec2 z=rot(a*.37+.4)*(q-vec2(.11,-.03));
   float r=length(z),phi=atan(z.y,z.x);
   float f=r+.094*cos((3.+mod(v,4.))*phi-4.*r+h)*smoothstep(.0,.44,r)+.028*sin(phi*6.+4.*r-h);
   c+=body*.2*exp(-r*1.73);
   for(int j=0;j<5;j++){
     float b=float(j),m=sin(phi*2.+b*.8+h);
     float d=f-.17-b*.139-.037*m;
     c=mix(c,body*.065+counter*.018,smoothstep(-.003,.003,d)*.78);
     c+=mix(body,light,.5+m*.5)*(.45+.42*m)*glow(d-.022,.049);
     c+=vec3(.9,.95,1.)*(.54+.46*sin(phi*4.+b+h))*glow(d,.003);
     c+=light*.20*glow(d+.016,.008);
   }
 }else{
   vec2 z=rot(.52*cos(a))*q;
   for(int k=0;k<3;k++){
     float j=float(k),x=z.x+.12*j;
     float f=z.y-.24*sin(4.*x+a+.74*j+h)-.074*cos(x*8.-h*.78)+.13*(j-1.);
     float span=.02+.195*(.5+.5*sin(x*5.+j-h));
     float phase=f/span*66.+1.8*cos(7.*x+h);
     float thin=(.55+.45*cos(phase))*smoothstep(.04,.136,span);
     vec3 tint=mix(body,counter,smoothstep(-.47,.53,x+j*.16));
     c+=tint*(.22+.46*thin*thin)*exp(-abs(f/span)*.84);
     c+=light*(.47*glow(f,.01)+.27*glow(abs(f)-span,.005));
   }
   c+=sky17(p,t)*.45;
 }
 return c;
}
// Glide • twelve procedural prints. All widths are in viewport heights.
vec3 glide(vec2 p,float t,int n) {
 float v=float((n-51)%3), slow=t*.085;
 vec2 q=rot(.36*v-.31)*p+cursor*.02;
 vec3 ice=vec3(.46,.79,1.),gold=vec3(1.,.59,.31),pink=vec3(.94,.40,.65);
 vec3 a=v<.5?ice:v<1.5?vec3(1.,.84,.71):vec3(.23,.48,1.);
 vec3 c=vec3(.008,.015,.04);
 if(n<54){
   // Contours of a hollow, lightly rippled lens reflecting a strip light.
   q=rot(v*.43-.31)*q;
   vec2 h=q+vec2(.11-.14*v,.04);
   float angle=atan(h.y,h.x);
   float r=length(h*vec2(.79,1.12))-.394+.095*sin(angle*2.+slow)+.044*cos(angle*3.-slow);
   float f=clamp(r/.124,-1.,1.);
   float bent=asin(f);
   float phi=bent*1.25+angle+.52*sin(3.*angle-slow);
   float spec=pow(abs(cos(phi)),14.);
   vec3 tint=mix(a,v<.5?vec3(.57,.48,.96):ice,.5+.5*cos(angle+slow));
   c+=.16*a*exp(-length(q+vec2(.33,.31))*3.)+.09*tint*glow(r,.21);
   vec3 lens=tint*(.045+.31*pow(.5+.5*sin(phi*2.),3.)+.52*spec);
   lens+=vec3(.82,.93,1.)*pow(abs(cos(phi+.23)),60.)*.8;
   lens+=tint*.34*pow(.5+.5*sin(bent*12.+angle*4.-slow),6.);
   c=mix(c,lens,1.-smoothstep(.119,.124,abs(r)));
   c+=tint*(glow(abs(r)-.122,.002)+.21*glow(abs(r)-.122,.011));
   c+=.52*glow(abs(r)-.117,.00085);
 }else if(n<57){
   c=sky17(p,t*.15)*1.6;
   float R=v<.5?.443:v<1.5?.212:.74;
   vec2 h=q-(v<.5?vec2(.25,-.25):v<1.5?vec2(-.21,.06):vec2(.13,-.77));
   float r=length(h)-R;
   vec2 s=vec2(cos(1.95+.13*sin(slow)),sin(1.95+.13*sin(slow)))*R;
   float d=length(h-s);
   a=v<.5?gold:v<1.5?ice:vec3(.89,.88,1.);
   c+=a*.098*pow(fbm(q*3.1+slow*.15),2.)+.42*a*glow(r,.042)*glow(d,.3);
   c=mix(c,vec3(.004,.006,.014)+a*.055*noise(49.*h)*glow(r,.037),1.-smoothstep(-.002,0.,r));
   c+=a*(.21+glow(d,.23)*2.)*glow(r,.0025)+a*(glow(d,.045)+glow(d,.009));
   c+=.68*glow(h.y-s.y,.0015)*glow(d,.14);
   if(n==55){
      float ring=length(h*vec2(.67,2.52));
      if(h.y<0. || r>0.) c+=ice*(.5*glow(ring-.287,.002)+.21*glow(ring-.299,.012))*(.5+.5*sin(ring*640.));
   }
 }else if(n<60){
   a=v<.5?gold:v<1.5?pink:ice;
   q=rot(-.62)*q;
   for(int i=0;i<6;i++){
     float j=float(i);
     float k=q.y+.40-.157*j+.16*sin(q.x*4.+j*.61+slow)+.10*sin(q.x*2.-slow+j*.55);
     float f=.5+.5*sin(q.x*4.+j*1.39+slow);
     vec3 face=mix(.28*a,a,j*.11+.27*f)*(.14+.8*glow(k,.065)+.13*glow(k+.01,.013));
     face+=vec3(.9,.94,1.)*(.25+.62*f)*glow(k,.004+.009*f);
     c=mix(c,face*(.12+.88*f),smoothstep(-.002,.002,-k));
   }
 }else{
   a=v<.5?vec3(.16,.88,.84):v<1.5?vec3(.33,1.,.57):vec3(.63,.37,1.);
   c=sky17(p,t*.2)*1.5;
   for(int i=0;i<3;i++){
     float j=float(i),x=q.x+.115*j;
     float f=x+.16*sin(4.*x+slow+.8*j)+slow*.19;
     float h=q.y+.23-.09*j-.115*sin(f*6.+slow+j)-.033*noise(vec2(x*19.,slow));
     float rays=.4+.6*noise(vec2(f*124.+h*3.,slow));
     vec3 hue=mix(a,vec3(.28,.28,.96),smoothstep(0.,.26,h));
     c+=hue*glow(h-.024,.124)*smoothstep(-.018,.06,h)*rays*(.72+.26*cos(f*21.+slow));
     c+=a*.22*glow(h,.018)*rays;
   }
 }
 return c;
}
void main(){
 vec2 uv=(gl_FragCoord.xy-size*.5)/size.y;
 vec3 c=scene>=63?lumen(uv,time,scene):scene>=51?glide(uv,time,scene):continuum(uv,time,scene);
 c*=1.-.42*smoothstep(.22,1.08,length(uv));
 c+=.013*(hash(gl_FragCoord.xy)-.5);
 color=vec4(c,1.);
}`;

// Run shader compilation away from the address field. Each client owns at most
// one pending frame. Drop stale results after switching, pausing or resizing.
function workerMain() {
  const c = new OffscreenCanvas(1,1);
  const gl = c.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"low-power"});
  if(!gl) { self.postMessage(null);return; }
  let frag="", optics="", vert="", active=0;
  let size:WebGLUniformLocation|null,time:WebGLUniformLocation|null,cursor:WebGLUniformLocation|null;
  const cache=new Map<number,WebGLProgram>();
  self.onmessage=({data})=>{
    if(data.source){
      // Only parse the functions used by this family. Older and Lumen scenes
      // share the noise helpers but not the planet or glass programs.
      const raw:string=data.source;
      const start=raw.indexOf("// Lumen optics"), end=raw.indexOf("// Glide •");
      const main=raw.lastIndexOf("void main()");
      const dispatch="scene>=63?lumen(uv,time,scene):";
      frag=(raw.slice(0,start)+raw.slice(end)).replace(dispatch,"");
      optics=raw.slice(0,raw.indexOf("vec3 dusk("))+raw.slice(start,end)
        +raw.slice(main).replace(/vec3 c=scene>=63[^;]+;/,"vec3 c=lumen(uv,time,scene);");
      vert=data.vertex;
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
      return;
    }
    if(data.map){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,data.map);
      data.map.close();return;
    }
    const {w,h,id,t,x,y}=data;
    if(!frag || !Number.isInteger(id) || id<1 || id>104 || gl.isContextLost()){self.postMessage(null);return}
    if(active!==id){
      let program=cache.get(id);
      if(!program){
        // Feed the driver a constant so it can discard the other scene paths.
        const specialized=(id>=63?optics:frag).replace("uniform int scene;", "const int scene = "+id+";");
        program=gl.createProgram()!;
        for(const [type,body] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,specialized]] as const){
          const shader=gl.createShader(type)!;
          gl.shaderSource(shader,body);
          gl.compileShader(shader);
          gl.attachShader(program,shader);
          gl.deleteShader(shader);
        }
        gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
          console.warn(gl.getProgramInfoLog(program));
          gl.deleteProgram(program);self.postMessage(null);return;
        }
        if(cache.size>=3){
          const oldest=cache.keys().next().value!;
          gl.deleteProgram(cache.get(oldest)!);cache.delete(oldest);
        }
      }
      cache.delete(id);cache.set(id,program);
      gl.useProgram(program);
      active=id;
      size=gl.getUniformLocation(program,"size");time=gl.getUniformLocation(program,"time");cursor=gl.getUniformLocation(program,"cursor");
    }
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;gl.viewport(0,0,w,h)}
    gl.uniform2f(size,w,h);
    gl.uniform1f(time,t);gl.uniform2f(cursor,x,y);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const bitmap=c.transferToImageBitmap();
    self.postMessage(bitmap,{transfer:[bitmap]});
  };
}
function renderer(){
  if(!window.Worker||!window.OffscreenCanvas)return;
  const url=URL.createObjectURL(new Blob(["("+workerMain.toString()+")()"],{type:"text/javascript"}));
  let worker:Worker;
  try {worker=new Worker(url)} catch{return} finally {URL.revokeObjectURL(url)}
  let done:((frame:ImageBitmap)=>void)|undefined;
  let dead=false,loading=false,loaded=false;
  function dispose(){
    dead=true;
    done=undefined;
    worker.terminate()
  }
  worker.onerror=dispose;
  worker.onmessage=({data})=>{
    const receive=done;done=undefined;
    if(!data){dispose();return}
    try{receive?.(data)}finally{data.close()}
  }
  worker.postMessage({source,vertex});
  return {
    paint(ctx:CanvasRenderingContext2D,id:number,t:number,x:number,y:number,receive:(frame:ImageBitmap)=>void){
      if(dead||done)return;
      if(id===23 && !loaded){
        if(!loading){
          loading=true;
          const im=new Image();
          im.src=location.hostname==="vanta.shell" || location.protocol==="vanta:" ? "orbit/9" : "flight/texture9.jpg";
          im.decode().then(()=>createImageBitmap(im)).then(map=>{
            if(dead){map.close();return}
            worker.postMessage({map},[map]);loaded=true;
          }).catch(()=>{});
        }
        return;
      }
      done=receive;
      worker.postMessage({w:ctx.canvas.width,h:ctx.canvas.height,id,t,x,y});
    },get failed(){return dead},dispose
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
  // Static thumbnails and paused scenes do not own a GPU worker.
  let device: ReturnType<typeof renderer>;
  let generation = 0, liveFrame = false, posterDrawn = false;
  let raf = 0,
    deadline = 0,
    t = 3.2,
    last = 0,
    x = 0,
    y = 0,
    dx = 0,
    dy = 0;
  // Static artwork is shipped in the app as well as on the preview site.
  const poster = new Image();
  function paint() {
    if (device && !stopped && visible && !document.hidden) {
      const current=generation, at=t;
      device.paint(ctx,id,t,x,y,frame=>{
        if(current!==generation||frame.width!==c.width||frame.height!==c.height)return;
        ctx.drawImage(frame,0,0);
        liveFrame=true;
        overlay?.(at);
      });
      if (liveFrame)return;
    }
    if (posterDrawn) return;
    if (poster.naturalWidth) {
      posterDrawn = true;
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
    liveFrame=false;posterDrawn=false;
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
    if(device?.failed){pause(true);return;}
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
    generation++;
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", pointer);
    if (value || small) {
      if (device) {
        device = undefined;
        if (--clients === 0) cleanup = window.setTimeout(() => {
          if (clients) return;
          shared?.dispose();
          shared = undefined;
        }, 1200);
      }
      return;
    }
    if (!device) {
      clearTimeout(cleanup);
      device = shared ?? (shared = renderer());
      if (!device) return;
      clients++;
    }
    last = performance.now();
    deadline = 0;
    if (follow) window.addEventListener("pointermove", pointer);
    raf = requestAnimationFrame(tick);
  }
  let stopped = paused, visible = true;
  function loadPoster() {
    poster.onload = () => {if(!liveFrame)paint()};
    poster.src = "continuum/scene" + id + ".webp";
  }
  if (!small) {loadPoster();resize()}
  const observer = new ResizeObserver(resize);
  if (!small) observer.observe(c);

  const refresh = () => pause(stopped || !visible || document.hidden);
  const visibility = new IntersectionObserver(
    ([entry]) => {
      if (small) {
        if (entry.isIntersecting) {
          loadPoster();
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
      if (stopped === value) return;
      stopped = value;
      refresh();
    },
    dispose() {
      pause(true);
      document.removeEventListener("visibilitychange", refresh);
      poster.onload = null;
      observer.disconnect();
      visibility.disconnect();
    },
  };
}
