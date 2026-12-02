'use strict';
    const PHYSICS = Object.freeze({
      mass: 0.057,
      radius: 0.0335,
      gravity: 9.81,
      airDensity: 1.225,
      dragCoefficient: 0.55,
      startHeight: 0.90,
      timeStep: 1 / 240,
      maxTime: 8,
      spinDecay: 0.035,
      liftCoefficientScale: 0.65,
      liftCoefficientCap: 0.35,
      netHeight: 0.914,
      courtLength: 23.77,
      courtWidth: 10.97
    });

    const COURT = Object.freeze({
      length: PHYSICS.courtLength,
      width: PHYSICS.courtWidth,
      netX: PHYSICS.courtLength / 2,
      netHeight: PHYSICS.netHeight
    });

    const DEFAULT_SHOT = Object.freeze({
      angle: 55,
      power: 39,
      speed: 13.36,
      spin: 1200,
      surfaces: Object.freeze({
        grass: Object.freeze({ e: 0.58, mu: 0.38 }),
        clay: Object.freeze({ e: 0.72, mu: 0.70 }),
        hard: Object.freeze({ e: 0.82, mu: 0.52 })
      })
    });

    const SURFACE_META = Object.freeze({
      grass: { name: '草地', english: 'Grass', color: '#2f8b52', soft: '#d7e8c9' },
      clay: { name: '红土', english: 'Clay', color: '#df6843', soft: '#f6c5aa' },
      hard: { name: '硬地', english: 'Hard', color: '#2479c2', soft: '#bcdff1' }
    });

    const TAU = Math.PI * 2;
    const BALL_AREA = Math.PI * PHYSICS.radius * PHYSICS.radius;
    const BALL_INERTIA = 0.4 * PHYSICS.mass * PHYSICS.radius * PHYSICS.radius;
    const DRAG_FACTOR = 0.5 * PHYSICS.airDensity * PHYSICS.dragCoefficient * BALL_AREA / PHYSICS.mass;
    const LIFT_FACTOR = 0.5 * PHYSICS.airDensity * BALL_AREA / PHYSICS.mass;

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    function cloneShot(shot) {
      return {
        angle: Number(shot.angle),
        power: Number(shot.power),
        speed: Number(shot.speed),
        spin: Number(shot.spin),
        surfaces: {
          grass: { e: Number(shot.surfaces.grass.e), mu: Number(shot.surfaces.grass.mu) },
          clay: { e: Number(shot.surfaces.clay.e), mu: Number(shot.surfaces.clay.mu) },
          hard: { e: Number(shot.surfaces.hard.e), mu: Number(shot.surfaces.hard.mu) }
        }
      };
    }

    function normalizeShot(shot) {
      const next = cloneShot(shot);
      next.angle = clamp(Number.isFinite(next.angle) ? next.angle : DEFAULT_SHOT.angle, 5, 85);
      next.speed = clamp(Number.isFinite(next.speed) ? next.speed : DEFAULT_SHOT.speed, 4, 28);
      next.power = clamp(Math.round((next.speed - 4) / 24 * 100 * 1e6) / 1e6, 0, 100);
      next.spin = clamp(Number.isFinite(next.spin) ? next.spin : DEFAULT_SHOT.spin, -3000, 3000);
      for (const key of Object.keys(next.surfaces)) {
        next.surfaces[key].e = clamp(Number(next.surfaces[key].e) || DEFAULT_SHOT.surfaces[key].e, 0.1, 0.95);
        next.surfaces[key].mu = clamp(Number.isFinite(Number(next.surfaces[key].mu)) ? Number(next.surfaces[key].mu) : DEFAULT_SHOT.surfaces[key].mu, 0, 1.2);
      }
      return next;
    }

    function initialState(shot) {
      const angle = shot.angle * Math.PI / 180;
      const horizontalSpeed = shot.speed * Math.cos(angle);
      const diagonalX = COURT.length;
      const diagonalZ = 8.23;
      const diagonalLength = Math.hypot(diagonalX, diagonalZ);
      return {
        x: 0,
        y: PHYSICS.startHeight,
        z: -4.115,
        vx: horizontalSpeed * diagonalX / diagonalLength,
        vy: shot.speed * Math.sin(angle),
        vz: horizontalSpeed * diagonalZ / diagonalLength,
        omega: -shot.spin * TAU / 60,
        bounces: 0
      };
    }

    function derivative(state) {
      const speed = Math.hypot(state.vx, state.vy, state.vz);
      const safeSpeed = Math.max(speed, 0.0001);
      const drag = DRAG_FACTOR * speed;
      let ax = -drag * state.vx;
      let ay = -PHYSICS.gravity - drag * state.vy;
      let az = -drag * state.vz;

      const crossX = -state.omega * state.vy;
      const crossY = state.omega * state.vx;
      const crossLength = Math.hypot(crossX, crossY);
      if (crossLength > 0.000001 && Math.abs(state.omega) > 0.000001) {
        const spinRatio = PHYSICS.radius * Math.abs(state.omega) / safeSpeed;
        const liftCoefficient = Math.min(PHYSICS.liftCoefficientCap, PHYSICS.liftCoefficientScale * spinRatio);
        const lift = LIFT_FACTOR * liftCoefficient * speed * speed;
        ax += lift * crossX / crossLength;
        ay += lift * crossY / crossLength;
      }

      return { x: state.vx, y: state.vy, z: state.vz, vx: ax, vy: ay, vz: az, omega: -PHYSICS.spinDecay * state.omega, bounces: 0 };
    }

    function scaledState(state, delta, amount) {
      return {
        x: state.x + delta.x * amount,
        y: state.y + delta.y * amount,
        z: state.z + delta.z * amount,
        vx: state.vx + delta.vx * amount,
        vy: state.vy + delta.vy * amount,
        vz: state.vz + delta.vz * amount,
        omega: state.omega + delta.omega * amount,
        bounces: state.bounces
      };
    }

    function rk4(state, step) {
      const k1 = derivative(state);
      const k2 = derivative(scaledState(state, k1, step / 2));
      const k3 = derivative(scaledState(state, k2, step / 2));
      const k4 = derivative(scaledState(state, k3, step));
      const sixth = step / 6;
      return {
        x: state.x + sixth * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
        y: state.y + sixth * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
        z: state.z + sixth * (k1.z + 2 * k2.z + 2 * k3.z + k4.z),
        vx: state.vx + sixth * (k1.vx + 2 * k2.vx + 2 * k3.vx + k4.vx),
        vy: state.vy + sixth * (k1.vy + 2 * k2.vy + 2 * k3.vy + k4.vy),
        vz: state.vz + sixth * (k1.vz + 2 * k2.vz + 2 * k3.vz + k4.vz),
        omega: state.omega + sixth * (k1.omega + 2 * k2.omega + 2 * k3.omega + k4.omega),
        bounces: state.bounces
      };
    }

    function sampleState(state, time, event = '') {
      return {
        t: time,
        x: state.x,
        y: state.y,
        z: state.z,
        vx: state.vx,
        vy: state.vy,
        vz: state.vz,
        omega: state.omega,
        speed: Math.hypot(state.vx, state.vy, state.vz),
        horizontalSpeed: Math.hypot(state.vx, state.vz),
        spinRpm: -state.omega * 60 / TAU,
        bounces: state.bounces,
        event
      };
    }

    function groundContactTime(state, fullStep) {
      let low = 0;
      let high = fullStep;
      for (let i = 0; i < 36; i += 1) {
        const middle = (low + high) / 2;
        const candidate = rk4(state, middle);
        if (candidate.y > PHYSICS.radius) low = middle;
        else high = middle;
      }
      return (low + high) / 2;
    }

    function netCrossingTime(state, next, step) {
      if (!(state.x < COURT.netX && next.x >= COURT.netX)) return null;
      let low = 0;
      let high = step;
      for (let i = 0; i < 30; i += 1) {
        const middle = (low + high) / 2;
        if (rk4(state, middle).x < COURT.netX) low = middle;
        else high = middle;
      }
      return (low + high) / 2;
    }

    function landingStatus(point) {
      if (point.x < COURT.netX) return 'short';
      if (point.x > COURT.length || Math.abs(point.z) > COURT.width / 2) return 'out';
      return 'in';
    }

    function bounceImpulse(state, surface) {
      const incomingVy = state.vy;
      const normalImpulse = -(1 + surface.e) * PHYSICS.mass * incomingVy;
      state.vy += normalImpulse / PHYSICS.mass;

      const contactX = state.vx + state.omega * PHYSICS.radius;
      const contactZ = state.vz;
      const inverseEffectiveMass = 1 / PHYSICS.mass + PHYSICS.radius * PHYSICS.radius / BALL_INERTIA;
      const frictionLimit = surface.mu * normalImpulse;
      let tangentX = -contactX / inverseEffectiveMass;
      let tangentZ = -contactZ / inverseEffectiveMass;
      const tangentLength = Math.hypot(tangentX, tangentZ);
      if (tangentLength > frictionLimit && tangentLength > 0) {
        const scale = frictionLimit / tangentLength;
        tangentX *= scale;
        tangentZ *= scale;
      }

      state.vx += tangentX / PHYSICS.mass;
      state.vz += tangentZ / PHYSICS.mass;
      state.omega += PHYSICS.radius * tangentX / BALL_INERTIA;
      state.y = PHYSICS.radius;
      state.bounces += 1;
      return { normalImpulse, tangentX, tangentZ, frictionLimit };
    }

    function simulateShot(input) {
      const shot = normalizeShot(input);
      const start = initialState(shot);
      let state = { ...start };
      let time = 0;
      const pre = [sampleState(state, time, 'launch')];
      let net = { cleared: false, reason: '未过网', clearance: null, time: null };
      let firstBounce = null;
      let termination = 'timeout';

      while (time < PHYSICS.maxTime - PHYSICS.timeStep / 2) {
        const step = Math.min(PHYSICS.timeStep, PHYSICS.maxTime - time);
        const next = rk4(state, step);
        const netTime = netCrossingTime(state, next, step);
        const hasGround = next.y <= PHYSICS.radius && next.vy < 0;
        const groundTime = hasGround ? groundContactTime(state, step) : null;

        if (netTime !== null && (groundTime === null || netTime < groundTime)) {
          const atNet = rk4(state, netTime);
          const netSample = sampleState(atNet, time + netTime, 'net');
          const clearance = atNet.y - PHYSICS.radius - COURT.netHeight;
          net = { cleared: clearance > 0, reason: clearance > 0 ? '过网' : '下网', clearance, time: time + netTime, x: atNet.x, y: atNet.y };
          pre.push(netSample);
          if (!net.cleared) {
            termination = 'net';
            break;
          }
        }

        if (groundTime !== null) {
          const contact = rk4(state, groundTime);
          contact.y = PHYSICS.radius;
          time += groundTime;
          state = contact;
          firstBounce = {
            t: time,
            x: state.x,
            y: state.y,
            z: state.z,
            incoming: sampleState(state, time, 'bounce1'),
            landing: landingStatus(state)
          };
          pre.push(sampleState(state, time, 'bounce1'));
          termination = 'bounce';
          break;
        }

        state = next;
        time += step;
        pre.push(sampleState(state, time, 'flight'));
      }

      if (firstBounce && firstBounce.x < COURT.netX) {
        net = { ...net, cleared: false, reason: '一落未过网', clearance: net.clearance, time: net.time };
      }

      const surfaces = {};
      for (const key of Object.keys(SURFACE_META)) {
        if (!firstBounce) {
          surfaces[key] = {
            key,
            trajectory: pre.slice(),
            metrics: null,
            secondBounce: null,
            firstBounce: null,
            duration: pre[pre.length - 1].t
          };
          continue;
        }

        const surface = shot.surfaces[key];
        let postState = {
          x: firstBounce.x,
          y: PHYSICS.radius,
          z: firstBounce.z,
          vx: firstBounce.incoming.vx,
          vy: firstBounce.incoming.vy,
          vz: firstBounce.incoming.vz,
          omega: firstBounce.incoming.omega,
          bounces: 1
        };
        const impulse = bounceImpulse(postState, surface);
        const post = [sampleState(postState, firstBounce.t, 'bounce1Post')];
        let postTime = firstBounce.t;
        let maxHeight = postState.y;
        let secondBounce = null;

        while (postTime < PHYSICS.maxTime - PHYSICS.timeStep / 2) {
          const step = Math.min(PHYSICS.timeStep, PHYSICS.maxTime - postTime);
          const next = rk4(postState, step);
          if (next.y <= PHYSICS.radius && next.vy < 0) {
            const contactStep = groundContactTime(postState, step);
            const contact = rk4(postState, contactStep);
            contact.y = PHYSICS.radius;
            postTime += contactStep;
            contact.bounces = 2;
            secondBounce = {
              t: postTime,
              x: contact.x,
              y: contact.y,
              z: contact.z,
              incoming: sampleState(contact, postTime, 'bounce2'),
              landing: landingStatus(contact)
            };
            post.push(sampleState(contact, postTime, 'bounce2'));
            break;
          }
          postState = next;
          postTime += step;
          maxHeight = Math.max(maxHeight, postState.y);
          post.push(sampleState(postState, postTime, 'bounceFlight'));
        }

        const metrics = {
          reboundHeight: Math.max(0, maxHeight - PHYSICS.radius),
          postBounceHorizontalSpeed: Math.hypot(post[0].vx, post[0].vz),
          distanceToSecond: secondBounce ? Math.hypot(secondBounce.x - firstBounce.x, secondBounce.z - firstBounce.z) : null,
          postBounceSpinRpm: post[0].spinRpm,
          impulse
        };
        surfaces[key] = {
          key,
          trajectory: pre.concat(post),
          metrics,
          secondBounce,
          firstBounce,
          duration: post[post.length - 1].t
        };
      }

      const duration = Math.max(...Object.values(surfaces).map(item => item.duration));
      return {
        shot,
        start,
        pre,
        net,
        firstBounce,
        termination,
        surfaces,
        duration,
        launchSpeed: shot.speed
      };
    }

    function sampleAt(trajectory, time) {
      if (!trajectory.length) return null;
      if (time <= trajectory[0].t) return { ...trajectory[0] };
      if (time >= trajectory[trajectory.length - 1].t) return { ...trajectory[trajectory.length - 1] };
      let low = 0;
      let high = trajectory.length - 1;
      while (low + 1 < high) {
        const middle = (low + high) >> 1;
        if (trajectory[middle].t <= time) low = middle;
        else high = middle;
      }
      const a = trajectory[low];
      const b = trajectory[high];
      const span = b.t - a.t;
      const amount = span > 0 ? (time - a.t) / span : 0;
      const result = {};
      for (const key of Object.keys(a)) {
        if (typeof a[key] === 'number') result[key] = a[key] + (b[key] - a[key]) * amount;
        else result[key] = amount < 0.5 ? a[key] : b[key];
      }
      result.t = time;
      result.speed = Math.hypot(result.vx, result.vy, result.vz);
      result.horizontalSpeed = Math.hypot(result.vx, result.vz);
      result.spinRpm = -result.omega * 60 / TAU;
      return result;
    }

    function statusText(status) {
      return status === 'in' ? '界内' : status === 'out' ? '出界' : status === 'short' ? '未过网' : '—';
    }

    function seededRandom(seed) {
      let value = seed >>> 0;
      return function random() {
        value += 0x6D2B79F5;
        let t = value;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    class CourtRenderer {
      constructor(key, canvas, tooltip) {
        this.key = key;
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.tooltip = tooltip;
        this.meta = SURFACE_META[key];
        this.result = null;
        this.mode = 'top';
        this.playhead = 0;
        this.hover = null;
        this.pinned = false;
        this.width = 0;
        this.height = 0;
        this.dpr = 1;
        this.particles = [];
        this.resize();
      }

      setResult(result) {
        this.result = result;
        this.hover = null;
        this.pinned = false;
        this.tooltip.classList.remove('visible');
        this.particles = this.createParticles(result);
      }

      createParticles(result) {
        const particles = [];
        const seedBase = this.key === 'grass' ? 101 : this.key === 'clay' ? 202 : 303;
        const colors = this.key === 'grass'
          ? ['#79b968', '#a7cf72', '#3f7f49', '#d2df79']
          : this.key === 'clay'
            ? ['#e79a6b', '#c96b45', '#f2bd8d', '#a94f32']
            : ['#a9d5e2', '#5fa4bf', '#e2f2f3', '#3979a7'];
        const surface = result.surfaces[this.key];
        const bounceTimes = [result.firstBounce?.t, surface.secondBounce?.t].filter(value => value !== null && value !== undefined);
        bounceTimes.forEach((bounceTime, bounceIndex) => {
          const random = seededRandom(seedBase + bounceIndex * 97);
          for (let i = 0; i < 42; i += 1) {
            const angle = random() * TAU;
            const speed = 28 + random() * 105;
            particles.push({
              t: bounceTime,
              angle,
              speed,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 0.55 + random() * 0.45,
              size: 1.5 + random() * 3.1,
              color: colors[i % colors.length],
              round: this.key !== 'grass' || random() > 0.45
            });
          }
        });
        return particles;
      }

      resize() {
        const rect = this.canvas.getBoundingClientRect();
        this.width = Math.max(1, rect.width);
        this.height = Math.max(1, rect.height);
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = Math.round(this.width * this.dpr);
        this.canvas.height = Math.round(this.height * this.dpr);
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this.draw();
      }

      getLayout() {
        const w = this.width;
        const h = this.height;
        if (this.mode === 'side') {
          let peak = 6;
          if (this.result) {
            for (const surface of Object.values(this.result.surfaces)) {
              for (const sample of surface.trajectory) peak = Math.max(peak, sample.y);
            }
          }
          const yMax = Math.min(44, Math.max(6, peak * 1.16));
          return {
            left: 24,
            right: w - 18,
            top: 36,
            bottom: h - 48,
            xMin: -1.1,
            xMax: COURT.length + 1.3,
            yMax,
            ground: h - 48
          };
        }

        const bufferX = 2.2;
        const bufferY = 2.2;
        const totalWidth = COURT.length + bufferX * 2;
        const totalHeight = COURT.width + bufferY * 2;
        const scale = Math.max(1, Math.min((w - 30) / totalWidth, (h - 42) / totalHeight));
        const courtWidth = COURT.length * scale;
        const courtHeight = COURT.width * scale;
        const centerX = w / 2;
        const centerY = h / 2;
        const courtLeft = centerX - courtWidth / 2;
        const courtRight = centerX + courtWidth / 2;
        const courtTop = centerY - courtHeight / 2;
        const courtBottom = centerY + courtHeight / 2;
        return {
          left: courtLeft - bufferX * scale,
          right: courtRight + bufferX * scale,
          top: courtTop - bufferY * scale,
          bottom: courtBottom + bufferY * scale,
          courtLeft,
          courtRight,
          courtTop,
          courtBottom,
          centerX,
          centerY,
          dimensionY: Math.min(h - 16, courtBottom + 20),
          scale
        };
      }

      mapPoint(point, layout = this.getLayout()) {
        if (this.mode === 'top') {
          return {
            x: layout.courtLeft + point.x * layout.scale,
            y: layout.centerY + point.z * layout.scale
          };
        }
        return {
          x: layout.left + (point.x - layout.xMin) / (layout.xMax - layout.xMin) * (layout.right - layout.left),
          y: layout.ground - point.y / layout.yMax * (layout.ground - layout.top)
        };
      }

      drawTopCourt(layout) {
        const cacheKey = `top:${this.width}:${this.height}:${this.dpr}`;
        if (this.courtCache?.key === cacheKey) {
          this.ctx.drawImage(this.courtCache.canvas, 0, 0, this.width, this.height);
          return;
        }

        const layer = document.createElement('canvas');
        layer.width = this.canvas.width;
        layer.height = this.canvas.height;
        const ctx = layer.getContext('2d');
        ctx.scale(this.dpr, this.dpr);

        const palette = this.key === 'grass'
          ? { base: '#1f6b43', field: '#4fa65b', stripeA: '#5bb467', stripeB: '#438f50', accent: '#d7e8c9', dark: '#123b2a' }
          : this.key === 'clay'
            ? { base: '#b84f32', field: '#df704b', stripeA: '#e67a54', stripeB: '#d86643', accent: '#f6c5aa', dark: '#6f2b1d' }
            : { base: '#1d5c55', field: '#2b82c5', stripeA: '#2475b8', stripeB: '#2b82c5', accent: '#bcdff1', dark: '#123f3b' };

        ctx.fillStyle = palette.base;
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = palette.accent;
        ctx.beginPath();
        ctx.moveTo(0, this.height);
        ctx.lineTo(this.width * 0.24, this.height);
        ctx.lineTo(0, this.height * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const random = seededRandom(this.key === 'grass' ? 410 : this.key === 'clay' ? 820 : 1230);
        const courtWidth = layout.courtRight - layout.courtLeft;
        const courtHeight = layout.courtBottom - layout.courtTop;

        ctx.fillStyle = palette.dark;
        ctx.fillRect(layout.courtLeft + 8, layout.courtTop + 8, courtWidth, courtHeight);
        ctx.fillStyle = palette.field;
        ctx.fillRect(layout.courtLeft, layout.courtTop, courtWidth, courtHeight);

        ctx.save();
        ctx.beginPath();
        ctx.rect(layout.courtLeft, layout.courtTop, courtWidth, courtHeight);
        ctx.clip();

        if (this.key === 'grass') {
          for (let i = 0; i < 12; i += 1) {
            ctx.fillStyle = i % 2 ? palette.stripeA : palette.stripeB;
            ctx.fillRect(layout.courtLeft + courtWidth * i / 12, layout.courtTop, courtWidth / 12 + 0.5, courtHeight);
          }
        }

        if (this.key === 'clay') {
          for (let i = 0; i < 13; i += 1) {
            const y = layout.courtTop + random() * courtHeight;
            ctx.strokeStyle = i % 2 ? 'rgba(255,214,171,.13)' : 'rgba(111,43,29,.10)';
            ctx.lineWidth = 2 + random() * 3;
            ctx.beginPath();
            ctx.moveTo(layout.courtLeft - 8, y);
            ctx.bezierCurveTo(layout.courtLeft + courtWidth * 0.32, y - 5, layout.courtRight - courtWidth * 0.28, y + 6, layout.courtRight + 8, y + 1);
            ctx.stroke();
          }
        }

        if (this.key === 'hard') {
          ctx.fillStyle = 'rgba(255,255,255,.045)';
          ctx.fillRect(layout.courtLeft, layout.courtTop, courtWidth * 0.36, courtHeight);
          ctx.fillStyle = 'rgba(8,40,52,.04)';
          ctx.fillRect(layout.courtLeft + courtWidth * 0.72, layout.courtTop, courtWidth * 0.28, courtHeight);
        }

        const textureCount = this.key === 'grass' ? 2600 : this.key === 'clay' ? 1900 : 1500;
        for (let i = 0; i < textureCount; i += 1) {
          const x = layout.courtLeft + random() * courtWidth;
          const y = layout.courtTop + random() * courtHeight;
          const light = random() > 0.5;
          if (this.key === 'grass') {
            ctx.strokeStyle = light ? 'rgba(231,244,171,.26)' : 'rgba(10,48,25,.24)';
            ctx.lineWidth = 0.45 + random() * 0.4;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + (random() - 0.5) * 1.4, y - 0.8 - random() * 1.6);
            ctx.stroke();
          } else {
            ctx.fillStyle = light
              ? this.key === 'clay' ? 'rgba(255,222,183,.24)' : 'rgba(225,247,250,.16)'
              : this.key === 'clay' ? 'rgba(111,43,29,.18)' : 'rgba(8,40,52,.14)';
            const size = this.key === 'clay' ? 0.45 + random() * 0.8 : 0.5;
            ctx.fillRect(x, y, size, size);
          }
        }

        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = 0.12;
        for (let row = 0; row < 5; row += 1) {
          for (let col = 0; col < 7; col += 1) {
            ctx.beginPath();
            ctx.arc(layout.courtRight - 10 - col * 7, layout.courtTop + 10 + row * 7, 1.2, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();

        ctx.strokeStyle = palette.dark;
        ctx.lineWidth = 3;
        ctx.strokeRect(layout.courtLeft, layout.courtTop, courtWidth, courtHeight);

        const line = (x1, z1, x2, z2, width = 2.1) => {
          const p = this.mapPoint({ x: x1, z: z1 }, layout);
          const q = this.mapPoint({ x: x2, z: z2 }, layout);
          ctx.lineCap = 'butt';
          ctx.strokeStyle = palette.dark;
          ctx.lineWidth = width + 2.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
          ctx.strokeStyle = '#fffaf0';
          ctx.lineWidth = width;
          ctx.stroke();
        };

        const half = COURT.width / 2;
        const single = 4.115;
        const serviceA = COURT.netX - 6.4;
        const serviceB = COURT.netX + 6.4;
        for (const z of [-half, half, -single, single]) line(0, z, COURT.length, z, z === -half || z === half ? 2.35 : 2);
        for (const x of [0, COURT.length]) line(x, -half, x, half, 2.45);
        for (const x of [serviceA, serviceB]) line(x, -single, x, single, 2);
        line(serviceA, 0, serviceB, 0, 2);
        line(0, 0, 0.24, 0, 2.35);
        line(COURT.length, 0, COURT.length - 0.24, 0, 2.35);

        const netA = this.mapPoint({ x: COURT.netX, z: -half - 0.34 }, layout);
        const netB = this.mapPoint({ x: COURT.netX, z: half + 0.34 }, layout);
        ctx.lineCap = 'round';
        ctx.strokeStyle = palette.dark;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(netA.x, netA.y + 4);
        ctx.lineTo(netB.x, netB.y + 4);
        ctx.stroke();
        ctx.strokeStyle = '#142e2b';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(netA.x, netA.y);
        ctx.lineTo(netB.x, netB.y);
        ctx.stroke();
        ctx.strokeStyle = '#fffaf0';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        for (const post of [netA, netB]) {
          ctx.fillStyle = '#142e2b';
          ctx.strokeStyle = '#fffaf0';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(post.x, post.y, 4, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }

        const startPoint = this.mapPoint({ x: 0, z: -4.115 }, layout);
        ctx.fillStyle = '#142e2b';
        ctx.beginPath();
        ctx.arc(startPoint.x, startPoint.y, 6.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#f3df4f';
        ctx.beginPath();
        ctx.arc(startPoint.x, startPoint.y, 3.2, 0, TAU);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,250,240,.86)';
        ctx.font = '900 8px Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('FAR BASELINE / 对侧底线', layout.courtRight - 4, Math.max(13, layout.courtTop - 9));
        ctx.textAlign = 'left';
        ctx.fillText('START / 起球端', layout.courtLeft + 4, Math.min(this.height - 10, layout.courtBottom + 17));
        ctx.fillStyle = 'rgba(255,250,240,.56)';
        ctx.font = '700 8px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('23.77 × 10.97 m', layout.centerX, Math.min(this.height - 22, layout.courtBottom + 29));

        this.courtCache = { key: cacheKey, canvas: layer };
        this.ctx.drawImage(layer, 0, 0, this.width, this.height);
      }

      drawCourt(layout) {
        if (this.mode === 'top') { this.drawTopCourt(layout); return; }
        const ctx = this.ctx;
        const x0 = this.mapPoint({ x: 0, z: 0 }, layout).x;
        const x1 = this.mapPoint({ x: COURT.length, z: 0 }, layout).x;
        const ground = layout.ground;
        const background = this.key === 'grass' ? '#dce8d2' : this.key === 'clay' ? '#f1c3a8' : '#b9d9ed';
        const shape = this.key === 'grass' ? '#b9d3a7' : this.key === 'clay' ? '#e7a17e' : '#8fc2df';

        ctx.save();
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = shape;
        ctx.beginPath();
        ctx.arc(this.width * 0.82, this.height * 0.27, Math.min(58, this.height * 0.2), 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(243,223,79,.32)';
        ctx.beginPath();
        ctx.moveTo(this.width * 0.68, 0);
        ctx.lineTo(this.width, 0);
        ctx.lineTo(this.width, this.height * 0.34);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = this.meta.color;
        ctx.fillRect(x0, ground, x1 - x0, 18);
        ctx.strokeStyle = '#142e2b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x0, ground, x1 - x0, 18);
        ctx.strokeStyle = '#fffaf0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0, ground + 1);
        ctx.lineTo(x1, ground + 1);
        ctx.stroke();

        const netX = this.mapPoint({ x: COURT.netX, z: 0 }, layout).x;
        const netTop = this.mapPoint({ x: COURT.netX, y: COURT.netHeight, z: 0 }, layout).y;
        ctx.strokeStyle = '#142e2b';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(netX, ground);
        ctx.lineTo(netX, netTop);
        ctx.stroke();
        ctx.strokeStyle = '#fffaf0';
        ctx.lineWidth = 1.2;
        for (let i = 0; i <= 6; i += 1) {
          const y = ground - (ground - netTop) * i / 6;
          ctx.beginPath();
          ctx.moveTo(netX - 6, y);
          ctx.lineTo(netX + 6, y);
          ctx.stroke();
        }
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(netX + i * 2.8, ground);
          ctx.lineTo(netX + i * 2.8, netTop);
          ctx.stroke();
        }
        ctx.fillStyle = '#142e2b';
        ctx.font = '900 8px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NET', netX, netTop - 7);

        ctx.fillStyle = 'rgba(20,46,43,.62)';
        ctx.font = '800 8px Arial, sans-serif';
        ctx.textAlign = 'center';
        for (let x = 0; x <= 20; x += 5) {
          const px = this.mapPoint({ x, z: 0 }, layout).x;
          ctx.fillText(`${x} m`, px, ground + 31);
        }
        ctx.restore();
      }

      drawGrid(layout) {
        if (this.mode === 'top') return;
        const ctx = this.ctx;
        ctx.save();
        ctx.strokeStyle = 'rgba(20,46,43,0.13)';
        ctx.lineWidth = 1;
        const step = layout.yMax > 20 ? 10 : layout.yMax > 10 ? 5 : layout.yMax > 4 ? 1 : 2;
        for (let y = step; y < layout.yMax; y += step) {
          const py = this.mapPoint({ x: 0, y, z: 0 }, layout).y;
          ctx.beginPath();
          ctx.moveTo(layout.left, py);
          ctx.lineTo(layout.right, py);
          ctx.stroke();
          ctx.fillStyle = 'rgba(20,46,43,.55)';
          ctx.font = '800 8px Arial, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(`${y}m`, layout.left - 5, py + 3);
        }
        ctx.fillStyle = 'rgba(20,46,43,.62)';
        ctx.font = '900 8px Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('高度 / m', layout.left, 29);
        ctx.restore();
      }

      drawApexLabel(layout) {
        if (this.mode !== 'side' || !this.result?.pre?.length) return;
        let apex = this.result.pre[0];
        for (const sample of this.result.pre) {
          if (sample.y > apex.y) apex = sample;
        }
        const p = this.mapPoint(apex, layout);
        const label = `峰值 ${apex.y.toFixed(2)} m · ${apex.t.toFixed(2)} s`;
        const ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = '#f3df4f';
        ctx.strokeStyle = '#142e2b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.6, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.font = '900 9px Arial, sans-serif';
        const width = ctx.measureText(label).width;
        ctx.fillStyle = '#142e2b';
        ctx.fillRect(p.x - width / 2 - 5, p.y - 26, width + 10, 17);
        ctx.fillStyle = '#f3df4f';
        ctx.fillRect(p.x - width / 2 - 6, p.y - 24, width + 12, 15);
        ctx.fillStyle = '#142e2b';
        ctx.textAlign = 'center';
        ctx.fillText(label, p.x, p.y - 13);
        ctx.restore();
      }

      drawTrajectory(layout) {
        if (!this.result) return;
        const ctx = this.ctx;
        const surface = this.result.surfaces[this.key];
        const trajectory = surface.trajectory;
        const bounceTime = this.result.firstBounce?.t ?? Infinity;
        const top = this.mode === 'top';

        const strokeSegment = (a, b, color, width, dashed, halo = false) => {
          if (halo) {
            ctx.strokeStyle = 'rgba(7,18,13,.58)';
            ctx.lineWidth = width + 2.6;
            ctx.setLineDash(dashed ? [4, 6] : []);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.setLineDash(dashed ? [4, 6] : []);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        };

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trajectory.length; i += 1) {
          const a = trajectory[i - 1];
          const b = trajectory[i];
          const common = b.t <= bounceTime + 1e-9;
          const pa = this.mapPoint(a, layout);
          const pb = this.mapPoint(b, layout);
          if (top) {
            strokeSegment(pa, pb, common ? 'rgba(247,246,232,.82)' : 'rgba(222,239,104,.88)', common ? 1.65 : 1.9, true, true);
          } else {
            strokeSegment(pa, pb, common ? 'rgba(38,55,45,.28)' : this.hexToRgba(this.meta.color, 0.38), common ? 1.4 : 1.7, true, false);
          }
        }

        const points = [];
        for (let i = 0; i < trajectory.length; i += 1) {
          const sample = trajectory[i];
          if (sample.t > this.playhead) break;
          points.push({ sample, point: this.mapPoint(sample, layout) });
        }
        const current = sampleAt(trajectory, this.playhead);
        if (current && (!points.length || points[points.length - 1].sample.t < this.playhead)) {
          points.push({ sample: current, point: this.mapPoint(current, layout) });
        }
        for (let i = 1; i < points.length; i += 1) {
          const a = points[i - 1];
          const b = points[i];
          const common = b.sample.t <= bounceTime + 1e-9;
          if (top) {
            strokeSegment(a.point, b.point, common ? '#f7f6e8' : '#deef68', common ? 2.35 : 2.65, false, true);
          } else {
            strokeSegment(a.point, b.point, common ? '#34483b' : this.meta.color, common ? 2.2 : 2.5, false, false);
          }
        }
        ctx.restore();
      }

      drawMarkers(layout) {
        if (!this.result?.firstBounce) return;
        const ctx = this.ctx;
        const first = this.result.firstBounce;
        const second = this.result.surfaces[this.key].secondBounce;
        const top = this.mode === 'top';

        const drawMarker = (point, label, secondMarker = false) => {
          const p = this.mapPoint(point, layout);
          ctx.save();
          if (top) {
            ctx.fillStyle = 'rgba(7,18,13,.72)';
            ctx.beginPath();
            ctx.arc(p.x, p.y, secondMarker ? 8 : 9, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = '#f7f6e8';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, secondMarker ? 5.8 : 6.8, 0, TAU);
            ctx.stroke();
            if (secondMarker) {
              ctx.strokeStyle = '#deef68';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(p.x - 3, p.y - 3);
              ctx.lineTo(p.x + 3, p.y + 3);
              ctx.moveTo(p.x + 3, p.y - 3);
              ctx.lineTo(p.x - 3, p.y + 3);
              ctx.stroke();
            } else {
              ctx.fillStyle = this.meta.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, 3.4, 0, TAU);
              ctx.fill();
            }
            const labelY = p.y < layout.courtTop + 24 ? p.y + 21 : p.y - 15;
            ctx.font = '700 9px ui-sans-serif, system-ui, sans-serif';
            const textWidth = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(7,18,13,.78)';
            ctx.fillRect(p.x - textWidth / 2 - 5, labelY - 9, textWidth + 10, 13);
            ctx.fillStyle = '#fffbe6';
            ctx.textAlign = 'center';
            ctx.fillText(label, p.x, labelY + 1);
          } else {
            ctx.strokeStyle = 'rgba(255,255,255,.9)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(p.x, p.y, secondMarker ? 5.5 : 7, 0, TAU);
            ctx.stroke();
            ctx.strokeStyle = this.meta.color;
            ctx.lineWidth = 1.8;
            ctx.stroke();
            if (secondMarker) {
              ctx.beginPath();
              ctx.moveTo(p.x - 2.5, p.y - 2.5);
              ctx.lineTo(p.x + 2.5, p.y + 2.5);
              ctx.moveTo(p.x + 2.5, p.y - 2.5);
              ctx.lineTo(p.x - 2.5, p.y + 2.5);
              ctx.stroke();
            }
            ctx.fillStyle = this.meta.color;
            ctx.font = '700 8px ui-sans-serif, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(label, p.x, p.y - 12);
          }
          ctx.restore();
        };

        drawMarker(first, '一落', false);
        if (second) drawMarker(second, '二落', true);

        if (top && second) {
          const a = this.mapPoint(first, layout);
          const b = this.mapPoint(second, layout);
          const y = layout.dimensionY;
          const distance = Math.hypot(second.x - first.x, second.z - first.z);
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(7,18,13,.62)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(a.x, y);
          ctx.lineTo(b.x, y);
          for (const x of [a.x, b.x]) {
            ctx.moveTo(x, y - 4);
            ctx.lineTo(x, y + 4);
          }
          ctx.stroke();
          ctx.strokeStyle = '#f7f6e8';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.font = '700 9px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(7,18,13,.72)';
          ctx.fillRect((a.x + b.x) / 2 - 32, y - 17, 64, 13);
          ctx.fillStyle = '#fffbe6';
          ctx.fillText(`${distance.toFixed(2)} m`, (a.x + b.x) / 2, y - 7);
          ctx.restore();
        }
      }

      drawSurfaceMarks(layout) {
        if (!this.result?.firstBounce) return;
        const ctx = this.ctx;
        const second = this.result.surfaces[this.key].secondBounce;
        const marks = [this.result.firstBounce, second].filter(Boolean);
        for (const mark of marks) {
          const p = this.mapPoint(mark, layout);
          const incoming = mark.incoming || {};
          const direction = Math.atan2(incoming.vz || 0, incoming.vx || 0);
          const length = 11 + clamp(Math.hypot(incoming.vx || 0, incoming.vz || 0) * 0.75, 0, 13);
          ctx.save();
          ctx.translate(p.x, p.y);
          if (this.mode === 'top') ctx.rotate(direction);
          ctx.globalAlpha = 0.52;
          if (this.key === 'grass') {
            ctx.fillStyle = 'rgba(7,35,15,.34)';
            ctx.beginPath();
            ctx.ellipse(0, 0, length, 3.2, 0, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = 'rgba(197,221,126,.28)';
            ctx.lineWidth = 1;
            ctx.stroke();
          } else if (this.key === 'clay') {
            ctx.strokeStyle = 'rgba(91,35,20,.34)';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(-length, -1.8);
            ctx.lineTo(length * 0.65, -1.8);
            ctx.moveTo(-length * 0.8, 2.1);
            ctx.lineTo(length * 0.45, 2.1);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,205,151,.24)';
            ctx.lineWidth = 1;
            ctx.stroke();
          } else {
            ctx.strokeStyle = 'rgba(224,246,250,.42)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(-length * 0.7, 0);
            ctx.lineTo(length * 0.55, 0);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(8,40,52,.28)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      drawImpactEffects(layout) {
        if (!this.result?.firstBounce) return;
        const ctx = this.ctx;
        const second = this.result.surfaces[this.key].secondBounce;
        const impacts = [
          { t: this.result.firstBounce.t, point: this.result.firstBounce },
          second ? { t: second.t, point: second } : null
        ].filter(Boolean);
        const impactColor = this.key === 'grass' ? '#d9ed55' : this.key === 'clay' ? '#ffd0a3' : '#bfe9f2';

        for (const impact of impacts) {
          const age = this.playhead - impact.t;
          if (age < 0 || age > 0.72) continue;
          const p = this.mapPoint(impact.point, layout);
          const progress = age / 0.72;
          const alpha = (1 - progress) ** 1.4;
          ctx.save();
          if (this.mode === 'top') {
            const haloRadius = 12 + progress * 48;
            const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloRadius);
            halo.addColorStop(0, this.key === 'clay' ? `rgba(255,205,151,${0.34 * alpha})` : `rgba(247,246,232,${0.30 * alpha})`);
            halo.addColorStop(0.45, this.key === 'clay' ? `rgba(201,107,69,${0.20 * alpha})` : `rgba(217,237,85,${0.14 * alpha})`);
            halo.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(p.x, p.y, haloRadius, 0, TAU);
            ctx.fill();

            ctx.globalAlpha = alpha;
            ctx.strokeStyle = impactColor;
            ctx.lineWidth = 1 + 2.8 * (1 - progress);
            ctx.beginPath();
            ctx.arc(p.x, p.y, 7 + progress * 38, 0, TAU);
            ctx.stroke();

            ctx.globalAlpha = alpha * 0.72;
            ctx.lineWidth = 1.4;
            for (let i = 0; i < 10; i += 1) {
              const angle = i / 10 * TAU + 0.18;
              const inner = 9 + progress * 20;
              const outer = 15 + progress * 43;
              ctx.beginPath();
              ctx.moveTo(p.x + Math.cos(angle) * inner, p.y + Math.sin(angle) * inner);
              ctx.lineTo(p.x + Math.cos(angle) * outer, p.y + Math.sin(angle) * outer);
              ctx.stroke();
            }
          } else {
            const ground = this.mapPoint({ x: impact.point.x, y: 0, z: impact.point.z }, layout);
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = impactColor;
            ctx.lineWidth = 1 + 2.4 * (1 - progress);
            ctx.beginPath();
            ctx.ellipse(ground.x, ground.y + 1, 8 + progress * 34, 3 + progress * 9, 0, 0, TAU);
            ctx.stroke();
            ctx.globalAlpha = alpha * 0.55;
            ctx.beginPath();
            ctx.ellipse(ground.x, ground.y + 1, 4 + progress * 18, 1.5 + progress * 4, 0, 0, TAU);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      drawParticles(layout) {
        const ctx = this.ctx;
        const top = this.mode === 'top';
        const scale = clamp(Math.min(this.width / 380, this.height / 300), 0.78, 1.35);
        ctx.save();
        for (const particle of this.particles) {
          const age = this.playhead - particle.t;
          if (age < 0 || age > particle.life) continue;
          let origin;
          if (Math.abs(particle.t - (this.result?.firstBounce?.t ?? -99)) < 1e-6) {
            origin = this.mapPoint(this.result.firstBounce, layout);
          } else {
            origin = this.mapPoint(this.result.surfaces[this.key].secondBounce, layout);
          }
          let x;
          let y;
          if (top) {
            const travel = particle.speed * (1 - Math.exp(-age * 3.4)) * 0.92;
            x = origin.x + Math.cos(particle.angle) * travel * scale;
            y = origin.y + Math.sin(particle.angle) * travel * scale;
          } else {
            x = origin.x + particle.vx * age * scale;
            y = origin.y + (particle.vy * age + 180 * age * age) * scale;
          }
          const alpha = (1 - age / particle.life) * (this.key === 'clay' ? 0.82 : 0.96);
          const size = particle.size * scale * (this.key === 'clay' ? 1 + age * 0.9 : 1);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = particle.color;
          ctx.beginPath();
          if (particle.round) {
            ctx.arc(x, y, size, 0, TAU);
          } else {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(particle.angle);
            ctx.fillRect(-size * 1.8, -size * 0.32, size * 3.6, size * 0.64);
            ctx.restore();
          }
          ctx.fill();
        }
        ctx.restore();
      }

      drawBall(layout) {
        if (!this.result) return;
        const ctx = this.ctx;
        const trajectory = this.result.surfaces[this.key].trajectory;
        const sample = sampleAt(trajectory, this.playhead);
        if (!sample) return;
        const p = this.mapPoint(sample, layout);
        const ground = this.mapPoint({ x: sample.x, y: 0, z: sample.z }, layout);
        const height = Math.max(0, sample.y - PHYSICS.radius);
        const shadowScale = clamp(1 - height / 18, 0.42, 1);
        const top = this.mode === 'top';
        ctx.save();

        ctx.fillStyle = `rgba(4,14,9,${top ? 0.34 : 0.12 + 0.16 * shadowScale})`;
        ctx.beginPath();
        if (top) ctx.arc(ground.x + 2.2, ground.y + 3, 8.2 * shadowScale, 0, TAU);
        else ctx.ellipse(ground.x, ground.y + 1, 9 * shadowScale, 2.8 * shadowScale, 0, 0, TAU);
        ctx.fill();

        const bounceTimes = [this.result.firstBounce?.t, this.result.surfaces[this.key].secondBounce?.t].filter(value => value !== null && value !== undefined);
        let compression = 0;
        for (const bounceTime of bounceTimes) {
          const delta = Math.abs(this.playhead - bounceTime);
          if (delta < 0.14) compression = Math.max(compression, 1 - delta / 0.14);
        }
        const radius = top ? 7.4 : clamp(Math.min(this.width / 55, this.height / 42), 4.6, 7.2);
        ctx.translate(p.x, p.y);

        if (top) {
          ctx.fillStyle = 'rgba(255,255,240,.94)';
          ctx.beginPath();
          ctx.arc(0, 0, radius + 2.6, 0, TAU);
          ctx.fill();
          if (compression > 0) {
            ctx.globalAlpha = compression * 0.9;
            ctx.strokeStyle = '#f7f6e8';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(0, 0, radius + 5 + compression * 5, 0, TAU);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
        ctx.fillStyle = '#f3df4f';
        ctx.strokeStyle = '#142e2b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * (1 + compression * (top ? 0.20 : 0.46)), radius * (1 - compression * (top ? 0.12 : 0.40)), 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,214,.92)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(-radius * 0.18, -radius * 0.12, radius * 0.70, -1.2, 1.25);
        ctx.stroke();
        ctx.restore();
      }

      drawHover(layout) {
        if (!this.hover) return;
        const ctx = this.ctx;
        const p = this.mapPoint(this.hover.sample, layout);
        const top = this.mode === 'top';
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = top ? 'rgba(7,18,13,.7)' : 'rgba(255,255,255,.85)';
        ctx.lineWidth = 3.4;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        if (top) {
          ctx.moveTo(p.x, layout.top);
          ctx.lineTo(p.x, layout.bottom);
        } else {
          ctx.moveTo(p.x, layout.top);
          ctx.lineTo(p.x, layout.ground);
        }
        ctx.stroke();
        ctx.strokeStyle = top ? '#f7f6e8' : this.meta.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = top ? '#142c24' : this.meta.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.8, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      drawLabels() {
        const ctx = this.ctx;
        const top = this.mode === 'top';
        ctx.save();
        if (top) {
          ctx.shadowColor = 'rgba(4,14,9,.55)';
          ctx.shadowBlur = 3;
          ctx.shadowOffsetY = 1;
        }
        ctx.fillStyle = top ? 'rgba(255,255,235,.82)' : 'rgba(24,37,31,0.42)';
        ctx.font = '700 8px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(top ? 'TOP / 横版俯视' : 'SIDE / 侧视', 14, 19);
        ctx.textAlign = 'right';
        ctx.fillText(this.meta.english.toUpperCase(), this.width - 14, 19);
        ctx.restore();
      }

      hexToRgba(hex, alpha) {
        const value = hex.replace('#', '');
        const r = parseInt(value.slice(0, 2), 16);
        const g = parseInt(value.slice(2, 4), 16);
        const b = parseInt(value.slice(4, 6), 16);
        return `rgba(${r},${g},${b},${alpha})`;
      }

      draw() {
        if (!this.width || !this.height) return;
        const ctx = this.ctx;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.width, this.height);
        const layout = this.getLayout();
        this.drawGrid(layout);
        this.drawCourt(layout);
        this.drawTrajectory(layout);
        this.drawApexLabel(layout);
        this.drawSurfaceMarks(layout);
        this.drawMarkers(layout);
        this.drawImpactEffects(layout);
        this.drawParticles(layout);
        this.drawBall(layout);
        this.drawHover(layout);
        this.drawLabels();
      }

      nearestSample(clientX, clientY) {
        if (!this.result) return null;
        const rect = this.canvas.getBoundingClientRect();
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const layout = this.getLayout();
        let best = null;
        let bestDistance = 24 * 24;
        const trajectory = this.result.surfaces[this.key].trajectory;
        for (let i = 0; i < trajectory.length; i += 2) {
          const sample = trajectory[i];
          const point = this.mapPoint(sample, layout);
          const distance = (point.x - px) ** 2 + (point.y - py) ** 2;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = { sample, index: i, x: point.x, y: point.y };
          }
        }
        if (trajectory.length > 1) {
          const sample = trajectory[trajectory.length - 1];
          const point = this.mapPoint(sample, layout);
          const distance = (point.x - px) ** 2 + (point.y - py) ** 2;
          if (distance < bestDistance) best = { sample, index: trajectory.length - 1, x: point.x, y: point.y };
        }
        return best;
      }
    }

    const state = {
      shot: cloneShot(DEFAULT_SHOT),
      result: null,
      playhead: 0,
      playing: false,
      speed: 1,
      view: 'top',
      completed: false,
      lastTimestamp: null,
      renderers: {}
    };

    const dom = {
      angle: document.getElementById('angle'),
      power: document.getElementById('power'),
      speed: document.getElementById('speed'),
      speedNumber: document.getElementById('speedNumber'),
      spin: document.getElementById('spin'),
      angleValue: document.getElementById('angleValue'),
      powerValue: document.getElementById('powerValue'),
      speedValue: document.getElementById('speedValue'),
      spinValue: document.getElementById('spinValue'),
      mappingNote: document.getElementById('mappingNote'),
      hitBtn: document.getElementById('hitBtn'),
      pauseBtn: document.getElementById('pauseBtn'),
      frameBtn: document.getElementById('frameBtn'),
      replayBtn: document.getElementById('replayBtn'),
      resetBtn: document.getElementById('resetBtn'),
      timeline: document.getElementById('timeline'),
      timecode: document.getElementById('timecode'),
      resultState: document.getElementById('resultState'),
      netResult: document.getElementById('netResult'),
      firstResult: document.getElementById('firstResult'),
      launchResult: document.getElementById('launchResult')
    };

    function formatPower(value) {
      return Math.abs(value - Math.round(value)) < 0.05 ? String(Math.round(value)) : value.toFixed(1);
    }

    function updateRangeFill(input) {
      const min = Number(input.min);
      const max = Number(input.max);
      const value = Number(input.value);
      const percent = max > min ? (value - min) / (max - min) * 100 : 0;
      input.style.setProperty('--fill', `${clamp(percent, 0, 100)}%`);
    }

    function syncControls() {
      const shot = state.shot;
      dom.angle.value = String(shot.angle);
      dom.power.value = String(shot.power);
      dom.speed.value = String(shot.speed);
      dom.speedNumber.value = shot.speed.toFixed(2);
      dom.spin.value = String(shot.spin);
      dom.angleValue.innerHTML = `${Math.round(shot.angle)}<small>°</small>`;
      dom.powerValue.innerHTML = `${formatPower(shot.power)}<small>%</small>`;
      dom.speedValue.innerHTML = `${shot.speed.toFixed(2)}<small>m/s</small>`;
      const spinDirection = shot.spin > 0 ? '下旋' : shot.spin < 0 ? '上旋' : '无旋转';
      dom.spinValue.innerHTML = `${Math.round(shot.spin)}<small>rpm · ${spinDirection}</small>`;
      dom.mappingNote.textContent = `力量映射：v = 4 + 24 × 力量比例 · ${formatPower(shot.power)}% → ${shot.speed.toFixed(2)} m/s`;
      for (const input of [dom.angle, dom.power, dom.speed, dom.spin, dom.timeline]) updateRangeFill(input);
      for (const key of Object.keys(SURFACE_META)) {
        const eInput = document.getElementById(`${key}E`);
        const muInput = document.getElementById(`${key}Mu`);
        eInput.value = shot.surfaces[key].e.toFixed(2);
        muInput.value = shot.surfaces[key].mu.toFixed(2);
        document.getElementById(`${key}Foot`).textContent = `e ${shot.surfaces[key].e.toFixed(2)} · μ ${shot.surfaces[key].mu.toFixed(2)}`;
      }
    }

    function explainSurface(key, result) {
      const surfaceResult = result.surfaces[key];
      if (!surfaceResult.metrics) return '当前击球未形成一落，因此没有可比较的反弹数据。';
      const params = result.shot.surfaces[key];
      const averageE = Object.values(result.shot.surfaces).reduce((sum, item) => sum + item.e, 0) / 3;
      const averageMu = Object.values(result.shot.surfaces).reduce((sum, item) => sum + item.mu, 0) / 3;
      const eText = params.e > averageE + 0.03
        ? '较高 e 增强法向反弹'
        : params.e < averageE - 0.03
          ? '较低 e 削弱法向反弹'
          : 'e 带来中等法向反弹';
      const impulse = surfaceResult.metrics.impulse;
      const tangentMagnitude = Math.hypot(impulse.tangentX, impulse.tangentZ);
      const frictionSaturated = tangentMagnitude >= impulse.frictionLimit - 1e-9;
      const muText = frictionSaturated
        ? 'μ 达到上限，切向冲量明显改写水平速度与旋转'
        : params.mu > averageMu + 0.05
          ? 'μ 较高但未到上限，本次切向冲量仍由接触滑移决定'
          : params.mu < averageMu - 0.05
            ? 'μ 较低且未到上限，本次切向冲量仍由接触滑移决定'
            : 'μ 未到上限，本次切向冲量由接触滑移决定';
      const distance = surfaceResult.metrics.distanceToSecond;
      return `${eText}，${muText}；本次一落至二落 ${distance === null ? '未形成' : `${distance.toFixed(2)} m`}。`;
    }

    function metricMarkup(value, digits, unit) {
      return value === null || value === undefined ? '—' : `${value.toFixed(digits)}<small>${unit}</small>`;
    }

    function updateResultUI() {
      const result = state.result;
      if (!result) return;
      const netText = result.net.cleared
        ? `过网 · 净空 ${result.net.clearance.toFixed(2)} m`
        : result.net.reason === '下网'
          ? `下网 · ${result.net.clearance.toFixed(2)} m`
          : result.net.reason;
      dom.netResult.textContent = netText;
      dom.firstResult.textContent = result.firstBounce
        ? `${statusText(result.firstBounce.landing)} · x ${result.firstBounce.x.toFixed(2)} m`
        : `未触地 · ${result.net.reason}`;
      dom.launchResult.textContent = `${result.launchSpeed.toFixed(2)} m/s · ${result.shot.angle}°`;

      for (const key of Object.keys(SURFACE_META)) {
        const surfaceResult = result.surfaces[key];
        const status = document.getElementById(`${key}Status`);
        const bad = !result.firstBounce || result.firstBounce.landing !== 'in' || (surfaceResult.secondBounce && surfaceResult.secondBounce.landing !== 'in');
        status.classList.toggle('bad', Boolean(bad));
        if (!result.firstBounce) {
          status.textContent = result.net.reason === '下网' ? '下网 · 未触地' : result.net.reason;
        } else {
          const secondText = surfaceResult.secondBounce ? statusText(surfaceResult.secondBounce.landing) : '未形成';
          status.textContent = `一落${statusText(result.firstBounce.landing)} · 二落${secondText}`;
        }
        document.getElementById(`${key}Height`).innerHTML = metricMarkup(surfaceResult.metrics?.reboundHeight, 2, 'm');
        document.getElementById(`${key}Speed`).innerHTML = metricMarkup(surfaceResult.metrics?.postBounceHorizontalSpeed, 2, 'm/s');
        document.getElementById(`${key}Distance`).innerHTML = metricMarkup(surfaceResult.metrics?.distanceToSecond, 2, 'm');
        document.getElementById(`${key}Explain`).textContent = explainSurface(key, result);
      }
      dom.resultState.textContent = state.completed ? '播放完成' : '计算预览';
      dom.resultState.classList.toggle('complete', state.completed);
    }

    function updateTransport() {
      dom.pauseBtn.disabled = !state.playing && (state.playhead <= 0.000001 || state.playhead >= state.result.duration - 0.000001);
      dom.pauseBtn.textContent = state.playing ? '暂停' : '继续';
      dom.timeline.value = String(state.result.duration > 0 ? state.playhead / state.result.duration * 1000 : 0);
      updateRangeFill(dom.timeline);
      dom.timecode.textContent = `${state.playhead.toFixed(3)} / ${state.result.duration.toFixed(3)} s`;
    }

    function renderAll() {
      for (const renderer of Object.values(state.renderers)) {
        renderer.playhead = state.playhead;
        renderer.draw();
      }
      updateTransport();
    }

    function recompute({ resetPlayback = true } = {}) {
      state.result = simulateShot(state.shot);
      if (resetPlayback) {
        state.playhead = 0;
        state.playing = false;
        state.completed = false;
        state.lastTimestamp = null;
      } else {
        state.playhead = clamp(state.playhead, 0, state.result.duration);
        state.completed = state.playhead >= state.result.duration - 0.000001;
      }
      for (const renderer of Object.values(state.renderers)) renderer.setResult(state.result);
      syncControls();
      updateResultUI();
      renderAll();
    }

    function setPlaying(playing) {
      if (playing && state.playhead >= state.result.duration - 0.000001) state.playhead = 0;
      state.playing = playing;
      state.lastTimestamp = null;
      if (playing) state.completed = false;
      updateResultUI();
      updateTransport();
    }

    function hit() {
      recompute({ resetPlayback: true });
      setPlaying(true);
    }

    function pause() {
      setPlaying(false);
    }

    function replay() {
      state.playhead = 0;
      state.completed = false;
      setPlaying(true);
      renderAll();
    }

    function stepFrame() {
      setPlaying(false);
      state.playhead = Math.min(state.result.duration, state.playhead + 1 / 60);
      if (state.playhead >= state.result.duration - 0.000001) state.completed = true;
      updateResultUI();
      renderAll();
    }

    function resetPreset() {
      state.shot = cloneShot(DEFAULT_SHOT);
      state.speed = 1;
      document.querySelectorAll('[data-speed]').forEach(button => button.classList.toggle('active', Number(button.dataset.speed) === 1));
      recompute({ resetPlayback: true });
    }

    function setView(view) {
      state.view = view === 'top' ? 'top' : 'side';
      document.querySelectorAll('[data-view]').forEach(button => { button.classList.toggle('active', button.dataset.view === state.view); button.setAttribute('aria-pressed', String(button.dataset.view === state.view)); });
      for (const renderer of Object.values(state.renderers)) {
        renderer.mode = state.view;
        renderer.hover = null;
        renderer.pinned = false;
        renderer.tooltip.classList.remove('visible');
        renderer.draw();
      }
    }

    function applyShotPatch(patch, { resetPlayback = true } = {}) {
      const next = cloneShot(state.shot);
      if (patch.angle !== undefined) next.angle = Number(patch.angle);
      if (patch.spin !== undefined) next.spin = Number(patch.spin);
      if (patch.speed !== undefined) next.speed = Number(patch.speed);
      else if (patch.power !== undefined) next.speed = 4 + 24 * Number(patch.power) / 100;
      if (patch.power !== undefined && patch.speed === undefined) next.power = Number(patch.power);
      if (patch.surfaces) {
        for (const key of Object.keys(next.surfaces)) {
          if (patch.surfaces[key]?.e !== undefined) next.surfaces[key].e = Number(patch.surfaces[key].e);
          if (patch.surfaces[key]?.mu !== undefined) next.surfaces[key].mu = Number(patch.surfaces[key].mu);
        }
      }
      state.shot = normalizeShot(next);
      recompute({ resetPlayback });
    }

    function eventLabel(sample) {
      const labels = {
        launch: '离拍',
        flight: '空中飞行',
        net: '过网截面',
        bounce1: '第一次触地 · 碰撞前',
        bounce1Post: '第一次触地 · 碰撞后',
        bounceFlight: '反弹飞行',
        bounce2: '第二次触地'
      };
      return labels[sample.event] || '轨迹样本';
    }

    function showTooltip(renderer, nearest) {
      const sample = nearest.sample;
      const spinDirection = sample.spinRpm > 0.5 ? '下旋' : sample.spinRpm < -0.5 ? '上旋' : '无旋转';
      renderer.tooltip.innerHTML = `
        <strong>${eventLabel(sample)}</strong>
        <div class="tip-grid">
          <span>时间</span><span>${sample.t.toFixed(3)} s</span>
          <span>位置 x / y</span><span>${sample.x.toFixed(2)} / ${sample.y.toFixed(2)} m</span>
          <span>速率</span><span>${sample.speed.toFixed(2)} m/s</span>
          <span>水平速度</span><span>${sample.horizontalSpeed.toFixed(2)} m/s</span>
          <span>旋转</span><span>${Math.round(sample.spinRpm)} rpm · ${spinDirection}</span>
        </div>`;
      renderer.tooltip.classList.add('visible');
      const wrap = renderer.canvas.parentElement;
      const tipWidth = renderer.tooltip.offsetWidth;
      const tipHeight = renderer.tooltip.offsetHeight;
      let left = nearest.x + 12;
      if (left + tipWidth > renderer.width - 8) left = nearest.x - tipWidth - 12;
      left = clamp(left, 8, Math.max(8, renderer.width - tipWidth - 8));
      let top = nearest.y + 12;
      if (top + tipHeight > renderer.height - 8) top = nearest.y - tipHeight - 12;
      top = clamp(top, 8, Math.max(8, renderer.height - tipHeight - 8));
      renderer.tooltip.style.left = `${left}px`;
      renderer.tooltip.style.top = `${top}px`;
    }

    function hideTooltip(renderer) {
      renderer.hover = null;
      renderer.tooltip.classList.remove('visible');
      renderer.draw();
    }

    function bindRendererEvents(renderer) {
      renderer.canvas.addEventListener('pointermove', event => {
        if (renderer.pinned) return;
        const nearest = renderer.nearestSample(event.clientX, event.clientY);
        if (!nearest) {
          if (renderer.hover) hideTooltip(renderer);
          return;
        }
        renderer.hover = nearest;
        showTooltip(renderer, nearest);
        renderer.draw();
      });
      renderer.canvas.addEventListener('pointerleave', () => {
        if (!renderer.pinned) hideTooltip(renderer);
      });
      renderer.canvas.addEventListener('click', event => {
        const nearest = renderer.nearestSample(event.clientX, event.clientY);
        if (!nearest) {
          renderer.pinned = false;
          hideTooltip(renderer);
          return;
        }
        if (renderer.pinned && renderer.hover && Math.abs(renderer.hover.sample.t - nearest.sample.t) < 1e-6) {
          renderer.pinned = false;
          hideTooltip(renderer);
          return;
        }
        renderer.pinned = true;
        renderer.hover = nearest;
        showTooltip(renderer, nearest);
        renderer.draw();
      });
    }

    function bindControls() {
      dom.angle.addEventListener('input', () => applyShotPatch({ angle: Number(dom.angle.value) }));
      dom.power.addEventListener('input', () => applyShotPatch({ power: Number(dom.power.value) }));
      dom.speed.addEventListener('input', () => applyShotPatch({ speed: Number(dom.speed.value) }));
      dom.speedNumber.addEventListener('change', () => {
        const value = Number(dom.speedNumber.value);
        if (Number.isFinite(value)) applyShotPatch({ speed: value });
        else syncControls();
      });
      dom.spin.addEventListener('input', () => applyShotPatch({ spin: Number(dom.spin.value) }));
      dom.hitBtn.addEventListener('click', hit);
      dom.pauseBtn.addEventListener('click', () => state.playing ? pause() : setPlaying(true));
      dom.frameBtn.addEventListener('click', stepFrame);
      dom.replayBtn.addEventListener('click', replay);
      dom.resetBtn.addEventListener('click', resetPreset);
      dom.timeline.addEventListener('input', () => {
        const ratio = Number(dom.timeline.value) / 1000;
        setPlaying(false);
        state.playhead = state.result.duration * ratio;
        state.completed = state.playhead >= state.result.duration - 0.000001;
        updateResultUI();
        renderAll();
      });
      document.querySelectorAll('[data-speed]').forEach(button => {
        button.addEventListener('click', () => {
          state.speed = Number(button.dataset.speed);
          document.querySelectorAll('[data-speed]').forEach(item => item.classList.toggle('active', item === button));
        });
      });
      document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
      document.querySelectorAll('[data-param]').forEach(input => {
        input.addEventListener('change', () => {
          const [key, param] = input.dataset.param.split('.');
          const value = Number(input.value);
          if (!Number.isFinite(value)) {
            syncControls();
            return;
          }
          applyShotPatch({ surfaces: { [key]: { [param]: value } } }, { resetPlayback: false });
        });
      });
    }

    function tick(timestamp) {
      if (state.playing && state.result) {
        if (state.lastTimestamp === null) state.lastTimestamp = timestamp;
        const delta = Math.min(0.05, Math.max(0, (timestamp - state.lastTimestamp) / 1000));
        state.lastTimestamp = timestamp;
        state.playhead = Math.min(state.result.duration, state.playhead + delta * state.speed);
        if (state.playhead >= state.result.duration - 0.000001) {
          state.playhead = state.result.duration;
          state.playing = false;
          state.completed = true;
          updateResultUI();
        }
        renderAll();
      }
      requestAnimationFrame(tick);
    }

    function snapshot() {
      return {
        shot: cloneShot(state.shot),
        playhead: state.playhead,
        duration: state.result.duration,
        playing: state.playing,
        speed: state.speed,
        view: state.view,
        completed: state.completed,
        net: state.result.net,
        firstBounce: state.result.firstBounce ? {
          t: state.result.firstBounce.t,
          x: state.result.firstBounce.x,
          y: state.result.firstBounce.y,
          z: state.result.firstBounce.z,
          landing: state.result.firstBounce.landing
        } : null,
        surfaces: Object.fromEntries(Object.entries(state.result.surfaces).map(([key, value]) => [key, {
          metrics: value.metrics,
          secondBounce: value.secondBounce ? { t: value.secondBounce.t, x: value.secondBounce.x, z: value.secondBounce.z, landing: value.secondBounce.landing } : null,
          samples: value.trajectory.length,
          duration: value.duration
        }]))
      };
    }

    function routePage() {
      const model = location.hash === '#model';
      if (model && state.result) setPlaying(false);
      document.getElementById('experimentPage').hidden = model;
      document.getElementById('modelPage').hidden = !model;
      document.querySelectorAll('[data-page]').forEach(link => {
        if (link.dataset.page === (model ? 'model' : 'experiment')) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      window.scrollTo(0, 0);
      if (!model) requestAnimationFrame(() => Object.values(state.renderers).forEach(renderer => renderer.resize()));
    }

    function init() {
      for (const key of Object.keys(SURFACE_META)) {
        const canvas = document.getElementById(`${key}Canvas`);
        const tooltip = document.getElementById(`${key}Tip`);
        const renderer = new CourtRenderer(key, canvas, tooltip);
        state.renderers[key] = renderer;
        bindRendererEvents(renderer);
      }
      bindControls();
      recompute({ resetPlayback: true });
      window.addEventListener('hashchange', routePage);
      routePage();
      if ('ResizeObserver' in window) {
        const observer = new ResizeObserver(() => {
          for (const renderer of Object.values(state.renderers)) renderer.resize();
        });
        observer.observe(document.getElementById('courts'));
      } else {
        window.addEventListener('resize', () => {
          for (const renderer of Object.values(state.renderers)) renderer.resize();
        });
      }
      window.OBTC = {
        constants: { PHYSICS, COURT, DEFAULT_SHOT },
        simulate: params => simulateShot(params),
        snapshot,
        getResult: () => state.result,
        getRendererInfo: key => {
          const renderer = state.renderers[key];
          return renderer ? {
            mode: renderer.mode,
            width: renderer.width,
            height: renderer.height,
            layout: renderer.getLayout(),
            cacheKey: renderer.courtCache?.key || null,
            particleCount: renderer.particles.length
          } : null;
        },
        projectSample: (key, time) => {
          const renderer = state.renderers[key];
          const sample = sampleAt(state.result.surfaces[key].trajectory, time);
          return sample ? renderer.mapPoint(sample) : null;
        },
        setParams: applyShotPatch,
        hit,
        pause,
        replay,
        step: stepFrame,
        reset: resetPreset,
        setView,
        setSpeed: value => {
          state.speed = clamp(Number(value) || 1, 0.1, 2);
          document.querySelectorAll('[data-speed]').forEach(button => button.classList.toggle('active', Number(button.dataset.speed) === state.speed));
        }
      };
      document.body.dataset.ready = 'true';
      requestAnimationFrame(tick);
    }

    init();
