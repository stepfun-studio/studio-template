import * as THREE from 'three';

function randomGenerator(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  draw(context, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

export function makeWoodTexture(base = '#b98256', dark = '#805235', seed = 4) {
  return canvasTexture(1024, (context, size) => {
    const random = randomGenerator(seed);
    context.fillStyle = base;
    context.fillRect(0, 0, size, size);
    const plankHeight = size / 8;
    for (let row = 0; row < 8; row += 1) {
      const y = row * plankHeight;
      const lightness = Math.floor(random() * 16) - 8;
      context.fillStyle = `rgba(${120 + lightness}, ${78 + lightness}, ${45 + lightness}, 0.16)`;
      context.fillRect(0, y, size, plankHeight);
      context.strokeStyle = 'rgba(65, 38, 22, 0.34)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(size, y);
      context.stroke();
      const seam = ((row % 3) + 1) * size / 4;
      context.beginPath();
      context.moveTo(seam, y);
      context.lineTo(seam, y + plankHeight);
      context.stroke();
      for (let line = 0; line < 34; line += 1) {
        const gy = y + random() * plankHeight;
        context.strokeStyle = `rgba(74, 43, 25, ${0.035 + random() * 0.08})`;
        context.lineWidth = 0.6 + random() * 1.4;
        context.beginPath();
        context.moveTo(0, gy);
        for (let x = 0; x <= size; x += 32) {
          context.lineTo(x, gy + Math.sin(x * 0.012 + random() * 4) * (1 + random() * 2));
        }
        context.stroke();
      }
    }
  }, 2.2, 2.2);
}

export function makePlasterTexture() {
  return canvasTexture(512, (context, size) => {
    const random = randomGenerator(82);
    context.fillStyle = '#c98f7e';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 15000; i += 1) {
      const light = random() > 0.52;
      context.fillStyle = light ? 'rgba(255, 224, 205, 0.055)' : 'rgba(92, 48, 40, 0.045)';
      const radius = random() * 2.2 + 0.3;
      context.fillRect(random() * size, random() * size, radius, radius);
    }
    for (let i = 0; i < 28; i += 1) {
      const x = random() * size;
      const gradient = context.createLinearGradient(x, 0, x + 18, 0);
      gradient.addColorStop(0, 'rgba(255,255,255,0)');
      gradient.addColorStop(0.5, 'rgba(255,236,220,0.025)');
      gradient.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = gradient;
      context.fillRect(x, 0, 18, size);
    }
  }, 2, 1);
}

export function makeRugTexture(baseColor = '#c8ad7c') {
  return canvasTexture(512, (context, size) => {
    const random = randomGenerator(19);
    context.fillStyle = baseColor;
    context.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      context.strokeStyle = y % 9 === 0 ? 'rgba(91,66,39,0.16)' : 'rgba(255,240,203,0.16)';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(size, y);
      context.stroke();
    }
    for (let x = 0; x < size; x += 4) {
      context.strokeStyle = 'rgba(104,76,43,0.08)';
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, size);
      context.stroke();
    }
    context.strokeStyle = 'rgba(112,77,43,0.34)';
    context.lineWidth = 8;
    context.strokeRect(22, 22, size - 44, size - 44);
    context.strokeStyle = 'rgba(245,224,181,0.5)';
    context.lineWidth = 3;
    context.strokeRect(34, 34, size - 68, size - 68);
    for (let i = 0; i < 900; i += 1) {
      context.fillStyle = `rgba(80,55,32,${random() * 0.08})`;
      context.fillRect(random() * size, random() * size, 1 + random() * 3, 1);
    }
  });
}

export function makeFabricTexture(color = '#58738c', stripe = '#d9d2b9') {
  return canvasTexture(256, (context, size) => {
    context.fillStyle = color;
    context.fillRect(0, 0, size, size);
    context.fillStyle = stripe;
    context.globalAlpha = 0.72;
    for (let x = 18; x < size; x += 58) context.fillRect(x, 0, 12, size);
    context.globalAlpha = 0.12;
    context.fillStyle = '#ffffff';
    for (let y = 0; y < size; y += 3) context.fillRect(0, y, size, 1);
    context.globalAlpha = 1;
  }, 1, 1);
}

export function makeCurtainTexture() {
  return canvasTexture(256, (context, size) => {
    context.fillStyle = '#fffaf0';
    context.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 4) {
      context.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(188,178,160,0.16)';
      context.fillRect(x, 0, 2, size);
    }
    for (let y = 0; y < size; y += 4) {
      context.fillStyle = 'rgba(160,150,135,0.045)';
      context.fillRect(0, y, size, 1);
    }
  }, 2, 2);
}

export function makePaintingTexture() {
  return canvasTexture(512, (context, size) => {
    const random = randomGenerator(31);
    context.fillStyle = '#eee5cf';
    context.fillRect(0, 0, size, size);
    const wash = context.createRadialGradient(250, 220, 20, 250, 220, 310);
    wash.addColorStop(0, 'rgba(255,255,255,0.5)');
    wash.addColorStop(1, 'rgba(176,154,120,0.16)');
    context.fillStyle = wash;
    context.fillRect(0, 0, size, size);
    context.strokeStyle = '#6f845c';
    context.lineWidth = 7;
    for (let stem = 0; stem < 5; stem += 1) {
      const x = 150 + stem * 48;
      context.beginPath();
      context.moveTo(x, 450);
      context.quadraticCurveTo(x - 30 + random() * 60, 280, x + random() * 30, 150 + random() * 70);
      context.stroke();
      context.fillStyle = '#788e65';
      for (let leaf = 0; leaf < 3; leaf += 1) {
        context.beginPath();
        context.ellipse(x - 22 + leaf * 18, 350 - leaf * 58, 28, 12, -0.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    const colors = ['#a990b7', '#b7a1c5', '#8e7fa8', '#c1accb'];
    for (let cluster = 0; cluster < 5; cluster += 1) {
      const cx = 150 + cluster * 48;
      const cy = 175 + random() * 65;
      for (let petal = 0; petal < 16; petal += 1) {
        context.fillStyle = colors[Math.floor(random() * colors.length)];
        context.beginPath();
        context.arc(cx + (random() - 0.5) * 75, cy + (random() - 0.5) * 55, 10 + random() * 10, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.strokeStyle = 'rgba(112,91,64,0.35)';
    context.lineWidth = 18;
    context.strokeRect(9, 9, size - 18, size - 18);
  });
}

export function makeShadowTexture() {
  return canvasTexture(128, (context, size) => {
    const gradient = context.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(42,25,16,0.5)');
    gradient.addColorStop(0.55, 'rgba(42,25,16,0.22)');
    gradient.addColorStop(1, 'rgba(42,25,16,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
}

export function makeBeamTexture() {
  return canvasTexture(128, (context, size) => {
    const horizontal = context.createLinearGradient(0, 0, size, 0);
    horizontal.addColorStop(0, 'rgba(255,255,255,0)');
    horizontal.addColorStop(0.28, 'rgba(255,255,255,0.45)');
    horizontal.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    horizontal.addColorStop(0.72, 'rgba(255,255,255,0.45)');
    horizontal.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = horizontal;
    context.fillRect(0, 0, size, size);
    context.globalCompositeOperation = 'destination-in';
    const vertical = context.createLinearGradient(0, 0, 0, size);
    vertical.addColorStop(0, 'rgba(255,255,255,0.9)');
    vertical.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    vertical.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = vertical;
    context.fillRect(0, 0, size, size);
  });
}

export function makeSunPatchTexture() {
  return canvasTexture(256, (context, size) => {
    context.fillStyle = '#000000';
    context.fillRect(0, 0, size, size);
    const gap = 10;
    const paneWidth = (size - gap * 3) / 2;
    const paneHeight = (size - gap * 3) / 2;
    for (let row = 0; row < 2; row += 1) {
      for (let column = 0; column < 2; column += 1) {
        const x = gap + column * (paneWidth + gap);
        const y = gap + row * (paneHeight + gap);
        const gradient = context.createLinearGradient(x, y, x + paneWidth, y + paneHeight);
        gradient.addColorStop(0, 'rgba(255,249,226,0.96)');
        gradient.addColorStop(0.55, 'rgba(255,241,204,0.82)');
        gradient.addColorStop(1, 'rgba(255,225,171,0.66)');
        context.fillStyle = gradient;
        context.fillRect(x, y, paneWidth, paneHeight);
      }
    }
  });
}
