export const BACKDROP_VERTEX = `
  varying vec3 vPos;
  void main(){
    vPos=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`;

export const BACKDROP_FRAGMENT = `
  varying vec3 vPos; uniform float uTime;
  void main(){
    vec3 d=normalize(vPos); float h=smoothstep(-0.18,0.72,d.y);
    vec3 low=vec3(0.34,0.25,0.44); vec3 high=vec3(0.075,0.11,0.21);
    vec3 col=mix(low,high,h);
    float halo=exp(-pow(length(d.xy-vec2(-0.42,0.05))*2.0,2.0));
    col+=vec3(0.34,0.20,0.08)*halo;
    float haze=sin(d.x*7.0+d.z*5.0+uTime*0.035)*0.5+0.5;
    col+=vec3(0.05,0.035,0.075)*haze*(1.0-h);
    float band=exp(-pow((d.y-0.02)*7.0,2.0));
    col+=vec3(0.10,0.05,0.12)*band;
    gl_FragColor=vec4(col,1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
