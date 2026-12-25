import * as T from "three";
import { night } from "./hour";

// Bright walls roll off gently instead of clipping to white, and a slight
// S-curve gives the shade its depth. Colours keep their hue.
const tone = `
 vec3 streetTone(vec3 c){
 c*=toneMappingExposure;
 float luma=dot(c,vec3(.2126,.7152,.0722));
 c=max(vec3(0.),mix(vec3(luma),c,1.06));
 c=pow(c,vec3(1.08));
 float peak=max(c.r,max(c.g,c.b));
 if(peak>.62){
 float to=.62+.38*(1.-exp(-(peak-.62)/.38));
 c=mix(c*to/peak,vec3(to),1.-1./(.22*(peak-to)+1.));
 }
 return c;
 }`;

/** The light version draws straight to the screen, so it bends its colours in the materials. */
export function directTone(renderer: T.WebGLRenderer) {
  T.ShaderChunk.tonemapping_pars_fragment =
    T.ShaderChunk.tonemapping_pars_fragment.replace(
      "vec3 CustomToneMapping( vec3 color ) { return color; }",
      tone + "\nvec3 CustomToneMapping(vec3 color){return streetTone(color);}",
    );
  renderer.toneMapping = T.CustomToneMapping;
}

// Reconstruct view-space positions from the world depth buffer. The cockpit
// is rendered afterwards so its near plane never occludes the street.
export function streetLight(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  sun: T.DirectionalLight,
  direction: T.Vector3,
  haze: number,
) {
  const depth = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: depth,
    samples: Math.min(4, renderer.capabilities.maxSamples),
    // Linear light with headroom, so that sunlit walls keep their colour until
    // the tone curve at the very end.
    type: T.HalfFloatType,
  });
  // Red is the shade, green the distance that the blur needs to keep edges.
  const contact = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    format: T.RGFormat,
    type: T.HalfFloatType,
    magFilter: T.NearestFilter,
    minFilter: T.NearestFilter,
  });
  const viewport = new T.Vector2();
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // Integrate single scattering in a low-resolution buffer. The shadow
  // comparison uses the very same depth texture that shades the ground.
  const air = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const viewToSun = new T.Matrix4();
  const quadVertex =
    "varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const shafts = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      depthMap: { value: depth },
      shadowDepth: { value: null as T.DepthTexture | null },
      inverseProjection: { value: camera.projectionMatrixInverse },
      viewToSun: { value: viewToSun },
      sunRay: { value: new T.Vector3() },
      density: { value: haze },
    },
    vertexShader: quadVertex,
    fragmentShader: `
    varying vec2 tex;
    uniform sampler2D depthMap;
    uniform highp sampler2DShadow shadowDepth;
    uniform mat4 inverseProjection,viewToSun;
    uniform vec3 sunRay;
    uniform float density;
    void main(){
      vec4 endPoint=inverseProjection*vec4(vec3(tex,texture2D(depthMap,tex).r)*2.-1.,1.);
      vec3 p=endPoint.xyz/endPoint.w;
      vec3 ray=normalize(p);
      float lengthM=min(length(p),23.);
      vec3 start=viewToSun[3].xyz;
      vec3 delta=mat3(viewToSun)*ray*lengthM;
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      float lit=0.;
      for(int i=0;i<16;i++){
        vec3 q=start+delta*((float(i)+jitter)/16.);
        lit+=texture(shadowDepth,q);
      }
      float phase=.31+2.9*pow(max(0.,dot(ray,sunRay)),5.);
      // Red stores scaled in-scattering. Green carries range for edge rejection.
      gl_FragColor=vec4(lit/16.*lengthM*density*phase*4.,lengthM/23.,0.,1.);
    }`,
  });
  const place = `
 uniform sampler2D depthMap;
 uniform mat4 inverseProjection;
 vec3 positionAt(vec2 p){
 float z=texture2D(depthMap,p).r;
 vec4 transformed=inverseProjection*vec4(vec3(p,z)*2.-1.,1.);
 return transformed.xyz/transformed.w;
 }`;
  // Each pixel of a 4 x 4 block looks in its own direction. The final pass
  // averages exactly one block, which leaves no pattern behind.
  const crevices = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      depthMap: { value: depth },
      resolution: { value: viewport },
      inverseProjection: { value: camera.projectionMatrixInverse },
    },
    vertexShader: quadVertex,
    fragmentShader: `varying vec2 tex;
 uniform vec2 resolution;
 ${place}
 vec3 shorter(vec3 a,vec3 b){return dot(a,a)<dot(b,b)?a:b;}
 void main(){
 vec3 p=positionAt(tex);
 gl_FragColor=vec4(0.,p.z,0.,1.);
 if(-p.z>42.)return;
 vec2 pixel=1./resolution;
 vec3 dx=shorter(positionAt(tex+vec2(pixel.x,0))-p,p-positionAt(tex-vec2(pixel.x,0)));
 vec3 dy=shorter(positionAt(tex+vec2(0,pixel.y))-p,p-positionAt(tex-vec2(0,pixel.y)));
 vec3 n=normalize(cross(dx,dy));
 float sum=0.;
 float radius=clamp(.41*resolution.y/-p.z,4.,58.);
 vec2 spot=mod(floor(gl_FragCoord.xy),4.);
 float turn=mod(spot.x*5.+spot.y*4.+floor(spot.y*.5)*2.+floor(spot.x*.5)*3.,16.)/16.;
 float theta=6.2831853*turn;
 vec2 ray=vec2(cos(theta),sin(theta));
 for(int j=0;j<12;j++){
 float f=(float(j)+.35+turn)/12.;
 vec2 offset=round(ray*(1.6+radius*f*f))*pixel;
 vec3 delta=positionAt(tex+offset)-p;
 float d=max(.0001,length(delta));
 sum+=max(0.,dot(n,delta)/d-.09)*(1.-smoothstep(.05,.83,d));
 ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
 }
 gl_FragColor.r=min(.6,sum*.2)*(1.-smoothstep(13.,42.,-p.z));
 }`,
  });
  const shader = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      picture: { value: target.texture },
      airMap: { value: air.texture },
      contactMap: { value: contact.texture },
      depthMap: { value: depth },
      resolution: { value: viewport },
      inverseProjection: { value: camera.projectionMatrixInverse },
      toneMappingExposure: { value: 1 },
      night,
    },
    vertexShader: quadVertex,
    fragmentShader: `varying vec2 tex;
 uniform sampler2D picture,airMap,contactMap;
 uniform vec2 resolution;
 uniform float toneMappingExposure,night;
 ${place}
 ${tone}
 float crevice(float z){
 float sum=0.,weight=0.;
 for(int i=0;i<16;i++){
 ivec2 at=clamp(ivec2(gl_FragCoord.xy)+ivec2(i%4,i/4)-1,ivec2(0),ivec2(resolution)-1);
 vec2 near=texelFetch(contactMap,at,0).rg;
 float w=1./(.05+abs(near.g-z)/max(.2,-z*.02));
 sum+=w*near.r;
 weight+=w;
 }
 return sum/weight;
 }
 void main(){
 vec3 p=positionAt(tex);
 vec3 rgb=texture2D(picture,tex).rgb;
 if(-p.z<42.)rgb*=1.-crevice(p.z);
 vec2 mist=texture2D(airMap,tex).rg;
 float visibility=1.-smoothstep(.035,.21,abs(mist.g-min(length(p)/23.,1.)));
 rgb+=mist.r*.2*visibility*mix(vec3(1.,.817,.52),vec3(.02,.028,.05),night);
 vec2 v=tex-.5;
 rgb*=1.-.26*dot(v,v);
 gl_FragColor=vec4(streetTone(rgb),1.);
 #include <colorspace_fragment>
 }`,
  });
  const quad = new T.Mesh<T.PlaneGeometry, T.ShaderMaterial>(
    new T.PlaneGeometry(2, 2),
    shader,
  );
  screen.add(quad);
  return (scene: T.Scene) => {
    renderer.getDrawingBufferSize(viewport);
    target.setSize(viewport.x, viewport.y);
    contact.setSize(viewport.x, viewport.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    air.setSize(Math.ceil(viewport.x / 3), Math.ceil(viewport.y / 3));
    viewToSun.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
    shafts.uniforms.shadowDepth.value = sun.shadow.map!.depthTexture;
    shafts.uniforms.sunRay.value
      .copy(direction)
      .transformDirection(camera.matrixWorldInverse);
    renderer.setRenderTarget(air);
    quad.material = shafts;
    renderer.render(screen, ortho);
    quad.material = crevices;
    renderer.setRenderTarget(contact);
    renderer.render(screen, ortho);
    quad.material = shader;
    shader.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(null);
    renderer.render(screen, ortho);
  };
}

// The handlebars live in camera space. Sample the world shadow map with
// their view-space positions so sun flecks travel across the hands as well.
export function riderLight(
  cockpit: T.Scene,
  camera: T.Camera,
  sun: T.DirectionalLight,
) {
  const matrix = { value: new T.Matrix4() };
  const depth = { value: null as T.DepthTexture | null };
  cockpit.traverse((node) => {
    if (
      !(node instanceof T.Mesh) ||
      !(node.material instanceof T.MeshPhongMaterial)
    )
      return;
    node.material.onBeforeCompile = (shader) => {
      shader.uniforms.streetDepth = depth;
      shader.uniforms.streetMatrix = matrix;
      shader.fragmentShader =
        `uniform highp sampler2DShadow streetDepth;
 uniform mat4 streetMatrix;
 ` +
        shader.fragmentShader.replace(
          "#include <lights_fragment_end>",
          `
 #include <lights_fragment_end>
 vec3 coord=(streetMatrix*vec4(-vViewPosition,1.)).xyz;
 vec2 d=vec2(.00028,0.);
 float lightLevel=.25*(texture(streetDepth,coord+d.xyy)+texture(streetDepth,coord-d.xyy)
 +texture(streetDepth,coord+d.yxy)+texture(streetDepth,coord-d.yxy));
 reflectedLight.directDiffuse*=mix(.12,1.,lightLevel);
 reflectedLight.directSpecular*=mix(.14,1.,lightLevel);
 `,
        );
    };
  });
  return () => {
    matrix.value.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
    depth.value = sun.shadow.map!.depthTexture;
  };
}
