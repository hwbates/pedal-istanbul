import * as T from "three";

// Reflect a simplified streetscape in shop glass. Project onto the opposite
// side of a narrow street so the reflected windows move with the rider.
export function glazing() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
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
 void main(){
 vec3 eye=normalize(cameraPosition-point);
 vec3 n=normalize(outward);
 vec3 r=reflect(-eye,n);
 float facing=max(.05,abs(dot(eye,n)));
 vec3 hit=point+r*6./facing;
 float height=2.*pane.y+.48+r.y*6./facing;
 vec2 grid=vec2(dot(hit,cross(n,vec3(0.,1.,0.)))/1.85,height/3.);
 vec2 tile=fract(grid);
 float facade=step(.5,fract(floor(grid.x/3.)*.618));
 vec3 wall=mix(vec3(.43,.32,.24),vec3(.22,.27,.28),facade);
 vec2 frame=abs(tile-.5);
 float win=step(max(frame.x*1.24,frame.y),.34);
 wall=mix(wall,vec3(.035,.065,.09),win*.87);
 if(win>.5 && min(frame.x,abs(tile.y-.58))<.018)wall=vec3(.54,.52,.45);
 wall=mix(wall,vec3(.67,.83,1.),smoothstep(8.,10.,height));
 wall=mix(vec3(.18,.19,.21),wall,smoothstep(-.12,.15,height));
 float edge=min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y));
 float gloss=.052+.18*pow(1.-facing,3.);
 gl_FragColor=vec4(wall,gloss*smoothstep(.0,.045,edge)*(1.-smoothstep(12.,34.,length(cameraPosition-point))));
 #include <colorspace_fragment>
 }`,
  });
}
