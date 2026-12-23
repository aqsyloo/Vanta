precision highp float;
uniform vec2 center;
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
 if(body==0){
   float r=length(d),delta=r-1.;
   float up=sat(d.y*.9+.1);
   float a=length(d-vec2(-.155,.988));
   float halo=exp(-abs(delta)*7.)*.23+exp(-abs(delta)*65.)*.45+exp(-abs(delta)*230.)*.6;
   vec3 glow=vec3(.39,.63,1.)*halo*(.08+pow(up,3.)*1.35);
   glow+=vec3(1.,.82,.63)*exp(-a*62.)*1.9+vec3(.73,.58,.62)*exp(-a*12.)*.34+vec3(.74,.82,1.)*exp(-abs(d.y-.988)*700.)*exp(-abs(d.x+.155)*7.)*.56;
   glow+=vec3(.17,.13,.23)*exp(-abs(delta)*8.)*(1.-abs(d.x));
   float col=luma(glow),alpha=sat(max(max(glow.r,glow.g),glow.b));
   if(r<=1.){
     float z=sqrt(max(0.,1.-r*r));
     vec2 uv=vec2(atan(d.x,d.y)*.67+.65+clock*.001,asin(z)*.62+.23);
     float n=at(uv).r;
     col=.014+.23*(n+.2)*pow(1.-z,4.4)+luma(glow)*exp(-abs(delta)*65.);
     col+=smoothstep(.952,1.,hsh(floor(uv*vec2(2600.,1500.))))*smoothstep(.5,.8,n)*.32;
     alpha=1.;
   }
   gl_FragColor=vec4(vec3(min(1.,col)),alpha)*opacity;return;
 }
 bool saturn=body==3,earth=body==4,rock=body==2||body==5,ice=body==7;
 float tilt=body==1?.36:body==2?-.31:saturn?.37:earth?-.265:ice?1.02:.12;
 mat2 rot=rotate(tilt);
 vec2 p=rot*d;
 float squash=saturn?.915:ice?.98:body==1?.985:1.;
 vec2 uvDisc=p/vec2(1.,squash);
 float r=length(uvDisc);
 if(r>1.17&&!saturn&&!ice)discard;
 float incl=saturn?.33:ice?.25:earth?.14:body==1?.18:.08;
 float si=sin(incl),co=cos(incl);
 vec3 pole=vec3(0.,co,si);
 vec3 sun=normalize(vec3(rot*vec2(mod(float(body),2.)<.5?.86:-.86,earth?.27:.52),earth?.11:body==5?.18:saturn?.58:.39));
 float z=sqrt(max(0.,1.-r*r));
 vec3 pt=vec3(p,z);
 vec3 norm=normalize(vec3(uvDisc.x,uvDisc.y/squash,z));
 vec3 local=vec3(uvDisc.x,co*uvDisc.y+si*z,co*z-si*uvDisc.y);
 float nd=dot(norm,sun),incidence=max(nd,0.);
 float lit=smoothstep(-.17,.23,nd);
 float coverage=1.-smoothstep(1.-px*.65,1.+px*.65,r);
 float alpha=coverage;
 vec3 rgb=vec3(0.);
 vec3 air=body==1?vec3(.27,.58,1.):body==2?vec3(.92,.44,.22):saturn?vec3(1.,.82,.57):earth?vec3(.18,.49,1.):body==6?vec3(1.,.79,.43):vec3(.44,.9,1.);
 float atmosphere=body==5?0.:earth?.9:body==2?.31:saturn?.24:.57;
 if(r<=1.+px){
   float lon=body==1?.595:body==2?.414:earth?.752:body==5?.66:body==6?.64:.42;
   vec2 uv=coord(local,lon+clock*(body==6?-.0017:ice?-.0021:rock?.0019:.003));
   vec3 base=texture2D(surfaceMap,uv).rgb;
   float gloss=0.;
   vec3 night=vec3(0.);
   if(rock){
     vec2 stepUV=vec2(.00049,.00098);
     float h=luma(base);
     vec2 slope=h-vec2(luma(texture2D(surfaceMap,uv+vec2(stepUV.x,0.)).rgb),luma(texture2D(surfaceMap,uv+vec2(0.,stepUV.y)).rgb));
     incidence=clamp(nd+dot(slope,sun.xy)*1.15*smoothstep(-.07,.23,nd),0.,1.);
     if(body==2)base=mix(base,vec3(h),.21)*vec3(1.09,1.14,1.15);
     else base=mix(base,vec3(h),.42)*vec3(1.12,1.1,1.08);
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
     night=max(vec3(0.),towns-vec3(.046,.053,.106))*vec3(2.1,1.55,1.08)*(1.-cloud*.73)*(1.-smoothstep(-.32,.02,nd));
   }
   if(body==1){
     base*=vec3(.85,1.16,1.18);
     float band=at(vec2(uv.x*2.,uv.y*2.8)).b;
     base*=.91+.165*band;
     float cloudTop=at(vec2(uv.x*2.,uv.y*2.85+band*.062+at(uv*2.).g*.026)).g;
     float streak=smoothstep(.55,.875,cloudTop)*smoothstep(.45,.88,band);
     base+=vec3(.18,.22,.27)*streak;
   }
   if(body==6)base=mix(base,vec3(luma(base)),.17);
   if(ice){
     float band=at(vec2(uv.x*2.,uv.y*2.7)).b;
     base*=vec3(.75,.955,1.)*(.96+.076*band);
   }
   if(saturn){
     float t=-dot(pt,pole)/max(.001,dot(sun,pole));
     float shadow=belt(length(pt+t*sun)).a*smoothstep(.0,.012,t);
     base*=1.-shadow*.64;
   }
   float diff=pow(incidence,.57);
   float rim=1.-z;
   rgb=base*(.035+1.055*diff)+night+vec3(1.,.93,.77)*gloss;
   rgb+=air*atmosphere*(.11*rim*rim+.64*pow(rim,5.))*(.04+lit);
   if(earth)rgb+=vec3(1.,.33,.06)*exp(-abs(nd)*15.)*rim*.22;
   rgb*=coverage;
 }
 float haze=atmosphere*(.04+.96*lit)*exp(-max(0.,r-1.)*82.)*(1.-coverage);
 rgb+=air*haze*.8;alpha+=haze*.8;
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
     float amount=ring.a*(ringZ>0.?1.:1.-coverage);
     vec3 grains=ring.rgb*(.92+.06*cos(q*202.)*smoothstep(110.,330.,radius))*(1.-shadow*.91)*1.12;
     rgb=mix(rgb,grains,amount);
     alpha+=amount*(1.-alpha);
   }
 }
 gl_FragColor=vec4(min(rgb,vec3(alpha)),alpha)*opacity;
}
