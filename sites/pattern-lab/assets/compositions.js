/* Composition algorithms and hierarchy layers. */
(function () {
  'use strict';
  const root = window.PatternLab = window.PatternLab || {};
  const { clamp, fmt, repeat, linePath, shapePath, polarPoint, polarXY } = root.utils;
  const {
    BUILDERS, motifUnit, cloudMotif, continuousMeanderD, wanziMotifD,
    waveRingD, ruyiMotif
  } = root.motifs;
      function placeUnit(type, p, x, y, scale, rotation = 0, mirror = 1, opacity = 1, filled = true) {
        return `<g transform="translate(${fmt(x)} ${fmt(y)}) rotate(${fmt(rotation)}) scale(${fmt(mirror * scale)} ${fmt(scale)})" opacity="${fmt(opacity)}">${motifUnit(type, p, filled)}</g>`;
      }
      function fitShapeMarkup(shape, margin, p) {
        const r = 300 - margin * 2.2;
        if (shape === 'square') return { clip: `<rect x="${fmt(-r)}" y="${fmt(-r)}" width="${fmt(r*2)}" height="${fmt(r*2)}" rx="16"/>`, outline: `<rect x="${fmt(-r)}" y="${fmt(-r)}" width="${fmt(r*2)}" height="${fmt(r*2)}" rx="16" fill="none" stroke="${p.ink}" stroke-width="2"/>` };
        if (shape === 'diamond') return { clip: `<path d="M0 ${fmt(-r)}L${fmt(r)} 0L0 ${fmt(r)}L${fmt(-r)} 0Z"/>`, outline: `<path d="M0 ${fmt(-r)}L${fmt(r)} 0L0 ${fmt(r)}L${fmt(-r)} 0Z" fill="none" stroke="${p.ink}" stroke-width="2"/>` };
        if (shape === 'fan') return { clip: `<path d="M0 ${fmt(r*.82)}L${fmt(-r)} ${fmt(-r*.48)}A${fmt(r*1.18)} ${fmt(r*1.18)} 0 0 1 ${fmt(r)} ${fmt(-r*.48)}Z"/>`, outline: `<path d="M0 ${fmt(r*.82)}L${fmt(-r)} ${fmt(-r*.48)}A${fmt(r*1.18)} ${fmt(r*1.18)} 0 0 1 ${fmt(r)} ${fmt(-r*.48)}Z" fill="none" stroke="${p.ink}" stroke-width="2"/>` };
        return { clip: `<circle r="${fmt(r)}"/>`, outline: `<circle r="${fmt(r)}" fill="none" stroke="${p.ink}" stroke-width="2"/>` };
      }
      function symmetryComposition(type, s, p) {
        const n = clamp(Math.round(s.count), 6, 18), sp = .88 + s.spacing / 100 * .12;
        const guides = linePath('M0 -282V282', p.soft, .9, 'stroke-dasharray="3 8" opacity=".55"') + linePath('M-292 0H292', p.soft, .9, 'stroke-dasharray="3 8" opacity=".4"');
        let motifs = placeUnit(type, p, 0, 0, 1.08 * sp, 0, 1, 1, true);
        for (let i = 0; i < n; i += 1) {
          const t = n === 1 ? .5 : i / (n - 1), y = (-235 + 470 * t) * sp;
          const x = (78 + 92 * Math.sin(Math.PI * t)) * sp, sc = (.48 + .22 * Math.sin(Math.PI * t)) * sp;
          const rot = 13 * Math.cos(t * Math.PI * 2);
          motifs += placeUnit(type, p, -x, y, sc, rot, -1, .94, true);
          motifs += placeUnit(type, p, x, y, sc, -rot, 1, .94, true);
        }
        return [`<g>${guides}</g>`, `<g>${motifs}</g>`];
      }
      function continuousComposition(type, s, p) {
        const cols = clamp(Math.round(s.count), 6, 20), rows = clamp(Math.round(2 + s.complexity / 4), 2, 4);
        const sp = .88 + s.spacing / 100 * .12, cellW = 560 / cols * sp, cellH = 380 / rows * sp;
        let stems = '', motifs = '';
        for (let r = 0; r < rows; r += 1) {
          const y = -190 + (r + .5) * 380 / rows;
          stems += linePath(`M-300 ${fmt(y)} C-120 ${fmt(y-18)} 120 ${fmt(y+18)} 300 ${fmt(y)}`, p.soft, 1.05, 'opacity=".62"');
          for (let c = 0; c < cols; c += 1) {
            const x = -280 + (c + .5) * 560 / cols, sc = Math.min(cellW, cellH) / 96;
            const rot = (r % 2 ? 180 : 0) + (c % 2 ? 4 : -4);
            motifs += placeUnit(type, p, x, y, sc, rot, (c + r) % 2 ? -1 : 1, 1, true);
          }
        }
        return [`<g>${stems}</g>`, `<g>${motifs}</g>`];
      }
      function radialComposition(type, s, p) {
        const layers = BUILDERS[type](s, p), rings = clamp(Math.round(s.rings), 1, 5);
        const accents = Array.from({ length: rings }, (_, i) => `<circle r="${fmt(36 + i * 18)}" fill="none" stroke="${i % 2 ? p.accent : p.soft}" stroke-width=".8" stroke-dasharray="2 7" opacity=".42"/>`).join('');
        layers.unshift(`<g>${accents}</g>`);
        return layers;
      }
      function fitComposition(type, s, p) {
        const shape = fitShapeMarkup(s.fitShape, s.fitMargin, p), rings = clamp(Math.round(s.rings), 1, 5);
        let motifs = placeUnit(type, p, 0, 0, .72, 0, 1, 1, true);
        for (let r = 0; r < rings; r += 1) {
          const radius = 48 + r * (205 / rings), count = Math.max(6, Math.round(s.count * (1 - r * .09)));
          const sc = Math.min(.52, 2 * Math.PI * radius / count / 105);
          for (let i = 0; i < count; i += 1) {
            const angle = i * 360 / count + r * 11, point = polarPoint(radius, angle);
            motifs += placeUnit(type, p, point.x, point.y, sc, angle + 90, i % 2 ? -1 : 1, .92, true);
          }
        }
        return [`<defs><clipPath id="fitClip">${shape.clip}</clipPath></defs><g clip-path="url(#fitClip)">${motifs}</g>`, `<g>${shape.outline}</g>`];
      }
      function freeComposition(type, s, p) {
        const count = clamp(Math.round(s.count), 6, 20), bands = 3, per = Math.ceil(count / bands), sp = .88 + s.spacing / 100 * .12;
        let stems = '', motifs = '', index = 0;
        for (let band = 0; band < bands; band += 1) {
          const y0 = (band - 1) * 126 * sp;
          stems += linePath(`M-285 ${fmt(y0)} C-150 ${fmt(y0-70)} -40 ${fmt(y0+70)} 70 ${fmt(y0)} S210 ${fmt(y0-55)} 285 ${fmt(y0+10)}`, band % 2 ? p.accent : p.soft, 1.25, 'opacity=".68"');
          for (let j = 0; j < per && index < count; j += 1, index += 1) {
            const t = per === 1 ? .5 : j / (per - 1), x = (-260 + 520 * t) * sp;
            const y = y0 + Math.sin(t * Math.PI * 2 + band * .9) * 38 * sp;
            const rot = Math.cos(t * Math.PI * 2 + band * .9) * 18, sc = (.46 + .16 * Math.sin(t * Math.PI + band)) * sp;
            motifs += placeUnit(type, p, x, y, sc, rot, index % 2 ? -1 : 1, .96, true);
          }
        }
        return [`<g>${stems}</g>`, `<g>${motifs}</g>`];
      }
      function overlapComposition(type, s, p) {
        const layers = clamp(Math.round(s.overlapLayers), 2, 6), strength = s.overlap / 100;
        let motifs = '';
        for (let i = 0; i < layers; i += 1) {
          const sc = 2.15 - i * .22, x = (i - (layers - 1) / 2) * 60 * strength;
          const y = Math.sin(i * 1.8) * 40 * strength, rot = (i % 2 ? -1 : 1) * (i * 10 + strength * 24);
          motifs += placeUnit(type, p, x, y, sc, rot, i % 2 ? -1 : 1, .2 + i * .13, i % 2 === 0);
        }
        motifs += placeUnit(type, p, 0, 0, 1.25, 0, 1, 1, true);
        return [`<g>${motifs}</g>`, `<g><circle r="${fmt(255 + strength * 28)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 9" opacity=".55"/><circle r="${fmt(272 + strength * 18)}" fill="none" stroke="${p.accent}" stroke-width=".8" opacity=".35"/></g>`];
      }
      function densityComposition(type, s, p) {
        const rows = 5, contrast = s.contrast / 100, sp = .88 + s.spacing / 100 * .12;
        let dots = '', motifs = '';
        for (let r = 0; r < rows; r += 1) {
          const t = r / (rows - 1), edge = Math.abs(t - .5) * 2;
          const rowCount = Math.max(3, Math.round(s.count * (1 - contrast * .72 * edge))), y = (-200 + r * 100) * sp;
          for (let c = 0; c < rowCount; c += 1) {
            const x = (-250 + (c + .5) * 500 / rowCount) * sp, sc = (.3 + .34 * (1 - edge)) * sp;
            motifs += placeUnit(type, p, x, y, sc, (c % 2 ? 5 : -5), (c + r) % 2 ? -1 : 1, .78 + (1 - edge) * .22, true);
          }
          if (edge > .35) dots += repeat(Math.round(6 + edge * 8), i => `<circle cx="${fmt(-270 + i * 540 / Math.round(6 + edge * 8))}" cy="${fmt(y + (r % 2 ? 24 : -24))}" r="1.5" fill="${i % 2 ? p.accent : p.soft}" opacity=".65"/>`);
        }
        return [`<g>${dots}</g>`, `<g>${motifs}</g>`];
      }
      function gradientComposition(type, s, p) {
        const cols = clamp(Math.round(s.count), 6, 20), rows = 5, strength = s.gradient / 100, sp = .88 + s.spacing / 100 * .12;
        let guides = '', motifs = '';
        for (let r = 0; r < rows; r += 1) {
          const y = (-200 + (r + .5) * 400 / rows) * sp;
          guides += linePath(`M-285 ${fmt(y)}H285`, p.soft, .65, 'stroke-dasharray="2 9" opacity=".28"');
          for (let c = 0; c < cols; c += 1) {
            const t = c / (cols - 1) * .72 + r / (rows - 1) * .28, x = (-260 + (c + .5) * 520 / cols) * sp;
            const sc = (.54 + (t - .5) * .52 * strength) * sp, rot = (t - .5) * 64 * strength, opacity = .88 - (t - .5) * .5 * strength;
            motifs += placeUnit(type, p, x, y, sc, rot, (c + r) % 2 ? -1 : 1, opacity, true);
          }
        }
        return [`<g>${guides}</g>`, `<g>${motifs}</g>`];
      }
      const COMPOSITION_BUILDERS = { symmetry: symmetryComposition, continuous: continuousComposition, radial: radialComposition, fit: fitComposition, free: freeComposition, overlap: overlapComposition, density: densityComposition, gradient: gradientComposition };
      function hierarchyBackground(kind, s, p) {
        if (kind === 'cloud') {
          let marks = '';
          for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) marks += `<g transform="translate(${-285 + c * 190} ${-210 + r * 210}) rotate(${(c + r) % 2 ? 12 : -12})" opacity=".07">${cloudMotif(p, .9, 1, p.ink, false)}</g>`;
          return `<g>${marks}</g>`;
        }
        if (kind === 'wave') {
          let lines = '';
          for (let r = 0; r < 7; r += 1) lines += linePath(`M-350 ${fmt(-250 + r * 82)} Q-180 ${fmt(-275 + r * 82)} 0 ${fmt(-250 + r * 82)} T350 ${fmt(-250 + r * 82)}`, p.soft, 1, 'opacity=".12"');
          return `<g>${lines}</g>`;
        }
        if (kind === 'geometry') {
          let lines = '';
          for (let i = -6; i <= 6; i += 1) lines += linePath(`M${fmt(-330 + i * 46)} -320L${fmt(330 + i * 46)} 320`, p.soft, .7, 'opacity=".1"');
          return `<g>${lines}</g>`;
        }
        return '';
      }
      function hierarchyBorder(kind, s, p) {
        const count = clamp(s.symmetry * 2, 16, 48);
        if (kind === 'meander') return `<g>${linePath(continuousMeanderD(304, 324, count, 0), p.ink, 1.5, 'style="stroke-linejoin:miter" opacity=".72"')}</g>`;
        if (kind === 'wanzi') return `<g>${repeat(count, i => `<g transform="translate(0 -314)">${linePath(wanziMotifD(21), i % 2 ? p.accent : p.ink, 1.2, 'style="stroke-linejoin:miter"')}</g>`)}</g>`;
        if (kind === 'wave') return `<g>${linePath(waveRingD(316, 8, count, 0), p.ink, 1.35)}${linePath(waveRingD(326, 5, count, 180 / count), p.accent, .9, 'opacity=".6"')}</g>`;
        if (kind === 'ruyi') return `<g>${repeat(count, i => `<g transform="translate(0 -314) rotate(${i % 2 ? 180 : 0})">${ruyiMotif(p, .12, i % 2 ? p.accent : p.ink, i % 2 ? -1 : 1)}</g>`)}</g>`;
        return '';
      }
      function hierarchyAuxiliary(kind, s, p) {
        if (kind === 'none') return '';
        const count = clamp(s.symmetry, 8, 16);
        return `<g opacity=".78">${repeat(count, i => `<g transform="translate(0 -286) rotate(${i % 2 ? 18 : -18}) scale(.22)">${motifUnit(kind, p, false)}</g>`)}</g>`;
      }
      function hierarchyAccent(kind, s, p) {
        if (kind === 'dots') return `<g>${repeat(24, i => `<circle cx="0" cy="-300" r="${i % 2 ? 1.5 : 2.4}" fill="${i % 2 ? p.accent : p.ink}"/>`)}</g>`;
        if (kind === 'seeds') return `<g>${repeat(16, i => `<path d="M0 -305l3 4-3 4-3-4Z" fill="${i % 2 ? p.accent : p.ink}" opacity=".8"/>`)}</g>`;
        if (kind === 'seal') return `<g transform="translate(282 272)"><rect x="-18" y="-18" width="36" height="36" rx="2" fill="${p.accent}"/><rect x="-14" y="-14" width="28" height="28" rx="1" fill="none" stroke="${p.paper}" stroke-width="1"/><text x="0" y="6" text-anchor="middle" fill="${p.paper}" font-family="serif" font-size="18">纹</text></g>`;
        return '';
      }
      function composedLayers(type, s, p) {
        const layers = [];
        const background = hierarchyBackground(s.background, s, p); if (background) layers.push(background);
        const border = hierarchyBorder(s.border, s, p); if (border) layers.push(border);
        layers.push(...COMPOSITION_BUILDERS[s.composition](type, s, p));
        const auxiliary = hierarchyAuxiliary(s.auxiliary, s, p); if (auxiliary) layers.push(auxiliary);
        const accent = hierarchyAccent(s.accent, s, p); if (accent) layers.push(accent);
        return layers;
      }

      function buildGuides(s,p) {
        let ticks='';
        for(let i=0;i<72;i+=1){
          const a=i*Math.PI/36, inner=i%6===0?301:306, outer=312;
          ticks+=`M${fmt(Math.sin(a)*inner)} ${fmt(-Math.cos(a)*inner)}L${fmt(Math.sin(a)*outer)} ${fmt(-Math.cos(a)*outer)}`;
        }
        return `<g fill="none"><circle r="312" stroke="${p.soft}" stroke-width="0.8" opacity="0.42"/><circle r="246" stroke="${p.soft}" stroke-width="0.7" stroke-dasharray="2 9" opacity="0.32"/><path d="${ticks}" stroke="${p.soft}" stroke-width="0.85" opacity="0.65"/><path d="M-326 0H326 M0-326V326" stroke="${p.soft}" stroke-width="0.65" stroke-dasharray="3 9" opacity="0.32"/><circle r="3" fill="${p.accent}" opacity="0.55"/></g>
          <g fill="${p.soft}" font-family="Georgia, 'Times New Roman', serif" font-size="7.5" letter-spacing="1" opacity="0.72"><text x="0" y="-321" text-anchor="middle">0°</text><text x="322" y="3" text-anchor="middle">90°</text><text x="0" y="331" text-anchor="middle">180°</text><text x="-322" y="3" text-anchor="middle">270°</text></g>`;
      }

  root.compositions = {
    placeUnit,
    fitShapeMarkup,
    symmetryComposition,
    continuousComposition,
    radialComposition,
    fitComposition,
    freeComposition,
    overlapComposition,
    densityComposition,
    gradientComposition,
    COMPOSITION_BUILDERS,
    hierarchyBackground,
    hierarchyBorder,
    hierarchyAuxiliary,
    hierarchyAccent,
    composedLayers,
    buildGuides
  };
})();
