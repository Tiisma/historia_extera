/* Source and licences: https://github.com/Tiisma/historia_extera/tree/main/viewer/public/orogen */
export const CLOUDS={sizeKm:5400,stretch:1.5,warp1:.7,warp2:.6,w0:.7,w1:.25,w2:.05,contrast:1.4,edgeLow:.08,edgeConv:.065,edgeFront:.09,edgeCirrus:.08,veil:.25,veilWidth:.1,erosion:.45,detail:7,sharp:1.2,opLow:.78,opConv:.97,opFront:.92,opCirrus:.38,greyLow:.86,greyCirrus:.97,light:.3,billow:.7,relief:.55,thick:.14,thinOp:.68,thinGrey:.82,streakLat:[.25,18,38],lowScale:3.2,convScale:2.6,cirrusScale:1.7,streakFrontKm:260,streakCirrusKm:700,windFull:6,shadow:.25,shadowKm:30,aa:[22.6,38.7,30.8,63],storms:10,stormKm:1100,stormTwist:1.1,stormCover:.06,tropical:3,tropicalTwist:1,weatherScale:.11,weatherAmp:.45,streakVary:.45,cirrusWarp:.45,cirrusFine:.3,driftDegPerS:.25,evolve:.009,flowPeriod:12,flowKm:160,flowLat:[.55,1.35],QLow:[.358,.437,.494,.553,.638],QConv:[.36,.442,.5,.559,.64],QFront:[.309,.442,.533,.626,.759],QCirrus:[.362,.458,.525,.594,.689]};export const NOISE_N=64,MAX_STORMS=16;const e=(e,t,n)=>{let r=Math.max(0,Math.min(1,(n-e)/(t-e)));return r*r*(3-2*r)};export function cloudFields(t,n=`year`){let r=64800,i=e=>t?.[e]?.[n],a=i(`P`),o=i(`T`),s=i(`Tsea`)??o,c=i(`slp`),l=i(`u`),u=i(`v`),d=i(`upwelling`),f=i(`sstAnom`),p=i(`seaIce`),m=t?.sea,h=[0,1,2,3].map(()=>new Float32Array(r)),g=new Uint8Array(4*r);if(a&&o&&c)for(let t=0;t<180;t++){let n=90-(t+.5),r=Math.abs(n),i=0,_=0;for(let e=0;e<360;e++){let n=c[t*360+e];n===n&&(i+=n,_++)}i=_?i/_:1013;let v=e(28,40,r)*(1-e(64,76,r));for(let n=0;n<360;n++){let _=t*360+n,y=Math.max(0,a[_]||0),b=1-Math.exp(-y/100),x=o[_],S=m?m[_]===1:!1,C=e(18,26,x),w=e(1014,1024,c[_]),T=e(2,-8,c[_]-i),E=Math.max(.7*C*e(.45,.92,b),S?0:.3*e(14,24,x)*e(.1,.45,b)),D=Math.max(0,v*(.15+.5*b+.45*T)+(1-v)*(1-C)*.45*b-.45*w),O=s?.[_]??x,k=Math.max(e(0,.3,d?.[_]??0),e(0,-4,f?.[_]??0)),A=S?k*e(1008,1018,c[_])*e(8,18,r)*(1-e(42,55,r))*e(28,18,O):0,j=S?.65*e(48,62,r)*(1-e(.5,.95,p?.[_]??0)):0,ee=Math.min(1,Math.max(A,j)),te=Math.min(1,(.02+.4*D+.4*E*C)*(1-.7*w));h[0][_]=ee,h[1][_]=Math.min(1,E),h[2][_]=Math.min(1,D),h[3][_]=te;let M=4*_;g[M]=Math.round(Math.max(0,Math.min(255,127.5+127.5*(l?.[_]??0)/40))),g[M+1]=Math.round(Math.max(0,Math.min(255,127.5+127.5*(u?.[_]??0)/40))),g[M+3]=255}}let _=new Float32Array(r),v=(e,t)=>{for(let n=0;n<2;n++){for(let n=0;n<180;n++){let r=Math.max(.2,Math.cos((90-(n+.5))*Math.PI/180)),i=Math.min(90,Math.round(t/r));for(let t=0;t<360;t++){let r=0;for(let a=-i;a<=i;a++)r+=e[n*360+((t+a)%360+360)%360];_[n*360+t]=r/(2*i+1)}}for(let n=0;n<360;n++)for(let r=0;r<180;r++){let i=0,a=0;for(let e=-t;e<=t;e++){let t=r+e;t<0||t>=180||(i+=_[t*360+n],a++)}e[r*360+n]=i/a}}};v(h[0],3),v(h[1],3),v(h[2],3),v(h[3],5);let y=new Uint8Array(4*r);for(let e=0;e<r;e++)for(let t=0;t<4;t++)y[4*e+t]=Math.round(255*Math.max(0,Math.min(1,h[t][e])));return{w:360,h:180,cover:y,wind:g,offset:CLOUD_SEASON_OFFSET[n]??CLOUD_SEASON_OFFSET.year}}export const CLOUD_SEASON_OFFSET={year:[0,0,0],jan:[.42,-.3,.25],jul:[-.42,.3,-.25]};function t(e,t,n,r){let i=Math.imul(e,374761393)^Math.imul(t,668265263)^Math.imul(n,1440670441)^Math.imul(r,2654435761);return i=Math.imul(i^i>>>13,1274126177),((i^i>>>16)>>>0)/4294967296}const n=(e,t)=>(e%t+t)%t,r=(e,t,n)=>e+(t-e)*n,i=e=>e*e*e*(e*(e*6-15)+10),a=new Map;function o(e,n,r){let i=`${e}|${n}|${r}`,o=a.get(i);if(o)return o;o=new Float64Array(3*n*n*n);for(let i=0;i<n;i++)for(let a=0;a<n;a++)for(let s=0;s<n;s++){let c=3*((i*n+a)*n+s);if(e===`g`){let e=t(s,a,i,r)*6.283185,n=Math.acos(2*t(s,a,i,r+7)-1);o[c]=Math.sin(n)*Math.cos(e),o[c+1]=Math.sin(n)*Math.sin(e),o[c+2]=Math.cos(n)}else o[c]=t(s,a,i,r),o[c+1]=t(s,a,i,r+1),o[c+2]=t(s,a,i,r+2)}return a.set(i,o),o}function s(e,t,a,s,c){let l=Math.floor(e),u=Math.floor(t),d=Math.floor(a),f=e-l,p=t-u,m=a-d,h=o(`g`,s,c),g=(e,t,r,i,a,o)=>{let c=3*((n(r,s)*s+n(t,s))*s+n(e,s));return h[c]*i+h[c+1]*a+h[c+2]*o},_=i(f),v=i(p),y=i(m);return r(r(r(g(l,u,d,f,p,m),g(l+1,u,d,f-1,p,m),_),r(g(l,u+1,d,f,p-1,m),g(l+1,u+1,d,f-1,p-1,m),_),v),r(r(g(l,u,d+1,f,p,m-1),g(l+1,u,d+1,f-1,p,m-1),_),r(g(l,u+1,d+1,f,p-1,m-1),g(l+1,u+1,d+1,f-1,p-1,m-1),_),v),y)}function c(e,t,r,i,a){let s=Math.floor(e),c=Math.floor(t),l=Math.floor(r),u=o(`w`,i,a),d=9;for(let a=-1;a<=1;a++)for(let o=-1;o<=1;o++)for(let f=-1;f<=1;f++){let p=s+f,m=c+o,h=l+a,g=3*((n(h,i)*i+n(m,i))*i+n(p,i)),_=(p+u[g]-e)**2+(m+u[g+1]-t)**2+(h+u[g+2]-r)**2;_<d&&(d=_)}return Math.max(0,1-Math.sqrt(d))}let l=null;export function cloudNoiseTexture(){if(l)return l;let e=new Uint8Array(1048576),t=new Float32Array(262144),n=(e,t,n,r)=>{let i=.625*c(e*r,t*r,n*r,r,11),a=.625;return 2*r<=32&&(i+=.25*c(e*2*r,t*2*r,n*2*r,2*r,23),a+=.25),4*r<=32&&(i+=.125*c(e*4*r,t*4*r,n*4*r,4*r,37),a+=.125),i/a},r=1/0,i=-1/0;for(let a=0,o=0;a<64;a++)for(let c=0;c<64;c++)for(let l=0;l<64;l++,o++){let u=(l+.5)/64,d=(c+.5)/64,f=(a+.5)/64,p=0,m=1,h=0;for(let e=0,t=4;e<3;e++,t*=2,m*=.6)p+=m*s(u*t,d*t,f*t,t,101+e),h+=m;t[o]=p/h,t[o]<r&&(r=t[o]),t[o]>i&&(i=t[o]),e[4*o+1]=Math.round(255*n(u,d,f,4)),e[4*o+2]=Math.round(255*n(u,d,f,8)),e[4*o+3]=Math.round(255*n(u,d,f,16))}for(let n=0;n<t.length;n++)e[4*n]=Math.round(255*(t[n]-r)/(i-r));return l={N:64,data:e},l}function u(e,t,i,a,o){let s=e.N,c=e.data,l=t*s-.5,u=i*s-.5,d=a*s-.5,f=Math.floor(l),p=Math.floor(u),m=Math.floor(d),h=l-f,g=u-p,_=d-m,v=n(f,s),y=n(f+1,s),b=n(p,s),x=n(p+1,s),S=n(m,s),C=n(m+1,s),w=4*((S*s+b)*s+v),T=4*((S*s+b)*s+y),E=4*((S*s+x)*s+v),D=4*((S*s+x)*s+y),O=4*((C*s+b)*s+v),k=4*((C*s+b)*s+y),A=4*((C*s+x)*s+v),j=4*((C*s+x)*s+y);for(let e=0;e<4;e++){let t=r(c[w+e],c[T+e],h),n=r(c[E+e],c[D+e],h),i=r(c[O+e],c[k+e],h),a=r(c[A+e],c[j+e],h);o[e]=r(r(t,n,g),r(i,a,g),_)/255}return o}export function cloudStorms(e=0,n=null,r=`year`,i=CLOUDS){let a=[],o=(e|0)^1540483477,s=n?.slp?.[r],c=n?.P?.[r],l=n?.Tsea?.[r]??n?.T?.[r],u=n?.sea,d=(e,t)=>{let n=Math.PI/180;return[-Math.cos(t*n+Math.PI)*Math.cos(e*n),Math.sin(e*n),Math.sin(t*n+Math.PI)*Math.cos(e*n)]},f=(e,t,n)=>a.every(r=>{let i=d(e,t);return Math.acos(Math.min(1,i[0]*r[0]+i[1]*r[1]+i[2]*r[2]))*180/Math.PI>n});if(s){let e=new Float32Array(180);for(let t=0;t<180;t++){let n=0;for(let e=0;e<360;e++)n+=s[t*360+e];e[t]=n/360}let n=[];for(let t=0;t<180;t++){let r=90-(t+.5),i=Math.abs(r);if(!(i<35||i>68))for(let i=0;i<360;i+=2){let a=s[t*360+i]-e[t];if(a>-2)continue;let o=!0;for(let n=-5;n<=5&&o;n++)for(let r=-8;r<=8;r++){let c=t+n;if(!(c<0||c>=180)&&s[c*360+((i+r)%360+360)%360]-e[c]<a){o=!1;break}}o&&n.push([a,r,i+.5-180])}}n.sort((e,t)=>e[0]-t[0]);for(let[e,r,s]of n){if(a.length>=Math.ceil(i.storms/2))break;f(r,s,18)&&a.push([...d(r,s),Math.sign(r)*Math.min(1,.5+.06*-e),1.1+.4*t(a.length,3,7,o)])}}for(let e=0;a.length<i.storms&&e<400;e++){let n=t(e,1,2,o)<.5,r=(36+30*t(e,3,5,o))*(n?1:-1),i=t(e,7,9,o)*360-180;if(c){let n=Math.min(179,Math.floor(90-r))*360+Math.min(359,Math.floor(i+180));if(t(e,21,23,o)>.25+.75*(1-Math.exp(-(c[n]||0)/60)))continue}f(r,i,16)&&a.push([...d(r,i),(n?1:-1)*(.35+.55*t(e,11,13,o)**1.5),.6+.7*t(e,17,19,o)])}let p=0;for(let e=0;p<i.tropical&&e<600&&l;e++){let n=t(e,31,2,o)<.5,r=(8+16*t(e,33,5,o))*(n?1:-1),i=t(e,37,9,o)*360-180,s=Math.min(179,Math.floor(90-r))*360+Math.min(359,Math.floor(i+180));u&&u[s]!==1||!(l[s]>=27)||!f(r,i,12)||a.length>=16||(a.push([...d(r,i),(n?1:-1)*(.8+.2*t(e,41,13,o)),.32+.12*t(e,43,19,o)]),p++)}return a.slice(0,16)}export const CLOUD_GLSL=`
#if __VERSION__ >= 300
uniform highp sampler3D uCloudNoise; uniform sampler2D uCloudCover, uCloudWind;
uniform float uCloudScale, uCloudStretch, uCloudWarp1, uCloudWarp2, uCloudW0, uCloudW1, uCloudW2, uCloudContrast;
uniform vec4 uCloudAA; uniform float uCloudEdge[4], uCloudQ[20], uCloudVeil, uCloudVeilWidth, uCloudErosion, uCloudDetail, uCloudSharp;
uniform float uCloudLowScale, uCloudConvScale, uCloudCirrusScale, uCloudStreakFront, uCloudStreakCirrus, uCloudWindFull;
uniform float uCloudTime, uCloudDrift, uCloudEvolve, uCloudFlowPeriod, uCloudFlowKm, uCloudStormKm, uCloudStormTwist, uCloudStormCover, uCloudTropicalTwist;
uniform vec2 uCloudFlowLat; uniform vec3 uCloudStreakLat, uCloudSeason; uniform float uCloudCirrusWarp, uCloudCirrusFine; uniform float uCloudWeatherScale, uCloudWeatherAmp, uCloudStreakVary; uniform float uCloudBillow, uCloudRelief, uCloudThick, uCloudThinOp, uCloudThinGrey;
/** The drift's turn rate at a latitude (radians): west in the trades, east in the westerlies, the speed on the ground
 *  from the profile (gentle in the tropics, strongest ~52°, reaching far north), the turn that speed over the latitude's circle. */
float cloudDriftRate(float lat) {
    float d = degrees(lat), v = -0.55 * exp(-(d / 20.0) * (d / 20.0)) + 0.95 * exp(-((abs(d) - 52.0) / 22.0) * ((abs(d) - 52.0) / 22.0));
    return v / max(cos(lat), 0.2);
}
uniform vec4 uCloudStorm[16]; uniform float uCloudStormSize[16]; uniform int uCloudStorms;
const mat3 cloudM3 = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
vec4 cloudN(vec3 p) { return texture(uCloudNoise, p); }
float cloudR(vec3 p) { return texture(uCloudNoise, p).r; }
vec3 cloudV3(vec3 a, vec3 o) { return vec3(cloudR(a + o), cloudR(a.yzx + o.yzx), cloudR(a.zxy + o.zxy)) - 0.5; }
/** A layer's cut through its noise for cover c, by the noise's quantiles (5, 25, 50, 75, 95 %): cloud over about c;
 *  under 5 % on past the 95 % quantile, toward none — a layer thins out as its cover goes, never cut off. */
float cloudCut(int k, float c) {
    float u = clamp(1.0 - c, 0.05, 1.0);
    float a = uCloudQ[5 * k], b = uCloudQ[5 * k + 1], m = uCloudQ[5 * k + 2], d = uCloudQ[5 * k + 3], e = uCloudQ[5 * k + 4];
    return u < 0.25 ? mix(a, b, (u - 0.05) / 0.2) : u < 0.5 ? mix(b, m, (u - 0.25) / 0.25) : u < 0.75 ? mix(m, d, (u - 0.5) / 0.25) : u < 0.95 ? mix(d, e, (u - 0.75) / 0.2) : mix(e, e + 2.0 * (e - d), (u - 0.95) / 0.05);
}
float cloudStep(float n, float cut, float e) { float t = clamp((n - (cut - e)) / (2.0 * e), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
/** The unit sphere's point for texture coordinates (u east from −180°, v up from the south pole), as SphereGeometry. */
vec3 cloudPoint(vec2 uv) {
    float phi = uv.x * 6.283185307, th = 3.141592654 * (1.0 - uv.y);
    return vec3(-cos(phi) * sin(th), cos(th), sin(phi) * sin(th));
}
/** The four layers' raw noise (low, convective, frontal, cirrus) at q0 (the noise's space) at time tm — the warps moving
 *  through the noise each its own way, so the shapes evolve; Wq the wind's way in the noise's space (× its strength). */
vec4 cloudRaw(vec3 q0, vec3 r, vec3 Wq, float ss, float px, float tm, vec4 need, float fast, out vec3 wOut) {
    float sc = uCloudScale, N = float(textureSize(uCloudNoise, 0).x), ev = tm * uCloudEvolve;
    vec3 w = q0 + uCloudWarp2 * r + ev * vec3(0.15, -0.1, 0.3);
    wOut = w;
    // (only the layers with cover here — the rest are clear; a shadow's pass, fast, without the wind's smear)
    float nF = 0.0, nL = 0.0, nC = 0.0, nR = 0.0;
    if (need.z > 0.5) {
        vec3 sf = Wq * (uCloudStreakFront / 6371.0) * 0.5;
        float n = uCloudW0 * (fast > 0.5 ? cloudR(w * 0.5) : 0.25 * cloudR(w * 0.5 - sf) + 0.5 * cloudR(w * 0.5) + 0.25 * cloudR(w * 0.5 + sf));
        vec3 a1 = cloudM3 * w * 1.03; n += uCloudW1 * cloudR(a1 + vec3(0.4, 0.0, 0.0));
        vec3 a2 = cloudM3 * w * 2.07; float f2 = clamp(px * sc * N * 2.07 - 0.5, 0.0, 1.0);
        n += uCloudW2 * mix(cloudR(a2.yzx + vec3(0.7, 0.0, 0.0)), 0.5, f2);
        float ws = uCloudW0 + uCloudW1 + uCloudW2; nF = 0.5 + (n - 0.5 * ws) / ws * uCloudContrast;
    }
    if (need.x > 0.5) {
    vec3 ql = q0 * uCloudLowScale + 0.3 * r;
    float fl = clamp(px * sc * N * uCloudLowScale * 0.5 - 0.5, 0.0, 1.0);
    nL = 0.6 * mix(cloudN(ql * 0.5 + vec3(0.21, 0.0, 0.0)).b, 0.48, fl) + 0.4 * cloudR(q0 * 0.7 + vec3(0.5, 0.13, 0.0) + 0.5 * ev * vec3(0.3, 0.0, 0.4));
    }
    if (need.y > 0.5) {
    vec3 qc = q0 * uCloudConvScale + 0.5 * r;
    float fc = clamp(px * sc * N * uCloudConvScale * 0.5 - 0.5, 0.0, 1.0);
    nC = 0.55 * mix(cloudN(qc * 0.5 + vec3(0.0, 0.37, 0.0) + 1.5 * ev * vec3(0.0, 0.3, 0.2)).a, 0.48, fc) + 0.45 * cloudR(q0 * 0.9 + vec3(0.0, 0.0, 0.61) + ev * vec3(-0.3, 0.2, 0.0));
    }
    if (need.w > 0.5) {
    vec3 qr = (q0 + uCloudCirrusWarp * r) * uCloudCirrusScale + vec3(0.77, 0.0, 0.33) + ev * vec3(0.2, 0.3, -0.2), sr = Wq * uCloudCirrusScale * (uCloudStreakCirrus / 6371.0) * 0.25;
    // (three taps along the wind, half again as far apart as five were: the same streaks' length)
    for (int k = -1; k <= 1; k++) nR += (1.0 - uCloudCirrusFine) * cloudR(qr + float(k) * 1.6 * sr) + uCloudCirrusFine * cloudR(qr * 2.3 + vec3(0.13, 0.57, 0.0) + float(k) * 1.6 * sr * 2.3);
    nR = 0.5 + (nR / 3.0 - 0.5) * (1.0 + 0.8 * ss);
    }
    return vec4(nL, nC, nF, nR);
}
/** The four layers' densities (low, convective, frontal, cirrus) at p (the unit sphere, y north), uv its texture
 *  coordinates; px a screen pixel on the unit sphere; veil: the frontal layer's thin cloud. Over time the shapes evolve
 *  and flow along the climate's wind (a flow map: two phases, half a period apart, cross-faded). lit 0 (a phone): the
 *  billows' relief not worked out (it lights them only). */
vec4 cloudLayers(vec3 p, vec2 uv, float px, float fast, float lit, out float veil, out vec2 look) {
    vec4 cv = texture(uCloudCover, vec2(uv.x, 1.0 - uv.y)), wd = texture(uCloudWind, vec2(uv.x, 1.0 - uv.y));
    vec3 east = normalize(vec3(p.z + 1e-6, 0.0, -p.x)), north = cross(p, east);
    vec2 uvw = (wd.rg - 0.5) * 80.0;
    float speed = length(uvw);
    vec3 W = speed > 1e-3 ? (uvw.x * east + uvw.y * north) / speed : east, Lt = normalize(north - east);
    float lat = asin(clamp(p.y, -1.0, 1.0));
    // (smeared along the wind: the jets' streets toward the mid-latitudes, broken cells — not ribbons — in the trades)
    float ss = smoothstep(0.5, uCloudWindFull, speed) * mix(uCloudStreakLat.x, 1.0, smoothstep(uCloudStreakLat.y, uCloudStreakLat.z, abs(degrees(lat))));
    float flowLat = mix(uCloudFlowLat.x, uCloudFlowLat.y, smoothstep(10.0, 45.0, abs(degrees(lat))));
    // (the storms: the point turned about each centre, more the nearer — Rodrigues' rotation — and cloudier there)
    for (int i = 0; i < 16; i++) {
        if (i >= uCloudStorms) break;
        // (each storm where the drift has carried it — cloudStormsAt, on the CPU once a frame)
        // (its reach 2.2 of its sizes — the largest's ~33°: past it, none; its turn and cloud fading to nothing there)
        vec3 C = uCloudStorm[i].xyz; float dt = dot(C, p);
        if (dt < 0.83) continue;
        float r = acos(min(1.0, dt)) / (uCloudStormKm * uCloudStormSize[i] / 6371.0);
        if (r > 2.2) continue;
        float g = (exp(-r * r) - 7.907e-3) / (1.0 - 7.907e-3), th = uCloudStormTwist * uCloudStorm[i].w * g * (uCloudStormSize[i] < 0.6 ? uCloudTropicalTwist : 1.0), co = cos(th), si = sin(th);
        p = p * co + cross(C, p) * si + C * dt * (1.0 - co);
        float boost = uCloudStormCover * abs(uCloudStorm[i].w) * g;
        if (uCloudStormSize[i] < 0.6) cv.g = min(1.0, cv.g + 3.0 * boost); else cv.b = min(1.0, cv.b + boost);
        cv.a = min(1.0, cv.a + 0.5 * boost); ss *= 1.0 - g;
    }
    float sc = uCloudScale;
    vec3 q0 = vec3(p.x, p.y * uCloudStretch, p.z) * sc + uCloudSeason;
    // (the weather: whole regions cloudier or clearer, and streakier or not — the noise far larger, slowly evolving)
    vec3 qw = q0 * uCloudWeatherScale + uCloudTime * uCloudEvolve * vec3(0.12, 0.05, -0.08);
    float wk = clamp((cloudR(qw + vec3(0.57, 0.11, 0.39)) - 0.5) * 2.5, -1.0, 1.0), wk2 = clamp((cloudR(qw * 1.7 + vec3(0.31, 0.83, 0.07)) - 0.5) * 2.5, -1.0, 1.0);
    cv = clamp(cv * (1.0 + uCloudWeatherAmp * wk), 0.0, 1.0);
    ss *= 1.0 - uCloudStreakVary * smoothstep(0.4, -0.4, wk2);
    // (the layers with cover here — none: clear sky, nothing more to work out; a shadow's pass without the cirrus)
    vec4 need = step(vec4(0.01), cv) * vec4(1.0, 1.0, 1.0, 1.0 - fast), fadeOut = smoothstep(vec4(0.01), vec4(0.04), cv);
    veil = 0.0; look = vec2(1.0, 0.0);
    if (need.x + need.y + need.z + need.w < 0.5) return vec4(0.0);
    vec3 Wn = vec3(W.x, W.y * uCloudStretch, W.z) * sc, Wq = Wn * ss;
    // (the flow: each phase's pattern carried along the wind for a period, the two half a period apart and cross-faded —
    // smoothly, sin²; each period a fresh place in the noise (no pattern comes round again), entered and left unseen)
    float ph = uCloudTime / uCloudFlowPeriod, ca = floor(ph), cb = floor(ph + 0.5), fa = ph - ca, fb = ph + 0.5 - cb;
    float wa = sin(3.141592654 * fa); wa *= wa; float wb = 1.0 - wa;
    vec3 oa = fract(ca * vec3(0.7548776662, 0.5698402910, 0.4142135624)), ob = fract(cb * vec3(0.7548776662, 0.5698402910, 0.4142135624));
    // (the flow's way and distance a period: the climate's wind, and the drift east or west by latitude — reset each
    // period like the wind's, so it never shears the clouds into threads as a turn by latitude did)
    // (the warp of a warp, once — both phases flow through it)
    float ev0 = uCloudTime * uCloudEvolve;
    vec3 wq = cloudV3(q0 * 0.5 + ev0 * vec3(0.6, 0.2, -0.3), vec3(0.11, 0.53, 0.77));
    vec3 wr = cloudV3(q0 * 0.5 + uCloudWarp1 * wq + ev0 * vec3(-0.4, 0.5, 0.25), vec3(0.29, 0.91, 0.37));
    vec3 L = Wn * speed * flowLat * (uCloudFlowKm / 6371.0) + vec3(east.x, east.y * uCloudStretch, east.z) * sc * (uCloudDrift * cloudDriftRate(lat) * cos(lat) * uCloudFlowPeriod), wA = vec3(0.0), wB = vec3(0.0);
    vec4 nA = vec4(0.0), nB = vec4(0.0);
    if (wa > 0.001) nA = cloudRaw(q0 + oa - L * (fa - 0.5), wr, Wq, ss, px, uCloudTime, need, fast, wA);
    if (wb > 0.001) nB = cloudRaw(q0 + ob - L * (fb - 0.5), wr, Wq, ss, px, uCloudTime, need, fast, wB);
    vec4 med = vec4(uCloudQ[2], uCloudQ[7], uCloudQ[12], uCloudQ[17]);
    float nw = sqrt(wa * wa + wb * wb);
    vec4 n = med + (wa * nA + wb * nB - med) / nw;
    // (each layer cut by its cover; the frontal one crisp, a veil under it, its edges eroded)
    // (each edge its own width, or about two pixels where that is sharper)
    vec4 eW = max(vec4(uCloudEdge[0], uCloudEdge[1], uCloudEdge[2], uCloudEdge[3]), uCloudAA * px);
    float cut = cloudCut(2, cv.b), dF = need.z * fadeOut.z * cloudStep(n.z, cut, eW.z);
    float tv = clamp((n.z - (cut - uCloudVeilWidth)) / uCloudVeilWidth, 0.0, 1.0);
    veil = fast > 0.5 ? 0.0 : uCloudVeil * tv * tv * fadeOut.z;
    float cutC = cloudCut(1, cv.g), dC = need.y * fadeOut.y * cloudStep(n.y, cutC, eW.y);
    vec4 dens = vec4(need.x * fadeOut.x * cloudStep(n.x, cloudCut(0, cv.r), eW.x), dC, pow(dF, uCloudSharp), need.w * fadeOut.w * cloudStep(n.w, cloudCut(3, cv.a), eW.w));
    // (a shadow's pass: done — its billows are too faint to matter)
    if (fast > 0.5 || dF + dC <= 0.0) return dens;
    // (the billows: the cellular detail — cauliflower edges where it is low, its relief lit from the north-west — each
    // phase's own, cross-faded as the shapes are)
    float N = float(textureSize(uCloudNoise, 0).x), D = uCloudDetail * 0.5;
    float fe = clamp(px * sc * N * D - 0.5, 0.0, 1.0);
    vec3 lq = normalize(vec3(Lt.x, Lt.y * uCloudStretch, Lt.z)) * (0.25 / (16.0 * D));
    vec2 bA = vec2(0.45), bB = vec2(0.45);
    if (wa > 0.02) { vec4 e = cloudN(wA * D); bA = vec2(e.g * 0.625 + e.b * 0.25 + e.a * 0.125); if (lit > 0.5) { vec4 e2 = cloudN((wA + lq) * D); bA.y = e2.g * 0.625 + e2.b * 0.25 + e2.a * 0.125; } }
    if (wb > 0.02) { vec4 e = cloudN(wB * D); bB = vec2(e.g * 0.625 + e.b * 0.25 + e.a * 0.125); if (lit > 0.5) { vec4 e2 = cloudN((wB + lq) * D); bB.y = e2.g * 0.625 + e2.b * 0.25 + e2.a * 0.125; } }
    vec2 bb = clamp(0.45 + (wa * (bA - 0.45) + wb * (bB - 0.45)) / nw, 0.0, 1.0);
    float B = mix(bb.x, 0.45, fe), B2 = mix(bb.y, 0.45, fe);
    if (dF > 0.0 && dF < 1.0) {
        float k = mix(B, 1.0 - B, uCloudBillow) * uCloudErosion * (1.0 - dF);
        dF = clamp((dF - k) / (1.0 - k + 1e-6), 0.0, 1.0);
    }
    dF = pow(dF, uCloudSharp);
    // (how thick: past its cut — thin edges, dense cores; and the relief's light)
    look = vec2(1.0 + uCloudRelief * (B - B2) * 6.0 * (1.0 - fe), max(smoothstep(cut, cut + uCloudThick, n.z) * step(0.001, dF), smoothstep(cutC, cutC + uCloudThick, n.y) * step(0.001, dC)));
    dens.z = dF;
    return dens;
}
/** A small step from p toward the light (the page's: from the north-west) on the sphere. */
vec3 cloudTowardLight(vec3 p, float stepL) {
    vec3 e = normalize(vec3(p.z + 1e-6, 0.0, -p.x)), n = cross(p, e);
    return normalize(p + stepL * normalize(n - e));
}
/** The clouds' colour and alpha at p (uv its texture coordinates, px a pixel): the layers over one another — low, then
 *  the convective and frontal (their thin edges greyer and more see-through, their cores denser and whiter, their billows
 *  lit — lit 0, a phone: not), then the cirrus. */
vec4 cloudColour(vec3 p, vec2 uv, float px, vec4 op, vec2 grey, float light, float lit) {
    float veil; vec2 look; vec4 d = cloudLayers(p, uv, px, 0.0, lit, veil, look);
    float th = look.y, aL = op.x * d.x, aC = op.y * d.y * (uCloudThinOp + (1.0 - uCloudThinOp) * th), aF = min(1.0, op.z * d.z * (uCloudThinOp + (1.0 - uCloudThinOp) * th) + veil * (1.0 - d.z)), aR = op.w * d.w;
    if (aL + aC + aF + aR <= 0.0) return vec4(0.0);
    float aM = max(aC, aF), gM = (uCloudThinGrey + (1.0 - uCloudThinGrey) * th) * (lit > 0.5 ? clamp(look.x, 1.0 - light, 1.0 + 0.5 * light) : 1.0);
    float pr = grey.x * aL, A = aL;
    pr = gM * aM + pr * (1.0 - aM); A = aM + A * (1.0 - aM);
    pr = grey.y * aR + pr * (1.0 - aR); A = aR + A * (1.0 - aR);
    float g = pr / max(A, 1e-4);
    return vec4(g, g, min(1.0, g * 1.02), A);
}
/** How much a cloud shades the ground at p (its layers but the cirrus). */
float cloudShade(vec3 p, vec2 uv, float px) { float v; vec2 l; vec4 d = cloudLayers(p, uv, px, 1.0, 0.0, v, l); return max(max(d.y, d.z), 0.7 * d.x); }
#endif
`;export function cloudPoint(e,t,n=[0,0,0]){let r=e*2*Math.PI,i=Math.PI*(1-t);return n[0]=-Math.cos(r)*Math.sin(i),n[1]=Math.cos(i),n[2]=Math.sin(r)*Math.sin(i),n}export function cloudStormsAt(e,t,n=CLOUDS){return e.map(([e,r,i,a,o])=>{let s=-t*driftRadPerS(n)*cloudDriftRate(Math.asin(Math.max(-1,Math.min(1,r)))),c=Math.cos(s),l=Math.sin(s);return[c*e-l*i,r,l*e+c*i,a,o]})}export function cloudDriftRate(e){let t=e*180/Math.PI;return(-.55*Math.exp(-((t/20)**2))+.95*Math.exp(-(((Math.abs(t)-52)/22)**2)))/Math.max(Math.cos(e),.2)}export const scaleOf=(e=CLOUDS)=>12742/e.sizeKm;export const driftRadPerS=(e=CLOUDS)=>e.driftDegPerS*Math.PI/180;export const cloudEdges=(e=CLOUDS)=>[e.edgeLow,e.edgeConv,e.edgeFront,e.edgeCirrus];export const cloudQuantileList=(e=CLOUDS)=>[...e.QLow,...e.QConv,...e.QFront,...e.QCirrus];const d=[0,0,0,0],f=[0,0,0,0],p=[0,.8,.6,-.8,.36,-.48,-.6,-.48,.64],m=(e,t,n,r,i)=>(i[0]=(p[0]*e+p[3]*t+p[6]*n)*r,i[1]=(p[1]*e+p[4]*t+p[7]*n)*r,i[2]=(p[2]*e+p[5]*t+p[8]*n)*r,i),h=[0,0,0],g=[0,0,0],_=[0,0,0],v=(e,t,n,r,i,a,o,s)=>(s[0]=u(e,t+i,n+a,r+o,d)[0]-.5,s[1]=u(e,n+a,r+o,t+i,d)[0]-.5,s[2]=u(e,r+o,t+i,n+a,d)[0]-.5,s),y=(e,t,n,r)=>u(e,t,n,r,d)[0];function b(e,t){let n=Math.max(.05,Math.min(1,1-t));return n<.25?r(e[0],e[1],(n-.05)/.2):n<.5?r(e[1],e[2],(n-.25)/.25):n<.75?r(e[2],e[3],(n-.5)/.25):n<.95?r(e[3],e[4],(n-.75)/.2):r(e[4],e[4]+2*(e[4]-e[3]),(n-.95)/.05)}const x=(t,n,r)=>e(n-r,n+r,t);function S(e,t,n,r,i){let a=t*e.w-.5,o=(1-n)*e.h-.5,s=Math.floor(a),c=Math.max(0,Math.min(e.h-2,Math.floor(o))),l=a-s,u=Math.max(0,Math.min(1,o-c)),d=(s%e.w+e.w)%e.w,f=(d+1)%e.w,p=4*(c*e.w+d),m=4*(c*e.w+f),h=4*((c+1)*e.w+d),g=4*((c+1)*e.w+f),_=(e,t)=>((e[p+t]*(1-l)+e[m+t]*l)*(1-u)+(e[h+t]*(1-l)+e[g+t]*l)*u)/255;for(let t=0;t<4;t++)r[t]=_(e.cover,t);i[0]=(_(e.wind,0)-.5)*80,i[1]=(_(e.wind,1)-.5)*80}function C(e,t,n,r,i,a,o){let s=i*a.evolve,c=v(e,t*.5+s*.6,n*.5+s*.2,r*.5-s*.3,.11,.53,.77,h);return v(e,t*.5+a.warp1*c[0]-s*.4,n*.5+a.warp1*c[1]+s*.5,r*.5+a.warp1*c[2]+s*.25,.29,.91,.37,o)}function w(e,t,n,r,i,a,o,s,c,l,d,p,h,v=T,b=!1,x=C(e,t,n,r,l,d,g)){let S=scaleOf(d),w=e.N,E=l*d.evolve,D=t+d.warp2*x[0]+E*.15,O=n+d.warp2*x[1]-E*.1,k=r+d.warp2*x[2]+E*.3,A=d.streakFrontKm/6371*.5;if(h[0]=D,h[1]=O,h[2]=k,p[0]=p[1]=p[2]=p[3]=0,v[2]){let t=d.w0*(b?y(e,D*.5,O*.5,k*.5):.25*y(e,D*.5-i*A,O*.5-a*A,k*.5-o*A)+.5*y(e,D*.5,O*.5,k*.5)+.25*y(e,D*.5+i*A,O*.5+a*A,k*.5+o*A));m(D,O,k,1.03,_),t+=d.w1*y(e,_[0]+.4,_[1],_[2]),m(D,O,k,2.07,_);let n=Math.max(0,Math.min(1,c*S*w*2.07-.5));t+=d.w2*((1-n)*y(e,_[1]+.7,_[2],_[0])+n*.5);let r=d.w0+d.w1+d.w2;p[2]=.5+(t-.5*r)/r*d.contrast}if(v[0]){let i=t*d.lowScale+.3*x[0],a=n*d.lowScale+.3*x[1],o=r*d.lowScale+.3*x[2],s=Math.max(0,Math.min(1,c*S*w*d.lowScale*.5-.5));p[0]=.6*((1-s)*u(e,i*.5+.21,a*.5,o*.5,f)[2]+s*.48)+.4*y(e,t*.7+.5+.15*E,n*.7+.13,r*.7+.2*E)}if(v[1]){let i=t*d.convScale+.5*x[0],a=n*d.convScale+.5*x[1],o=r*d.convScale+.5*x[2],s=Math.max(0,Math.min(1,c*S*w*d.convScale*.5-.5));p[1]=.55*((1-s)*u(e,i*.5,a*.5+.37+.45*E,o*.5+.3*E,f)[3]+s*.48)+.45*y(e,t*.9-.3*E,n*.9+.2*E,r*.9+.61)}if(v[3]){let c=(t+d.cirrusWarp*x[0])*d.cirrusScale+.77+.2*E,l=(n+d.cirrusWarp*x[1])*d.cirrusScale+.3*E,u=(r+d.cirrusWarp*x[2])*d.cirrusScale+.33-.2*E,f=d.cirrusScale*d.streakCirrusKm/6371*.25,m=0;for(let t=-1;t<=1;t++){let n=1.6*t*f;m+=(1-d.cirrusFine)*y(e,c+n*i,l+n*a,u+n*o)+d.cirrusFine*y(e,c*2.3+.13+n*i*2.3,l*2.3+.57+n*a*2.3,u*2.3+n*o*2.3)}p[3]=.5+(m/3-.5)*(1+.8*s)}return p}const T=[1,1,1,1],E=[0,0,0,0],D=[0,0,0,0],O=[0,0,0,0],k=[0,0],A=[0,0,0,0],j=[0,0,0,0],ee=[0,0,0],te=[0,0,0],M=[0,0],N=[0,0];export function cloudLayersAt(t,n,i,a,o,s,c,l,d=0,p=CLOUDS,m=[0,0,0,0,0,1,0],h=!1){let _=cloudNoiseTexture(),v=O;S(c,a,o,v,k);let T=i+1e-6,P=-t,ne=Math.hypot(T,P);T/=ne,P/=ne;let re=n*P,ie=i*T-t*P,ae=-n*T,F=Math.hypot(k[0],k[1]),oe=T,se=0,ce=P;F>.001&&(oe=(k[0]*T+k[1]*re)/F,se=k[1]*ie/F,ce=(k[0]*P+k[1]*ae)/F);let I=Math.asin(Math.max(-1,Math.min(1,n))),L=e(.5,p.windFull,F)*r(p.streakLat[0],1,e(p.streakLat[1],p.streakLat[2],Math.abs(I*180/Math.PI))),le=re-T,ue=ie,de=ae-P;{let e=Math.hypot(le,ue,de);le/=e,ue/=e,de/=e}let fe=r(p.flowLat[0],p.flowLat[1],e(10,45,Math.abs(I*180/Math.PI))),R=t,z=n,B=i;for(let[e,t,n,r,i]of l){let a=-d*driftRadPerS(p)*cloudDriftRate(Math.asin(Math.max(-1,Math.min(1,t)))),o=Math.cos(a)*e-Math.sin(a)*n,s=Math.sin(a)*e+Math.cos(a)*n,c=o*R+t*z+s*B;if(c<.83)continue;let l=Math.acos(Math.min(1,c))/(p.stormKm*i/6371);if(l>2.2)continue;let u=(Math.exp(-l*l)-.007907)/.992093,f=p.stormTwist*r*u*(i<.6?p.tropicalTwist:1),m=Math.cos(f),h=Math.sin(f),g=t*B-s*z,_=s*R-o*B,y=o*z-t*R,b=R*m+g*h+o*c*(1-m),x=z*m+_*h+t*c*(1-m),S=B*m+y*h+s*c*(1-m);R=b,z=x,B=S;let C=p.stormCover*Math.abs(r)*u;i<.6?v[1]=Math.min(1,v[1]+3*C):v[2]=Math.min(1,v[2]+C),v[3]=Math.min(1,v[3]+.5*C),L*=1-u}let pe=c.offset??[0,0,0],V=scaleOf(p),H=R*V+pe[0],U=z*p.stretch*V+pe[1],W=B*V+pe[2];{let t=d*p.evolve,n=H*p.weatherScale+.12*t,r=U*p.weatherScale+.05*t,i=W*p.weatherScale-.08*t,a=Math.max(-1,Math.min(1,(y(_,n+.57,r+.11,i+.39)-.5)*2.5)),o=Math.max(-1,Math.min(1,(y(_,n*1.7+.31,r*1.7+.83,i*1.7+.07)-.5)*2.5));for(let e=0;e<4;e++)v[e]=Math.max(0,Math.min(1,v[e]*(1+p.weatherAmp*a)));L*=1-p.streakVary*e(.4,-.4,o)}let G=E,K=D;for(let t=0;t<4;t++)G[t]=+(v[t]>=.01),K[t]=e(.01,.04,v[t]);if(h&&(G[3]=0),m[0]=m[1]=m[2]=m[3]=m[4]=0,m[5]=1,m[6]=0,!(G[0]||G[1]||G[2]||G[3]))return m;let me=oe*V,he=se*p.stretch*V,ge=ce*V,_e=d/p.flowPeriod,ve=Math.floor(_e),ye=Math.floor(_e+.5),be=_e-ve,xe=_e+.5-ye,Se=Math.sin(Math.PI*be),q=Se*Se,J=1-q,Y=e=>e-Math.floor(e),Ce=[Y(ve*.7548776662),Y(ve*.569840291),Y(ve*.4142135624)],we=[Y(ye*.7548776662),Y(ye*.569840291),Y(ye*.4142135624)],Te=F*fe*p.flowKm/6371,Ee=driftRadPerS(p)*cloudDriftRate(I)*Math.cos(I)*p.flowPeriod,De=me*Te+T*V*Ee,Oe=he*Te,ke=ge*Te+P*V*Ee,Ae=C(_,H,U,W,d,p,g);q>.001?w(_,H+Ce[0]-De*(be-.5),U+Ce[1]-Oe*(be-.5),W+Ce[2]-ke*(be-.5),me*L,he*L,ge*L,L,s,d,p,A,ee,G,h,Ae):A.fill(0),J>.001?w(_,H+we[0]-De*(xe-.5),U+we[1]-Oe*(xe-.5),W+we[2]-ke*(xe-.5),me*L,he*L,ge*L,L,s,d,p,j,te,G,h,Ae):j.fill(0);let je=Math.sqrt(q*q+J*J),Me=[p.QLow[2],p.QConv[2],p.QFront[2],p.QCirrus[2]],X=[0,0,0,0];for(let e=0;e<4;e++)X[e]=Me[e]+(q*A[e]+J*j[e]-Me[e])/je;let Ne=b(p.QFront,v[2]),Z=G[2]*K[2]*x(X[2],Ne,Math.max(p.edgeFront,p.aa[2]*s)),Pe=Math.max(0,Math.min(1,(X[2]-(Ne-p.veilWidth))/p.veilWidth));m[4]=h?0:p.veil*Pe*Pe*K[2];let Fe=b(p.QConv,v[1]);if(m[0]=G[0]*K[0]*x(X[0],b(p.QLow,v[0]),Math.max(p.edgeLow,p.aa[0]*s)),m[1]=G[1]*K[1]*x(X[1],Fe,Math.max(p.edgeConv,p.aa[1]*s)),m[2]=Z**+p.sharp,m[3]=G[3]*K[3]*x(X[3],b(p.QCirrus,v[3]),Math.max(p.edgeCirrus,p.aa[3]*s)),h||Z+m[1]<=0)return m;let Q=p.detail*.5,$=Math.max(0,Math.min(1,s*V*_.N*Q-.5)),Ie=le,Le=ue*p.stretch,Re=de,ze=.25/(16*Q)/Math.hypot(Ie,Le,Re),Be=(e,t)=>(u(_,e[0]*Q,e[1]*Q,e[2]*Q,f),t[0]=f[1]*.625+f[2]*.25+f[3]*.125,u(_,(e[0]+Ie*ze)*Q,(e[1]+Le*ze)*Q,(e[2]+Re*ze)*Q,f),t[1]=f[1]*.625+f[2]*.25+f[3]*.125,t),Ve=q>.02?Be(ee,M):(M[0]=M[1]=.45,M),He=J>.02?Be(te,N):(N[0]=N[1]=.45,N),Ue=Math.max(0,Math.min(1,.45+(q*(Ve[0]-.45)+J*(He[0]-.45))/je)),We=Math.max(0,Math.min(1,.45+(q*(Ve[1]-.45)+J*(He[1]-.45))/je)),Ge=(1-$)*Ue+$*.45,Ke=(1-$)*We+$*.45;if(Z>0&&Z<1){let e=r(Ge,1-Ge,p.billow)*p.erosion*(1-Z);Z=Math.max(0,Math.min(1,(Z-e)/(1-e+1e-6)))}return m[2]=Z**+p.sharp,m[5]=1+p.relief*(Ge-Ke)*6*(1-$),m[6]=Math.max(m[2]>.001?e(Ne,Ne+p.thick,X[2]):0,m[1]>.001?e(Fe,Fe+p.thick,X[1]):0),m}export function cloudQuantiles(e=2e4,t=CLOUDS){let n=cloudNoiseTexture(),r=[[],[],[],[]],i=[0,0,0],a=[0,0,0,0],o=[0,0,0],s=scaleOf(t);for(let c=0;c<e;c++){cloudPoint(Math.random(),1-Math.acos(2*Math.random()-1)/Math.PI,i),w(n,i[0]*s,i[1]*t.stretch*s,i[2]*s,0,0,0,0,0,0,t,a,o);for(let e=0;e<4;e++)r[e].push(a[e])}return r.map(e=>(e.sort((e,t)=>e-t),[.05,.25,.5,.75,.95].map(t=>+e[Math.floor(t*(e.length-1))].toFixed(3))))}function P(e,t,n,r,i){let a=n+1e-6,o=-e,s=Math.hypot(a,o);a/=s,o/=s;let c=t*o,l=n*a-e*o,u=-t*a,d=c-a,f=l,p=u-o,m=Math.hypot(d,f,p);d/=m,f/=m,p/=m;let h=e+r*d,g=t+r*f,_=n+r*p,v=Math.hypot(h,g,_);return i[0]=h/v,i[1]=g/v,i[2]=_/v,i}export function cloudGrid(e,t,n,r=CLOUDS,i=2048){let a=Math.min(n,i),o=a>>1,s=2*Math.PI/a,c=new Float32Array(3*a*o),l=[0,0,0],u=[0,0,0],d=[0,0,0,0,0,1,0];for(let n=0;n<o;n++)for(let i=0;i<a;i++){let u=(i+.5)/a,f=1-(n+.5)/o,p=3*(n*a+i);cloudPoint(u,f,l),cloudLayersAt(l[0],l[1],l[2],u,f,s,e,t,0,r,d);let m=d[0],h=d[1],g=d[2],_=d[3],v=d[4],y=d[6],b=r.thinOp+(1-r.thinOp)*y,x=r.opLow*m,S=r.opConv*h*b,C=Math.min(1,r.opFront*g*b+v*(1-g)),w=r.opCirrus*_,T=Math.max(S,C),E=(r.thinGrey+(1-r.thinGrey)*y)*Math.max(1-r.light,Math.min(1+.5*r.light,d[5])),D=r.greyLow*x,O=x;D=E*T+D*(1-T),O=T+O*(1-T),D=r.greyCirrus*w+D*(1-w),O=w+O*(1-w),c[p]=O,c[p+1]=O>0?D/O:1,c[p+2]=Math.max(d[1],d[2],.7*d[0])}let f=new Float32Array(a*o),p=r.shadowKm/6371;for(let e=0;e<o;e++)for(let t=0;t<a;t++){cloudPoint((t+.5)/a,1-(e+.5)/o,l),P(l[0],l[1],l[2],p,u);let n=(Math.atan2(u[2],-u[0])/(2*Math.PI)%1+1)%1,r=1-Math.acos(Math.max(-1,Math.min(1,u[1])))/Math.PI,i=n*a-.5,s=Math.max(0,Math.min(o-1,(1-r)*o-.5)),d=Math.floor(i),m=Math.floor(s),h=i-d,g=s-m,_=(d%a+a)%a,v=(_+1)%a,y=Math.min(o-1,m+1);f[e*a+t]=(c[3*(m*a+_)+2]*(1-h)+c[3*(m*a+v)+2]*h)*(1-g)+(c[3*(y*a+_)+2]*(1-h)+c[3*(y*a+v)+2]*h)*g}for(let e=0;e<a*o;e++)c[3*e+2]=f[e];return{w:a,h:o,small:c}}function ne(e,t,n,r,i,a){let{w:o,h:s,small:c}=e,l=o/t,u=(n+.5)*l-.5,d=Math.max(0,Math.min(s-1,(r+.5)*l-.5)),f=Math.floor(u),p=Math.floor(d),m=u-f,h=d-p,g=(f%o+o)%o,_=(g+1)%o,v=Math.min(s-1,p+1),y=e=>(c[3*(p*o+g)+e]*(1-m)+c[3*(p*o+_)+e]*m)*(1-h)+(c[3*(v*o+g)+e]*(1-m)+c[3*(v*o+_)+e]*m)*h,b=y(0),x=i.shadow*y(2)*(1-b);return a[0]=y(1)*b,a[1]=b+x,a}export function cloudPicture(e,t,n=CLOUDS){let r=t>>1,i=new Uint8Array(4*t*r),a=[0,0];for(let o=0;o<r;o++)for(let r=0;r<t;r++){ne(e,t,r,o,n,a);let s=a[1],c=s>0?Math.round(255*a[0]/s):0,l=4*(o*t+r);i[l]=c,i[l+1]=c,i[l+2]=Math.min(255,Math.round(c*1.02)),i[l+3]=Math.round(255*s)}return i}export function cloudOver(e,t,n,r=CLOUDS){let i=n>>1,a=[0,0];for(let o=0;o<i;o++)for(let i=0;i<n;i++){if(ne(e,n,i,o,r,a),!(a[1]>0))continue;let s=a[1],c=255*a[0]/s,l=4*(o*n+i),u=Math.round(c),d=Math.min(255,Math.round(u*1.02)),f=Math.round(255*s)/255;t[l]=Math.round(t[l]*(1-f)+u*f),t[l+1]=Math.round(t[l+1]*(1-f)+u*f),t[l+2]=Math.round(t[l+2]*(1-f)+d*f)}}