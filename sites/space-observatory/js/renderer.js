/** WebGL renderer, camera, particles, trails, and observation scenes. */
(function () {
  "use strict";

      const S = window.SpaceObservatoryShaders;
      const {
        mat4Identity,
        mat4Multiply,
        mat4Perspective,
        mat4LookAt,
        mat4Translation,
        mat4Scale,
        mat4RotateX,
        mat4RotateY,
        mat4RotateZ,
        compileShader,
        createProgram,
        createBuffer,
        createSphere,
        createRing,
        createQuad,
      } = window.WebGLUtils;

      const TAU = Math.PI * 2;























      function SolarRenderer(canvas, labelCanvas) {
        this.canvas = canvas;
        this.labelCanvas = labelCanvas;
        this.gl = canvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: false }) ||
          canvas.getContext("experimental-webgl", { antialias: true, alpha: false });
        if (!this.gl) throw new Error("WebGL is not supported");
        const gl = this.gl;
        this.width = 1;
        this.height = 1;
        this.dpr = 1;
        this.renderScale = 1;
        this.lastQualityChange = 0;
        this.bodies = [];
        this.selected = null;
        this.mode = "solar";
        this.options = {
          showOrbits: true, showLabels: true, showBelt: true, atmosphere: true,
          eclipse: true, corona: true, bloom: 0.85, exposure: 1.18,
          starDensity: 14000, autoRotate: true, rotationSpeed: 1,
          follow: true, freeFlight: false, trails: true, prediction: true
        };
        this.time = 0;
        this.yaw = 0.55;
        this.pitch = 0.42;
        this.distance = 430;
        this.target = [0, 0, 0];
        this.targetYaw = this.yaw;
        this.targetPitch = this.pitch;
        this.targetDistance = this.distance;
        this.targetTarget = [0, 0, 0];
        this.cameraPos = [0, 0, 0];
        this.viewProj = mat4Identity();
        this.viewMatrix = mat4Identity();
        this.projMatrix = mat4Identity();
        this.interacting = false;
        this.lastInteraction = 0;
        this.followBody = null;
        this.followOffset = [0, 0, 0];
        this.freeFlight = false;
        this.flightPos = [0, 0, 430];
        this.flightYaw = 0;
        this.flightPitch = 0;
        this.flightSpeed = this.mode === "universe" ? 120 : 28;
        this.flightTarget = null;
        this.travel = null;
        this.keys = Object.create(null);
        this.trailBuffers = new Map();
        this.trailHistory = new Map();
        this.predictionBuffer = createBuffer(gl, new Float32Array(0));
        this.predictionCount = 0;
        this.predictionUpdatedAt = -10;
        this.backgroundTexture = null;
        this.backgroundReady = false;
        this.backgroundTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.backgroundTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

        this.planetProgram = createProgram(gl, S.PLANET_VERTEX, S.PLANET_FRAGMENT);
        this.atmosphereProgram = createProgram(gl, S.ATMOSPHERE_VERTEX, S.ATMOSPHERE_FRAGMENT);
        this.ringProgram = createProgram(gl, S.RING_VERTEX, S.RING_FRAGMENT);
        this.glowProgram = createProgram(gl, S.GLOW_VERTEX, S.GLOW_FRAGMENT);
        this.tailProgram = createProgram(gl, S.TAIL_VERTEX, S.TAIL_FRAGMENT);
        this.galaxyProgram = createProgram(gl, S.GALAXY_VERTEX, S.GALAXY_FRAGMENT);
        this.galaxyParticleProgram = createProgram(gl, S.GALAXY_PARTICLE_VERTEX, S.GALAXY_PARTICLE_FRAGMENT);
        this.galaxyParticles = new Map();
        this.observation = null;
        this.observationParticles = null;
        this.starProgram = createProgram(gl, S.STAR_VERTEX, S.STAR_FRAGMENT);
        this.lineProgram = createProgram(gl, S.LINE_VERTEX, S.LINE_FRAGMENT);
        this.backgroundProgram = createProgram(gl, S.FULLSCREEN_VERTEX, S.BACKGROUND_FRAGMENT);
        this.postProgram = createProgram(gl, S.FULLSCREEN_VERTEX, S.POST_FRAGMENT);

        this.sphere = createSphere(gl, 48, 80);
        this.ring = createRing(gl, 192);
        this.quad = createQuad(gl);
        this.stars = this.createStars(40000);
        this.starBuffer = createBuffer(gl, new Float32Array(this.stars.positions));
        this.starBrightnessBuffer = createBuffer(gl, new Float32Array(this.stars.brightness));
        this.starSizeBuffer = createBuffer(gl, new Float32Array(this.stars.sizes));
        this.starTintBuffer = createBuffer(gl, new Float32Array(this.stars.tints));
        this.belt = this.createBelt(1200);
        this.beltBuffer = createBuffer(gl, new Float32Array(this.belt));
        this.orbitBuffers = new Map();
        this.cometTailBuffer = createBuffer(gl, new Float32Array([-1,0,0, 1,0,0, -1,1,0, -1,1,0, 1,0,0, 1,1,0]));
        this.universeLineBuffer = createBuffer(gl, new Float32Array(0));
        this.universeLineCount = 0;

        this.sceneFbo = null;
        this.sceneTexture = null;
        this.depthBuffer = null;
        this.bloomTargets = [];
        this.resize();
      }

      SolarRenderer.prototype.createStars = function (count) {
        let seed = 73129;
        function random() {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        }
        const positions = [];
        const brightness = [];
        const sizes = [];
        const tints = [];
        for (let i = 0; i < count; i += 1) {
          const inBand = random() < 0.34;
          const z = inBand ? (random() + random() + random() - 1.5) * 0.19 : random() * 2 - 1;
          const angle = random() * TAU;
          const radius = 620 + random() * 280;
          const ring = Math.sqrt(Math.max(0, 1 - z * z));
          let x = Math.cos(angle) * ring * radius;
          let y = z * radius;
          let zz = Math.sin(angle) * ring * radius;
          if (inBand) {
            const tilt = 0.58;
            const tx = x * Math.cos(tilt) - y * Math.sin(tilt);
            const ty = x * Math.sin(tilt) + y * Math.cos(tilt);
            const pitch = -0.28;
            y = ty * Math.cos(pitch) - zz * Math.sin(pitch);
            zz = ty * Math.sin(pitch) + zz * Math.cos(pitch);
            x = tx;
          }
          positions.push(x, y, zz);
          brightness.push((inBand ? 0.18 : 0.24) + Math.pow(random(), 2.6) * (inBand ? 0.72 : 1.08));
          sizes.push(0.75 + Math.pow(random(), 4.5) * 3.8);
          tints.push(random());
        }
        return { positions, brightness, sizes, tints, count };
      };

      SolarRenderer.prototype.createBelt = function (count) {
        let seed = 99173;
        function random() {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        }
        const positions = [];
        for (let i = 0; i < count; i += 1) {
          const angle = random() * TAU;
          const radius = 66 + random() * 12;
          const y = (random() - 0.5) * 2.4;
          positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        }
        return positions;
      };

      SolarRenderer.prototype.createGalaxyParticles = function (body, index) {
        const gl = this.gl;
        let seed = 9173 + index * 7919;
        function random() {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        }
        function gaussian() {
          return Math.sqrt(-2 * Math.log(Math.max(1e-6, random()))) * Math.cos(Math.PI * 2 * random());
        }
        const stars = [];
        const dust = [];
        const profile = body.particleProfile || { arms: 2, bar: 0, pitch: 7.5, dust: 1, stars: 8000 };
        const starCount = profile.stars || 8000;
        const armCount = Math.max(1, profile.arms || 2);
        const baseRgb = body.rgb.split(",").map((value) => Number(value) / 255);

        function push(list, x, y, z, color, size, brightness) {
          list.push(x, y, z, color[0], color[1], color[2], size, brightness);
        }
        function starColor(radius, young) {
          if (young) return random() < 0.55 ? [0.56, 0.74, 1.0] : [1.0, 0.38, 0.52];
          const t = Math.min(1, Math.max(0, radius));
          const warm = [1.0, 0.74, 0.43];
          const white = [0.88, 0.91, 1.0];
          const cool = [0.40, 0.58, 1.0];
          const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
          if (t < 0.38) return mix(warm, white, t / 0.38);
          return mix(white, cool, (t - 0.38) / 0.62);
        }

        if (body.key === "cartwheel") {
          for (let i = 0; i < starCount; i += 1) {
            const component = random();
            let x, y, z, radius;
            if (component < 0.68) {
              radius = 0.56 + gaussian() * 0.038;
              const angle = random() * TAU;
              x = Math.cos(angle) * radius;
              z = Math.sin(angle) * radius;
              y = gaussian() * 0.018;
            } else if (component < 0.88) {
              x = gaussian() * 0.11; y = gaussian() * 0.08; z = gaussian() * 0.11; radius = Math.hypot(x, z);
            } else {
              const angle = random() * TAU;
              radius = 0.35 + random() * 0.62;
              x = Math.cos(angle) * radius; z = Math.sin(angle) * radius; y = gaussian() * 0.08;
            }
            const young = component < 0.68 && random() < 0.24;
            push(stars, x, y, z, starColor(radius, young), 0.75 + Math.pow(random(), 3.5) * 2.4, 0.38 + random() * 0.85);
          }
          for (let i = 0; i < 1500; i += 1) {
            const angle = random() * TAU;
            const radius = 0.56 + gaussian() * 0.025;
            push(dust, Math.cos(angle) * radius, gaussian() * 0.01, Math.sin(angle) * radius, [0.10, 0.055, 0.035], 2.0 + random() * 3.5, 0.10 + random() * 0.16);
          }
        } else if (body.kind === "elliptical") {
          for (let i = 0; i < starCount; i += 1) {
            let x, y, z, radius;
            if (body.key === "sombrero" && random() < 0.58) {
              radius = Math.sqrt(random()) * 0.92;
              const angle = random() * TAU;
              x = Math.cos(angle) * radius; z = Math.sin(angle) * radius; y = gaussian() * 0.025;
            } else {
              x = gaussian() * 0.27; y = gaussian() * 0.18; z = gaussian() * 0.23; radius = Math.hypot(x, z);
            }
            const color = starColor(radius * 1.5, false);
            push(stars, x, y, z, color, 0.72 + Math.pow(random(), 3.2) * 2.1, 0.34 + random() * 0.80);
          }
          const dustCount = body.key === "centaurusa" ? 2400 : 1700;
          for (let i = 0; i < dustCount; i += 1) {
            const x = random() * 1.8 - 0.9;
            const z = gaussian() * (body.key === "sombrero" ? 0.12 : 0.045);
            const y = gaussian() * 0.018;
            push(dust, x, y, z, [0.075, 0.042, 0.026], 2.2 + random() * 4.2, 0.14 + random() * 0.22);
          }
        } else if (body.kind === "irregular") {
          const clumps = [];
          const clumpCount = body.key === "lmc" ? 7 : 5;
          for (let i = 0; i < clumpCount; i += 1) clumps.push([(random() - 0.5) * 1.25, (random() - 0.5) * 0.32, (random() - 0.5) * 1.1]);
          for (let i = 0; i < starCount; i += 1) {
            let x, y, z;
            if (random() < 0.82) {
              const clump = clumps[Math.floor(random() * clumps.length)];
              x = clump[0] + gaussian() * 0.16; y = clump[1] + gaussian() * 0.08; z = clump[2] + gaussian() * 0.15;
            } else {
              x = (random() - 0.5) * 1.7; y = (random() - 0.5) * 0.35; z = (random() - 0.5) * 1.5;
            }
            const young = random() < 0.30;
            push(stars, x, y, z, starColor(Math.hypot(x, z), young), 0.75 + Math.pow(random(), 3.0) * 2.3, 0.32 + random() * 0.90);
          }
          for (let i = 0; i < 700; i += 1) {
            const clump = clumps[Math.floor(random() * clumps.length)];
            push(dust, clump[0] + gaussian() * 0.18, clump[1] + gaussian() * 0.05, clump[2] + gaussian() * 0.16, [0.08, 0.05, 0.035], 2.5 + random() * 4.0, 0.10 + random() * 0.16);
          }
        } else {
          for (let i = 0; i < starCount; i += 1) {
            const component = random();
            let x, y, z, radius;
            if (profile.bar > 0 && component < 0.17) {
              x = gaussian() * profile.bar; z = gaussian() * 0.065; y = gaussian() * 0.055; radius = Math.abs(x);
            } else if (component < 0.70) {
              radius = 0.10 + Math.pow(random(), 0.72) * 0.86;
              const arm = Math.floor(random() * armCount);
              const angle = arm * TAU / armCount + radius * profile.pitch + gaussian() * 0.17;
              x = Math.cos(angle) * radius; z = Math.sin(angle) * radius; y = gaussian() * 0.018 * (1.2 - radius);
            } else if (component < 0.88) {
              radius = Math.sqrt(random()) * 0.96;
              const angle = random() * TAU;
              x = Math.cos(angle) * radius; z = Math.sin(angle) * radius; y = gaussian() * 0.035;
            } else if (component < 0.97) {
              x = gaussian() * 0.15; y = gaussian() * 0.10; z = gaussian() * 0.15; radius = Math.hypot(x, z);
            } else {
              const angle = random() * TAU;
              radius = 0.55 + random() * 0.55;
              x = Math.cos(angle) * radius; z = Math.sin(angle) * radius; y = gaussian() * 0.16;
            }
            const young = component < 0.70 && random() < 0.075;
            push(stars, x, y, z, starColor(radius, young), 0.72 + Math.pow(random(), 3.4) * 2.5, 0.34 + random() * 0.92);
          }
          const dustCount = Math.floor(starCount * 0.24 * profile.dust);
          for (let i = 0; i < dustCount; i += 1) {
            let x, y, z;
            if (body.key === "blackeye" && random() < 0.48) {
              const radius = 0.12 + random() * 0.30;
              const angle = 0.35 + gaussian() * 0.16;
              x = Math.cos(angle) * radius; z = Math.sin(angle) * radius; y = gaussian() * 0.012;
            } else {
              const radius = 0.14 + random() * 0.78;
              const arm = Math.floor(random() * armCount);
              const angle = arm * TAU / armCount + radius * profile.pitch + gaussian() * 0.13 + 0.08;
              x = Math.cos(angle) * radius; z = Math.sin(angle) * radius; y = gaussian() * 0.010;
            }
            push(dust, x, y, z, [0.065, 0.038, 0.024], 2.0 + random() * 4.5, 0.12 + random() * 0.24);
          }
        }

        return {
          starBuffer: createBuffer(gl, new Float32Array(stars)),
          starCount: stars.length / 8,
          dustBuffer: createBuffer(gl, new Float32Array(dust)),
          dustCount: dust.length / 8
        };
      };

      SolarRenderer.prototype.ensureGalaxyParticles = function () {
        if (this.mode !== "universe") return;
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.type < 100 || this.galaxyParticles.has(body.id)) continue;
          this.galaxyParticles.set(body.id, this.createGalaxyParticles(body, i));
        }
      };

      SolarRenderer.prototype.setBackgroundImage = function (image) {
        const gl = this.gl;
        if (this.backgroundTexture) gl.deleteTexture(this.backgroundTexture);
        this.backgroundTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.backgroundTexture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        this.backgroundReady = true;
      };

      SolarRenderer.prototype.setBodies = function (bodies, selected) {
        this.bodies = bodies;
        this.selected = selected || null;
        this.ensureGalaxyParticles();
        this.trailBuffers.forEach((entry) => this.gl.deleteBuffer(entry.buffer));
        this.trailBuffers.clear();
        this.trailHistory.clear();
        this.predictionCount = 0;
        this.predictionUpdatedAt = -10;
        this.rebuildOrbits();
        this.rebuildUniverseLines();
      };

      SolarRenderer.prototype.setMode = function (mode) {
        this.mode = mode === "universe" ? "universe" : mode === "observation" ? "observation" : "solar";
        this.reset();
      };

      SolarRenderer.prototype.setObservation = function (body) {
        this.observation = body;
        this.observationParticles = body ? this.createObservationParticles(body) : null;
        this.targetTarget = [0, 0, 0];
        this.targetDistance = Math.max(42, (body ? body.radius : 30) * 2.6);
        this.targetYaw = 0.48;
        this.targetPitch = 0.30;
        this.yaw = this.targetYaw;
        this.pitch = this.targetPitch;
        this.distance = this.targetDistance;
        this.target = [0, 0, 0];
        const cp = Math.cos(this.pitch);
        this.cameraPos = [
          Math.sin(this.yaw) * cp * this.distance,
          Math.sin(this.pitch) * this.distance,
          Math.cos(this.yaw) * cp * this.distance
        ];
        this.followBody = null;
        this.freeFlight = false;
        this.travel = null;
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.setSelected = function (body) {
        this.selected = body;
        this.predictionUpdatedAt = -10;
      };

      SolarRenderer.prototype.setOptions = function (options) {
        Object.assign(this.options, options || {});
      };

      SolarRenderer.prototype.rebuildOrbits = function () {
        const gl = this.gl;
        this.orbitBuffers.forEach((entry) => gl.deleteBuffer(entry.buffer));
        this.orbitBuffers.clear();
        if (this.mode === "universe") return;
        const physics = window.SolarPhysics;
        if (!physics) return;
        const sun = this.bodies.find((body) => body.type === 0);
        if (!sun) return;
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.type === 0 || body.type === 8 || !body.orbit) continue;
          const points = physics.orbitPoints(body, sun, 192);
          const data = new Float32Array(points.length * 3);
          for (let j = 0; j < points.length; j += 1) {
            data[j * 3] = points[j][0];
            data[j * 3 + 1] = points[j][1];
            data[j * 3 + 2] = points[j][2];
          }
          this.orbitBuffers.set(body.id, { buffer: createBuffer(gl, data), count: points.length });
        }
      };

      SolarRenderer.prototype.rebuildUniverseLines = function () {
        const gl = this.gl;
        this.universeLineCount = 0;
        if (this.mode !== "universe") return;
        const center = this.bodies.find((body) => body.key === "milkyway");
        if (!center) return;
        const data = [];
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.id === center.id) continue;
          data.push(center.pos[0], center.pos[1], center.pos[2], body.pos[0], body.pos[1], body.pos[2]);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.universeLineBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
        this.universeLineCount = data.length / 3;
      };

      SolarRenderer.prototype.resize = function () {
        const rect = this.canvas.getBoundingClientRect();
        this.width = Math.max(1, rect.width);
        this.height = Math.max(1, rect.height);
        this.dpr = Math.min(window.devicePixelRatio || 1, 2) * this.renderScale;
        this.canvas.width = Math.round(this.width * this.dpr);
        this.canvas.height = Math.round(this.height * this.dpr);
        this.canvas.style.width = this.width + "px";
        this.canvas.style.height = this.height + "px";
        if (this.labelCanvas) {
          this.labelCanvas.width = Math.round(this.width * this.dpr);
          this.labelCanvas.height = Math.round(this.height * this.dpr);
          this.labelCanvas.style.width = this.width + "px";
          this.labelCanvas.style.height = this.height + "px";
        }
        this.createFramebuffers();
      };

      SolarRenderer.prototype.adaptQuality = function (fps) {
        const now = performance.now();
        if (now - this.lastQualityChange < 3000) return;
        let next = this.renderScale;
        if (fps < 15 && next > 0.5) next = Math.max(0.5, next - 0.25);
        else if (fps < 26 && next > 0.5) next = Math.max(0.5, next - 0.15);
        else if (fps > 55 && next < 1) next = Math.min(1, next + 0.05);
        if (Math.abs(next - this.renderScale) < 0.01) return;
        this.renderScale = next;
        this.lastQualityChange = now;
        this.resize();
      };

      SolarRenderer.prototype.createFramebuffers = function () {
        const gl = this.gl;
        if (this.sceneFbo) gl.deleteFramebuffer(this.sceneFbo);
        if (this.sceneTexture) gl.deleteTexture(this.sceneTexture);
        if (this.depthBuffer) gl.deleteRenderbuffer(this.depthBuffer);
        this.bloomTargets.forEach((target) => {
          gl.deleteFramebuffer(target.fbo);
          gl.deleteTexture(target.texture);
        });
        this.bloomTargets = [];

        const width = this.canvas.width;
        const height = this.canvas.height;
        this.sceneTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.sceneTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.sceneFbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTexture, 0);
        this.depthBuffer = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, this.depthBuffer);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depthBuffer);

        [2, 4, 8].forEach((divisor) => {
          const targetWidth = Math.max(1, Math.floor(width / divisor));
          const targetHeight = Math.max(1, Math.floor(height / divisor));
          const makeTarget = () => {
            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, targetWidth, targetHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
            return { fbo, texture, width: targetWidth, height: targetHeight };
          };
          this.bloomTargets.push({ a: makeTarget(), b: makeTarget() });
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      };

      SolarRenderer.prototype.rotate = function (dx, dy) {
        if (this.freeFlight) {
          this.flightYaw -= dx * 0.004;
          this.flightPitch = Math.max(-1.45, Math.min(1.45, this.flightPitch + dy * 0.004));
        } else {
          this.targetYaw -= dx * 0.005;
          this.targetPitch = Math.max(-1.25, Math.min(1.25, this.targetPitch + dy * 0.005));
        }
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.pan = function (dx, dy) {
        const right = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)];
        const up = [Math.sin(this.yaw) * Math.sin(this.pitch), Math.cos(this.pitch), Math.cos(this.yaw) * Math.sin(this.pitch)];
        if (this.freeFlight) {
          const scale = this.flightSpeed * 0.006;
          this.flightPos[0] += (-right[0] * dx + up[0] * dy) * scale;
          this.flightPos[1] += (-right[1] * dx + up[1] * dy) * scale;
          this.flightPos[2] += (-right[2] * dx + up[2] * dy) * scale;
        } else if (this.followBody && this.options.follow) {
          const scale = this.distance * 0.0016;
          this.followOffset[0] += (-right[0] * dx + up[0] * dy) * scale;
          this.followOffset[1] += (-right[1] * dx + up[1] * dy) * scale;
          this.followOffset[2] += (-right[2] * dx + up[2] * dy) * scale;
        } else {
          const scale = this.distance * 0.0016;
          this.targetTarget[0] += (-right[0] * dx + up[0] * dy) * scale;
          this.targetTarget[1] += (-right[1] * dx + up[1] * dy) * scale;
          this.targetTarget[2] += (-right[2] * dx + up[2] * dy) * scale;
        }
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.zoom = function (factor) {
        if (this.freeFlight) {
          this.flightSpeed = Math.max(2, Math.min(600, this.flightSpeed * factor));
        } else {
          const maximum = this.mode === "universe" ? 1500 : 700;
          this.targetDistance = Math.max(8, Math.min(maximum, this.targetDistance * factor));
        }
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.setFollow = function (body) {
        if (!body) {
          this.followBody = null;
          this.followOffset = [0, 0, 0];
          return;
        }
        this.focus(body);
      };

      SolarRenderer.prototype.setFreeFlight = function (enabled) {
        enabled = Boolean(enabled);
        this.flightTarget = null;
        this.travel = null;
        if (enabled === this.freeFlight) return;
        if (enabled) {
          this.followBody = null;
          this.freeFlight = true;
          this.flightPos = this.cameraPos.slice();
          const dir = [
            this.target[0] - this.cameraPos[0],
            this.target[1] - this.cameraPos[1],
            this.target[2] - this.cameraPos[2]
          ];
          const length = Math.hypot(dir[0], dir[1], dir[2]) || 1;
          dir[0] /= length; dir[1] /= length; dir[2] /= length;
          this.flightYaw = Math.atan2(dir[0], dir[2]);
          this.flightPitch = Math.asin(Math.max(-1, Math.min(1, dir[1])));
          this.flightSpeed = this.mode === "universe" ? 120 : 28;
        } else {
          this.freeFlight = false;
          const forward = [
            Math.sin(this.flightYaw) * Math.cos(this.flightPitch),
            Math.sin(this.flightPitch),
            Math.cos(this.flightYaw) * Math.cos(this.flightPitch)
          ];
          this.targetTarget = [
            this.flightPos[0] + forward[0] * 30,
            this.flightPos[1] + forward[1] * 30,
            this.flightPos[2] + forward[2] * 30
          ];
          this.targetDistance = 30;
          this.targetYaw = Math.atan2(this.flightPos[0] - this.targetTarget[0], this.flightPos[2] - this.targetTarget[2]);
          this.targetPitch = Math.asin(Math.max(-1, Math.min(1, (this.flightPos[1] - this.targetTarget[1]) / 30)));
        }
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.flyTo = function (x, y, z) {
        if (!this.freeFlight) this.setFreeFlight(true);
        this.flightTarget = [x, y, z];
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.setKey = function (code, pressed) {
        if (pressed && ["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
          this.flightTarget = null;
        }
        this.keys[code] = Boolean(pressed);
      };

      SolarRenderer.prototype.focus = function (body, closeDistance) {
        if (!body) return;
        this.freeFlight = false;
        this.flightTarget = null;
        this.travel = null;
        this.followBody = this.options.follow ? body : null;
        this.followOffset = [0, 0, 0];
        this.targetTarget = [body.pos[0], body.pos[1], body.pos[2]];
        let radius;
        if (body.type >= 100) radius = Math.max(90, body.radius * 3.4);
        else if (body.type === 0) radius = 34;
        else if (body.type === 5) radius = Math.max(28, body.radius * 4.2);
        else radius = Math.max(13, body.radius * 4.6);
        this.targetDistance = Math.max(9, closeDistance || radius);
        this.predictionUpdatedAt = -10;
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.travelTo = function (body) {
        if (!body || body.type < 100) return;
        const start = this.cameraPos.slice();
        const startTarget = this.target.slice();
        let direction = [
          start[0] - body.pos[0],
          start[1] - body.pos[1],
          start[2] - body.pos[2]
        ];
        let length = Math.hypot(direction[0], direction[1], direction[2]);
        if (length < 0.001) {
          direction = [0.42, 0.32, 0.85];
          length = Math.hypot(direction[0], direction[1], direction[2]);
        }
        direction[0] /= length; direction[1] /= length; direction[2] /= length;
        const distance = Math.max(90, body.radius * 3.25);
        const end = [
          body.pos[0] + direction[0] * distance,
          body.pos[1] + direction[1] * distance + body.radius * 0.22,
          body.pos[2] + direction[2] * distance
        ];
        const control = [
          (start[0] + end[0]) * 0.5,
          (start[1] + end[1]) * 0.5 + Math.min(120, length * 0.10),
          (start[2] + end[2]) * 0.5
        ];
        this.travel = {
          body,
          start,
          startTarget,
          control,
          end,
          distance,
          elapsed: 0,
          duration: Math.max(1.4, Math.min(4.2, length / 260))
        };
        this.freeFlight = false;
        this.flightTarget = null;
        this.followBody = null;
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.reset = function () {
        this.followBody = null;
        this.followOffset = [0, 0, 0];
        this.freeFlight = false;
        this.flightTarget = null;
        this.travel = null;
        this.keys = Object.create(null);
        this.targetTarget = [0, 0, 0];
        this.targetDistance = this.mode === "universe" ? 720 : this.mode === "observation" ? 90 : 430;
        this.targetYaw = this.mode === "universe" ? 0.35 : 0.55;
        this.targetPitch = this.mode === "universe" ? 0.5 : 0.42;
        this.lastInteraction = performance.now();
      };

      SolarRenderer.prototype.setView = function (name) {
        if (this.mode === "universe") {
          this.reset();
          return;
        }
        if (name === "inner") {
          this.targetTarget = [0, 0, 0];
          this.targetDistance = 105;
          this.targetPitch = 0.55;
        } else if (name === "outer") {
          this.targetTarget = [0, 0, 0];
          this.targetDistance = 340;
          this.targetPitch = 0.38;
        } else if (name === "earth") {
          const earth = this.bodies.find((body) => body.key === "earth");
          if (earth) this.focus(earth);
        } else {
          this.reset();
        }
      };

      SolarRenderer.prototype.update = function (dt, realDt) {
        if (this.travel) {
          const flight = this.travel;
          flight.elapsed += Math.min(0.5, realDt || dt);
          const raw = Math.min(1, flight.elapsed / flight.duration);
          const t = raw * raw * (3 - 2 * raw);
          const u = 1 - t;
          this.cameraPos = [
            u * u * flight.start[0] + 2 * u * t * flight.control[0] + t * t * flight.end[0],
            u * u * flight.start[1] + 2 * u * t * flight.control[1] + t * t * flight.end[1],
            u * u * flight.start[2] + 2 * u * t * flight.control[2] + t * t * flight.end[2]
          ];
          this.target = [
            flight.startTarget[0] + (flight.body.pos[0] - flight.startTarget[0]) * t,
            flight.startTarget[1] + (flight.body.pos[1] - flight.startTarget[1]) * t,
            flight.startTarget[2] + (flight.body.pos[2] - flight.startTarget[2]) * t
          ];
          if (raw >= 1) {
            const body = flight.body;
            this.travel = null;
            this.followBody = this.options.follow ? body : null;
            this.followOffset = [0, 0, 0];
            this.target = body.pos.slice();
            this.targetTarget = body.pos.slice();
            this.distance = flight.distance;
            this.targetDistance = flight.distance;
            this.yaw = Math.atan2(flight.end[0] - body.pos[0], flight.end[2] - body.pos[2]);
            this.pitch = Math.asin(Math.max(-1, Math.min(1, (flight.end[1] - body.pos[1]) / flight.distance)));
            this.targetYaw = this.yaw;
            this.targetPitch = this.pitch;
          }
          this.viewMatrix = mat4LookAt(this.cameraPos, this.target, [0, 1, 0]);
          this.projMatrix = mat4Perspective(45 * Math.PI / 180, this.width / this.height, 0.1, 2400);
          this.viewProj = mat4Multiply(this.projMatrix, this.viewMatrix);
          return;
        }
        if (this.freeFlight) {
          if (this.flightTarget) {
            const delta = [
              this.flightTarget[0] - this.flightPos[0],
              this.flightTarget[1] - this.flightPos[1],
              this.flightTarget[2] - this.flightPos[2]
            ];
            const targetDistance = Math.hypot(delta[0], delta[1], delta[2]);
            if (targetDistance < 3) {
              this.flightTarget = null;
            } else {
              const desiredYaw = Math.atan2(delta[0], delta[2]);
              const desiredPitch = Math.asin(Math.max(-1, Math.min(1, delta[1] / targetDistance)));
              let yawDelta = desiredYaw - this.flightYaw;
              while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
              while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
              const turn = 1 - Math.exp(-dt * 3.2);
              this.flightYaw += yawDelta * turn;
              this.flightPitch += (desiredPitch - this.flightPitch) * turn;
              const cpAuto = Math.cos(this.flightPitch);
              const autoSpeed = Math.min(this.flightSpeed * 1.8, Math.max(8, targetDistance * 1.4)) * dt;
              this.flightPos[0] += Math.sin(this.flightYaw) * cpAuto * autoSpeed;
              this.flightPos[1] += Math.sin(this.flightPitch) * autoSpeed;
              this.flightPos[2] += Math.cos(this.flightYaw) * cpAuto * autoSpeed;
            }
          }
          const cp = Math.cos(this.flightPitch);
          const forward = [Math.sin(this.flightYaw) * cp, Math.sin(this.flightPitch), Math.cos(this.flightYaw) * cp];
          const right = [Math.cos(this.flightYaw), 0, -Math.sin(this.flightYaw)];
          const boost = this.keys.ShiftLeft || this.keys.ShiftRight ? 4 : 1;
          const speed = this.flightSpeed * boost * dt;
          const forwardInput = (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) - (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0);
          const rightInput = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0);
          const upInput = (this.keys.KeyE ? 1 : 0) - (this.keys.KeyQ ? 1 : 0);
          if (!this.flightTarget) {
            for (let i = 0; i < 3; i += 1) this.flightPos[i] += forward[i] * forwardInput * speed + right[i] * rightInput * speed;
            this.flightPos[1] += upInput * speed;
          }
          for (let i = 0; i < this.bodies.length; i += 1) {
            const body = this.bodies[i];
            if (body.type >= 100) continue;
            const delta = [
              this.flightPos[0] - body.pos[0],
              this.flightPos[1] - body.pos[1],
              this.flightPos[2] - body.pos[2]
            ];
            const distance = Math.hypot(delta[0], delta[1], delta[2]);
            const safeDistance = Math.max(1.2, body.radius * 1.45);
            if (distance < safeDistance) {
              const inverse = 1 / Math.max(0.0001, distance);
              this.flightPos[0] = body.pos[0] + delta[0] * inverse * safeDistance;
              this.flightPos[1] = body.pos[1] + delta[1] * inverse * safeDistance;
              this.flightPos[2] = body.pos[2] + delta[2] * inverse * safeDistance;
            }
          }
          this.cameraPos = this.flightPos.slice();
          this.target = [
            this.flightPos[0] + forward[0],
            this.flightPos[1] + forward[1],
            this.flightPos[2] + forward[2]
          ];
          this.yaw = this.flightYaw;
          this.pitch = this.flightPitch;
          this.distance = 1;
        } else {
          if (this.options.autoRotate && !this.interacting && performance.now() - this.lastInteraction > 2500) {
            this.targetYaw += dt * 0.035;
          }
          if (this.followBody && this.options.follow) {
            this.targetTarget = [
              this.followBody.pos[0] + this.followOffset[0],
              this.followBody.pos[1] + this.followOffset[1],
              this.followBody.pos[2] + this.followOffset[2]
            ];
          }
          const blend = 1 - Math.exp(-dt * (this.followBody ? 16 : 8));
          this.yaw += (this.targetYaw - this.yaw) * blend;
          this.pitch += (this.targetPitch - this.pitch) * blend;
          this.distance += (this.targetDistance - this.distance) * blend;
          for (let i = 0; i < 3; i += 1) this.target[i] += (this.targetTarget[i] - this.target[i]) * blend;
          const cp = Math.cos(this.pitch);
          this.cameraPos = [
            this.target[0] + Math.sin(this.yaw) * cp * this.distance,
            this.target[1] + Math.sin(this.pitch) * this.distance,
            this.target[2] + Math.cos(this.yaw) * cp * this.distance
          ];
        }
        this.viewMatrix = mat4LookAt(this.cameraPos, this.target, [0, 1, 0]);
        this.projMatrix = mat4Perspective(45 * Math.PI / 180, this.width / this.height, 0.1, 2400);
        this.viewProj = mat4Multiply(this.projMatrix, this.viewMatrix);
      };

      SolarRenderer.prototype.project = function (position) {
        const m = this.viewProj;
        const x = position[0], y = position[1], z = position[2];
        const clipX = m[0] * x + m[4] * y + m[8] * z + m[12];
        const clipY = m[1] * x + m[5] * y + m[9] * z + m[13];
        const clipW = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (clipW <= 0) return { x: 0, y: 0, visible: false, depth: clipW };
        return {
          x: (clipX / clipW * 0.5 + 0.5) * this.width,
          y: (-clipY / clipW * 0.5 + 0.5) * this.height,
          visible: true,
          depth: clipW
        };
      };

      SolarRenderer.prototype.renderRadius = function (body) {
        if (body.type >= 100) return body.radius;
        const f = 1 / Math.tan(45 * Math.PI / 360);
        const minimumPixels = body.type === 0 ? 13 : 5.5;
        const cameraDistance = Math.max(1, Math.hypot(
          body.pos[0] - this.cameraPos[0],
          body.pos[1] - this.cameraPos[1],
          body.pos[2] - this.cameraPos[2]
        ));
        const minimumWorld = minimumPixels * cameraDistance / (f * this.height * 0.5);
        return Math.max(body.radius, minimumWorld);
      };

      SolarRenderer.prototype.screenRadius = function (body) {
        const projected = this.project(body.pos);
        const distance = Math.max(0.001, projected.depth);
        const f = 1 / Math.tan(45 * Math.PI / 360);
        return this.renderRadius(body) * f * this.height * 0.5 / distance;
      };

      SolarRenderer.prototype.pick = function (x, y) {
        let best = null;
        let bestDistance = Infinity;
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          const point = this.project(body.pos);
          if (!point.visible) continue;
          const radius = Math.max(11, this.screenRadius(body) + 5);
          const distance = Math.hypot(point.x - x, point.y - y);
          if (distance <= radius && distance < bestDistance) {
            best = body;
            bestDistance = distance;
          }
        }
        return best;
      };

      SolarRenderer.prototype.bindAttribute = function (program, name, buffer, size, stride, offset) {
        const gl = this.gl;
        const location = gl.getAttribLocation(program, name);
        if (location < 0) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride || 0, offset || 0);
      };

      SolarRenderer.prototype.uniform = function (program, name) {
        return this.gl.getUniformLocation(program, name);
      };

      SolarRenderer.prototype.modelMatrix = function (body, scaleMultiplier) {
        const scale = this.renderRadius(body) * (scaleMultiplier || 1);
        let model = mat4Translation(body.pos[0], body.pos[1], body.pos[2]);
        model = mat4Multiply(model, mat4RotateY(body.spin || 0));
        model = mat4Multiply(model, mat4RotateZ((body.axialTilt || 0) * Math.PI / 180));
        model = mat4Multiply(model, mat4Scale(scale, scale, scale));
        return model;
      };

      SolarRenderer.prototype.ringModelMatrix = function (body) {
        let model = mat4Translation(body.pos[0], body.pos[1], body.pos[2]);
        model = mat4Multiply(model, mat4RotateZ((body.axialTilt || 0) * Math.PI / 180));
        model = mat4Multiply(model, mat4Scale(this.renderRadius(body), this.renderRadius(body), this.renderRadius(body)));
        return model;
      };

      SolarRenderer.prototype.drawBackground = function () {
        const gl = this.gl;
        const program = this.backgroundProgram;
        gl.useProgram(program);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        this.bindAttribute(program, "aPosition", this.quad.position, 3);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform2f(this.uniform(program, "uOffset"), this.yaw * 0.02, this.pitch * 0.015);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.backgroundTexture);
        gl.uniform1i(this.uniform(program, "uBackground"), 0);
        gl.uniform1f(this.uniform(program, "uHasBackground"), this.backgroundReady ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.quad.count);
      };

      SolarRenderer.prototype.drawStars = function () {
        const gl = this.gl;
        const program = this.starProgram;
        gl.useProgram(program);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        this.bindAttribute(program, "aPosition", this.starBuffer, 3);
        this.bindAttribute(program, "aBrightness", this.starBrightnessBuffer, 1);
        this.bindAttribute(program, "aSize", this.starSizeBuffer, 1);
        this.bindAttribute(program, "aTint", this.starTintBuffer, 1);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform1f(this.uniform(program, "uPixelRatio"), this.dpr);
        gl.uniform3f(this.uniform(program, "uColor"), 0.88, 0.89, 0.90);
        const count = Math.min(this.stars.count, Math.round(this.options.starDensity * (this.mode === "universe" ? 1.35 : 1)));
        gl.drawArrays(gl.POINTS, 0, count);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawBelt = function () {
        if (!this.options.showBelt) return;
        const gl = this.gl;
        const program = this.starProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.disable(gl.DEPTH_TEST);
        this.bindAttribute(program, "aPosition", this.beltBuffer, 3);
        const dummy = this.gl.getAttribLocation(program, "aBrightness");
        if (dummy >= 0) { gl.disableVertexAttribArray(dummy); gl.vertexAttrib1f(dummy, 0.34); }
        const dummySize = this.gl.getAttribLocation(program, "aSize");
        if (dummySize >= 0) { gl.disableVertexAttribArray(dummySize); gl.vertexAttrib1f(dummySize, 1.2); }
        const dummyTint = this.gl.getAttribLocation(program, "aTint");
        if (dummyTint >= 0) { gl.disableVertexAttribArray(dummyTint); gl.vertexAttrib1f(dummyTint, 0.55); }
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform1f(this.uniform(program, "uPixelRatio"), this.dpr);
        gl.uniform3f(this.uniform(program, "uColor"), 0.55, 0.47, 0.36);
        gl.drawArrays(gl.POINTS, 0, this.belt.length / 3);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawOrbits = function () {
        if (!this.options.showOrbits) return;
        const gl = this.gl;
        const program = this.lineProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        this.orbitBuffers.forEach((entry, id) => {
          const body = this.bodies.find((item) => item.id === id);
          if (!body) return;
          this.bindAttribute(program, "aPosition", entry.buffer, 3);
          const selected = this.selected && this.selected.id === id;
          const rgb = body.rgb.split(",").map(Number);
          gl.uniform4f(this.uniform(program, "uColor"), rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, selected ? 0.34 : 0.13);
          gl.drawArrays(gl.LINE_STRIP, 0, entry.count);
        });
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.recordTrails = function () {
        if (this.mode !== "solar" || !this.options.trails) return;
        const gl = this.gl;
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.type === 0) continue;
          let history = this.trailHistory.get(body.id);
          if (!history) {
            history = [];
            this.trailHistory.set(body.id, history);
          }
          const last = history[history.length - 1];
          const moved = !last || Math.hypot(
            body.pos[0] - last[0], body.pos[1] - last[1], body.pos[2] - last[2]
          ) > 0.08;
          if (!moved || this.time - (body._trailTime || -10) < 0.10) continue;
          history.push([body.pos[0], body.pos[1], body.pos[2]]);
          body._trailTime = this.time;
          if (history.length > 520) history.shift();
          const data = new Float32Array(history.length * 3);
          for (let j = 0; j < history.length; j += 1) {
            data[j * 3] = history[j][0];
            data[j * 3 + 1] = history[j][1];
            data[j * 3 + 2] = history[j][2];
          }
          let entry = this.trailBuffers.get(body.id);
          if (!entry) {
            entry = { buffer: createBuffer(gl, data), count: history.length };
            this.trailBuffers.set(body.id, entry);
          } else {
            gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
            entry.count = history.length;
          }
        }
      };

      SolarRenderer.prototype.drawTrails = function () {
        if (this.mode !== "solar" || !this.options.trails) return;
        const gl = this.gl;
        const program = this.lineProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        this.trailBuffers.forEach((entry, id) => {
          if (entry.count < 2) return;
          const body = this.bodies.find((item) => item.id === id);
          if (!body) return;
          const selected = this.selected && this.selected.id === id;
          const rgb = body.rgb.split(",").map(Number);
          this.bindAttribute(program, "aPosition", entry.buffer, 3);
          gl.uniform4f(this.uniform(program, "uColor"), rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, selected ? 0.78 : 0.20);
          gl.drawArrays(gl.LINE_STRIP, 0, entry.count);
        });
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.rebuildPrediction = function () {
        const physics = window.SolarPhysics;
        if (!physics || this.mode !== "solar" || !this.options.prediction || !this.selected || this.selected.type === 0) {
          this.predictionCount = 0;
          return;
        }
        const body = this.selected;
        const sun = this.bodies.find((item) => item.type === 0);
        if (!sun) return;
        const relativeSpeed = Math.hypot(
          body.vel[0] - sun.vel[0], body.vel[1] - sun.vel[1], body.vel[2] - sun.vel[2]
        );
        const duration = body.orbit ? Math.max(24, Math.min(240, Math.PI * 2 * body.orbit / Math.max(0.2, relativeSpeed) * 1.15)) : 120;
        const points = physics.predictPath(this.bodies, body.id, this.options.gravity || 1, 0.12, duration, 240);
        const data = new Float32Array(points.length * 3);
        for (let i = 0; i < points.length; i += 1) {
          data[i * 3] = points[i][0];
          data[i * 3 + 1] = points[i][1];
          data[i * 3 + 2] = points[i][2];
        }
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.predictionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        this.predictionCount = points.length;
        this.predictionUpdatedAt = this.time;
      };

      SolarRenderer.prototype.drawPrediction = function () {
        if (this.mode !== "solar" || !this.options.prediction || !this.selected || this.selected.type === 0) return;
        if (this.predictionCount < 2 || this.time - this.predictionUpdatedAt > 1.4) this.rebuildPrediction();
        if (this.predictionCount < 2) return;
        const gl = this.gl;
        const program = this.lineProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        this.bindAttribute(program, "aPosition", this.predictionBuffer, 3);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        const rgb = this.selected.rgb.split(",").map(Number);
        gl.uniform4f(this.uniform(program, "uColor"), rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, 0.30);
        gl.drawArrays(gl.LINE_STRIP, 0, this.predictionCount);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawGlow = function (body, size, color, intensity, kind, seed) {
        const gl = this.gl;
        const program = this.glowProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        gl.disable(gl.DEPTH_TEST);
        this.bindAttribute(program, "aPosition", this.quad.position, 3);
        const forward = [
          this.target[0] - this.cameraPos[0],
          this.target[1] - this.cameraPos[1],
          this.target[2] - this.cameraPos[2]
        ];
        let fl = Math.hypot(forward[0], forward[1], forward[2]) || 1;
        forward[0] /= fl; forward[1] /= fl; forward[2] /= fl;
        const right = [forward[2], 0, -forward[0]];
        const rl = Math.hypot(right[0], right[2]) || 1;
        right[0] /= rl; right[2] /= rl;
        const up = [
          right[1] * forward[2] - right[2] * forward[1],
          right[2] * forward[0] - right[0] * forward[2],
          right[0] * forward[1] - right[1] * forward[0]
        ];
        gl.uniform3f(this.uniform(program, "uCenter"), body.pos[0], body.pos[1], body.pos[2]);
        gl.uniform3f(this.uniform(program, "uRight"), right[0], right[1], right[2]);
        gl.uniform3f(this.uniform(program, "uUp"), up[0], up[1], up[2]);
        gl.uniform1f(this.uniform(program, "uSize"), size);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform3f(this.uniform(program, "uColor"), color[0], color[1], color[2]);
        gl.uniform1f(this.uniform(program, "uIntensity"), intensity);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform1f(this.uniform(program, "uKind"), kind || 0);
        gl.uniform1f(this.uniform(program, "uSeed"), seed || 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.quad.count);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawPlanet = function (body, bodyIndex) {
        const gl = this.gl;
        const program = this.planetProgram;
        gl.useProgram(program);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        this.bindAttribute(program, "aPosition", this.sphere.position, 3);
        this.bindAttribute(program, "aNormal", this.sphere.normal, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphere.index);
        const model = this.modelMatrix(body);
        gl.uniformMatrix4fv(this.uniform(program, "uModel"), false, model);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform3f(this.uniform(program, "uBodyCenter"), body.pos[0], body.pos[1], body.pos[2]);
        gl.uniform1f(this.uniform(program, "uBodyScale"), this.renderRadius(body));
        gl.uniform1f(this.uniform(program, "uType"), body.type);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform3f(this.uniform(program, "uCameraPos"), this.cameraPos[0], this.cameraPos[1], this.cameraPos[2]);
        const rgb = body.rgb.split(",").map(Number);
        gl.uniform3f(this.uniform(program, "uBodyColor"), rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
        gl.uniform1f(this.uniform(program, "uAtmosphere"), this.options.atmosphere ? 1 : 0);
        gl.uniform1f(this.uniform(program, "uEclipse"), this.options.eclipse ? 1 : 0);
        gl.uniform1i(this.uniform(program, "uBodyIndex"), bodyIndex);
        gl.uniform1i(this.uniform(program, "uBodyCount"), Math.min(12, this.bodies.length));
        const positions = new Float32Array(36);
        const radii = new Float32Array(12);
        for (let i = 0; i < Math.min(12, this.bodies.length); i += 1) {
          positions[i * 3] = this.bodies[i].pos[0];
          positions[i * 3 + 1] = this.bodies[i].pos[1];
          positions[i * 3 + 2] = this.bodies[i].pos[2];
          radii[i] = this.bodies[i].radius;
        }
        gl.uniform3fv(this.uniform(program, "uBodyPos"), positions);
        gl.uniform1fv(this.uniform(program, "uBodyRadius"), radii);
        gl.drawElements(gl.TRIANGLES, this.sphere.count, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.CULL_FACE);
      };

      SolarRenderer.prototype.drawAtmosphere = function (body) {
        if (!this.options.atmosphere || body.type === 0 || body.type === 8) return;
        const gl = this.gl;
        const program = this.atmosphereProgram;
        gl.useProgram(program);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT);
        this.bindAttribute(program, "aPosition", this.sphere.position, 3);
        this.bindAttribute(program, "aNormal", this.sphere.normal, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphere.index);
        const shellScale = body.type === 2 ? 1.052 : body.type === 1 ? 1.062 : body.type === 3 ? 1.032 : body.type === 5 ? 1.038 : 1.042;
        const model = this.modelMatrix(body, shellScale);
        gl.uniformMatrix4fv(this.uniform(program, "uModel"), false, model);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform3f(this.uniform(program, "uCameraPos"), this.cameraPos[0], this.cameraPos[1], this.cameraPos[2]);
        gl.uniform3f(this.uniform(program, "uBodyCenter"), body.pos[0], body.pos[1], body.pos[2]);
        gl.uniform1f(this.uniform(program, "uType"), body.type);
        const palettes = {
          1: [1.0, 0.66, 0.24], 2: [0.18, 0.48, 1.0], 3: [0.92, 0.34, 0.12],
          4: [0.92, 0.72, 0.48], 5: [0.96, 0.83, 0.55], 6: [0.34, 0.84, 0.91], 7: [0.16, 0.32, 1.0]
        };
        const intensities = { 1: 0.82, 2: 1.0, 3: 0.24, 4: 0.32, 5: 0.40, 6: 0.52, 7: 0.62 };
        const color = palettes[body.type] || body.rgb.split(",").map((v) => Number(v) / 255);
        gl.uniform3f(this.uniform(program, "uColor"), color[0], color[1], color[2]);
        gl.uniform1f(this.uniform(program, "uIntensity"), intensities[body.type] || 0.5);
        gl.drawElements(gl.TRIANGLES, this.sphere.count, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.CULL_FACE);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawRing = function (body) {
        if (body.type !== 5) return;
        const gl = this.gl;
        const program = this.ringProgram;
        gl.useProgram(program);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.CULL_FACE);
        this.bindAttribute(program, "aPosition", this.ring.position, 3);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ring.index);
        const model = this.ringModelMatrix(body);
        const ringNormal = [model[1], model[5], model[9]];
        const normalLength = Math.hypot(ringNormal[0], ringNormal[1], ringNormal[2]) || 1;
        ringNormal[0] /= normalLength; ringNormal[1] /= normalLength; ringNormal[2] /= normalLength;
        gl.uniformMatrix4fv(this.uniform(program, "uModel"), false, model);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform3f(this.uniform(program, "uCameraPos"), this.cameraPos[0], this.cameraPos[1], this.cameraPos[2]);
        gl.uniform3f(this.uniform(program, "uBodyCenter"), body.pos[0], body.pos[1], body.pos[2]);
        gl.uniform1f(this.uniform(program, "uBodyRadius"), this.renderRadius(body));
        gl.uniform3f(this.uniform(program, "uRingNormal"), ringNormal[0], ringNormal[1], ringNormal[2]);
        gl.drawElements(gl.TRIANGLES, this.ring.count, gl.UNSIGNED_SHORT, 0);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawCometTail = function (body) {
        if (body.type !== 8) return;
        const gl = this.gl;
        const speed = Math.hypot(body.vel[0], body.vel[1], body.vel[2]) || 1;
        const length = Math.min(30, 7 + speed * 2.8);
        const dir = [body.vel[0] / speed, body.vel[1] / speed, body.vel[2] / speed];
        const radialLength = Math.hypot(body.pos[0], body.pos[1], body.pos[2]) || 1;
        const radial = [body.pos[0] / radialLength, body.pos[1] / radialLength, body.pos[2] / radialLength];
        const view = [this.cameraPos[0] - body.pos[0], this.cameraPos[1] - body.pos[1], this.cameraPos[2] - body.pos[2]];
        const viewLength = Math.hypot(view[0], view[1], view[2]) || 1;
        view[0] /= viewLength; view[1] /= viewLength; view[2] /= viewLength;
        let right = [
          dir[1] * view[2] - dir[2] * view[1],
          dir[2] * view[0] - dir[0] * view[2],
          dir[0] * view[1] - dir[1] * view[0]
        ];
        const rightLength = Math.hypot(right[0], right[1], right[2]) || 1;
        right[0] /= rightLength; right[1] /= rightLength; right[2] /= rightLength;
        const tailWidth = Math.max(0.42, this.renderRadius(body) * 0.34);
        const program = this.tailProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        this.bindAttribute(program, "aPosition", this.cometTailBuffer, 3);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform3f(this.uniform(program, "uStart"), body.pos[0], body.pos[1], body.pos[2]);
        gl.uniform3f(this.uniform(program, "uRight"), right[0], right[1], right[2]);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);

        gl.uniform3f(this.uniform(program, "uEnd"),
          body.pos[0] - dir[0] * length,
          body.pos[1] - dir[1] * length,
          body.pos[2] - dir[2] * length);
        gl.uniform1f(this.uniform(program, "uWidth"), tailWidth);
        gl.uniform3f(this.uniform(program, "uColor"), 0.24, 0.74, 1.0);
        gl.uniform1f(this.uniform(program, "uIntensity"), 0.92);
        gl.uniform1f(this.uniform(program, "uKind"), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        gl.uniform3f(this.uniform(program, "uEnd"),
          body.pos[0] - dir[0] * length * 0.70 + radial[0] * length * 0.34,
          body.pos[1] - dir[1] * length * 0.70 + radial[1] * length * 0.34,
          body.pos[2] - dir[2] * length * 0.70 + radial[2] * length * 0.34);
        gl.uniform1f(this.uniform(program, "uWidth"), tailWidth * 2.25);
        gl.uniform3f(this.uniform(program, "uColor"), 0.92, 0.70, 0.42);
        gl.uniform1f(this.uniform(program, "uIntensity"), 0.44);
        gl.uniform1f(this.uniform(program, "uKind"), 1);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        this.drawGlow(body, this.renderRadius(body) * 4.8, [0.24, 0.78, 1.0], 0.95, 3, 1.7);
      };

      SolarRenderer.prototype.billboardBasis = function () {
        const forward = [
          this.target[0] - this.cameraPos[0],
          this.target[1] - this.cameraPos[1],
          this.target[2] - this.cameraPos[2]
        ];
        let fl = Math.hypot(forward[0], forward[1], forward[2]) || 1;
        forward[0] /= fl; forward[1] /= fl; forward[2] /= fl;
        const right = [forward[2], 0, -forward[0]];
        const rl = Math.hypot(right[0], right[2]) || 1;
        right[0] /= rl; right[2] /= rl;
        const up = [
          right[1] * forward[2] - right[2] * forward[1],
          right[2] * forward[0] - right[0] * forward[2],
          right[0] * forward[1] - right[1] * forward[0]
        ];
        return { right, up };
      };

      SolarRenderer.prototype.createObservationParticles = function (body) {
        const gl = this.gl;
        let seed = 4517 + body.key.length * 3571;
        function random() {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        }
        function gaussian() {
          return Math.sqrt(-2 * Math.log(Math.max(1e-6, random()))) * Math.cos(Math.PI * 2 * random());
        }
        const luminous = [];
        const dust = [];
        const shape = body.shape;
        function push(list, x, y, z, color, size, brightness) {
          list.push(x, y, z, color[0], color[1], color[2], size, brightness);
        }
        function starColor(radius) {
          const t = Math.min(1, Math.max(0, radius));
          if (t < 0.45) return [1.0, 0.76, 0.46];
          return [0.48 + t * 0.25, 0.64 + t * 0.12, 1.0];
        }
        if (shape === "pillars") {
          const pillarX = [-0.58, -0.22, 0.16, 0.52];
          for (let i = 0; i < 18000; i += 1) {
            const component = random();
            let x, y, z, color;
            if (component < 0.42) {
              x = gaussian() * 0.62; y = gaussian() * 0.34; z = gaussian() * 0.30;
              color = random() < 0.55 ? [0.62, 0.20, 0.08] : [0.10, 0.42, 0.46];
            } else if (component < 0.78) {
              const center = pillarX[Math.floor(random() * pillarX.length)];
              const h = random() * 1.35 - 0.68;
              x = center + gaussian() * (0.035 + (h + 0.7) * 0.025);
              y = h; z = gaussian() * 0.065;
              color = random() < 0.6 ? [0.82, 0.31, 0.10] : [0.16, 0.58, 0.62];
            } else {
              x = (random() - 0.5) * 1.5; y = (random() - 0.5) * 1.15; z = (random() - 0.5) * 0.55;
              color = random() < 0.75 ? [0.52, 0.74, 1.0] : [1.0, 0.88, 0.66];
            }
            push(luminous, x, y, z, color, 0.8 + Math.pow(random(), 3.0) * 2.6, 0.30 + random() * 0.85);
          }
          for (let i = 0; i < 5200; i += 1) {
            const center = pillarX[Math.floor(random() * pillarX.length)];
            const h = random() * 1.35 - 0.68;
            push(dust, center + gaussian() * 0.045, h, gaussian() * 0.055, [0.055, 0.028, 0.018], 2.2 + random() * 4.5, 0.18 + random() * 0.30);
          }
        } else if (shape === "quintet") {
          const centers = [[-0.58, 0.12, 0.0], [-0.22, -0.18, 0.10], [0.12, 0.20, -0.08], [0.43, -0.06, 0.04], [0.72, 0.30, 0.16]];
          centers.forEach((center, galaxyIndex) => {
            for (let i = 0; i < 3100; i += 1) {
              let x, y, z;
              if (galaxyIndex === 4) {
                x = gaussian() * 0.11; y = gaussian() * 0.07; z = gaussian() * 0.08;
              } else if (galaxyIndex === 1) {
                const r = Math.sqrt(random()) * 0.24; const a = random() * TAU;
                x = Math.cos(a) * r; z = Math.sin(a) * r; y = gaussian() * 0.025;
              } else {
                const r = Math.sqrt(random()) * 0.20; const a = random() * TAU + r * 12;
                x = Math.cos(a) * r; z = Math.sin(a) * r; y = gaussian() * 0.035;
              }
              push(luminous, center[0] + x, center[1] + y, center[2] + z, starColor(Math.hypot(x, z) * 3), 0.75 + Math.pow(random(), 3) * 2.2, 0.36 + random() * 0.80);
            }
          });
          for (let i = 0; i < 1800; i += 1) {
            const t = random(); const arc = Math.floor(random() * 3); const a = t * Math.PI * 1.25;
            const cx = (centers[arc][0] + centers[arc + 1][0]) * 0.5;
            const cy = (centers[arc][1] + centers[arc + 1][1]) * 0.5;
            push(luminous, cx + Math.cos(a) * 0.22, cy + Math.sin(a) * 0.10, gaussian() * 0.03, [0.42, 0.66, 1.0], 0.8 + random() * 1.7, 0.25 + random() * 0.55);
          }
          for (let i = 0; i < 1200; i += 1) {
            const t = random(); const cx = -0.58 + t * 1.3;
            push(dust, cx, Math.sin(t * Math.PI * 2) * 0.12 + gaussian() * 0.03, gaussian() * 0.04, [0.06, 0.035, 0.025], 2 + random() * 3, 0.12 + random() * 0.18);
          }
        } else if (shape === "planetary") {
          for (let i = 0; i < 15000; i += 1) {
            const outer = random() < 0.42;
            const radius = (outer ? 0.78 : 0.52) + gaussian() * (outer ? 0.075 : 0.045);
            const z = random() * 2 - 1; const a = random() * TAU; const ring = Math.sqrt(Math.max(0, 1 - z * z));
            const color = outer ? [0.16, 0.52, 1.0] : [0.92, 0.22, 0.12];
            push(luminous, Math.cos(a) * ring * radius, z * radius * 0.82, Math.sin(a) * ring * radius, color, 0.8 + Math.pow(random(), 3) * 2.4, 0.30 + random() * 0.85);
          }
          for (let i = 0; i < 3200; i += 1) {
            const a = random() * TAU; const r = 0.36 + gaussian() * 0.035;
            push(dust, Math.cos(a) * r, gaussian() * 0.025, Math.sin(a) * r, [0.12, 0.045, 0.025], 2 + random() * 3.5, 0.16 + random() * 0.24);
          }
        } else if (shape === "lensing") {
          for (let g = 0; g < 34; g += 1) {
            const cx = gaussian() * 0.62; const cy = gaussian() * 0.42; const cz = gaussian() * 0.35;
            for (let i = 0; i < 460; i += 1) {
              const r = Math.pow(random(), 1.8) * 0.075; const a = random() * TAU;
              push(luminous, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.65, cz + gaussian() * 0.018, starColor(r * 8), 0.75 + Math.pow(random(), 3) * 2.0, 0.30 + random() * 0.85);
            }
          }
          for (let i = 0; i < 7200; i += 1) {
            const arc = Math.floor(random() * 7); const t = random(); const a = t * Math.PI * 1.45 + arc * 0.38;
            const radius = 0.42 + arc * 0.055 + gaussian() * 0.018;
            push(luminous, Math.cos(a) * radius, Math.sin(a) * radius * (0.55 + arc * 0.04), gaussian() * 0.025, random() < 0.7 ? [0.48, 0.70, 1.0] : [1.0, 0.82, 0.58], 0.75 + Math.pow(random(), 3) * 2.2, 0.28 + random() * 0.75);
          }
          for (let i = 0; i < 1000; i += 1) {
            const a = random() * TAU; const r = Math.sqrt(random()) * 0.45;
            push(dust, Math.cos(a) * r, Math.sin(a) * r * 0.7, gaussian() * 0.08, [0.04, 0.025, 0.02], 2.5 + random() * 4, 0.12 + random() * 0.18);
          }
        } else if (shape === "protostar") {
          for (let i = 0; i < 12500; i += 1) {
            const y = random() * 1.8 - 0.9; const r = Math.abs(y) * 0.58 + gaussian() * 0.035; const a = random() * TAU;
            const color = y < 0 ? [0.24, 0.48, 1.0] : [0.96, 0.38, 0.10];
            push(luminous, Math.cos(a) * r, y, Math.sin(a) * r, color, 0.8 + Math.pow(random(), 3) * 2.5, 0.30 + random() * 0.85);
          }
          for (let i = 0; i < 3600; i += 1) {
            const y = (random() < 0.5 ? -1 : 1) * (0.18 + random() * 0.68); const r = Math.abs(y) * 0.58 + gaussian() * 0.018; const a = random() * TAU;
            push(luminous, Math.cos(a) * r, y, Math.sin(a) * r, y < 0 ? [0.20, 0.42, 0.95] : [1.0, 0.52, 0.16], 1.0 + random() * 2.3, 0.45 + random() * 0.75);
          }
          for (let i = 0; i < 2800; i += 1) {
            const r = Math.sqrt(random()) * 0.34; const a = random() * TAU;
            push(dust, Math.cos(a) * r, gaussian() * 0.018, Math.sin(a) * r, [0.025, 0.015, 0.012], 2.2 + random() * 4.2, 0.28 + random() * 0.34);
          }
        } else if (shape === "wolfrayet") {
          for (let i = 0; i < 15000; i += 1) {
            const z = random() * 2 - 1; const a = random() * TAU; const ring = Math.sqrt(Math.max(0, 1 - z * z));
            const turbulence = Math.sin(a * 7 + z * 13) * 0.035 + gaussian() * 0.025;
            const r = 0.48 + random() * 0.34 + turbulence;
            const color = random() < 0.55 ? [0.92, 0.32, 0.16] : [0.66, 0.22, 0.34];
            push(luminous, Math.cos(a) * ring * r, z * r, Math.sin(a) * ring * r, color, 0.8 + Math.pow(random(), 3) * 2.6, 0.30 + random() * 0.90);
          }
          for (let i = 0; i < 4200; i += 1) {
            const a = random() * TAU; const r = 0.42 + random() * 0.42;
            push(dust, Math.cos(a) * r + gaussian() * 0.03, gaussian() * 0.18, Math.sin(a) * r + gaussian() * 0.03, [0.12, 0.045, 0.03], 2 + random() * 4, 0.16 + random() * 0.28);
          }
        }
        return {
          starBuffer: createBuffer(gl, new Float32Array(luminous)),
          starCount: luminous.length / 8,
          dustBuffer: createBuffer(gl, new Float32Array(dust)),
          dustCount: dust.length / 8
        };
      };

      SolarRenderer.prototype.drawObservation = function () {
        const body = this.observation;
        const particles = this.observationParticles;
        if (!body || !particles) return;
        const gl = this.gl;
        const scale = body.radius || 30;
        const palettes = {
          pillars: [[0.52, 0.18, 0.07], [0.10, 0.42, 0.48]],
          quintet: [[0.62, 0.48, 0.30], [0.24, 0.42, 0.72]],
          planetary: [[0.18, 0.42, 1.0], [0.92, 0.20, 0.10]],
          lensing: [[0.36, 0.46, 0.72], [0.20, 0.34, 0.62]],
          protostar: [[1.0, 0.36, 0.08], [0.16, 0.36, 0.92]],
          wolfrayet: [[0.92, 0.26, 0.12], [0.58, 0.16, 0.28]]
        };
        const palette = palettes[body.shape] || palettes.planetary;
        this.drawGlow({ pos: [0, 0, 0] }, scale * 2.4, palette[0], 0.12, 0, 2.4);
        this.drawGlow({ pos: [0, 0, 0] }, scale * 1.25, palette[1], 0.08, 1, 4.1);
        if (["planetary", "protostar", "wolfrayet"].includes(body.shape)) {
          this.drawGlow({ pos: [0, 0, 0] }, scale * 0.32, [1.0, 0.88, 0.66], 1.25, 3, 1.2);
          this.drawGlow({ pos: [0, 0, 0] }, scale * 0.10, [1.0, 0.98, 0.92], 1.8, 0, 2.2);
        }
        const program = this.galaxyParticleProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        const model = mat4Scale(scale, scale, scale);
        gl.uniformMatrix4fv(this.uniform(program, "uModel"), false, model);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform1f(this.uniform(program, "uPixelRatio"), this.dpr);
        gl.uniform1f(this.uniform(program, "uPointScale"), scale * 5.5);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        this.bindAttribute(program, "aPosition", particles.starBuffer, 3, 32, 0);
        this.bindAttribute(program, "aColor", particles.starBuffer, 3, 32, 12);
        this.bindAttribute(program, "aSize", particles.starBuffer, 1, 32, 24);
        this.bindAttribute(program, "aBrightness", particles.starBuffer, 1, 32, 28);
        gl.drawArrays(gl.POINTS, 0, particles.starCount);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this.bindAttribute(program, "aPosition", particles.dustBuffer, 3, 32, 0);
        this.bindAttribute(program, "aColor", particles.dustBuffer, 3, 32, 12);
        this.bindAttribute(program, "aSize", particles.dustBuffer, 1, 32, 24);
        this.bindAttribute(program, "aBrightness", particles.dustBuffer, 1, 32, 28);
        gl.drawArrays(gl.POINTS, 0, particles.dustCount);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.galaxyModelMatrix = function (body) {
        let model = mat4Translation(body.pos[0], body.pos[1], body.pos[2]);
        model = mat4Multiply(model, mat4RotateY((body.roll || 0) + this.time * 0.0007));
        model = mat4Multiply(model, mat4RotateX(body.tiltX || 0));
        model = mat4Multiply(model, mat4RotateZ(body.tiltZ || 0));
        const scale = body.radius * 1.02;
        return mat4Multiply(model, mat4Scale(scale, scale, scale));
      };

      SolarRenderer.prototype.drawGalaxyParticles = function (body) {
        const particles = this.galaxyParticles.get(body.id);
        if (!particles) return;
        const gl = this.gl;
        const program = this.galaxyParticleProgram;
        const projected = this.project(body.pos);
        const screenRadius = body.radius * (1 / Math.tan(Math.PI / 8)) * this.height * 0.5 / Math.max(1, projected.depth);
        const selected = this.selected && this.selected.id === body.id;
        const fraction = selected ? 1 : screenRadius > 120 ? 1 : screenRadius > 55 ? 0.78 : 0.52;
        const starCount = Math.max(1, Math.floor(particles.starCount * fraction));
        const dustCount = Math.max(1, Math.floor(particles.dustCount * fraction));
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.uniformMatrix4fv(this.uniform(program, "uModel"), false, this.galaxyModelMatrix(body));
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform1f(this.uniform(program, "uPixelRatio"), this.dpr);
        gl.uniform1f(this.uniform(program, "uPointScale"), body.radius * 5.2);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        this.bindAttribute(program, "aPosition", particles.starBuffer, 3, 32, 0);
        this.bindAttribute(program, "aColor", particles.starBuffer, 3, 32, 12);
        this.bindAttribute(program, "aSize", particles.starBuffer, 1, 32, 24);
        this.bindAttribute(program, "aBrightness", particles.starBuffer, 1, 32, 28);
        gl.drawArrays(gl.POINTS, 0, starCount);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this.bindAttribute(program, "aPosition", particles.dustBuffer, 3, 32, 0);
        this.bindAttribute(program, "aColor", particles.dustBuffer, 3, 32, 12);
        this.bindAttribute(program, "aSize", particles.dustBuffer, 1, 32, 24);
        this.bindAttribute(program, "aBrightness", particles.dustBuffer, 1, 32, 28);
        gl.drawArrays(gl.POINTS, 0, dustCount);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawGalaxy = function (body, index) {
        const gl = this.gl;
        const program = this.galaxyProgram;
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        this.bindAttribute(program, "aPosition", this.quad.position, 3);
        const basis = this.billboardBasis();
        const rgb = body.rgb.split(",").map(Number);
        const selected = this.selected && this.selected.id === body.id;
        gl.uniform3f(this.uniform(program, "uCenter"), body.pos[0], body.pos[1], body.pos[2]);
        gl.uniform3f(this.uniform(program, "uRight"), basis.right[0], basis.right[1], basis.right[2]);
        gl.uniform3f(this.uniform(program, "uUp"), basis.up[0], basis.up[1], basis.up[2]);
        gl.uniform1f(this.uniform(program, "uSize"), body.radius * (selected ? 1.18 : 1));
        gl.uniform1f(this.uniform(program, "uRoll"), (body.roll || 0) + this.time * 0.0015);
        gl.uniform1f(this.uniform(program, "uFlatten"), body.flatten || 0.76);
        gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
        gl.uniform3f(this.uniform(program, "uColor"), rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform1f(this.uniform(program, "uKind"), body.kind === "elliptical" ? 1 : body.kind === "irregular" ? 2 : 0);
        const variant = body.key === "blackeye" ? 1 : body.key === "cartwheel" ? 2 : (body.key === "centaurusa" || body.key === "sombrero") ? 3 : 0;
        gl.uniform1f(this.uniform(program, "uVariant"), variant);
        gl.uniform1f(this.uniform(program, "uSeed"), index * 3.71 + 1.3);
        gl.uniform1f(this.uniform(program, "uOpacity"), selected ? 0.34 : 0.22);
        gl.drawArrays(gl.TRIANGLES, 0, this.quad.count);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };

      SolarRenderer.prototype.drawUniverse = function () {
        const gl = this.gl;
        if (this.universeLineCount > 0) {
          const program = this.lineProgram;
          gl.useProgram(program);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.disable(gl.DEPTH_TEST);
          gl.depthMask(false);
          this.bindAttribute(program, "aPosition", this.universeLineBuffer, 3);
          gl.uniformMatrix4fv(this.uniform(program, "uViewProj"), false, this.viewProj);
          gl.uniform4f(this.uniform(program, "uColor"), 0.65, 0.72, 0.82, 0.085);
          gl.drawArrays(gl.LINES, 0, this.universeLineCount);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }

        const nebulae = [
          { pos: [70, -40, 80], size: 190, color: [0.24, 0.22, 0.19], intensity: 0.055 },
          { pos: [-180, 60, -60], size: 150, color: [0.25, 0.20, 0.16], intensity: 0.045 },
          { pos: [190, -80, 150], size: 170, color: [0.18, 0.19, 0.20], intensity: 0.040 }
        ];
        for (let i = 0; i < nebulae.length; i += 1) {
          this.drawGlow(nebulae[i], nebulae[i].size, nebulae[i].color, nebulae[i].intensity);
        }
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.type < 100) continue;
          const rgb = body.rgb.split(",").map((value) => Number(value) / 255);
          this.drawGlow(body, body.radius * 2.05, rgb, 0.075, 0, i * 0.73);
          this.drawGlow(body, body.radius * 0.42, [1.0, 0.86, 0.66], 0.52, 3, i * 1.17);
          this.drawGalaxy(body, i);
          this.drawGalaxyParticles(body);
        }
      };

      SolarRenderer.prototype.drawPost = function () {
        const gl = this.gl;
        const program = this.postProgram;
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        for (let unit = 0; unit < 4; unit += 1) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, null);
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.useProgram(program);
        this.bindAttribute(program, "aPosition", this.quad.position, 3);
        gl.uniform1i(this.uniform(program, "uScene"), 0);

        if (this.options.bloom > 0.01 && this.bloomTargets.length === 3) {
          let source = this.sceneTexture;
          let sourceWidth = this.canvas.width;
          let sourceHeight = this.canvas.height;
          for (let i = 0; i < this.bloomTargets.length; i += 1) {
            const level = this.bloomTargets[i];
            gl.bindFramebuffer(gl.FRAMEBUFFER, level.a.fbo);
            gl.viewport(0, 0, level.a.width, level.a.height);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, source);
            gl.uniform2f(this.uniform(program, "uDirection"), 1 / Math.max(1, sourceWidth), 1 / Math.max(1, sourceHeight));
            gl.uniform1i(this.uniform(program, "uMode"), 0);
            gl.drawArrays(gl.TRIANGLES, 0, this.quad.count);

            gl.bindFramebuffer(gl.FRAMEBUFFER, level.b.fbo);
            gl.bindTexture(gl.TEXTURE_2D, level.a.texture);
            gl.uniform2f(this.uniform(program, "uDirection"), 1 / Math.max(1, level.a.width), 0);
            gl.uniform1i(this.uniform(program, "uMode"), 1);
            gl.drawArrays(gl.TRIANGLES, 0, this.quad.count);

            gl.bindFramebuffer(gl.FRAMEBUFFER, level.a.fbo);
            gl.bindTexture(gl.TEXTURE_2D, level.b.texture);
            gl.uniform2f(this.uniform(program, "uDirection"), 0, 1 / Math.max(1, level.a.height));
            gl.drawArrays(gl.TRIANGLES, 0, this.quad.count);
            source = level.a.texture;
            sourceWidth = level.a.width;
            sourceHeight = level.a.height;
          }
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneTexture);
        gl.uniform1i(this.uniform(program, "uScene"), 0);
        const bloomEnabled = this.options.bloom > 0.01 && this.bloomTargets.length === 3;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, bloomEnabled ? this.bloomTargets[0].a.texture : this.sceneTexture);
        gl.uniform1i(this.uniform(program, "uBloomA"), 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, bloomEnabled ? this.bloomTargets[1].a.texture : this.sceneTexture);
        gl.uniform1i(this.uniform(program, "uBloomB"), 2);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, bloomEnabled ? this.bloomTargets[2].a.texture : this.sceneTexture);
        gl.uniform1i(this.uniform(program, "uBloomC"), 3);
        gl.uniform1f(this.uniform(program, "uBloomStrength"), this.options.bloom);
        gl.uniform1f(this.uniform(program, "uExposure"), this.options.exposure);
        gl.uniform1f(this.uniform(program, "uTime"), this.time);
        gl.uniform1i(this.uniform(program, "uMode"), 2);
        gl.drawArrays(gl.TRIANGLES, 0, this.quad.count);
        for (let unit = 1; unit < 4; unit += 1) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, null);
        }
        gl.activeTexture(gl.TEXTURE0);
      };

      SolarRenderer.prototype.render = function () {
        const gl = this.gl;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clearColor(0.0, 0.0, 0.0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        this.drawBackground();
        this.drawStars();
        if (this.mode === "observation") {
          this.drawObservation();
          this.drawPost();
          return;
        }
        if (this.mode === "universe") {
          this.drawUniverse();
          this.drawPost();
          return;
        }
        this.drawBelt();
        this.recordTrails();
        this.drawOrbits();
        this.drawTrails();
        this.drawPrediction();

        const sun = this.bodies.find((body) => body.type === 0);
        if (this.options.corona && sun) {
          const radius = this.renderRadius(sun);
          this.drawGlow(sun, radius * 10.5, [1.0, 0.16, 0.015], 0.42, 0, 0.4);
          this.drawGlow(sun, radius * 6.2, [1.0, 0.34, 0.025], 0.82, 1, 1.3);
          this.drawGlow(sun, radius * 3.1, [1.0, 0.62, 0.06], 0.88, 0, 2.1);
          this.drawGlow(sun, radius * 8.0, [1.0, 0.38, 0.04], 0.30, 2, 0.8);
        }

        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.type === 8) this.drawCometTail(body);
          if (body.type !== 0 && body.type !== 8) {
            const selected = this.selected && this.selected.id === body.id;
            const color = body.type === 2 ? [0.16, 0.42, 1.0] : body.rgb.split(",").map((v) => Number(v) / 255);
            this.drawGlow(body, this.renderRadius(body) * (selected ? 3.0 : 2.35), color, selected ? 0.20 : 0.085, 0, i * 0.61);
          }
        }

        for (let i = 0; i < this.bodies.length; i += 1) {
          this.drawPlanet(this.bodies[i], i);
        }
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.type === 5) this.drawRing(body);
        }
        for (let i = 0; i < this.bodies.length; i += 1) {
          const body = this.bodies[i];
          if (body.type !== 0 && body.type !== 8) this.drawAtmosphere(body);
        }
        this.drawPost();
      };

      window.SolarRenderer = SolarRenderer;
    })();
