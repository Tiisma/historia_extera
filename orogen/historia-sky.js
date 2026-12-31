/* Source and licences: https://github.com/Tiisma/historia_extera/tree/main/viewer/public/orogen */
import*as e from"three";const t=Math.PI/180,n=2048;export const HIGHEST=9;const r=e=>2+3.2*e;export function sunOver({up:e,east:n,north:r},i,a,o){let s=Math.max(-48,Math.min(48,i))*t,c=14*t*Math.tanh(i/12),l=(a-12)*15*t;return o.set(0,0,0).addScaledVector(e,Math.sin(s)*Math.sin(c)+Math.cos(s)*Math.cos(c)*Math.cos(l)).addScaledVector(n,-Math.cos(c)*Math.sin(l)).addScaledVector(r,Math.cos(s)*Math.sin(c)-Math.sin(s)*Math.cos(c)*Math.cos(l)).normalize()}export const AIR=`
    uniform vec3 uSun;
    float dayAt(vec3 up) { return smoothstep(-0.2, 0.2, dot(up, uSun)); }
    vec3 airOf(vec3 ray, vec3 up) {
        float high = dot(up, uSun), near = 0.5 + 0.5 * dot(ray, uSun);
        vec3 air = mix(vec3(0.03, 0.04, 0.075), vec3(0.5, 0.64, 0.84), dayAt(up));
        return mix(air, vec3(0.95, 0.58, 0.34), exp(-pow(high / 0.15, 2.0)) * (0.12 + 0.62 * near * near * near));
    }
    vec3 sunlight(float high) { return mix(vec3(1.0, 0.52, 0.27), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.36, high)); }`;export const CLOUD=`
    #define CLEAR 0.5
    #define FULL 0.95
    uniform sampler2D uClouds; uniform float uDrift, uCloudy, uCloudHigh;
    float cloudOver(vec3 up) {
        vec2 at = vec2(atan(-up.z, up.x) / 6.2831853 + 0.5 + uDrift, asin(clamp(up.y, -1.0, 1.0)) / 3.14159265 + 0.5);
        return textureLod(uClouds, at, 0.0).r;
    }`;export const SUNLIT=`
    uniform sampler2D uShade; uniform mat4 uShadeAt; uniform float uShadeTexel, uShaded, uShades; uniform bool uSoft;
    /** How much of the sun gets past the ground, from 0 to 1. */
    float sunAt(vec3 at, vec3 normal) {
        if (uShaded <= 0.0) return 1.0;
        vec3 spotAt = (uShadeAt * vec4(at + (2.2 * normal + uSun) * uShadeTexel, 1.0)).xyz;
        vec2 edge = min(spotAt.xy, 1.0 - spotAt.xy);
        if (min(edge.x, edge.y) <= 0.0) return 1.0;
        vec2 spot = spotAt.xy * uShades - 0.5, part = fract(spot), corner = floor(spot) + 0.5;
        float lit = 0.0;
        if (!uSoft) {
            for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
                float wide = (i == 0 ? 1.0 - part.x : part.x) * (j == 0 ? 1.0 - part.y : part.y);
                lit += wide * step(spotAt.z, textureLod(uShade, (corner + vec2(i, j)) / uShades, 0.0).r);
            }
            return mix(1.0, lit, uShaded * smoothstep(0.0, 0.08, min(edge.x, edge.y)));
        }
        // Sixteen dots, the outer ones by how far the place lies towards them.
        for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
            float wide = (i == -1 ? 1.0 - part.x : i == 2 ? part.x : 1.0) * (j == -1 ? 1.0 - part.y : j == 2 ? part.y : 1.0);
            lit += wide * step(spotAt.z, textureLod(uShade, (corner + vec2(i, j)) / uShades, 0.0).r);
        }
        return mix(1.0, lit / 9.0, uShaded * smoothstep(0.0, 0.08, min(edge.x, edge.y)));
    }
    /** The normal is the slope the light finds, and the lie the slope as it is drawn. Gives the share of the sun back too. */
    vec3 lightOn(vec3 at, vec3 up, vec3 normal, vec3 lie, out float sun) {
        float high = dot(up, uSun);
        sun = smoothstep(-0.02, 0.07, high) * sunAt(at, lie);
        if (uCloudy > 0.0) sun *= 1.0 - 0.5 * uCloudy * smoothstep(CLEAR, FULL, cloudOver(normalize(at + uSun * uCloudHigh / max(0.25, high))));
        // The eye gets used to a low sun, so the ground does not go dark with it at once.
        float lit = sun * max(0.0, dot(normal, uSun)) / (0.36 + 0.64 * max(0.0, high));
        return mix(vec3(0.17, 0.19, 0.29), vec3(0.34, 0.37, 0.43), dayAt(up)) * (0.6 + 0.4 * dot(normal, up)) + 0.76 * sunlight(high) * lit;
    }
    /** How dark it is: people light their lamps before the sun is quite down. */
    float nightAt(vec3 up) { return 1.0 - smoothstep(-0.06, 0.14, dot(up, uSun)); }`;export const NOISE=`
    float slope(ivec3 at, vec3 f) {
        uvec3 q = uvec3(at + 32768) * uvec3(1597334677u, 3812015801u, 2798796415u);
        uint h = (q.x ^ q.y ^ q.z) * 1597334677u;
        h ^= h >> 15u;
        return dot(vec3(uvec3(h, h >> 10u, h >> 20u) & 1023u) / 511.5 - 1.0, f);
    }
    /** From about 0 to 1, with features about one unit wide. */
    float noise(vec3 p) {
        ivec3 i = ivec3(floor(p)); vec3 f = fract(p), w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); ivec2 o = ivec2(0, 1);
        return 0.5 + 0.8 * mix(
            mix(mix(slope(i, f), slope(i + o.yxx, f - vec3(o.yxx)), w.x), mix(slope(i + o.xyx, f - vec3(o.xyx)), slope(i + o.yyx, f - vec3(o.yyx)), w.x), w.y),
            mix(mix(slope(i + o.xxy, f - vec3(o.xxy)), slope(i + o.yxy, f - vec3(o.yxy)), w.x), mix(slope(i + o.xyy, f - vec3(o.xyy)), slope(i + o.yyy, f - vec3(1.0)), w.x), w.y), w.z);
    }
    float cloth(vec3 p, int folds) {
        float total = 0.0, high = 0.5, all = 0.0;
        // Turned with every fold, so that the grain of none lines up with another's.
        for (int q = 0; q < folds; q++) {
            total += high * noise(p); all += high; high *= 0.52;
            p = 2.03 * mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * p + 11.7;
        }
        return total / all;
    }`;const i=`uniform mat4 uBack, uTurn; varying vec3 vRay;
    void main() { vRay = mat3(uTurn) * (uBack * vec4(position.xy, 1.0, 1.0)).xyz; gl_Position = vec4(position.xy, 0.0, 1.0); }`,a=(t,n,r,i)=>{let a=new e.Scene,o=new e.Mesh(new e.PlaneGeometry(2,2),new e.ShaderMaterial({vertexShader:t,fragmentShader:n,uniforms:r,...i}));return o.frustumCulled=!1,a.add(o),a};export function skyOver(t,o,s,c){let l=new e.Camera,u=new e.Vector3(0,1,0),d=t=>{let n=new e.WebGLRenderTarget(t,t,{minFilter:e.NearestFilter,magFilter:e.NearestFilter});return n.depthTexture=new e.DepthTexture(t,t,e.UnsignedIntType),n},f=1024,p=d(f);Object.assign(s,{uSun:{value:u},uClouds:{value:null},uDrift:{value:0},uCloudy:{value:0},uCloudHigh:{value:1},uShade:{value:p.depthTexture},uShadeAt:{value:new e.Matrix4},uShadeTexel:{value:1},uShaded:{value:0},uShades:{value:f},uSoft:{value:!0}});let m={uBack:{value:o.projectionMatrixInverse},uTurn:{value:o.matrixWorld},uFrom:{value:o.position}},h=a(i,`${AIR} uniform vec3 uFrom; uniform float uTall; varying vec3 vRay;
        void main() {
            vec3 ray = normalize(vRay); float far = length(uFrom), along = dot(uFrom, ray) / far;
            float low = (along < 0.0 ? far * sqrt(1.0 - along * along) : far) - ${c.toFixed(1)};
            vec3 up = normalize(uFrom + ray * max(0.0, -along * far));
            float thick = exp(-max(0.0, low) / (40.0 + 14.0 * uTall)) * (0.35 + 0.65 * exp(-3.0 * max(0.0, along)));
            vec3 colour = mix(vec3(0.02, 0.023, 0.035), airOf(ray, up), thick);
            float close = dot(ray, uSun), high = dot(up, uSun);
            colour += sunlight(high) * (smoothstep(0.99985, 0.99993, close) + 0.35 * thick * pow(max(0.0, close), 400.0) + 0.2 * thick * pow(max(0.0, close), 24.0)) * smoothstep(-0.12, 0.0, high);
            gl_FragColor = vec4(min(colour, 1.0), 1.0);
        }`,{...s,...m},{depthTest:!1,depthWrite:!1}),g=a(`varying vec2 vPlace; void main() { vPlace = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,`${NOISE} varying vec2 vPlace;
            void main() {
                float lon = (vPlace.x - 0.5) * 6.2831853, lat = (vPlace.y - 0.5) * 3.14159265;
                vec3 up = vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));
                vec3 bend = vec3(cloth(up * 2.6 + 3.0, 4), cloth(up * 2.6 + 17.0, 4), cloth(up * 2.6 + 41.0, 4)) - 0.5;
                vec3 at = vec3(up.x, up.y * 1.7, up.z) + 0.9 * bend;
                float cover = 0.62 * cloth(at * 5.0, 7) + 0.38 * cloth(at * 17.0 + bend * 6.0, 6);
                float bands = 0.05 * cos(lat * 2.0) * exp(-pow(lat / 0.12, 2.0)) + 0.045 * exp(-pow((abs(lat) - 0.95) / 0.25, 2.0)) - 0.05 * exp(-pow((abs(lat) - 0.42) / 0.16, 2.0));
                gl_FragColor = vec4(vec3(clamp((cover + bands - 0.5) * 2.6 + 0.42, 0.0, 1.0)), 1.0);
            }`,{},{depthTest:!1,depthWrite:!1}),_=()=>{let r=new e.WebGLRenderTarget(n,n/2,{depthBuffer:!1,wrapS:e.RepeatWrapping});return t.setRenderTarget(r),t.render(g,l),t.setRenderTarget(null),r.texture},v={uFolds:{value:6},uShell:{value:0},uNear:{value:new e.Vector2},uBehind:{value:new e.Vector3}},y=a(i,`${AIR} 
    #define CLEAR 0.5
    #define FULL 0.95
    uniform sampler2D uClouds; uniform float uDrift, uCloudy, uCloudHigh;
    float cloudOver(vec3 up) {
        vec2 at = vec2(atan(-up.z, up.x) / 6.2831853 + 0.5 + uDrift, asin(clamp(up.y, -1.0, 1.0)) / 3.14159265 + 0.5);
        return textureLod(uClouds, at, 0.0).r;
    } ${NOISE}
        uniform vec3 uFrom, uBehind; uniform vec2 uNear; uniform float uShell, uHaze; uniform int uFolds; varying vec3 vRay;
        void main() {
            vec3 ray = normalize(vRay); float b = dot(uFrom, ray), inside = b * b - uShell;
            if (inside < 0.0) discard;
            float t = uShell < 0.0 ? -b + sqrt(inside) : -b - sqrt(inside);
            if (t <= 0.0) discard;
            vec3 up = normalize(uFrom + ray * t);
            float cover = cloudOver(up), fine = 1.0 - smoothstep(500.0, 2600.0, t);
            if (cover < 0.15) discard;
            // Ragged from near, where the weather map is a blur.
            if (fine > 0.0 && uFolds > 0) cover += fine * 0.62 * (cloth(up * ${(c/26).toFixed(1)}, t < 160.0 ? uFolds : min(uFolds, 4)) - 0.5);
            float thick = smoothstep(CLEAR, FULL, cover), high = dot(up, uSun);
            // A side turned from the sun is darker: there is more cloud between them.
            float before = cloudOver(normalize(up + (uSun - up * high) * 0.006));
            float lit = clamp(1.0 - 1.5 * max(0.0, before - cloudOver(up)) - 0.18 * thick, 0.35, 1.0) * smoothstep(-0.1, 0.18, high);
            vec3 colour = mix(vec3(0.07, 0.08, 0.13), vec3(0.42, 0.47, 0.56), dayAt(up)) + sunlight(high) * 0.62 * lit;
            float haze = 1.0 - exp(-pow(t / uHaze, 3.0));
            float deep = t * dot(ray, uBehind);
            gl_FragDepth = clamp(0.5 + 0.5 * (uNear.x * deep + uNear.y) / -deep, 0.0, 1.0);
            // None right before the eye, or the ground could not be seen from among them.
            float alpha = 0.82 * thick * uCloudy * smoothstep(0.3 * uCloudHigh, 2.2 * uCloudHigh, t);
            gl_FragColor = vec4(mix(min(colour, 1.0), airOf(ray, up), 0.8 * haze), alpha * (1.0 - 0.5 * haze));
        }`,{...s,...m,...v},{transparent:!0,depthWrite:!1}),b=new e.OrthographicCamera(-1,1,1,-1,0,1),x=new e.Vector3,S=new e.Vector3,C=new e.Vector3,w=new e.ShaderMaterial({side:e.DoubleSide,colorWrite:!1,uniforms:{uTall:s.uTall},vertexShader:`attribute vec3 up; attribute vec2 tall; uniform float uTall;
            void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + up * (tall.x * uTall - tall.y), 1.0); }`,fragmentShader:`void main() {}`}),T=``,E=``,D=-1/0,O=10;return{set(e,t){O=e,s.uCloudy.value=+!!t,s.uDrift.value=O/24*.06},quality({shades:e,soft:t,folds:n}){s.uSoft.value=t,v.uFolds.value=n,e!==f&&(f=e,p.depthTexture.dispose(),p.dispose(),p=d(f),s.uShade.value=p.depthTexture,s.uShades.value=f,T=``)},aim(e,t){sunOver(e,t,O,u);let n=s.uCloudHigh.value=r(s.uTall.value),i=o.position.length();v.uShell.value=(i-c-n)*(i+c+n);let{elements:a}=o.projectionMatrix;v.uNear.value.set(a[10],a[14]),o.getWorldDirection(v.uBehind.value).negate()},shade(n,r,i,a,o,c){let l=u.dot(i);if(s.uShaded.value=l>0?1-e.MathUtils.smoothstep(a,3500,7e3):0,s.uShaded.value===0)return!1;let d=2**(Math.ceil(2*Math.log2(a))/2),m=2*d/f,h=48*m;S.crossVectors(Math.abs(u.y)<.9?C.set(0,1,0):C.set(1,0,0),u).normalize(),C.crossVectors(u,S);let g=Math.round(r.dot(S)/h)*h,_=Math.round(r.dot(C)/h)*h,v=r.dot(u),y=[g,_,Math.round(v/d*8),d,s.uTall.value,...u.toArray().map(e=>e.toFixed(3))].join();if(y===T&&c===E)return!1;let O=performance.now();if(y===T&&O-D<150)return!0;T=y,E=c,D=O;let k=2*d+s.uTall.value*9/Math.max(.08,l);x.set(0,0,0).addScaledVector(S,g).addScaledVector(C,_).addScaledVector(u,v),b.position.copy(x).addScaledVector(u,k),b.up.copy(C),b.lookAt(x),Object.assign(b,{left:-d,right:d,top:d,bottom:-d,near:0,far:k+2*d}),b.updateProjectionMatrix(),b.updateMatrixWorld(),s.uShadeTexel.value=m,s.uShadeAt.value.makeScale(.5,.5,.5).setPosition(.5,.5,.5).multiply(b.projectionMatrix).multiply(b.matrixWorldInverse);let A=new e.Vector3;return o((e,t)=>(A.copy(e).sub(x),Math.abs(A.dot(S))<d+t&&Math.abs(A.dot(C))<d+t&&A.dot(u)>-2*d-t)),n.overrideMaterial=w,t.setRenderTarget(p),t.clear(),t.render(n,b),t.setRenderTarget(null),n.overrideMaterial=null,!1},scenes:()=>[h,g,y],casting:w,behind(){t.render(h,l)},before(){s.uCloudy.value&&(s.uClouds.value??=_(),t.render(y,l))},state:()=>({hour:O,clouds:!!s.uCloudy.value,sun:u.toArray().map(e=>Math.round(e*100)/100)})}}