// The mesh carries long gravity waves and radial impulses. Centimetre-scale
// wavelets are sampled per pixel so distant water can use the same coarse grid.
export const surfaceVertex = /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
uniform float seconds, rain;
uniform vec4 waves[3], impulses[WAKE_COUNT];
varying vec3 point, tilt;

void main() {
  point = position;
  tilt = vec3(0.0);
  for (int i=0; i<3; i++) {
    vec4 w = waves[i];
    float p = dot(position.xz,w.xy) - seconds*w.z;
    float amplitude = w.w * (1.0+0.65*rain);
    point.y += amplitude*sin(p);
    tilt.xy += amplitude*cos(p)*w.xy;
  }
  for (int i=0; i<WAKE_COUNT; i++) {
    vec4 hit = impulses[i];
    float age = seconds - hit.z;
    if (age<0.0 || age>2.4) continue;
    vec2 delta = position.xz - hit.xy;
    float radius = length(delta);
    float offset = radius - age*1.65;
    if (abs(offset) > 1.25) continue;
    float force = hit.w * exp(-3.8*offset*offset - age*1.75);
    point.y += .069*force*cos(5.0*offset);
    tilt.z += force;
  }
  vec3 transformedNormal = normalMatrix * normalize(vec3(-tilt.x, 1.0, -tilt.y));
  vec4 worldPosition = modelMatrix*vec4(point, 1.0);
  vec4 mvPosition = viewMatrix*worldPosition;
  gl_Position = projectionMatrix*mvPosition;
  #include <shadowmap_vertex>
  #include <fog_vertex>
}
`

export const surfaceFragment = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
#include <fog_pars_fragment>
uniform float seconds, daylight, rain;
uniform vec3 sun;
uniform vec4 impulses[WAKE_COUNT];
uniform sampler2D seaBed, detail;
varying vec3 point, tilt;
#ifdef PLANAR
  uniform mat4 reflectedView;
  uniform sampler2D mirror;
  uniform bool useMirror;
#endif
#ifdef REFRACTION
  uniform sampler2D opaque;
  uniform vec2 resolution;
  uniform bool useOpaque;
#endif

// Give each rain cell an independent impact centre and lifetime.
vec2 drops(vec2 uv) {
  vec3 hash = fract(floor(uv).xyx * vec3(.119,.117,.103));
  hash += dot(hash, hash.yzx + 31.7);
  hash = fract((hash.yzx + hash.xyz) * hash.zxy);
  float age = fract(seconds * 1.67 + hash.z);
  vec2 delta = fract(uv) - (hash.xy * .26 + .37);
  float radius = length(delta);
  float r = radius - age*.35;
  float ring = sin(130.0*r) * (1.0-age) * exp(-710.0*r*r);
  return ring * delta / max(.01, radius);
}

// The coarse mesh bounds the area of each disturbance. Resolve circular
// capillary rings inside it, even on the lowest-resolution grid.
vec2 wake(vec2 p) {
  vec2 slope = vec2(0.);
  for (int i=0; i<WAKE_COUNT; i++) {
    vec4 hit = impulses[i];
    float age = seconds - hit.z;
    if (age<0. || age>2.4) continue;
    vec2 delta = p-hit.xy;
    float radius = length(delta);
    float offset = radius-age*1.65;
    if (abs(offset)>1.25) continue;
    float force = hit.w * exp(-4.5*offset*offset - age*1.75);
    slope -= .47*force*sin(14.*offset)*delta/max(radius,.01);
  }
  return slope;
}

void main() {
  vec3 view = cameraPosition - point;
  float range = length(view);
  view = normalize(view);
  float depth = max(0.0, 10.0 * texture2D(seaBed, point.xz/128.0+.5).r - 1.0 + point.y);
  vec2 drift = seconds * vec2(.043, -.066);
  vec2 uv = point.xz * vec2(.18,.29) + drift;
  vec4 a = texture2D(detail, uv);
  vec4 b = texture2D(detail, point.zx * vec2(.67,.33) - drift*.62 + .063*a.xy);
  float nearby = 1.0 - smoothstep(6.0, 32.0, range);
  vec2 slope = tilt.xy + (a.rg + b.gr - 1.0) * (.31 + rain*.12);
  if (tilt.z>.002) slope += wake(point.xz);
  if (rain>.01 && nearby>.01)
    slope += rain * nearby * .31 * drops(point.xz * 2.4);
  vec3 n = normalize(vec3(-slope.x,1.0,-slope.y));
  float shadow = getShadowMask();
  float light = (.1 + .9*daylight) * (.65 + .35*shadow) * (1.0 - .26*rain);
  vec3 ray = reflect(-view,n);
  float facing = clamp(dot(view,n),0.0,1.0);
  // Schlick reflectance for the air / seawater interface.
  float f = .0204 + .9796 * pow(1.0-facing,5.0);
  vec3 sky = mix(vec3(.36,.65,.76),vec3(.035,.235,.48),sqrt(max(0.0,ray.y)));
  sky += pow(max(dot(sun,ray),0.0),10.0) * vec3(.85,.43,.15);
  sky *= vec3(.03,.06,.12) + daylight*(1.0-.52*rain);

  #ifdef PLANAR
    if (useMirror) {
      vec4 clip = reflectedView * vec4(point.x,0.0,point.z,1.0);
      vec2 uv = clip.xy / max(.0001,clip.w) * .5 + .5;
      uv += (mat3(viewMatrix)*vec3(slope.x,0.0,slope.y)).xy * (0.08 + .09*nearby);
      vec2 edge = min(uv,1.0-uv);
      float blend = smoothstep(0.0,.045,min(edge.x,edge.y));
      sky = mix(sky, texture2D(mirror,uv).rgb,blend);
    }
  #endif

  vec3 water = mix(vec3(.014,.49,.43),vec3(.003,.068,.145),1.0-exp(-depth*.46));
  water *= light * (.88 + .24*a.a);
  float path = depth / max(.23, facing);
  float alpha = 1.0 - .94*exp(-path*.74);
  // Broken light on the sand in the shallows, strongest around the low-tide line.
  float lace = min(texture2D(detail, uv + .037*b.rg).b,b.b);
  float caustics = pow(1.0-lace,7.0) * exp(-1.65*depth) * nearby;
  water += vec3(.37,.62,.52) * light * caustics;
  #ifdef REFRACTION
    if (useOpaque) {
      vec3 bent = refract(-view,n,.75) - refract(-view,vec3(0.,1.,0.),.75);
      vec2 transmission = gl_FragCoord.xy / resolution
        + (mat3(viewMatrix)*bent).xy * .19 * clamp(depth,.0,1.);
      vec3 bottom = texture2D(opaque,transmission).rgb;
      water = mix(bottom * exp(-vec3(.82,.23,.11)*path), water,alpha);
      alpha = 1.0;
    }
  #endif
  float foam = 1.0-smoothstep(.015,.19,depth + .14*(a.a-.5));
  foam += min(1.,tilt.z) + .26*smoothstep(.08,.13,point.y);
  foam *= smoothstep(.08,.62,1.0-lace) * smoothstep(.17,.58,b.a);
  // Premultiply only the transmitted part before normal alpha compositing.
  vec3 color = mix(water*alpha,sky,f);
  alpha = mix(alpha,1.,f);
  float highlight = max(0.0,dot(ray,sun));
  float glitter = 4.5*pow(highlight,940.0) + .44*pow(highlight,95.0);
  color += glitter * vec3(1.,.79,.44) * daylight * shadow * (1.0-.9*rain);
  color = mix(color,vec3(.86,.97,1.)*light,clamp(foam,0.,1.));
  alpha = mix(alpha,1.,clamp(foam,0.,1.));
  if (!gl_FrontFacing) {
    // Total internal reflection outside Snell's window.
    float through = smoothstep(.63,.71,dot(-n,view));
    color = mix(vec3(.008,.14,.17),vec3(.22,.57,.68),through)
          * light * (.87+.27*a.r);
    alpha = mix(1.,.5,through);
  }
  gl_FragColor = vec4(color / alpha,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`
