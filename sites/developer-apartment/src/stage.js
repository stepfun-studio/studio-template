// 舞台切换：街角（开场的幻觉）↔ 办公桌（真相）
// 不换场景、不加载新模型：同一套着色器注入，按世界坐标裁切。
//   street 材质：只在"收拢矩形"之内可见；矩形从远处一圈一圈收到楼体外轮廓，街景就收进了底座。
//              同时按到街角的水平距离淡出成纸色，远处的街道自然消失在页面里。
//   desk   材质：只在收拢矩形之外可见；街景退开的地方，桌面上的纸杯和笔才露出来。
// 阴影也要一起裁：每个材质配一份同样注入的深度材质（batch.js 合批时挂到 customDepthMaterial）。
import * as T from 'three';
import { ENV } from './layout.js';

export const STAGE = {
  uClip: { value: 0 },                                   // 收拢矩形比楼体外轮廓多出的距离（米）
  uEnv: { value: new T.Vector2(ENV.x, ENV.z) },          // 楼体外轮廓半宽、半深
  uFade: { value: new T.Vector2(36, 78) },               // 远景淡出：起点、终点半径
  uFadeC: { value: new T.Vector2(8, -2) },               // 淡出圆心（偏向街口）
  uPaper: { value: new T.Color() },                      // 纸色：色调映射之前的线性值（main.js 设为 paperLinear）
  // 窗景（vista.js，只在第一人称时改动；全景里保持 1 / 0，结果与原来逐位相同）
  uTint: { value: new T.Color(1, 1, 1) },                // 受光部分（漫反射 + 高光）乘的色调：夜里街道不被"太阳"照亮
  uNight: { value: 0 },                                  // 夜晚亮灯：标了 userData.night 的玻璃加自发光
  uLit: { value: new T.Color(1, 0.7, 0.4) },             // 窗灯颜色（线性）
};
export const CLIP_FAR = 110;                             // 街角状态的收拢距离：比淡出半径更远，看不到边

const VERT_HEAD = 'varying vec3 vStageW;';
const FRAG_HEAD = 'uniform float uClip, uNight; uniform vec2 uEnv, uFade, uFadeC; uniform vec3 uPaper, uTint, uLit; varying vec3 vStageW;';

function inject(m, kind) {
  const street = kind === 'street';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, STAGE);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvStageW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec2 stageQ = abs(vStageW.xz) - (uEnv + uClip);
        float stageOut = max(stageQ.x, stageQ.y);
        if (${street ? 'stageOut > 0.0' : 'stageOut < 0.0'}) discard;`)
      .replace('#include <aomap_fragment>', street ? `#include <aomap_fragment>
        reflectedLight.directDiffuse *= uTint; reflectedLight.indirectDiffuse *= uTint;
        reflectedLight.directSpecular *= uTint; reflectedLight.indirectSpecular *= uTint;` : '#include <aomap_fragment>')
      .replace('#include <emissivemap_fragment>', street && m.userData.night ? `#include <emissivemap_fragment>
        totalEmissiveRadiance += uLit * uNight;` : '#include <emissivemap_fragment>')
      // 在色调映射之前混入"色调映射前的纸色"：直出与后期两条管线都会落到同一个纸色上
      .replace('#include <tonemapping_fragment>', street ? `
        float stageFade = smoothstep(uFade.x, uFade.y, length(vStageW.xz - uFadeC));
        // 收拢时，裁切边缘有一圈渐白：像被纸面吸回去，而不是一刀切开
        stageFade = max(stageFade, smoothstep(-1.6, 0.0, stageOut) * (1.0 - step(${(CLIP_FAR - 1).toFixed(1)}, uClip)) * 0.8);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uPaper, stageFade);
        #include <tonemapping_fragment>` : '#include <tonemapping_fragment>');
  };
  m.customProgramCacheKey = () => `stage-${kind}${m.userData.night ? '-n' : ''}`;
  m.userData.stage = kind;
  return m;
}

const depthCache = {};
function depthFor(kind) {
  return depthCache[kind] ??= inject(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), kind);
}
// 给材质打上舞台标记（原地修改，返回同一个材质）
export function staged(m, kind) {
  inject(m, kind);
  m.userData.depthMaterial = depthFor(kind);
  return m;
}
// 把一个组里所有网格的材质换成带舞台标记的副本（不污染共享材质缓存）
export function stageGroup(group, kind) {
  const copies = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (!copies.has(o.material.uuid)) copies.set(o.material.uuid, staged(o.material.clone(), kind));
    o.material = copies.get(o.material.uuid);
  });
}
