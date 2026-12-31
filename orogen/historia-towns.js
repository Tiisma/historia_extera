/* Source and licences: https://github.com/Tiisma/historia_extera/tree/main/viewer/public/orogen */
import*as e from"three";import{AIR as t,CLOUD as n,NOISE as r,SUNLIT as i}from"./historia-sky.js";export const HAZE=`float haze = 1.0 - exp(-pow(length(vRay) / uHaze, 3.0));
    gl_FragColor = vec4(mix(mix(colour, vec3(dot(colour, vec3(0.3, 0.5, 0.2))) * 0.8, 0.7 * uFaded), airOf(ray, up), 0.8 * haze), alpha);`;export function townsOver(a,o,s,c){let l=new Map,u=(a,s,c)=>{let l={...o,uPlan:{value:a},uFaded:{value:s},uLit:{value:c}},u=`varying vec3 vUp, vRay, vAt, vNormal; void lay(vec3 at) {
            vec4 world = modelMatrix * vec4(at, 1.0), seen = modelViewMatrix * vec4(at, 1.0);
            vAt = world.xyz; vUp = world.xyz; vRay = (vec4(seen.xyz, 0.0) * viewMatrix).xyz; gl_Position = projectionMatrix * seen; }`,d=`${t} ${n} ${i} uniform float uHaze, uFaded, uLit; varying vec3 vUp, vRay, vAt, vNormal;`;return{ground:new e.ShaderMaterial({uniforms:l,transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-8,vertexShader:`${u} varying vec2 vPlace; void main() { vPlace = uv; vNormal = vec3(0.0); lay(position); }`,fragmentShader:`${d} ${r} uniform sampler2D uPlan; varying vec2 vPlace;
                    void main() {
                        vec3 up = normalize(vUp), ray = normalize(vRay); float away = length(vPlace * 2.0 - 1.0), sun;
                        float alpha = 1.0 - smoothstep(0.66, 0.98, away);
                        if (alpha <= 0.0) discard;
                        // The grain of the country around, which a picture of one colour does not have.
                        float grain = 0.94 + 0.13 * cloth(vec3(vPlace * 9.0, 3.0), 4) * (0.6 + 0.8 * cloth(vec3(vPlace * 60.0, 9.0), 3));
                        vec3 colour = texture2D(uPlan, vPlace).rgb * grain * lightOn(vAt, up, up, up, sun);
                        // The light of windows on the streets.
                        colour += uLit * nightAt(up) * vec3(0.27, 0.155, 0.06) * (1.0 - smoothstep(0.1, 0.62, away));
                        ${HAZE}
                    }`}),solid:new e.ShaderMaterial({uniforms:l,vertexShader:`${u} attribute vec4 colour; attribute vec2 wall; varying vec4 vColour; varying vec2 vWall; varying vec2 vHouse;
                    void main() { vColour = colour; vWall = wall; vHouse = position.xy; vNormal = mat3(modelMatrix) * normal; lay(position); }`,fragmentShader:`${d} varying vec4 vColour; varying vec2 vWall, vHouse;
                    float chance(vec2 at) { return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453); }
                    void main() {
                        vec3 up = normalize(vUp), ray = normalize(vRay), normal = normalize(vNormal), colour = vColour.rgb; float sun, alpha = 1.0;
                        vec3 light = lightOn(vAt, up, normal, normal, sun);
                        if (vColour.a > 0.5) {
                            vec2 cell = vWall / vec2(1.05, 1.35), part = abs(fract(cell) - vec2(0.5, 0.58)), wide = fwidth(cell);
                            float pane = (1.0 - smoothstep(0.17, 0.17 + wide.x, part.x)) * (1.0 - smoothstep(0.2, 0.2 + wide.y, part.y));
                            // Too far to tell them apart, a wall has the mean of its windows.
                            float blur = smoothstep(0.35, 0.9, max(wide.x, wide.y));
                            pane = mix(pane, 0.14, blur);
                            float home = step(0.35, chance(floor(cell) + floor(vHouse * 3.0)));
                            colour = mix(colour, colour * 0.34, pane) * mix(0.78, 1.0, smoothstep(0.0, 0.8, vWall.y)) * light;
                            // Lamps dazzle, so that a town is still seen by its light from far off.
                            colour += uLit * nightAt(up) * pane * mix(home, 2.6, blur) * vec3(1.0, 0.66, 0.28);
                        } else colour *= light;
                        colour += uLit * nightAt(up) * vColour.rgb * vec3(0.24, 0.14, 0.055);
                        ${HAZE}
                    }`})}};function d({x:t,y:n,turn:r,width:i,reach:o,made:l,faded:d}){let f=c(t/100,n/100),p=new e.Group,m=i/2/o,h=-r*Math.PI/180,[g,_]=[Math.cos(h),Math.sin(h)],v=f.east.clone().multiplyScalar(g).addScaledVector(f.north,_),y=f.north.clone().multiplyScalar(g).addScaledVector(f.east,-_);p.quaternion.setFromRotationMatrix(new e.Matrix4().makeBasis(v,y,f.up));let b=Object.assign(document.createElement(`canvas`),{width:l.ground.width,height:l.ground.height});b.getContext(`2d`).drawImage(l.ground,0,0);let x=new e.CanvasTexture(b);x.anisotropy=8;let{ground:S,solid:C}=u(x,+!!d,l.lit),w=(e,t)=>-(e*e+t*t)/(2*s),T=new e.PlaneGeometry(i,i,16,16),E=T.attributes.position;for(let e=0;e<E.count;e++)E.setZ(e,w(E.getX(e),E.getY(e)));let D=new e.Mesh(T,S);D.layers.set(1);let O=new Float32Array(l.solid.position);for(let e=0;e<O.length;e+=3){let[t,n]=[O[e]*m,O[e+1]*m];O[e]=t,O[e+1]=n,O[e+2]=O[e+2]*m+w(t,n)}let k=new e.BufferGeometry;k.setAttribute(`position`,new e.BufferAttribute(O,3)),k.setAttribute(`normal`,new e.BufferAttribute(new Int8Array(l.solid.normal),4,!0)),k.setAttribute(`colour`,new e.BufferAttribute(new Uint8Array(l.solid.colour),4,!0)),k.setAttribute(`wall`,new e.BufferAttribute(new Float32Array(l.solid.wall),2)),k.setIndex(new e.BufferAttribute(new Uint32Array(l.solid.index),1));let A=new e.Mesh(k,C);for(let e of[D,A])e.frustumCulled=!1,p.add(e);return a.add(p),{group:p,up:f.up,u:t/100,v:n/100,high:NaN,made:l,faded:d,uniforms:[S.uniforms,C.uniforms],drop(){a.remove(p),x.dispose();for(let e of[D,A])e.geometry.dispose(),e.material.dispose()}}}let f=0;return{show(e){let t=new Map(e.map(e=>[e.id,e]));for(let[e,n]of l)t.get(e)?.made!==n.made&&(n.drop(),l.delete(e),f++);for(let[e,n]of t){let t=l.get(e);if(!t)l.set(e,d(n)),f++;else if(t.faded!==n.faded){t.faded=n.faded;for(let e of t.uniforms)e.uFaded.value=+!!n.faded}}},settle(e){for(let t of l.values()){let n=e(t.u,t.v);n!==t.high&&(t.high=n,t.group.position.copy(t.up).multiplyScalar(s+n+.02),f++)}return f},materials:()=>Object.values(u(null,0,0)),get count(){return l.size}}}