import * as T from "three";
import type { Bounce } from "./bounce";
import { lite } from "./quality";

// Panes mirror the street that is really there: one ray is marched through the
// height map to the house opposite, which answers with its own paint and light,
// or it escapes to the sky.
export function glazing({ field, uniforms }: Bounce, sky: T.Texture) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    defines: { STEPS: lite ? 9 : 20, REACH: lite ? "26." : "64." },
    uniforms: { ...uniforms, skyMap: { value: sky } },
    vertexShader: `
 varying vec3 point;
 varying vec3 outward;
 varying vec2 pane;
 void main(){
 point=(modelMatrix*vec4(position,1.)).xyz;
 outward=mat3(modelMatrix)*normal;
 pane=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
 }`,
    fragmentShader: `
 varying vec3 point;
 varying vec3 outward;
 varying vec2 pane;
 uniform sampler2D skyMap;
 ${field}
 vec3 heaven(vec3 d){
 // The sky dome is turned by 1.5 radians, see main.ts.
 float c=cos(1.5),s=sin(1.5);
 d=vec3(c*d.x-s*d.z,d.y,s*d.x+c*d.z);
 vec2 at=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
 return min(textureLod(skyMap,at,0.).rgb*1.57,vec3(3.));
 }
 void main(){
 vec3 away=point-cameraPosition;
 float range=length(away);
 vec3 eye=away/range;
 vec3 n=normalize(outward);
 if(dot(n,eye)>0.)n=-n;
 vec3 r=reflect(eye,n);
 vec3 rgb=vec3(-1.);
 float t=1.6;
 for(int i=0;i<STEPS;i++){
 vec3 q=point+n*.9+r*t;
 vec2 s=solid(q.xz);
 if(q.y<s.r){
 float side;
 rgb=surface(q,r,side)*.31831;
 // The windows of the house over there, one to each storey.
 if(side>.5){
 vec2 grid=fract(vec2(dot(q.xz,normalize(vec2(-n.z,n.x)+1e-5))/2.1,(q.y-s.g)/3.25));
 vec2 frame=abs(grid-.5);
 rgb=mix(rgb,vec3(.05,.07,.09),step(max(frame.x*1.5,frame.y),.3)*.8);
 }
 break;
 }
 t*=${lite ? "1.34" : "1.19"};
 }
 if(rgb.r<0.)rgb=heaven(normalize(vec3(r.x,max(r.y,.02),r.z)));
 float edge=min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y));
 float gloss=.07+.75*pow(1.-max(0.,dot(-eye,n)),4.);
 gl_FragColor=vec4(rgb,min(.8,gloss)*smoothstep(0.,.045,edge)*(1.-smoothstep(REACH*.5,REACH,range)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
}
