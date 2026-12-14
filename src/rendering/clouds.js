// A single world-space bank feeds the sky, reflected rays and direct-light
// transmission. Keep phase continuous when the player changes wind preset.
export function advanceFront(offset,seconds,wind){
 const drift=seconds*(1+wind*4)
 offset.x=(offset.x+drift*.017)
 offset.y=(offset.y+drift*.009)
}

export const cloudField=`
uniform vec2 frontOffset;
uniform float cloudTier,cloudCover;
vec2 bankPoint(vec3 origin,vec3 dir){
 // Flatten distant rays through the haze so the horizon stays band-free.
 float elevation=max(dir.y,.0);
 float distanceY=max(4.,248.-origin.y);
 return frontOffset+(origin.xz+dir.xz*distanceY/sqrt(elevation*elevation+.007))* .0125;
}
float bankDensity(sampler2D field,vec2 p,bool fine){
 mat2 rot=mat2(1.76,-1.06,1.06,1.76);
 vec2 q=p/128.;
 float n=.51*texture2D(field,q).r;q=rot*q;
 n+=.26*texture2D(field,q).r;q=rot*q;
 n+=.13*texture2D(field,q).r;
 if(!fine)return n+.05;
 q=rot*q;n+=.067*texture2D(field,q).r;
 return n+.033*texture2D(field,rot*q).r;
}
float bankAlpha(float density,float elevation){
 return smoothstep(.62-cloudCover*.57,.85-cloudCover*.6,density)*smoothstep(.013,.155,elevation);
}
float bankMask(sampler2D field,vec3 origin,vec3 ray){
 return bankAlpha(bankDensity(field,bankPoint(origin,ray),false),ray.y);
}
float cloudTransmission(sampler2D field,vec3 origin,vec3 toSun,float night){
 if(cloudTier<3.||night>.94)return 1.;
 // Fully overcast presets already lower the directional light at the source.
 float strength=(1.-night)*.42*(1.-smoothstep(.61,.97,cloudCover));
 return 1.-strength*bankMask(field,origin,toSun);
}`
