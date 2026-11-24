// 楼体尺寸的唯一来源。所有结构坐标都从这里派生，改尺寸只改这一处。
// 世界坐标：x 向右（沿正立面），y 向上，z 朝向观众（正立面在 +z）。单位：米（模型尺度）。

export const H = 3.4;                 // 层高
export const FLOORS = 8;              // 住户层数（101–801）
export const MANSARD_FROM = 6;        // 从第 7 层（index 6）起是孟莎屋顶层
export const ROOF_Y = FLOORS * H;     // 屋面标高 27.2

// 楼体外轮廓
export const BLD = { x0: -7.9, x1: 7.9, z0: -3.9, z1: 3.9 };
BLD.w = BLD.x1 - BLD.x0;              // 15.8
BLD.d = BLD.z1 - BLD.z0;              // 7.8
BLD.cx = (BLD.x0 + BLD.x1) / 2;

// 住户空间（剖开可见的房间）与楼梯间核心筒，在 x 方向并排
export const ROOM = { x0: BLD.x0, x1: 3.4, z0: BLD.z0, z1: BLD.z1, wallH: 3.2, wallT: 0.22 };
ROOM.w = ROOM.x1 - ROOM.x0;           // 11.3
ROOM.cx = (ROOM.x0 + ROOM.x1) / 2;    // -2.25
ROOM.d = ROOM.z1 - ROOM.z0;
ROOM.partitionX = ROOM.x1 - 0.1;      // 房间与楼梯间的隔墙中线 3.3

export const CORE = { x0: ROOM.partitionX, x1: BLD.x1 };
CORE.w = CORE.x1 - CORE.x0;           // 4.6
CORE.cx = (CORE.x0 + CORE.x1) / 2;    // 5.6

// 双跑楼梯：外跑沿 +x 侧向后爬半层，内跑沿隔墙向前爬半层
export const STAIR = {
  steps: 10, rise: 0.17, run: 0.43,
  innerX: CORE.x0 + 0.95,             // 4.25
  outerX: CORE.x1 - 1.1,              // 6.8（孟莎屋顶在外墙之外，顶层不再收窄）
  frontZ: 2.1, backZ: -1.8,
  treadW: 1.5,
};

// ——— 外壳 ———
// 四面外墙包住房间盒子：墙内皮紧贴房间外沿，房间尺寸不变。
// 外墙外皮：x ±ENV.x，z ±ENV.z。每个立面在自己的局部坐标里建模：
// 局部 x 沿立面（从外面看由左到右），局部 z 为外法线，z=0 是外墙面。
export const ENV = { t: 0.58, ix: 7.92, iz: 3.98 };
ENV.x = ENV.ix + ENV.t;               // 8.5
ENV.z = ENV.iz + ENV.t;               // 4.56
export const STONE_TOP = 6 * H;       // 石材立面到 20.4，往上是檐口与孟莎屋顶
export const CORNICE = { y0: STONE_TOP - 0.4, y1: STONE_TOP + 0.45, out: 0.72 };
// 孟莎屋顶剖面：[相对外墙面的外凸量, 高度]。底部外翻成喇叭口，顶部收进墙线内，
// 内表面在 27.0（房间顶）处仍离房间 0.2 以上。
export const MANSARD = {
  profile: [[0.64, 0], [0.44, 0.3], [0.3, 0.8], [0.14, 2.0], [-0.04, 4.0], [-0.24, 6.35]].map(([o, y]) => [o, CORNICE.y1 + y]),
  terrasson: { o: -1.7, y: ROOF_Y + 0.95 },   // 上部缓坡锌皮收到的平顶
};
// 开间中心（各立面局部 x）。正立面世界 x = 局部 x；背立面镜像；左右立面 2 开间。
export const BAYS = { front: [-6, -2, 2, 6], back: [-6, -2, 2, 6], left: [-1.9, 1.9], right: [-1.9, 1.9] };
// 窗：法式落地窗（与 walk.js 内壳同源）
export const WIN = { w: 1.5, sill: 0.3, head: 2.65, archW: 1.7, archTop: 3.0 };
// 房间隔墙上通往楼梯间的门洞（model.js 建墙，walk.js 漫游时在门洞背后补墙）
export const DOOR = { z: 2.5, w: 2.2, h: 2.4, leafW: 1.05, leafH: 2.2 };
export const FACADE = {
  openAngle: -1.9,                    // 剖开时正立面绕左前角转开的角度
  hinge: [-ENV.ix, 0, ENV.z],         // 正立面板左前角（四个转角归侧立面，正立面是一块夹在中间的板）
  openShift: [-0.8, 0, 1.15],         // 转开时同时外移，檐口与阳台不扫进左立面
};

// 底座（模型放在桌面上）
export const BASE = { w: 20.4, d: 12.6, top: -0.18, bottom: -0.84 };
export const GROUND_Y = BASE.bottom - 0.02;

// 视图：全景时相机看向楼体中部偏下（穹顶顶尖约 35.5，画面下部留给街面 / 桌面）
export const VIEW = {
  target: [BLD.cx - 1.4, 14, 0],
};

// 办公桌世界的全景：看向底座前方偏右（鼠标在楼的右手边），画面比街角略大
// 竖屏画面窄：看向更右、更低，并放宽一些，鼠标才不会被裁掉
export const DESK_VIEW = { target: [2, 10, 4], zoom: 1.12, mobile: { target: [8, 8, 6], zoom: 1.32 } };

// 顶楼阁楼（局部坐标，地面 y=0）：矩形地板，两侧孟莎式折线斜顶，中间平顶开圆洞升起穹顶，后山墙开圆窗。
// 剖面（从侧墙往中间）：矮墙 knee → 陡坡到 brk → 缓坡到 flat → 平顶；正面敞开对着镜头。
export const ATTIC = {
  cx: -2.2, hw: 4.7, z0: -3.6, z1: 3.7, zR: 1.0, t: 0.16,   // 斜顶与平顶只盖到 zR，前段揭开
  knee: 1.0, brk: [3.8, 3.1], flat: [2.1, 4.15],
  dome: { z: -1.25, r: 1.45, drum: 0.45 },      // 平顶圆洞 + 鼓座 + 半球
  win: { y: 2.35, r: 0.85 },                    // 后山墙圆窗（光点没灯可飞时飞进这里）
};
// 某个离中线 |dx| 处的室内净高
ATTIC.headroom = (dx) => {
  const a = Math.abs(dx), { hw, knee, brk, flat } = ATTIC;
  if (a <= flat[0]) return flat[1];
  if (a <= brk[0]) return brk[1] + (flat[1] - brk[1]) * (brk[0] - a) / (brk[0] - flat[0]);
  if (a <= hw) return knee + (brk[1] - knee) * (hw - a) / (hw - brk[0]);
  return 0;
};

export const levelY = (k) => k * H;
export const isMansard = (k) => k >= MANSARD_FROM;
