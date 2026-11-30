/* Motif geometry and radial layer builders for all 16 pattern types. */
(function () {
  'use strict';
  const root = window.PatternLab = window.PatternLab || {};
  const {
    $, $$, clamp, fmt, mulberry32, repeat, linePath, shapePath,
    medallion, polarPoint, polarXY, polarArc
  } = root.utils;
      function lotusPetalD(r0, r1, width) {
        const h = r1 - r0;
        return `M 0 ${fmt(-r0)}
          C ${fmt(-width * .78)} ${fmt(-r0 - h * .1)} ${fmt(-width)} ${fmt(-r1 + h * .36)} ${fmt(-width * .42)} ${fmt(-r1 + h * .12)}
          Q 0 ${fmt(-r1 - h * .025)} 0 ${fmt(-r1)}
          Q 0 ${fmt(-r1 - h * .025)} ${fmt(width * .42)} ${fmt(-r1 + h * .12)}
          C ${fmt(width)} ${fmt(-r1 + h * .36)} ${fmt(width * .78)} ${fmt(-r0 - h * .1)} 0 ${fmt(-r0)} Z`;
      }
      function lotusPetalDetail(r0, r1, width, vein, accent, level = 2) {
        const h = r1 - r0;
        const center = `M0 ${fmt(-r0 - h * .06)} Q ${fmt(-width * .08)} ${fmt(-r0 - h * .48)} 0 ${fmt(-r1 + h * .1)}`;
        const left = `M0 ${fmt(-r0 - h * .24)} Q ${fmt(-width * .52)} ${fmt(-r0 - h * .42)} ${fmt(-width * .38)} ${fmt(-r1 + h * .32)}`;
        const right = `M0 ${fmt(-r0 - h * .24)} Q ${fmt(width * .52)} ${fmt(-r0 - h * .42)} ${fmt(width * .38)} ${fmt(-r1 + h * .32)}`;
        const base = `M${fmt(-width * .3)} ${fmt(-r0 - h * .16)} Q0 ${fmt(-r0 - h * .3)} ${fmt(width * .3)} ${fmt(-r0 - h * .16)}`;
        let detail = linePath(center, vein, 1.25);
        if (level >= 2) detail += linePath(base, accent, 1.05, 'opacity=".8"');
        if (level >= 3) detail += linePath(left, vein, .9, 'opacity=".62"') + linePath(right, vein, .9, 'opacity=".62"');
        return detail;
      }
      function lotusSeedpod(p, n) {
        const count = Math.max(8, n * 2);
        let seeds = '';
        for (let i = 0; i < count; i += 1) {
          const point = polarPoint(count > 16 ? 14 : 12, i * 360 / count);
          seeds += `<circle cx="${fmt(point.x)}" cy="${fmt(point.y)}" r="1.8" fill="${p.accent}"/>`;
        }
        return `<circle r="27" fill="${p.paper}" stroke="${p.ink}" stroke-width="2.3"/>
          <circle r="20" fill="none" stroke="${p.accent}" stroke-width="1.2"/>
          ${seeds}<circle r="4" fill="${p.ink}"/>`;
      }

      function ruyiCloudD() {
        return `M -52 10
          C -64 -4 -58 -24 -42 -28
          C -46 -44 -28 -58 -12 -50
          C -4 -66 20 -64 28 -48
          C 44 -54 60 -42 58 -26
          C 72 -18 70 2 56 10
          C 44 18 30 12 24 4
          C 14 20 -8 24 -22 14
          C -32 8 -44 8 -52 10 Z`;
      }
      function ruyiCloudTailD() {
        return `M 42 8 C 64 20 58 44 38 48 C 22 52 8 42 12 30 C 16 20 30 20 34 28`;
      }
      function ruyiCloudCurlsD() {
        return `M -40 -12 C -50 -26 -30 -40 -16 -32 C -4 -26 -8 -10 -20 -12 C -28 -14 -26 -24 -20 -22
          M 12 -34 C 24 -44 42 -36 40 -22 C 38 -12 26 -12 24 -20`;
      }
      function cloudMotif(p, scale, mirror, color, filled = true) {
        return `<g transform="scale(${fmt(mirror * scale)} ${fmt(scale)})">
          ${shapePath(ruyiCloudD(), filled ? p.paper : 'none', color, 2.2, 'vector-effect="non-scaling-stroke"')}
          ${linePath(ruyiCloudTailD(), color, 1.8, 'vector-effect="non-scaling-stroke"')}
          ${linePath(ruyiCloudCurlsD(), p.accent, 1.35, 'vector-effect="non-scaling-stroke"')}
        </g>`;
      }
      function cloudCluster(p, scale, mirror = 1, color = p.ink, filled = true) {
        const fill=filled?p.paper:'none';
        return `<g transform="scale(${fmt(mirror*scale)} ${fmt(scale)})">
          <g transform="translate(-47 -7) scale(.4)">${shapePath(ruyiCloudD(),fill,color,2.5,'vector-effect="non-scaling-stroke"')}${linePath(ruyiCloudCurlsD(),p.accent,1.8,'vector-effect="non-scaling-stroke"')}</g>
          <g transform="translate(0 5)">${shapePath(ruyiCloudD(),fill,color,2.5,'vector-effect="non-scaling-stroke"')}${linePath(ruyiCloudCurlsD(),p.accent,1.7,'vector-effect="non-scaling-stroke"')}</g>
          <g transform="translate(48 -15) scale(.32)">${shapePath(ruyiCloudD(),fill,color,2.5,'vector-effect="non-scaling-stroke"')}</g>
          ${linePath('M38 16 C72 28 68 58 43 62 C27 65 17 53 25 44',color,2.1,'vector-effect="non-scaling-stroke"')}
          ${linePath('M-40 13 C-65 27 -59 49 -39 53 C-28 55 -22 48 -26 42',p.accent,1.7,'vector-effect="non-scaling-stroke"')}
        </g>`;
      }

      function continuousMeanderD(r0, r1, count, phase = 0) {
        const step = 360 / count;
        const inset = step * .22;
        const mid = (r0 + r1) / 2;
        let d = `M ${polarXY(r1, phase)}`;
        for (let i = 0; i < count; i += 1) {
          const a0 = phase + i * step;
          const a1 = a0 + step;
          d += ` L ${polarXY(r0, a0)} ${polarArc(r0, a0, a0 + inset)}`;
          d += ` L ${polarXY(mid, a0 + inset)} ${polarArc(mid, a0 + inset, a1 - inset)}`;
          d += ` L ${polarXY(r0, a1 - inset)} ${polarArc(r0, a1 - inset, a1)}`;
          d += ` L ${polarXY(r1, a1)}`;
        }
        return `${d} Z`;
      }

      function waveRingD(radius, height, count, phase = 0) {
        const step = 360 / count;
        let d = `M ${polarXY(radius, phase)}`;
        for (let i = 0; i < count; i += 1) {
          const a0 = phase + i * step;
          const a1 = a0 + step;
          const c1 = polarPoint(radius + height, a0 + step * .18);
          const c2 = polarPoint(radius + height, a1 - step * .18);
          const end = polarPoint(radius, a1);
          d += ` C ${fmt(c1.x)} ${fmt(c1.y)} ${fmt(c2.x)} ${fmt(c2.y)} ${fmt(end.x)} ${fmt(end.y)}`;
        }
        return `${d} Z`;
      }
      function waveScrollD(size) {
        const s = size;
        return `M ${fmt(-s * .5)} ${fmt(s * .18)}
          C ${fmt(-s * .62)} ${fmt(-s * .08)} ${fmt(-s * .34)} ${fmt(-s * .52)} ${fmt(-s * .02)} ${fmt(-s * .48)}
          C ${fmt(s * .28)} ${fmt(-s * .45)} ${fmt(s * .5)} ${fmt(-s * .16)} ${fmt(s * .32)} ${fmt(s * .04)}
          C ${fmt(s * .18)} ${fmt(s * .2)} ${fmt(-s * .08)} ${fmt(s * .16)} ${fmt(-s * .12)} ${fmt(s * .02)}`;
      }

      function lotusLayers(s, p) {
        const n = s.symmetry, c = s.complexity;
        const sp = .88 + s.spacing / 100 * .12;
        const variation = .98 + mulberry32(s.seed)() * .04;
        const layers = [];
        layers.push(`<g>${lotusSeedpod(p, n)}</g>`);
        if (c >= 1) layers.push(`<g>${repeat(n, () =>
          shapePath(lotusPetalD(25*sp, 83*sp*variation, 17), p.ink, 'none', 0) +
          lotusPetalDetail(29*sp, 76*sp, 13, p.paper, p.paper, 1)
        )}</g>`);
        if (c >= 2) layers.push(`<g>
          ${repeat(n, () => shapePath(lotusPetalD(63*sp, 141*sp, 27), p.paper, p.ink, 2.6) + lotusPetalDetail(70*sp, 132*sp, 21, p.ink, p.accent, 2))}
          ${repeat(n, () => shapePath(lotusPetalD(67*sp, 114*sp, 9), p.accent, 'none', 0, 'opacity=".78"'), 180/n)}
          <circle r="${fmt(60*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`);
        if (c >= 3) layers.push(`<g>
          ${repeat(n, () => shapePath(lotusPetalD(120*sp, 199*sp, 35), p.ink, p.ink, 2.4, 'fill-opacity=".06"') + lotusPetalDetail(129*sp, 188*sp, 27, p.ink, p.accent, 1))}
          ${repeat(n, () => shapePath(lotusPetalD(126*sp, 176*sp, 12), 'none', p.accent, 1.5), 180/n)}
          <circle r="${fmt(117*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".38"/></g>`);
        if (c >= 4) layers.push(`<g>
          ${repeat(n, () => shapePath(lotusPetalD(178*sp, 248*sp, 39), 'none', p.ink, 2.7) + lotusPetalDetail(187*sp, 236*sp, 30, p.ink, p.accent, 3))}
          ${repeat(n, () => shapePath(lotusPetalD(184*sp, 228*sp, 15), 'none', p.accent, 1.7), 180/n)}
          ${repeat(n, () => shapePath(lotusPetalD(238*sp, 270*sp, 12), p.accent, p.accent, 1.4, 'fill-opacity=".12"'), 180/n)}
          <circle r="${fmt(174*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="1 9" opacity=".7"/></g>`);
        if (c >= 5) layers.push(`<g>
          ${repeat(n, () => shapePath(lotusPetalD(232*sp, 282*sp, 30), 'none', p.accent, 2) + lotusPetalDetail(240*sp, 273*sp, 22, p.accent, p.ink, 1))}
          ${repeat(n*2, i => `<circle cx="0" cy="${fmt(-291*sp)}" r="${i%2 ? 1.8 : 2.6}" fill="${i%2 ? p.accent : p.ink}"/>`)}
          <circle r="${fmt(287*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".65"/></g>`);
        return layers;
      }

      function cloudLayers(s, p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12;
        const variation=.98+mulberry32(s.seed)()*.04;
        const fit=(radius,max)=>Math.min(max,2*Math.PI*radius*sp/n/165);
        const layers=[];
        layers.push(`<g>${medallion(p)}
          ${repeat(Math.min(n,16),i=>`<g transform="rotate(${fmt(i*360/Math.min(n,16))})"><g transform="translate(0 -35) scale(.14)">${linePath(ruyiCloudCurlsD(),p.accent,5,'vector-effect="non-scaling-stroke"')}</g></g>`)}
          <circle r="9" fill="${p.paper}"/></g>`);
        if(c>=1) layers.push(`<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-62*sp*variation)}) rotate(${i%2?12:-12})">${cloudCluster(p,fit(62,.24),i%2?-1:1,i%2?p.accent:p.ink,false)}</g>`)}<circle r="${fmt(46*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 7" opacity=".55"/></g>`);
        if(c>=2) layers.push(`<g>${linePath(vineRingD(142*sp,8,n*2,0),p.soft,1.1,'opacity=".7"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-142*sp*variation)}) rotate(${i%2?7:-7})">${cloudCluster(p,fit(142,.72),i%2?-1:1,p.ink,true)}</g>`)}<circle r="${fmt(104*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".32"/></g>`);
        if(c>=3) layers.push(`<g>${linePath(vineRingD(224*sp,12,n*2,180/n),p.soft,1.15,'opacity=".65"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-224*sp*variation)}) rotate(${i%2?-9:9})">${cloudCluster(p,fit(224,.9),i%2?1:-1,i%2?p.accent:p.ink,true)}</g>`)}<circle r="${fmt(181*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" stroke-dasharray="2 9" opacity=".45"/></g>`);
        if(c>=4) layers.push(`<g>${linePath(vineRingD(268*sp,9,n*2,0),p.soft,1,'opacity=".6"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-268*sp)}) rotate(${i%2?14:-14})">${cloudCluster(p,fit(268,.48),i%2?-1:1,i%2?p.accent:p.ink,i%2===0)}</g>`)}</g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<path d="M-6 ${fmt(-292*sp)}Q0 ${fmt(-285*sp)} 6 ${fmt(-292*sp)}" fill="none" stroke="${i%2?p.accent:p.ink}" stroke-width="1.25" stroke-linecap="round"/>`)}<circle r="${fmt(298*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".6"/></g>`);
        return layers;
      }

      function meanderLayers(s, p) {
        const n = s.symmetry, c = s.complexity;
        const sp = .88 + s.spacing / 100 * .12;
        const phase = (mulberry32(s.seed)() - .5) * 8;
        const layers = [];
        layers.push(`<g>${medallion(p,'square')}
          ${repeat(n, () => `<rect x="-3" y="-39" width="6" height="7" fill="${p.accent}"/>`, phase)}</g>`);
        const band = (r0,r1,count,color,width=2.2) => linePath(continuousMeanderD(r0*sp,r1*sp,count,phase),color,width,'style="stroke-linejoin:miter"');
        if (c>=1) layers.push(`<g>${band(38,78,n,p.ink)}</g>`);
        if (c>=2) layers.push(`<g>${band(92,136,n,p.ink)}
          ${repeat(n, () => `<rect x="-3" y="${fmt(-85*sp)}" width="6" height="6" fill="${p.accent}"/>`, phase)}</g>`);
        if (c>=3) layers.push(`<g>${band(150,194,n*2,p.accent)}
          ${repeat(n*2, () => `<circle cx="0" cy="${fmt(-144*sp)}" r="2.2" fill="${p.ink}"/>`, phase)}</g>`);
        if (c>=4) layers.push(`<g>${band(208,250,n*2,p.ink)}
          <circle r="${fmt(202*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="1 9" opacity=".65"/></g>`);
        if (c>=5) layers.push(`<g>${band(264,291,n,p.accent)}
          ${repeat(n, () => `<path d="M-5 ${fmt(-301*sp)}H5 M0 ${fmt(-306*sp)}V${fmt(-296*sp)}" stroke="${p.ink}" stroke-width="1.5" stroke-linecap="round"/>`, phase)}
          <circle r="${fmt(299*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".6"/></g>`);
        return layers;
      }

      function waveLayers(s, p) {
        const n=s.symmetry, c=s.complexity;
        const sp=.88+s.spacing/100*.12;
        const variation=.97+mulberry32(s.seed)()*.06;
        const layers=[];
        layers.push(`<g>${medallion(p)}
          <path d="M-18 5Q-9-6 0 4T18 4 M-18-5Q-9-16 0-6T18-6" fill="none" stroke="${p.paper}" stroke-width="1.8" stroke-linecap="round"/>
          ${repeat(n, () => `<circle cx="0" cy="-35" r="2.4" fill="${p.accent}"/>`)}</g>`);
        const ring=(r,h,count,color,phase=0,scrolls=true)=>{
          const radius=r*sp*variation;
          const step=360/count;
          let scrollMarkup='';
          if(scrolls){
            scrollMarkup=repeat(count,i=>{
              const angle=phase+(i+.5)*step;
              const size=Math.max(10,Math.min(22,2*Math.PI*radius/count*.28));
              return `<g transform="rotate(${fmt(angle)})"><g transform="translate(0 ${fmt(-radius-h*.52)})">${linePath(waveScrollD(size),i%2?p.accent:color,1.45)}<circle cx="${fmt(size*.28)}" cy="${fmt(-size*.42)}" r="1.8" fill="${color}"/></g></g>`;
            });
          }
          return linePath(waveRingD(radius,h,count,phase),color,2.15)+
            linePath(waveRingD(radius-5,h*.55,count,phase),p.soft,.85,'opacity=".55"')+scrollMarkup;
        };
        if(c>=1) layers.push(`<g>${ring(58,14,n,p.ink,0,true)}</g>`);
        if(c>=2) layers.push(`<g>${ring(108,20,n*2,p.ink,180/n,true)}</g>`);
        if(c>=3) layers.push(`<g>${ring(160,24,n*2,p.accent,0,true)}</g>`);
        if(c>=4) layers.push(`<g>${ring(212,28,n,p.ink,180/n,true)}</g>`);
        if(c>=5) layers.push(`<g>${ring(260,24,n*2,p.accent,0,true)}
          ${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-292*sp)}" r="${i%2?1.6:2.4}" fill="${i%2?p.soft:p.ink}"/>`)}
          <circle r="${fmt(299*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".6"/></g>`);
        return layers;
      }

      function baoxiangPetalD(r0, r1, width) {
        const h = r1 - r0;
        return `M 0 ${fmt(-r0)}
          C ${fmt(-width*.82)} ${fmt(-r0-h*.12)} ${fmt(-width)} ${fmt(-r1+h*.38)} ${fmt(-width*.48)} ${fmt(-r1+h*.12)}
          Q ${fmt(-width*.3)} ${fmt(-r1+h*.02)} ${fmt(-width*.22)} ${fmt(-r1-h*.06)}
          Q 0 ${fmt(-r1-h*.18)} 0 ${fmt(-r1-h*.02)}
          Q 0 ${fmt(-r1-h*.18)} ${fmt(width*.22)} ${fmt(-r1-h*.06)}
          Q ${fmt(width*.3)} ${fmt(-r1+h*.02)} ${fmt(width*.48)} ${fmt(-r1+h*.12)}
          C ${fmt(width)} ${fmt(-r1+h*.38)} ${fmt(width*.82)} ${fmt(-r0-h*.12)} 0 ${fmt(-r0)} Z`;
      }
      function baoxiangPetalDetail(r0,r1,width,color) {
        const h=r1-r0;
        return linePath(`M0 ${fmt(-r0-h*.08)} Q0 ${fmt(-r0-h*.52)} 0 ${fmt(-r1+h*.06)}`,color,1.2)+
          linePath(`M0 ${fmt(-r0-h*.3)} Q ${fmt(-width*.44)} ${fmt(-r0-h*.46)} ${fmt(-width*.3)} ${fmt(-r1+h*.3)}`,color,.85,'opacity=".6"')+
          linePath(`M0 ${fmt(-r0-h*.3)} Q ${fmt(width*.44)} ${fmt(-r0-h*.46)} ${fmt(width*.3)} ${fmt(-r1+h*.3)}`,color,.85,'opacity=".6"');
      }
      function baoxiangLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12;
        const variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g><circle r="28" fill="${p.paper}" stroke="${p.ink}" stroke-width="2.2"/><circle r="18" fill="none" stroke="${p.accent}" stroke-width="1.4"/>${repeat(8,()=>`<circle cx="0" cy="-12" r="2.2" fill="${p.accent}"/>`)}<circle r="5" fill="${p.ink}"/></g>`);
        if(c>=1) layers.push(`<g>${repeat(n,()=>shapePath(baoxiangPetalD(24*sp,78*sp*variation,15),p.ink,'none')+baoxiangPetalDetail(29*sp,70*sp,10,p.paper))}</g>`);
        if(c>=2) layers.push(`<g>${repeat(n,()=>shapePath(baoxiangPetalD(62*sp,139*sp,25),p.paper,p.ink,2.5)+baoxiangPetalDetail(70*sp,130*sp,18,p.accent))}${repeat(n,()=>shapePath(baoxiangPetalD(66*sp,112*sp,8),p.accent,'none',0,'opacity=".8"'),180/n)}<circle r="${fmt(59*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`);
        if(c>=3) layers.push(`<g>${repeat(n,()=>shapePath(baoxiangPetalD(120*sp,201*sp,34),p.ink,p.ink,2.3,'fill-opacity=".055"')+baoxiangPetalDetail(130*sp,189*sp,25,p.accent))}${repeat(n,()=>`<circle cx="0" cy="${fmt(-207*sp)}" r="3" fill="${p.accent}"/>`,180/n)}<circle r="${fmt(116*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".35"/></g>`);
        if(c>=4) layers.push(`<g>${repeat(n,()=>shapePath(baoxiangPetalD(181*sp,247*sp,37),'none',p.ink,2.6)+baoxiangPetalDetail(190*sp,237*sp,27,p.accent))}${repeat(n,()=>shapePath(baoxiangPetalD(188*sp,229*sp,13),'none',p.accent,1.6),180/n)}<circle r="${fmt(177*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="1 9" opacity=".7"/></g>`);
        if(c>=5) layers.push(`<g>${repeat(n,()=>shapePath(baoxiangPetalD(232*sp,280*sp,29),'none',p.accent,2)+baoxiangPetalDetail(240*sp,272*sp,21,p.ink))}${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-291*sp)}" r="${i%2?1.8:2.6}" fill="${i%2?p.accent:p.ink}"/>`)}<circle r="${fmt(287*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".6"/></g>`);
        return layers;
      }

      function vineRingD(radius, amplitude, count, phase = 0) {
        const step=360/count;
        let d=`M ${polarXY(radius,phase)}`;
        for(let i=0;i<count;i+=1){
          const a0=phase+i*step,a1=a0+step;
          const bend=i%2?-amplitude:amplitude;
          const c1=polarPoint(radius+bend,a0+step*.24),c2=polarPoint(radius-bend,a1-step*.24),end=polarPoint(radius,a1);
          d+=` C ${fmt(c1.x)} ${fmt(c1.y)} ${fmt(c2.x)} ${fmt(c2.y)} ${fmt(end.x)} ${fmt(end.y)}`;
        }
        return `${d} Z`;
      }
      function leafD(length,width) {
        return `M0 0 C ${fmt(-width)} ${fmt(-length*.32)} ${fmt(-width*.62)} ${fmt(-length*.78)} 0 ${fmt(-length)} C ${fmt(width*.62)} ${fmt(-length*.78)} ${fmt(width)} ${fmt(-length*.32)} 0 0 Z`;
      }
      function scrollingLotusFlower(p,scale) {
        return `<g transform="scale(${fmt(scale)})">${repeat(5,()=>shapePath(lotusPetalD(4,30,8),p.paper,p.ink,2.2))}<circle r="5" fill="${p.accent}"/></g>`;
      }
      function scrollingLotusLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12;
        const variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g>${scrollingLotusFlower(p,1.25)}<circle r="42" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 7" opacity=".7"/></g>`);
        const ring=(r,amp,count,color,flowerScale,phase=0)=>{
          const radius=r*sp*variation,step=360/count;
          let flowers='',leaves='';
          for(let i=0;i<count;i+=1){
            const angle=phase+(i+.5)*step;
            flowers+=`<g transform="rotate(${fmt(angle)})"><g transform="translate(0 ${fmt(-radius)})">${scrollingLotusFlower(p,flowerScale)}</g></g>`;
            const leafAngle=phase+(i+.12)*step;
            leaves+=`<g transform="rotate(${fmt(leafAngle)})"><g transform="translate(0 ${fmt(-radius)}) rotate(52) scale(${fmt(flowerScale*.9)})">${shapePath(leafD(34,10),p.accent,p.accent,1.4,'fill-opacity=".12"')}${linePath('M0 -2V-29',p.accent,1)}</g></g>`;
            leaves+=`<g transform="rotate(${fmt(leafAngle+step*.76)})"><g transform="translate(0 ${fmt(-radius)}) rotate(-52) scale(${fmt(flowerScale*.9)})">${shapePath(leafD(34,10),p.paper,color,1.5)}${linePath('M0 -2V-29',color,1)}</g></g>`;
          }
          return linePath(vineRingD(radius,amp,count,phase),color,2.15)+flowers+leaves;
        };
        if(c>=1) layers.push(`<g>${ring(96,13,n,p.ink,Math.min(.72,2*Math.PI*96*sp/n/92))}</g>`);
        if(c>=2) layers.push(`<g>${ring(168,17,n,p.ink,Math.min(.78,2*Math.PI*168*sp/n/96),180/n)}<circle r="${fmt(132*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`);
        if(c>=3) layers.push(`<g>${ring(232,15,n,p.accent,Math.min(.7,2*Math.PI*232*sp/n/98),0)}<circle r="${fmt(200*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".32"/></g>`);
        if(c>=4) layers.push(`<g>${repeat(n,i=>`<path d="M-8 ${fmt(-262*sp)} Q0 ${fmt(-250*sp)} 8 ${fmt(-262*sp)}" fill="none" stroke="${i%2?p.accent:p.ink}" stroke-width="1.5" stroke-linecap="round"/>`)}<circle r="${fmt(270*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="1 9" opacity=".65"/></g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-286*sp)}) scale(.34)">${shapePath(leafD(30,9),i%2?p.accent:p.ink,i%2?p.accent:p.ink,1.6,'fill-opacity=".1"')}</g></g>`)}<circle r="${fmt(299*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" stroke-dasharray="2 9" opacity=".5"/></g>`);
        return layers;
      }

      function ruyiMotif(p, scale, color = p.ink, mirror = 1) {
        return `<g transform="scale(${fmt(mirror * scale)} ${fmt(scale)})">
          ${linePath('M-11 14 L-7 48 Q0 58 7 48 L11 14', color, 2.2, 'vector-effect="non-scaling-stroke"')}
          ${shapePath(ruyiCloudD(), p.paper, color, 2.2, 'vector-effect="non-scaling-stroke"')}
          ${linePath(ruyiCloudCurlsD(), p.accent, 1.4, 'vector-effect="non-scaling-stroke"')}
          ${linePath('M-7 48 Q0 43 7 48', p.accent, 1.3, 'vector-effect="non-scaling-stroke"')}
        </g>`;
      }
      function ruyiLayers(s, p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12,variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g>${medallion(p)}<g transform="translate(0 -4)">${ruyiMotif(p,.22,p.accent)}</g></g>`);
        if(c>=1) layers.push(`<g>${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-108*sp*variation)})">${ruyiMotif(p,.29,i%2?p.accent:p.ink,i%2?-1:1)}</g>`)}<circle r="${fmt(132*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`);
        if(c>=2) layers.push(`<g>${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-178*sp)}) rotate(180)">${ruyiMotif(p,.47,i%2?p.accent:p.ink,i%2?-1:1)}</g>`)}<circle r="${fmt(151*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".3"/></g>`);
        if(c>=3) layers.push(`<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-244*sp)})">${ruyiMotif(p,.74,p.ink,i%2?-1:1)}</g>`)}</g>`);
        if(c>=4) layers.push(`<g>${repeat(n*2,i=>`<path d="M-8 ${fmt(-274*sp)} Q0 ${fmt(-262*sp)} 8 ${fmt(-274*sp)}" fill="none" stroke="${i%2?p.accent:p.ink}" stroke-width="1.4"/>`)}<circle r="${fmt(284*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 9" opacity=".6"/></g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-296*sp)}" r="${i%2?1.7:2.6}" fill="${i%2?p.accent:p.ink}"/>`)}<circle r="${fmt(291*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" opacity=".5"/></g>`);
        return layers;
      }

      function pomegranateBodyD(size) {
        const s=size;
        return `M ${fmt(-s*.18)} ${fmt(-s*.7)} L ${fmt(-s*.28)} ${fmt(-s*.98)} L ${fmt(-s*.05)} ${fmt(-s*.82)}
          L 0 ${fmt(-s*1.06)} L ${fmt(s*.08)} ${fmt(-s*.82)} L ${fmt(s*.28)} ${fmt(-s*.98)} L ${fmt(s*.18)} ${fmt(-s*.7)}
          C ${fmt(s*.52)} ${fmt(-s*.62)} ${fmt(s*.66)} ${fmt(-s*.24)} ${fmt(s*.54)} ${fmt(s*.04)}
          C ${fmt(s*.44)} ${fmt(s*.42)} ${fmt(s*.25)} ${fmt(s*.64)} 0 ${fmt(s*.7)}
          C ${fmt(-s*.25)} ${fmt(s*.64)} ${fmt(-s*.44)} ${fmt(s*.42)} ${fmt(-s*.54)} ${fmt(s*.04)}
          C ${fmt(-s*.66)} ${fmt(-s*.24)} ${fmt(-s*.52)} ${fmt(-s*.62)} ${fmt(-s*.18)} ${fmt(-s*.7)} Z`;
      }
      function pomegranateMotif(p, scale, detail = true) {
        const s=100;
        const cells=[[-.27,-.36],[-.08,-.43],[.12,-.4],[.3,-.3],[-.34,-.13],[-.14,-.19],[.07,-.17],[.27,-.1],[-.27,.13],[-.07,.05],[.13,.07],[.3,.17],[-.15,.32],[.03,.27],[.18,.34],[0,.47]];
        const seeds=cells.map(([x,y],i)=>`<ellipse cx="${fmt(x*s)}" cy="${fmt(y*s)}" rx="6.2" ry="8" fill="${i%3===0?p.ink:p.accent}" opacity="${i%3===0?'.82':'.68'}" transform="rotate(${fmt((i%5-2)*12)} ${fmt(x*s)} ${fmt(y*s)})"/>`).join('');
        return `<g transform="scale(${fmt(scale)})">
          ${shapePath(pomegranateBodyD(s),p.paper,p.ink,2.5)}
          ${linePath(`M ${fmt(-s*.35)} ${fmt(-s*.5)} Q0 ${fmt(-s*.68)} ${fmt(s*.35)} ${fmt(-s*.5)} M ${fmt(-s*.4)} ${fmt(-s*.06)} Q0 ${fmt(-s*.22)} ${fmt(s*.4)} ${fmt(-s*.06)}`,p.accent,1.4)}
          ${detail?seeds:repeat(7,i=>`<circle cx="0" cy="${fmt(-32+i*10)}" r="3.2" fill="${i%2?p.accent:p.ink}"/>`)}
          ${linePath('M-16 -70 Q0 -54 16 -70',p.accent,1.5)}
        </g>`;
      }
      function pomegranateLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12,variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g><g transform="scale(1.12)">${pomegranateMotif(p,1)}</g><g transform="translate(-62 -34) rotate(-42) scale(.72)">${shapePath(leafD(70,20),p.accent,p.ink,1.8,'fill-opacity=".12"')}${linePath('M0 0V-60',p.ink,1.1)}</g><g transform="translate(62 -34) rotate(42) scale(.72)">${shapePath(leafD(70,20),p.accent,p.ink,1.8,'fill-opacity=".12"')}${linePath('M0 0V-60',p.ink,1.1)}</g></g>`);
        if(c>=1) layers.push(`<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-116*sp*variation)}) rotate(${i%2?8:-8})">${pomegranateMotif(p,.38,false)}</g>`)}<circle r="${fmt(143*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`);
        if(c>=2) layers.push(`<g>${repeat(n,i=>`<g transform="rotate(${fmt((i+.5)*360/n)})"><g transform="translate(0 ${fmt(-177*sp)}) rotate(${i%2?52:-52}) scale(.9)">${shapePath(leafD(58,17),i%2?p.accent:p.paper,p.ink,1.7,'fill-opacity=".1"')}${linePath('M0 -2V-50',p.accent,1.1)}</g></g>`)}</g>`);
        if(c>=3) layers.push(`<g>${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-232*sp)})">${pomegranateMotif(p,.3,false)}</g>`)}<circle r="${fmt(207*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".3"/></g>`);
        if(c>=4) layers.push(`<g>${repeat(n,i=>`<g transform="rotate(${fmt(i*360/n)})"><g transform="translate(0 ${fmt(-272*sp)}) scale(.78)">${shapePath(leafD(64,18),p.paper,p.ink,1.8)}${linePath('M0 -2V-55',p.accent,1.1)}</g></g>`)}</g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-296*sp)}" r="${i%2?1.7:2.6}" fill="${i%2?p.accent:p.ink}"/>`)}<circle r="${fmt(291*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".55"/></g>`);
        return layers;
      }

      function bananaLeafD(length,width) {
        return `M0 0 C ${fmt(-width*.9)} ${fmt(-length*.3)} ${fmt(-width)} ${fmt(-length*.68)} 0 ${fmt(-length)}
          C ${fmt(width)} ${fmt(-length*.68)} ${fmt(width*.9)} ${fmt(-length*.3)} 0 0 Z`;
      }
      function bananaLeafDetail(length,width,color,accent) {
        let detail=linePath(`M0 -2 L0 ${fmt(-length*.94)}`,color,1.2);
        for(let i=1;i<=4;i+=1){
          const y=-length*(.15+i*.15),side=width*Math.sin(Math.PI*(i/5))*.78;
          detail+=linePath(`M0 ${fmt(y)} Q ${fmt(-side*.55)} ${fmt(y-length*.08)} ${fmt(-side)} ${fmt(y-length*.18)}`,accent,.8,'opacity=".7"');
          detail+=linePath(`M0 ${fmt(y)} Q ${fmt(side*.55)} ${fmt(y-length*.08)} ${fmt(side)} ${fmt(y-length*.18)}`,accent,.8,'opacity=".7"');
        }
        return detail;
      }
      function bananaLeafLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12;
        const layers=[];
        layers.push(`<g>${medallion(p)}${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -34) scale(.22)">${shapePath(bananaLeafD(58,15),p.accent,p.ink,1.4)}</g></g>`)}</g>`);
        if(c>=1) layers.push(`<g>${repeat(n,i=>`<g transform="rotate(${fmt(i*360/n)})">${shapePath(bananaLeafD(148*sp,25),p.paper,p.ink,2.1)}${bananaLeafDetail(148*sp,25,p.ink,p.accent)}</g>`)}</g>`);
        if(c>=2) layers.push(`<g>${repeat(n*2,i=>`<g transform="rotate(${fmt((i+.5)*180/n)})">${shapePath(bananaLeafD(98*sp,15),i%2?p.accent:p.paper,p.ink,1.5,i%2?'fill-opacity=".12"':'')}${bananaLeafDetail(98*sp,15,p.accent,p.ink)}</g>`)}</g>`);
        if(c>=3) layers.push(`<g>${repeat(n,i=>`<g transform="rotate(${fmt(i*360/n+180/n)})">${shapePath(bananaLeafD(224*sp,34),p.accent,p.ink,2.2,'fill-opacity=".06"')}${bananaLeafDetail(224*sp,34,p.ink,p.accent)}</g>`)}<circle r="${fmt(164*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="1 9" opacity=".6"/></g>`);
        if(c>=4) layers.push(`<g>${repeat(n*2,i=>`<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-168*sp)}) rotate(180)">${shapePath(bananaLeafD(74*sp,13),'none',p.accent,1.5)}${bananaLeafDetail(74*sp,13,p.accent,p.ink)}</g></g>`)}</g>`);
        if(c>=5) layers.push(`<g>${repeat(n,i=>`<g transform="rotate(${fmt((i+.5)*360/n)})"><g transform="translate(0 ${fmt(-244*sp)}) rotate(180)">${shapePath(bananaLeafD(64*sp,13),p.paper,p.ink,1.6)}${bananaLeafDetail(64*sp,13,p.ink,p.accent)}</g></g>`)}<circle r="${fmt(296*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".55"/></g>`);
        return layers;
      }

      function chrysanthemumPetalD(r0,r1,width,curl=1) {
        const h=r1-r0,bend=width*curl;
        return `M0 ${fmt(-r0)}
          C ${fmt(-width*.86)} ${fmt(-r0-h*.18)} ${fmt(-width)} ${fmt(-r1+h*.34)} ${fmt(-width*.34)} ${fmt(-r1+h*.1)}
          Q ${fmt(-width*.12)} ${fmt(-r1-h*.08)} ${fmt(bend*.28)} ${fmt(-r1-h*.02)}
          Q ${fmt(bend*.78)} ${fmt(-r1+h*.02)} ${fmt(width*.36)} ${fmt(-r1+h*.14)}
          C ${fmt(width)} ${fmt(-r1+h*.36)} ${fmt(width*.86)} ${fmt(-r0-h*.18)} 0 ${fmt(-r0)} Z`;
      }
      function chrysanthemumLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12,variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g><circle r="26" fill="${p.paper}" stroke="${p.ink}" stroke-width="2.2"/><circle r="16" fill="none" stroke="${p.accent}" stroke-width="1.2"/>${repeat(12,i=>`<circle cx="0" cy="-10" r="1.8" fill="${p.accent}"/>`)}<circle r="4.5" fill="${p.ink}"/></g>`);
        if(c>=1) layers.push(`<g>${repeat(n*2,()=>shapePath(chrysanthemumPetalD(22*sp,76*sp*variation,8,1),p.ink,p.ink,1.6,'fill-opacity=".08"'))}</g>`);
        if(c>=2) layers.push(`<g>${repeat(n,i=>shapePath(chrysanthemumPetalD(62*sp,148*sp*variation,15,-1),p.paper,p.ink,2.1)+linePath(`M0 ${fmt(-70*sp)} Q ${fmt(7*sp)} ${fmt(-110*sp)} ${fmt(-3*sp)} ${fmt(-138*sp)}`,p.accent,1.1))}<circle r="${fmt(58*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`);
        if(c>=3) layers.push(`<g>${repeat(n*2,i=>shapePath(chrysanthemumPetalD(132*sp,208*sp*variation,11,i%2?1:-1),i%2?p.accent:p.paper,p.ink,1.8,i%2?'fill-opacity=".1"':''))}<circle r="${fmt(126*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".3"/></g>`);
        if(c>=4) layers.push(`<g>${repeat(n*3,i=>shapePath(chrysanthemumPetalD(194*sp,266*sp*variation,7.5,i%2?1:-1),'none',i%2?p.accent:p.ink,1.45))}</g>`);
        if(c>=5) layers.push(`<g>${repeat(n*3,i=>shapePath(chrysanthemumPetalD(258*sp,288*sp*variation,5.5,i%2?1:-1),p.accent,p.accent,1.1,'fill-opacity=".1"'))}${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-296*sp)}" r="${i%2?1.5:2.3}" fill="${i%2?p.accent:p.ink}"/>`)}</g>`);
        return layers;
      }

      function cloudLotusRing(radius,count,phase,flowerScale,cloudScale,color,p) {
        const step=360/count;
        let flowers='',clouds='';
        for(let i=0;i<count;i+=1){
          const flowerAngle=phase+(i+.5)*step,cloudAngle=phase+i*step;
          flowers+=`<g transform="rotate(${fmt(flowerAngle)})"><g transform="translate(0 ${fmt(-radius)})">${scrollingLotusFlower(p,flowerScale)}</g></g>`;
          clouds+=`<g transform="rotate(${fmt(cloudAngle)})"><g transform="translate(0 ${fmt(-radius)})">${cloudMotif(p,cloudScale,i%2?-1:1,color,false)}</g></g>`;
        }
        return linePath(vineRingD(radius,11,count*2,phase),color,1.9)+clouds+flowers;
      }
      function cloudLotusLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12,variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g>${scrollingLotusFlower(p,2.15)}${repeat(n,i=>`<g transform="rotate(${fmt((i+.5)*360/n)})"><g transform="translate(0 -52) scale(.17)">${linePath(ruyiCloudCurlsD(),p.accent,4,'vector-effect="non-scaling-stroke"')}</g></g>`)}<circle r="64" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 7" opacity=".6"/></g>`);
        if(c>=1) layers.push(`<g>${cloudLotusRing(108*sp*variation,n,0,Math.min(.34,2*Math.PI*108*sp/n/120),.16,p.ink,p)}<circle r="${fmt(76*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".5"/></g>`);
        if(c>=2) layers.push(`<g>${cloudLotusRing(178*sp,n,180/n,.46,.25,p.ink,p)}<circle r="${fmt(143*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".3"/></g>`);
        if(c>=3) layers.push(`<g>${cloudLotusRing(244*sp,n*2,0,.23,.12,p.accent,p)}</g>`);
        if(c>=4) layers.push(`<g>${repeat(n*2,i=>`<path d="M-9 ${fmt(-274*sp)} Q0 ${fmt(-262*sp)} 9 ${fmt(-274*sp)}" fill="none" stroke="${i%2?p.accent:p.ink}" stroke-width="1.4"/>`)}<circle r="${fmt(284*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 9" opacity=".55"/></g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-296*sp)}" r="${i%2?1.6:2.4}" fill="${i%2?p.accent:p.ink}"/>`)}<circle r="${fmt(291*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" opacity=".5"/></g>`);
        return layers;
      }

      function ruyiMeanderLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12,phase=(mulberry32(s.seed)()-.5)*6;
        const layers=[];
        layers.push(`<g>${medallion(p,'square')}<g transform="translate(0 -2)">${ruyiMotif(p,.2,p.accent)}</g></g>`);
        if(c>=1) layers.push(`<g>${linePath(continuousMeanderD(44*sp,84*sp,n,phase),p.ink,2.2,'style="stroke-linejoin:miter"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-66*sp)})">${ruyiMotif(p,.13,i%2?p.accent:p.ink)}</g>`,phase)}</g>`);
        if(c>=2) layers.push(`<g>${linePath(continuousMeanderD(104*sp,150*sp,n*2,phase),p.ink,2,'style="stroke-linejoin:miter"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-127*sp)}) rotate(180)">${ruyiMotif(p,.2,p.accent)}</g>`,phase)}</g>`);
        if(c>=3) layers.push(`<g>${linePath(continuousMeanderD(174*sp,214*sp,n*2,phase),p.accent,1.9,'style="stroke-linejoin:miter"')}${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-194*sp)})">${ruyiMotif(p,.16,i%2?p.ink:p.accent)}</g>`,phase)}</g>`);
        if(c>=4) layers.push(`<g>${linePath(continuousMeanderD(238*sp,278*sp,n,phase),p.ink,2.1,'style="stroke-linejoin:miter"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-258*sp)}) rotate(180)">${ruyiMotif(p,.24,p.accent)}</g>`,phase)}</g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<rect x="-2.4" y="${fmt(-298*sp-2.4)}" width="4.8" height="4.8" fill="${i%2?p.accent:p.ink}"/>`)}<circle r="${fmt(292*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".55"/></g>`);
        return layers;
      }

      function cloudWaveRing(radius,height,count,phase,cloudScale,color,p) {
        const step=360/count;
        let clouds='';
        for(let i=0;i<count;i+=1){
          const angle=phase+(i+.5)*step;
          clouds+=`<g transform="rotate(${fmt(angle)})"><g transform="translate(0 ${fmt(-radius-height*.58)})">${cloudMotif(p,cloudScale,i%2?-1:1,i%2?p.accent:color,false)}</g></g>`;
        }
        return linePath(waveRingD(radius,height,count,phase),color,2.1)+linePath(waveRingD(radius-5,height*.55,count,phase),p.soft,.85,'opacity=".55"')+clouds;
      }
      function cloudWaveLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12,variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g>${medallion(p)}<g transform="translate(0 4) scale(.62)">${linePath(waveScrollD(34),p.paper,2.2)}</g><g transform="translate(0 -18) scale(.18)">${linePath(ruyiCloudCurlsD(),p.accent,4,'vector-effect="non-scaling-stroke"')}</g></g>`);
        if(c>=1) layers.push(`<g>${cloudWaveRing(66*sp,14,n,0,.16,p.ink,p)}</g>`);
        if(c>=2) layers.push(`<g>${cloudWaveRing(126*sp,20,n*2,180/n,.12,p.ink,p)}<circle r="${fmt(92*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".5"/></g>`);
        if(c>=3) layers.push(`<g>${cloudWaveRing(190*sp,24,n,0,.21,p.accent,p)}<circle r="${fmt(157*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".3"/></g>`);
        if(c>=4) layers.push(`<g>${cloudWaveRing(254*sp,26,n*2,180/n,.14,p.ink,p)}</g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-294*sp)}" r="${i%2?1.5:2.4}" fill="${i%2?p.soft:p.ink}"/>`)}<circle r="${fmt(289*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" stroke-dasharray="2 9" opacity=".55"/></g>`);
        return layers;
      }

      function lotusWanziLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12,variation=.98+mulberry32(s.seed)()*.04;
        const layers=[];
        layers.push(`<g>${scrollingLotusFlower(p,2.05)}<circle r="54" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 7" opacity=".6"/></g>`);
        if(c>=1) layers.push(`<g>${linePath(continuousMeanderD(58*sp,88*sp,n*2,0),p.accent,1.8,'style="stroke-linejoin:miter"')}${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-104*sp)})">${linePath(wanziMotifD(24),p.ink,1.3,'style="stroke-linejoin:miter"')}</g>`)}</g>`);
        if(c>=2) layers.push(`<g>${repeat(n,()=>shapePath(lotusPetalD(94*sp,154*sp*variation,21),p.paper,p.ink,2.1)+lotusPetalDetail(101*sp,146*sp,15,p.accent,p.ink,1))}<circle r="${fmt(91*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".5"/></g>`);
        if(c>=3) layers.push(`<g>${linePath(continuousMeanderD(168*sp,206*sp,n*2,180/n),p.ink,1.9,'style="stroke-linejoin:miter"')}${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-222*sp)})">${linePath(wanziMotifD(26),p.accent,1.4,'style="stroke-linejoin:miter"')}</g>`)}</g>`);
        if(c>=4) layers.push(`<g>${repeat(n,()=>shapePath(lotusPetalD(218*sp,274*sp*variation,27),'none',p.accent,2)+lotusPetalDetail(226*sp,266*sp,20,p.accent,p.ink,1))}<circle r="${fmt(214*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="1 9" opacity=".55"/></g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-296*sp)}" r="${i%2?1.6:2.4}" fill="${i%2?p.accent:p.ink}"/>`)}<circle r="${fmt(291*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".55"/></g>`);
        return layers;
      }

      function wanziMotifD(size) {
        const s=size;
        return `M ${fmt(-s*.5)} ${fmt(-s*.15)} H ${fmt(-s*.15)} V ${fmt(-s*.5)} H ${fmt(s*.35)} V ${fmt(-s*.15)}
          M ${fmt(s*.15)} ${fmt(-s*.15)} H ${fmt(s*.5)} V ${fmt(s*.35)} H ${fmt(s*.15)}
          M ${fmt(s*.15)} ${fmt(s*.15)} V ${fmt(s*.5)} H ${fmt(-s*.35)} V ${fmt(s*.15)}
          M ${fmt(-s*.15)} ${fmt(s*.15)} H ${fmt(-s*.5)} V ${fmt(-s*.35)} H ${fmt(-s*.15)}`;
      }
      function wanziLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12;
        const phase=(mulberry32(s.seed)()-.5)*6;
        const layers=[];
        layers.push(`<g>${linePath(wanziMotifD(42),p.ink,2.6,'style="stroke-linejoin:miter"')}<rect x="-7" y="-7" width="14" height="14" fill="${p.accent}"/></g>`);
        const ring=(r,count,color,width=2.2)=>{
          const radius=r*sp,size=Math.max(20,Math.min(54,2*Math.PI*radius/count*.7));
          return repeat(count,i=>`<g transform="rotate(${fmt(phase+i*360/count)})"><g transform="translate(0 ${fmt(-radius)})">${linePath(wanziMotifD(size),color,width,'style="stroke-linejoin:miter"')}</g></g>`);
        };
        if(c>=1) layers.push(`<g>${ring(74,n,p.ink)}</g>`);
        if(c>=2) layers.push(`<g>${ring(143,n*2,p.accent)}<circle r="${fmt(109*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`);
        if(c>=3) layers.push(`<g>${ring(211,n*2,p.ink)}<circle r="${fmt(177*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".32"/></g>`);
        if(c>=4) layers.push(`<g>${ring(267,n,p.accent)}${repeat(n,()=>`<circle cx="0" cy="${fmt(-244*sp)}" r="2.4" fill="${p.ink}"/>`,phase)}<circle r="${fmt(238*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="1 9" opacity=".65"/></g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-293*sp)}" r="${i%2?1.7:2.5}" fill="${i%2?p.accent:p.ink}"/>`,phase)}<circle r="${fmt(299*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".55"/></g>`);
        return layers;
      }

      function hexagonD(radius,rotation=0) {
        let d='';
        for(let i=0;i<6;i+=1){const point=polarPoint(radius,rotation+i*60);d+=`${i?'L':'M'} ${fmt(point.x)} ${fmt(point.y)} `;}
        return `${d}Z`;
      }
      function hexGridD(radius,size) {
        let d='';
        const limit=Math.ceil(radius/(size*1.5))+1;
        for(let q=-limit;q<=limit;q+=1){
          for(let r=-limit;r<=limit;r+=1){
            const cx=size*1.5*q,cy=size*Math.sqrt(3)*(r+q/2);
            if(cx*cx+cy*cy>Math.pow(radius-size*.65,2)) continue;
            for(let k=0;k<6;k+=1){const point=polarPoint(size,k*60);d+=`${k?'L':'M'} ${fmt(cx+point.x)} ${fmt(cy+point.y)} `;}
            d+='Z ';
          }
        }
        return d;
      }
      function guibeiLayers(s,p) {
        const n=s.symmetry,c=s.complexity,sp=.88+s.spacing/100*.12;
        const phase=(mulberry32(s.seed)()-.5)*10;
        const layers=[];
        layers.push(`<g transform="rotate(${fmt(phase)})">${linePath(hexagonD(38),p.ink,2.5)}${linePath(hexagonD(25),p.accent,1.5)}${linePath(hexagonD(11),p.ink,1.8)}</g>`);
        if(c>=1) layers.push(`<g>${repeat(n,i=>`<g transform="rotate(${fmt(i*360/n)})"><g transform="translate(0 ${fmt(-66*sp)})">${linePath(hexagonD(18),i%2?p.accent:p.ink,1.8)}</g></g>`)}<circle r="${fmt(49*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 7" opacity=".6"/></g>`);
        if(c>=2) layers.push(`<g>${repeat(n,()=>linePath(`M0 ${fmt(-86*sp)}L0 ${fmt(-126*sp)}`,p.soft,1))}<circle r="${fmt(126*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".35"/></g>`);
        if(c>=3) layers.push(`<g transform="rotate(${fmt(phase)})">${linePath(hexGridD(282*sp,35),p.soft,1.15,'opacity=".78"')}</g><circle r="${fmt(154*sp)}" fill="none" stroke="${p.ink}" stroke-width="1.2" opacity=".45"/></g>`);
        if(c>=4) layers.push(`<g>${repeat(n,i=>{const a=i*360/n;const q=polarPoint(284*sp,a);return linePath(`M${polarXY(132*sp,a)}L${fmt(q.x)} ${fmt(q.y)}`,i%2?p.accent:p.ink,1.25,'opacity=".72"');})}${repeat(n,()=>`<g transform="rotate(${fmt(phase)})"><g transform="translate(0 ${fmt(-205*sp)})">${linePath(hexagonD(13),p.accent,1.5)}</g></g>`,180/n)}<circle r="${fmt(286*sp)}" fill="none" stroke="${p.ink}" stroke-width="1.3" opacity=".55"/></g>`);
        if(c>=5) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-296*sp)}" r="${i%2?1.7:2.6}" fill="${i%2?p.accent:p.ink}"/>`,phase)}<circle r="${fmt(302*sp)}" fill="none" stroke="${p.soft}" stroke-width=".9" stroke-dasharray="2 9" opacity=".55"/></g>`);
        return layers;
      }

      function densityCount(s) {
        return Math.max(s.symmetry, Math.round(s.symmetry * (.5 + s.density / 6)));
      }
      function densityAccents(type, s, p) {
        const count = densityCount(s), r = 296;
        if (type === 'cloud') return repeat(count, i => i % 2
          ? `<circle cx="0" cy="${fmt(-r)}" r="1.8" fill="${p.accent}"/>`
          : `<path d="M-5 ${fmt(-r)}Q0 ${fmt(-r+6)} 5 ${fmt(-r)}" fill="none" stroke="${p.ink}" stroke-width="1.2" stroke-linecap="round"/>`);
        if (type === 'lotus' || type === 'baoxiang') return repeat(count, i => `<circle cx="0" cy="${fmt(-r)}" r="${i % 2 ? 1.6 : 2.5}" fill="${i % 2 ? p.accent : p.ink}"/>`);
        if (type === 'meander' || type === 'wanzi') return repeat(count, i => `<rect x="-2.2" y="${fmt(-r-2.2)}" width="4.4" height="4.4" fill="${i % 2 ? p.accent : p.ink}"/>`);
        if (type === 'wave' || type === 'cloudWave') return repeat(count, i => `<circle cx="0" cy="${fmt(-r + (i % 2 ? 2 : 0))}" r="${i % 2 ? 1.5 : 2.4}" fill="${i % 2 ? p.soft : p.ink}"/>`);
        if (type === 'ruyiMeander') return repeat(count, i => `<path d="M-4 ${fmt(-r)}Q0 ${fmt(-r+5)} 4 ${fmt(-r)}" fill="none" stroke="${i%2?p.accent:p.ink}" stroke-width="1.2" stroke-linecap="round"/>`);
        if (type === 'pomegranate' || type === 'cloudLotus' || type === 'lotusWanzi') return repeat(count, i => `<circle cx="0" cy="${fmt(-r)}" r="${i%2?1.6:2.5}" fill="${i%2?p.accent:p.ink}"/>`);
        if (type === 'banana' || type === 'chrysanthemum' || type === 'ruyi') return repeat(count, i => `<g transform="translate(0 ${fmt(-r)}) scale(.24)">${shapePath(type==='banana'?bananaLeafD(20,6):chrysanthemumPetalD(2,24,6,1),'none',i%2?p.accent:p.ink,1.8)}</g>`);
        if (type === 'scrollLotus') return repeat(count, i => `<g transform="rotate(${fmt(i * 360 / count)})"><g transform="translate(0 ${fmt(-r)}) scale(.28)">${shapePath(leafD(28, 8), 'none', i % 2 ? p.accent : p.ink, 1.8)}</g></g>`);
        return repeat(count, i => `<g transform="rotate(${fmt(i * 360 / count)})"><g transform="translate(0 ${fmt(-r)})">${linePath(hexagonD(5), i % 2 ? p.accent : p.ink, 1.1)}</g></g>`);
      }
      function baseCompletionLayer(type, s, p) {
        const n=s.symmetry,sp=.88+s.spacing/100*.12;
        if(type==='lotus') return `<g>${repeat(n,()=>shapePath(lotusPetalD(63*sp,141*sp,27),p.paper,p.ink,2.6)+lotusPetalDetail(70*sp,132*sp,21,p.ink,p.accent,2))}${repeat(n,()=>shapePath(lotusPetalD(67*sp,114*sp,9),p.accent,'none',0,'opacity=".75"'),180/n)}<circle r="${fmt(150*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='cloud') return `<g>${linePath(vineRingD(142*sp,8,n*2,0),p.soft,1.1,'opacity=".7"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-142*sp)}) rotate(${i%2?7:-7})">${cloudCluster(p,Math.min(.72,2*Math.PI*142*sp/n/165),i%2?-1:1,p.ink,true)}</g>`)}<circle r="${fmt(184*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='meander') return `<g>${linePath(continuousMeanderD(92*sp,136*sp,n,0),p.ink,2.2,'style="stroke-linejoin:miter"')}<circle r="${fmt(145*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='wave') return `<g>${linePath(waveRingD(108*sp,20,n,180/n),p.ink,2.1)}${repeat(n,i=>`<g transform="rotate(${fmt((i+.5)*360/n)})"><g transform="translate(0 ${fmt(-118*sp)})">${linePath(waveScrollD(18),p.accent,1.4)}</g></g>`)}<circle r="${fmt(145*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='baoxiang') return `<g>${repeat(n,()=>shapePath(baoxiangPetalD(62*sp,139*sp,25),p.paper,p.ink,2.5)+baoxiangPetalDetail(70*sp,130*sp,18,p.accent))}<circle r="${fmt(150*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='scrollLotus') return `<g>${linePath(vineRingD(96*sp,13,n,0),p.ink,2.1)}${repeat(n,i=>`<g transform="rotate(${fmt((i+.5)*360/n)})"><g transform="translate(0 ${fmt(-96*sp)})">${scrollingLotusFlower(p,.68)}</g></g>`)}<circle r="${fmt(132*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='wanzi') return `<g>${repeat(n*2,i=>`<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-143*sp)})">${linePath(wanziMotifD(34),p.accent,1.9,'style="stroke-linejoin:miter"')}</g></g>`)}<circle r="${fmt(170*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='ruyi') return `<g>${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-108*sp)})">${ruyiMotif(p,.29,i%2?p.accent:p.ink,i%2?-1:1)}</g>`)}<circle r="${fmt(150*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='pomegranate') return `<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-116*sp)})">${pomegranateMotif(p,.38,false)}</g>`)}<circle r="${fmt(150*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".6"/></g>`;
        if(type==='banana') return `<g>${repeat(n,i=>`<g transform="rotate(${fmt(i*360/n)})">${shapePath(bananaLeafD(224*sp,34),p.paper,p.ink,2.1)}${bananaLeafDetail(224*sp,34,p.ink,p.accent)}</g>`)}<circle r="${fmt(238*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`;
        if(type==='chrysanthemum') return `<g>${repeat(n,i=>shapePath(chrysanthemumPetalD(62*sp,208*sp,15,-1),p.paper,p.ink,2)+linePath(`M0 ${fmt(-70*sp)} Q7 ${fmt(-130*sp)} -3 ${fmt(-196*sp)}`,p.accent,1.1))}<circle r="${fmt(220*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`;
        if(type==='cloudLotus') return `<g>${cloudLotusRing(178*sp,n,180/n,.46,.25,p.ink,p)}<circle r="${fmt(220*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`;
        if(type==='ruyiMeander') return `<g>${linePath(continuousMeanderD(104*sp,150*sp,n*2,0),p.ink,2,'style="stroke-linejoin:miter"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-127*sp)}) rotate(180)">${ruyiMotif(p,.2,p.accent)}</g>`)}<circle r="${fmt(168*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`;
        if(type==='cloudWave') return `<g>${cloudWaveRing(126*sp,20,n*2,180/n,.12,p.ink,p)}<circle r="${fmt(158*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`;
        if(type==='lotusWanzi') return `<g>${repeat(n,()=>shapePath(lotusPetalD(94*sp,154*sp,21),p.paper,p.ink,2.1)+lotusPetalDetail(101*sp,146*sp,15,p.accent,p.ink,1))}${linePath(continuousMeanderD(168*sp,206*sp,n*2,180/n),p.ink,1.8,'style="stroke-linejoin:miter"')}<circle r="${fmt(220*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".55"/></g>`;
        return `<g transform="rotate(0)">${linePath(hexGridD(165*sp,35),p.soft,1.1,'opacity=".8"')}</g><circle r="${fmt(170*sp)}" fill="none" stroke="${p.accent}" stroke-width="1" opacity=".4"/></g>`;
      }
      function extraLayers(type, s, p) {
        const c = s.complexity;
        if (c === 1) return [baseCompletionLayer(type, s, p)];
        if (c < 6) return [];
        const n = s.symmetry, sp = .88 + s.spacing / 100 * .12, layers = [];
        if (type === 'cloud') {
          if (c >= 6) layers.push(`<g>${repeat(n,()=>`<g transform="translate(0 ${fmt(-92*sp)}) scale(.16)">${linePath(ruyiCloudCurlsD(),p.accent,4,'vector-effect="non-scaling-stroke"')}</g>`)}</g>`);
          if (c >= 7) layers.push(`<g>${linePath(vineRingD(184*sp,10,n*2,180/n),p.accent,1,'opacity=".55"')}${repeat(n,i=>`<g transform="translate(0 ${fmt(-184*sp)}) rotate(${i%2?-12:12})">${cloudCluster(p,Math.min(.46,2*Math.PI*184*sp/n/165),i%2?1:-1,p.accent,false)}</g>`)}</g>`);
          if (c >= 8) layers.push(`<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-248*sp)}) rotate(${i%2?16:-16})">${cloudCluster(p,Math.min(.36,2*Math.PI*248*sp/n/165),i%2?-1:1,i%2?p.ink:p.accent,false)}</g>`)}</g>`);
          if (c >= 9) layers.push(`<g><circle r="${fmt(282*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".7"/>${repeat(n,()=>`<path d="M-7 ${fmt(-282*sp)}Q0 ${fmt(-274*sp)} 7 ${fmt(-282*sp)}" fill="none" stroke="${p.accent}" stroke-width="1.1"/>`)}</g>`);
          if (c >= 10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.ink}" stroke-width="1.1" opacity=".55"/><circle r="${fmt(292*sp)}" fill="none" stroke="${p.accent}" stroke-width=".8" opacity=".5"/></g>`);
        } else if (type === 'lotus') {
          if (c >= 6) layers.push(`<g>${repeat(n, () => shapePath(lotusPetalD(96*sp, 119*sp, 10), p.accent, p.accent, 1.3, 'fill-opacity=".1"'), 180/n)}</g>`);
          if (c >= 7) layers.push(`<g>${repeat(n, () => `<g transform="rotate(${fmt(180/n)})"><g transform="translate(0 ${fmt(-214*sp)}) scale(.42)">${shapePath(leafD(48, 13), p.paper, p.ink, 1.8)}${linePath('M0 -3V-40', p.accent, 1.1)}</g></g>`)}</g>`);
          if (c >= 8) layers.push(`<g>${repeat(n, () => shapePath(lotusPetalD(244*sp, 268*sp, 13), 'none', p.accent, 1.5), 180/n)}</g>`);
          if (c >= 9) layers.push(`<g><circle r="${fmt(276*sp)}" fill="none" stroke="${p.ink}" stroke-width="1" opacity=".5"/><circle r="${fmt(284*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" opacity=".55"/></g>`);
          if (c >= 10) layers.push(`<g>${repeat(n*2, i => `<path d="M-4 ${fmt(-289*sp)}Q0 ${fmt(-285*sp)} 4 ${fmt(-289*sp)}" fill="none" stroke="${i%2?p.accent:p.ink}" stroke-width="1"/>`)}</g>`);
        } else if (type === 'meander') {
          if (c >= 6) layers.push(`<g>${linePath(continuousMeanderD(80*sp, 90*sp, n, 0), p.accent, 1.7, 'style="stroke-linejoin:miter"')}</g>`);
          if (c >= 7) layers.push(`<g>${linePath(continuousMeanderD(140*sp, 150*sp, n*2, 180/n), p.ink, 1.6, 'style="stroke-linejoin:miter"')}</g>`);
          if (c >= 8) layers.push(`<g>${linePath(continuousMeanderD(250*sp, 263*sp, n*2, 0), p.accent, 1.8, 'style="stroke-linejoin:miter"')}</g>`);
          if (c >= 9) layers.push(`<g>${linePath(continuousMeanderD(292*sp, 300*sp, n, 180/n), p.ink, 1.5, 'style="stroke-linejoin:miter"')}</g>`);
          if (c >= 10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.soft}" stroke-width=".8" stroke-dasharray="2 7" opacity=".6"/></g>`);
        } else if (type === 'wave') {
          if (c >= 6) layers.push(`<g>${linePath(waveRingD(86*sp, 10, n, 180/n), p.soft, 1.2)}</g>`);
          if (c >= 7) layers.push(`<g>${linePath(waveRingD(135*sp, 12, n*2, 0), p.soft, 1.15)}</g>`);
          if (c >= 8) layers.push(`<g>${linePath(waveRingD(190*sp, 14, n, 180/n), p.accent, 1.5)}</g>`);
          if (c >= 9) layers.push(`<g>${linePath(waveRingD(285*sp, 10, n*2, 0), p.ink, 1.4)}</g>`);
          if (c >= 10) layers.push(`<g>${repeat(n*2, i => `<circle cx="0" cy="${fmt(-288*sp)}" r="${i%2?1.4:2.2}" fill="${i%2?p.soft:p.accent}"/>`)}</g>`);
        } else if (type === 'baoxiang') {
          if (c >= 6) layers.push(`<g>${repeat(n*2, i => `<circle cx="0" cy="${fmt(-104*sp)}" r="${i%2?1.5:2.3}" fill="${i%2?p.accent:p.ink}"/>`, 180/n)}</g>`);
          if (c >= 7) layers.push(`<g>${repeat(n, () => `<g transform="translate(0 ${fmt(-214*sp)}) scale(.4)">${shapePath(leafD(46, 12), 'none', p.accent, 1.8)}</g>`, 180/n)}</g>`);
          if (c >= 8) layers.push(`<g>${repeat(n, () => shapePath(baoxiangPetalD(244*sp, 268*sp, 12), 'none', p.accent, 1.5), 180/n)}</g>`);
          if (c >= 9) layers.push(`<g><circle r="${fmt(276*sp)}" fill="none" stroke="${p.ink}" stroke-width="1" opacity=".5"/><circle r="${fmt(284*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" opacity=".55"/></g>`);
          if (c >= 10) layers.push(`<g>${repeat(n*2, i => `<circle cx="0" cy="${fmt(-289*sp)}" r="${i%2?1.5:2.3}" fill="${i%2?p.accent:p.ink}"/>`)}</g>`);
        } else if (type === 'scrollLotus') {
          if (c >= 6) layers.push(`<g>${repeat(n*2, i => `<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-130*sp)}) rotate(${i%2?48:-48}) scale(.38)">${shapePath(leafD(38, 10), 'none', p.accent, 1.8)}</g></g>`)}</g>`);
          if (c >= 7) layers.push(`<g>${repeat(n, () => `<path d="M-8 ${fmt(-200*sp)}Q0 ${fmt(-188*sp)} 8 ${fmt(-200*sp)}" fill="none" stroke="${p.ink}" stroke-width="1.3"/>`, 180/n)}</g>`);
          if (c >= 8) layers.push(`<g>${repeat(n, () => `<g transform="translate(0 ${fmt(-260*sp)})">${scrollingLotusFlower(p, .42)}</g>`, 180/n)}</g>`);
          if (c >= 9) layers.push(`<g>${linePath(vineRingD(280*sp, 7, n*2, 0), p.soft, 1.1)}</g>`);
          if (c >= 10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" opacity=".55"/></g>`);
        } else if (type === 'wanzi') {
          if (c >= 6) layers.push(`<g>${repeat(n, () => `<g transform="translate(0 ${fmt(-110*sp)})">${linePath(wanziMotifD(30), p.accent, 1.7, 'style="stroke-linejoin:miter"')}</g>`)}</g>`);
          if (c >= 7) layers.push(`<g>${repeat(n*2, () => `<g transform="translate(0 ${fmt(-178*sp)})">${linePath(wanziMotifD(24), p.ink, 1.5, 'style="stroke-linejoin:miter"')}</g>`)}</g>`);
          if (c >= 8) layers.push(`<g>${repeat(n, () => `<g transform="translate(0 ${fmt(-245*sp)})">${linePath(wanziMotifD(28), p.accent, 1.6, 'style="stroke-linejoin:miter"')}</g>`)}</g>`);
          if (c >= 9) layers.push(`<g>${repeat(n*2, () => `<g transform="translate(0 ${fmt(-285*sp)})">${linePath(wanziMotifD(18), p.ink, 1.3, 'style="stroke-linejoin:miter"')}</g>`)}</g>`);
          if (c >= 10) layers.push(`<g><circle r="${fmt(291*sp)}" fill="none" stroke="${p.soft}" stroke-width=".8" stroke-dasharray="2 7" opacity=".6"/></g>`);
        } else if (type === 'ruyi') {
          if(c>=6) layers.push(`<g>${repeat(n,()=>`<g transform="translate(0 ${fmt(-86*sp)}) scale(.14)">${linePath(ruyiCloudCurlsD(),p.accent,4,'vector-effect="non-scaling-stroke"')}</g>`)}</g>`);
          if(c>=7) layers.push(`<g>${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-208*sp)}) rotate(180)">${ruyiMotif(p,.26,i%2?p.accent:p.ink,i%2?-1:1)}</g>`)}</g>`);
          if(c>=8) layers.push(`<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-272*sp)})">${ruyiMotif(p,.36,p.accent,i%2?-1:1)}</g>`)}</g>`);
          if(c>=9) layers.push(`<g><circle r="${fmt(282*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".65"/></g>`);
          if(c>=10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.ink}" stroke-width="1" opacity=".5"/><circle r="${fmt(292*sp)}" fill="none" stroke="${p.accent}" stroke-width=".8" opacity=".5"/></g>`);
        } else if (type === 'pomegranate') {
          if(c>=6) layers.push(`<g>${repeat(n*2,i=>`<circle cx="0" cy="${fmt(-88*sp)}" r="${i%2?1.6:2.5}" fill="${i%2?p.accent:p.ink}"/>`,180/n)}</g>`);
          if(c>=7) layers.push(`<g>${repeat(n*2,i=>`<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-208*sp)}) rotate(${i%2?58:-58}) scale(.48)">${shapePath(leafD(48,14),'none',p.accent,1.7)}</g></g>`)}</g>`);
          if(c>=8) layers.push(`<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-272*sp)})">${pomegranateMotif(p,.26,false)}</g>`)}</g>`);
          if(c>=9) layers.push(`<g><circle r="${fmt(282*sp)}" fill="none" stroke="${p.soft}" stroke-width="1" stroke-dasharray="2 8" opacity=".65"/></g>`);
          if(c>=10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.ink}" stroke-width="1" opacity=".5"/></g>`);
        } else if (type === 'banana') {
          if(c>=6) layers.push(`<g>${repeat(n*2,i=>`<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-82*sp)}) rotate(180) scale(.34)">${shapePath(bananaLeafD(62,16),'none',p.accent,1.6)}</g></g>`)}</g>`);
          if(c>=7) layers.push(`<g>${repeat(n,i=>`<g transform="rotate(${fmt((i+.5)*360/n)})"><g transform="translate(0 ${fmt(-154*sp)}) rotate(180) scale(.5)">${shapePath(bananaLeafD(74,18),'none',p.ink,1.5)}${bananaLeafDetail(74,18,p.ink,p.accent)}</g></g>`)}</g>`);
          if(c>=8) layers.push(`<g>${repeat(n*2,i=>`<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-236*sp)}) rotate(180) scale(.42)">${shapePath(bananaLeafD(66,15),p.accent,p.accent,1.3,'fill-opacity=".08"')}</g></g>`)}</g>`);
          if(c>=9) layers.push(`<g>${repeat(n,i=>linePath(`M${polarXY(150*sp,i*360/n)}L${polarXY(280*sp,i*360/n)}`,p.soft,.85))}</g>`);
          if(c>=10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.ink}" stroke-width="1" opacity=".5"/></g>`);
        } else if (type === 'chrysanthemum') {
          if(c>=6) layers.push(`<g>${repeat(n*2,i=>shapePath(chrysanthemumPetalD(24*sp,92*sp,7,i%2?1:-1),'none',p.accent,1.35))}</g>`);
          if(c>=7) layers.push(`<g>${repeat(n*2,i=>shapePath(chrysanthemumPetalD(88*sp,156*sp,9,i%2?1:-1),'none',p.ink,1.35),180/n)}</g>`);
          if(c>=8) layers.push(`<g>${repeat(n*3,i=>shapePath(chrysanthemumPetalD(150*sp,232*sp,6.5,i%2?1:-1),'none',p.accent,1.2))}</g>`);
          if(c>=9) layers.push(`<g>${repeat(n*3,i=>shapePath(chrysanthemumPetalD(228*sp,282*sp,5,i%2?1:-1),'none',p.ink,1.15))}</g>`);
          if(c>=10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" opacity=".5"/></g>`);
        } else if (type === 'cloudLotus') {
          if(c>=6) layers.push(`<g>${repeat(n*2,i=>`<g transform="rotate(${fmt(i*180/n)})"><g transform="translate(0 ${fmt(-82*sp)}) scale(.13)">${linePath(ruyiCloudCurlsD(),p.accent,4,'vector-effect="non-scaling-stroke"')}</g></g>`)}</g>`);
          if(c>=7) layers.push(`<g>${cloudLotusRing(214*sp,n*2,180/n,.2,.1,p.ink,p)}</g>`);
          if(c>=8) layers.push(`<g>${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-276*sp)})">${cloudMotif(p,.16,i%2?-1:1,p.accent,false)}</g>`)}</g>`);
          if(c>=9) layers.push(`<g>${linePath(vineRingD(284*sp,5,n*2,0),p.soft,1)}</g>`);
          if(c>=10) layers.push(`<g><circle r="${fmt(289*sp)}" fill="none" stroke="${p.ink}" stroke-width=".9" opacity=".5"/></g>`);
        } else if (type === 'ruyiMeander') {
          if(c>=6) layers.push(`<g>${linePath(continuousMeanderD(92*sp,101*sp,n,0),p.accent,1.4,'style="stroke-linejoin:miter"')}</g>`);
          if(c>=7) layers.push(`<g>${linePath(continuousMeanderD(156*sp,165*sp,n*2,180/n),p.ink,1.4,'style="stroke-linejoin:miter"')}</g>`);
          if(c>=8) layers.push(`<g>${linePath(continuousMeanderD(222*sp,231*sp,n*2,0),p.accent,1.4,'style="stroke-linejoin:miter"')}</g>`);
          if(c>=9) layers.push(`<g>${linePath(continuousMeanderD(286*sp,295*sp,n,180/n),p.ink,1.3,'style="stroke-linejoin:miter"')}</g>`);
          if(c>=10) layers.push(`<g>${repeat(n,i=>`<g transform="translate(0 ${fmt(-278*sp)}) rotate(180)">${ruyiMotif(p,.18,p.accent)}</g>`)}</g>`);
        } else if (type === 'cloudWave') {
          if(c>=6) layers.push(`<g>${cloudWaveRing(90*sp,12,n,180/n,.1,p.soft,p)}</g>`);
          if(c>=7) layers.push(`<g>${cloudWaveRing(154*sp,18,n*2,0,.1,p.soft,p)}</g>`);
          if(c>=8) layers.push(`<g>${cloudWaveRing(220*sp,20,n,180/n,.12,p.accent,p)}</g>`);
          if(c>=9) layers.push(`<g>${cloudWaveRing(282*sp,12,n*2,0,.09,p.ink,p)}</g>`);
          if(c>=10) layers.push(`<g><circle r="${fmt(289*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" stroke-dasharray="2 8" opacity=".55"/></g>`);
        } else if (type === 'lotusWanzi') {
          if(c>=6) layers.push(`<g>${repeat(n,()=>shapePath(lotusPetalD(30*sp,82*sp,11),p.accent,p.accent,1.2,'fill-opacity=".08"'),180/n)}</g>`);
          if(c>=7) layers.push(`<g>${repeat(n*2,i=>`<g transform="translate(0 ${fmt(-132*sp)})">${linePath(wanziMotifD(22),p.accent,1.3,'style="stroke-linejoin:miter"')}</g>`)}</g>`);
          if(c>=8) layers.push(`<g>${repeat(n,()=>shapePath(lotusPetalD(168*sp,216*sp,14),'none',p.ink,1.4),180/n)}</g>`);
          if(c>=9) layers.push(`<g>${linePath(continuousMeanderD(278*sp,290*sp,n*2,180/n),p.ink,1.4,'style="stroke-linejoin:miter"')}</g>`);
          if(c>=10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.accent}" stroke-width=".9" opacity=".5"/></g>`);
        } else {
          if (c >= 6) layers.push(`<g>${linePath(hexagonD(150*sp), p.accent, 1.2)}</g>`);
          if (c >= 7) layers.push(`<g>${linePath(hexagonD(220*sp), p.ink, 1.1)}</g>`);
          if (c >= 8) layers.push(`<g>${linePath(hexagonD(280*sp), p.accent, 1.2)}</g>`);
          if (c >= 9) layers.push(`<g>${repeat(n, i => linePath(`M${polarXY(150*sp, i*360/n)}L${polarXY(280*sp, i*360/n)}`, p.soft, .9))}</g>`);
          if (c >= 10) layers.push(`<g><circle r="${fmt(288*sp)}" fill="none" stroke="${p.ink}" stroke-width=".9" opacity=".5"/></g>`);
        }
        return layers;
      }
      function withExtendedLayers(type, builder) {
        return (s, p) => {
          const layers = builder(s, p);
          layers.push(...extraLayers(type, s, p));
          const accents = densityAccents(type, s, p);
          if (accents) layers[layers.length - 1] += accents;
          return layers;
        };
      }
      const BUILDERS={
        cloud:withExtendedLayers('cloud',cloudLayers),
        lotus:withExtendedLayers('lotus',lotusLayers),
        meander:withExtendedLayers('meander',meanderLayers),
        wave:withExtendedLayers('wave',waveLayers),
        baoxiang:withExtendedLayers('baoxiang',baoxiangLayers),
        scrollLotus:withExtendedLayers('scrollLotus',scrollingLotusLayers),
        wanzi:withExtendedLayers('wanzi',wanziLayers),
        guibei:withExtendedLayers('guibei',guibeiLayers),
        ruyi:withExtendedLayers('ruyi',ruyiLayers),
        pomegranate:withExtendedLayers('pomegranate',pomegranateLayers),
        banana:withExtendedLayers('banana',bananaLeafLayers),
        chrysanthemum:withExtendedLayers('chrysanthemum',chrysanthemumLayers),
        cloudLotus:withExtendedLayers('cloudLotus',cloudLotusLayers),
        ruyiMeander:withExtendedLayers('ruyiMeander',ruyiMeanderLayers),
        cloudWave:withExtendedLayers('cloudWave',cloudWaveLayers),
        lotusWanzi:withExtendedLayers('lotusWanzi',lotusWanziLayers)
      };

      function meanderUnitD(size = 64) {
        const s = size;
        return `M ${fmt(-s*.5)} ${fmt(s*.42)} V ${fmt(-s*.42)} H ${fmt(s*.22)} V ${fmt(-s*.12)} H ${fmt(-s*.16)} V ${fmt(s*.14)} H ${fmt(s*.04)} V ${fmt(-s*.26)} H ${fmt(s*.5)}`;
      }
      function motifUnit(type, p, filled = true) {
        const fill = filled ? p.paper : 'none';
        if (type === 'cloud') return cloudMotif(p, .58, 1, p.ink, filled);
        if (type === 'lotus') return `<g>${repeat(6, () => shapePath(lotusPetalD(5, 34, 10), fill, p.ink, 2) + lotusPetalDetail(8, 31, 7, p.ink, p.accent, 1))}<circle r="7" fill="${p.accent}" stroke="${p.ink}" stroke-width="1.4"/></g>`;
        if (type === 'meander') return linePath(meanderUnitD(62), p.ink, 2.5, 'style="stroke-linejoin:miter"') + `<rect x="-5" y="-5" width="10" height="10" fill="${p.accent}"/>`;
        if (type === 'wave') return linePath(waveScrollD(58), p.ink, 2.4) + `<circle cx="-18" cy="-18" r="2.4" fill="${p.accent}"/><circle cx="20" cy="-12" r="1.8" fill="${p.soft}"/>`;
        if (type === 'baoxiang') return `<g>${repeat(8, () => shapePath(baoxiangPetalD(6, 34, 9), fill, p.ink, 1.8) + baoxiangPetalDetail(9, 30, 6, p.accent))}<circle r="7" fill="${p.accent}"/></g>`;
        if (type === 'scrollLotus') return `<g>${scrollingLotusFlower(p, .9)}<g transform="translate(23 18) rotate(48) scale(.55)">${shapePath(leafD(42, 12), p.accent, p.ink, 1.5, 'fill-opacity=".12"')}${linePath('M0 0V-35', p.ink, 1)}</g></g>`;
        if (type === 'wanzi') return linePath(wanziMotifD(58), p.ink, 2.5, 'style="stroke-linejoin:miter"') + `<rect x="-5" y="-5" width="10" height="10" fill="${p.accent}"/>`;
        if (type === 'guibei') return linePath(hexagonD(32), p.ink, 2.2) + linePath(hexagonD(19), p.accent, 1.3) + `<circle r="4" fill="${p.ink}"/>`;
        if (type === 'ruyi') return ruyiMotif(p, .55, p.ink, 1);
        if (type === 'pomegranate') return pomegranateMotif(p, .55, true);
        if (type === 'banana') return shapePath(bananaLeafD(76, 20), fill, p.ink, 2) + bananaLeafDetail(76, 20, p.ink, p.accent);
        if (type === 'chrysanthemum') return `<g>${repeat(10, i => shapePath(chrysanthemumPetalD(6, 36, 7, i % 2 ? 1 : -1), fill, p.ink, 1.6))}<circle r="6" fill="${p.accent}"/></g>`;
        if (type === 'cloudLotus') return `<g><g transform="translate(-20 8) scale(.62)">${cloudMotif(p, .42, 1, p.accent, filled)}</g><g transform="translate(14 -6)">${scrollingLotusFlower(p, .62)}</g></g>`;
        if (type === 'ruyiMeander') return `<g>${linePath(meanderUnitD(56), p.ink, 2.2, 'style="stroke-linejoin:miter"')}<g transform="translate(0 -2) scale(.55)">${ruyiMotif(p, .34, p.accent)}</g></g>`;
        if (type === 'cloudWave') return `<g>${linePath(waveScrollD(56), p.ink, 2.2)}<g transform="translate(4 -18) scale(.55)">${cloudMotif(p, .34, 1, p.accent, filled)}</g></g>`;
        if (type === 'lotusWanzi') return `<g>${scrollingLotusFlower(p, .72)}${linePath(wanziMotifD(54), p.accent, 1.5, 'style="stroke-linejoin:miter"')}</g>`;
        return medallion(p);
      }

  root.motifs = {
    lotusPetalD,
    lotusPetalDetail,
    lotusSeedpod,
    ruyiCloudD,
    ruyiCloudTailD,
    ruyiCloudCurlsD,
    cloudMotif,
    cloudCluster,
    continuousMeanderD,
    waveRingD,
    waveScrollD,
    lotusLayers,
    cloudLayers,
    meanderLayers,
    waveLayers,
    baoxiangPetalD,
    baoxiangPetalDetail,
    baoxiangLayers,
    vineRingD,
    leafD,
    scrollingLotusFlower,
    scrollingLotusLayers,
    ruyiMotif,
    ruyiLayers,
    pomegranateBodyD,
    pomegranateMotif,
    pomegranateLayers,
    bananaLeafD,
    bananaLeafDetail,
    bananaLeafLayers,
    chrysanthemumPetalD,
    chrysanthemumLayers,
    cloudLotusRing,
    cloudLotusLayers,
    ruyiMeanderLayers,
    cloudWaveRing,
    cloudWaveLayers,
    lotusWanziLayers,
    wanziMotifD,
    wanziLayers,
    hexagonD,
    hexGridD,
    guibeiLayers,
    densityCount,
    densityAccents,
    baseCompletionLayer,
    extraLayers,
    withExtendedLayers,
    BUILDERS,
    meanderUnitD,
    motifUnit
  };
})();
