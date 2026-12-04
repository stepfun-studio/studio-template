function createParticleField(canvas) {
  const ctx = canvas.getContext('2d');
  const TAU = Math.PI * 2;
  const modeNames = ['Vortex', 'Streams', 'Swarm'];
  let mode = 0, compositionSeed = 3817, seed = compositionSeed;
  let particles = [], time = 0, stepCount = 0, tension = .52, energy = .35;
  let px = .5, py = .5, active = 0, scatter = 0, press = false, brushX = 0, brushY = 0;
  let inside = false;
  function flowMultiplier() { return (.5 + energy * 1.9).toFixed(2); }

const studies = [
  {parameter:'Vorticity', hint:'Higher values tighten the turns in the flow.', caption:'Circulation from local motion.',
   algorithm:'velocity = curl(stream_function);\nparticle += velocity * delta_time;\nfield += gesture * influence;'},
  {parameter:'Stream tension', hint:'Higher values pull displaced streams back into line faster.', caption:'Separate currents become a shared flow.',
   algorithm:'velocity = advect(along_stream);\nstream += local_perturbation;\nflow += gesture * influence;'},
  {parameter:'Cohesion', hint:'Higher values draw neighbouring particles closer together.', caption:'Alignment. Cohesion. Separation.',
   algorithm:'velocity += alignment(neighbours);\nvelocity += cohesion - separation;\nparticle += velocity * delta_time;'}
];

function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

// Mix consecutive seed IDs before sampling their large-scale geometry.
// Keep geometry sampling independent of how many tracers the renderer uses.
function compositionRandom(id) {
  let state = id >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function buildComposition(id) {
  const random = compositionRandom(id);
  const between = (min, max) => min + (max - min) * random();
  const original = id === 3817;
  const vortexCount = original ? 3 : 2 + Math.floor(random() * 4);
  const defaultVortices = [[.30, .42, .012], [.64, .57, -.018], [.80, .26, .009]];
  const handedness = random() < .5 ? -1 : 1;
  const vortices = Array.from({length: vortexCount}, (_, i) => {
    const [x, y, strength] = original ? defaultVortices[i] : [
      .16 + .68 * (i + random() * .75) / (vortexCount - .25),
      between(.22, .78),
      handedness * (i % 2 === 0 ? 1 : -1) * between(.011, .029)
    ];
    return {x, y, strength, phase: original ? 0 : between(0, TAU)};
  });
  const laneCount = original ? 5 : 3 + Math.floor(random() * 5);
  const slope = original ? 0 : between(-.30, .30);
  const lanes = Array.from({length: laneCount}, (_, i) => ({
    base: original ? [.29, .43, .57, .69, .81][i] : .30 + .41 * i / (laneCount - 1) + between(-.045, .045),
    frequency: original ? 3.4 + i * .37 : between(2.2, 6.4),
    height: original ? .055 + i * .014 : between(.065, .19),
    phase: original ? i * 1.6 : between(0, TAU),
    slope, width: original ? .012 : between(.005, .026)
  }));
  return {
    vortices, lanes,
    drift: original ? .035 : between(-.04, .07),
    phase: original ? 0 : between(0, TAU),
    swarmFamily: original ? 0 : Math.floor(random() * 3),
    swarmAngle: original ? 0 : between(-1, 1),
    swarmAspect: original ? 1.25 : between(.8, 1.65),
    originX: original ? .53 : between(.39, .61),
    originY: original ? .53 : between(.4, .62)
  };
}

let composition = buildComposition(compositionSeed);
function ribbon(x, lane, t) {
  const path = composition.lanes[lane];
  return path.base + path.slope * (x - .5)
    + path.height * Math.sin(x * path.frequency + t * .23 + path.phase)
    + .025 * Math.sin(x * 9 - t * .17 + lane);
}

function swarmHome() {
  const angle = TAU * rand(), radius = .22 * Math.sqrt(rand());
  let x = radius * Math.cos(angle), y = radius * Math.sin(angle);
  if (composition.swarmFamily === 1) {
    // A crescent with a compressed, dense inner face.
    const bend = (rand() - .5) * 4.65;
    const depth = .18 + .075 * (rand() + rand() - 1);
    x = depth * Math.cos(bend) - .05;
    y = depth * Math.sin(bend);
  } else if (composition.swarmFamily === 2) {
    // Two loose gatherings share the same local alignment rules.
    const side = rand() < .56 ? -1 : 1;
    x = x * .58 + side * .135;
    y = y * .83 + side * .06;
  }
  x *= composition.swarmAspect;
  const cos = Math.cos(composition.swarmAngle), sin = Math.sin(composition.swarmAngle);
  return [x * cos - y * sin, x * sin + y * cos];
}

function spawn(p, initial = false, t = time) {
  p.age = 0;
  p.life = 180 + rand() * 220;
  p.vx = (rand() - .5) * .08;
  p.vy = (rand() - .5) * .08;
  if (mode === 0) {
    p.x = rand();
    p.y = rand();
  } else if (mode === 1) {
    p.lane = Math.floor(rand() * composition.lanes.length);
    p.offset = (rand() + rand() + rand() - 1.5) * composition.lanes[p.lane].width;
    p.x = initial ? rand() : -.015;
    p.y = ribbon(p.x, p.lane, t) + p.offset;
  } else {
    [p.homeX, p.homeY] = swarmHome();
    p.x = composition.originX + p.homeX;
    p.y = composition.originY + p.homeY;
  }
  return p;
}

function makeParticles(count) {
  return Array.from({length: count}, () => {
    const particle = spawn({}, true);
    particle.age = rand() * 180;
    return particle;
  });
}

const noInfluence = [0, 0];
function influence(x, y) {
  if (active < .01) return noInfluence;
  const dx = x - px, dy = y - py, distance = Math.hypot(dx, dy) + .002;
  const falloff = Math.exp(-distance * distance / .055) * active;
  const radial = press ? 1.35 : -.48;
  return [
    ((radial * dx - .30 * dy) / distance + brushX * .22) * falloff,
    ((radial * dy + .30 * dx) / distance + brushY * .22) * falloff
  ];
}

function movingVortices(t) {
  return composition.vortices.map((v, index) => ({
    x: v.x + (index % 2 === 0 ? .045 * Math.sin(t * .19 + v.phase) : 0),
    y: v.y + (index % 2 === 1 ? .06 * Math.cos(t * .23 + v.phase) : 0),
    strength: v.strength * (.36 + tension * 1.23)
  }));
}

function field(x, y, t, p, centers) {
  let vx = composition.drift, vy = 0;
  if (mode === 0) {
    for (const center of centers) {
      const dx = x - center.x, dy = y - center.y;
      const curl = center.strength / (dx * dx + dy * dy + .014);
      vx -= curl * dy;
      vy += curl * dx;
    }
    for (let octave = 0; octave < 3; octave++) {
      const scale = 2 ** octave, frequency = 3.5 * scale;
      const amplitude = (.014 + tension * .026) / scale;
      const phase = t * (.13 + octave * .07) + composition.phase;
      vx += amplitude * Math.sin(x * frequency + phase) * Math.cos(y * frequency - phase * .7);
      vy -= amplitude * Math.cos(x * frequency + phase) * Math.sin(y * frequency - phase * .7);
    }
  } else {
    const path = composition.lanes[p.lane];
    const angle = x * path.frequency + t * .23 + path.phase;
    const ripple = x * 9 - t * .17 + p.lane;
    const target = path.base + path.slope * (x - .5) + path.height * Math.sin(angle) + .025 * Math.sin(ripple) + p.offset;
    const tangent = path.slope + path.height * path.frequency * Math.cos(angle) + .225 * Math.cos(ripple);
    vx = .26 + .055 * Math.sin(p.lane * 1.7);
    vy = vx * tangent + (target - y) * (.28 + tension * 2.35);
  }
  const [fx, fy] = influence(x, y);
  return [vx + fx, vy + fy];
}

const cellWidth = .045, gridSide = Math.ceil(1 / cellWidth) + 2;
function spatialGrid(list) {
  const grid = new Array(gridSide * gridSide);
  for (const p of list) {
    const key = Math.floor(p.x / cellWidth) + 1 + (Math.floor(p.y / cellWidth) + 1) * gridSide;
    let bin = grid[key];
    if (!bin) bin = grid[key] = {items: [], x: 0, y: 0, vx: 0, vy: 0};
    bin.items.push(p);
    bin.x += p.x; bin.y += p.y; bin.vx += p.vx; bin.vy += p.vy;
  }
  return grid;
}

function swarm(c, w, h, list, t, dt) {
  const grid = spatialGrid(list), speed = dt * (.5 + energy * 1.9);
  const drag = .94 ** (dt * 60);
  const homeX = composition.originX + .07 * Math.cos(t * .16 + composition.phase);
  const homeY = composition.originY + .06 * Math.sin(t * .23 + composition.phase);
  c.lineWidth = Math.max(.6, w / 1600);
  c.strokeStyle = '#9c9c9c'; c.fillStyle = '#eee'; c.beginPath();
  for (const p of list) {
    const gx = Math.floor(p.x / cellWidth) + 1, gy = Math.floor(p.y / cellWidth) + 1;
    let n = 0, sx = 0, sy = 0, svx = 0, svy = 0, ax = 0, ay = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const bin = grid[(gy + j) * gridSide + gx + i];
        if (!bin) continue;
        n += bin.items.length; sx += bin.x; sy += bin.y; svx += bin.vx; svy += bin.vy;
        // Bound short-distance samples even when all tracers gather at the cursor.
        const stride = Math.max(1, Math.ceil(bin.items.length / 6));
        for (let k = 0; k < bin.items.length; k += stride) {
          const other = bin.items[k], dx = p.x - other.x, dy = p.y - other.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= .0005 || d2 === 0) continue;
          const repel = .000012 * (1 - Math.sqrt(d2) / .023) / (d2 + .00002);
          ax += dx * repel; ay += dy * repel;
        }
      }
    }
    if (n > 1) {
      const cohesion = .12 + tension * .65;
      ax += (sx / n - p.x) * cohesion + (svx / n - p.vx) * 2;
      ay += (sy / n - p.y) * cohesion + (svy / n - p.vy) * 2;
    }
    const spread = 1.47 - .72 * tension;
    const targetX = homeX + p.homeX * spread + .045 * Math.sin(p.homeY * 13 + t * .3);
    const targetY = homeY + p.homeY * spread * 1.17 + .04 * Math.cos(p.homeX * 14 - t * .25);
    const [fx, fy] = influence(p.x, p.y);
    p.vx = (p.vx + (ax + (targetX - p.x) * 1.6 + fx * 2) * speed) * drag;
    p.vy = (p.vy + (ay + (targetY - p.y) * 1.6 + fy * 2) * speed) * drag;
    const velocity = Math.hypot(p.vx, p.vy);
    if (velocity > .32) { p.vx *= .32 / velocity; p.vy *= .32 / velocity; }
    const ox = p.x, oy = p.y;
    p.x += p.vx * speed; p.y += p.vy * speed;
    if (p.x < .025 || p.x > .975) { p.x = Math.max(.025, Math.min(.975, p.x)); p.vx *= -.65; }
    if (p.y < .035 || p.y > .965) { p.y = Math.max(.035, Math.min(.965, p.y)); p.vy *= -.65; }
    c.moveTo(ox * w, oy * h); c.lineTo(p.x * w, p.y * h);
    c.fillRect(p.x * w, p.y * h, Math.max(.9, w / 1200), Math.max(.9, w / 1200));
  }
  c.stroke();
}

function advect(c, w, h, list, t, dt, fade = true) {
  dt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, .04)) : 0;
  if (dt === 0) return;
  if (fade) {
    c.fillStyle = ['rgba(0,0,0,.045)', 'rgba(0,0,0,.08)', 'rgba(0,0,0,.34)'][mode];
    c.fillRect(0, 0, w, h);
  }
  if (mode === 2) { swarm(c, w, h, list, t, dt); return; }
  const centers = mode === 0 ? movingVortices(t) : null;
  c.lineWidth = Math.max(.55, w / (mode === 1 ? 1300 : 1700));
  const speed = (.5 + energy * 1.9) * dt;
  const shades = ['#303030', '#656565', '#aaa', '#eee'];
  for (let group = 0; group < 4; group++) {
    c.beginPath(); c.strokeStyle = shades[group]; c.globalAlpha = mode === 1 ? .70 : .48;
    for (let i = group; i < list.length; i += 4) {
      const p = list[i];
      if (p.age++ > p.life || p.x < -.03 || p.x > 1.03 || p.y < -.03 || p.y > 1.03) {
        spawn(p, false, t);
        continue;
      }
      const [vx, vy] = field(p.x, p.y, t, p, centers);
      c.moveTo(p.x * w, p.y * h);
      p.x += vx * speed; p.y += vy * speed;
      c.lineTo(p.x * w, p.y * h);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

function initField() {
  seed = compositionSeed;
  composition = buildComposition(compositionSeed);
  particles = makeParticles(mode === 2 ? 4200 : 10000);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const warmupSteps = mode === 2 ? 20 : 65;
  for (let i = 0; i < warmupSteps; i++) {
    advect(ctx, canvas.width, canvas.height, particles, time + i * .02, .026);
  }
  stepCount = 0;
}


function drawPoster(context, width, height) {
  const randomState = seed;
  context.fillStyle = '#000';
  context.fillRect(0, 0, width, height);
  context.save();
  try {
    seed = compositionSeed;
    const printParticles = makeParticles(mode === 2 ? 6500 : 18000);
    const artWidth = width * .86;
    const artHeight = height * .66;
    context.translate(width * .07, height * .22);
    context.beginPath();
    context.rect(0, 0, artWidth, artHeight);
    context.clip();
    for (let frame = 0; frame < 150; frame++) {
      advect(context, artWidth, artHeight, printParticles, time + frame * .018, .022);
    }
  } finally {
    seed = randomState;
    context.restore();
  }
  context.fillStyle = '#eee';
  context.font = '400 ' + (width * .157) + 'px "Field Display", serif';
  context.fillText('Emergence', width * .07, height * .119, width * .86);
  context.font = '400 ' + (width * .019) + 'px "Bodoni Moda", serif';
  context.fillText(modeNames[mode].toUpperCase() + '   /   SEED ' + compositionSeed, width * .07, height * .174);
  context.fillText('Local motion. Collective structure.', width * .07, height * .945);
  context.fillStyle = '#aaa';
  context.font = '400 ' + (width * .014) + 'px "Bodoni Moda", serif';
  context.fillText(studies[mode].parameter.toUpperCase() + ' ' + Math.round(tension * 100) +
    '%   /   SPEED ' + flowMultiplier() + 'x', width * .07, height * .967);
}

  function reset(options = {}) {
    mode = options.mode ?? mode;
    compositionSeed = options.seed ?? compositionSeed;
    setParameters(options.strength ?? tension * 100, options.speed ?? energy * 100);
    time = 0; inside = press = false; active = scatter = brushX = brushY = 0;
    px = py = .5;
    initField();
  }
  function setParameters(strength, speed) {
    tension = Math.min(100, Math.max(0, strength)) / 100;
    energy = Math.min(100, Math.max(0, speed)) / 100;
  }
  function step() {
    const dt = 1 / 30;
    time += dt;
    active = inside ? 1 : active * .95;
    brushX *= .83; brushY *= .83;
    advect(ctx, canvas.width, canvas.height, particles, time, dt);
    stepCount++;
  }
  function gesture(x,y,velocityX=0,velocityY=0,down=false) {
    px=x; py=y; inside=true; active=1;
    brushX=Math.max(-3,Math.min(3,velocityX)); brushY=Math.max(-3,Math.min(3,velocityY));
    if (down && !press) for (const p of particles) {
      const dx=p.x-px, dy=p.y-py, d=Math.hypot(dx,dy)+.002, k=Math.exp(-d*d/.05);
      if (mode===2) { p.vx+=dx/d*k*.65; p.vy+=dy/d*k*.65; }
      else { p.x+=dx/d*k*.025; p.y+=dy/d*k*.025; }
    }
    press=down;
  }
  return {
    reset, setParameters, step, gesture,
    leave() { inside=false; press=false; },
    release() { press=false; },
    camera(x,y,amount) { px=x; py=y; active=Math.max(0,Math.min(1,amount)); },
    poster(printCanvas) { drawPoster(printCanvas.getContext('2d'), printCanvas.width, printCanvas.height); },
    get stats() { return {time, stepCount, count:particles.length, speed:flowMultiplier()}; },
    studies
  };
}
