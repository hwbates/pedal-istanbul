import * as T from "three";
import type { Bounce } from "./bounce";
import { night } from "./hour";
import { lite } from "./quality";

/**
 * Gives the six corners of every pane the same two numbers: whether a light is
 * on in that dwelling, and which. Sashes of one window go together.
 */
export function dwellings(geo: T.BufferGeometry) {
  const p = geo.getAttribute("position"),
    home = new Float32Array(p.count * 2);
  for (let i = 0; i + 5 < p.count; i += 6) {
    let x = 0,
      y = 0,
      z = 0;
    for (let k = 0; k < 6; k++) {
      x += p.getX(i + k) / 6;
      y += p.getY(i + k) / 6;
      z += p.getZ(i + k) / 6;
    }
    const cell =
      Math.floor(x / 3.4) * 127.1 +
      Math.floor(y / 3) * 311.7 +
      Math.floor(z / 3.4) * 74.7;
    const a = Math.abs(Math.sin(cell) * 43758.5453) % 1,
      b = Math.abs(Math.sin(cell + 1.7) * 24634.6345) % 1;
    for (let k = 0; k < 6; k++) home.set([a, b], (i + k) * 2);
  }
  geo.setAttribute("home", new T.BufferAttribute(home, 2));
}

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
    uniforms: { ...uniforms, skyMap: { value: sky }, night },
    vertexShader: `
 varying vec3 point;
 varying vec3 outward;
 varying vec2 pane;
 attribute vec2 home;
 varying vec2 dwelling;
 void main(){
 dwelling=home;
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
 uniform float night;
 varying vec2 dwelling;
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
 // Past midnight most sleep; some have a lamp on behind the curtain.
 if(night>.5&&dwelling.x<.2){
 float fold=.9+.1*sin(pane.x*38.+dwelling.y*20.);
 float drawn=abs(pane.x-.5)*2.;
 vec3 lamp=dwelling.y<.72?vec3(1.,.62,.27):dwelling.y<.9?vec3(1.,.83,.6):vec3(.42,.6,1.);
 float soft=(.45+.55*pane.y*(1.-.45*pane.y))*fold*mix(1.,.62,smoothstep(.25,.6,drawn));
 gl_FragColor=vec4(lamp*soft*(.34+.3*fract(dwelling.y*7.)),.93*smoothstep(0.,.03,edge)*exp(-range*.006));
 }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
}
