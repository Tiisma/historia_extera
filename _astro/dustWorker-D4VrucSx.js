(function(){let e=4.5;function t(e,t,n){let r=t-e;return r<-1||r>4.5/2?t:e+n*Math.min(2,Math.max(.25,1+.6*r))}let n=11e3,r=1e6,i=.042,a=.35,o=2.6-a*16.5,s=e=>.07*e**-1.5,c=e=>e-2*Math.PI*Math.round(e/(2*Math.PI)),l=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function u(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let e=Math.imul(t^t>>>15,1|t);return e^=e+Math.imul(e^e>>>7,61|e),((e^e>>>14)>>>0)/2**32}}function d({home:e,neighbours:t}){let n=[e,...t],r=n.map(e=>Math.log(e.semiMajorAxisAu)),i=Math.min(...r),a=Math.max(...r),o=Math.max(a-i,.5),c=u(Math.round(e.semiMajorAxisAu*1e6+e.massEarth*1e3));return n.map((e,t)=>{let n=.24+.64*((r[t]-i+(o-(a-i))/2)/o);return{radius:n,angle:c()*2*Math.PI,turn:s(n),massEarth:e.massEarth}})}function f(e,t){let i=u(2654435769^Math.round(e.home.semiMajorAxisAu*1e6)),l=e=>t.reduce((n,r,i)=>Math.abs(r.radius-e)<Math.abs(t[n].radius-e)?i:n,0),d=Array.from({length:180},(e,n)=>{let r=n%3?.13+.87*i()**.8:Math.max(.13,t[0].radius+(i()-.5)*.22),a=n%3?l(r):0;return{radius:r,angle:i()*2*Math.PI,turn:s(r),target:a,caught:7+3*i()}}),f=new Float32Array(n*20);for(let s=0;s<n;s++){let n=d[s%180],l=t[n.target],u=n.target===0,p=i()<.28,m=u?.012+.05*i()**1.3:.004+.012*i(),h=i()*2*Math.PI,g=.012*m**-1,_=e.moon&&u&&i()<.6,v=n.caught+.6*i(),y=c(n.angle-l.angle+(n.turn-l.turn)*v),b=12.6+2.6*i();f.set([n.radius,n.angle,n.turn,p?r:v,(i()+i()-1)*.11,(i()*2-1)*Math.PI,(i()+i()-1)*.022,i(),l.radius,l.angle,l.turn,y,m,h,g,+!!u,_?b:r,c(h-o+(g-a)*b),i(),+!!p],s*20)}return f}let p=e=>o+a*(e<17?e:17+.9*(1-Math.exp((17-e)/.9)));function m(e,t,n){let r=l(8,13,e),a=n?l(13.2,17,e):0,o=t.angle+t.turn*e,s={x:t.radius*Math.cos(o),y:t.radius*Math.sin(o)},c=13**r*1.8**a,u=1-(1-r)/c;return{x:s.x*u+a*i*Math.cos(p(e)),y:s.y*u+a*i*Math.sin(p(e)),zoom:c,planet:l(8,13.2,e),moon:n?l(13.4,17.4,e):0}}let h=1.5,g=.6,_=.6,v=9e3,y=[-.55,-2.7,.35],b=e=>Number.isInteger(e)?e.toFixed(1):String(e),ee=e=>1.3*e**-1.5,x=(e,t)=>Math.cbrt(e/t);function te({moons:e,impact:t}){let n=e.map(e=>Math.log(e.orbitalDistanceEarthRadii)),r=Math.min(...n),i=Math.max(...n);return e.map((e,a)=>{let o=i>r?2+1.1*((n[a]-r)/(i-r)):2.5,s=ee(o);return{radius:o,turn:s,angle:y[a%y.length]-s*8.3,size:Math.max(.07,x(e.massEarth,t.worldMassEarth)),massEarth:e.massEarth}})}function S(e,t){let n=u(1374496523^Math.round(e.impact.massEarth*1e6)),r=t.map(e=>e.size),i=r.reduce((e,t)=>e+t,0),a=()=>{let e=n()*i;return t.find((t,n)=>(e-=r[n])<=0)??t[t.length-1]},o=new Float32Array(v*16);for(let e=0;e<v;e++){let r=n(),i=t.length?r<.3?0:r<.94?1:2:r<.8?0:2,s=.35*n()**2,l=(n()+n()-1)*(i===1?2.8:1.6)+.7,u=(n()+n()-1)*1.5,d=i===0?1.15+1.5*n()**1.6:i===1?1.35+1.85*n():.7+1.6*n(),f=i===1?ee(d):.35,p=1.1+1.9*Math.sqrt((d-1)/1.7)*(.8+.4*n()),m=i===1&&n()<.85?a():void 0,v=m?4.7+1.9*n():1e6,y=0;if(m){let e=v-h-s;y=c(_+l*(1-Math.exp(-e/g))+f*e-m.angle-m.turn*v)}let b=m?m.size*(.4+1.8*n()**1.5):0;o.set([s,d,l,u,i,p,n(),f,m?.radius??0,m?.angle??0,m?.turn??0,v,y,b,n()*2*Math.PI,1.5+1.5*n()],e*16)}return o}function ne(e,t){let n=h-e,r=l(0,.4,-n),i=Math.max(n,-.15),a=-2.6*Math.max(0,n),o=1+t+3.2*i,[s,c]=[Math.cos(_),Math.sin(_)];return{x:o*s-a*c,y:o*c+a*s,up:.7*Math.max(0,n),size:t*(1-r)}}let re=e=>e<=1.5?0:5.5*(1-Math.exp(-(e-h)/1.1)),ie=e=>l(4,5.8,e)*(1-l(8.4,9.1,e)),ae=e=>l(5,8.2,e),oe=e=>1+5*l(8.4,12.4,e),se=e=>e<8.4?e:8.4+.8*(1-Math.exp((8.4-e)/.8)),C=`
float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}`,w=`#version 300 es
layout(location=0) in vec4 knot;    // radius, angle, turn, when caught
layout(location=1) in vec4 spread;  // across, along, above, chance
layout(location=2) in vec4 planet;  // radius, angle, turn, how far behind
layout(location=3) in vec4 swirl;   // radius, angle, turn, ours
layout(location=4) in vec4 moon;    // when it joins, how far behind, chance, stray
uniform float s, zoom, scale, front, grown, moonAngle, rest, body;  // body: our planet's radius in pixels
uniform vec2 size, focus, look;
out vec4 tint;
const mat2 TILT = mat2(0.970, -0.242, 0.242, 0.970);
vec2 polar(float r, float a) { return r * vec2(cos(a), sin(a)); }
void main() {
  float stray = moon.w;
  float bunch = smoothstep(3.2, 8.6, s) * (1.0 - stray);
  float caught = smoothstep(0.0, 3.0 + spread.w, s - knot.w);
  float r = knot.x + spread.x * mix(1.0, 0.2, bunch);
  float a = s < knot.w ? knot.y + knot.z * s : planet.y + planet.z * s + planet.w * (1.0 - caught);
  vec2 at = polar(mix(r, planet.x, caught), a + spread.y * mix(1.0, 0.05, bunch) * (1.0 - caught));

  float joined = smoothstep(0.0, 2.2, s - moon.x);
  float lr = swirl.x * mix(1.0, 0.72, smoothstep(10.0, 18.0, s));
  float la = s < moon.x ? swirl.y + swirl.z * s : moonAngle + moon.y * (1.0 - joined);
  vec2 local = polar(mix(lr, ${i}, joined), la);
  local += joined * polar(0.003 + 0.013 * moon.z * moon.z, swirl.y * 7.0 + s * (0.5 + moon.z));
  at += local * caught;
  float up = spread.z * mix(1.0, 0.25, caught) * mix(1.0, 0.35, joined);

  vec2 d = at - look;
  // Seen from above and to one side.
  vec2 seen = TILT * vec2(d.x, d.y * 0.42 + up);
  vec2 px = focus + seen * scale * zoom;
  // The far half is drawn before the body in the middle and the near half after it.
  bool near = d.y > 0.0;
  vec2 clip = px / size * 2.0 - 1.0;
  gl_Position = near == (front > 0.5) ? vec4(clip.x, -clip.y, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  float big = spread.w * spread.w;
  gl_PointSize = scale * (0.0055 + 0.008 * big) * pow(zoom, 0.32);

  float warm = exp(-3.2 * length(at));
  vec3 colour = mix(vec3(0.62, 0.55, 0.52), vec3(1.0, 0.70, 0.36), warm);
  colour = mix(colour, vec3(0.45, 0.55, 0.72), smoothstep(0.55, 1.0, length(at)) * 0.7);
  float fade = mix(1.0, 0.35, stray * smoothstep(6.0, 12.0, s));
  // What has reached the body is part of it.
  if (swirl.w > 0.5) fade *= mix(1.0, smoothstep(0.75, 1.25, length(vec2(local.x, local.y * 0.42 + up)) * scale * zoom / max(body, 1.0)), grown);
  // Hundreds of grains share the moon's small patch, and their light adds up.
  fade *= mix(1.0, 0.22, joined);
  fade *= rest;
  tint = vec4(colour, fade * (0.3 + 0.5 * big) * mix(1.0, 0.6, smoothstep(4.0, 13.0, zoom)) * smoothstep(0.0, 1.5, s));
}`,T=`#version 300 es
precision mediump float;
in vec4 tint; out vec4 ink;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = tint.a * exp(-3.5 * d * d) * (1.0 - smoothstep(0.8, 1.0, d));
  ink = vec4(tint.rgb * a, a);
}`,ce=`#version 300 es
precision highp float;
in vec3 lit; in vec2 toSun; in float glow; in vec4 melt; out vec4 ink;
${C}
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = length(p);
  if (glow > 1.5) {
    float a = exp(-6.0 * d * d) * (1.0 - smoothstep(0.7, 1.0, d));
    ink = vec4(lit * a, lit.r * a);
    return;
  }
  if (glow > 0.5) {
    float a = 1.0 - smoothstep(0.16, 0.22, d);
    a = max(a, 0.55 * exp(-5.0 * d) * (1.0 - smoothstep(0.7, 1.0, d)));
    ink = vec4(lit * a, a * 0.6);
    return;
  }
  float edge = 1.0 - smoothstep(0.96, 1.0, d);
  vec3 n = vec3(p, sqrt(max(0.0, 1.0 - d * d)));
  float day = max(0.0, dot(n, normalize(vec3(toSun, 0.55))));
  vec3 colour = lit * (0.07 + 0.95 * day);
  if (melt.w > 0.0) {
    float grit = 0.65 * noise(n * 3.5 + 7.0) + 0.35 * noise(n * 9.0);
    float away = acos(clamp(dot(n, melt.xyz), -1.0, 1.0)) + 0.7 * (grit - 0.5);
    float molten = 1.0 - smoothstep(melt.w - 0.3, melt.w, away);
    // White at the leading edge, dulling to the magma ocean behind it.
    float fresh = exp(-1.6 * max(0.0, melt.w - away));
    vec3 magma = mix(vec3(0.42, 0.10, 0.05), vec3(1.0, 0.56, 0.22), smoothstep(0.25, 0.7, grit));
    magma = mix(magma, vec3(1.0, 0.88, 0.58), 0.75 * fresh) * (0.45 + 0.6 * n.z);
    colour = mix(colour, magma, molten);
  }
  ink = vec4(colour * edge, edge);
}`,E=`#version 300 es
layout(location=0) in vec4 flight;  // delay, radius it settles at, angle it spreads, height
layout(location=1) in vec4 fate;    // 0 falls back, 1 stays in orbit, 2 escapes; seconds aloft; chance; turn
layout(location=2) in vec4 moon;    // radius, angle, turn, when caught
layout(location=3) in vec4 swirl;   // how far behind, radius, angle, turn
uniform float t, unit, front;       // seconds into the collision; the world's radius in pixels
uniform vec2 size, focus;
out vec4 tint;
const mat2 TILT = mat2(0.970, -0.242, 0.242, 0.970);
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0;
  tint = vec4(0.0);
  float s = t - ${b(h)} - flight.x;
  if (s < 0.0) return;
  float out1 = 1.0 - exp(-s / ${b(.9)});
  float r = 1.0 + (flight.y - 1.0) * out1;
  float a = ${b(_)} + flight.z * (1.0 - exp(-s / ${b(g)})) + fate.w * s;
  float up = flight.w * exp(-s / 1.3) * min(1.0, 2.0 * s) + 0.05 * (fate.z - 0.5);
  float fade = 1.0;
  if (fate.x < 0.5) {
    float x = s / fate.y;
    if (x > 1.0) return;
    r = 0.97 + (flight.y - 1.0) * 4.0 * x * (1.0 - x);
  } else if (fate.x > 1.5) {
    r = 1.0 + flight.y * s;
    fade = 1.0 - smoothstep(1.0, 3.2, s);
  }
  float caught = smoothstep(0.0, 1.5, t - moon.w);
  vec2 local = vec2(0.0);
  if (t > moon.w) {
    r = mix(r, moon.x, caught);
    a = moon.y + moon.z * t + swirl.x * (1.0 - caught);
    float close = swirl.y * mix(1.0, 0.35, smoothstep(6.4, 8.2, t));
    local = caught * close * vec2(cos(swirl.z + swirl.w * t), sin(swirl.z + swirl.w * t));
    up *= 1.0 - 0.7 * caught;
    fade *= mix(1.0, 0.3, caught) * (1.0 - smoothstep(7.0, 8.8, t));
  } else if (fate.x > 0.5 && fate.x < 1.5) fade *= 1.0 - smoothstep(6.0, 8.0, t);
  vec2 at = r * vec2(cos(a), sin(a)) + local;
  if ((at.y > 0.0) != (front > 0.5)) return;
  vec2 px = focus + TILT * vec2(at.x, at.y * 0.42 - up * 0.9) * unit;
  vec2 clip = px / size * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  float big = fate.z * fate.z, hot = exp(-s / (0.7 + 1.1 * fate.z));
  gl_PointSize = max(1.5, unit * (0.022 + 0.035 * big) * (1.0 + 0.8 * hot));
  vec3 colour = mix(vec3(0.86, 0.68, 0.52), vec3(1.0, 0.46, 0.14), smoothstep(0.02, 0.35, hot));
  colour = mix(colour, vec3(1.0, 0.86, 0.55), smoothstep(0.4, 0.9, hot));
  tint = vec4(colour, fade * (0.3 + 0.5 * big));
}`,D=({radiusSolar:e,luminositySolar:t})=>5772*(t/e**2)**.25,O=[[2600,[1,.56,.27]],[3500,[1,.71,.44]],[4500,[1,.83,.65]],[5800,[1,.95,.89]],[6600,[.98,.97,1]],[7600,[.85,.9,1]]];function k(e){let t=O.findIndex(([t])=>t>=e);if(t===0)return O[0][1];if(t<0)return O[O.length-1][1];let[n,r]=O[t-1],[i,a]=O[t],o=(e-n)/(i-n);return[0,1,2].map(e=>r[e]+(a[e]-r[e])*o)}let le=({star:e,home:t},n)=>Math.asin(Math.min(1,e.radiusSolar*.00465/t.semiMajorAxisAu))/.61*n;function ue(e,{home:t,neighbours:n},r){let i=t=>t.angle+t.turn*e;return n.map((e,n)=>{let a=i(r[n+1])-i(r[0]),o=e.semiMajorAxisAu,s=t.semiMajorAxisAu,c=o*Math.cos(a)-s,l=o*Math.sin(a),u=Math.hypot(c,l),d=Math.acos(Math.min(1,Math.max(-1,-c/u))),f=(e.radiusEarth??Math.cbrt(e.massEarth))*426e-7,p=f*f*s*s/(4*o*o*u*u);return{apart:d,bright:Math.min(1,Math.max(0,(Math.log10(p)+14.5)/7)),massEarth:e.massEarth}})}function A({stages:t}){let n=n=>{let r=t.indexOf(n);return(r<0?t.length:r)*e};return{magma:n(`MagmaOcean`),rain:n(`FirstRain`),rocks:n(`Bombardment`),land:n(`Continents`),life:n(`Life`),air:n(`Oxygen`),gathered:n(`Supercontinent`)}}function de(e,t){let{magma:n,rain:r,rocks:i,land:a,life:o,air:s,gathered:c}=t;return{crust:l(n+.2,n+4.4,e),heat:1-l(n+1.5,r+2.5,e),steam:l(n+1.6,r+.6,e)*(1-l(r+2,i+.4,e)),rain:l(r,r+1,e)*(1-l(r+3,i+.4,e)),sea:.75*l(r+1.2,i+.6,e)+.25*l(i+2,a+3,e),life:l(o+.3,o+3.6,e),rust:l(s,s+1.7,e)*(1-l(s+2.1,c,e)),blue:l(s+1.8,c+.3,e),rift:l(c+2,c+4.5,e)}}let j=[.235,-.94,.247],M=(e,{magma:t,gathered:n})=>{let r=Math.max(0,e-n-3),i=Math.max(0,e-t)-.9*(r-(1-Math.exp(-r)));return .16*(i<2?i*i/4:i-1)},N=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],P=e=>{let t=Math.hypot(...e)||1;return[e[0]/t,e[1]/t,e[2]/t]},F=(e,t)=>Math.acos(Math.min(1,Math.max(-1,N(e,t))));function I(e,t){let[n,r,i]=e,[a,o,s]=P(j),c=Math.cos(t),l=Math.sin(t),u=N(e,[a,o,s])*(1-c);return[n*c+(o*i-s*r)*l+a*u,r*c+(s*n-a*i)*l+o*u,i*c+(a*r-o*n)*l+s*u]}let fe=e=>[I([1,0,0],-e),I([0,1,0],-e),I([0,0,1],-e)].flat(),L=({home:e})=>Math.round(e.semiMajorAxisAu*1e6+e.massEarth*1e3);function R(e,t){let n=u(49734321^L(e));return Array.from({length:16},(e,r)=>{let i=t.rocks+.7+6*(r/15)**1.6,a=.8*Math.sqrt(n()),o=2*Math.PI*n(),s=[a*Math.cos(o),a*Math.sin(o),Math.sqrt(1-a*a)],c=n()-.5;return{time:i,seen:s,ground:I(s,-M(i,t)),size:.05+.13*n()**2,from:P([s[0]+1.6*c,s[1]-.9,s[2]+.5])}})}function pe(e,t){let n=e.time-t;if(!(n<=0||n>.7))return[0,1,2].map(t=>e.seen[t]+3.4*n*e.from[t])}let z=e=>[0,1,2].map(t=>e.reduce((e,[n,r])=>e+n*r[t],0));function B({width:e,height:t,level:n}){let r=[];for(let i=0;i<64;i++){let a=Math.PI*(.5-(i+.5)/64),o=Math.max(1,Math.round(128*Math.cos(a)));for(let s=0;s<o;s++){let c=(s+.5)/o,l=2*Math.PI*(c-.5);n[Math.floor((i+.5)/64*t)*e+Math.floor(c*e)]>128&&r.push([Math.cos(a)*Math.cos(l),Math.cos(a)*Math.sin(l),Math.sin(a)])}}return r}function V(e){let t=(e,t)=>Math.min(...t.map(t=>F(e,t))),n=[P(z(e.map(e=>[1,e])))];for(;n.length<7;)n.push(e.reduce((e,r)=>t(r,n)>t(e,n)?r:e));for(let t=0;t<12;t++){let t=n.map(()=>[]);for(let r of e)t[n.reduce((e,t,i)=>N(r,t)>N(r,n[e])?i:e,0)].push(r);n=n.map((e,n)=>t[n].length?P(z(t[n].map(e=>[1,e]))):e)}return n}function H(e,t,n){let r=B(n);if(!r.length)throw Error(`no land to start from`);let i=P(j),a=I([0,0,1],-M(t.gathered+3,t)),o=P(z([[1,a],[-N(a,i),i]])),s=[o[1]*i[2]-o[2]*i[1],o[2]*i[0]-o[0]*i[2],o[0]*i[1]-o[1]*i[0]],c=z(r.map(e=>[1,e])),l=Math.atan2(c[1],c[0]),d=[z([[Math.cos(l),o],[-Math.sin(l),s]]),z([[Math.sin(l),o],[Math.cos(l),s]]),i],f=u(1821285621^L(e)),p=[];return{lands:V(r).map((e,n)=>{let r=[0,0,1],i=-1;for(let e=0;e<12;e++){let e=n<3?.55+.4*f():2*f()-1,a=2*Math.PI*f(),o=Math.sqrt(1-e*e),s=I([o*Math.cos(a),o*Math.sin(a),e],-M(t.land+3,t)),c=Math.min(Math.PI,...p.map(e=>F(e,s)));c>i&&([r,i]=[s,c])}p.push(r);let a=P(z([[e[0],d[0]],[e[1],d[1]],[e[2],d[2]]]));return{from:r,to:a,born:t.land+.2+.35*n}}),axes:d}}function me({from:e,to:t,born:n},r,i){let a=l(i.life,i.gathered+2.6,r),o=F(e,t),[s,c]=Math.sin(o)<.001?[1-a,a]:[Math.sin((1-a)*o)/Math.sin(o),Math.sin(a*o)/Math.sin(o)],[u,d,f]=P([s*e[0]+c*t[0],s*e[1]+c*t[1],s*e[2]+c*t[2]]);return[u,d,f,l(n,n+3.5,r)]}let he=(e,t)=>l(t.gathered+1.8,t.gathered+3,e);function ge(e){let t=e.getContext(`webgl2`,{alpha:!0,antialias:!1,powerPreference:`low-power`});if(!t)throw Error(`no WebGL`);return{gl:t,program:(...e)=>{let n=t.createProgram();if(e.forEach((e,r)=>{let i=t.createShader(r?t.FRAGMENT_SHADER:t.VERTEX_SHADER);if(t.shaderSource(i,e),t.compileShader(i),!t.getShaderParameter(i,t.COMPILE_STATUS))throw Error(t.getShaderInfoLog(i)??`shader`);t.attachShader(n,i)}),t.linkProgram(n),!t.getProgramParameter(n,t.LINK_STATUS))throw Error(t.getProgramInfoLog(n)??`program`);return{made:n,at:e=>t.getUniformLocation(n,e)}},layout:e=>{let n=t.createVertexArray(),r=t.createBuffer();t.bindVertexArray(n),t.bindBuffer(t.ARRAY_BUFFER,r);let i=4*e.reduce((e,t)=>e+t,0),a=0;return e.forEach((e,n)=>{t.enableVertexAttribArray(n),t.vertexAttribPointer(n,e,t.FLOAT,!1,i,a),a+=4*e}),{array:n,buffer:r}}}}function U(n,r,i){let a=0,o=performance.now(),s=0,c=o,l=()=>n((a+.85)*e),u=()=>{if(requestAnimationFrame(u),s&&performance.now()-c<15)return;let i=performance.now(),l=Math.min(.1,(i-c)/1e3);c=i;let d=a*e+Math.min(a<r?e:1/0,(i-o)/1e3);s=t(s,d,l),n(s)};return i?l():u(),{turn(e){a=e,o=performance.now(),i&&l()},changed(){i&&l()}}}let _e=`#version 300 es
precision highp float;
in vec2 p;
out vec4 ink;
uniform float t;              // seconds since the melt
uniform float across;         // radius in pixels
uniform vec3 sun, sunlight, pole;
uniform mat3 ground;          // from where a point is seen to where it is on the ground
uniform vec4 melt;            // crust, heat, steam, rain
uniform vec4 water;           // sea, life, rust, blue
uniform float rift;
uniform sampler2D start;      // the land the plates start from
uniform mat3 chart;           // from the ground to that map's axes
uniform vec4 lands[7]; // where each piece of it is, and how much has risen
uniform vec3 homes[7]; // where each belongs
uniform float joined;
uniform vec4 hits[16];   // where, and how wide
uniform float ages[16];  // seconds since each landed
${C}
float cloudy(vec3 q) { return 0.5 * noise(q) + 0.3 * noise(q * 2.1 + 3.1) + 0.2 * noise(q * 4.3 + 8.7); }
float ridge(vec3 q) { return 1.0 - abs(2.0 * noise(q) - 1.0); }
vec3 somewhere(float n) {
  float z = 0.35 + 0.6 * hash(vec3(n, 1.7, 4.2)), a = 6.2832 * hash(vec3(n, 9.1, 2.6));
  return vec3(sqrt(1.0 - z * z) * vec2(cos(a), sin(a)), z);
}
// Height in km on that map.
float startHeight(vec3 at) {
  vec3 m = chart * at;
  vec2 uv = vec2(atan(m.y, m.x) / 6.2831853 + 0.5, 0.5 - asin(clamp(m.z, -1.0, 1.0)) / 3.1415927);
  return (texture(start, uv).r * 255.0 - 128.5) / 50.0;
}

void main() {
  float d = length(p), crust = melt.x, heat = melt.y, steam = melt.z;
  vec3 air = mix(mix(vec3(0.95, 0.52, 0.26), vec3(0.80, 0.68, 0.52), 1.0 - heat), vec3(0.32, 0.60, 1.0), water.w);
  vec3 rim = vec3(p / max(d, 1e-4), 0.0);
  float lit = clamp(0.25 + 0.9 * dot(rim, sun), 0.0, 1.0);

  // The air past the edge: deep while it is steam, thin after.
  float puffs = 0.55 + 0.9 * noise(ground * rim * 5.0 + vec3(0.0, 0.0, t * 0.25));
  float deep = mix(0.022, 0.065 * puffs, steam);
  float veil = exp(-max(0.0, d - 1.0) / deep) * (1.0 - smoothstep(1.15, 1.28, d));
  veil *= smoothstep(0.0, 1.5, t) * (0.30 + 0.35 * steam + 0.4 * water.w) * max(lit, 0.6 * heat * steam);
  vec3 halo = mix(air, vec3(0.86, 0.84, 0.82), steam * (1.0 - 0.7 * heat)) * veil;
  float edge = 1.0 - smoothstep(1.0 - 3.0 / across, 1.0, d);
  if (edge <= 0.0) { ink = vec4(halo, veil * 0.6); return; }

  vec3 n = vec3(p, sqrt(max(0.0, 1.0 - d * d))), q = ground * n;
  // The star's own colour, eased off as eyes would.
  vec3 day = mix(vec3(1.0), sunlight, 0.6) * (0.07 + 0.95 * max(0.0, dot(n, sun)));

  // Melt, starting as the collision left it, and the slabs of crust that close over it.
  float grit = 0.65 * noise(q * 3.5 + 7.0) + 0.35 * noise(q * 9.0);
  vec3 glow = mix(vec3(0.42, 0.10, 0.05), vec3(1.0, 0.56, 0.22), smoothstep(0.25, 0.7, grit)) * (0.45 + 0.6 * n.z);
  vec3 churn = q + 0.12 * vec3(noise(q * 4.0 + t * 0.08), noise(q * 4.0 + 5.0), noise(q * 4.0 - t * 0.08));
  float crack = max(ridge(churn * 3.2 + 2.0), 0.92 * ridge(churn * 6.5 + 11.0));
  float open = mix(0.30, 1.14, crust);
  float slab = 1.0 - smoothstep(open - 0.12, open, crack);
  slab *= smoothstep(0.0, 0.15, crust);
  float rough = cloudy(q * 7.0);
  vec3 basalt = vec3(0.25, 0.25, 0.25) * (0.6 + 0.8 * rough);
  vec3 colour = mix(glow * mix(vec3(0.75, 0.32, 0.2), vec3(1.0), heat), basalt * day, slab);
  // Slabs stay hot at their edges for a while.
  colour += slab * heat * vec3(0.55, 0.12, 0.03) * smoothstep(open - 0.45, open, crack) * n.z;

  // The sea fills the low ground first.
  float low = cloudy(q * 2.6 + 4.0), level = mix(0.12, 0.86, water.x);
  float wet = smoothstep(low - 0.02, low + 0.02, level) * step(0.001, water.x);
  float shelf = (1.0 - smoothstep(0.0, 0.16, level - low)) * 0.6;

  // Each piece carries its own part of the map with it.
  float height = -1.0, peaks = 0.0;
  for (int i = 0; i < 7; i++) {
    vec4 land = lands[i];
    if (land.w < 0.01) continue;
    float near = dot(q, land.xyz);
    if (near < 0.2 && joined < 1.0) continue;
    // Turned back to where it belongs.
    vec3 both = land.xyz + homes[i];
    vec3 own = q - both * dot(q, both) / max(1e-4, 1.0 + dot(land.xyz, homes[i])) + 2.0 * near * homes[i];
    float km = startHeight(own), shore = km * (km > 0.0 ? 4.0 : 2.0);
    if (joined < 1.0) {
      vec3 bent = own + 0.16 * (vec3(noise(own * 5.0), noise(own * 5.0 + 5.0), noise(own * 5.0 + 9.0)) - 0.5);
      float rival = -1.0;
      for (int j = 0; j < 7; j++) if (j != i) rival = max(rival, dot(bent, homes[j]));
      shore = min(shore, 9.0 * (dot(bent, homes[i]) - rival) + 2.0 * joined);
    }
    shore = min(shore, 1.2) - (1.0 - land.w) * (1.3 + 2.0 * acos(clamp(near, -1.0, 1.0)));
    if (shore > height) { height = shore; peaks = km; }
  }
  float dry = smoothstep(-0.03, 0.05, height);
  shelf = max(shelf, smoothstep(-0.55, 0.0, height));

  vec3 sea = mix(vec3(0.07, 0.20, 0.19), vec3(0.03, 0.12, 0.29), water.w);
  sea = mix(sea, mix(vec3(0.16, 0.36, 0.31), vec3(0.10, 0.40, 0.52), water.w), 0.75 * shelf);
  float patches = smoothstep(0.38, 0.62, cloudy(q * 6.0 + vec3(0.0, t * 0.03, 0.0)));
  sea = mix(sea, vec3(0.20, 0.58, 0.26), water.y * (1.0 - 0.6 * water.w) * patches * smoothstep(0.1, 0.8, shelf) * 0.85);
  // Rust starts where the cells are and spreads out to sea.
  float rusty = smoothstep(1.0 - water.z, 1.35 - water.z, 0.5 * shelf + 0.8 * patches * 0.6 + 0.25);
  sea = mix(sea, vec3(0.56, 0.25, 0.11), rusty * water.z * 0.85);
  float glint = pow(max(0.0, dot(reflect(-sun, n), vec3(0.0, 0.0, 1.0))), 40.0);
  colour = mix(colour, sea * day + vec3(1.0, 0.92, 0.8) * glint * 0.35, wet);

  vec3 rock = mix(vec3(0.43, 0.39, 0.35), vec3(0.62, 0.43, 0.28), water.w) * (0.62 + 0.75 * rough);
  rock = mix(rock, rock * 0.72, smoothstep(0.5, 1.2, height));
  rock = mix(rock, vec3(0.66, 0.60, 0.54), 0.6 * smoothstep(0.5, 2.0, peaks));
  float seam = smoothstep(0.90, 1.0, ridge(q * 2.3 + 21.0 + 0.5 * vec3(noise(q * 7.0), noise(q * 7.0 + 4.0), noise(q * 7.0 + 9.0)))) * smoothstep(0.1, 0.5, height);
  colour = mix(colour, rock * day, dry);
  colour += dry * seam * rift * vec3(0.75, 0.20, 0.05) * (0.8 + 0.2 * sin(t * 1.5));

  // Falling rock: a hot scar, then steam thrown outward.
  float thrown = 0.0;
  for (int i = 0; i < 16; i++) {
    float age = ages[i];
    if (age < 0.0 || age > 5.0) continue;
    float wide = hits[i].w, away = acos(clamp(dot(q, hits[i].xyz), -1.0, 1.0));
    if (away > wide * 4.5) continue;
    float ragged = away * (0.75 + 0.5 * noise(q * 18.0 + float(i)));
    float scar = exp(-ragged * ragged / (wide * wide * 0.5));
    colour = mix(colour, mix(vec3(0.85, 0.20, 0.05), vec3(1.0, 0.90, 0.66), exp(-age * 3.0)), scar * exp(-age * 0.9));
    float front = wide * (0.6 + 2.6 * (1.0 - exp(-age * 1.1))), off = (ragged - front) / (wide * 0.7);
    thrown = max(thrown, exp(-off * off) * exp(-age * 0.8) * 0.75);
  }

  // Clouds, stretched along the turning, and closed right over while they are steam.
  float north = dot(n, normalize(pole));
  vec3 wind = q * 2.7 + normalize(pole) * north * 2.6 + t * vec3(0.05, 0.02, 0.04);
  wind += 0.9 * vec3(noise(wind + 1.3), noise(wind + 6.1), noise(wind + 9.4));
  float bank = cloudy(wind);
  float cover = max(steam, 0.36 * smoothstep(0.02, 0.3, water.x));
  float cloud = smoothstep(0.80 - 0.75 * cover, 1.0 - 0.68 * cover, bank) * smoothstep(0.0, 0.12, cover);
  vec3 white = mix(vec3(0.86, 0.80, 0.72), vec3(0.95, 0.97, 1.0), water.w) * (0.55 + 0.7 * bank);
  // Storms, dark where they are thickest.
  white *= mix(1.0, 0.40 + 0.62 * smoothstep(0.66, 0.36, cloudy(wind * 1.7 + 4.0)), melt.w);
  // Curtains of rain.
  white *= 1.0 - 0.10 * melt.w * smoothstep(0.5, 0.9, noise(vec3(p.x * 80.0 + p.y * 16.0, p.y * 12.0 - t * 9.0, 3.0)));
  vec3 sky = white * day;
  // Lit from below by the melt, most where the steam is thin.
  sky += heat * steam * vec3(0.95, 0.36, 0.10) * (0.12 + 0.75 * smoothstep(0.62, 0.3, bank)) * (0.4 + 0.6 * n.z);
  // Two slow bolts at a time, each small: never more than about two flashes a second.
  for (int i = 0; i < 2; i++) {
    float beat = t * 0.85 + float(i) * 0.47, off = length(n - somewhere(floor(beat) + float(i) * 57.0));
    sky += melt.w * vec3(0.75, 0.82, 1.0) * exp(-5.0 * fract(beat)) * exp(-off * off * 26.0) * (0.3 + 1.3 * bank);
  }
  colour = mix(colour, sky, cloud * mix(0.8, 0.95, steam));
  colour = mix(colour, vec3(0.92, 0.88, 0.84) * day, thrown);

  // Air seen edge on.
  float thick = pow(1.0 - n.z, 3.0) * smoothstep(0.0, 1.5, t) * smoothstep(0.1, 0.6, max(steam, water.x));
  colour = mix(colour, air * (0.1 + 0.9 * day), 0.6 * thick);
  ink = vec4(mix(halo, colour, edge), max(edge, veil * 0.6));
}`,W=self,ve,G,ye,be=0,xe=!1;W.onmessage=({data:e})=>{if(e.type===`start`){({frame:ve,still:xe}=e);try{G=U(Se(e.canvas,e.system),e.system.stages.length-1,xe),W.postMessage(`drawn`)}catch(e){console.warn(`The dust scene could not start:`,e),W.postMessage(`failed`),W.close()}}else{if(e.type===`stage`)return G?.turn(e.stage);e.type===`frame`&&(ve=e.frame),e.type===`land`&&(ye=e.land,be=performance.now()),G?.changed()}};function Se(t,n){let{gl:r,program:a,layout:o}=ge(t),s=d(n),c=f(n,s),u=c.length/20,g=a(w,T),v=a(`#version 300 es
layout(location=0) in vec4 place;   // x, y, radius in pixels, glow
layout(location=1) in vec3 light;
layout(location=2) in vec2 sun;
layout(location=3) in vec4 struck;  // where it was hit, seen from the centre, and how far the melt has run
uniform vec2 size;
out vec3 lit; out vec2 toSun; out float glow; out vec4 melt;
void main() {
  vec2 clip = place.xy / size * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  gl_PointSize = place.z * 2.0 * (place.w > 0.5 ? 5.0 : 1.0);
  lit = light; toSun = sun; glow = place.w; melt = struck;
}`,ce),y=Object.fromEntries([`s`,`zoom`,`scale`,`front`,`grown`,`moonAngle`,`rest`,`size`,`focus`,`look`,`body`].map(e=>[e,g.at(e)])),b=v.at(`size`),ee=o([4,4,4,4,4]);r.bufferData(r.ARRAY_BUFFER,c,r.STATIC_DRAW);let C=o([4,3,2,4]),O=n.impact.stage*e,N=te(n),P=S(n,N),F=x(n.impact.massEarth,n.impact.worldMassEarth),I=a(E,T),L=o([4,4,4,4]);r.bufferData(r.ARRAY_BUFFER,P,r.STATIC_DRAW);let z=Object.fromEntries([`t`,`unit`,`front`,`size`,`focus`].map(e=>[e,I.at(e)])),B=(e,t,n=0)=>{let r=t*.42-n*.9;return[.97*e+.242*r,-.242*e+.97*r,.907*t]},V=B(Math.cos(_),Math.sin(_)),U=A(n),W=R(n,U),G=a(`#version 300 es
uniform vec2 size;
uniform vec3 place;  // middle and radius, in pixels
out vec2 p;
void main() {
  p = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0) * 1.3;
  vec2 clip = (place.xy + p * place.z) / size * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`,_e),Se=r.createVertexArray(),K=Object.fromEntries([`size`,`place`,`t`,`across`,`sun`,`sunlight`,`pole`,`ground`,`melt`,`water`,`rift`,`start`,`chart`,`lands`,`homes`,`joined`,`hits`,`ages`].map(e=>[e,G.at(e)])),q=k(D(n.star)),Ce=new Float32Array(W.flatMap(e=>[...e.ground,e.size]));r.enable(r.BLEND);let J,Y=r.createTexture(),we=e=>{J=H(n,U,e),r.bindTexture(r.TEXTURE_2D,Y),r.pixelStorei(r.UNPACK_ALIGNMENT,1),r.texImage2D(r.TEXTURE_2D,0,r.R8,e.width,e.height,0,r.RED,r.UNSIGNED_BYTE,e.level);for(let[e,t]of[[r.TEXTURE_MIN_FILTER,r.LINEAR],[r.TEXTURE_MAG_FILTER,r.LINEAR],[r.TEXTURE_WRAP_S,r.REPEAT],[r.TEXTURE_WRAP_T,r.CLAMP_TO_EDGE]])r.texParameteri(r.TEXTURE_2D,e,t);r.useProgram(G.made),r.uniform1i(K.start,0),r.uniformMatrix3fv(K.chart,!0,J.axes.flat()),r.uniform3fv(K.homes,J.lands.flatMap(e=>e.to))},Te=/* @__PURE__ */ new Float32Array(28);return e=>{ye&&!J&&we(ye);let{width:a,height:o,x:c,y:d,radius:f,scale:_}=ve;(t.width!==a||t.height!==o)&&Object.assign(t,{width:a,height:o});let x=m(e,s[0],n.moon),te=x.zoom,S=e-O,w=1+((N.length?Math.min(.8,.46*a/(3.4*f)):1)-1)*ie(S);x.zoom*=w;let T=(e,t)=>{let n=e-x.x,r=(t-x.y)*.42;return[c+(.97*n+.242*r)*_*x.zoom,d+(-.242*n+.97*r)*_*x.zoom]},ce=t=>[t.radius*Math.cos(t.angle+t.turn*e),t.radius*Math.sin(t.angle+t.turn*e)],E=T(0,0),D=[],k=e-U.magma,A=l(0,4,k),R=[Math.max(.09*a,c-3.3*f),Math.max(.07*o,d-1.3*f)],H=Math.hypot(R[0]-c,R[1]-d),ge=(e,t)=>{let n=Math.hypot(E[0]-e,E[1]-t)||1;return[(E[0]-e)/n*(1-A)+(R[0]-c)/H*A,(E[1]-t)/n*(1-A)+(R[1]-d)/H*A]},_e=(e,t,n,r,i,a=0)=>{r<.4||D.push({depth:n,data:[e,t,r,0,...i,...ge(e,t),...V,a]})},Y=(e,t,n,r,i=0)=>{let[a,o]=T(e,t);_e(a,o,t,n,r,i)},Ee=l(1,13,te),De=.006*_;s.slice(1).forEach(e=>{let t=e.massEarth>10;Y(...ce(e),(1-A)*x.planet*De*(t?1.7:1)*x.zoom**.5,t?[.86,.72,.52]:[.66,.55,.47])});let[Oe,X]=ce(s[0]),ke=w*x.planet*(De+(f-De)*Ee)*(n.moon?Math.max(1,te/13)*.9:1);Y(Oe,X,ke,n.moon?[.91,.76,.54]:[.72,.57,.48],n.moon?0:re(S)),!n.moon&&D.length&&(D[D.length-1].world=!0);let Ae=n.moon?D[D.length-1]:void 0,je=p(e),Me=Oe+i*Math.cos(je),Ne=X+i*Math.sin(je),Pe=x.moon*f*(.8+.2*l(h,3.5,S));if(n.moon){let e=D.length;Y(Me,Ne,Pe,[.74,.58,.48],re(S)),D.length>e&&(D[e].world=!0)}Ae&&(Ae.back=Ne>=X);let Z=n.moon?Pe:ke,Fe=n.moon?Ne:X,Ie=(e,t,n,r,i)=>{let[a,o]=B(e,t,n);_e(c+a*Z,d+o*Z,Fe+t*1e-4,r*Z,i)},Le=[];if(S>0){let e=ne(S,F);Ie(e.x,e.y,e.up,e.size,[.62,.5,.44]);let t=ae(S);for(let e of N){let n=e.angle+e.turn*se(S),r=e.radius*oe(S);Ie(r*Math.cos(n),r*Math.sin(n),0,e.size*t,[.78,.7,.62])}let n=S<1.5?l(1.42,h,S):Math.exp(-(S-h)/.45);if(n>.01){let e=[1,.8,.5].map(e=>e*n);Le.push([c+V[0]*Z,d+V[1]*Z,Z*(.5+1.6*l(0,.5,S-h+.08)),2,...e,0,0,0,0,0,0])}}for(let t of W){let n=pe(t,e);if(!n)continue;let r=l(.45,.05,t.time-e);Le.push([c+n[0]*Z,d+n[1]*Z,Z*t.size*(.25+.5*r),2,.75+.25*r,.5+.3*r,.32+.2*r,0,0,0,0,0,0])}D.sort((e,t)=>e.depth-t.depth);let Re=t=>{S>1.6||(r.useProgram(g.made),r.bindVertexArray(ee.array),r.blendFunc(r.ONE,r.ONE),r.uniform1f(y.s,e),r.uniform1f(y.zoom,x.zoom),r.uniform1f(y.scale,_),r.uniform1f(y.front,t),r.uniform1f(y.grown,Ee),r.uniform2f(y.size,a,o),r.uniform2f(y.focus,c,d),r.uniform2f(y.look,x.x,x.y),r.uniform1f(y.body,ke),r.uniform1f(y.moonAngle,je),r.uniform1f(y.rest,1-l(-.4,1.6,S)),r.drawArrays(r.POINTS,0,u))},ze=e=>{S<1.5||S>9||(r.useProgram(I.made),r.bindVertexArray(L.array),r.blendFunc(r.ONE,r.ONE),r.uniform1f(z.t,S),r.uniform1f(z.unit,Z),r.uniform1f(z.front,e),r.uniform2f(z.size,a,o),r.uniform2f(z.focus,c,d),r.drawArrays(r.POINTS,0,P.length/16))},Q=e=>{e.length&&(r.useProgram(v.made),r.bindVertexArray(C.array),r.bindBuffer(r.ARRAY_BUFFER,C.buffer),r.bufferData(r.ARRAY_BUFFER,new Float32Array(e.flat()),r.DYNAMIC_DRAW),r.blendFunc(r.ONE,r.ONE_MINUS_SRC_ALPHA),r.uniform2f(b,a,o),r.drawArrays(r.POINTS,0,e.length))},Be=()=>{let t=de(e,U),[n,i]=ge(c,d),s=.55+.2*A,u=Math.hypot(n,i,s);r.useProgram(G.made),r.bindVertexArray(Se),r.blendFunc(r.ONE,r.ONE_MINUS_SRC_ALPHA),r.uniform2f(K.size,a,o),r.uniform3f(K.place,c,d,Z),r.uniform1f(K.t,k),r.uniform1f(K.across,Z),r.uniform3f(K.sun,n/u,i/u,s/u),r.uniform3f(K.sunlight,...q),r.uniform3f(K.pole,...j),r.uniformMatrix3fv(K.ground,!1,fe(M(e,U))),r.uniform4f(K.melt,t.crust,t.heat,t.steam,t.rain),r.uniform4f(K.water,t.sea,t.life,t.rust,t.blue),r.uniform1f(K.rift,t.rift);let f=xe?1:l(0,1500,performance.now()-be);r.uniform4fv(K.lands,J?.lands.flatMap(t=>{let[n,r,i,a]=me(t,e,U);return[n,r,i,a*f]})??Te),r.uniform1f(K.joined,he(e,U)),r.uniform4fv(K.hits,Ce),r.uniform1fv(K.ages,W.map(t=>e-t.time)),r.drawArrays(r.TRIANGLE_STRIP,0,4)};r.viewport(0,0,a,o),r.clearColor(0,0,0,0),r.clear(r.COLOR_BUFFER_BIT),Re(0);let Ve=l(1,4.5,k);if(Ve>0){let t=(e,t,n,r,i)=>[e,t,n,r,...i.map(e=>e*Ve),0,0,0,0,0,0],r=le(n,o);Q([t(R[0],R[1],.05*o,2,q.map(e=>.45*e)),t(R[0],R[1],r,1,q),...ue(e,n,s).map(({apart:e,bright:n,massEarth:r})=>{let i=e/Math.PI,s=.95*a,c=r>50?[1,.86,.66]:r>10?[.66,.84,1]:[.94,.82,.72];return t(R[0]+(s-R[0])*i,R[1]-.04*o*i,(.0014+.0032*n)*o,1,c.map((e,t)=>e*q[t]*(.55+.45*n)))})])}Q([[...E,.028*_*n.star.radiusSolar**.4*x.zoom**.45,1,...q,0,0,0,0,0,0],...D.filter(e=>e.back).map(e=>e.data)]),ze(0);let $=D.filter(e=>!e.back),He=$.findIndex(e=>e.world);k<0||He<0?Q($.map(e=>e.data)):(Q($.slice(0,He).map(e=>e.data)),Be(),Q($.slice(He+1).map(e=>e.data))),Re(1),ze(1),Q(Le)}}})();