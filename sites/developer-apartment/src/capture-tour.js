// Authored subjects in room-local metres. Navigation is solved against the actual furniture.
import * as T from 'three';
import { ROOM, ATTIC } from './layout.js';

export const captureText = (zh, en) => document.documentElement.lang.startsWith('en') ? en : zh;
export const SHOTS = [
  { hero: ['纸剧场正面', 'Paper theatre'], why: ['正面保留汉字家具与稿纸的层次。', 'A frontal frame keeps the paper furniture and manuscript layers readable.'], dir: [0, 5, 25], eye: [-3.8, 1.7], look: [-2.3, .9, -2.1], detail: ['稿纸与笔尖', 'Manuscript & pen'], side: [-5, .4], subject: [-6, 1.5, -2.6] },
  { hero: ['字符工坊全景', 'Code workshop'], why: ['右前方斜视，同时收进双屏、壁炉和机柜。', 'A front-right angle connects the screens, fireplace and server racks.'], dir: [5, 8, 25], eye: [-3.4, .7], look: [-2.7, 1.3, -2.05], detail: ['双屏工作台', 'Dual-screen desk'], side: [-.1, .1], subject: [1.7, 1.2, -2.8] },
  { hero: ['设计画布全景', 'Design canvas'], why: ['轻俯视把原型墙、图层家具与连线一起收进画面。', 'A gentle elevated angle includes prototypes, furniture layers and connections.'], dir: [5, 9, 25], eye: [-5.4, -.2], look: [-7.15, 1.15, -2.08], detail: ['原型与工作台', 'Prototype desk'], side: [-3, 1.5], subject: [-3.1, 2, -3.64] },
  { hero: ['像素关卡正面', 'Pixel level'], why: ['正面机位让平台、金币和旗杆像一屏横版游戏。', 'A frontal view reads the platforms, coins and flag as one game level.'], dir: [0, 4, 26], eye: [-3.3, 1.6], look: [-3.6, 1.33, -3.21], detail: ['关卡编辑台', 'Level editor'], side: [-.5, 1.3], subject: [.7, 1.5, -.8] },
  { hero: ['霓虹录音室', 'Neon studio'], why: ['从右前方看向键盘，串起日落与频谱墙。', 'The front-right view connects the keyboard, sunset and spectrum wall.'], dir: [4, 7, 25], eye: [-3.7, -.5], look: [-3.4, .9, -2.8], detail: ['键盘与打击垫', 'Keys & drum pads'], side: [-.5, .2], subject: [.9, 1.62, -3.55] },
  { hero: ['电影舞台正面', 'Film stage'], why: ['从观众席正中取景，保留舞台框与布景的对称。', 'A centred audience view preserves the symmetry of the stage and sets.'], dir: [0, 4, 27], eye: [-4.5, .5], look: [-4.4, 1.2, -2.85], detail: ['导演工作台', 'Director’s desk'], side: [-1, 1.8], subject: [.6, 1.5, -2.75] },
  { hero: ['木构图样房', 'Timber atelier'], why: ['低一点的斜视保留梁架层次，也看清案上图样。', 'A lower diagonal view reveals the timber frame and drawings.'], dir: [4, 6, 26], eye: [-5.9, 1.7], look: [-5, 1, .35], detail: ['殿堂与木作', 'Timber model'], side: [-3, -.3], subject: [-5.25, .85, -2.3] },
  { hero: ['微观实验室', 'Molecular lab'], why: ['斜向取景让双螺旋、实验台和望远镜形成前后景。', 'A diagonal frame layers the helix, lab bench and telescope.'], dir: [6, 7, 25], eye: [-4.2, 1.2], look: [-2.75, 1.65, -.55], detail: ['双螺旋近景', 'Double helix'], side: [-5, -.6], subject: [-6.05, 1.2, -3.1] },
  { hero: ['斜顶与圆窗', 'Roof & round window'], why: ['从室内入口看向圆窗，收进斜顶与生活角落。', 'Look toward the round window from inside the room, framing the sloped roof and living space.'], dir: [3, 5, 25], eye: [-3.9, 1.3], look: [ATTIC.cx, 1.3, -1.8], detail: ['我的生活角落', 'My living corner'], side: [-4.7, .4], subject: [ATTIC.cx, ATTIC.win.y, ATTIC.z0] },
];

const STEP = .22, CLEARANCE = .34;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const smooth = t => t * t * (3 - 2 * t);

// Four-connected grid + visibility shortcuts: every output segment remains collision-free.
export function planTour(index, colliders, entry) {
  const b = index === 8
    ? { x0: ATTIC.cx - 3.9, x1: ATTIC.cx + 3.9, z0: ATTIC.z0 + .5, z1: ATTIC.z1 - .55 }
    : { x0: ROOM.x0 + .57, x1: ROOM.partitionX - .57, z0: ROOM.z0 + .56, z1: ROOM.z1 - .54 };
  const blocked = (x, z) => x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || colliders.some(([a, c, d, e]) => x > a - CLEARANCE && x < d + CLEARANCE && z > c - CLEARANCE && z < e + CLEARANCE);
  // Exact segment/expanded-box intersection: point sampling can miss a thin table leg.
  const clear = (a, c) => {
    if(blocked(...a)||blocked(...c))return false;
    return !colliders.some(([x0,z0,x1,z1])=>{
      let lo=0,hi=1;
      for(const [p,d,min,max]of [[a[0],c[0]-a[0],x0-CLEARANCE,x1+CLEARANCE],[a[1],c[1]-a[1],z0-CLEARANCE,z1+CLEARANCE]]){
        if(Math.abs(d)<1e-10){if(p<=min||p>=max)return false;continue;}
        const t0=(min-p)/d,t1=(max-p)/d;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(lo>hi)return false;
      }
      return lo<=hi;
    });
  };
  const nx = Math.floor((b.x1 - b.x0) / STEP) + 1, nz = Math.floor((b.z1 - b.z0) / STEP) + 1;
  const nodes = Array.from({ length: nx * nz }, (_, i) => [b.x0 + i % nx * STEP, b.z0 + Math.floor(i / nx) * STEP]);
  const free = nodes.map(p => !blocked(...p));
  function nearest(p, allowed = free) { let id = -1, min = Infinity; nodes.forEach((q, i) => { const d = dist(q, p); if (allowed[i] && d < min) { min = d; id = i; } }); return id; }
  const start = nearest([entry.x, entry.z]);
  if (start < 0) throw new Error('NO_ROUTE');
  const neighbours = i => [i % nx ? i - 1 : -1, i % nx < nx - 1 ? i + 1 : -1, i - nx, i + nx].filter(j => j >= 0 && j < nodes.length && free[j] && clear(nodes[i], nodes[j]));
  const reachable = Array(nodes.length).fill(false), queue = [start]; reachable[start] = true;
  for (let q = 0; q < queue.length; q++) for (const j of neighbours(queue[q])) if (!reachable[j]) { reachable[j] = true; queue.push(j); }
  function path(a, z) {
    const q = [a], prev = new Map([[a, -1]]);
    for (let i = 0; i < q.length && !prev.has(z); i++) for (const j of neighbours(q[i])) if (!prev.has(j)) { prev.set(j, q[i]); q.push(j); }
    const ids = []; for (let i = z; i !== -1; i = prev.get(i)) ids.unshift(i);
    const result = [nodes[a]];
    for (let i = 0; i < ids.length - 1;) { let j = ids.length - 1; while (j > i + 1 && !clear(nodes[ids[i]], nodes[ids[j]])) j--; result.push(nodes[ids[j]]); i = j; }
    return result;
  }
  const d = SHOTS[index], window = index === 8 ? [ATTIC.cx, 1.8, ATTIC.z1+.1] : [-2, 1.8, ROOM.z1 + 8];
  const specs = [
    { name: ['入口全景', 'Arrival'], at: nodes[start], look: [ROOM.cx, 1.4, -2.8] },
    { name: d.detail, at: d.eye, look: d.look },
    { name: ['灵感角落', 'Inspiration'], at: d.side, look: d.subject },
    { name: index===8?['晚霞窗景','Sunset window']:['窗边风景', 'Window view'], at: index === 8 ? [ATTIC.cx-.35, .55] : [-2, 1.75], look: window },
  ];
  const stops = specs.map(s => { const id = nearest(s.at, reachable); return { ...s, id, at: nodes[id], eye: new T.Vector3(nodes[id][0], 1.55, nodes[id][1]), target: new T.Vector3(...s.look) }; });
  const legs = stops.slice(1).map((s, i) => { const points = path(stops[i].id, s.id); const lengths = points.slice(1).map((p, j) => dist(points[j], p)); return { points, lengths, length: lengths.reduce((a, c) => a + c, 0) }; });
  const length = legs.reduce((a, c) => a + c.length, 0), travelTime = Math.max(18, Math.min(36, length / .5));
  const segments = []; let time = 0;
  stops.forEach((s, i) => {
    segments.push({ start: time, end: time + 3, from: s, to: s, points: [s.at], lengths: [], length: 0, stop: i }); time += 3;
    if (i < legs.length) { const leg = legs[i], duration = Math.max(2, length ? travelTime * leg.length / length : 2); segments.push({ ...leg, start: time, end: time + duration, from: s, to: stops[i + 1], stop: i + 1 }); time += duration; }
  });
  const quat = s => { const c = new T.PerspectiveCamera(); c.position.copy(s.eye); c.lookAt(s.target); return c.quaternion.clone(); };
  for (const s of segments) { s.q0 = quat(s.from); s.q1 = quat(s.to); }
  return {
    bounds: b, colliders, stops, legs, duration: time, blocked, clear,
    sample(seconds) {
      const s = segments.find(s => seconds < s.end) || segments.at(-1), u = T.MathUtils.clamp((seconds - s.start) / (s.end - s.start), 0, 1);
      let remaining = smooth(u) * s.length, p = s.points[0];
      for (let i = 0; i < s.lengths.length; i++) { const n = s.lengths[i]; if (remaining <= n || i === s.lengths.length - 1) { const a = s.points[i], b = s.points[i + 1], t = n ? Math.min(1, remaining / n) : 0; p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; break; } remaining -= n; }
      return { eye: new T.Vector3(p[0], 1.55, p[1]), quaternion: s.q0.clone().slerp(s.q1, smooth(u)), stop: s.stop, progress: Math.min(1, seconds / time) };
    },
  };
}
