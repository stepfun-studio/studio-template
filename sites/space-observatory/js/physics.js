/** N-body physics, orbital prediction, and solar/universe assembly. */
(function () {
  "use strict";

  const CONFIG = window.SpaceObservatoryConfig;
  const DT = CONFIG.physics.dt;
  const TAU = Math.PI * 2;
  const SUN_MASS = CONFIG.physics.sunMass;
  const PLANETS = CONFIG.planets;
  let nextBodyId = 1;

      function rotateX(vector, angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return [vector[0], vector[1] * c - vector[2] * s, vector[1] * s + vector[2] * c];
      }

      function rotateY(vector, angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return [vector[0] * c + vector[2] * s, vector[1], -vector[0] * s + vector[2] * c];
      }

      function createSun() {
        return {
          id: nextBodyId++, key: "sun", name: "太阳", en: "Sun", type: 0,
          pos: [0, 0, 0], vel: [0, 0, 0], mass: SUN_MASS, radius: 6.5,
          color: "#ffd166", rgb: "255,209,102", axialTilt: 7.25, rotationDays: 25.4, spinRate: 0.12,
          orbit: 0, phase: 0, inclination: 0, node: 0,
          diameter: "1,392,700 km", period: "—", day: "25.4 d", moons: "8 planets",
          copy: "太阳系的中心恒星，占系统总质量的 99.86%，核心通过氢核聚变持续释放光与热。"
        };
      }

      function createPlanet(definition, sun) {
        const inclination = definition.inclination * Math.PI / 180;
        const node = definition.node * Math.PI / 180;
        const position = rotateY(rotateX([
          Math.cos(definition.phase) * definition.orbit,
          0,
          Math.sin(definition.phase) * definition.orbit
        ], inclination), node);
        const speed = Math.sqrt((sun.mass + definition.mass) / definition.orbit);
        const velocity = rotateY(rotateX([
          -Math.sin(definition.phase) * speed,
          0,
          Math.cos(definition.phase) * speed
        ], inclination), node);
        return {
          id: nextBodyId++, key: definition.key, name: definition.name, en: definition.en,
          type: definition.type, pos: position, vel: velocity,
          mass: definition.mass, radius: definition.radius, color: definition.color, rgb: definition.rgb,
          axialTilt: definition.axialTilt, rotationDays: definition.rotationDays, spinRate: definition.spinRate,
          orbit: definition.orbit, phase: definition.phase, inclination: definition.inclination, node: definition.node,
          spin: definition.phase * 1.7,
          diameter: definition.diameter, period: definition.period, day: definition.day, moons: definition.moons,
          copy: definition.copy
        };
      }

      function createSolarSystem() {
        nextBodyId = 1;
        const sun = createSun();
        const planets = PLANETS.map((definition) => createPlanet(definition, sun));
        const bodies = [sun, ...planets];
        const momentum = totalMomentum(bodies);
        sun.vel[0] -= momentum.x / sun.mass;
        sun.vel[1] -= momentum.y / sun.mass;
        sun.vel[2] -= momentum.z / sun.mass;
        return bodies;
      }

      function computeAccelerations(bodies, G, softening) {
        const count = bodies.length;
        const ax = new Float64Array(count);
        const ay = new Float64Array(count);
        const az = new Float64Array(count);
        const epsilonSquared = softening * softening;
        for (let i = 0; i < count; i += 1) {
          const a = bodies[i];
          for (let j = i + 1; j < count; j += 1) {
            const b = bodies[j];
            const dx = b.pos[0] - a.pos[0];
            const dy = b.pos[1] - a.pos[1];
            const dz = b.pos[2] - a.pos[2];
            const distanceSquared = dx * dx + dy * dy + dz * dz + epsilonSquared;
            const inverseDistanceCubed = 1 / (distanceSquared * Math.sqrt(distanceSquared));
            const force = G * inverseDistanceCubed;
            ax[i] += force * b.mass * dx;
            ay[i] += force * b.mass * dy;
            az[i] += force * b.mass * dz;
            ax[j] -= force * a.mass * dx;
            ay[j] -= force * a.mass * dy;
            az[j] -= force * a.mass * dz;
          }
        }
        return { ax, ay, az };
      }

      function step(bodies, dt, G, softening) {
        if (!bodies.length) return true;
        const first = computeAccelerations(bodies, G, softening);
        for (let i = 0; i < bodies.length; i += 1) {
          const body = bodies[i];
          body.vel[0] += first.ax[i] * dt * 0.5;
          body.vel[1] += first.ay[i] * dt * 0.5;
          body.vel[2] += first.az[i] * dt * 0.5;
          body.pos[0] += body.vel[0] * dt;
          body.pos[1] += body.vel[1] * dt;
          body.pos[2] += body.vel[2] * dt;
        }
        const second = computeAccelerations(bodies, G, softening);
        for (let i = 0; i < bodies.length; i += 1) {
          const body = bodies[i];
          body.vel[0] += second.ax[i] * dt * 0.5;
          body.vel[1] += second.ay[i] * dt * 0.5;
          body.vel[2] += second.az[i] * dt * 0.5;
        }
        return bodies.every((body) =>
          Number.isFinite(body.pos[0]) && Number.isFinite(body.pos[1]) && Number.isFinite(body.pos[2]) &&
          Number.isFinite(body.vel[0]) && Number.isFinite(body.vel[1]) && Number.isFinite(body.vel[2])
        );
      }

      function totalEnergy(bodies, G, softening) {
        let energy = 0;
        const epsilonSquared = softening * softening;
        for (let i = 0; i < bodies.length; i += 1) {
          const a = bodies[i];
          const speedSquared = a.vel[0] * a.vel[0] + a.vel[1] * a.vel[1] + a.vel[2] * a.vel[2];
          energy += 0.5 * a.mass * speedSquared;
          for (let j = i + 1; j < bodies.length; j += 1) {
            const b = bodies[j];
            const dx = b.pos[0] - a.pos[0];
            const dy = b.pos[1] - a.pos[1];
            const dz = b.pos[2] - a.pos[2];
            energy -= G * a.mass * b.mass / Math.sqrt(dx * dx + dy * dy + dz * dz + epsilonSquared);
          }
        }
        return energy;
      }

      function totalMomentum(bodies) {
        let x = 0;
        let y = 0;
        let z = 0;
        for (let i = 0; i < bodies.length; i += 1) {
          const body = bodies[i];
          x += body.mass * body.vel[0];
          y += body.mass * body.vel[1];
          z += body.mass * body.vel[2];
        }
        return { x, y, z };
      }

      function totalMass(bodies) {
        let mass = 0;
        for (let i = 0; i < bodies.length; i += 1) mass += bodies[i].mass;
        return mass;
      }

      function createComet() {
        return {
          id: nextBodyId++, key: "comet", name: "彗星", en: "Comet", type: 8,
          pos: [150, 8, -35], vel: [-1.4, 0.12, 2.35], mass: 0.00002, radius: 0.34,
          color: "#a5f3fc", rgb: "165,243,252", axialTilt: 12, rotationDays: 0.3, spinRate: 0.8,
          orbit: 154, phase: 0, inclination: 3, node: 0, spin: 0,
          diameter: "~5 km", period: "elliptical", day: "—", moons: "0",
          copy: "由冰与尘埃组成的来访者，接近太阳时升华形成巨大彗尾。"
        };
      }

      function orbitPoints(body, sun, segments) {
        const count = segments || 192;
        const points = [];
        const inclination = body.inclination * Math.PI / 180;
        const node = body.node * Math.PI / 180;
        for (let i = 0; i <= count; i += 1) {
          const angle = i / count * TAU;
          const point = rotateY(rotateX([
            Math.cos(angle) * body.orbit,
            0,
            Math.sin(angle) * body.orbit
          ], inclination), node);
          points.push(point);
        }
        return points;
      }

      function predictPath(bodies, targetId, G, softening, duration, segments) {
        const count = Math.max(32, Math.min(600, segments || 240));
        const clones = bodies.map((body) => ({
          id: body.id,
          mass: body.mass,
          pos: body.pos.slice(),
          vel: body.vel.slice()
        }));
        const target = clones.find((body) => body.id === targetId);
        if (!target) return [];
        const points = [[target.pos[0], target.pos[1], target.pos[2]]];
        const dt = duration / count;
        const substeps = 4;
        for (let i = 0; i < count; i += 1) {
          for (let j = 0; j < substeps; j += 1) {
            if (!step(clones, dt / substeps, G, softening)) return points;
          }
          points.push([target.pos[0], target.pos[1], target.pos[2]]);
        }
        return points;
      }

      function orbitalElements(body, sun, G, softening) {
        if (!body || !sun) return null;
        const r = [
          body.pos[0] - sun.pos[0],
          body.pos[1] - sun.pos[1],
          body.pos[2] - sun.pos[2]
        ];
        const v = [
          body.vel[0] - sun.vel[0],
          body.vel[1] - sun.vel[1],
          body.vel[2] - sun.vel[2]
        ];
        const radius = Math.hypot(r[0], r[1], r[2]) || 1e-9;
        const speedSquared = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
        const mu = G * (sun.mass + body.mass);
        const h = [
          r[1] * v[2] - r[2] * v[1],
          r[2] * v[0] - r[0] * v[2],
          r[0] * v[1] - r[1] * v[0]
        ];
        const hLength = Math.hypot(h[0], h[1], h[2]) || 1e-9;
        const eccentricityVector = [
          (v[1] * h[2] - v[2] * h[1]) / mu - r[0] / radius,
          (v[2] * h[0] - v[0] * h[2]) / mu - r[1] / radius,
          (v[0] * h[1] - v[1] * h[0]) / mu - r[2] / radius
        ];
        const eccentricity = Math.hypot(eccentricityVector[0], eccentricityVector[1], eccentricityVector[2]);
        const energy = speedSquared * 0.5 - mu / radius;
        const semiMajor = energy < -1e-9 ? -mu / (2 * energy) : Infinity;
        const periapsis = Number.isFinite(semiMajor) ? semiMajor * (1 - eccentricity) : hLength * hLength / mu / (1 + eccentricity);
        const apoapsis = Number.isFinite(semiMajor) ? semiMajor * (1 + eccentricity) : Infinity;
        const period = Number.isFinite(semiMajor) ? Math.PI * 2 * Math.sqrt(Math.pow(semiMajor, 3) / mu) : Infinity;
        return {
          distance: radius,
          speed: Math.sqrt(speedSquared),
          acceleration: mu / (radius * radius),
          eccentricity,
          inclination: Math.acos(Math.max(-1, Math.min(1, h[1] / hLength))) * 180 / Math.PI,
          periapsis,
          apoapsis,
          period,
          energy
        };
      }

      function tangentImpulse(body, strength) {
        const length = Math.max(0.0001, Math.hypot(body.pos[0], body.pos[2]));
        body.vel[0] += -body.pos[2] / length * strength;
        body.vel[2] += body.pos[0] / length * strength;
      }


            const GALAXIES = CONFIG.galaxies;

      function createUniverse() {
        const rolls = [-0.42, 0.58, -0.24, 0.34, -0.18, 0.72, -0.66, 0.18, -0.36, 0.48, 0.26, -0.12];
        const flattens = [0.72, 0.66, 0.82, 0.74, 0.58, 0.88, 0.84, 0.70, 0.62, 0.76, 0.68, 0.80];
        const tiltsX = [0.34, 0.78, 0.46, 0.20, 1.22, 0.62, 0.38, 0.08, 0.42, 0.70, 0.31, 0.16];
        const tiltsZ = [-0.12, 0.18, -0.08, 0.14, -0.10, 0.22, -0.16, 0.04, 0.12, -0.09, 0.18, -0.06];
        const profiles = {
          milkyway: { arms: 4, bar: 0.42, pitch: 7.4, dust: 1.0, stars: 11000 },
          andromeda: { arms: 2, bar: 0.30, pitch: 7.0, dust: 1.2, stars: 10500 },
          triangulum: { arms: 3, bar: 0.0, pitch: 8.2, dust: 0.55, stars: 7600 },
          whirlpool: { arms: 2, bar: 0.0, pitch: 7.8, dust: 1.1, stars: 9400 },
          sombrero: { arms: 3, bar: 0.0, pitch: 6.5, dust: 1.5, stars: 8200 },
          lmc: { arms: 0, bar: 0.0, pitch: 0, dust: 0.45, stars: 6800 },
          smallcloud: { arms: 0, bar: 0.0, pitch: 0, dust: 0.35, stars: 5200 },
          pinwheel: { arms: 2, bar: 0.0, pitch: 8.4, dust: 0.9, stars: 12000 },
          centaurusa: { arms: 0, bar: 0.0, pitch: 0, dust: 1.8, stars: 9000 },
          sculptor: { arms: 3, bar: 0.18, pitch: 7.2, dust: 1.25, stars: 8800 },
          blackeye: { arms: 2, bar: 0.0, pitch: 7.6, dust: 1.6, stars: 8600 },
          cartwheel: { arms: 0, bar: 0.0, pitch: 0, dust: 0.8, stars: 9800 }
        };
        return GALAXIES.map((galaxy, index) => Object.assign({}, galaxy, {
          id: 1000 + index,
          vel: [0, 0, 0],
          mass: 0,
          axialTilt: 0,
          spin: index * 0.7,
          spinRate: 0.01,
          roll: rolls[index % rolls.length],
          flatten: flattens[index % flattens.length],
          tiltX: tiltsX[index % tiltsX.length],
          tiltZ: tiltsZ[index % tiltsZ.length],
          particleProfile: profiles[galaxy.key] || { arms: 2, bar: 0, pitch: 7.5, dust: 1, stars: 8000 },
          inclination: 0,
          node: 0,
          orbit: 0
        }));
      }

      window.SolarPhysics = {
        DT,
        TAU,
        SUN_MASS,
        PLANETS,
        GALAXIES,
        createSolarSystem,
        createUniverse,
        createComet,
        step,
        totalEnergy,
        totalMomentum,
        totalMass,
        orbitPoints,
        predictPath,
        orbitalElements,
        tangentImpulse
      };
    })();
