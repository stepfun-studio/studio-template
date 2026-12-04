/* Shared DOM, math and SVG string helpers. */
(function () {
  'use strict';
  const root = window.PatternLab = window.PatternLab || {};
      const $ = (selector, root = document) => root.querySelector(selector);
      const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
      const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
      const fmt = (value) => String(Math.round(value * 100) / 100);
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

      function mulberry32(seed) {
        let value = seed >>> 0;
        return function random() {
          value += 0x6D2B79F5;
          let t = value;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }
      function repeat(count, callback, offset = 0) {
        let markup = '';
        for (let i = 0; i < count; i += 1) markup += `<g transform="rotate(${fmt(offset + i * 360 / count)})">${callback(i)}</g>`;
        return markup;
      }
      function linePath(d, color, width = 2.2, extra = '') {
        return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
      }
      function shapePath(d, fill, stroke, width = 2.2, extra = '') {
        return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
      }
      function medallion(p, variant = 'round') {
        if (variant === 'square') {
          return `<rect x="-28" y="-28" width="56" height="56" fill="none" stroke="${p.ink}" stroke-width="2.4"/>
            <rect x="-18" y="-18" width="36" height="36" fill="none" stroke="${p.ink}" stroke-width="2"/>
            <rect x="-7" y="-7" width="14" height="14" fill="${p.accent}"/>
            <path d="M-28-10V-28H-10 M10-28H28V-10 M28 10V28H10 M-10 28H-28V10" fill="none" stroke="${p.accent}" stroke-width="3.2"/>`;
        }
        return `<circle r="27" fill="none" stroke="${p.ink}" stroke-width="2.2"/>
          <circle r="18" fill="none" stroke="${p.accent}" stroke-width="1.7"/><circle r="7" fill="${p.ink}"/>
          <path d="M0-33V-27 M0 27V33 M-33 0H-27 M27 0H33" stroke="${p.accent}" stroke-width="2" stroke-linecap="round"/>`;
      }

      function polarPoint(radius, angle) {
        const rad = (angle - 90) * Math.PI / 180;
        return { x: radius * Math.cos(rad), y: radius * Math.sin(rad) };
      }
      function polarXY(radius, angle) {
        const point = polarPoint(radius, angle);
        return `${fmt(point.x)} ${fmt(point.y)}`;
      }
      function polarArc(radius, from, to) {
        const large = Math.abs(to - from) > 180 ? 1 : 0;
        return `A ${fmt(radius)} ${fmt(radius)} 0 ${large} 1 ${polarXY(radius, to)}`;
      }

  root.utils = {
    $, $$, clamp, fmt, reducedMotion,
    mulberry32, repeat, linePath, shapePath, medallion,
    polarPoint, polarXY, polarArc
  };
})();
