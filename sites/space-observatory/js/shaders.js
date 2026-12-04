/** GLSL ES 1.00 shader sources used by the WebGL renderer. */
const NOISE_GLSL = `
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        vec3 hash33(vec3 p) {
          p = vec3(dot(p, vec3(127.1, 311.7, 74.7)),
                   dot(p, vec3(269.5, 183.3, 246.1)),
                   dot(p, vec3(113.5, 271.9, 124.6)));
          return fract(sin(p) * 43758.5453123);
        }
        float noise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
                mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
                mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm(vec3 p) {
          float value = 0.0;
          float amplitude = 0.5;
          for (int i = 0; i < 5; i++) {
            value += amplitude * noise3(p);
            p = p * 2.03 + vec3(7.1, 3.7, 5.9);
            amplitude *= 0.5;
          }
          return value;
        }
        float fbm3(vec3 p) {
          float value = 0.0;
          float amplitude = 0.55;
          for (int i = 0; i < 3; i++) {
            value += amplitude * noise3(p);
            p = p * 2.07 + vec3(5.2, 1.3, 9.7);
            amplitude *= 0.48;
          }
          return value;
        }
        float ridged(vec3 p) {
          float value = 0.0;
          float amplitude = 0.55;
          float weight = 1.0;
          for (int i = 0; i < 4; i++) {
            float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
            n *= n;
            value += n * amplitude * weight;
            weight *= 0.72;
            p = p * 2.11 + vec3(3.7, 8.1, 2.9);
            amplitude *= 0.5;
          }
          return value;
        }
        vec2 cellular(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          float first = 8.0;
          float second = 8.0;
          for (int z = -1; z <= 1; z++) {
            for (int y = -1; y <= 1; y++) {
              for (int x = -1; x <= 1; x++) {
                vec3 g = vec3(float(x), float(y), float(z));
                vec3 o = hash33(i + g);
                float d = length(g + o - f);
                if (d < first) {
                  second = first;
                  first = d;
                } else if (d < second) {
                  second = d;
                }
              }
            }
          }
          return vec2(first, second - first);
        }
        float craterField(vec3 p, float scale, float seed) {
          vec2 c = cellular(p * scale + vec3(seed));
          float bowl = 1.0 - smoothstep(0.04, 0.30, c.x);
          float rim = smoothstep(0.015, 0.11, c.y) * (1.0 - smoothstep(0.10, 0.31, c.x));
          return bowl * 0.62 + rim * 0.55;
        }
        vec3 domainWarp(vec3 p, float strength) {
          return p + vec3(
            fbm3(p + vec3(1.7, 9.2, 3.1)),
            fbm3(p + vec3(8.3, 2.8, 5.4)),
            fbm3(p + vec3(4.1, 6.6, 7.2))
          ) * strength;
        }
      `;

window.SpaceObservatoryShaders = {
  NOISE_GLSL,
  PLANET_VERTEX: `
        attribute vec3 aPosition;
        attribute vec3 aNormal;
        uniform mat4 uModel;
        uniform mat4 uViewProj;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        void main() {
          vec4 world = uModel * vec4(aPosition, 1.0);
          vWorldPos = world.xyz;
          vNormal = normalize(mat3(uModel) * aNormal);
          vLocalPos = aPosition;
          gl_Position = uViewProj * world;
        }
      `,
  PLANET_FRAGMENT: `
        precision highp float;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        uniform mat4 uModel;
        uniform float uType;
        uniform float uTime;
        uniform vec3 uCameraPos;
        uniform vec3 uBodyColor;
        uniform vec3 uBodyCenter;
        uniform float uBodyScale;
        uniform float uAtmosphere;
        uniform float uEclipse;
        uniform vec3 uBodyPos[12];
        uniform float uBodyRadius[12];
        uniform int uBodyIndex;
        uniform int uBodyCount;
        ${NOISE_GLSL}

        float wrappedDiffuse(vec3 n, vec3 l, float wrap) {
          return max((dot(n, l) + wrap) / (1.0 + wrap), 0.0);
        }

        void main() {
          vec3 p = normalize(vLocalPos);
          float lat = p.y;
          float lon = atan(p.z, p.x);
          vec3 base = uBodyColor;
          float specStrength = 0.06;
          float shininess = 28.0;
          float atmosphereStrength = 0.0;
          vec3 atmosphereColor = uBodyColor;
          float ambient = 0.055;
          float sunSpot = 0.0;
          float earthContinents = 0.0;
          float earthClouds = 0.0;

          if (uType < 0.5) {
            vec3 flow = domainWarp(p * 3.2 + vec3(uTime * 0.006, 0.0, 0.0), 0.65);
            float granules = fbm(flow * 31.0 + vec3(0.0, uTime * 0.012, 0.0));
            float fine = noise3(flow * 96.0 - vec3(uTime * 0.02));
            float plages = smoothstep(0.58, 0.82, fbm(flow * 8.0 + vec3(2.0, uTime * 0.004, 5.0)));
            float s1 = 1.0 - smoothstep(0.035, 0.105, length(p - normalize(vec3(0.48, 0.22, 0.72))));
            float s2 = 1.0 - smoothstep(0.025, 0.075, length(p - normalize(vec3(-0.55, -0.31, 0.61))));
            float s3 = 1.0 - smoothstep(0.018, 0.058, length(p - normalize(vec3(0.12, 0.68, -0.42))));
            sunSpot = max(max(s1, s2), s3) * (0.72 + 0.28 * noise3(p * 34.0));
            base = mix(vec3(1.0, 0.24, 0.018), vec3(1.0, 0.78, 0.20), smoothstep(0.18, 0.82, granules));
            base += vec3(1.0, 0.46, 0.055) * plages * 0.65;
            base += vec3(1.0, 0.72, 0.25) * pow(max(fine, 0.0), 3.0) * 0.9;
            base *= 1.0 - sunSpot * 0.88;
            vec3 N = normalize(vNormal);
            vec3 V = normalize(uCameraPos - vWorldPos);
            float limb = pow(max(dot(N, V), 0.0), 0.34);
            vec3 sunColor = base * (1.18 + limb * 0.92);
            sunColor += vec3(1.0, 0.20, 0.01) * pow(1.0 - limb, 2.2) * 0.72;
            sunColor += vec3(1.0, 0.68, 0.18) * pow(limb, 5.0) * 0.25;
            gl_FragColor = vec4(sunColor, 1.0);
            return;
          } else if (uType < 1.5) {
            vec3 q = domainWarp(p * 3.4 + vec3(2.0, uTime * 0.003, 0.0), 0.95);
            float swirl = fbm(vec3(q.x * 5.2, q.y * 10.5, q.z * 5.2) + vec3(0.0, uTime * 0.005, 0.0));
            float bands = sin(lat * 21.0 + swirl * 7.0 + sin(lon * 3.0 + lat * 8.0) * 0.7) * 0.5 + 0.5;
            float detail = fbm(q * 24.0 + vec3(uTime * 0.002));
            base = mix(vec3(0.52, 0.31, 0.095), vec3(0.98, 0.84, 0.55), smoothstep(0.18, 0.84, swirl));
            base = mix(base, vec3(1.0, 0.94, 0.73), bands * 0.26 + detail * 0.12);
            specStrength = 0.13;
            shininess = 42.0;
            atmosphereColor = vec3(1.0, 0.66, 0.25);
            atmosphereStrength = 0.9;
            ambient = 0.075;
          } else if (uType < 2.5) {
            vec3 q = domainWarp(p * 2.75 + vec3(4.2, 1.7, 8.3), 0.72);
            float continents = fbm(q * 2.35);
            float detail = fbm(q * 12.5 + vec3(1.0, 5.0, 2.0));
            float landMask = smoothstep(0.495, 0.555, continents + (detail - 0.5) * 0.065);
            float shelf = smoothstep(0.40, 0.505, continents);
            vec3 ocean = mix(vec3(0.002, 0.018, 0.065), vec3(0.008, 0.14, 0.31), detail);
            ocean = mix(ocean, vec3(0.015, 0.34, 0.39), shelf * 0.62);
            float moisture = fbm(q * 5.4 + vec3(7.0, 2.0, 4.0));
            float arid = smoothstep(0.50, 0.72, moisture) * (1.0 - smoothstep(0.42, 0.72, abs(lat)));
            vec3 land = mix(vec3(0.055, 0.19, 0.065), vec3(0.46, 0.34, 0.16), arid);
            land = mix(land, vec3(0.30, 0.25, 0.12), smoothstep(0.62, 0.86, ridged(q * 8.0)) * 0.48);
            land = mix(land, vec3(0.34, 0.39, 0.25), smoothstep(0.55, 0.78, abs(lat)) * 0.55);
            base = mix(ocean, land, landMask);
            float iceNoise = fbm(q * 15.0);
            float ice = smoothstep(0.78, 0.91, abs(lat) + iceNoise * 0.075);
            base = mix(base, vec3(0.82, 0.91, 0.96), ice);
            float cloudNoise = fbm(domainWarp(p * 6.3 + vec3(uTime * 0.006, 1.0, 0.0), 1.15));
            float clouds = smoothstep(0.53, 0.70, cloudNoise);
            clouds *= 0.72 + 0.28 * sin(lat * 31.0 + cloudNoise * 8.0);
            earthContinents = continents;
            earthClouds = cloudNoise;
            base = mix(base, vec3(0.94, 0.975, 1.0), clouds * 0.86);
            specStrength = mix(0.92, 0.035, landMask) * (1.0 - clouds * 0.92);
            shininess = 92.0;
            atmosphereColor = vec3(0.16, 0.46, 1.0);
            atmosphereStrength = 1.0;
          } else if (uType < 3.5) {
            vec3 q = domainWarp(p * 3.7 + vec3(1.0, 2.0, 3.0), 0.55);
            float broad = fbm(q * 3.2);
            float detail = fbm(q * 17.0);
            float craters = craterField(p, 8.5, 3.1);
            float riftNoise = fbm(q * 4.5 + vec3(9.0, 1.0, 4.0));
            float rift = (1.0 - smoothstep(0.012, 0.055, abs(riftNoise - 0.51))) * smoothstep(0.25, 0.7, detail);
            base = mix(vec3(0.24, 0.055, 0.022), vec3(0.78, 0.31, 0.115), smoothstep(0.22, 0.78, broad));
            base *= 0.76 + detail * 0.42;
            base *= 1.0 - craters * 0.34;
            base += vec3(0.24, 0.10, 0.035) * smoothstep(0.58, 0.78, craters);
            base = mix(base, vec3(0.19, 0.065, 0.028), rift * 0.72);
            float polarNoise = fbm(q * 11.0);
            float ice = smoothstep(0.84, 0.94, abs(lat) + polarNoise * 0.08);
            base = mix(base, vec3(0.88, 0.91, 0.93), ice);
            specStrength = 0.025;
            atmosphereColor = vec3(0.92, 0.34, 0.12);
            atmosphereStrength = 0.24;
          } else if (uType < 4.5) {
            vec3 q = domainWarp(p * 3.0 + vec3(uTime * 0.0015, 0.0, 0.0), 0.72);
            float turbulence = fbm(vec3(q.x * 3.4, q.y * 8.5, q.z * 3.4));
            float warpedLat = lat + (turbulence - 0.5) * 0.055;
            float bands = sin(warpedLat * 43.0 + turbulence * 4.2);
            float fineBands = sin(warpedLat * 118.0 + turbulence * 8.0) * 0.5 + 0.5;
            base = mix(vec3(0.40, 0.235, 0.125), vec3(0.94, 0.80, 0.59), smoothstep(-0.86, 0.92, bands));
            base = mix(base, vec3(0.98, 0.90, 0.73), fineBands * 0.17);
            base = mix(base, vec3(0.72, 0.39, 0.22), smoothstep(0.62, 0.86, turbulence) * 0.34);
            float lonDiff = atan(sin(lon - 1.05), cos(lon - 1.05));
            vec2 spotUv = vec2(lonDiff * 1.65, (lat + 0.29) * 4.15);
            float spotNoise = fbm(q * 18.0);
            float spot = 1.0 - smoothstep(0.10, 0.27, length(spotUv) + (spotNoise - 0.5) * 0.09);
            float spiral = sin(atan(spotUv.y, spotUv.x) * 3.0 - length(spotUv) * 18.0) * 0.5 + 0.5;
            vec3 spotColor = mix(vec3(0.58, 0.16, 0.065), vec3(0.88, 0.39, 0.18), spiral * 0.55 + spotNoise * 0.25);
            base = mix(base, spotColor, spot * 0.92);
            float oval = (1.0 - smoothstep(0.02, 0.08, length(vec2(lonDiff * 2.4, (lat - 0.56) * 8.0))));
            base = mix(base, vec3(0.98, 0.93, 0.79), oval * 0.55);
            specStrength = 0.025;
            atmosphereColor = vec3(0.92, 0.72, 0.48);
            atmosphereStrength = 0.34;
            ambient = 0.07;
          } else if (uType < 5.5) {
            vec3 q = domainWarp(p * 2.8 + vec3(3.0, 0.0, 1.0), 0.48);
            float turbulence = fbm(vec3(q.x * 2.7, q.y * 11.0, q.z * 2.7));
            float warpedLat = lat + (turbulence - 0.5) * 0.032;
            float bands = sin(warpedLat * 48.0 + turbulence * 2.6);
            float fineBands = sin(warpedLat * 142.0 + turbulence * 5.0) * 0.5 + 0.5;
            base = mix(vec3(0.55, 0.43, 0.25), vec3(0.96, 0.88, 0.66), smoothstep(-0.72, 0.82, bands));
            base = mix(base, vec3(0.99, 0.95, 0.80), fineBands * 0.15);
            float polar = smoothstep(0.62, 0.94, abs(lat));
            base = mix(base, vec3(0.47, 0.43, 0.32), polar * 0.28);
            specStrength = 0.02;
            atmosphereColor = vec3(0.96, 0.83, 0.55);
            atmosphereStrength = 0.42;
            ambient = 0.075;
          } else if (uType < 6.5) {
            float n = fbm(p * 3.2 + vec3(2.0, 0.0, 0.0));
            float bands = sin(lat * 24.0 + n * 1.8) * 0.5 + 0.5;
            float hood = smoothstep(0.45, 0.95, lat);
            base = mix(vec3(0.22, 0.58, 0.65), vec3(0.56, 0.86, 0.88), n * 0.42 + bands * 0.18);
            base = mix(base, vec3(0.66, 0.91, 0.92), hood * 0.24);
            base += vec3(0.08, 0.16, 0.16) * smoothstep(0.68, 0.86, fbm(p * 14.0)) * 0.25;
            specStrength = 0.045;
            shininess = 54.0;
            atmosphereColor = vec3(0.34, 0.84, 0.91);
            atmosphereStrength = 0.58;
            ambient = 0.065;
          } else if (uType < 7.5) {
            vec3 q = domainWarp(p * 3.4 + vec3(5.0, 1.0, 0.0), 0.62);
            float n = fbm(q * 3.2);
            float bands = sin(lat * 26.0 + n * 2.6) * 0.5 + 0.5;
            base = mix(vec3(0.018, 0.055, 0.25), vec3(0.10, 0.27, 0.74), bands * 0.52 + n * 0.32);
            float lonDiff = atan(sin(lon + 1.75), cos(lon + 1.75));
            float storm = 1.0 - smoothstep(0.05, 0.22, length(vec2(lonDiff * 1.55, (lat - 0.24) * 4.1)));
            base = mix(base, vec3(0.012, 0.028, 0.13), storm * 0.82);
            float clouds = smoothstep(0.66, 0.82, fbm(q * 15.0 + vec3(0.0, uTime * 0.002, 0.0)));
            base = mix(base, vec3(0.78, 0.88, 1.0), clouds * 0.72);
            base += vec3(0.05, 0.12, 0.34) * smoothstep(0.58, 0.82, n) * 0.4;
            specStrength = 0.035;
            atmosphereColor = vec3(0.16, 0.32, 1.0);
            atmosphereStrength = 0.68;
            ambient = 0.055;
          } else {
            float n = fbm(p * 8.5 + vec3(1.0, 4.0, 2.0));
            float pores = craterField(p, 13.0, 7.3);
            base = mix(vec3(0.035, 0.043, 0.05), vec3(0.31, 0.35, 0.36), n);
            base *= 1.0 - pores * 0.45;
            base = mix(base, vec3(0.55, 0.78, 0.82), smoothstep(0.68, 0.84, n) * 0.55);
            specStrength = 0.16;
            shininess = 64.0;
            atmosphereColor = vec3(0.24, 0.78, 1.0);
            atmosphereStrength = 0.35;
          }

          vec3 N = normalize(vNormal);
          vec3 L = normalize(-vWorldPos);
          vec3 V = normalize(uCameraPos - vWorldPos);
          float ndl = max(dot(N, L), 0.0);
          float shadow = 1.0;
          if (uEclipse > 0.5) {
            for (int i = 0; i < 12; i++) {
              if (i >= uBodyCount || i == 0 || i == uBodyIndex) continue;
              vec3 toBody = uBodyPos[i] - vWorldPos;
              float along = dot(toBody, L);
              if (along > 0.0) {
                float distanceToRay = length(toBody - L * along);
                shadow = min(shadow, mix(0.06, 1.0, smoothstep(uBodyRadius[i] * 0.80, uBodyRadius[i] * 1.22, distanceToRay)));
              }
            }
          }

          if (uType > 4.5 && uType < 5.5) {
            vec3 ringNormal = normalize(uModel[1].xyz);
            float denom = dot(L, ringNormal);
            if (abs(denom) > 0.001) {
              float t = dot(uBodyCenter - vWorldPos, ringNormal) / denom;
              if (t > 0.0) {
                vec3 hit = vWorldPos + L * t;
                float rr = length(hit - uBodyCenter) / max(uBodyScale, 0.001);
                float band = smoothstep(1.22, 1.29, rr) * (1.0 - smoothstep(2.30, 2.38, rr));
                float cassini = smoothstep(0.0, 0.028, abs(rr - 1.98));
                shadow *= 1.0 - band * cassini * 0.42;
              }
            }
          }

          float wrapped = wrappedDiffuse(N, L, uType > 0.5 && uType < 7.5 ? 0.10 : 0.025);
          float cameraFill = max(dot(N, V), 0.0) * 0.055;
          float hemisphereFill = 0.028 * (0.5 + 0.5 * N.y);
          vec3 color = base * (ambient + wrapped * shadow * 1.52 + cameraFill + hemisphereFill);
          float spec = pow(max(dot(reflect(-L, N), V), 0.0), shininess) * specStrength * shadow;
          color += vec3(1.0, 0.95, 0.82) * spec;

          if (uType > 1.5 && uType < 2.5) {
            float night = 1.0 - smoothstep(-0.20, 0.20, ndl);
            float cities = smoothstep(0.66, 0.82, fbm3(p * 58.0)) * (1.0 - smoothstep(0.49, 0.56, earthContinents));
            cities *= 1.0 - smoothstep(0.50, 0.68, earthClouds);
            color += vec3(1.0, 0.43, 0.08) * cities * night * 1.35;
            float aurora = smoothstep(0.70, 0.92, abs(lat)) * smoothstep(0.54, 0.78, fbm3(p * 16.0 + vec3(uTime * 0.01, 0.0, 0.0)));
            color += mix(vec3(0.05, 0.65, 0.55), vec3(0.18, 0.28, 1.0), 0.5 + 0.5 * sin(lon * 4.0)) * aurora * night * 0.55;
          }

          if (uType > 7.5) {
            float active = pow(max(dot(N, L), 0.0), 7.0) * smoothstep(0.62, 0.82, fbm3(p * 22.0));
            color += vec3(0.18, 0.72, 1.0) * active * 0.85;
          }

          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.15);
          if (uAtmosphere > 0.5 && atmosphereStrength > 0.0) {
            float scattering = 0.16 + ndl * 0.84;
            color += atmosphereColor * fresnel * scattering * atmosphereStrength;
          } else {
            color += uBodyColor * fresnel * 0.045;
          }
          gl_FragColor = vec4(color, 1.0);
        }
      `,
  ATMOSPHERE_VERTEX: `
        attribute vec3 aPosition;
        attribute vec3 aNormal;
        uniform mat4 uModel;
        uniform mat4 uViewProj;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        void main() {
          vec4 world = uModel * vec4(aPosition, 1.0);
          vWorldPos = world.xyz;
          vNormal = normalize(mat3(uModel) * aNormal);
          gl_Position = uViewProj * world;
        }
      `,
  ATMOSPHERE_FRAGMENT: `
        precision highp float;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        uniform vec3 uCameraPos;
        uniform vec3 uBodyCenter;
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uType;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(uCameraPos - vWorldPos);
          vec3 L = normalize(-vWorldPos);
          float ndv = abs(dot(N, V));
          float ndl = dot(N, L);
          float fresnel = pow(1.0 - ndv, 2.35);
          float horizon = pow(1.0 - ndv, 5.0);
          float day = smoothstep(-0.32, 0.58, ndl);
          float forwardScatter = pow(max(dot(V, -L), 0.0), 7.0);
          float sunset = exp(-pow(ndl * 3.4, 2.0)) * horizon;
          vec3 color = uColor * (0.50 + day * 0.82);
          color += uColor * forwardScatter * 0.38;
          if (uType > 1.5 && uType < 2.5) {
            color = mix(color, vec3(1.0, 0.31, 0.075), sunset * 0.72);
          } else if (uType > 0.5 && uType < 1.5) {
            color = mix(color, vec3(1.0, 0.78, 0.36), sunset * 0.42);
          }
          float alpha = fresnel * (0.12 + day * 0.88) * uIntensity;
          alpha += horizon * forwardScatter * 0.10 * uIntensity;
          gl_FragColor = vec4(color, alpha);
        }
      `,
  RING_VERTEX: `
        attribute vec3 aPosition;
        uniform mat4 uModel;
        uniform mat4 uViewProj;
        varying vec3 vLocal;
        varying vec3 vWorldPos;
        void main() {
          vec4 world = uModel * vec4(aPosition, 1.0);
          vLocal = aPosition;
          vWorldPos = world.xyz;
          gl_Position = uViewProj * world;
        }
      `,
  RING_FRAGMENT: `
        precision highp float;
        varying vec3 vLocal;
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform vec3 uCameraPos;
        uniform vec3 uBodyCenter;
        uniform float uBodyRadius;
        uniform vec3 uRingNormal;
        ${NOISE_GLSL}

        float ringDensity(float r) {
          float cRing = smoothstep(1.25, 1.31, r) * (1.0 - smoothstep(1.49, 1.55, r));
          float bRing = smoothstep(1.53, 1.59, r) * (1.0 - smoothstep(1.91, 1.97, r));
          float aRing = smoothstep(2.01, 2.06, r) * (1.0 - smoothstep(2.30, 2.35, r));
          float cassini = 1.0 - smoothstep(0.012, 0.045, abs(r - 1.985));
          float encke = 1.0 - smoothstep(0.004, 0.016, abs(r - 2.225));
          float density = cRing * 0.30 + bRing * 0.92 + aRing * 0.70;
          float grain = noise3(vec3(r * 42.0, 1.0, 0.0));
          float fine = 0.70 + 0.30 * sin(r * 285.0 + grain * 5.0);
          float spiral = 0.86 + 0.14 * sin(r * 92.0 - uTime * 0.015);
          return density * cassini * encke * fine * spiral;
        }

        void main() {
          float r = length(vLocal.xz);
          float density = ringDensity(r);
          if (density < 0.008) discard;
          vec3 L = normalize(-vWorldPos);
          vec3 V = normalize(uCameraPos - vWorldPos);
          float grain = noise3(vec3(r * 18.0, 4.0, 1.0));
          vec3 color = mix(vec3(0.38, 0.33, 0.26), vec3(0.94, 0.87, 0.69), density * 0.72 + grain * 0.28);
          color = mix(color, vec3(0.72, 0.78, 0.82), smoothstep(1.52, 1.60, r) * 0.18);
          float light = 0.30 + 0.70 * abs(dot(normalize(uRingNormal), L));
          vec3 oc = vWorldPos - uBodyCenter;
          float b = dot(oc, L);
          float c = dot(oc, oc) - uBodyRadius * uBodyRadius;
          float h = b * b - c;
          float shadow = 1.0;
          if (h > 0.0) {
            float t = -b - sqrt(h);
            if (t > 0.0) shadow = 0.10;
          }
          float forward = pow(max(dot(V, -L), 0.0), 5.0);
          color *= light * shadow;
          color += vec3(0.96, 0.80, 0.52) * forward * 0.16;
          float alpha = density * (0.74 + forward * 0.20);
          gl_FragColor = vec4(color, alpha);
        }
      `,
  GLOW_VERTEX: `
        attribute vec3 aPosition;
        uniform vec3 uCenter;
        uniform vec3 uRight;
        uniform vec3 uUp;
        uniform float uSize;
        uniform mat4 uViewProj;
        varying vec2 vUv;
        void main() {
          vUv = aPosition.xy;
          vec3 world = uCenter + (uRight * aPosition.x + uUp * aPosition.y) * uSize;
          gl_Position = uViewProj * vec4(world, 1.0);
        }
      `,
  GLOW_FRAGMENT: `
        precision highp float;
        varying vec2 vUv;
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        uniform float uKind;
        uniform float uSeed;
        void main() {
          float d = length(vUv);
          if (d > 1.0) discard;
          float angle = atan(vUv.y, vUv.x);
          float halo = exp(-d * d * 4.2) * (1.0 - smoothstep(0.72, 1.0, d));
          float core = exp(-d * d * 30.0);
          float rays = 0.0;
          float flare = 0.0;
          if (uKind > 0.5 && uKind < 1.5) {
            float a = sin(angle * 19.0 + uTime * 0.055 + uSeed) * 0.55;
            float b = sin(angle * 31.0 - uTime * 0.035 + uSeed * 2.3) * 0.30;
            float c = sin(angle * 7.0 + uTime * 0.022) * 0.15;
            rays = pow(max(0.0, a + b + c), 5.0) * exp(-d * 3.8);
            rays *= smoothstep(0.05, 0.22, d);
          } else if (uKind > 1.5 && uKind < 2.5) {
            float horizontal = exp(-abs(vUv.y) * 95.0) * exp(-abs(vUv.x) * 2.8);
            float vertical = exp(-abs(vUv.x) * 120.0) * exp(-abs(vUv.y) * 5.5);
            flare = horizontal * 0.75 + vertical * 0.34;
          } else if (uKind > 2.5) {
            float spikes = pow(abs(cos(angle * 2.0)), 42.0) * exp(-d * 5.5);
            rays = spikes * 0.65;
          }
          float alpha = (halo * 0.58 + core * 0.82 + rays * 0.52 + flare) * uIntensity;
          vec3 color = uColor * (0.72 + core * 1.25 + rays * 0.35);
          gl_FragColor = vec4(color, alpha);
        }
      `,
  TAIL_VERTEX: `
        attribute vec3 aPosition;
        uniform vec3 uStart;
        uniform vec3 uEnd;
        uniform vec3 uRight;
        uniform float uWidth;
        uniform mat4 uViewProj;
        varying vec2 vUv;
        void main() {
          vUv = vec2(aPosition.x, aPosition.y);
          float t = aPosition.y;
          vec3 center = mix(uStart, uEnd, t);
          center += uRight * aPosition.x * uWidth * (1.0 - t * 0.68);
          gl_Position = uViewProj * vec4(center, 1.0);
        }
      `,
  TAIL_FRAGMENT: `
        precision highp float;
        varying vec2 vUv;
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uIntensity;
        uniform float uKind;
        ${NOISE_GLSL}
        void main() {
          float t = vUv.y;
          float edge = pow(max(0.0, 1.0 - abs(vUv.x)), 2.2);
          float fade = pow(1.0 - t, 1.55);
          float stream = fbm3(vec3(vUv.x * 5.0, t * 13.0 - uTime * 0.22, uKind * 4.0));
          float filaments = 0.62 + 0.38 * sin(vUv.x * 18.0 + stream * 7.0 + t * 8.0);
          float alpha = edge * fade * (0.30 + stream * 0.70) * filaments * uIntensity;
          vec3 color = mix(uColor, uColor * 0.42 + vec3(0.12, 0.16, 0.28), t * 0.55);
          gl_FragColor = vec4(color, alpha);
        }
      `,
  GALAXY_VERTEX: `
        attribute vec3 aPosition;
        uniform vec3 uCenter;
        uniform vec3 uRight;
        uniform vec3 uUp;
        uniform float uSize;
        uniform float uRoll;
        uniform float uFlatten;
        uniform mat4 uViewProj;
        varying vec2 vUv;
        void main() {
          vUv = aPosition.xy;
          vec2 plane = vec2(aPosition.x, aPosition.y * uFlatten);
          float c = cos(uRoll);
          float s = sin(uRoll);
          plane = mat2(c, -s, s, c) * plane;
          vec3 world = uCenter + (uRight * plane.x + uUp * plane.y) * uSize;
          gl_Position = uViewProj * vec4(world, 1.0);
        }
      `,
  GALAXY_FRAGMENT: `
        precision highp float;
        varying vec2 vUv;
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uKind;
        uniform float uSeed;
        uniform float uVariant;
        uniform float uFlatten;
        uniform float uOpacity;
        ${NOISE_GLSL}

        float hash21(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec2 p = vUv;
          float r = length(p);
          if (r > 1.0) discard;
          float n = fbm3(vec3(p * 4.2, uSeed + uTime * 0.002));
          float thickness = mix(0.42, 0.20, clamp(uFlatten, 0.0, 1.0));
          vec3 accum = vec3(0.0);
          float trans = 1.0;
          vec3 warm = vec3(1.0, 0.78, 0.48);
          vec3 blue = vec3(0.34, 0.58, 1.0);
          vec3 pink = vec3(1.0, 0.38, 0.52);

          if (uVariant > 1.5 && uVariant < 2.5) {
            for (int i = 0; i < 8; i++) {
              float fi = float(i);
              float z = (fi / 7.0 - 0.5) * thickness;
              vec2 q = p + vec2(z * 0.18, z * 0.72);
              float rr = length(q);
              float ringRadius = 0.56 + (n - 0.5) * 0.035;
              float ring = exp(-pow((rr - ringRadius) * 17.0, 2.0));
              float knots = smoothstep(0.52, 0.78, noise3(vec3(q * 30.0, uSeed + fi * 0.19)));
              float dust = smoothstep(0.58, 0.82, noise3(vec3(q * 15.0, uSeed + 7.0)));
              float density = ring * (0.28 + knots * 1.55) * exp(-z * z * 16.0);
              trans *= exp(-dust * density * 1.8);
              vec3 c = uColor * 0.72 + blue * knots * 1.45 + warm * 0.16;
              accum += trans * c * density * 0.24;
            }
            float core = exp(-r * 16.0);
            float bridge = exp(-abs(p.y) * 20.0) * exp(-abs(p.x) * 2.8);
            accum += warm * core * 1.8 + uColor * bridge * 0.22;
          } else if (uKind < 0.5) {
            float armCount = 2.0 + mod(floor(uSeed * 1.7), 3.0);
            for (int i = 0; i < 10; i++) {
              float fi = float(i);
              float z = (fi / 9.0 - 0.5) * thickness;
              vec2 q = p + vec2(z * 0.24, z * 0.68);
              float rr = length(q);
              float angle = atan(q.y, q.x);
              float turbulence = noise3(vec3(q * 6.5, uSeed + fi * 0.13));
              float phase = angle * armCount - log(rr + 0.055) * 7.8 + turbulence * 4.6 + uSeed;
              float arms = pow(0.5 + 0.5 * sin(phase), 5.0);
              float disk = exp(-rr * 2.65) * smoothstep(0.025, 0.13, rr);
              float density = disk * (0.10 + arms * 1.35) * exp(-z * z * 22.0);
              float dust = smoothstep(0.50, 0.76, noise3(vec3(q * 15.5, uSeed + 11.0 + fi * 0.08)));
              float clusters = smoothstep(0.67, 0.84, noise3(vec3(q * 34.0, uSeed + 19.0))) * arms;
              trans *= exp(-dust * density * 3.4);
              vec3 armColor = mix(uColor, blue, smoothstep(0.10, 0.68, rr));
              vec3 c = armColor * (0.30 + arms * 1.05);
              c += warm * exp(-rr * 11.0) * 1.55;
              c += pink * clusters * 1.25 + vec3(0.92, 0.96, 1.0) * clusters * 0.55;
              accum += trans * c * density * 0.21;
            }
            float core = exp(-r * 14.0);
            float bulge = exp(-r * 5.0);
            accum += warm * (core * 1.75 + bulge * 0.24);
            if (uVariant > 0.5 && uVariant < 1.5) {
              float eyeLane = exp(-abs(p.y + 0.055 + (n - 0.5) * 0.045) * 22.0) * exp(-abs(p.x) * 1.8);
              accum *= 1.0 - eyeLane * 0.86;
            }
          } else if (uKind < 1.5) {
            for (int i = 0; i < 9; i++) {
              float fi = float(i);
              float z = (fi / 8.0 - 0.5) * thickness * 1.25;
              vec2 q = p + vec2(z * 0.32, z);
              float rr = length(q * vec2(1.0, 1.18));
              float cloud = noise3(vec3(q * 8.5, uSeed + fi * 0.17));
              float density = exp(-rr * 3.7) * (0.48 + cloud * 0.92) * exp(-z * z * 7.0);
              float dust = smoothstep(0.62, 0.84, noise3(vec3(q * 13.0, uSeed + 4.0)));
              trans *= exp(-dust * density * 1.4);
              vec3 c = uColor * (0.72 + cloud * 0.55) + warm * exp(-rr * 9.0) * 1.1;
              accum += trans * c * density * 0.19;
            }
            float core = exp(-r * 11.0);
            accum += warm * core * 1.45;
            if (uVariant > 2.5) {
              float lane = exp(-abs(p.y + 0.07 + n * 0.04) * 26.0) * exp(-abs(p.x) * 1.25);
              accum *= 1.0 - lane * 0.90;
            }
          } else {
            for (int i = 0; i < 8; i++) {
              float fi = float(i);
              float z = (fi / 7.0 - 0.5) * thickness;
              vec2 q = p + vec2(z * 0.45, z * 0.9);
              float cloud = fbm3(vec3(q * 5.8, uSeed + fi * 0.15));
              float density = smoothstep(0.36, 0.70, cloud) * exp(-r * 1.55) * exp(-z * z * 5.5);
              trans *= exp(-density * 0.32);
              vec3 c = mix(uColor * 0.62, blue * 1.25, cloud);
              c += pink * smoothstep(0.66, 0.82, cloud) * 0.85;
              accum += trans * c * density * 0.30;
            }
            float bar = exp(-abs(p.y) * 11.0) * exp(-abs(p.x) * 2.6);
            float knots = smoothstep(0.58, 0.78, n) * exp(-r * 1.8);
            accum += mix(uColor, blue, 0.38) * bar * 0.55 + pink * knots * 0.42;
          }

          vec2 starCell = floor(p * 360.0 + uSeed * 17.0);
          float starHash = hash21(starCell);
          float star = smoothstep(0.9965, 1.0, starHash) * (1.0 - smoothstep(0.72, 1.0, r));
          accum += mix(warm, blue, hash21(starCell + 9.0)) * star * 1.8;
          float alpha = clamp((1.0 - trans) * 0.88 + dot(accum, vec3(0.299, 0.587, 0.114)) * 0.16, 0.0, 1.0);
          alpha *= 1.0 - smoothstep(0.82, 1.0, r);
          gl_FragColor = vec4(accum, alpha * uOpacity);
        }
      `,
  GALAXY_PARTICLE_VERTEX: `
        attribute vec3 aPosition;
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aBrightness;
        uniform mat4 uModel;
        uniform mat4 uViewProj;
        uniform float uPixelRatio;
        uniform float uPointScale;
        uniform float uTime;
        varying vec3 vColor;
        varying float vBrightness;
        void main() {
          vec4 world = uModel * vec4(aPosition, 1.0);
          vec4 clip = uViewProj * world;
          gl_Position = clip;
          float twinkle = 0.94 + 0.06 * sin(uTime * 0.7 + aPosition.x * 31.0 + aPosition.z * 17.0);
          vColor = aColor;
          vBrightness = aBrightness * twinkle;
          gl_PointSize = clamp(aSize * uPixelRatio * uPointScale / max(1.0, clip.w), 0.75, 9.0);
        }
      `,
  GALAXY_PARTICLE_FRAGMENT: `
        precision highp float;
        varying vec3 vColor;
        varying float vBrightness;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          float core = exp(-d * d * 34.0);
          float halo = exp(-d * d * 9.0) * 0.32;
          float alpha = (core + halo) * vBrightness;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
  STAR_VERTEX: `
        attribute vec3 aPosition;
        attribute float aBrightness;
        attribute float aSize;
        attribute float aTint;
        uniform mat4 uViewProj;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vBrightness;
        varying float vTint;
        void main() {
          vec4 clip = uViewProj * vec4(aPosition, 1.0);
          gl_Position = clip;
          float twinkle = 0.86 + 0.14 * sin(uTime * 0.65 + aPosition.x * 0.07 + aPosition.y * 0.05);
          vBrightness = aBrightness * twinkle;
          vTint = aTint;
          gl_PointSize = aSize * uPixelRatio * (0.75 + clip.w * 0.0008);
        }
      `,
  STAR_FRAGMENT: `
        precision highp float;
        varying float vBrightness;
        varying float vTint;
        uniform vec3 uColor;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          float core = exp(-d * d * 95.0);
          float halo = exp(-d * d * 15.0) * 0.42;
          float spikes = (exp(-abs(p.x) * 70.0) + exp(-abs(p.y) * 70.0)) * exp(-d * 8.0) * 0.20;
          float alpha = (core + halo + spikes) * vBrightness;
          vec3 temperature = mix(vec3(1.0, 0.74, 0.48), vec3(0.66, 0.80, 1.0), smoothstep(0.05, 0.95, vTint));
          temperature = mix(temperature, uColor, 0.28);
          gl_FragColor = vec4(mix(temperature, vec3(1.0), core * 0.76), alpha);
        }
      `,
  LINE_VERTEX: `
        attribute vec3 aPosition;
        uniform mat4 uViewProj;
        void main() {
          gl_Position = uViewProj * vec4(aPosition, 1.0);
        }
      `,
  LINE_FRAGMENT: `
        precision highp float;
        uniform vec4 uColor;
        void main() {
          gl_FragColor = uColor;
        }
      `,
  FULLSCREEN_VERTEX: `
        attribute vec3 aPosition;
        varying vec2 vUv;
        void main() {
          vUv = aPosition.xy * 0.5 + 0.5;
          gl_Position = vec4(aPosition, 1.0);
        }
      `,
  BACKGROUND_FRAGMENT: `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform vec2 uOffset;
        uniform sampler2D uBackground;
        uniform float uHasBackground;
        ${NOISE_GLSL}
        void main() {
          vec2 uv = vUv + uOffset;
          float n = fbm3(vec3(uv * 3.2, uTime * 0.003));
          float n2 = fbm3(vec3(uv * 7.0 + 4.0, 1.0));
          vec3 color = vec3(0.00025, 0.00025, 0.00030);
          color += vec3(0.006, 0.006, 0.0065) * pow(n, 2.4);
          color += vec3(0.010, 0.008, 0.006) * pow(n2, 3.0);
          if (uHasBackground > 0.5) {
            vec3 image = texture2D(uBackground, uv).rgb;
            float luminance = dot(image, vec3(0.299, 0.587, 0.114));
            color += vec3(0.030, 0.029, 0.027) * luminance * (0.45 + n2 * 0.55);
          }
          float vignette = 1.0 - smoothstep(0.18, 0.92, length(vUv - 0.5));
          color *= 0.42 + vignette * 0.58;
          gl_FragColor = vec4(color, 1.0);
        }
      `,
  POST_FRAGMENT: `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uScene;
        uniform sampler2D uBloomA;
        uniform sampler2D uBloomB;
        uniform sampler2D uBloomC;
        uniform vec2 uDirection;
        uniform float uBloomStrength;
        uniform float uExposure;
        uniform float uTime;
        uniform int uMode;

        float grainHash(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
          if (uMode == 0) {
            vec2 o = uDirection;
            vec3 color = texture2D(uScene, vUv).rgb * 0.40;
            color += texture2D(uScene, vUv + vec2(o.x, o.y)).rgb * 0.15;
            color += texture2D(uScene, vUv - vec2(o.x, o.y)).rgb * 0.15;
            color += texture2D(uScene, vUv + vec2(-o.y, o.x)).rgb * 0.15;
            color += texture2D(uScene, vUv + vec2(o.y, -o.x)).rgb * 0.15;
            float luminance = max(max(color.r, color.g), color.b);
            float knee = smoothstep(0.46, 1.08, luminance);
            gl_FragColor = vec4(color * knee, 1.0);
          } else if (uMode == 1) {
            vec3 color = texture2D(uScene, vUv).rgb * 0.227027;
            color += texture2D(uScene, vUv + uDirection * 1.384615).rgb * 0.316216;
            color += texture2D(uScene, vUv - uDirection * 1.384615).rgb * 0.316216;
            color += texture2D(uScene, vUv + uDirection * 3.230769).rgb * 0.070270;
            color += texture2D(uScene, vUv - uDirection * 3.230769).rgb * 0.070270;
            gl_FragColor = vec4(color, 1.0);
          } else {
            vec2 centered = vUv - 0.5;
            vec2 aberration = centered * 0.0014;
            vec3 scene;
            scene.r = texture2D(uScene, vUv + aberration).r;
            scene.g = texture2D(uScene, vUv).g;
            scene.b = texture2D(uScene, vUv - aberration).b;
            vec3 bloom = texture2D(uBloomA, vUv).rgb * 0.52;
            bloom += texture2D(uBloomB, vUv).rgb * 0.31;
            bloom += texture2D(uBloomC, vUv).rgb * 0.17;
            vec3 color = (scene + bloom * uBloomStrength) * uExposure;
            color = (color * (2.51 * color + vec3(0.03))) / (color * (2.43 * color + vec3(0.59)) + vec3(0.14));
            color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
            float vignette = 1.0 - smoothstep(0.28, 0.82, length(centered));
            color *= 0.88 + vignette * 0.12;
            float grain = grainHash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 91.7) - 0.5;
            color += grain * 0.012;
            gl_FragColor = vec4(color, 1.0);
          }
        }
      `,

};
