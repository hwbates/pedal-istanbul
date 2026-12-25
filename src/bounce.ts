import * as T from "three";
import { relief, sunlit } from "./relief.mjs";
import type { City } from "./world";

// Light that arrives from everywhere but the sun: the part of the sky that a
// point can see, and what sunlit walls and ground throw back at it. It is baked
// once on the graphics card, by marching rays through the height map, into six
// layers above the ground. Every lit material then reads it in place of the
// uniform hemisphere light.
const LAYERS = 6,
  CEILING = 25;

/** Shared by the bake and by the glass, which marches a single mirror ray. */
const field = `
 uniform highp sampler2D relief,shade;
 uniform sampler2D walls;
 uniform vec4 area;
 uniform vec3 sunRay,sunColor,skyColor;
 vec2 cityUv(vec2 p){return (p-area.xy)/area.zw;}
 vec2 solid(vec2 p){return texture2D(relief,cityUv(p)).rg;}
 // Radiance times pi of the surface that a ray has met.
 vec3 surface(vec3 q,vec3 d,out float side){
   vec2 s=solid(q.xz);
   side=step(.4,s.r-s.g);
   vec2 before=q.xz-normalize(d.xz+vec2(1e-5))*1.5;
   float lit=smoothstep(-.6,.6,q.y+.3-texture2D(shade,cityUv(before)).r);
   vec3 n=vec3(0.,1.,0.);
   if(side>.5&&s.r-q.y>.35){
     vec2 e=vec2(1.6,0.);
     vec2 slope=vec2(solid(q.xz-e.xy).r-solid(q.xz+e.xy).r,solid(q.xz-e.yx).r-solid(q.xz+e.yx).r);
     n=dot(slope,slope)>.01?normalize(vec3(slope.x,0.,slope.y)):-normalize(vec3(d.x,0.,d.z)+1e-5);
   }
   vec3 tint=texture2D(walls,cityUv(q.xz)).rgb;
   return tint*(sunColor*max(0.,dot(n,sunRay))*lit+skyColor*.42);
 }`;
const quadVertex =
  "varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}";

export type Bounce = ReturnType<typeof bounce>;
export function bounce(
  renderer: T.WebGLRenderer,
  city: City,
  sun: T.DirectionalLight,
  direction: T.Vector3,
  lite: boolean,
) {
  const BEAMS = lite ? 2 : 4;
  const map = relief(city);
  const { w, h, x0, z0 } = map;
  const half = T.DataUtils.toHalfFloat;
  const heights = new Uint16Array(w * h * 2),
    tints = new Uint8Array(w * h * 4);
  const ground = [104, 100, 94],
    tone = new T.Color();
  const shades = city.buildings.map((b) => {
    // The paint is dulled by the grain of the plaster.
    tone.set(b.brick ? "#aa7460" : b.color).multiplyScalar(0.8);
    tone.convertLinearToSRGB();
    return [tone.r * 255, tone.g * 255, tone.b * 255];
  });
  for (let i = 0; i < w * h; i++) {
    heights[i * 2] = half(map.top[i]);
    heights[i * 2 + 1] = half(map.floor[i]);
    const c = map.owner[i] < 0 ? ground : shades[map.owner[i]];
    tints.set([c[0], c[1], c[2], 255], i * 4);
  }
  const reliefMap = new T.DataTexture(
    heights,
    w,
    h,
    T.RGFormat,
    T.HalfFloatType,
  );
  const walls = new T.DataTexture(tints, w, h);
  walls.colorSpace = T.SRGBColorSpace;
  // Ground alone, smooth: the layers are counted from it.
  const { nx, nz, step, heights: land } = city.terrain;
  const floor = new T.DataTexture(
    Uint16Array.from(land, half),
    nx,
    nz,
    T.RedFormat,
    T.HalfFloatType,
  );
  floor.magFilter = floor.minFilter = T.LinearFilter;
  for (const t of [reliefMap, walls, floor]) t.needsUpdate = true;

  const cell = lite ? 3 : 2;
  const cw = Math.ceil(w / cell),
    ch = Math.ceil(h / cell);
  const options = {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: false,
  } as const;
  const shade = new T.WebGLRenderTarget(w, h, {
    ...options,
    format: T.RedFormat,
  });
  const baked = new T.WebGLRenderTarget(cw * 3, ch * 2, {
    ...options,
    count: 2,
  });
  const sky = new T.Color(0xc9dcff).multiplyScalar(city.daylight.ambient * 1.5);
  const uniforms: Record<string, T.IUniform> = {
    relief: { value: reliefMap },
    shade: { value: shade.texture },
    walls: { value: walls },
    area: { value: new T.Vector4(x0, z0, w, h) },
    sunRay: { value: direction },
    sunColor: { value: sun.color.clone().multiplyScalar(sun.intensity) },
    skyColor: { value: sky },
  };

  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh<T.PlaneGeometry, T.ShaderMaterial>(
    new T.PlaneGeometry(2, 2),
  );
  scene.add(quad);
  const flat = {
    depthTest: false,
    depthWrite: false,
    vertexShader: quadVertex,
  };
  // Height under which a place lies in the shadow of what stands sunwards.
  const sweep = new T.ShaderMaterial({
    ...flat,
    uniforms: {
      relief: uniforms.relief,
      area: uniforms.area,
      sunRay: uniforms.sunRay,
    },
    fragmentShader: `varying vec2 tex;
 uniform highp sampler2D relief;uniform vec4 area;uniform vec3 sunRay;
 void main(){
 vec2 way=normalize(sunRay.xz)/area.zw;
 float fall=sunRay.y/length(sunRay.xz);
 float edge=-1000.;
 for(int i=1;i<=40;i++)
   edge=max(edge,texture2D(relief,tex+way*float(i)).r-fall*float(i));
 gl_FragColor=vec4(edge,0.,0.,1.);
 }`,
  });
  const rays = lite ? 28 : 48;
  const gather = new T.ShaderMaterial({
    ...flat,
    glslVersion: T.GLSL3,
    uniforms,
    vertexShader: quadVertex.replace("varying", "out"),
    fragmentShader: `in vec2 tex;
 layout(location=0) out vec4 light;
 layout(location=1) out vec4 lean;
 ${field}
 void main(){
 vec2 tile=tex*vec2(3.,2.);
 vec2 at=floor(tile);
 float level=(at.x+3.*at.y+.5)/${LAYERS}.;
 vec2 p=area.xy+fract(tile)*area.zw;
 vec2 here=solid(p);
 float y=here.g+${CEILING}.*level*level;
 if(here.r>y){light=lean=vec4(0.);return;}
 vec3 sum=vec3(0.),way=vec3(0.);
 for(int i=0;i<${rays};i++){
   float u=1.-(2.*float(i)+1.)/${rays}.;
   float a=2.399963*float(i);
   vec3 d=vec3(cos(a)*sqrt(1.-u*u),u,sin(a)*sqrt(1.-u*u));
   vec3 got=skyColor*(u>0.?mix(1.25,.9,u):0.);
   float t=.8;
   for(int k=0;k<20;k++){
     vec3 q=vec3(p.x,y,p.y)+d*t;
     if(q.y<solid(q.xz).r){float side;got=surface(q,d,side);break;}
     if(q.y>here.g+70.)break;
     t*=1.24;
   }
   sum+=got;
   way+=d*dot(got,vec3(.2126,.7152,.0722));
 }
 light=vec4(sum/${rays}.,1.);
 lean=vec4(way/${rays}.,1.);
 }`,
  });
  // At night every lamp adds its own light to the cells around it, unless a
  // house stands in between: one square for each lamp and layer.
  const drop = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    glslVersion: T.GLSL3,
    uniforms,
    vertexShader: `in vec4 lamp;
 uniform vec4 area;
 out vec2 spot;flat out vec4 source;flat out float level;
 void main(){
 level=float(gl_InstanceID%${LAYERS});source=lamp;
 vec2 at=clamp((lamp.xz+position.xy*2.*REACH-area.xy)/area.zw,0.,1.);
 spot=area.xy+at*area.zw;
 gl_Position=vec4((vec2(mod(level,3.),floor(level/3.))+at)/vec2(3.,2.)*2.-1.,0.,1.);
 }`,
    defines: { REACH: "26." },
    fragmentShader: `in vec2 spot;flat in vec4 source;flat in float level;
 layout(location=0) out vec4 light;
 layout(location=1) out vec4 lean;
 ${field}
 void main(){
 light=lean=vec4(0.);
 vec2 here=solid(spot);
 float up=(level+.5)/${LAYERS}.;
 vec3 p=vec3(spot.x,here.g+${CEILING}.*up*up,spot.y);
 if(here.r>p.y)return;
 vec3 way=source.xyz-p;
 float far=length(way);
 if(far>REACH)return;
 for(int i=1;i<14;i++){
   vec3 q=p+way*float(i)/15.;
   if(q.y<solid(q.xz).r)return;
 }
 way/=max(far,.01);
 // The shade above the bulb keeps most of the light for the street.
 float aim=.16+.84*smoothstep(-.25,.6,way.y);
 float edge=1.-far/REACH;
 float got=source.w*aim*edge*edge/(3.6+.085*far*far);
 light=vec4(vec3(1.,.66,.34)*got,0.);
 lean=vec4(way*got*.7,0.);
 }`,
  });
  const previous = renderer.getRenderTarget();
  const day = {
    sun: uniforms.sunColor.value.clone() as T.Color,
    sky: sky.clone(),
  };
  const level = new Uint16Array(cw * ch * 4);
  let lamps: { x: number; y: number; z: number; power: number }[] | undefined;
  function bake() {
    const before = renderer.getRenderTarget(),
      clears = renderer.autoClear;
    renderer.autoClear = true;
    for (const [material, target] of [
      [sweep, shade],
      [gather, baked],
    ] as const) {
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    }
    if (lamps?.length) {
      const geo = new T.InstancedBufferGeometry();
      geo.setAttribute("position", quad.geometry.attributes.position);
      geo.setIndex(quad.geometry.index);
      geo.instanceCount = lamps.length * LAYERS;
      geo.setAttribute(
        "lamp",
        new T.InstancedBufferAttribute(
          new Float32Array(
            lamps.flatMap((l) =>
              Array.from({ length: LAYERS }, () => [
                l.x,
                l.y,
                l.z,
                l.power,
              ]).flat(),
            ),
          ),
          4,
        ),
      );
      const mesh = new T.Mesh(geo, drop);
      mesh.frustumCulled = false;
      const only = new T.Scene();
      only.add(mesh);
      renderer.autoClear = false;
      renderer.render(only, camera);
      geo.dispose();
    }
    // The second layer lies at eye level. Eyes get used to what they find there.
    renderer.readRenderTargetPixels(baked, cw, 0, cw, ch, level);
    renderer.autoClear = clears;
    renderer.setRenderTarget(before);
  }
  bake();
  renderer.setRenderTarget(previous);
  const glowAt = (x: number, z: number) => {
    const i = Math.floor((x - x0) / cell),
      j = Math.floor((z - z0) / cell);
    if (i < 0 || j < 0 || i >= cw || j >= ch) return 0;
    const [r, g, b, a] = [0, 1, 2, 3].map((k) =>
      T.DataUtils.fromHalfFloat(level[(i + j * cw) * 4 + k]),
    );
    return a ? 0.2126 * r + 0.7152 * g + 0.0722 * b : 0;
  };
  const beam = direction.toArray() as [number, number, number];
  const beams = {
    at: Array.from({ length: BEAMS }, () => new T.Vector4()),
    ray: Array.from({ length: BEAMS }, () => new T.Vector3(0, 0, 1)),
  };
  /** How far the eyes open for the stretch of street that lies ahead. */
  function exposure(x: number, z: number, angle: number) {
    let sum = 0,
      n = 0;
    const strength = sun.intensity * direction.y * 0.8;
    for (const ahead of [1, 5, 10, 16, 24])
      for (const side of [-2, 0, 2]) {
        const u = x + ahead * Math.sin(angle) + side * Math.cos(angle),
          v = z - ahead * Math.cos(angle) + side * Math.sin(angle);
        const light = glowAt(u, v);
        if (!light) continue;
        sum += light + (sunlit(map, u, v, beam) ? strength : 0);
        n++;
      }
    // At night they stay wide open, and a lamp may well look bright.
    if (lamps)
      return T.MathUtils.clamp((0.75 / (n ? sum / n : 0.2)) ** 0.4, 1.35, 2.1);
    if (!n) return 1.25;
    return T.MathUtils.clamp((4.2 / (sum / n)) ** 0.55, 1.15, 2.6);
  }

  const reading = {
    glowLight: { value: baked.textures[0] },
    glowLean: { value: baked.textures[1] },
    glowFloor: { value: floor },
    glowArea: uniforms.area,
    glowGrid: {
      value: new T.Vector4(
        city.terrain.x0,
        city.terrain.z0,
        step * nx,
        step * nz,
      ),
    },
    glowCell: { value: new T.Vector2(1 / cw, 1 / ch) },
    glowSky: uniforms.skyColor,
    beamAt: { value: beams.at },
    beamRay: { value: beams.ray },
  };
  const read = `
 uniform sampler2D glowLight${lite ? "" : ",glowLean"};
 uniform highp sampler2D glowFloor;
 uniform vec4 glowArea,glowGrid;
 uniform vec2 glowCell;
 uniform vec3 glowSky;
 uniform vec4 beamAt[${BEAMS}];
 uniform vec3 beamRay[${BEAMS}];
 // Light that somebody carries, or that a car throws ahead.
 vec3 carried(vec3 p,vec3 n){
   vec3 sum=vec3(0.);
   for(int i=0;i<${BEAMS};i++){
     if(beamAt[i].w<=0.)continue;
     vec3 way=beamAt[i].xyz-p;
     float far=length(way);
     way/=max(far,.01);
     float cone=smoothstep(.86,.985,dot(-way,beamRay[i]));
     sum+=vec3(1.,.93,.8)*beamAt[i].w*cone*(.25+.75*max(0.,dot(n,way)))/(1.6+.16*far*far);
   }
   return sum;
 }
 vec3 streetGlow(vec3 p,vec3 n){
   // Stand clear of the wall, or half of the cells would lie inside it.
   vec3 q=p+n*vec3(1.1,.35,1.1);
   vec2 at=(q.xz-glowArea.xy)/glowArea.zw;
   vec3 open=glowSky*(.62+.38*n.y);
   if(any(lessThan(at,glowCell))||any(greaterThan(at,1.-glowCell)))return open;
   float land=texture2D(glowFloor,(q.xz-glowGrid.xy)/glowGrid.zw+.5*vec2(1.)/vec2(textureSize(glowFloor,0))).r;
   float level=clamp(sqrt(max(0.,q.y-land)/${CEILING}.)*${LAYERS}.-.5,0.,${LAYERS - 1}.);
   float a=min(floor(level),${LAYERS - 2}.),f=level-a;
   vec2 low=(vec2(mod(a,3.),floor(a/3.))+at)/vec2(3.,2.);
   vec2 high=(vec2(mod(a+1.,3.),floor((a+1.)/3.))+at)/vec2(3.,2.);
   vec4 light=mix(texture2D(glowLight,low),texture2D(glowLight,high),f);
   if(light.a<.02)return open*.5;
${
  lite
    ? "   return light.rgb/light.a*(1.+.4*n.y);"
    : `   vec3 lean=mix(texture2D(glowLean,low),texture2D(glowLean,high),f).xyz;
   float mean=max(dot(light.rgb,vec3(.2126,.7152,.0722)),1e-4);
   return light.rgb/light.a*max(.18,1.+2.*dot(lean,n)/mean);`
}
 }`;
  const old =
    "irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );";
  const shine =
    "vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );";
  const chunk = T.ShaderChunk.lights_fragment_begin;
  if (!chunk.includes(old) || !chunk.includes(shine))
    throw Error("three.js changed its light chunk");
  const lights = chunk
    .replace(
      old,
      `{
   vec3 where=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 facing=normalize(geometryNormal*mat3(viewMatrix));
   vec3 glow=streetGlow(where,facing);
   irradiance+=glow+carried(where,facing);
   glowOpen=clamp(dot(glow,vec3(.333))/dot(glowSky,vec3(.333)),.08,1.);
 }`,
    )
    .replace(shine, shine + "\n radiance*=glowOpen;");
  const done = new WeakSet<T.Material>();
  /** Hands the baked light to every lit material below `root`. */
  function apply(root: T.Object3D) {
    root.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      for (const mat of [node.material].flat() as T.Material[]) {
        if (done.has(mat)) continue;
        done.add(mat);
        if (!(
          mat instanceof T.MeshLambertMaterial ||
          mat instanceof T.MeshPhongMaterial ||
          mat instanceof T.MeshStandardMaterial
        ))
          continue;
        const compile = mat.onBeforeCompile,
          key = mat.customProgramCacheKey();
        mat.customProgramCacheKey = () => key + "-glow";
        mat.onBeforeCompile = function (shader, gl) {
          compile.call(this, shader, gl);
          Object.assign(shader.uniforms, reading);
          shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", "#include <common>\n" + read)
            .replace(
              "#include <lights_fragment_begin>",
              "float glowOpen=1.;\n" + lights,
            );
        };
        mat.needsUpdate = true;
      }
    });
  }
  /** Bakes the street anew: with these lamps for the night, without for the day. */
  function hour(list?: typeof lamps) {
    lamps = list;
    uniforms.sunColor.value.copy(
      list ? sun.color.clone().multiplyScalar(sun.intensity) : day.sun,
    );
    sky.copy(list ? new T.Color(0x7f95d8).multiplyScalar(0.08) : day.sky);
    bake();
  }
  return { apply, field, uniforms, exposure, hour, beams, level: glowAt };
}
