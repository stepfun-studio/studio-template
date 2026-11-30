/** Reusable WebGL math, shader, buffer, and geometry helpers. */
(function () {
  "use strict";

  const TAU = Math.PI * 2;

      function mat4Identity() {
        return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
      }

      function mat4Multiply(a, b) {
        const out = new Float32Array(16);
        for (let col = 0; col < 4; col += 1) {
          for (let row = 0; row < 4; row += 1) {
            out[col * 4 + row] =
              a[row] * b[col * 4] +
              a[4 + row] * b[col * 4 + 1] +
              a[8 + row] * b[col * 4 + 2] +
              a[12 + row] * b[col * 4 + 3];
          }
        }
        return out;
      }

      function mat4Perspective(fovy, aspect, near, far) {
        const f = 1 / Math.tan(fovy / 2);
        const nf = 1 / (near - far);
        return new Float32Array([
          f / aspect, 0, 0, 0,
          0, f, 0, 0,
          0, 0, (far + near) * nf, -1,
          0, 0, 2 * far * near * nf, 0
        ]);
      }

      function mat4LookAt(eye, target, up) {
        let zx = eye[0] - target[0];
        let zy = eye[1] - target[1];
        let zz = eye[2] - target[2];
        let length = Math.hypot(zx, zy, zz) || 1;
        zx /= length; zy /= length; zz /= length;
        let xx = up[1] * zz - up[2] * zy;
        let xy = up[2] * zx - up[0] * zz;
        let xz = up[0] * zy - up[1] * zx;
        length = Math.hypot(xx, xy, xz) || 1;
        xx /= length; xy /= length; xz /= length;
        const yx = zy * xz - zz * xy;
        const yy = zz * xx - zx * xz;
        const yz = zx * xy - zy * xx;
        return new Float32Array([
          xx, yx, zx, 0,
          xy, yy, zy, 0,
          xz, yz, zz, 0,
          -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
          -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
          -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
          1
        ]);
      }

      function mat4Translation(x, y, z) {
        const out = mat4Identity();
        out[12] = x; out[13] = y; out[14] = z;
        return out;
      }

      function mat4Scale(x, y, z) {
        const out = mat4Identity();
        out[0] = x; out[5] = y; out[10] = z;
        return out;
      }

      function mat4RotateX(angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]);
      }

      function mat4RotateY(angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
      }

      function mat4RotateZ(angle) {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]);
      }

      function compileShader(gl, type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          const message = gl.getShaderInfoLog(shader);
          gl.deleteShader(shader);
          throw new Error("Shader compile error: " + message);
        }
        return shader;
      }

      function createProgram(gl, vertexSource, fragmentSource) {
        const program = gl.createProgram();
        const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
        const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          const message = gl.getProgramInfoLog(program);
          gl.deleteProgram(program);
          throw new Error("Program link error: " + message);
        }
        return program;
      }

      function createBuffer(gl, data, target) {
        const buffer = gl.createBuffer();
        gl.bindBuffer(target || gl.ARRAY_BUFFER, buffer);
        gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        return buffer;
      }

      function createSphere(gl, latitudeBands, longitudeBands) {
        const positions = [];
        const normals = [];
        const indices = [];
        for (let lat = 0; lat <= latitudeBands; lat += 1) {
          const theta = lat * Math.PI / latitudeBands;
          const sinTheta = Math.sin(theta);
          const cosTheta = Math.cos(theta);
          for (let lon = 0; lon <= longitudeBands; lon += 1) {
            const phi = lon * TAU / longitudeBands;
            const x = Math.cos(phi) * sinTheta;
            const y = cosTheta;
            const z = Math.sin(phi) * sinTheta;
            positions.push(x, y, z);
            normals.push(x, y, z);
          }
        }
        for (let lat = 0; lat < latitudeBands; lat += 1) {
          for (let lon = 0; lon < longitudeBands; lon += 1) {
            const first = lat * (longitudeBands + 1) + lon;
            const second = first + longitudeBands + 1;
            indices.push(first, first + 1, second, second, first + 1, second + 1);
          }
        }
        return {
          position: createBuffer(gl, new Float32Array(positions)),
          normal: createBuffer(gl, new Float32Array(normals)),
          index: createBuffer(gl, new Uint16Array(indices), gl.ELEMENT_ARRAY_BUFFER),
          count: indices.length
        };
      }

      function createRing(gl, segments) {
        const positions = [];
        const indices = [];
        const inner = 1.25;
        const outer = 2.35;
        for (let i = 0; i <= segments; i += 1) {
          const angle = i / segments * TAU;
          const c = Math.cos(angle);
          const s = Math.sin(angle);
          positions.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
          if (i < segments) {
            const base = i * 2;
            indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
          }
        }
        return {
          position: createBuffer(gl, new Float32Array(positions)),
          index: createBuffer(gl, new Uint16Array(indices), gl.ELEMENT_ARRAY_BUFFER),
          count: indices.length
        };
      }

      function createQuad(gl) {
        return {
          position: createBuffer(gl, new Float32Array([-1,-1,0, 1,-1,0, -1,1,0, -1,1,0, 1,-1,0, 1,1,0])),
          count: 6
        };
      }

  window.WebGLUtils = {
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

  };
})();
