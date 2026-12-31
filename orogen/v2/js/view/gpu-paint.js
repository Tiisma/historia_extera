/* Source and licences: https://github.com/Tiisma/historia_extera/tree/main/viewer/public/orogen */
import*as e from"three";const t=`
uniform highp sampler2D lut; uniform float seaKm, minM, stepM; uniform int zero, top, shaded;
vec3 coloured(float hKm, float s) {
    float m = (hKm - seaKm) * 1000.0;
    int j = int(floor((m - minM) / stepM + 0.5));
    int k = m < 0.0 ? clamp(j, 0, zero - 1) : clamp(j, zero, top);
    vec3 c = texelFetch(lut, ivec2(k, 0), 0).rgb;
    if (shaded == 1) c = min(c * (0.35 + 0.65 * s), vec3(1.0));
    return c;
}`,n=`
precision highp float; precision highp int;
in float vH; in float vS; in vec3 vRgb;
${t}
uniform int raw;
out vec4 outColor;
void main() { outColor = raw == 1 ? vec4(vH, vS, 0.0, 1.0) : vec4(coloured(vH, vS), 1.0); }`,r=`
precision highp float; precision highp int;
uniform highp samplerCube cube; uniform int what;
uniform sampler2D overlay; uniform int laid; uniform vec2 size;
${t}
out vec4 outColor;
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 lined(vec3 c) { if (laid == 0) return c; vec4 o = texture(overlay, gl_FragCoord.xy / size); return mix(c, o.rgb, o.a); }
void main() {
    vec2 f = gl_FragCoord.xy / size;
    float lon = (f.x - 0.5) * 6.283185307179586, lat = (f.y - 0.5) * 3.141592653589793;
    vec3 dir = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat));
    vec4 v = texture(cube, dir);
    if (what == 2) { float s = v.r < seaKm ? 1.0 : 0.0; outColor = vec4(s, s, s, 1.0); return; }
    if (what == 3) { outColor = vec4(v.rrr, 1.0); return; }
    vec3 c = what == 0 ? coloured(v.r, v.g) : v.rgb;
    outColor = vec4(toLinear(lined(c)), 1.0);
}`;export class GpuPainter{static available(e){return!!e?.capabilities?.isWebGL2}constructor(t,i,a=i){this.renderer=t,this.width=i;let o=(n,r,i)=>{let a=new e.WebGLRenderTarget(n,n>>1,{depthBuffer:!1,stencilBuffer:!1,generateMipmaps:i,minFilter:i?e.LinearMipmapLinearFilter:e.LinearFilter,magFilter:e.LinearFilter});return a.texture.colorSpace=r,a.texture.wrapS=e.RepeatWrapping,i&&(a.texture.anisotropy=Math.min(8,t.capabilities.getMaxAnisotropy())),a};this.target=o(i,e.SRGBColorSpace,!0),this.seaTarget=o(a,e.NoColorSpace,!1),this.raw=t.extensions.has(`EXT_color_buffer_float`);let s=Math.max(256,Math.round(.375*i));this.cube=new e.WebGLCubeRenderTarget(s,{depthBuffer:!1,stencilBuffer:!1,generateMipmaps:!1,type:this.raw?e.HalfFloatType:e.UnsignedByteType,format:e.RGBAFormat,minFilter:e.LinearFilter,magFilter:e.LinearFilter}),this.cube.texture.colorSpace=e.NoColorSpace,this.cubeCamera=new e.CubeCamera(.05,10,this.cube),this.scene=new e.Scene,this.uniforms={data:{value:null},dataW:{value:1},lut:{value:null},seaKm:{value:0},raw:{value:+!!this.raw},minM:{value:0},stepM:{value:1},zero:{value:0},top:{value:0},shaded:{value:0}};let c=t=>new e.RawShaderMaterial({glslVersion:e.GLSL3,vertexShader:`
precision highp float; precision highp int;
in vec3 position; in float cell;
uniform mat4 projectionMatrix, modelViewMatrix;
uniform highp sampler2D data; uniform int dataW;
out float vH; out float vS; out vec3 vRgb;
void main() {
    ivec2 t = ivec2(int(cell) % dataW, int(cell) / dataW);
    vec4 d = texelFetch(data, t, 0);
    vH = d.r; vS = d.g; vRgb = d.rgb;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,fragmentShader:t,uniforms:this.uniforms,depthTest:!1,depthWrite:!1,side:e.DoubleSide});this.materials={heights:c(n),cells:c(`
precision highp float; precision highp int;
in float vH; in float vS; in vec3 vRgb;
out vec4 outColor;
void main() { outColor = vec4(vRgb, 1.0); }`),sea:c(`
precision highp float;
in float vH; in float vS; in vec3 vRgb;
uniform float seaKm;
out vec4 outColor;
void main() { float s = vH < seaKm ? 1.0 : 0.0; outColor = vec4(s, s, s, 1.0); }`)},this.outUniforms={cube:{value:this.cube.texture},what:{value:0},overlay:{value:null},laid:{value:0},size:{value:new e.Vector2(i,i>>1)},lut:this.uniforms.lut,seaKm:this.uniforms.seaKm,minM:this.uniforms.minM,stepM:this.uniforms.stepM,zero:this.uniforms.zero,top:this.uniforms.top,shaded:this.uniforms.shaded},this.outScene=new e.Scene,this.outCamera=new e.OrthographicCamera(-1,1,1,-1,0,1);let l=new e.Mesh(new e.PlaneGeometry(2,2),new e.RawShaderMaterial({glslVersion:e.GLSL3,vertexShader:`
precision highp float;
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:r,uniforms:this.outUniforms,depthTest:!1,depthWrite:!1}));l.frustumCulled=!1,this.outScene.add(l),this.mesh=null,this.drawn=null,this.overlayTexture=null,this.lutKey=null}get texture(){return this.target.texture}get seaTexture(){return this.seaTarget.texture}setMesh(t){if(this.mesh===t)return;this.mesh=t,this.drawn&&(this.scene.remove(this.drawn),this.drawn.geometry.dispose()),this.drawn=new e.Mesh(i(t),this.materials.heights),this.drawn.frustumCulled=!1,this.scene.add(this.drawn);let n=t.numCells,r=Math.min(4096,Math.ceil(Math.sqrt(n))),a=Math.ceil(n/r);this.heightData?.dispose(),this.colorData?.dispose(),this.heightData=new e.DataTexture(new Float32Array(2*r*a),r,a,e.RGFormat,e.FloatType),this.colorData=new e.DataTexture(new Uint8Array(4*r*a),r,a,e.RGBAFormat,e.UnsignedByteType);for(let t of[this.heightData,this.colorData])t.minFilter=t.magFilter=e.NearestFilter,t.generateMipmaps=!1;this.uniforms.dataW.value=r}setLut(t){if(this.lutKey===t)return;this.lutKey=t;let n=new Uint8Array(4*t.n);for(let e=0;e<t.n;e++)n[4*e]=t.rgb[3*e],n[4*e+1]=t.rgb[3*e+1],n[4*e+2]=t.rgb[3*e+2],n[4*e+3]=255;this.lutTexture?.dispose(),this.lutTexture=new e.DataTexture(n,t.n,1,e.RGBAFormat,e.UnsignedByteType),this.lutTexture.minFilter=this.lutTexture.magFilter=e.NearestFilter,this.lutTexture.needsUpdate=!0;let r=this.uniforms;r.lut.value=this.lutTexture,r.minM.value=t.minM,r.stepM.value=t.stepM,r.zero.value=t.zero,r.top.value=t.n-1,r.shaded.value=+!!t.shaded}setOverlay(t,n=!1){t&&this.overlayTexture?.image!==t&&(this.overlayTexture?.dispose(),this.overlayTexture=new e.CanvasTexture(t),this.overlayTexture.colorSpace=e.NoColorSpace,this.overlayTexture.generateMipmaps=!1,this.overlayTexture.minFilter=this.overlayTexture.magFilter=e.NearestFilter,this.outUniforms.overlay.value=this.overlayTexture,n=!0),t&&n&&(this.overlayTexture.needsUpdate=!0),this.outUniforms.laid.value=+!!t}drawHeights(e,t,n,r,i=!1){let a=this.heightData.image.data,o=e.length;for(let n=0;n<o;n++)a[2*n]=e[n],a[2*n+1]=t[n];this.heightData.needsUpdate=!0,this.setLut(n),this.uniforms.data.value=this.heightData,this.uniforms.seaKm.value=r,this.onCube(this.materials.heights),this.readOut(+!this.raw,this.target),i&&(this.raw||this.onCube(this.materials.sea),this.readOut(this.raw?2:3,this.seaTarget))}drawCells(e,t,n,r=!1){let i=this.colorData.image.data,a=e.length/3;for(let t=0;t<a;t++)i[4*t]=e[3*t],i[4*t+1]=e[3*t+1],i[4*t+2]=e[3*t+2],i[4*t+3]=255;if(this.colorData.needsUpdate=!0,this.uniforms.data.value=this.colorData,this.onCube(this.materials.cells),this.readOut(1,this.target),r){let e=this.heightData.image.data;for(let n=0;n<a;n++)e[2*n]=t[n];this.heightData.needsUpdate=!0,this.uniforms.data.value=this.heightData,this.uniforms.seaKm.value=n,this.onCube(this.materials.sea),this.readOut(3,this.seaTarget)}}onCube(e){this.drawn.material=e;let t=this.renderer,n=t.autoClear;t.autoClear=!0,this.cubeCamera.update(t,this.scene),t.autoClear=n}readOut(e,t){let n=this.renderer,r=n.getRenderTarget(),i=n.autoClear;this.outUniforms.what.value=e,this.outUniforms.size.value.set(t.width,t.height),n.setRenderTarget(t),n.autoClear=!0,n.render(this.outScene,this.outCamera),n.setRenderTarget(r),n.autoClear=i}read(e=this.target){let t=e.width,n=e.height,r=new Uint8Array(4*t*n);return this.renderer.readRenderTargetPixels(e,0,0,t,n,r),r}dispose(){for(let e of[this.target,this.seaTarget,this.cube])e.dispose();this.drawn?.geometry.dispose();for(let e of Object.values(this.materials))e.dispose();this.heightData?.dispose(),this.colorData?.dispose(),this.lutTexture?.dispose(),this.overlayTexture?.dispose()}}function i(t){let{xyz:n,adjOffset:r,adjList:i,numCells:a}=t,o=Float32Array.from(n.subarray(0,3*a)),s=new Float32Array(a);for(let e=0;e<a;e++)s[e]=e;let c=new Uint32Array(3*(2*a+16)),l=0;for(let e=0;e<a;e++){let t=r[e],n=r[e+1];for(let r=t;r<n;r++){let a=i[r],o=i[r+1<n?r+1:t];if(!(a<=e||o<=e)){if(l+3>c.length){let e=new Uint32Array(2*c.length);e.set(c),c=e}c[l++]=e,c[l++]=a,c[l++]=o}}}let u=new e.BufferGeometry,d=function(){this.array=null};return u.setAttribute(`position`,new e.BufferAttribute(o,3).onUpload(d)),u.setAttribute(`cell`,new e.BufferAttribute(s,1).onUpload(d)),u.setIndex(new e.BufferAttribute(c.subarray(0,l),1).onUpload(d)),u.boundingSphere=new e.Sphere(new e.Vector3,1.01),u}