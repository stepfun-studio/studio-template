/* Pattern Lab configuration: palettes, motif metadata, defaults and hierarchy options. */
(function () {
  'use strict';
  const root = window.PatternLab = window.PatternLab || {};
      const PALETTES = {
        blue: { name: '青花', en: 'BLUE & WHITE', ink: '#234C70', accent: '#B85C38', soft: '#8FA9BC', faint: '#DCE4E8', paper: '#F8F5EE' },
        cinnabar: { name: '朱砂', en: 'CINNABAR', ink: '#A64432', accent: '#C28C45', soft: '#CF9B83', faint: '#EAD6C8', paper: '#FAF2E8' },
        ink: { name: '墨色', en: 'INK WASH', ink: '#272A2C', accent: '#6E7771', soft: '#A4A69F', faint: '#D9D8D0', paper: '#F4F1E9' },
        gold: { name: '鎏金', en: 'GILT', ink: '#896727', accent: '#234C70', soft: '#C1A05E', faint: '#E9DDC1', paper: '#F8F3E6' },
        indigo: { name: '黛青', en: 'DARK INDIGO', ink: '#2F4B4F', accent: '#B06C4A', soft: '#8FA6A0', faint: '#D7E0DC', paper: '#F1F0E6' },
        lotus: { name: '藕荷', en: 'LOTUS PINK', ink: '#7A4E63', accent: '#C08A6A', soft: '#B79AA8', faint: '#EBD9DE', paper: '#FAF1EE' },
        pine: { name: '松绿', en: 'PINE GREEN', ink: '#3F5D46', accent: '#B08A3E', soft: '#93A58C', faint: '#DDE3D4', paper: '#F3F1E5' },
        autumn: { name: '秋香', en: 'AUTUMN GOLD', ink: '#7A6A2F', accent: '#A44B32', soft: '#B7A86A', faint: '#EAE2C4', paper: '#F8F3DF' }
      };
      const COMPOSITIONS = {
        symmetry: { name: '对称式', en: 'SYMMETRY', desc: '以中轴为骨，左右相成；庄重、平衡，体现严谨的礼序与秩序。', tag: '中轴 · 镜像', params: ['count'] },
        continuous: { name: '连续式', en: 'CONTINUOUS', desc: '母题首尾勾连，沿带式骨式反复展开，形成绵延不断的装饰节奏。', tag: '重复 · 勾连', params: ['count'] },
        radial: { name: '放射式', en: 'RADIAL', desc: '由中心向四周扩散，层环相递，以向心结构形成视觉焦点。', tag: '向心 · 层环', params: ['symmetry', 'rings'] },
        fit: { name: '适合式', en: 'FITTED', desc: '将母题收束于圆、方、菱、扇等轮廓之内，使纹样与外形相互契合。', tag: '轮廓 · 收束', params: ['shape', 'margin', 'rings'] },
        free: { name: '自由式', en: 'FREE', desc: '顺应云势、水势与枝蔓自由舒展，以呼应和留白组织画面。', tag: '流势 · 呼应', params: ['count'] },
        overlap: { name: '重叠式', en: 'OVERLAP', desc: '通过遮挡、穿插与覆压建立前后层次，让母题在叠压中产生空间。', tag: '覆压 · 穿插', params: ['layers', 'overlap'] },
        density: { name: '疏密式', en: 'DENSITY', desc: '以数量、大小与间距变化形成虚实对比，控制画面的节奏与呼吸。', tag: '虚实 · 节奏', params: ['count', 'contrast'] },
        gradient: { name: '渐变式', en: 'GRADIENT', desc: '让大小、方向与浓淡循序渐变，以方向性变化增强视觉动感。', tag: '循序 · 动感', params: ['count', 'gradient'] }
      };
      const COMPOSITION_DEFAULTS = {
        cloud: 'radial', lotus: 'radial', meander: 'continuous', wave: 'continuous',
        baoxiang: 'radial', scrollLotus: 'free', wanzi: 'continuous', guibei: 'continuous',
        ruyi: 'symmetry', pomegranate: 'radial', banana: 'radial', chrysanthemum: 'radial',
        cloudLotus: 'free', ruyiMeander: 'continuous', cloudWave: 'continuous', lotusWanzi: 'radial'
      };
      const HIERARCHY_OPTIONS = {
        auxiliary: { label: '辅助纹样', options: [['none','无'],['cloud','祥云'],['ruyi','如意'],['scrollLotus','卷草'],['wave','水波']] },
        border: { label: '边缘纹样', options: [['none','无'],['meander','回纹'],['wanzi','万字'],['wave','水波'],['ruyi','如意']] },
        accent: { label: '点缀元素', options: [['none','无'],['dots','圆点'],['seeds','花蕊'],['seal','印章']] },
        background: { label: '背景元素', options: [['none','无'],['cloud','云纹'],['wave','水纹'],['geometry','几何']] }
      };
      const PATTERNS = {
        cloud: {
          index: '01', name: '祥云纹', en: 'AUSPICIOUS CLOUD', phrase: '如意流转',
          unit: '如意云头', skeleton: '放射适合纹样', organization: '云尾穿插 · 虚实相生',
          reference: '敦煌藻井 · 如意云气', referenceEn: 'DUNHUANG ORNAMENT',
          principle: '云头大小相从，云尾勾连成气；组团错层排列，在放射骨式中形成流动留白。',
          preset: { symmetry: 16, complexity: 5, spacing: 100 },
          desc: '以大小云头组团相从，云尾勾连成气，错层排列于放射骨式中，形成流动留白。'
        },
        lotus: {
          index: '02', name: '莲花纹', en: 'LOTUS', phrase: '清净和合',
          unit: '中轴莲瓣', skeleton: '层叠适合纹样', organization: '莲蓬定心 · 花瓣避让',
          reference: '唐代莲花尊 · 莲瓣纹', referenceEn: 'TANG LOTUS PETAL',
          principle: '莲蓬定心，花瓣沿中轴层叠覆压，以瓣脉和空隙区分前后。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以莲蓬定心，莲瓣中轴对称层叠展开，花萼与侧瓣相互避让。'
        },
        meander: {
          index: '03', name: '回纹', en: 'MEANDER', phrase: '绵延不绝',
          unit: '方形回环', skeleton: '环形连续骨式', organization: '勾连相接 · 层层回环',
          reference: '商周青铜 · 勾连雷纹', referenceEn: 'BRONZE KEY FRET',
          principle: '以方折回环为母题，单元首尾勾连，形成连续不断的装饰带。',
          preset: { symmetry: 8, complexity: 4, spacing: 100 },
          desc: '以方形回环为母题，沿环形骨式勾连相接，形成连续不断的装饰带。'
        },
        wave: {
          index: '04', name: '海浪纹', en: 'OCEAN WAVE', phrase: '生生不息',
          unit: '卷浪水舌', skeleton: '同心连续纹样', organization: '水波为骨 · 卷浪为饰',
          reference: '明清官窑 · 海水江崖', referenceEn: 'IMPERIAL SEA WAVE',
          principle: '以同心水波为骨，卷浪伏于波峰，泡沫点染虚实，层层推涌。',
          preset: { symmetry: 8, complexity: 5, spacing: 102 },
          desc: '以同心水波为骨，卷浪为饰，波峰、涡卷与泡沫虚实相间。'
        },
        baoxiang: {
          index: '05', name: '宝相花', en: 'BAOXIANG FLOWER', phrase: '圆满庄严',
          unit: '复合团花', skeleton: '向心适合纹样', organization: '多瓣复合 · 珠光环绕',
          reference: '隋唐织锦 · 宝相团花', referenceEn: 'SUI–TANG ROSETTE',
          principle: '集合莲、牡丹与如意特征，以复合花瓣和珠饰构成理想化的团花。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以复合莲瓣构成向心团花，层瓣覆压，珠饰环绕，取宝相圆满之意。'
        },
        scrollLotus: {
          index: '06', name: '缠枝莲', en: 'SCROLLING LOTUS', phrase: '枝繁花长',
          unit: '莲花与卷草', skeleton: '枝蔓连续骨式', organization: '花叶相间 · 顺势生长',
          reference: '元青花 · 缠枝莲', referenceEn: 'YUAN BLUE & WHITE',
          principle: '以 S 形枝蔓串联花朵，叶片顺应枝势，形成连绵不断的生长节奏。',
          preset: { symmetry: 8, complexity: 4, spacing: 104 },
          desc: '以连续枝蔓串联莲花与卷叶，花叶相间、顺势生长，形成绵延装饰。'
        },
        wanzi: {
          index: '07', name: '万字纹', en: 'WANZI FRET', phrase: '万福绵长',
          unit: '四臂方折', skeleton: '四方连续骨式', organization: '四臂相扣 · 周而复始',
          reference: '明清织物 · 万字不断头', referenceEn: 'ENDLESS WANZI',
          principle: '以四臂方折构成万字单元，单元相扣成带，取绵延不断之意。',
          preset: { symmetry: 8, complexity: 4, spacing: 100 },
          desc: '以四臂方折构成万字单元，沿环形骨式相扣，形成周而复始的装饰带。'
        },
        guibei: {
          index: '08', name: '龟背纹', en: 'TORTOISE SHELL', phrase: '六合同春',
          unit: '六出龟甲', skeleton: '六边连续骨架', organization: '六出交叠 · 向心收束',
          reference: '汉代织物 · 龟背六出', referenceEn: 'HAN HEXAGONAL LATTICE',
          principle: '以正六边形为基本单元，邻边共用、交叠成网，再以向心骨架收束。',
          preset: { symmetry: 6, complexity: 5, spacing: 100 },
          desc: '以正六边形为母题交叠成网，辅以向心骨式，形成严整有序的龟背纹。'
        },
        ruyi: {
          index: '09', name: '如意纹', en: 'RUYI SCEPTER', phrase: '称心如意',
          unit: '如意云首', skeleton: '环形适合纹样', organization: '云首相扣 · 柄尾成环',
          reference: '清代器物 · 如意云头', referenceEn: 'QING RUYI CLOUD',
          principle: '以如意云首为实、柄尾为虚，单元沿环形骨式相扣，取圆满称心之意。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以如意云首为母题，柄尾沿环形骨式相扣，形成称心如意的适合纹样。'
        },
        pomegranate: {
          index: '10', name: '石榴纹', en: 'POMEGRANATE', phrase: '榴开百子',
          unit: '榴果与籽粒', skeleton: '团花适合纹样', organization: '果皮为实 · 籽粒为虚',
          reference: '唐宋织锦 · 石榴多子', referenceEn: 'TANG POMEGRANATE',
          principle: '以丰硕榴果为母题，果皮开光，籽粒成簇，叶片与果实交替构成生机。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以榴果开光、籽粒成簇为母题，叶片与果实相间排列，寓意多子丰饶。'
        },
        banana: {
          index: '11', name: '蕉叶纹', en: 'BANANA LEAF', phrase: '清展长茂',
          unit: '长尖蕉叶', skeleton: '放射适合纹样', organization: '中脉为骨 · 复叶成束',
          reference: '商周青铜 · 蕉叶纹', referenceEn: 'BRONZE BANANA LEAF',
          principle: '以长尖叶片为母题，中脉贯穿，叶脉斜出，多叶成束形成向上舒展的节奏。',
          preset: { symmetry: 12, complexity: 5, spacing: 100 },
          desc: '以长尖蕉叶为母题，中脉贯穿、叶脉斜出，多叶成束形成放射适合纹样。'
        },
        chrysanthemum: {
          index: '12', name: '菊花纹', en: 'CHRYSANTHEMUM', phrase: '寿考维祺',
          unit: '卷舌菊瓣', skeleton: '层叠团花纹样', organization: '长瓣外放 · 卷舌内收',
          reference: '宋代瓷器 · 秋菊缠枝', referenceEn: 'SONG CHRYSANTHEMUM',
          principle: '以细长卷舌瓣为母题，内外数层错位叠压，以花瓣曲率形成柔软团花。',
          preset: { symmetry: 12, complexity: 5, spacing: 100 },
          desc: '以细长卷舌菊瓣为母题，内外数层错位叠压，形成柔软而繁复的团花。'
        },
        cloudLotus: {
          index: '13', name: '云莲纹', en: 'CLOUD–LOTUS', phrase: '云水禅心',
          unit: '莲花与如意云', skeleton: '云蔓放射骨式', organization: '云为枝 · 莲为实',
          reference: '敦煌藻井 × 莲花尊', referenceEn: 'DUNHUANG × TANG LOTUS',
          principle: '以如意云气为枝蔓骨架，以莲花为节点母题，云莲相间形成连续生长。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以如意云气为枝蔓骨架，以莲花为节点，云莲相间、连续生长。'
        },
        ruyiMeander: {
          index: '14', name: '如意回纹', en: 'RUYI MEANDER', phrase: '方圆有度',
          unit: '如意云首与回环', skeleton: '方圆连续骨式', organization: '回纹为骨 · 如意为节',
          reference: '青铜雷纹 × 如意云头', referenceEn: 'BRONZE × RUYI',
          principle: '以方形回环构成连续骨架，在回环节点嵌入如意云首，兼具秩序与柔和。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以方形回环为连续骨架，在节点嵌入如意云首，形成方圆相济的装饰带。'
        },
        cloudWave: {
          index: '15', name: '海浪如意', en: 'CLOUD WAVE', phrase: '海晏河清',
          unit: '卷浪与如意云', skeleton: '同心水波骨式', organization: '水波为骨 · 云气为冠',
          reference: '海水江崖 × 如意云气', referenceEn: 'SEA WAVE × CLOUD',
          principle: '以同心水波为骨，在浪尖冠以如意云气，使水势与云势相互呼应。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以同心水波为骨，在浪尖冠以如意云气，形成海云呼应的连续纹样。'
        },
        lotusWanzi: {
          index: '16', name: '莲花万字', en: 'LOTUS–WANZI', phrase: '莲寿万延',
          unit: '莲花与万字', skeleton: '向心层叠骨式', organization: '莲心定圆 · 万字围带',
          reference: '莲花团花 × 万字不断头', referenceEn: 'LOTUS × ENDLESS WANZI',
          principle: '以莲花层瓣构成向心主体，以万字回环围绕成带，寓意清净与绵延。',
          preset: { symmetry: 8, complexity: 5, spacing: 100 },
          desc: '以莲花层瓣构成向心主体，以万字回环围绕成带，形成清雅绵延的团花。'
        }
      };
      const CROSSOVER_TYPES = new Set(['cloudLotus', 'ruyiMeander', 'cloudWave', 'lotusWanzi']);
      const PRESET_OVERRIDES = {
        cloud: { symmetry: 16, complexity: 7, spacing: 96, density: 6, stitch: true },
        lotus: { complexity: 8, spacing: 100, density: 6 },
        meander: { complexity: 7, spacing: 100, lineWeight: 6, density: 5 },
        wave: { complexity: 8, spacing: 98, density: 7 },
        baoxiang: { complexity: 8, spacing: 100, density: 6 },
        scrollLotus: { complexity: 7, spacing: 96, density: 7 },
        wanzi: { complexity: 7, spacing: 100, lineWeight: 6, density: 5 },
        guibei: { complexity: 8, spacing: 100, lineWeight: 4, density: 5 },
        ruyi: { complexity: 7, spacing: 96, density: 6 },
        pomegranate: { complexity: 8, spacing: 100, density: 7 },
        banana: { complexity: 7, spacing: 98, lineWeight: 4, density: 5 },
        chrysanthemum: { complexity: 8, spacing: 100, density: 7 },
        cloudLotus: { complexity: 8, spacing: 96, density: 7 },
        ruyiMeander: { complexity: 7, spacing: 100, lineWeight: 6, density: 5 },
        cloudWave: { complexity: 8, spacing: 98, density: 7 },
        lotusWanzi: { complexity: 8, spacing: 100, density: 6 }
      };
      Object.entries(PATTERNS).forEach(([type, pattern]) => {
        pattern.category = CROSSOVER_TYPES.has(type) ? 'crossover' : 'traditional';
        pattern.preset = {
          scale: 100, lineWeight: 5, density: 5, palette: 'blue', stitch: false,
          composition: COMPOSITION_DEFAULTS[type], count: 12, rings: 3,
          fitShape: 'circle', fitMargin: 14, overlapLayers: 4, overlap: 55,
          contrast: 65, gradient: 60, auxiliary: 'none', border: 'none', accent: 'none', background: 'none',
          ...pattern.preset, ...PRESET_OVERRIDES[type]
        };
      });
      const DEFAULT_STATE = Object.freeze({
        type: 'lotus', angle: 0, seed: 2472,
        ...PATTERNS.lotus.preset,
        center: Object.freeze({ x: 400, y: 360 })
      });

  root.config = {
    PALETTES,
    COMPOSITIONS,
    COMPOSITION_DEFAULTS,
    HIERARCHY_OPTIONS,
    PATTERNS,
    DEFAULT_STATE
  };
})();
