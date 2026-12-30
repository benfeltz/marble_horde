// What running water looks like: currents, foam where it meets stone, the swirl down a drain and ripples round the marble. Worked out for every pixel, so no picture is stretched over it.
import * as THREE from 'three';

/*
 * Every corner of the water's shape carries
 *   flow: metres across the stream from its middle, metres along it, how churned up it is (0 to 1), and how solid (0 to 1, to run into other water)
 *   whirl: where it is in a drain, from -1 to 1 each way, and 1 if it is in one
 */
const CORNER = `
attribute vec4 flow; attribute vec3 whirl;
varying vec4 vFlow; varying vec3 vWhirl; varying vec2 vPlace;`;

const PIXEL = `
varying vec4 vFlow; varying vec3 vWhirl; varying vec2 vPlace;
uniform float uTime; uniform float uHalf; uniform vec3 uBall;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
const vec3 DEEP=vec3(.008,.045,.11), BODY=vec3(.018,.125,.25), LIGHT=vec3(.06,.31,.45), FOAM=vec3(.50,.74,.82);
/* x across, y along, both in metres: slow swells, and quicker strands pulled long by the current. Then how much foam. */
vec3 waterAt(vec2 p, float churn, float edge){
  float swell=noise(vec2(p.x*1.1,p.y*.55-uTime*1.7));
  float bend=(swell-.5)*1.3;
  float strand=noise(vec2(p.x*3.4+bend,p.y*.62-uTime*2.9));
  float fine=noise(vec2(p.x*7.5-bend*2.,p.y*1.15-uTime*5.2)+31.);
  float height=swell*.45+strand*.4+fine*.15;
  vec3 c=mix(DEEP,BODY,smoothstep(.22,.5,height));
  c=mix(c,LIGHT,smoothstep(.52,.72,height)*.75);
  float glint=smoothstep(.045,.0,abs(strand-.62))*smoothstep(.45,.7,fine)*smoothstep(.4,.6,swell);
  float lace=smoothstep(.10,.0,edge-.02-pow(noise(vec2(p.y*2.3-uTime*3.6,p.x*2.)),2.)*.42);
  float froth=smoothstep(1.05-churn,1.25-churn,fine*.55+strand*.6)*step(.01,churn);
  return mix(c,FOAM,clamp(glint*.75+lace*.42+froth*.85,0.,1.));
}
/* Down a drain: arms that wind in, faster and darker towards the middle. */
vec3 swirlAt(vec2 w){
  float r=length(w),a=atan(w.y,w.x),l=log(max(r,.06));
  float arms=sin(a*3.+l*5.5+uTime*7.)*.5+.5;
  float fine=sin(a*7.+l*9.+uTime*10.)*.5+.5;
  float broken=noise(w*4.+vec2(cos(uTime*2.),sin(uTime*2.))*.7);
  vec3 c=mix(BODY,LIGHT,smoothstep(.45,.95,arms*.7+broken*.3));
  c=mix(c,FOAM,smoothstep(.72,.95,arms*.5+fine*.25+broken*.35)*.8);
  c=mix(c,FOAM,smoothstep(.84,1.,r+broken*.12)*.6);
  return c*smoothstep(.10,.62,r);
}`;

const COLOUR = `
vec3 wet=vWhirl.z>.5?swirlAt(vWhirl.xy):waterAt(vFlow.xy,vFlow.z,uHalf-abs(vFlow.x));
float off=distance(vPlace,uBall.xy);
float ring=smoothstep(.55,1.,sin(off*8.-uTime*13.))*exp(-off*1.5)*smoothstep(.35,.6,off);
wet=mix(wet,FOAM,clamp(ring*1.5*uBall.z,0.,.8));
diffuseColor.rgb=wet; diffuseColor.a*=vFlow.w;`;

const GLOW = 0.36; // how much of itself it shows without any lamp
const LONG = 600; // seconds before its clock starts again, so the sums stay exact on a phone

/** @param {number} half metres from the middle of a stream to its edge */
export function waterLook(half) {
  const uniforms = { uTime: { value: 0 }, uHalf: { value: half }, uBall: { value: new THREE.Vector3(0, 0, 0) } };
  const material = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = (CORNER + '\n' + shader.vertexShader).replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvFlow=flow; vWhirl=whirl; vPlace=position.xz;',
    );
    shader.fragmentShader = (PIXEL + '\n' + shader.fragmentShader)
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=wet*${GLOW.toFixed(2)};`);
  };
  material.customProgramCacheKey = () => 'running water';
  return {
    material,
    /** @param {number} time seconds @param {{x: number, z: number, speed: number}} marble it makes ripples, more at speed */
    move(time, { x, z, speed }) {
      uniforms.uTime.value = time % LONG;
      uniforms.uBall.value.set(x, z, time ? Math.min(1, 0.25 + speed / 10) : 0);
    },
  };
}
