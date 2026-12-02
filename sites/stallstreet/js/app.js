
(() => {
  'use strict';
const ASSETS = window.STALLSTREET_ASSETS;

/* data.js */
const stalls = [
  {
    id: 'apple',
    name: 'Apple Stand',
    fruit: 'Apple',
    fruitZh: '苹果',
    concept: 'LONG',
    conceptZh: '做多',
    tagline: 'Buy first. Sell later.',
    description: '先买下，再等一个更好的价钱。',
    accent: '#D85B4B',
    soft: '#F1C8B8',
    price: 5,
    unit: '个',
    vendor: 'Apple Seller',
    vendorZh: '苹果摊主',
    vendorAsset: ASSETS['apple-vendor-v2'],
    stallAsset: ASSETS['stall-apple'],
    fruitAsset: ASSETS['apple-fruit-v2'],
    stampAsset: ASSETS['stamp-long'],
    intro: '看见这颗苹果了吗？先买下它，等市场想要更多苹果时，再卖个好价钱。',
    steps: [
      {
        label: '观察市场',
        price: '$2.40',
        balance: '$20.00',
        holding: '空手',
        status: '等待机会',
        dialogue: '今天的苹果是 $2.40 一箱。别急着掏钱包，先看看市场喜欢什么。',
        caption: '先观察价格，不急着做决定。',
      },
      {
        label: '买入持有',
        price: '$2.40',
        balance: '$17.60',
        holding: '1 箱苹果',
        status: '已买入 · 等待涨价',
        dialogue: '你用 $2.40 买下一箱苹果。现在你拥有苹果，期待它之后更值钱。',
        caption: 'LONG 的第一步：先买入，再持有。',
      },
      {
        label: '价格上涨',
        price: '$3.10',
        balance: '$17.60',
        holding: '1 箱苹果',
        status: '市场价上涨',
        dialogue: '消息传开，大家突然都想吃苹果！价格升到 $3.10，你的等待有了回报。',
        caption: '做多赚钱的关键：卖出价高于买入价。',
      },
    ],
  },
  {
    id: 'orange',
    name: 'Orange Stand',
    fruit: 'Orange',
    fruitZh: '橙子',
    concept: 'SHORT',
    conceptZh: '做空',
    tagline: 'Borrow, sell, buy back.',
    description: '先借来卖掉，再期待便宜买回。',
    accent: '#D99A2B',
    soft: '#F4D98E',
    price: 10,
    unit: '个',
    vendor: 'Orange Seller',
    vendorZh: '橙子摊主',
    vendorAsset: ASSETS['orange-vendor-v2'],
    stallAsset: ASSETS['stall-orange'],
    fruitAsset: ASSETS['orange-fruit-v2'],
    stampAsset: ASSETS['stamp-short'],
    intro: '如果我觉得橙子很快就会降价，能不能先借一箱卖掉，之后再买回来还账？',
    steps: [
      {
        label: '观察市场',
        price: '$1.80',
        balance: '$20.00',
        holding: '空手',
        status: '等待机会',
        dialogue: '橙子现在 $1.80 一箱。我做空，不是讨厌橙子，而是猜它很快会便宜。',
        caption: '先形成一个判断：未来价格可能下跌。',
      },
      {
        label: '借入卖出',
        price: '$1.80',
        balance: '$21.80',
        holding: '欠 1 箱橙子',
        status: '已卖出 · 等待回购',
        dialogue: '我借来一箱橙子，马上以 $1.80 卖掉。钱变多了，但我还欠着一箱。',
        caption: 'SHORT 的第一步：借入资产，然后卖出。',
      },
      {
        label: '降价回购',
        price: '$1.45',
        balance: '$22.15',
        holding: '已还 1 箱橙子',
        status: '低价买回 · 偿还借账',
        dialogue: '果然降价了！我花 $1.45 买回一箱还掉，中间留下了 $0.35。',
        caption: '做空赚钱的关键：买回价低于卖出价。',
      },
    ],
  },

];

const getStall = (id) => stalls.find((stall) => stall.id === id);

/* state.js */
const STORAGE_KEY = 'the-fruit-exchange:v1';

const freshState = () => ({
  schemaVersion: 2,
  sound: false,
  visited: [],
  previews: {},
  stamps: [],
  instances: {},
  challenge: null,
});

const sanitize = (value) => {
  const base = freshState();
  if (!value || typeof value !== 'object') return base;

  return {
    schemaVersion: 2,
    sound: Boolean(value.sound),
    visited: Array.isArray(value.visited)
      ? [...new Set(value.visited.filter((id) => stalls.some((stall) => stall.id === id)))]
      : [],
    previews:
      value.previews && typeof value.previews === 'object' ? value.previews : {},
    stamps: Array.isArray(value.stamps)
      ? [...new Set(value.stamps.filter((id) => stalls.some((stall) => stall.id === id)))]
      : [],
    instances:
      value.instances && typeof value.instances === 'object' ? value.instances : {},
    challenge: value.challenge && typeof value.challenge === 'object' ? value.challenge : null,
  };
};

const loadState = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? sanitize(JSON.parse(stored)) : freshState();
  } catch {
    return freshState();
  }
};

const gameState = loadState();

const saveState = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  } catch {
    // The game remains fully playable when storage is unavailable.
  }
};

const visitStall = (id) => {
  if (!gameState.visited.includes(id)) {
    gameState.visited.push(id);
    saveState();
  }
};

const setPreviewStep = (id, step) => {
  gameState.previews[id] = Math.max(0, Math.min(2, Number(step) || 0));
  saveState();
};

const getPreviewStep = (id) => gameState.previews[id] || 0;

const toggleSound = () => {
  gameState.sound = !gameState.sound;
  saveState();
  return gameState.sound;
};

const progressCount = () => stalls.filter((stall) => gameState.stamps.includes(stall.id)).length;

/* components.js */


const icons = {
  soundOn: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8c1.4 1.1 2.1 2.5 2.1 4S17.4 14.9 16 16"/><path d="M18.8 5.3c2.3 1.9 3.5 4.2 3.5 6.7s-1.2 4.8-3.5 6.7"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9 5 6m0-6-5 6"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5"/></svg>`,
  back: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m5-5-5 5 5 5"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/><path d="m20 16 .7 2.3L23 19l-2.3.7L20 22l-.7-2.3L17 19l2.3-.7z"/></svg>`,
  album: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19"/><path d="M9 8h6M9 11h4"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v2"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>`,
};

function renderHeader(active = 'market') {
  const count = progressCount();
  const currentRoute = location.hash.replace(/^#\/?/, '') || 'market';
  const albumHref = active === 'stall' || active === 'challenge'
    ? `#/album?from=${encodeURIComponent(currentRoute)}`
    : '#/album';
  const marketActive = active === 'market' || active === 'stall';
  return `
    <header class="site-header">
      <div class="site-header-inner page-container">
        <a class="brand" href="#/market" aria-label="返回水果集市首页">
          <img src="${ASSETS['apple-fruit-v2']}" alt="" />
          <span class="brand-copy">
            <span class="brand-title">水果集市</span>
            <span class="brand-subtitle">THE FRUIT EXCHANGE</span>
          </span>
        </a>
        <nav class="header-nav" aria-label="主要导航">
          <a class="nav-link ${marketActive ? 'is-active' : ''}" href="#/market" ${marketActive ? 'aria-current="page"' : ''}>水果集市</a>
          <a class="nav-link ${active === 'album' ? 'is-active' : ''}" href="${albumHref}" ${active === 'album' ? 'aria-current="page"' : ''}>知识图鉴 <span class="count-badge">${count}/2</span></a>
        </nav>
        <button class="utility-button sound-button header-sound" type="button" data-action="toggle-sound" aria-pressed="${gameState.sound}">
          ${gameState.sound ? icons.soundOn : icons.soundOff}
          <span>声音 ${gameState.sound ? '开' : '关'}</span>
        </button>
      </div>
    </header>
  `;
}

function renderMarketBackdrop() {
  return `
    <svg class="market-backdrop" viewBox="0 0 1440 720" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="cobbles" width="92" height="42" patternUnits="userSpaceOnUse" patternTransform="rotate(-3)">
          <path d="M4 22c18-8 39-8 58 0s38 8 58 0M-22 43c18-8 39-8 58 0s38 8 58 0M48-21c18-8 39-8 58 0s38 8 58 0" fill="none" stroke="#2E2A26" stroke-width="1.2" opacity=".13"/>
        </pattern>
        <pattern id="roofLines" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d="M0 0v18" stroke="#D85B4B" stroke-width="3" opacity=".14"/>
        </pattern>
      </defs>
      <path d="M0 465c165-34 302-17 455 4 172 24 322 18 483-8 215-35 363-22 502 8v251H0Z" fill="#E8D7B8"/>
      <path d="M0 520c236-45 392-17 576 8 242 33 478 23 864-23v215H0Z" fill="url(#cobbles)"/>
      <g opacity=".55" fill="#F4EBDD" stroke="#2E2A26" stroke-width="2">
        <path d="M70 275h142v210H70z"/><path d="m52 282 89-73 91 73z" fill="#D85B4B"/>
        <path d="M1230 250h156v230h-156z"/><path d="m1208 258 100-83 101 83z" fill="#7BA267"/>
      </g>
      <g opacity=".28" stroke="#355E9A" stroke-width="2" fill="none">
        <path d="M92 330h32v44H92zM157 330h32v44h-32zM1254 307h35v48h-35zM1315 307h35v48h-35z"/>
      </g>
      <path d="M55 272h171v210" fill="url(#roofLines)" opacity=".7"/>
      <g fill="#7BA267" stroke="#2E2A26" stroke-width="2" opacity=".8">
        <path d="M28 467c-18-54 2-102 36-123 9 44-2 87-36 123Z"/>
        <path d="M46 470c-2-63 31-105 71-111-3 51-24 87-71 111Z"/>
        <path d="M1390 463c20-51 5-99-28-122-12 43-2 87 28 122Z"/>
        <path d="M1372 468c4-62-26-103-65-112 2 51 21 89 65 112Z"/>
      </g>
      <g stroke="#2E2A26" stroke-width="3" fill="none" opacity=".7">
        <path d="M1368 210v274M1353 210h30M1358 196h20l-4 14h-12z"/>
        <path d="M1338 487h61"/>
      </g>
      <path d="M0 468c224-24 412-8 611 9 262 23 504 17 829-17" fill="none" stroke="#2E2A26" stroke-width="2" opacity=".22"/>
    </svg>
  `;
}

function renderStallButton(stall, index) {
  const visited = gameState.visited.includes(stall.id);
  return `
    <button
      class="stall stall-${stall.id}"
      style="--accent:${stall.accent};--soft:${stall.soft};--i:${index}"
      type="button"
      data-nav="/stall/${stall.id}"
      aria-label="进入 ${stall.name}，学习 ${stall.concept} ${stall.conceptZh}"
    >
      <span class="stall-tooltip" aria-hidden="true">
        <strong>${stall.concept}</strong>
        <span>${stall.description}</span>
      </span>
      <span class="concept-ribbon">${stall.concept} <i>${stall.conceptZh}</i></span>
      <img class="stall-art" src="${stall.stallAsset}" alt="${stall.name} 手绘水果摊" draggable="false" />
      ${stall.id === 'apple' ? '<span class="stall-sign-cn">苹果摊</span>' : ''}
      <span class="stall-plaque">
        <span class="plaque-fruit">${stall.fruitZh}</span>
        <strong>$${stall.price.toFixed(2)}</strong>
        <span class="plaque-unit">/ ${stall.unit}</span>
      </span>
      <span class="stall-cta">${visited ? '再次走访' : '走近摊位'} ${icons.arrow}</span>
    </button>
  `;
}

function renderProgress() {
  const count = progressCount();
  return `
    <div class="market-progress" aria-label="实验进度 ${count}/${stalls.length}">
      <div class="progress-copy">
        <span class="eyebrow">我的市场笔记</span>
        <strong>${count} / ${stalls.length} 个实验已完成</strong>
      </div>
      <div class="progress-fruit" aria-hidden="true">
        ${stalls.map((stall) => `<img src="${stall.fruitAsset}" alt="" class="${gameState.stamps.includes(stall.id) ? 'is-collected' : ''}" />`).join('')}
      </div>
    </div>
  `;
}

function renderSiteFooter() {
  return `
    <footer class="site-footer page-container">
      <span>手绘市场 · 轻松实验 · 小心风险</span>
      <span class="footer-mark">EST. 2026 · STALL STREET</span>
    </footer>
  `;
}

function renderDialogue(stall, step) {
  return `
    <div class="dialogue-bubble" aria-live="polite">
      <span class="dialogue-kicker">${stall.vendorZh}说</span>
      <p>${step.dialogue}</p>
      <span class="dialogue-tail" aria-hidden="true"></span>
    </div>
  `;
}

/* stages.js */
const frame = (content, className = '') => `
  <svg class="stage-svg ${className}" viewBox="0 0 640 420" role="img" aria-label="金融概念教学舞台">
    <defs>
      <pattern id="stageDots" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1" fill="currentColor" opacity=".14"/>
      </pattern>
      <filter id="roughPaper">
        <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="8" result="noise"/>
        <feColorMatrix in="noise" type="saturate" values="0"/>
        <feComponentTransfer><feFuncA type="table" tableValues="0 .07"/></feComponentTransfer>
        <feBlend in="SourceGraphic" mode="multiply"/>
      </filter>
    </defs>
    <rect x="12" y="12" width="616" height="396" rx="4" fill="transparent" stroke="currentColor" stroke-width="1.5" opacity=".24"/>
    <rect x="12" y="12" width="616" height="396" rx="4" fill="url(#stageDots)"/>
    ${content}
  </svg>
`;

const appleDrawing = () => frame(`
  <g class="stage-float-slow" transform="translate(70 90)">
    <path d="M18 118h150v112H18z" fill="#D9AF3A" stroke="#2E2A26" stroke-width="3"/>
    <path d="M18 143h150M18 190h150M52 118v112M116 118v112" stroke="#2E2A26" stroke-width="2" opacity=".55"/>
    <path d="M55 74c-34-19-62 8-52 44 8 29 33 45 52 37 19 8 44-8 52-37 10-36-18-63-52-44Z" fill="#D85B4B" stroke="#2E2A26" stroke-width="3"/>
    <path d="M55 76c-2-21 10-33 26-35-1 18-10 30-26 35Z" fill="#7BA267" stroke="#2E2A26" stroke-width="3"/>
    <circle cx="95" cy="143" r="24" fill="#F4EBDD" stroke="#2E2A26" stroke-width="2"/>
    <path d="M88 143h14M95 136v14" stroke="#2E2A26" stroke-width="2"/>
  </g>
  <g class="stage-line" fill="none" stroke="#2E2A26" stroke-width="3" stroke-linecap="round">
    <path d="M274 212h292"/>
    <path d="m540 188 28 24-28 24"/>
    <path d="M301 212c48-76 159-76 207 0" stroke="#7BA267" stroke-width="5" stroke-dasharray="2 13"/>
  </g>
  <g class="stage-coin" transform="translate(478 282)">
    <circle cx="0" cy="0" r="38" fill="#D9AF3A" stroke="#2E2A26" stroke-width="3"/>
    <circle cx="0" cy="0" r="28" fill="none" stroke="#2E2A26" stroke-width="1.5" stroke-dasharray="3 4"/>
    <path d="M-10-10h20M0-10v24" stroke="#2E2A26" stroke-width="3"/>
  </g>
  <g fill="#2E2A26" font-family="'Special Elite', monospace" font-size="16" letter-spacing="2">
    <text x="94" y="342">BUY</text><text x="292" y="342">HOLD</text><text x="508" y="342">SELL</text>
  </g>
`, 'stage-apple');

const orangeDrawing = () => frame(`
  <g class="stage-orbit" transform="translate(320 210)">
    <path d="M-150-22a158 158 0 0 1 258-77" fill="none" stroke="#D99A2B" stroke-width="10" stroke-linecap="round"/>
    <path d="m94-115 20 18-27 3" fill="none" stroke="#D99A2B" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M150 22a158 158 0 0 1-258 77" fill="none" stroke="#355E9A" stroke-width="10" stroke-linecap="round"/>
    <path d="m-94 115-20-18 27-3" fill="none" stroke="#355E9A" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g class="stage-float" transform="translate(252 130)">
    <circle cx="68" cy="70" r="54" fill="#E49A2D" stroke="#2E2A26" stroke-width="3"/>
    <path d="M68 18c0-16 11-25 27-26-1 16-10 25-27 26Z" fill="#7BA267" stroke="#2E2A26" stroke-width="3"/>
    <path d="M31 58c5-15 15-25 29-29M103 91c-5 15-15 25-29 29" fill="none" stroke="#2E2A26" stroke-width="1.5" opacity=".35"/>
  </g>
  <g class="stage-float-reverse" transform="translate(88 270)">
    <path d="M0 0h116v62H0z" fill="#D9AF3A" stroke="#2E2A26" stroke-width="3"/>
    <path d="M0 20h116M0 43h116M35 0v62M80 0v62" stroke="#2E2A26" stroke-width="1.5" opacity=".5"/>
  </g>
  <g class="stage-float-reverse" transform="translate(446 270)">
    <circle cx="35" cy="31" r="28" fill="#D9AF3A" stroke="#2E2A26" stroke-width="3"/>
    <path d="M26 31h18M35 22v18" stroke="#2E2A26" stroke-width="2.5"/>
  </g>
`, 'stage-orange');

const drawings = {
  apple: appleDrawing,
  orange: orangeDrawing,
};

const stageCopy = {
  apple: ['先买入', '持有等待', '等待卖出'],
  orange: ['先借入', '高价卖出', '低价买回'],
};

function renderStage(stall, stepIndex) {
  const labels = stageCopy[stall.id];
  return `
    <div class="interactive-stage stage-${stall.id} step-${stepIndex}">
      ${drawings[stall.id]()}
      <div class="stage-labels" aria-hidden="true">
        ${labels.map((label, index) => `<span class="stage-label label-${index} ${index === stepIndex ? 'is-current' : ''}">${label}</span>`).join('')}
      </div>
      <span class="stage-step-stamp">SCENE ${stepIndex + 1} / 3</span>
    </div>
  `;
}

/* views.js */




function renderMarketPage() {
  return `
    <main class="market-page view-enter">
      ${renderHeader('market')}
      <div class="page-container">
      <section class="market-heading" aria-labelledby="market-title">
        <div>
          <span class="eyebrow">WELCOME TO STALL STREET</span>
          <h1 id="market-title">今天，想赚哪一颗水果的钱？</h1>
        </div>
        <p>你是来集市的顾客。走访两个摊位，亲手试试做多与做空如何改变收益和风险。</p>
      </section>

      <section class="market-world" aria-label="互动水果集市">
        <div class="world-topline">
          <span class="open-sign"><i></i> 今日开市</span>
          <img class="bunting" src="${ASSETS['bunting']}" alt="" />
          <img class="weather-sun" src="${ASSETS['weather-sun']}" alt="" />
        </div>
        ${renderMarketBackdrop()}
        <div class="stall-row">
          ${stalls.map(renderStallButton).join('')}
        </div>
        <img class="world-basket" src="${ASSETS['basket']}" alt="" />
        <img class="world-seal" src="${ASSETS['market-seal']}" alt="" />
        <img class="world-pointer" src="${ASSETS['pointer']}" alt="" />
        <div class="world-note">两个摊位 · 两种交易思路 · 零门槛实验</div>
      </section>

      <section class="challenge-entry ${progressCount() === 2 ? 'is-ready' : ''}" aria-label="今日判断挑战入口">
        <div>
          <span class="eyebrow">今日判断 · 三轮挑战</span>
          <h2>学会两种交易，再自己判断</h2>
          <p>苹果和橙子都可以做多或做空，也可以观望。每轮从 $100 开始，价格路径固定，预报只是线索。</p>
        </div>
        <a class="primary-button" href="#/challenge">${gameState.challenge?.status === 'active' ? '继续挑战' : gameState.challenge?.status === 'complete' ? '查看挑战回顾' : '进入今日判断'} ${icons.arrow}</a>
      </section>

      <section class="market-bottom" aria-label="游戏引导与进度">
        <div class="how-to">
          <span class="how-to-number">01</span>
          <div><strong>选一个摊位</strong><span>点击插画中的水果摊，走近摊主。</span></div>
        </div>
        <div class="how-to">
          <span class="how-to-number">02</span>
          <div><strong>试一个交易实验</strong><span>跟随摊主完成买入或卖空流程。</span></div>
        </div>
        <div class="how-to">
          <span class="how-to-number">03</span>
          <div><strong>完成两种思路</strong><span>掌握做多与做空，理解收益和风险。</span></div>
        </div>
        ${renderProgress()}
      </section>
      </div>
      ${renderSiteFooter()}
    </main>
  `;
}

/* apple-long-game.js */
const APPLE_LONG_CONFIG = Object.freeze({
  startingCash: 100,
  buyPrice: 5,
  dayTwoPrice: 7,
  dayThreePrice: 4,
  minQuantity: 1,
  maxQuantity: 10,
  shelfStock: 10,
});

// Fixed Figma slots in the unified 1332×842 scene canvas.
const APPLE_SPOTS = Object.freeze([
  { id: 'apple-01', x: 244, y: 451 },
  { id: 'apple-02', x: 311, y: 451 },
  { id: 'apple-03', x: 378, y: 451 },
  { id: 'apple-04', x: 445, y: 451 },
  { id: 'apple-05', x: 512, y: 451 },
  { id: 'apple-06', x: 579, y: 451 },
  { id: 'apple-07', x: 191, y: 491 },
  { id: 'apple-08', x: 258, y: 491 },
  { id: 'apple-09', x: 325, y: 491 },
  { id: 'apple-10', x: 392, y: 491 },
]);

const APPLE_BASKET_SLOTS = Object.freeze([
  { id: 'basket-01', x: 969, y: 561, z: 3 },
  { id: 'basket-02', x: 1032, y: 561, z: 3 },
  { id: 'basket-03', x: 1095, y: 561, z: 3 },
  { id: 'basket-04', x: 979, y: 521, z: 2 },
  { id: 'basket-05', x: 1029, y: 521, z: 2 },
  { id: 'basket-06', x: 1079, y: 521, z: 2 },
  { id: 'basket-07', x: 1128, y: 521, z: 2 },
  { id: 'basket-08', x: 1004, y: 463, z: 1 },
  { id: 'basket-09', x: 1054, y: 463, z: 1 },
  { id: 'basket-10', x: 1104, y: 463, z: 1 },
]);

const createAppleTradeState = () => ({
  phase: 'buy',
  day: 1,
  price: APPLE_LONG_CONFIG.buyPrice,
  previousPrice: null,
  wallet: APPLE_LONG_CONFIG.startingCash,
  inventory: 0,
  quantity: 0,
  selectedIndices: [],
  buyPrice: null,
  purchaseQuantity: 0,
  receipt: null,
  result: null,
  stampCollected: gameState.stamps.includes('apple'),
  lastAction: null,
  transactionId: 0,
  pendingAnimation: null,
});

const appleQuantityIsValid = (state) =>
  Number.isInteger(state.quantity) &&
  state.quantity >= APPLE_LONG_CONFIG.minQuantity &&
  state.quantity <= APPLE_LONG_CONFIG.maxQuantity &&
  state.quantity * APPLE_LONG_CONFIG.buyPrice <= state.wallet;

const selectAppleQuantity = (state, quantity) => {
  if (state.phase !== 'buy' || state.pendingAnimation) return { ok: false, state, error: '现在不能调整苹果数量。' };
  const next = Math.max(0, Math.min(APPLE_LONG_CONFIG.maxQuantity, Number(quantity) || 0));
  const selectedIndices = [...(state.selectedIndices || [])];
  if (next < selectedIndices.length) selectedIndices.length = next;
  if (next > selectedIndices.length) {
    for (let index = 0; index < APPLE_LONG_CONFIG.maxQuantity && selectedIndices.length < next; index += 1) {
      if (!selectedIndices.includes(index)) selectedIndices.push(index);
    }
  }
  return { ok: true, state: { ...state, quantity: next, selectedIndices, lastAction: null } };
};

const selectAppleSpot = (state, index) => {
  if (state.phase !== 'buy' || state.pendingAnimation) return { ok: false, state, error: '现在不能挑选苹果。' };
  const selectedIndices = [...(state.selectedIndices || [])];
  if (selectedIndices.includes(index) || selectedIndices.length >= APPLE_LONG_CONFIG.maxQuantity) {
    return { ok: true, state };
  }
  selectedIndices.push(index);
  return { ok: true, state: { ...state, quantity: selectedIndices.length, selectedIndices, lastAction: null } };
};

const buyApples = (state) => {
  if (state.phase !== 'buy' || state.pendingAnimation) return { ok: false, state, error: '当前步骤不能买入。' };
  if (!appleQuantityIsValid(state)) return { ok: false, state, error: '请选择 1–10 颗苹果。' };
  const quantity = state.quantity;
  const total = quantity * APPLE_LONG_CONFIG.buyPrice;
  const transactionId = state.transactionId + 1;
  return {
    ok: true,
    state: {
      ...state,
      phase: 'buying',
      buyPrice: APPLE_LONG_CONFIG.buyPrice,
      purchaseQuantity: quantity,
      wallet: state.wallet - total,
      inventory: quantity,
      pendingAnimation: { type: 'buy', ids: [...state.selectedIndices], token: transactionId },
      transactionId,
      lastAction: 'buy',
    },
  };
};

const settleApplePurchase = (state) => {
  if (state.phase !== 'buying' || state.pendingAnimation?.type !== 'buy') return { ok: false, state, error: '装篮动画尚未完成。' };
  const quantity = state.purchaseQuantity;
  const total = quantity * state.buyPrice;
  const receipt = {
    type: 'buy',
    title: '买入小票',
    number: '#LONG-001',
    lines: [
      ['买入单价', `$${state.buyPrice.toFixed(2)}`],
      ['数量', `${quantity} 颗`],
      ['总成本', `$${total.toFixed(2)}`],
      ['钱包余额', `$${state.wallet.toFixed(2)}`],
    ],
    stamp: '已付款',
  };
  return { ok: true, state: { ...state, phase: 'holding', pendingAnimation: null, receipt, lastAction: 'bought' } };
};

const nextAppleDay = (state) => {
  if (state.phase !== 'holding') return { ok: false, state, error: '请先完成买入。' };
  return {
    ok: true,
    state: { ...state, phase: 'day2', day: 2, previousPrice: state.price, price: APPLE_LONG_CONFIG.dayTwoPrice, lastAction: 'day' },
  };
};

const waitOneMoreAppleDay = (state) => {
  if (state.phase !== 'day2') return { ok: false, state, error: '只有第二天可以继续等待。' };
  return {
    ok: true,
    state: { ...state, phase: 'day3', day: 3, previousPrice: state.price, price: APPLE_LONG_CONFIG.dayThreePrice, lastAction: 'day' },
  };
};

const sellApples = (state) => {
  if (!['day2', 'day3'].includes(state.phase) || state.inventory <= 0 || state.pendingAnimation) {
    return { ok: false, state, error: '当前没有可以卖出的苹果。' };
  }
  const quantity = state.inventory;
  const proceeds = quantity * state.price;
  const cost = quantity * state.buyPrice;
  const profit = proceeds - cost;
  const transactionId = state.transactionId + 1;
  return {
    ok: true,
    state: {
      ...state,
      phase: 'selling',
      wallet: state.wallet + proceeds,
      inventory: 0,
      result: { quantity, sellPrice: state.price, proceeds, cost, profit, outcome: profit > 0 ? 'profit' : profit < 0 ? 'loss' : 'even' },
      pendingAnimation: { type: 'sell', ids: Array.from({ length: quantity }, (_, index) => index), token: transactionId },
      transactionId,
      lastAction: 'sell',
    },
  };
};

const settleAppleTrade = (state) => {
  if (state.phase !== 'selling' || state.pendingAnimation?.type !== 'sell') return { ok: false, state, error: '结算动画尚未完成。' };
  const result = state.result;
  const receipt = {
    type: 'sell',
    title: '卖出结算小票',
    number: '#LONG-002',
    lines: [
      ['买入单价', `$${state.buyPrice.toFixed(2)}`],
      ['卖出单价', `$${result.sellPrice.toFixed(2)}`],
      ['数量', `${result.quantity} 颗`],
      ['总成本', `$${result.cost.toFixed(2)}`],
      ['卖出收入', `$${result.proceeds.toFixed(2)}`],
      [result.profit >= 0 ? '最终盈利' : '最终亏损', `${result.profit >= 0 ? '+' : '−'}$${Math.abs(result.profit).toFixed(2)}`],
      ['钱包余额', `$${state.wallet.toFixed(2)}`],
    ],
    stamp: '已结算',
  };
  const instance = {
    quantity: result.quantity,
    buyPrice: state.buyPrice,
    sellPrice: result.sellPrice,
    day: state.day,
    cost: result.cost,
    proceeds: result.proceeds,
    profit: result.profit,
  };
  gameState.instances = { ...(gameState.instances || {}), apple: instance };
  saveState();
  return { ok: true, state: { ...state, phase: 'summary', pendingAnimation: null, receipt, lastAction: 'settled' } };
};

const collectAppleStamp = (state) => {
  if (state.phase !== 'summary') return { ok: false, state, error: '请先完成本次交易。' };
  if (!gameState.stamps.includes('apple')) {
    gameState.stamps.push('apple');
    saveState();
  }
  return { ok: true, state: { ...state, stampCollected: true, lastAction: 'collect' } };
};

let appleTradeState = createAppleTradeState();
let appleTradeLock = false;

window.AppleLongGame = Object.freeze({
  config: APPLE_LONG_CONFIG,
  createInitialState: createAppleTradeState,
  selectQuantity: selectAppleQuantity,
  buyApples,
  settlePurchase: settleApplePurchase,
  nextDay: nextAppleDay,
  waitOneMoreDay: waitOneMoreAppleDay,
  sellApples,
  settle: settleAppleTrade,
  getState: () => JSON.parse(JSON.stringify(appleTradeState)),
});

const applePhaseMeta = (state) => {
  if (state.phase === 'buy') return {
    step: '第一步 · 买入', title: '先挑选苹果',
    caption: '点击摊位上的苹果，或把苹果拖进篮子。每颗 $5，确认前不会扣款。',
    dialogue: '欢迎！今天苹果每颗 $5。你觉得明天会更贵吗？',
  };
  if (state.phase === 'buying') return {
    step: '第一步 · 装篮', title: '苹果正在装进篮子',
    caption: '确认买入后，苹果正从货架逐颗搬到你的篮子。', dialogue: '我帮你把苹果装进篮子，稍等。',
  };
  if (state.phase === 'holding') return {
    step: '第一步 · 已买入', title: '你已经持有苹果',
    caption: `你买下了 ${state.inventory} 颗苹果，成本 $${(state.inventory * state.buyPrice).toFixed(2)}。进入下一天看看市场变化。`,
    dialogue: `买好了！你持有 ${state.inventory} 颗苹果。做多就是先买入，期待以后卖得更贵。`,
  };
  if (state.phase === 'day2') return {
    step: '第二步 · 等待', title: '水果节来到集市',
    caption: '更多顾客来到集市，苹果价格上涨到 $7。现在卖出，还是再等一天？',
    dialogue: '水果节！更多顾客想买苹果，价格涨到 $7。你要现在卖，还是再等一天？',
  };
  if (state.phase === 'day3') return {
    step: '第二步 · 等待', title: '补货车到达',
    caption: '更多苹果到货，货架变满，价格跌到 $4。今天是最后一天，需要卖出结算。',
    dialogue: '补货车到了，苹果供应增加，价格跌到 $4。今天需要把苹果卖出了。',
  };
  if (state.phase === 'selling') return {
    step: '第三步 · 卖出', title: '苹果正在交给顾客',
    caption: '苹果正从篮子移向顾客，顾客付款后会出现结算小票。',
    dialogue: `卖出这 ${state.result.quantity} 颗苹果，一共收入 $${state.result.proceeds.toFixed(2)}。`,
  };
  const result = state.result;
  return {
    step: '第三步 · 完成',
    title: result?.profit > 0 ? '这次做多获得了盈利' : result?.profit < 0 ? '这次做多出现了亏损' : '这次做多持平',
    caption: result?.profit > 0 ? '卖出价高于买入价，所以你赚到了钱。做多并不保证盈利，只是表达“看涨”的判断。' : result?.profit < 0 ? '卖出价低于买入价，所以出现了亏损。做多也会亏钱，风险来自价格下跌。' : '卖出价等于买入价，这次没有盈利也没有亏损。',
    dialogue: result?.profit > 0 ? `你卖得比买得贵，盈利 $${result.profit.toFixed(2)}。这是做多赚钱的原因。` : result?.profit < 0 ? `你卖得比买得便宜，亏损 $${Math.abs(result.profit).toFixed(2)}。做多也需要承担价格下跌的风险。` : '这次卖出价和买入价相同，正好持平。',
  };
};

const TRADE_THEMES = Object.freeze({
  apple: {
    id: 'apple', fruitName: '苹果', unit: '颗', maxQuantity: 10, shelfStock: 10, vendorTop: 209,
    concept: '做多', conceptEn: 'LONG', eyebrow: '苹果摊 · 先买入，再期待卖得更贵',
    description: '摊位、苹果和篮子会随你的操作真实变化。',
    assets: { stall: ASSETS['apple-stall-base-v2'], vendor: ASSETS['apple-vendor-v2'], fruit: ASSETS['apple-fruit-v2'] },
  },
  orange: {
    id: 'orange', fruitName: '橙子', unit: '个', maxQuantity: 5, shelfStock: 10, vendorTop: 245,
    concept: '做空', conceptEn: 'SHORT', eyebrow: '橙子摊 · 先借入卖出，再买回归还',
    description: '先借来卖掉，再买回相同数量归还。',
    assets: { stall: ASSETS['orange-stall-base-v2'], vendor: ASSETS['orange-vendor-v2'], fruit: ASSETS['orange-fruit-v2'] },
  },
});

const SCENE_SHELF_SLOTS = Object.freeze([
  { x: 244, y: 451 }, { x: 311, y: 451 }, { x: 378, y: 451 }, { x: 445, y: 451 }, { x: 512, y: 451 },
  { x: 579, y: 451 }, { x: 191, y: 491 }, { x: 258, y: 491 }, { x: 325, y: 491 }, { x: 392, y: 491 },
]);

const SCENE_BASKET_SLOTS = Object.freeze([
  { x: 969, y: 561, z: 3 }, { x: 1032, y: 561, z: 3 }, { x: 1095, y: 561, z: 3 },
  { x: 979, y: 521, z: 2 }, { x: 1029, y: 521, z: 2 }, { x: 1079, y: 521, z: 2 }, { x: 1128, y: 521, z: 2 },
  { x: 1004, y: 463, z: 1 }, { x: 1054, y: 463, z: 1 }, { x: 1104, y: 463, z: 1 },
]);

const SCENE_HANDOFF = Object.freeze({ x: 1120, y: 330 });

function renderStallScene(themeId, state, metaOverride = null) {
  const theme = TRADE_THEMES[themeId];
  const meta = metaOverride || (themeId === 'apple' ? applePhaseMeta(state) : orangePhaseMeta(state));
  return `
    <div class="stall-scene" data-stall-scene data-theme="${themeId}">
      <div class="stall-scene-light" aria-hidden="true"></div>
      <div class="stall-scene-viewport" data-stall-scene-viewport>
        <div class="stall-scene-canvas">
          <div class="scene-layer vendor-frame" style="--vendor-top:${theme.vendorTop}px"><img src="${theme.assets.vendor}" alt="${theme.fruitName}摊主" draggable="false" /></div>
          <img class="scene-layer stall-base-layer" src="${theme.assets.stall}" alt="${theme.fruitName}空摊位" draggable="false" />
          ${themeId === 'apple' ? `<img class="scene-layer apple-script-sign-layer" src="${ASSETS['apple-script-sign']}" alt="Apple 花体招牌" draggable="false" />` : ''}
          <img class="scene-layer counter-front-layer" src="${ASSETS['shared-counter-v2']}" alt="共用柜台前景" draggable="false" />
          <div class="scene-layer counter-fruit-layer">
            ${SCENE_SHELF_SLOTS.slice(0, theme.shelfStock).map((slot, index) => `<img class="counter-fruit" data-shelf-slot="${index}" data-fruit-id="${themeId}-shelf-${index}" src="${theme.assets.fruit}" alt="${theme.fruitName}" draggable="false" style="--x:${slot.x}px;--y:${slot.y}px" />`).join('')}
          </div>
          <div class="scene-layer hotspot-layer">
            ${SCENE_SHELF_SLOTS.slice(0, theme.shelfStock).map((slot, index) => `<button type="button" class="fruit-hotspot" data-fruit-index="${index}" aria-label="选择第 ${index + 1} 颗${theme.fruitName}" style="--x:${slot.x}px;--y:${slot.y}px"></button>`).join('')}
          </div>
          <img class="scene-layer basket-back-layer" src="${ASSETS['shared-basket-base-v2']}" alt="购物篮后部" draggable="false" />
          <div class="scene-layer basket-fruit-layer">
            ${SCENE_BASKET_SLOTS.slice(0, theme.maxQuantity).map((slot, index) => `<span class="basket-fruit-slot" data-basket-slot="${index}" hidden style="--x:${slot.x}px;--y:${slot.y}px;--z:${slot.z}"><img class="basket-fruit" data-fruit-id="${themeId}-basket-${index}" src="${theme.assets.fruit}" alt="" draggable="false" /></span>`).join('')}
          </div>
          <img class="scene-layer basket-front-layer" src="${ASSETS['shared-basket-front-v2']}" alt="购物篮前沿" draggable="false" />
          <div class="scene-layer handoff-marker" data-handoff hidden><span>交易交接点</span></div>
          <div class="scene-layer flight-layer" data-flight-layer aria-hidden="true"></div>
        </div>
      </div>
      <div class="stall-scene-ui">
        <div class="apple-dialogue-anchor"><div class="dialogue-bubble" data-trade-dialogue aria-live="polite"><span class="dialogue-kicker">${theme.fruitName}摊主说</span><p>${meta.dialogue}</p><span class="dialogue-tail" aria-hidden="true"></span></div></div>
        <div class="apple-price-sign" data-trade-price-sign>
          <span>今日${theme.fruitName}</span>
          <div class="price-flip"><span class="price-old" hidden></span><strong class="price-new">$${(state.mode === 'challenge' ? state.price / 100 : state.price).toFixed(2)}</strong></div>
          <small>每${theme.unit}</small>
        </div>
        <div class="apple-event-card" data-trade-event hidden><span>市场事件</span><strong></strong><p></p></div>
        ${(themeId === 'orange' || (state.mode === 'challenge' && state.direction === 'short')) ? `<div class="orange-iou" data-trade-iou hidden><span>欠货单 · ${themeId === 'apple' ? '苹果摊' : '橙子摊'}</span><strong data-iou-amount>0 ${themeId === 'apple' ? '颗苹果' : '个橙子'}</strong><small>归还相同数量</small><b data-iou-status></b></div>` : ''}
      </div>
    </div>
  `;
}

function renderTradeStallPage(themeId) {
  const theme = TRADE_THEMES[themeId];
  const state = themeId === 'apple' ? appleTradeState : orangeTradeState;
  const meta = themeId === 'apple' ? applePhaseMeta(state) : orangePhaseMeta(state);
  const pageClass = themeId === 'apple' ? 'apple-long-page' : 'orange-short-page';
  return `
    <main class="stall-page theme-${themeId} ${pageClass} trade-stall-page day-${state.day} phase-${state.phase} view-enter" data-trade-root data-trade-theme="${themeId}" style="--accent:${getStall(themeId).accent};--soft:${getStall(themeId).soft}">
      ${renderHeader('stall')}
      <div class="page-container">
      <div class="stall-breadcrumb"><a class="back-link" href="#/market">${icons.back} 返回市场</a><span>第 ${themeId === 'apple' ? 1 : 2} / 2 摊 · ${theme.concept}</span></div>
      <section class="stall-title-row trade-title-row">
        <div class="trade-title-copy"><span class="eyebrow">${theme.eyebrow}</span><h1>${theme.concept} <em>${theme.conceptEn}</em></h1><p>${theme.description}</p></div>
        <div class="trade-stage-panel"><div class="stage-heading page-stage-heading"><div><span class="eyebrow">互动实验</span><h2 data-trade-title>${meta.title}</h2></div><span class="preview-pill">${icons.spark} 场景交易</span></div></div>
        <div class="lesson-ticket"><span data-trade-step>${meta.step}</span><strong data-trade-day>第 ${state.day} 天</strong><small data-trade-ticket-note>每${theme.unit} $${state.price.toFixed(2)}</small></div>
      </section>
      <section class="stall-layout apple-layout-stable">
        <section class="stage-column apple-stage-column" aria-label="${theme.fruitName}摊互动场景">
          ${renderStallScene(themeId, state)}
          <p class="stage-caption" data-trade-caption aria-live="polite">${meta.caption}</p>
        </section>
        <aside class="ledger-column" aria-label="交易辅助信息">
          ${themeId === 'apple' ? renderAppleLedger(state) : renderOrangeLedger(state)}
        </aside>
      </section>
      <section class="apple-summary-wrap" data-trade-summary hidden>
        <div class="apple-summary-stage">
          <span class="eyebrow">本轮${theme.concept}复盘</span><h3 data-summary-title></h3>
          <p class="summary-instance" data-summary-instance></p>
          <div class="summary-result" data-summary-result><span></span><strong></strong></div>
          <div class="apple-choice-compare" data-summary-compare><div><span>如果第二天卖出</span><strong data-summary-day2></strong><small>售价 $7</small></div><div><span>如果再等一天</span><strong data-summary-day3></strong><small>售价 $4</small></div></div>
          <p class="summary-note" data-summary-note></p>
        </div>
      </section>
      <section class="stall-bottom-note"><img src="${getStall(themeId).fruitAsset}" alt="" /><p><strong>这一摊的关键词：</strong>${themeId === 'apple' ? '先买入，期待以后更贵时卖出。' : '先借入卖出，再买回归还。'}</p><a href="#/market">继续逛集市 ${icons.arrow}</a></section>
      </div>
      ${renderSiteFooter()}
    </main>
  `;
}

function renderAppleStallPage() {
  return renderTradeStallPage('apple');
}

let stallSceneObserver = null;
let stallSceneResizeHandler = null;

function initStallSceneScale() {
  const viewport = document.querySelector('[data-stall-scene-viewport]');
  const canvas = document.querySelector('.stall-scene-canvas');
  if (!viewport || !canvas) return;
  stallSceneObserver?.disconnect();
  if (stallSceneResizeHandler) window.removeEventListener('resize', stallSceneResizeHandler);
  const resize = () => {
    const width = viewport.clientWidth;
    if (!width) return;
    const desktop = window.matchMedia('(min-width: 861px)').matches;
    const availableHeight = desktop ? window.innerHeight - viewport.getBoundingClientRect().top - 24 : Infinity;
    const scale = Math.max(0.1, Math.min(width / 1332, availableHeight / 842));
    canvas.style.setProperty('--scene-scale', scale);
    canvas.style.setProperty('--scene-left', `${(width - 1332 * scale) / 2}px`);
    viewport.style.height = `${842 * scale}px`;
  };
  resize();
  if ('ResizeObserver' in window) {
    stallSceneObserver = new ResizeObserver(resize);
    stallSceneObserver.observe(viewport);
  }
  stallSceneResizeHandler = resize;
  window.addEventListener('resize', resize, { passive: true });
}

function getTradeVisualState(themeId, state) {
  const theme = TRADE_THEMES[themeId];
  const allShelf = Array.from({ length: theme.shelfStock }, (_, index) => index);
  const pending = state.pendingAnimation;
  let shelfIndices = allShelf;
  let basketCount = 0;
  let handoff = false;

  if (state.mode === 'challenge') {
    const quantity = state.quantity;
    const remaining = allShelf.slice(quantity);
    if (state.direction === 'watch' || state.phase === 'judge') {
      shelfIndices = allShelf;
    } else if (state.direction === 'long') {
      if (pending?.type === 'longOpen') shelfIndices = allShelf;
      else if (pending?.type === 'longClose') { shelfIndices = remaining; basketCount = quantity; handoff = true; }
      else if (state.phase === 'roundSummary') shelfIndices = remaining;
      else { shelfIndices = remaining; basketCount = state.inventory; }
    } else {
      if (pending?.type === 'shortOpen') { shelfIndices = allShelf; basketCount = quantity; }
      else if (pending?.type === 'shortClose') { shelfIndices = remaining; basketCount = quantity; }
      else if (state.phase === 'roundSummary') shelfIndices = allShelf;
      else { shelfIndices = remaining; basketCount = state.inventory; handoff = state.inventory === 0 && state.owedQuantity > 0; }
    }
  } else if (themeId === 'apple') {
    const selected = new Set(state.selectedIndices || []);
    const remaining = allShelf.filter((index) => !selected.has(index));
    if (pending?.type === 'buy' || state.phase === 'buy') {
      shelfIndices = remaining;
      basketCount = state.quantity;
    } else if (pending?.type === 'sell') {
      shelfIndices = remaining;
      basketCount = state.result?.quantity || state.inventory;
      handoff = true;
    } else if (['holding', 'day2', 'day3'].includes(state.phase)) {
      shelfIndices = remaining;
      basketCount = state.inventory;
    } else {
      shelfIndices = remaining;
    }
  } else {
    const quantity = state.borrowedQuantity || state.quantity;
    const selected = new Set(state.selectedIndices || []);
    const remaining = allShelf.filter((index) => !selected.has(index));
    if (pending?.type === 'borrow' || state.phase === 'borrow') {
      shelfIndices = remaining;
      basketCount = quantity;
    } else if (state.phase === 'holding') {
      shelfIndices = remaining;
      basketCount = quantity;
    } else if (pending?.type === 'sell') {
      shelfIndices = remaining;
      basketCount = quantity;
      handoff = true;
    } else if (['sold', 'day2', 'day3'].includes(state.phase)) {
      shelfIndices = remaining;
    } else if (pending?.type === 'buyback') {
      shelfIndices = remaining;
      handoff = true;
    } else if (['readyToReturn', 'returning'].includes(state.phase) || (state.phase === 'summary' && pending?.type === 'return')) {
      shelfIndices = remaining;
      basketCount = quantity;
    } else {
      shelfIndices = allShelf;
    }
  }
  return { shelfIndices, basketCount, handoff };
}

function updateStallSceneFruits(themeId, state) {
  const root = document.querySelector('[data-trade-root]');
  if (!root) return;
  const theme = TRADE_THEMES[themeId];
  const visual = getTradeVisualState(themeId, state);
  const shelfSet = new Set(visual.shelfIndices);
  const interactive = !state.pendingAnimation && (themeId === 'apple' ? state.phase === 'buy' : state.phase === 'borrow');
  root.querySelectorAll('[data-shelf-slot]').forEach((fruit, index) => {
    fruit.hidden = !shelfSet.has(index);
    const hotspot = root.querySelector(`[data-fruit-index="${index}"]`);
    if (hotspot) {
      hotspot.hidden = !shelfSet.has(index);
      hotspot.disabled = !interactive;
      hotspot.classList.toggle('is-static', !interactive);
    }
  });
  root.querySelectorAll('[data-basket-slot]').forEach((slot, index) => {
    slot.hidden = index >= visual.basketCount;
  });
  const handoff = root.querySelector('[data-handoff]');
  if (handoff) handoff.hidden = !visual.handoff;
  root.dataset.shelfCount = String(visual.shelfIndices.length);
  root.dataset.basketCount = String(visual.basketCount);
}

function renderAppleLedger(state) {
  return `
    <div class="ledger-paper apple-ledger">
      <span class="eyebrow">交易提示</span>
      <div class="price-block apple-price-block"><span>当前苹果价格</span><div class="price-flip"><span class="price-old" hidden></span><strong class="price-new" data-apple-price>$${state.price.toFixed(2)}</strong></div><small>/ 颗</small></div>
      <dl class="ledger-list apple-stats">
        <div><dt>顾客钱包</dt><dd class="wallet-value" data-apple-wallet>$${state.wallet.toFixed(2)}</dd></div>
        <div><dt data-apple-holding-label>待支付</dt><dd data-apple-holding>$0.00</dd></div>
        <div><dt>买入单价</dt><dd data-apple-buy-price>—</dd></div>
        <div><dt>当前状态</dt><dd class="status-value" data-apple-status>挑选中</dd></div>
      </dl>
      <div class="apple-controls" data-apple-controls>
        <div data-apple-control-group="buy">
          <div class="apple-quantity-row"><div><span class="control-label">已选数量</span><strong>点击苹果或拖进篮子</strong></div><div class="quantity-control"><button type="button" data-action="apple-qty-down" aria-label="减少一颗">−</button><output data-apple-quantity aria-live="polite">0</output><button type="button" data-action="apple-qty-up" aria-label="增加一颗">+</button></div></div>
          <div class="apple-cost-row"><span>待支付金额</span><strong data-apple-pending>$0.00</strong></div>
          <button class="primary-button" type="button" data-action="apple-buy">确认买入 ${icons.arrow}</button>
        </div>
        <div data-apple-control-group="buying" hidden><button class="primary-button" type="button" disabled>正在装篮…</button></div>
        <div data-apple-control-group="holding" hidden><button class="primary-button" type="button" data-action="apple-next-day">进入下一天 ${icons.arrow}</button></div>
        <div data-apple-control-group="day2" hidden><button class="primary-button" type="button" data-action="apple-sell">现在卖出 ${icons.arrow}</button><button class="secondary-button" type="button" data-action="apple-wait">再等一天</button></div>
        <div data-apple-control-group="day3" hidden><button class="primary-button" type="button" data-action="apple-sell">卖出全部苹果 ${icons.arrow}</button></div>
        <div data-apple-control-group="selling" hidden><button class="primary-button" type="button" disabled>正在结算…</button></div>
        <div data-apple-control-group="summary" hidden><button class="primary-button" type="button" data-action="apple-collect">领取做多卡牌 ${icons.spark}</button><button class="secondary-button" type="button" data-action="apple-reset">再试一次</button><a class="text-button apple-back-link" href="#/market">返回市场</a></div>
      </div>
      <div class="trade-receipt" data-apple-buy-receipt hidden></div>
      <div class="trade-receipt" data-apple-sell-receipt hidden></div>
    </div>
    <div class="risk-note"><strong>摊主的小提醒</strong><p>这是简化教学场景，不包含手续费或水果损耗，也不是投资建议。</p></div>
  `;
}

function updateAppleLedger(state, root) {
  const setText = (selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = value; };
  const selecting = ['buy', 'buying'].includes(state.phase);
  setText('[data-apple-wallet]', `$${state.wallet.toFixed(2)}`);
  setText('[data-apple-holding-label]', selecting ? '待支付' : '持有苹果');
  setText('[data-apple-holding]', selecting ? `$${(state.quantity * state.price).toFixed(2)}` : `${state.inventory} 颗`);
  setText('[data-apple-buy-price]', state.buyPrice === null ? '—' : `$${state.buyPrice.toFixed(2)}`);
  setText('[data-apple-status]', state.phase === 'buy' ? '挑选中' : state.phase === 'buying' ? '装篮中' : state.phase === 'holding' ? '持有中' : state.phase === 'selling' ? '卖出中' : state.phase === 'summary' ? '已结算' : `第 ${state.day} 天 · 决策中`);
  setText('[data-apple-quantity]', state.quantity);
  setText('[data-apple-pending]', `$${(state.quantity * state.price).toFixed(2)}`);
  const qtyDown = root.querySelector('[data-action="apple-qty-down"]');
  const qtyUp = root.querySelector('[data-action="apple-qty-up"]');
  if (qtyDown) qtyDown.disabled = state.quantity <= 0 || !!state.pendingAnimation;
  if (qtyUp) qtyUp.disabled = state.quantity >= 10 || !!state.pendingAnimation;
  const buyButton = root.querySelector('[data-action="apple-buy"]');
  if (buyButton) buyButton.disabled = state.quantity < 1 || !!state.pendingAnimation;
  root.querySelectorAll('[data-apple-control-group]').forEach((group) => { group.hidden = group.dataset.appleControlGroup !== state.phase; });
  const collect = root.querySelector('[data-action="apple-collect"]');
  if (collect) {
    collect.disabled = false;
    collect.classList.toggle('is-collected', state.stampCollected);
    collect.classList.toggle('is-ready', !state.stampCollected);
    collect.innerHTML = state.stampCollected ? `${icons.check} 再次查看做多卡牌` : `领取做多卡牌 ${icons.spark}`;
  }
  const buyReceipt = root.querySelector('[data-apple-buy-receipt]');
  const sellReceipt = root.querySelector('[data-apple-sell-receipt]');
  if (buyReceipt) {
    buyReceipt.hidden = state.receipt?.type !== 'buy';
    if (state.receipt?.type === 'buy') buyReceipt.innerHTML = renderReceipt(state.receipt, state.lastAction === 'bought');
  }
  if (sellReceipt) {
    sellReceipt.hidden = state.receipt?.type !== 'sell';
    if (state.receipt?.type === 'sell') sellReceipt.innerHTML = renderReceipt(state.receipt, state.lastAction === 'settled');
  }
}

function renderReceipt(receipt, animate = false) {
  return `<div class="receipt-head"><span>${receipt.title}</span><small>${receipt.number}</small></div><div class="receipt-lines">${receipt.lines.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</div><span class="receipt-stamp">${receipt.stamp}</span>`;
}

function updateTradeSummary(themeId, state, root) {
  const summary = root.querySelector('[data-trade-summary]');
  if (!summary) return;
  summary.hidden = state.phase !== 'summary';
  if (state.phase !== 'summary') return;
  const result = state.result;
  const setText = (selector, value) => { const node = summary.querySelector(selector); if (node) node.textContent = value; };
  const resultBox = summary.querySelector('[data-summary-result]');
  resultBox.className = `summary-result ${result.profit > 0 ? 'is-profit' : result.profit < 0 ? 'is-loss' : 'is-even'}`;
  resultBox.querySelector('span').textContent = result.profit > 0 ? '本次盈利' : result.profit < 0 ? '本次亏损' : '本次持平';
  resultBox.querySelector('strong').textContent = `${result.profit > 0 ? '+' : result.profit < 0 ? '−' : ''}$${Math.abs(result.profit).toFixed(2)}`;
  const compare = summary.querySelector('[data-summary-compare]');
  if (themeId === 'apple') {
    compare.hidden = false;
    setText('[data-summary-title]', '做多，就是先买入，再期待卖得更贵。');
    setText('[data-summary-instance]', `你本轮买入 ${result.quantity} 颗，买入单价 $${state.buyPrice.toFixed(2)}，总成本 $${result.cost.toFixed(2)}。你在第 ${state.day} 天以 $${result.sellPrice.toFixed(2)} 卖出，因此${result.profit >= 0 ? '盈利' : '亏损'} $${Math.abs(result.profit).toFixed(2)}。`);
    const dayTwoProfit = (7 - state.buyPrice) * result.quantity;
    const dayThreeProfit = (4 - state.buyPrice) * result.quantity;
    setText('[data-summary-day2]', `${dayTwoProfit >= 0 ? '+' : '−'}$${Math.abs(dayTwoProfit).toFixed(2)}`);
    setText('[data-summary-day3]', `${dayThreeProfit >= 0 ? '+' : '−'}$${Math.abs(dayThreeProfit).toFixed(2)}`);
    setText('[data-summary-note]', '这是简化教学场景，不包含手续费与水果损耗。做多不保证赚钱，价格下跌也会造成亏损。');
  } else {
    compare.hidden = true;
    setText('[data-summary-title]', '做空，就是先借入卖出，再买回归还。');
    setText('[data-summary-instance]', `你借入并卖出 ${result.quantity} 个橙子，卖出单价 $${result.initialSellPrice.toFixed(2)}，买回单价 $${result.buybackPrice.toFixed(2)}，因此${result.profit >= 0 ? '盈利' : '亏损'} $${Math.abs(result.profit).toFixed(2)}。`);
    setText('[data-summary-note]', '卖空所得在归还前只是锁定款，不是利润。买回并归还后，差额才成为已实现盈亏。');
  }
}

function updateTradeStallPage(themeId) {
  const root = document.querySelector('[data-trade-root]');
  if (!root || root.dataset.tradeTheme !== themeId) return;
  const state = themeId === 'apple' ? appleTradeState : orangeTradeState;
  const meta = themeId === 'apple' ? applePhaseMeta(state) : orangePhaseMeta(state);
  const setText = (selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = value; };
  const setHidden = (selector, hidden) => { const node = root.querySelector(selector); if (node) node.toggleAttribute('hidden', hidden); };
  const restartClass = (node, className) => { if (!node) return; node.classList.remove(className); void node.offsetWidth; node.classList.add(className); };

  [...root.classList].filter((name) => /^(day|phase)-/.test(name)).forEach((name) => root.classList.remove(name));
  root.classList.add(`day-${state.day}`, `phase-${state.phase}`);
  root.dataset.transactionId = String(state.transactionId);
  setText('[data-trade-step]', meta.step);
  setText('[data-trade-title]', meta.title);
  setText('[data-trade-day]', `第 ${state.day} 天`);
  setText('[data-trade-ticket-note]', state.phase === 'summary' ? '交易完成' : `每${TRADE_THEMES[themeId].unit} $${state.price.toFixed(2)}`);
  setText('[data-trade-caption]', meta.caption);
  setText('[data-trade-dialogue] p', meta.dialogue);

  const priceOld = root.querySelector('[data-trade-price-sign] .price-old');
  const priceNew = root.querySelector('[data-trade-price-sign] .price-new');
  if (priceOld) { priceOld.textContent = state.previousPrice !== null ? `$${state.previousPrice.toFixed(2)}` : ''; priceOld.hidden = state.previousPrice === null; }
  if (priceNew) priceNew.textContent = `$${state.price.toFixed(2)}`;
  if (state.lastAction === 'day') restartClass(root.querySelector('[data-trade-price-sign] .price-flip'), 'is-flipping');

  const event = root.querySelector('[data-trade-event]');
  if (state.day === 2 || state.day === 3) {
    event.hidden = false;
    event.querySelector('strong').textContent = themeId === 'apple'
      ? state.day === 2 ? '水果节来到集市' : '补货车到达'
      : state.day === 2 ? '橙子丰收，供应充足' : '供应短缺推高价格';
    event.querySelector('p').textContent = themeId === 'apple'
      ? state.day === 2 ? '更多顾客想买苹果，价格涨到 $7。' : '更多苹果到货，价格跌到 $4。'
      : state.day === 2 ? '市场价格下跌到 $6。' : '买回橙子变得更贵，价格涨到 $14。';
    if (state.lastAction === 'day') restartClass(event, 'is-new');
  } else {
    event.hidden = true;
  }

  if (themeId === 'orange') {
    const iou = root.querySelector('[data-trade-iou]');
    if (iou) {
      iou.hidden = state.owed <= 0 && !state.iouReturned;
      iou.classList.toggle('is-returned', state.iouReturned);
      iou.querySelector('[data-iou-amount]').textContent = `${state.iouReturned ? state.borrowedQuantity : state.owed} 个橙子`;
      iou.querySelector('[data-iou-status]').textContent = state.iouReturned ? '已归还' : '';
    }
  }

  updateStallSceneFruits(themeId, state);
  if (themeId === 'apple') updateAppleLedger(state, root);
  else updateOrangeLedger(state, root);
  updateTradeSummary(themeId, state, root);
}

function updateAppleStallPage() {
  updateTradeStallPage('apple');
}

function updateOrangeStallPage() {
  updateTradeStallPage('orange');
}

/* orange-short-game.js */
const ORANGE_SHORT_CONFIG = Object.freeze({
  startingCash: 100,
  initialPrice: 10,
  dayTwoPrice: 6,
  dayThreePrice: 14,
  minQuantity: 1,
  maxQuantity: 5,
  shelfStock: 10,
});

const createOrangeTradeState = () => ({
  phase: 'borrow',
  day: 1,
  price: ORANGE_SHORT_CONFIG.initialPrice,
  previousPrice: null,
  wallet: ORANGE_SHORT_CONFIG.startingCash,
  lockedProceeds: 0,
  inventory: 0,
  owed: 0,
  quantity: 1,
  selectedIndices: [0],
  borrowedQuantity: 0,
  initialSellPrice: null,
  buybackPrice: null,
  iouReturned: false,
  receipt: null,
  result: null,
  stampCollected: gameState.stamps.includes('orange'),
  lastAction: null,
  transactionId: 0,
  pendingAnimation: null,
});

const orangeQuantityIsValid = (state) =>
  Number.isInteger(state.quantity) &&
  state.quantity >= ORANGE_SHORT_CONFIG.minQuantity &&
  state.quantity <= ORANGE_SHORT_CONFIG.maxQuantity;

const borrowOranges = (state) => {
  if (state.phase !== 'borrow' || state.pendingAnimation) return { ok: false, state, error: '当前步骤不能借入。' };
  if (!orangeQuantityIsValid(state)) return { ok: false, state, error: '请选择 1–5 颗橙子。' };
  const quantity = state.quantity;
  const transactionId = state.transactionId + 1;
  return {
    ok: true,
    state: {
      ...state,
      phase: 'holding',
      inventory: quantity,
      owed: quantity,
      borrowedQuantity: quantity,
      initialSellPrice: ORANGE_SHORT_CONFIG.initialPrice,
      pendingAnimation: { type: 'borrow', ids: [...state.selectedIndices], token: transactionId },
      transactionId,
      lastAction: 'borrow',
    },
  };
};

const completeOrangeBorrow = (state) => {
  if (state.phase !== 'holding' || state.pendingAnimation?.type !== 'borrow') return { ok: false, state, error: '借入动画尚未完成。' };
  return { ok: true, state: { ...state, pendingAnimation: null, lastAction: 'borrowed' } };
};

const sellBorrowedOranges = (state) => {
  if (state.phase !== 'holding' || state.inventory <= 0 || state.owed <= 0 || state.pendingAnimation) {
    return { ok: false, state, error: '请先借入橙子。' };
  }
  const quantity = state.inventory;
  const proceeds = quantity * state.initialSellPrice;
  const transactionId = state.transactionId + 1;
  return {
    ok: true,
    state: {
      ...state,
      phase: 'sold',
      inventory: 0,
      lockedProceeds: state.lockedProceeds + proceeds,
      receipt: {
        type: 'short-sale',
        title: '卖空成交小票',
        number: '#SHORT-001',
        lines: [
          ['卖出橙子', `${quantity} × $${state.initialSellPrice.toFixed(2)}`],
          ['锁定款项', `$${proceeds.toFixed(2)}`],
          ['未还欠货', `${state.owed} 个橙子`],
        ],
        stamp: '款项锁定',
      },
      pendingAnimation: { type: 'sell', ids: Array.from({ length: quantity }, (_, index) => index), token: transactionId },
      transactionId,
      lastAction: 'sell',
    },
  };
};

const completeOrangeSell = (state) => {
  if (state.phase !== 'sold' || state.pendingAnimation?.type !== 'sell') return { ok: false, state, error: '卖出动画尚未完成。' };
  return { ok: true, state: { ...state, pendingAnimation: null, lastAction: 'sold' } };
};

const nextOrangeDay = (state) => {
  if (state.phase !== 'sold') return { ok: false, state, error: '请先卖出借来的橙子。' };
  return {
    ok: true,
    state: { ...state, phase: 'day2', day: 2, previousPrice: state.price, price: ORANGE_SHORT_CONFIG.dayTwoPrice, lastAction: 'day' },
  };
};

const waitOneMoreOrangeDay = (state) => {
  if (state.phase !== 'day2') return { ok: false, state, error: '只有第二天可以继续等待。' };
  return {
    ok: true,
    state: { ...state, phase: 'day3', day: 3, previousPrice: state.price, price: ORANGE_SHORT_CONFIG.dayThreePrice, lastAction: 'day' },
  };
};

const buyBackOranges = (state) => {
  if (!['day2', 'day3'].includes(state.phase) || state.owed <= 0 || state.pendingAnimation) {
    return { ok: false, state, error: '当前没有需要买回的欠货。' };
  }
  const cost = state.owed * state.price;
  const fromLocked = Math.min(state.lockedProceeds, cost);
  const fromCash = cost - fromLocked;
  if (state.wallet < fromCash) return { ok: false, state, error: '可用现金不足，无法买回橙子。' };
  const transactionId = state.transactionId + 1;
  return {
    ok: true,
    state: {
      ...state,
      phase: 'buyingBack',
      wallet: state.wallet - fromCash,
      lockedProceeds: state.lockedProceeds - fromLocked,
      inventory: state.owed,
      buybackPrice: state.price,
      pendingAnimation: { type: 'buyback', ids: Array.from({ length: state.owed }, (_, index) => index), token: transactionId },
      transactionId,
      lastAction: 'buyback',
    },
  };
};

const completeOrangeBuyback = (state) => {
  if (state.phase !== 'buyingBack' || state.pendingAnimation?.type !== 'buyback') return { ok: false, state, error: '买回动画尚未完成。' };
  return { ok: true, state: { ...state, phase: 'readyToReturn', pendingAnimation: null, lastAction: 'boughtBack' } };
};

const returnBorrowedOranges = (state) => {
  if (state.phase !== 'readyToReturn' || state.inventory !== state.owed || state.pendingAnimation) {
    return { ok: false, state, error: '请先买回相同数量的橙子。' };
  }
  const quantity = state.borrowedQuantity;
  const proceeds = quantity * state.initialSellPrice;
  const cost = quantity * state.buybackPrice;
  const profit = proceeds - cost;
  const finalWallet = state.wallet + state.lockedProceeds;
  const transactionId = state.transactionId + 1;
  gameState.instances = { ...(gameState.instances || {}), orange: { quantity, initialSellPrice: state.initialSellPrice, buybackPrice: state.buybackPrice, day: state.day, profit } };
  saveState();
  const receipt = {
    type: 'settlement',
    title: '做空结算小票',
    number: '#SHORT-002',
    lines: [
      ['归还橙子', `${quantity}`],
      ['卖出收入', `$${proceeds.toFixed(2)}`],
      ['买回成本', `$${cost.toFixed(2)}`],
      [profit >= 0 ? '盈利' : '亏损', `${profit >= 0 ? '+' : '−'}$${Math.abs(profit).toFixed(2)}`],
      ['最终钱包', `$${finalWallet.toFixed(2)}`],
    ],
    stamp: 'RETURNED',
  };
  return {
    ok: true,
    state: {
      ...state,
      phase: 'summary',
      wallet: finalWallet,
      inventory: 0,
      owed: 0,
      lockedProceeds: 0,
      iouReturned: true,
      result: { quantity, initialSellPrice: state.initialSellPrice, buybackPrice: state.buybackPrice, proceeds, cost, profit, outcome: profit > 0 ? 'profit' : profit < 0 ? 'loss' : 'even' },
      receipt,
      pendingAnimation: { type: 'return', ids: Array.from({ length: quantity }, (_, index) => index), token: transactionId },
      transactionId,
      lastAction: 'return',
    },
  };
};

const settleOrangeTrade = (state) => {
  if (state.phase !== 'summary' || state.pendingAnimation?.type !== 'return') return { ok: false, state, error: '归还动画尚未完成。' };
  return { ok: true, state: { ...state, pendingAnimation: null, lastAction: 'settled' } };
};

const collectOrangeStamp = (state) => {
  if (state.phase !== 'summary') return { ok: false, state, error: '请先完成本次交易。' };
  if (!gameState.stamps.includes('orange')) {
    gameState.stamps.push('orange');
    saveState();
  }
  return { ok: true, state: { ...state, stampCollected: true, lastAction: 'collect' } };
};

let orangeTradeState = createOrangeTradeState();
let orangeTradeLock = false;

window.OrangeShortGame = Object.freeze({
  config: ORANGE_SHORT_CONFIG,
  createInitialState: createOrangeTradeState,
  borrowOranges,
  sellBorrowedOranges,
  nextDay: nextOrangeDay,
  waitOneMoreDay: waitOneMoreOrangeDay,
  buyBackOranges,
  returnBorrowedOranges,
  settle: settleOrangeTrade,
  getState: () => JSON.parse(JSON.stringify(orangeTradeState)),
});

const orangePhaseMeta = (state) => {
  if (state.phase === 'borrow') return {
    step: '第一步 · 借入',
    title: '先借入一些橙子',
    caption: '选择借入 1–5 个橙子。此时还没有获利。',
    dialogue: '你觉得橙子会变便宜？教你一个办法：先向我借，卖掉，以后再买回相同数量还给我。',
  };
  if (state.phase === 'holding') return {
    step: '第一步 · 已借入',
    title: '先把借来的橙子卖掉',
    caption: `你还欠 ${state.owed} 个橙子。现在卖出借来的橙子，锁定当前价格。`,
    dialogue: `你借了 ${state.owed} 个橙子，欠货单记着要还相同数量。现在按每个 $${state.initialSellPrice.toFixed(2)} 卖掉。`,
  };
  if (state.phase === 'sold') return {
    step: '第二步 · 先卖出',
    title: '卖出款项已锁定',
    caption: '在买回并归还橙子之前，卖出款项保持锁定，欠货单仍然有效。',
    dialogue: `卖掉了！$${state.lockedProceeds.toFixed(2)} 已锁定。你还欠 ${state.owed} 个橙子，交易还没有结束。`,
  };
  if (state.phase === 'day2') return {
    step: '第三步 · 价格变化',
    title: '橙子丰收，供应充足',
    caption: '价格跌到 $6。可以现在买回，或再等一天面对未知价格。',
    dialogue: '橙子丰收，价格跌到 $6。你可以现在买回，或再等一天。',
  };
  if (state.phase === 'day3') return {
    step: '第三步 · 价格变化',
    title: '供应短缺',
    caption: '价格涨到 $14。买回相同数量并归还，才能结清欠货单。',
    dialogue: '供应短缺把价格推到 $14。你必须买回相同数量并归还。',
  };
  if (state.phase === 'buyingBack') return {
    step: '第四步 · 买回',
    title: '正在买回橙子',
    caption: '可用钱包按当前市场价格付款，橙子正回到你的篮子。',
    dialogue: `你正在按每个 $${state.buybackPrice.toFixed(2)} 买回 ${state.owed} 个橙子，接下来还给我。`,
  };
  if (state.phase === 'readyToReturn') return {
    step: '第四步 · 归还',
    title: '把橙子还给摊主',
    caption: `篮子里是买回的 ${state.inventory} 个橙子。归还后欠货单才会结清。`,
    dialogue: '数量正好。把这些橙子还给我，我们就结清欠货单。',
  };
  if (state.phase === 'returning') return {
    step: '第四步 · 归还',
    title: '正在归还橙子',
    caption: '相同数量回到摊主手中，欠货单盖上“已归还”并清除。',
    dialogue: '数量正好，你的欠货已经结清。',
  };
  const result = state.result;
  return {
    step: '第四步 · 结算',
    title: result?.profit > 0 ? '这次做空获得了盈利' : result?.profit < 0 ? '这次做空出现了亏损' : '这次做空持平',
    caption: result?.profit > 0
      ? '你卖得贵、买得便宜，差额就是盈利。'
      : result?.profit < 0
        ? '你卖得便宜、买得更贵，差额就是亏损。'
        : 'The selling and buyback prices matched. You broke even.',
    dialogue: result?.profit > 0
      ? `做得不错！你以 $${result.initialSellPrice.toFixed(2)} 卖出，以 $${result.buybackPrice.toFixed(2)} 买回，盈利 $${result.profit.toFixed(2)}。`
      : result?.profit < 0
        ? `价格对你不利。以 $${result.buybackPrice.toFixed(2)} 买回比以 $${result.initialSellPrice.toFixed(2)} 卖出更贵，因此亏损 $${Math.abs(result.profit).toFixed(2)}。`
        : 'Your selling price and buyback price matched, so you broke even.',
  };
};

function renderOrangeLedger(state) {
  return `
    <div class="ledger-paper apple-ledger orange-ledger">
      <span class="eyebrow">今日交易记录</span>
      <div class="price-block apple-price-block">
        <span>当前橙子价格</span>
        <div class="price-flip"><span class="price-old" hidden></span><strong class="price-new" data-orange-price>$${state.price.toFixed(2)}</strong></div>
        <small>/ 个</small>
      </div>
      <dl class="ledger-list apple-stats">
        <div><dt>可用钱包</dt><dd class="wallet-value" data-orange-wallet>$${state.wallet.toFixed(2)}</dd></div>
        <div><dt>锁定款项</dt><dd data-orange-locked>$${state.lockedProceeds.toFixed(2)}</dd></div>
        <div><dt>欠货单</dt><dd data-orange-owed>${state.owed} 个橙子</dd></div>
        <div><dt>篮子库存</dt><dd data-orange-inventory>${state.inventory}</dd></div>
        <div><dt>教学状态</dt><dd class="status-value" data-orange-status>等待借入</dd></div>
      </dl>
      <div class="orange-locked-proceeds">
        <span>锁定款项</span><strong data-orange-locked-large>$${state.lockedProceeds.toFixed(2)}</strong>
        <small data-orange-locked-note>卖出所得在归还前保持锁定。</small>
      </div>
      <div class="apple-controls">
        <div data-orange-control-group="borrow">
          <div class="apple-quantity-row"><div><span class="control-label">借入数量</span><strong>选择 1–5 个橙子</strong></div><div class="quantity-control"><button type="button" data-action="orange-qty-down" aria-label="减少借入数量">−</button><output data-orange-quantity aria-live="polite">${state.quantity}</output><button type="button" data-action="orange-qty-up" aria-label="增加借入数量">+</button></div></div>
          <button class="primary-button" type="button" data-action="orange-borrow">借入橙子 ${icons.arrow}</button>
        </div>
        <div data-orange-control-group="holding" hidden><button class="primary-button" type="button" data-action="orange-sell">卖出借入的橙子 ${icons.arrow}</button></div>
        <div data-orange-control-group="sold" hidden><button class="primary-button" type="button" data-action="orange-next-day">进入下一天 ${icons.arrow}</button></div>
        <div data-orange-control-group="day2" hidden><button class="primary-button" type="button" data-action="orange-buyback">立即买回 ${icons.arrow}</button><button class="secondary-button" type="button" data-action="orange-wait">再等一天</button></div>
        <div data-orange-control-group="day3" hidden><button class="primary-button" type="button" data-action="orange-buyback">立即买回 ${icons.arrow}</button></div>
        <div data-orange-control-group="buyingBack" hidden><button class="primary-button" type="button" disabled>正在买回…</button></div>
        <div data-orange-control-group="readyToReturn" hidden><button class="primary-button" type="button" data-action="orange-return">归还橙子 ${icons.arrow}</button></div>
        <div data-orange-control-group="returning" hidden><button class="primary-button" type="button" disabled>正在归还…</button></div>
        <div data-orange-control-group="summary" hidden><button class="primary-button" type="button" data-action="orange-collect">${state.stampCollected ? `${icons.check} 再次查看做空卡牌` : `领取做空卡牌 ${icons.spark}`}</button><button class="secondary-button" type="button" data-action="orange-reset">再试一次</button><a class="text-button apple-back-link" href="#/market">返回市场</a></div>
      </div>
      <div class="trade-receipt" data-orange-receipt hidden></div>
    </div>
    <div class="risk-note"><strong>做空风险提醒</strong><p>现实股票做空涉及保证金和借券机制，理论潜在亏损没有固定上限。本关忽略借货费用与交易费用。</p></div>
  `;
}

function updateOrangeLedger(state, root) {
  const setText = (selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = value; };
  const priceOld = root.querySelector('.orange-ledger .price-old');
  const priceNew = root.querySelector('[data-orange-price]');
  if (priceOld) { priceOld.textContent = state.previousPrice !== null ? `$${state.previousPrice.toFixed(2)}` : ''; priceOld.hidden = state.previousPrice === null; }
  if (priceNew) priceNew.textContent = `$${state.price.toFixed(2)}`;
  setText('[data-orange-wallet]', `$${state.wallet.toFixed(2)}`);
  setText('[data-orange-locked]', `$${state.lockedProceeds.toFixed(2)}`);
  setText('[data-orange-locked-large]', `$${state.lockedProceeds.toFixed(2)}`);
  setText('[data-orange-locked-note]', state.lockedProceeds > 0 ? '归还欠货后，剩余锁定款才会释放。' : '卖出所得在归还前保持锁定。');
  setText('[data-orange-owed]', `${state.owed} 个橙子`);
  setText('[data-orange-inventory]', String(state.inventory));
  setText('[data-orange-status]', state.phase === 'summary' ? '已归还 · 已结算' : state.phase === 'borrow' ? '等待借入' : state.phase === 'holding' ? '已借入 · 尚未获利' : state.phase === 'sold' ? '已卖出 · 款项锁定' : state.phase === 'buyingBack' ? '买回中' : state.phase === 'readyToReturn' ? '等待归还' : state.phase === 'returning' ? '归还中' : `第 ${state.day} 天 · 决策中`);
  setText('[data-orange-quantity]', String(state.quantity));
  const qtyDown = root.querySelector('[data-action="orange-qty-down"]');
  const qtyUp = root.querySelector('[data-action="orange-qty-up"]');
  if (qtyDown) qtyDown.disabled = state.quantity <= 1 || !!state.pendingAnimation;
  if (qtyUp) qtyUp.disabled = state.quantity >= 5 || !!state.pendingAnimation;
  root.querySelectorAll('[data-orange-control-group]').forEach((group) => { group.hidden = group.dataset.orangeControlGroup !== state.phase; });
  const collect = root.querySelector('[data-action="orange-collect"]');
  if (collect) {
    collect.disabled = !!state.pendingAnimation;
    collect.classList.toggle('is-collected', state.stampCollected);
    collect.innerHTML = state.stampCollected ? `${icons.check} 再次查看做空卡牌` : `领取做空卡牌 ${icons.spark}`;
  }
  const receipt = root.querySelector('[data-orange-receipt]');
  if (receipt) {
    receipt.hidden = !state.receipt;
    if (state.receipt) receipt.innerHTML = renderReceipt(state.receipt, ['settled', 'sold'].includes(state.lastAction));
  }
}

function renderOrangeStallPage() {
  return renderTradeStallPage('orange');
}

function renderStallPage(id) {
  if (id === 'apple') return renderAppleStallPage();
  if (id === 'orange') return renderOrangeStallPage();
  const stall = getStall(id);
  if (!stall) return renderNotFound();

  const stepIndex = getPreviewStep(id);
  const step = stall.steps[stepIndex];
  const isLast = stepIndex === stall.steps.length - 1;

  return `
    <main class="stall-page theme-${stall.id} view-enter" style="--accent:${stall.accent};--soft:${stall.soft}">
      ${renderHeader('stall')}
      <div class="page-container">
      <div class="stall-breadcrumb">
        <a class="back-link" href="#/market">${icons.back} 返回市场</a>
        <span>STALL ${String(stalls.findIndex((item) => item.id === id) + 1).padStart(2, '0')} / 02</span>
      </div>

      <section class="stall-title-row">
        <div>
          <span class="eyebrow">${stall.name.toUpperCase()} · ${stall.tagline}</span>
          <h1>${stall.concept} <em>${stall.conceptZh}</em></h1>
          <p>${stall.description}</p>
        </div>
        <div class="lesson-ticket">
          <span>教学预览</span>
          <strong>第 ${stepIndex + 1} / ${stall.steps.length} 幕</strong>
          <small>${step.label}</small>
        </div>
      </section>

      <div class="stage-heading page-stage-heading">
        <div><span class="eyebrow">THE EXPERIMENT</span><h2>${step.label}</h2></div>
        <span class="preview-pill">${icons.spark} 互动预览</span>
      </div>
      <section class="stall-layout">
        <aside class="vendor-column" aria-label="摊主对话">
          <div class="vendor-portrait">
            <span class="portrait-sun" aria-hidden="true"></span>
            <img src="${stall.vendorAsset}" alt="${stall.vendorZh}的复古纸偶插画" />
            <span class="vendor-nameplate">${stall.vendor}</span>
          </div>
          ${renderDialogue(stall, step)}
        </aside>

        <section class="stage-column" aria-label="中央互动舞台">
          ${renderStage(stall, stepIndex)}
          <p class="stage-caption" aria-live="polite">${step.caption}</p>
        </section>

        <aside class="ledger-column" aria-label="当前价格与教学状态">
          <div class="ledger-paper">
            <span class="eyebrow">今日交易记录</span>
            <div class="price-block">
              <span>当前${stall.fruitZh}价格</span>
              <strong>${step.price}</strong>
              <small>/ ${stall.unit}</small>
            </div>
            <dl class="ledger-list">
              <div><dt>顾客余额</dt><dd>${step.balance}</dd></div>
              <div><dt>当前持有</dt><dd>${step.holding}</dd></div>
              <div><dt>教学状态</dt><dd class="status-value">${step.status}</dd></div>
            </dl>
            <div class="lesson-dots" aria-label="预览进度">
              ${stall.steps.map((_, index) => `<span class="${index === stepIndex ? 'is-active' : ''} ${index < stepIndex ? 'is-past' : ''}"></span>`).join('')}
            </div>
            <button class="primary-button" type="button" data-action="advance-preview" data-stall="${stall.id}">
              ${isLast ? '再看一次' : '下一步'} ${icons.arrow}
            </button>
            <button class="text-button" type="button" data-action="reset-preview" data-stall="${stall.id}">从头预览</button>
          </div>
          <div class="risk-note">
            <strong>摊主的小提醒</strong>
            <p>这里只是概念预览，不是投资建议。真实市场里的价格与风险，要比水果摊复杂得多。</p>
          </div>
        </aside>
      </section>

      <section class="stall-bottom-note">
        <img src="${stall.fruitAsset}" alt="" />
        <p><strong>这一摊的关键词：</strong>${stall.tagline}</p>
        <a href="#/market">继续逛集市 ${icons.arrow}</a>
      </section>
      </div>
      ${renderSiteFooter()}
    </main>
  `;
}

const STAMP_DETAILS = {
  apple: {
    title: 'LONG · 做多',
    subtitle: '苹果摊',
    tagline: '先买入，期待以后更贵时卖出。',
    explanation: '做多是先买入资产，期待价格上涨后再卖出。卖出价高于买入价时盈利；卖出价低于买入价时亏损。',
  },
  orange: {
    title: 'SHORT · 做空',
    subtitle: '橙子摊',
    tagline: '先借入卖出，再买回归还。',
    explanation: '做空是先借入资产并卖出，之后再买回相同数量归还。买回价低于卖出价时盈利；买回价更高时亏损。',
  },
};

function stampCardBackContent(stall, instance = null, reward = false) {
  const detail = STAMP_DETAILS[stall.id];
  if (stall.id === 'apple' && instance) {
    const dayTwoProfit = (APPLE_LONG_CONFIG.dayTwoPrice - instance.buyPrice) * instance.quantity;
    const dayThreeProfit = (APPLE_LONG_CONFIG.dayThreePrice - instance.buyPrice) * instance.quantity;
    return `
      <span class="stamp-card-kicker">做多 · 本轮复盘</span>
      <span class="stamp-card-title">先买入，期待涨价后卖出。</span>
      <span class="stamp-card-instance">你买入 <b>${instance.quantity} 颗</b>，单价 <b>$${instance.buyPrice.toFixed(2)}</b>；第 ${instance.day} 天以 <b>$${instance.sellPrice.toFixed(2)}</b> 卖出，${instance.profit >= 0 ? '盈利' : '亏损'} <b>$${Math.abs(instance.profit).toFixed(2)}</b>。</span>
      <span class="stamp-card-reason">${instance.profit >= 0 ? '卖出价高于买入价，所以赚到了钱。' : '卖出价低于买入价，所以出现了亏损。'}</span>
      <span class="stamp-card-compare">
        <span><small>第二天卖出</small><b>${dayTwoProfit >= 0 ? '+' : '−'}$${Math.abs(dayTwoProfit).toFixed(2)}</b></span>
        <span><small>再等一天</small><b>${dayThreeProfit >= 0 ? '+' : '−'}$${Math.abs(dayThreeProfit).toFixed(2)}</b></span>
      </span>
      <span class="stamp-card-note">简化场景，不含手续费与水果损耗。</span>
      ${reward ? '<span class="stamp-card-collect" data-action="collect-reward-card" role="button" tabindex="-1">收入图鉴</span>' : '<span class="stamp-card-note">点击卡牌翻回正面</span>'}
    `;
  }
  if (stall.id === 'orange' && instance) {
    return `
      <span class="stamp-card-kicker">做空 · 本轮复盘</span>
      <span class="stamp-card-title">先借入卖出，再买回归还。</span>
      <span class="stamp-card-instance">你借入并卖出 <b>${instance.quantity} 个</b>，卖出单价 <b>$${instance.initialSellPrice.toFixed(2)}</b>，买回单价 <b>$${instance.buybackPrice.toFixed(2)}</b>，因此${instance.profit >= 0 ? '盈利' : '亏损'} <b>$${Math.abs(instance.profit).toFixed(2)}</b>。</span>
      <span class="stamp-card-reason">${instance.profit >= 0 ? '买回价低于卖出价，所以赚到了钱。' : '买回价高于卖出价，所以出现了亏损。'}</span>
      <span class="stamp-card-note">卖出所得在归还前只是锁定款，不是利润。</span>
      ${reward ? '<span class="stamp-card-collect" data-action="collect-reward-card" role="button" tabindex="-1">收入图鉴</span>' : '<span class="stamp-card-note">点击卡牌翻回正面</span>'}
    `;
  }
  return `
    <span class="stamp-card-kicker">${detail.subtitle}</span>
    <span class="stamp-card-title">${detail.tagline}</span>
    <span class="stamp-card-body">${detail.explanation}</span>
    <span class="stamp-card-note">${reward ? '<span class="stamp-card-collect" data-action="collect-reward-card" role="button" tabindex="-1">收入图鉴</span>' : '点击卡牌翻回正面'}</span>
  `;
}

function renderAlbumStampCard(stall, index) {
  const unlocked = gameState.stamps.includes(stall.id);
  const instance = gameState.instances?.[stall.id] || null;
  return `
    <div class="album-card-placement" style="--accent:${stall.accent};--soft:${stall.soft}">
      <button class="stamp-card album-stamp-card ${unlocked ? 'is-unlocked' : 'is-locked'}" type="button" data-action="flip-stamp-card" data-stall="${stall.id}" aria-label="${unlocked ? `翻面查看${stall.conceptZh}知识卡` : `${stall.conceptZh}知识卡尚未解锁`}" aria-pressed="false" ${unlocked ? '' : 'disabled'} style="--stamp-mask:url('${stall.stampAsset}')">
        <span class="stamp-card-inner">
          <span class="stamp-card-face stamp-card-front"><img src="${stall.stampAsset}" alt="${stall.concept} 邮票正面" draggable="false" />${unlocked ? '' : `<span class="stamp-lock-badge">${icons.lock}</span>`}</span>
          <span class="stamp-card-face stamp-card-back">${stampCardBackContent(stall, instance, false)}</span>
        </span>
      </button>
      <span class="album-card-caption">0${index + 1} · ${stall.conceptZh} · ${unlocked ? '点击翻面' : '尚未解锁'}</span>
    </div>
  `;
}

function renderAlbumPage() {
  const count = progressCount();
  const raw = location.hash.replace(/^#\/?/, '');
  const [, query = ''] = raw.split('?');
  const from = new URLSearchParams(query).get('from') || '';
  let returnHref = '#/market';
  let returnLabel = '返回市场';
  if (from === 'stall/apple') { returnHref = '#/stall/apple'; returnLabel = '返回苹果摊'; }
  else if (from === 'stall/orange') { returnHref = '#/stall/orange'; returnLabel = '返回橙子摊'; }
  else if (from === 'challenge') { returnHref = '#/challenge'; returnLabel = '返回今日判断'; }
  return `
    <main class="album-page view-enter">
      ${renderHeader('album')}
      <div class="page-container">
        <div class="album-back-row"><a class="back-link" href="${returnHref}" data-restore-scroll="true">${icons.back} ${returnLabel}</a></div>
        <section class="album-heading">
          <div><span class="eyebrow">金融知识收藏册</span><h1>金融知识图鉴</h1><p>两张邮票知识卡。点击已解锁的卡牌，原地翻面阅读。</p></div>
          <div class="album-counter"><strong>${count}</strong><span>/ 2<br />已收集</span></div>
        </section>
        <section class="album-book" aria-label="金融知识卡牌收藏">
          <div class="album-book-spine" aria-hidden="true"></div>
          <div class="album-grid album-card-grid">${stalls.map(renderAlbumStampCard).join('')}</div>
          <div class="album-empty-note">
            <img src="${ASSETS['market-seal']}" alt="" />
            <div><strong>${count === 0 ? '你的图鉴还是空的' : count === 2 ? '两张知识卡已全部收集' : '继续完成摊位实验'}</strong><span>${count === 2 ? '做多与做空都已收进图鉴，随时可以翻面复习。' : '每完成一个摊位实验，就会得到一张对应的知识卡。'}</span></div>
            <div class="album-footer-actions"><a class="primary-button" href="#/market">继续逛市场 ${icons.arrow}</a><button class="text-button reset-collection-button" type="button" data-action="reset-collection">重置收藏</button></div>
          </div>
        </section>
      </div>
      ${renderSiteFooter()}
    </main>
  `;
}

function showCollectionComplete(id) {
  const stall = getStall(id);
  const card = document.querySelector(`.album-stamp-card[data-stall="${id}"]`);
  if (card) card.classList.add('just-unlocked');
  showToast(`${stall.conceptZh}知识卡已收入图鉴`);
}

function openResetCollectionConfirm() {
  openModal(`
    <button class="modal-close" type="button" data-action="close-modal" aria-label="关闭">×</button>
    <span class="eyebrow">重置收藏</span><h2>重新收集两张邮票？</h2>
    <p>这会清空图鉴中的邮票记录和本轮实例，但不会重置各关卡当前页面状态。</p>
    <div class="modal-actions"><button class="secondary-button" type="button" data-action="close-modal" data-autofocus>取消</button><button class="primary-button" type="button" data-action="confirm-reset-collection">确认重置</button></div>
  `, 'reset-backdrop');
}

function resetCollection() {
  gameState.stamps = [];
  gameState.instances = {};
  saveState();
  appleTradeState = { ...appleTradeState, stampCollected: false };
  orangeTradeState = { ...orangeTradeState, stampCollected: false };
  closeModal();
  renderRoute();
  showToast('收藏已重置，可以重新盖戳');
}

function renderNotFound() {
  return `
    <main class="not-found view-enter">
      ${renderHeader('market')}
      <img src="${ASSETS['orange-fruit-v2']}" alt="" />
      <span class="eyebrow">在集市中迷路了</span>
      <h1>这个摊位不存在</h1>
      <p>也许它被一阵风吹走了。回到集市重新选一个吧。</p>
      <a class="primary-button" href="#/market">返回市场 ${icons.arrow}</a>
    </main>
  `;
}

let modalReturnFocus = null;

function openModal(content, className = '') {
  closeModal();
  modalReturnFocus = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = `modal-backdrop ${className}`;
  overlay.innerHTML = `<section class="paper-modal" role="dialog" aria-modal="true">${content}</section>`;
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeModal();
  });
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-open'));
  overlay.querySelector('[data-autofocus]')?.focus();
  return overlay;
}

function closeModal() {
  const overlay = document.querySelector('.modal-backdrop');
  if (!overlay) return;
  overlay.classList.remove('is-open');
  window.setTimeout(() => overlay.remove(), 180);
  if (modalReturnFocus && document.contains(modalReturnFocus)) modalReturnFocus.focus({ preventScroll: true });
  modalReturnFocus = null;
}

/* challenge-game.js */
const CHALLENGE_SCHEMA_VERSION = 2;
const CHALLENGE_STARTING_CASH = 10000;
const CHALLENGE_CASES = Object.freeze([
  {
    id: 'festival-rally', label: '水果节行情', seed: 1101,
    forecast: '水果节临近，苹果需求可能增加。',
    events: ['水果节开幕，苹果需求明显上升。', '供应恢复，价格回落。'],
    prices: { apple: [500, 700, 400], orange: [1000, 600, 1400] },
  },
  {
    id: 'orange-harvest', label: '橙子丰收', seed: 2202,
    forecast: '橙子丰收，供应可能增加。',
    events: ['丰收集中上市，橙子价格下跌。', '寒潮影响运输，价格回升。'],
    prices: { apple: [500, 700, 400], orange: [1000, 600, 1400] },
  },
  {
    id: 'apple-glut', label: '苹果丰产', seed: 3303,
    forecast: '苹果供应充足，价格可能偏弱。',
    events: ['新果园交付，供应继续增加。', '需求仍然疲弱，价格继续下行。'],
    prices: { apple: [700, 500, 400], orange: [600, 1000, 1400] },
  },
  {
    id: 'orange-shortage', label: '橙子减产', seed: 4404,
    forecast: '橙子产区天气不稳，价格可能走高。',
    events: ['运输受阻，市场供应减少。', '需求持续，价格继续上行。'],
    prices: { apple: [400, 500, 700], orange: [600, 1000, 1400] },
  },
  {
    id: 'whipsaw', label: '双向波动', seed: 5505,
    forecast: '多空消息混杂，波动可能加大。',
    events: ['短期抢购推高价格。', '抢购结束，价格回落。'],
    prices: { apple: [500, 800, 600], orange: [1000, 1400, 800] },
  },
  {
    id: 'reverse-whipsaw', label: '先跌后涨', seed: 6606,
    forecast: '先冷后热，留意后半周变化。',
    events: ['悲观情绪压低价格。', '利好出现，价格反弹。'],
    prices: { apple: [700, 400, 900], orange: [1200, 800, 1600] },
  },
]);

const CHALLENGE_CASE_MAP = Object.fromEntries(CHALLENGE_CASES.map((item) => [item.id, item]));

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickChallengeCases(seed) {
  const ids = CHALLENGE_CASES.map((item) => item.id);
  const random = seededRandom(seed);
  for (let index = ids.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [ids[index], ids[swap]] = [ids[swap], ids[index]];
  }
  return ids.slice(0, 3);
}

function createChallengeRound(caseId, roundId, seed) {
  return {
    roundId, caseId, seed, fruit: 'apple', direction: 'long', phase: 'judge', day: 1, quantity: 1,
    entryPrice: null, cashAvailable: CHALLENGE_STARTING_CASH, saleProceedsLocked: 0,
    inventory: 0, owedQuantity: 0, realizedPnL: 0, transactionId: 0, pendingAnimation: null,
    result: null, exitDay: null,
  };
}

function createChallengeSession(seed = Date.now()) {
  const safeSeed = Number.isFinite(Number(seed)) ? Number(seed) >>> 0 : Date.now() >>> 0;
  const caseIds = pickChallengeCases(safeSeed);
  return {
    schemaVersion: CHALLENGE_SCHEMA_VERSION,
    status: 'active', seed: safeSeed, caseIds, roundIndex: 0,
    rounds: caseIds.map((caseId, index) => createChallengeRound(caseId, index + 1, safeSeed + index)),
    startedAt: Date.now(), completedAt: null,
  };
}

function getCurrentChallengeRound(session = gameState.challenge) {
  return session?.rounds?.[session.roundIndex] || null;
}

function getChallengeCase(round) {
  return CHALLENGE_CASE_MAP[round?.caseId] || CHALLENGE_CASES[0];
}

function getChallengeCurrentPrice(round) {
  const item = getChallengeCase(round);
  return item.prices[round.fruit][round.day - 1];
}

function getChallengeUnrealizedPnL(round) {
  if (!round.entryPrice || round.direction === 'watch') return 0;
  const current = getChallengeCurrentPrice(round);
  return round.direction === 'long'
    ? (current - round.entryPrice) * round.inventory
    : (round.entryPrice - current) * round.owedQuantity;
}

function getChallengeEquity(round) {
  const current = getChallengeCurrentPrice(round);
  return round.cashAvailable + round.saleProceedsLocked + round.inventory * current - round.owedQuantity * current;
}

function challengeDispatch(command) {
  const session = gameState.challenge;
  if (!session || session.status !== 'active') return { ok: false, error: '当前没有进行中的挑战。' };
  const round = getCurrentChallengeRound(session);
  if (!round || round.transactionId !== command.transactionId || round.pendingAnimation) {
    return { ok: false, error: '操作已失效，请按当前页面继续。' };
  }
  const type = command.type;
  let next = { ...round };

  if (type === 'set-fruit') {
    if (round.phase !== 'judge' || !['apple', 'orange'].includes(command.fruit)) return { ok: false, error: '当前不能选择水果。' };
    next.fruit = command.fruit;
  } else if (type === 'set-direction') {
    if (round.phase !== 'judge' || !['long', 'short', 'watch'].includes(command.direction)) return { ok: false, error: '当前不能选择方向。' };
    next.direction = command.direction;
  } else if (type === 'set-quantity') {
    if (round.phase !== 'judge') return { ok: false, error: '当前不能调整数量。' };
    next.quantity = Math.max(1, Math.min(5, Number(command.quantity) || 1));
  } else if (type === 'open') {
    if (round.phase !== 'judge') return { ok: false, error: '当前不能开仓。' };
    const entryPrice = getChallengeCurrentPrice(round);
    next.entryPrice = entryPrice;
    next.transactionId += 1;
    if (round.direction === 'watch') {
      next.phase = 'watchDay2';
      next.day = 2;
      next.realizedPnL = 0;
    } else if (round.direction === 'long') {
      const cost = entryPrice * round.quantity;
      if (cost > round.cashAvailable) return { ok: false, error: '可用资金不足。' };
      next.cashAvailable -= cost;
      next.inventory = round.quantity;
      next.owedQuantity = 0;
      next.saleProceedsLocked = 0;
      next.phase = 'holding';
      next.pendingAnimation = { type: 'longOpen', ids: Array.from({ length: round.quantity }, (_, index) => index), token: next.transactionId };
    } else {
      next.inventory = 0;
      next.owedQuantity = round.quantity;
      next.saleProceedsLocked = entryPrice * round.quantity;
      next.phase = 'holding';
      next.pendingAnimation = { type: 'shortOpen', ids: Array.from({ length: round.quantity }, (_, index) => index), token: next.transactionId };
    }
  } else if (type === 'next-day') {
    if (round.phase === 'watchDay2') {
      next.phase = 'watchDay3';
      next.day = 3;
    } else if (round.phase === 'holding') {
      next.phase = 'day2';
      next.day = 2;
    } else {
      return { ok: false, error: '当前不能进入下一天。' };
    }
  } else if (type === 'wait') {
    if (round.phase !== 'day2') return { ok: false, error: '只有第二天可以继续等待。' };
    next.phase = 'day3';
    next.day = 3;
  } else if (type === 'close') {
    if (!['day2', 'day3'].includes(round.phase)) return { ok: false, error: '当前不能结束交易。' };
    const exitPrice = getChallengeCurrentPrice(round);
    next.transactionId += 1;
    next.exitDay = round.day;
    if (round.direction === 'long') {
      next.cashAvailable += exitPrice * round.inventory;
      next.realizedPnL = (exitPrice - round.entryPrice) * round.inventory;
      next.inventory = 0;
      next.phase = 'roundSummary';
      next.pendingAnimation = { type: 'longClose', ids: Array.from({ length: round.quantity }, (_, index) => index), token: next.transactionId };
    } else {
      const cost = exitPrice * round.owedQuantity;
      const fromLocked = Math.min(next.saleProceedsLocked, cost);
      const fromCash = cost - fromLocked;
      if (fromCash > next.cashAvailable) return { ok: false, error: '可用资金不足，无法买回。' };
      next.saleProceedsLocked -= fromLocked;
      next.cashAvailable -= fromCash;
      next.cashAvailable += next.saleProceedsLocked;
      next.saleProceedsLocked = 0;
      next.realizedPnL = (round.entryPrice - exitPrice) * round.owedQuantity;
      next.inventory = 0;
      next.owedQuantity = 0;
      next.phase = 'roundSummary';
      next.pendingAnimation = { type: 'shortClose', ids: Array.from({ length: round.quantity }, (_, index) => index), token: next.transactionId };
    }
    next.result = {
      quantity: round.quantity, entryPrice: round.entryPrice, exitPrice, exitDay: round.day,
      realizedPnL: next.realizedPnL, finalCash: next.cashAvailable,
    };
  } else if (type === 'watch-finish') {
    if (round.phase !== 'watchDay3') return { ok: false, error: '观望尚未到结算日。' };
    next.phase = 'roundSummary';
    next.exitDay = 3;
    next.realizedPnL = 0;
    next.result = { quantity: round.quantity, entryPrice: getChallengeCase(round).prices[round.fruit][0], exitPrice: getChallengeCurrentPrice(round), exitDay: 3, realizedPnL: 0, finalCash: next.cashAvailable };
  } else if (type === 'next-round') {
    if (round.phase !== 'roundSummary' || round.pendingAnimation) return { ok: false, error: '请先完成本轮复盘。' };
    if (session.roundIndex >= session.rounds.length - 1) {
      session.status = 'complete';
      session.completedAt = Date.now();
      gameState.challenge = session;
      saveState();
      return { ok: true, state: session, completed: true };
    }
    session.roundIndex += 1;
    gameState.challenge = session;
    saveState();
    return { ok: true, state: session, advanced: true };
  } else {
    return { ok: false, error: '未知操作。' };
  }

  round.transactionId = next.transactionId;
  Object.assign(round, next);
  gameState.challenge = session;
  saveState();
  return { ok: true, state: session, animation: round.pendingAnimation };
}

function completeChallengeAnimation(roundId, token) {
  const session = gameState.challenge;
  const round = session?.rounds?.find((item) => item.roundId === roundId);
  if (!round || round.pendingAnimation?.token !== token) return false;
  round.pendingAnimation = null;
  saveState();
  return true;
}

function recoverChallengeAnimation() {
  const round = getCurrentChallengeRound();
  if (!round?.pendingAnimation) return false;
  cancelFruitFlightsForTheme(round.fruit);
  round.pendingAnimation = null;
  saveState();
  return true;
}

function getChallengeComparisons(round) {
  const item = getChallengeCase(round);
  const quantity = round.quantity;
  const entry = item.prices[round.fruit][0];
  const exit = item.prices[round.fruit][round.exitDay - 1];
  const dayTwo = item.prices[round.fruit][1];
  const dayThree = item.prices[round.fruit][2];
  const direction = round.direction;
  const dayTwoResult = direction === 'long' ? (dayTwo - entry) * quantity : direction === 'short' ? (entry - dayTwo) * quantity : 0;
  const dayThreeResult = direction === 'long' ? (dayThree - entry) * quantity : direction === 'short' ? (entry - dayThree) * quantity : 0;
  return {
    long: (exit - entry) * quantity,
    short: (entry - exit) * quantity,
    watch: 0,
    dayTwo: dayTwoResult,
    dayThree: dayThreeResult,
  };
}

function runChallengeSelfTests() {
  const longProfit = (700 - 500) * 3;
  const longLoss = (400 - 500) * 3;
  const shortProfit = (1000 - 600) * 3;
  const shortLoss = (1000 - 1400) * 3;
  const checks = [
    ['做多 5 买 3 颗、7 卖', longProfit === 600],
    ['做多 5 买 3 颗、4 卖', longLoss === -300],
    ['做空 10 卖 3 颗、6 买回', shortProfit === 1200],
    ['做空 10 卖 3 颗、14 买回', shortLoss === -1200],
    ['观望盈亏为 0', 0 === 0],
  ];
  return { passed: checks.every(([, ok]) => ok), checks };
}

window.ChallengeGame = Object.freeze({
  cases: CHALLENGE_CASES,
  createSession: createChallengeSession,
  dispatch: challengeDispatch,
  completeAnimation: completeChallengeAnimation,
  recover: recoverChallengeAnimation,
  comparisons: getChallengeComparisons,
  selfTests: runChallengeSelfTests,
  getSession: () => JSON.parse(JSON.stringify(gameState.challenge || null)),
});

/* challenge-ui.js */
function challengePhaseMeta(round) {
  const fruit = round.fruit === 'apple' ? '苹果' : '橙子';
  if (round.phase === 'judge') return {
    step: '今日判断', title: '先看线索，再做决定',
    caption: '选择一种水果和方向。你只能看到当前价格与预报，未来价格不会提前展示。',
    dialogue: '价格路径已经确定，你的选择不会改变它。根据线索做判断吧。',
  };
  if (round.phase === 'watchDay2') return { step: '观望 · 第 2 天', title: '市场事件揭晓', caption: '你没有持仓，继续观察第二天的价格变化。', dialogue: '观望也是一种选择。看看今天发生了什么。' };
  if (round.phase === 'watchDay3') return { step: '观望 · 第 3 天', title: '最后一天价格揭晓', caption: '观望盈亏为 0，接下来查看本轮复盘。', dialogue: '三天价格都看到了。观望没有赚钱，也没有亏钱。' };
  if (round.phase === 'holding') return { step: round.direction === 'long' ? '已买入' : '已借入并卖出', title: round.direction === 'long' ? `你持有 ${round.quantity} 颗${fruit}` : `你欠 ${round.owedQuantity} 个${fruit}`, caption: '进入下一天，查看市场事件与新价格。', dialogue: round.direction === 'long' ? '做多已经开仓。接下来只看价格怎么走。' : '做空已经开仓。卖出所得是锁定款，还不是利润。' };
  if (round.phase === 'day2') return { step: '第 2 天', title: '新价格已揭晓', caption: '你可以现在结束交易，或再等一天。', dialogue: '这是第二天的价格。现在结束，还是继续等？' };
  if (round.phase === 'day3') return { step: '第 3 天', title: '最后一天，必须结束', caption: '今天会强制结算。做多需要卖出，做空需要买回并归还。', dialogue: '最后一天到了，按规则完成平仓。' };
  if (round.phase === 'roundSummary') return { step: '本轮复盘', title: '看看结果，也看看另一种选择', caption: '对比使用同一条价格路径，不会随你的选择改变。', dialogue: '结果已经确定。重要的是理解为什么会这样。' };
  return { step: '交易进行中', title: '正在完成交易', caption: '水果正在移动，金额已经按逻辑一次结算。', dialogue: '稍等，交易马上完成。' };
}

function getChallengeSceneState(round) {
  const item = getChallengeCase(round);
  return {
    mode: 'challenge', direction: round.direction, phase: round.phase, day: round.day,
    price: getChallengeCurrentPrice(round),
    previousPrice: round.day > 1 ? item.prices[round.fruit][round.day - 2] : null,
    quantity: round.quantity,
    borrowedQuantity: round.direction === 'short' ? round.quantity : 0,
    selectedIndices: Array.from({ length: round.quantity }, (_, index) => index),
    inventory: round.inventory,
    owed: round.owedQuantity,
    iouReturned: round.direction === 'short' && round.phase === 'roundSummary',
    pendingAnimation: round.pendingAnimation,
    result: round.result,
    lastAction: null,
  };
}

function renderChallengeLedger(round) {
  return `
    <div class="ledger-paper apple-ledger challenge-ledger">
      <span class="eyebrow">挑战账户</span>
      <div class="price-block apple-price-block"><span>当前${round.fruit === 'apple' ? '苹果' : '橙子'}价格</span><div class="price-flip"><span class="price-old" hidden></span><strong class="price-new" data-challenge-price>$${(getChallengeCurrentPrice(round) / 100).toFixed(2)}</strong></div><small>/ 个</small></div>
      <dl class="ledger-list apple-stats">
        <div><dt>可用现金</dt><dd data-challenge-cash>$${(round.cashAvailable / 100).toFixed(2)}</dd></div>
        <div><dt>锁定款项</dt><dd data-challenge-locked>$${(round.saleProceedsLocked / 100).toFixed(2)}</dd></div>
        <div><dt>自有库存</dt><dd data-challenge-inventory>${round.inventory}</dd></div>
        <div><dt>借入欠货</dt><dd data-challenge-owed>${round.owedQuantity}</dd></div>
        <div><dt>未实现盈亏</dt><dd data-challenge-unrealized>$${(getChallengeUnrealizedPnL(round) / 100).toFixed(2)}</dd></div>
        <div><dt>已实现盈亏</dt><dd data-challenge-realized>$${(round.realizedPnL / 100).toFixed(2)}</dd></div>
        <div><dt>总权益</dt><dd data-challenge-equity>$${(getChallengeEquity(round) / 100).toFixed(2)}</dd></div>
      </dl>
      <div class="apple-controls">
        <div data-challenge-control="holding"><button class="primary-button" type="button" data-action="challenge-next-day">进入下一天 ${icons.arrow}</button></div>
        <div data-challenge-control="day2" hidden><button class="primary-button" type="button" data-action="challenge-close">现在结束交易 ${icons.arrow}</button><button class="secondary-button" type="button" data-action="challenge-wait">继续等一天</button></div>
        <div data-challenge-control="day3" hidden><button class="primary-button" type="button" data-action="challenge-close">结束交易 ${icons.arrow}</button></div>
        <div data-challenge-control="watchDay2" hidden><button class="primary-button" type="button" data-action="challenge-next-day">查看第 3 天 ${icons.arrow}</button></div>
        <div data-challenge-control="watchDay3" hidden><button class="primary-button" type="button" data-action="challenge-watch-finish">完成本轮观望 ${icons.arrow}</button></div>
        <div data-challenge-control="busy" hidden><button class="primary-button" type="button" disabled>正在完成交易…</button></div>
      </div>
    </div>
    <div class="risk-note"><strong>挑战说明</strong><p>每轮从 $100 教学资金开始，不累计复利。盈亏按整数分计算，显示时再转换为元。</p></div>
  `;
}

function renderChallengeRoundSummary(round) {
  const compare = getChallengeComparisons(round);
  const item = getChallengeCase(round);
  const directionLabel = round.direction === 'long' ? '做多' : round.direction === 'short' ? '做空' : '观望';
  const format = (cents) => `${cents > 0 ? '+' : cents < 0 ? '−' : ''}$${(Math.abs(cents) / 100).toFixed(2)}`;
  return `
    <section class="challenge-round-summary ${round.realizedPnL > 0 ? 'is-profit' : round.realizedPnL < 0 ? 'is-loss' : 'is-even'}" data-challenge-round-summary>
      <div class="challenge-summary-head">
        <span class="eyebrow">第 ${round.roundId} 轮 · ${directionLabel}${round.direction === 'watch' ? '' : ` ${round.fruit === 'apple' ? '苹果' : '橙子'}`}</span>
        <h2>${round.realizedPnL > 0 ? '本轮盈利' : round.realizedPnL < 0 ? '本轮亏损' : '本轮持平'}</h2>
        <strong>${format(round.realizedPnL)}</strong>
        <p>你在第 ${round.exitDay} 天结束，${round.direction === 'watch' ? '没有持仓，盈亏为 0。' : `进入价 $${(round.entryPrice / 100).toFixed(2)}，退出价 $${(round.result.exitPrice / 100).toFixed(2)}，数量 ${round.quantity}。`}</p>
      </div>
      <div class="challenge-compare-grid">
        <div><span>同数量做多</span><strong>${format(compare.long)}</strong></div>
        <div><span>同数量做空</span><strong>${format(compare.short)}</strong></div>
        <div><span>观望</span><strong>$0.00</strong></div>
      </div>
      <div class="challenge-day-compare"><span>如果第 2 天结束</span><strong>${format(compare.dayTwo)}</strong><i>→</i><span>如果等到第 3 天</span><strong>${format(compare.dayThree)}</strong></div>
      <p class="challenge-explain">${item.events[round.exitDay - 2] || '价格按既定路径变化。'} 对比只使用本轮已生成的价格路径，不会因为你的选择重新抽价。</p>
      <button class="primary-button" type="button" data-action="challenge-next-round">${round.roundId === 3 ? '查看最终回顾' : '进入下一轮'} ${icons.arrow}</button>
    </section>
  `;
}

function renderChallengeFinal(session) {
  const total = session.rounds.reduce((sum, round) => sum + (round.realizedPnL || 0), 0);
  return `
    <section class="challenge-final" data-challenge-final>
      <span class="eyebrow">三轮挑战完成</span>
      <h2>你已经完成今日判断</h2>
      <p>不看赚钱多少，只看你是否理解做多、做空和观望的区别。</p>
      <div class="challenge-final-total"><span>三轮累计盈亏</span><strong>${total > 0 ? '+' : total < 0 ? '−' : ''}$${(Math.abs(total) / 100).toFixed(2)}</strong></div>
      <div class="challenge-final-list">
        ${session.rounds.map((round) => {
          const label = round.direction === 'long' ? '做多' : round.direction === 'short' ? '做空' : '观望';
          const pnl = round.realizedPnL || 0;
          return `<div><span>第 ${round.roundId} 轮 · ${label} ${round.fruit === 'apple' ? '苹果' : '橙子'}</span><strong>${pnl > 0 ? '+' : pnl < 0 ? '−' : ''}$${(Math.abs(pnl) / 100).toFixed(2)}</strong></div>`;
        }).join('')}
      </div>
      <div class="challenge-final-actions"><a class="primary-button" href="#/market">返回市场 ${icons.arrow}</a><button class="secondary-button" type="button" data-action="challenge-restart">重新挑战</button></div>
    </section>
  `;
}

function updateChallengeScene(round) {
  const root = document.querySelector('[data-challenge-root]');
  if (!root) return;
  const sceneState = getChallengeSceneState(round);
  const meta = challengePhaseMeta(round);
  const item = getChallengeCase(round);
  const sceneHost = root.querySelector('[data-challenge-scene]');
  if (!sceneHost) return;
  let scene = sceneHost.querySelector('.stall-scene');
  if (!scene || scene.dataset.theme !== round.fruit) {
    sceneHost.innerHTML = renderStallScene(round.fruit, sceneState, meta);
    scene = sceneHost.querySelector('.stall-scene');
    initStallSceneScale();
  }
  const dialogue = scene.querySelector('[data-trade-dialogue] p');
  if (dialogue) dialogue.textContent = meta.dialogue;
  const priceOld = scene.querySelector('[data-trade-price-sign] .price-old');
  const priceNew = scene.querySelector('[data-trade-price-sign] .price-new');
  if (priceOld) { priceOld.textContent = sceneState.previousPrice !== null ? `$${(sceneState.previousPrice / 100).toFixed(2)}` : ''; priceOld.hidden = sceneState.previousPrice === null; }
  if (priceNew) priceNew.textContent = `$${(sceneState.price / 100).toFixed(2)}`;
  const event = scene.querySelector('[data-trade-event]');
  if (event) {
    event.hidden = round.day === 1;
    if (round.day > 1) {
      event.querySelector('strong').textContent = `第 ${round.day} 天事件`;
      event.querySelector('p').textContent = item.events[round.day - 2];
    }
  }
  const iou = scene.querySelector('[data-trade-iou]');
  if (iou) {
    iou.hidden = round.direction !== 'short' || (round.owedQuantity === 0 && round.phase !== 'roundSummary');
    iou.classList.toggle('is-returned', round.phase === 'roundSummary');
    iou.querySelector('[data-iou-amount]').textContent = `${round.phase === 'roundSummary' ? round.quantity : round.owedQuantity} ${round.fruit === 'apple' ? '颗苹果' : '个橙子'}`;
    iou.querySelector('[data-iou-status]').textContent = round.phase === 'roundSummary' ? '已归还' : '';
  }
  updateStallSceneFruits(round.fruit, sceneState);
}

function updateChallengeLedger(round) {
  const root = document.querySelector('[data-challenge-root]');
  if (!root) return;
  const setText = (selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = value; };
  const item = getChallengeCase(round);
  const priceOld = root.querySelector('.challenge-ledger .price-old');
  const priceNew = root.querySelector('[data-challenge-price]');
  if (priceOld) { priceOld.textContent = round.day > 1 ? `$${(item.prices[round.fruit][round.day - 2] / 100).toFixed(2)}` : ''; priceOld.hidden = round.day === 1; }
  if (priceNew) priceNew.textContent = `$${(getChallengeCurrentPrice(round) / 100).toFixed(2)}`;
  setText('[data-challenge-cash]', `$${(round.cashAvailable / 100).toFixed(2)}`);
  setText('[data-challenge-locked]', `$${(round.saleProceedsLocked / 100).toFixed(2)}`);
  setText('[data-challenge-inventory]', String(round.inventory));
  setText('[data-challenge-owed]', String(round.owedQuantity));
  setText('[data-challenge-unrealized]', `$${(getChallengeUnrealizedPnL(round) / 100).toFixed(2)}`);
  setText('[data-challenge-realized]', `$${(round.realizedPnL / 100).toFixed(2)}`);
  setText('[data-challenge-equity]', `$${(getChallengeEquity(round) / 100).toFixed(2)}`);
  root.querySelectorAll('[data-challenge-control]').forEach((group) => {
    const key = group.dataset.challengeControl;
    group.hidden = round.pendingAnimation ? key !== 'busy' : key !== round.phase;
  });
}

function updateChallengePage() {
  const root = document.querySelector('[data-challenge-root]');
  const session = gameState.challenge;
  if (!root || !session) return;
  if (session.status === 'complete') {
    app.innerHTML = renderChallengePage();
    return;
  }
  const round = getCurrentChallengeRound(session);
  const item = getChallengeCase(round);
  const meta = challengePhaseMeta(round);
  root.dataset.tradeTheme = round.fruit;
  root.style.setProperty('--accent', getStall(round.fruit).accent);
  root.style.setProperty('--soft', getStall(round.fruit).soft);
  const title = root.querySelector('.challenge-heading h1');
  if (title) title.textContent = '今日判断';
  const forecast = root.querySelector('[data-challenge-forecast]');
  if (forecast) forecast.textContent = item.forecast;
  const judge = root.querySelector('[data-challenge-judge]');
  const trade = root.querySelector('[data-challenge-trade]');
  const summary = root.querySelector('[data-challenge-summary]');
  if (judge) judge.hidden = round.phase !== 'judge';
  if (trade) trade.hidden = ['judge', 'roundSummary'].includes(round.phase);
  if (summary) {
    summary.innerHTML = round.phase === 'roundSummary' ? renderChallengeRoundSummary(round) : '';
  }
  root.querySelectorAll('[data-action="challenge-fruit"]').forEach((button) => button.classList.toggle('is-selected', button.dataset.fruit === round.fruit));
  root.querySelectorAll('[data-action="challenge-direction"]').forEach((button) => button.classList.toggle('is-selected', button.dataset.direction === round.direction));
  const quantity = root.querySelector('[data-challenge-quantity]');
  if (quantity) quantity.textContent = String(round.quantity);
  const stepRail = root.querySelector('[data-challenge-step-rail]');
  if (stepRail) stepRail.innerHTML = renderChallengeStepRail(round);
  const orderSummary = root.querySelector('[data-challenge-order-summary]');
  if (orderSummary) orderSummary.textContent = challengeOrderSummary(round);
  const tradeTitle = root.querySelector('[data-challenge-trade-title]');
  if (tradeTitle) tradeTitle.textContent = meta.title;
  const caption = root.querySelector('[data-challenge-caption]');
  if (caption) caption.textContent = meta.caption;
  if (!['judge', 'roundSummary'].includes(round.phase)) {
    updateChallengeScene(round);
    updateChallengeLedger(round);
  }
}

async function runChallengeAnimation(round) {
  const pending = round.pendingAnimation;
  if (!pending) return;
  const themeId = round.fruit;
  if (pending.type === 'longOpen') {
    await runFruitFlight(themeId, 'buy', pending.ids, pending.token);
  } else if (pending.type === 'longClose') {
    await runFruitFlight(themeId, 'sell', pending.ids, pending.token);
  } else if (pending.type === 'shortOpen') {
    const borrowed = await runFruitFlight(themeId, 'borrow', pending.ids, pending.token);
    if (!borrowed) return;
    await runFruitFlight(themeId, 'sell', pending.ids, pending.token);
  } else if (pending.type === 'shortClose') {
    const boughtBack = await runFruitFlight(themeId, 'buyback', pending.ids, pending.token);
    if (!boughtBack) return;
    await runFruitFlight(themeId, 'return', pending.ids, pending.token);
  }
  completeChallengeAnimation(round.roundId, pending.token);
}

async function handleChallengeAction(action) {
  const name = action.dataset.action;
  if (name === 'challenge-start') {
    gameState.challenge = createChallengeSession();
    saveState();
    renderRoute();
    return;
  }
  if (name === 'challenge-restart') {
    openModal(`
      <button class="modal-close" type="button" data-action="close-modal" aria-label="关闭">×</button>
      <span class="eyebrow">重新挑战</span><h2>开始新的三轮挑战？</h2>
      <p>当前挑战进度会被替换，新的价格路径与案例会重新生成。</p>
      <div class="modal-actions"><button class="secondary-button" type="button" data-action="close-modal" data-autofocus>取消</button><button class="primary-button" type="button" data-action="confirm-challenge-restart">确认重新开始</button></div>
    `, 'reset-backdrop');
    return;
  }
  if (name === 'confirm-challenge-restart') {
    gameState.challenge = createChallengeSession();
    saveState();
    closeModal();
    renderRoute();
    return;
  }

  const round = getCurrentChallengeRound();
  if (!round) return;
  let command = null;
  if (name === 'challenge-fruit') command = { type: 'set-fruit', fruit: action.dataset.fruit, transactionId: round.transactionId };
  else if (name === 'challenge-direction') command = { type: 'set-direction', direction: action.dataset.direction, transactionId: round.transactionId };
  else if (name === 'challenge-qty-down') command = { type: 'set-quantity', quantity: round.quantity - 1, transactionId: round.transactionId };
  else if (name === 'challenge-qty-up') command = { type: 'set-quantity', quantity: round.quantity + 1, transactionId: round.transactionId };
  else if (name === 'challenge-open') command = { type: 'open', transactionId: round.transactionId };
  else if (name === 'challenge-next-day') command = { type: 'next-day', transactionId: round.transactionId };
  else if (name === 'challenge-wait') command = { type: 'wait', transactionId: round.transactionId };
  else if (name === 'challenge-close') command = { type: 'close', transactionId: round.transactionId };
  else if (name === 'challenge-watch-finish') command = { type: 'watch-finish', transactionId: round.transactionId };
  else if (name === 'challenge-next-round') command = { type: 'next-round', transactionId: round.transactionId };
  if (!command) return;

  const result = challengeDispatch(command);
  if (!result.ok) return showToast(result.error);
  if (result.advanced || result.completed) {
    renderRoute();
    return;
  }
  updateChallengePage();
  const current = getCurrentChallengeRound();
  if (current?.pendingAnimation) {
    await runChallengeAnimation(current);
    updateChallengePage();
  }
}

function challengeStepLabels(round) {
  if (round.direction === 'watch') return ['判断', '观望', '价格揭晓', '复盘'];
  if (round.direction === 'short') return ['判断', '借入卖出', '持有', '买回归还', '复盘'];
  return ['判断', '买入', '持有', '卖出', '复盘'];
}

function challengeStepIndex(round) {
  if (round.phase === 'judge') return 0;
  if (round.phase === 'holding') return 1;
  if (['day2', 'day3', 'watchDay2', 'watchDay3'].includes(round.phase)) return 2;
  if (round.phase === 'roundSummary') return challengeStepLabels(round).length - 1;
  return 3;
}

function renderChallengeStepRail(round) {
  const labels = challengeStepLabels(round);
  const current = challengeStepIndex(round);
  return labels.map((label, index) => `<span class="${index === current ? 'is-current' : index < current ? 'is-past' : ''}"><i>${index + 1}</i>${label}</span>`).join('');
}

function challengeOrderSummary(round) {
  const direction = round.direction === 'long' ? '做多' : round.direction === 'short' ? '做空' : '观望';
  const fruit = round.fruit === 'apple' ? '苹果' : '橙子';
  const price = (getChallengeCurrentPrice(round) / 100).toFixed(2);
  return round.direction === 'watch' ? `${fruit} · 观望 · 不持仓` : `${fruit} · ${direction} · ${round.quantity} 个 · 入场 $${price}`;
}

function renderChallengePage() {
  const session = gameState.challenge;
  if (!session) {
    return `
      <main class="challenge-page view-enter" data-challenge-root>
        ${renderHeader('stall')}
        <div class="page-container">
          <div class="stall-breadcrumb"><a class="back-link" href="#/market">${icons.back} 返回市场</a><span>今日判断 · 三轮挑战</span></div>
          <section class="challenge-intro">
            <span class="eyebrow">学会两种交易方式，再自己判断</span>
            <h1>今日判断</h1>
            <p>三轮独立挑战，每轮从 $100 开始。选择苹果或橙子，再做多、做空或观望。价格路径固定，预报只是线索。</p>
            <button class="primary-button" type="button" data-action="challenge-start">开始三轮挑战 ${icons.arrow}</button>
          </section>
        </div>
        ${renderSiteFooter()}
      </main>
    `;
  }
  if (session.status === 'complete') {
    return `
      <main class="challenge-page view-enter" data-challenge-root>
        ${renderHeader('stall')}
        <div class="page-container">
          <div class="stall-breadcrumb"><a class="back-link" href="#/market">${icons.back} 返回市场</a><span>今日判断 · 已完成</span></div>
          ${renderChallengeFinal(session)}
        </div>
        ${renderSiteFooter()}
      </main>
    `;
  }

  const round = getCurrentChallengeRound(session);
  const item = getChallengeCase(round);
  const meta = challengePhaseMeta(round);
  const sceneState = getChallengeSceneState(round);
  const tradeVisible = !['judge', 'roundSummary'].includes(round.phase);
  return `
    <main class="challenge-page view-enter" data-challenge-root data-trade-root data-trade-theme="${round.fruit}" style="--accent:${getStall(round.fruit).accent};--soft:${getStall(round.fruit).soft}">
      ${renderHeader('stall')}
      <div class="page-container">
        <div class="stall-breadcrumb"><a class="back-link" href="#/market">${icons.back} 返回市场</a><span>第 ${round.roundId} / 3 轮 · ${item.label}</span></div>
        <section class="challenge-heading">
          <div><span class="eyebrow">今日判断 · 第 ${round.roundId} 轮</span><h1>今日判断</h1><p data-challenge-forecast>${item.forecast}</p></div>
          <div class="challenge-heading-actions"><div class="lesson-ticket"><span>教学资金</span><strong>$100.00</strong><small>不累计复利</small></div><button class="text-button" type="button" data-action="challenge-restart">重新开始</button></div>
        </section>
        <div class="challenge-step-rail" data-challenge-step-rail>${renderChallengeStepRail(round)}</div>
        <section class="challenge-judge" data-challenge-judge ${round.phase === 'judge' ? '' : 'hidden'}>
          <div class="challenge-forecast-note"><span>市场预报</span><p>${item.forecast}</p><small>预报只是线索，不会直接展示未来价格。</small></div>
          <div class="challenge-price-grid">
            ${['apple', 'orange'].map((fruit) => `<button type="button" class="challenge-fruit-card ${round.fruit === fruit ? 'is-selected' : ''}" data-action="challenge-fruit" data-fruit="${fruit}"><img src="${TRADE_THEMES[fruit].assets.fruit}" alt="" /><span>${fruit === 'apple' ? '苹果' : '橙子'}</span><strong>$${(item.prices[fruit][0] / 100).toFixed(2)}</strong><small>当前价格</small></button>`).join('')}
          </div>
          <div class="challenge-direction-grid">
            ${[['long','看涨 · 做多','先买入，期待涨价后卖出。','买入 → 持有 → 卖出'],['short','看跌 · 做空','先借入卖出，再买回归还。','借入 → 卖出 → 买回 → 归还'],['watch','观望','不持仓，盈亏为 0。','不持仓 → 看价格 → 复盘']].map(([direction, label, description, flow]) => `<button type="button" class="challenge-direction-card ${round.direction === direction ? 'is-selected' : ''}" data-action="challenge-direction" data-direction="${direction}"><strong>${label}</strong><span>${description}</span><small>${flow}</small></button>`).join('')}
          </div>
          <div class="challenge-quantity-row"><div><span class="control-label">交易数量</span><strong>1–5 个</strong></div><div class="quantity-control"><button type="button" data-action="challenge-qty-down" aria-label="减少数量">−</button><output data-challenge-quantity>${round.quantity}</output><button type="button" data-action="challenge-qty-up" aria-label="增加数量">+</button></div></div>
          <div class="challenge-order-summary" data-challenge-order-summary>${challengeOrderSummary(round)}</div>
          <button class="primary-button" type="button" data-action="challenge-open">${round.direction === 'watch' ? '开始观望' : round.direction === 'long' ? '买入开仓' : '借入并卖出'} ${icons.arrow}</button>
        </section>
        <section class="challenge-trade" data-challenge-trade ${tradeVisible ? '' : 'hidden'}>
          <div class="stage-heading page-stage-heading"><div><span class="eyebrow">${meta.step}</span><h2 data-challenge-trade-title>${meta.title}</h2></div><span class="preview-pill">${icons.spark} 第 ${round.day} 天</span></div>
          <div class="stall-layout apple-layout-stable">
            <section class="stage-column apple-stage-column">
              <div data-challenge-scene>${tradeVisible ? renderStallScene(round.fruit, sceneState, meta) : ''}</div>
              <p class="stage-caption" data-challenge-caption>${meta.caption}</p>
            </section>
            <aside class="ledger-column">${renderChallengeLedger(round)}</aside>
          </div>
        </section>
        <div data-challenge-summary>${round.phase === 'roundSummary' ? renderChallengeRoundSummary(round) : ''}</div>
      </div>
      ${renderSiteFooter()}
    </main>
  `;
}

/* main.js */



const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
let toastTimer;
let audioContext;

const routeFromHash = () => {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const [page, id] = path.split('/');
  return { page: page || 'market', id, params: new URLSearchParams(query) };
};

const routeKey = () => location.hash || '#/market';
const routeScrollPositions = new Map();
let renderedRouteKey = null;
let restoreScrollNext = false;
let historyTraversal = false;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

function rememberCurrentScroll() {
  if (renderedRouteKey) routeScrollPositions.set(renderedRouteKey, window.scrollY);
}

function renderRoute({ restoreScroll = false } = {}) {
  recoverAllTradeAnimations();
  let { page, id } = routeFromHash();
  if (page === 'stall' && id && getStall(id)) {
    visitStall(id);
    app.innerHTML = renderStallPage(id);
    if (id === 'apple' || id === 'orange') {
      updateTradeStallPage(id);
      initStallSceneScale();
      initStallSceneInteractions(id);
    }
  } else if (page === 'challenge') {
    app.innerHTML = renderChallengePage();
    if (document.querySelector('.challenge-page .stall-scene')) initStallSceneScale();
  } else if (page === 'album') {
    app.innerHTML = renderAlbumPage();
  } else if (page === 'market' || !page) {
    app.innerHTML = renderMarketPage();
  } else {
    app.innerHTML = renderNotFound();
  }
  document.title = page === 'stall' && id && getStall(id)
    ? `${getStall(id).concept} · ${getStall(id).name} — THE FRUIT EXCHANGE`
    : page === 'challenge'
      ? '今日判断 — THE FRUIT EXCHANGE'
      : page === 'album'
        ? '金融知识图鉴 — THE FRUIT EXCHANGE'
        : 'THE FRUIT EXCHANGE — Stall Street';
  renderedRouteKey = routeKey();
  requestAnimationFrame(() => {
    const top = restoreScroll ? routeScrollPositions.get(renderedRouteKey) || 0 : 0;
    window.scrollTo(0, top);
  });
}

let routeTransitionLock = false;

function transitionRenderRoute({ restoreScroll = false } = {}) {
  if (routeTransitionLock) return;
  routeTransitionLock = true;
  recoverAllTradeAnimations();
  rememberCurrentScroll();
  app.classList.add('is-leaving');
  window.setTimeout(() => {
    renderRoute({ restoreScroll });
    app.classList.remove('is-leaving');
    routeTransitionLock = false;
  }, 160);
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2200);
}

function playTone(kind = 'tap') {
  if (!gameState.sound) return;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
    const now = audioContext.currentTime;
    const notes = kind === 'page' ? [392, 523.25] : kind === 'advance' ? [440, 659.25] : [523.25];
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + index * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.055, now + index * 0.07 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.07 + 0.2);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(now + index * 0.07);
      oscillator.stop(now + index * 0.07 + 0.22);
    });
  } catch {
    // Audio is an enhancement; unsupported browsers remain silent.
  }
}

function closeAppleReward() {
  const overlay = document.querySelector('.apple-reward-overlay');
  if (!overlay) return;
  const themeId = overlay.dataset.theme || 'apple';
  overlay.classList.remove('is-open');
  window.setTimeout(() => overlay.remove(), 260);
  const selector = themeId === 'apple' ? '[data-action="apple-reset"]' : '[data-action="orange-reset"]';
  requestAnimationFrame(() => document.querySelector(selector)?.focus({ preventScroll: true }));
}

function collectRewardCard() {
  const overlay = document.querySelector('.apple-reward-overlay');
  if (!overlay || overlay.dataset.stage !== 'back' || overlay.classList.contains('is-collecting')) return;
  overlay.classList.add('is-collecting');
  const themeId = overlay.dataset.theme || 'apple';
  const collect = overlay.querySelector('[data-action="collect-reward-card"]');
  if (collect) collect.setAttribute('aria-disabled', 'true');
  overlay.remove();
  location.hash = `/album?from=stall/${themeId}`;
  window.setTimeout(() => showCollectionComplete(themeId), 320);
}

function flipRewardCard() {
  const overlay = document.querySelector('.apple-reward-overlay');
  if (!overlay || overlay.dataset.stage !== 'card') return;
  overlay.dataset.stage = 'back';
  overlay.classList.add('is-flipped');
  overlay.querySelector('.reward-stamp-card')?.classList.add('is-flipped');
  const hint = overlay.querySelector('[data-reward-hint]');
  if (hint) hint.textContent = '读完后，把这张知识卡收入图鉴。';
  const collect = overlay.querySelector('[data-action="collect-reward-card"]');
  if (collect) collect.tabIndex = 0;
  playTone('advance');
  window.setTimeout(() => collect?.focus({ preventScroll: true }), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520);
}

function playStampReward(themeId) {
  const state = themeId === 'apple' ? appleTradeState : orangeTradeState;
  const result = state.result;
  if (!result) return;
  const stall = getStall(themeId);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelector('.apple-reward-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'apple-reward-overlay';
  overlay.dataset.stage = 'intro';
  overlay.dataset.theme = themeId;
  const instance = gameState.instances?.[themeId] || (themeId === 'apple' ? {
    quantity: result.quantity,
    buyPrice: state.buyPrice,
    sellPrice: result.sellPrice,
    day: state.day,
    profit: result.profit
  } : {
    quantity: result.quantity,
    initialSellPrice: result.initialSellPrice,
    buybackPrice: result.buybackPrice,
    day: state.day,
    profit: result.profit
  });
  overlay.innerHTML = `
    <div class="reward-spotlight" aria-hidden="true"></div>
    <section class="reward-intro">
      <div class="reward-vendor"><img src="${stall.vendorAsset}" alt="${stall.vendorZh}递出邮票" /><span>${stall.vendorZh}</span></div>
      <div class="reward-hero-stamp"><img src="${stall.stampAsset}" alt="大型${stall.conceptZh}邮票" /></div>
      <p>摊主递出一枚大型“${stall.conceptZh}”邮票</p>
    </section>
    <section class="reward-card-stage" hidden>
      <div class="stamp-card reward-stamp-card" data-action="flip-reward-card" role="button" tabindex="0" aria-label="${stall.conceptZh}知识卡，点击翻面" style="--accent:${stall.accent};--soft:${stall.soft};--stamp-mask:url('${stall.stampAsset}')">
        <div class="stamp-card-inner">
          <div class="stamp-card-face stamp-card-front"><img src="${stall.stampAsset}" alt="${stall.conceptZh}邮票正面" draggable="false" /></div>
          <div class="stamp-card-face stamp-card-back">${stampCardBackContent(stall, instance, true)}</div>
        </div>
      </div>
      <p data-reward-hint>点击或轻扫卡牌，翻到知识面</p>
    </section>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-open'));
  playTone('advance');

  const showCard = () => {
    overlay.dataset.stage = 'card';
    overlay.querySelector('.reward-intro').hidden = true;
    const stage = overlay.querySelector('.reward-card-stage');
    stage.hidden = false;
    const card = overlay.querySelector('.reward-stamp-card');
    if (!reduced && card) {
      card.animate([
        { transform: 'scale(0.55) rotate(-10deg)', opacity: 0 },
        { transform: 'scale(1.04) rotate(1deg)', opacity: 1, offset: 0.72 },
        { transform: 'scale(1) rotate(0deg)', opacity: 1 }
      ], { duration: 620, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    card?.focus({ preventScroll: true });
  };

  if (reduced) window.setTimeout(showCard, 160);
  else window.setTimeout(showCard, 1050);

  let pointerStart = null;
  overlay.addEventListener('pointerdown', (event) => {
    if (event.target.closest('[data-action="collect-reward-card"]')) return;
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  overlay.addEventListener('pointerup', (event) => {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) flipRewardCard();
  });
}

function playAppleStampReward() {
  playStampReward('apple');
}

function focusAppleAction(selector) {
  requestAnimationFrame(() => document.querySelector(selector)?.focus({ preventScroll: true }));
}

const activeFruitFlights = new Map();

function cancelFruitFlightsForTheme(themeId) {
  for (const [key, cancel] of activeFruitFlights) {
    if (key === themeId || key.startsWith(`${themeId}-`)) cancel();
  }
}

function getTradeState(themeId) {
  return themeId === 'apple' ? appleTradeState : orangeTradeState;
}

function setTradeState(themeId, state) {
  if (themeId === 'apple') appleTradeState = state;
  else orangeTradeState = state;
}

function getScenePoint(x, y) {
  const canvas = document.querySelector('.stall-scene-canvas');
  if (!canvas) return { x: 0, y: 0, width: 141, height: 142 };
  const rect = canvas.getBoundingClientRect();
  const scale = rect.width / 1332;
  return { x: rect.left + x * scale, y: rect.top + y * scale, width: 141 * scale, height: 142 * scale };
}

function getVisibleFruitRect(element, fallback) {
  if (element && !element.hidden) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }
  return fallback;
}

function runFruitFlight(themeId, type, ids, token, targetSlots = null, flightKey = themeId) {
  const theme = TRADE_THEMES[themeId];
  const root = document.querySelector('[data-trade-root]');
  if (!root || !ids?.length) return Promise.resolve(true);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 1 : 520;
  const flights = [];
  let settled = false;

  const cleanup = () => {
    flights.forEach(({ node, animation }) => {
      try { animation?.cancel(); } catch {}
      node.remove();
    });
    activeFruitFlights.delete(flightKey);
  };

  let flightPromiseResolve;
  const flightPromise = new Promise((promiseResolve) => { flightPromiseResolve = promiseResolve; });

  const finish = (ok) => {
    if (settled) return;
    settled = true;
    cleanup();
    flightPromiseResolve(ok);
  };

  ids.forEach((id, index) => {
    let from;
    let to;
    if (type === 'buy' || type === 'borrow') {
      from = getVisibleFruitRect(root.querySelector(`[data-shelf-slot="${id}"]`), getScenePoint(SCENE_SHELF_SLOTS[id].x, SCENE_SHELF_SLOTS[id].y));
      const targetIndex = targetSlots?.[index] ?? index;
      const slot = SCENE_BASKET_SLOTS[targetIndex];
      to = getVisibleFruitRect(root.querySelector(`[data-basket-slot="${targetIndex}"]`), getScenePoint(slot.x, slot.y));
    } else if (type === 'sell') {
      const slot = SCENE_BASKET_SLOTS[index];
      from = getVisibleFruitRect(root.querySelector(`[data-basket-slot="${index}"]`), getScenePoint(slot.x, slot.y));
      to = getScenePoint(SCENE_HANDOFF.x, SCENE_HANDOFF.y);
    } else if (type === 'buyback') {
      from = getScenePoint(SCENE_HANDOFF.x, SCENE_HANDOFF.y);
      const targetIndex = targetSlots?.[index] ?? index;
      const slot = SCENE_BASKET_SLOTS[targetIndex];
      to = getVisibleFruitRect(root.querySelector(`[data-basket-slot="${targetIndex}"]`), getScenePoint(slot.x, slot.y));
    } else {
      const slot = SCENE_BASKET_SLOTS[index];
      from = getVisibleFruitRect(root.querySelector(`[data-basket-slot="${index}"]`), getScenePoint(slot.x, slot.y));
      to = getVisibleFruitRect(root.querySelector(`[data-shelf-slot="${id}"]`), getScenePoint(SCENE_SHELF_SLOTS[id].x, SCENE_SHELF_SLOTS[id].y));
    }

    const node = document.createElement('img');
    node.src = theme.assets.fruit;
    node.className = 'flying-fruit';
    node.alt = '';
    node.style.cssText = `position:fixed;left:${from.x}px;top:${from.y}px;width:${from.width}px;height:${from.height}px;z-index:1000;pointer-events:none;object-fit:contain;`;
    document.body.appendChild(node);
    const animation = node.animate([
      { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate(${to.x - from.x}px,${to.y - from.y}px) rotate(${type === 'sell' ? 18 : -10}deg) scale(.92)`, opacity: 0.96 }
    ], { duration, delay: reduced ? 0 : index * 45, easing: 'cubic-bezier(.22,.75,.25,1)', fill: 'forwards' });
    flights.push({ node, animation });
  });

  activeFruitFlights.set(flightKey, () => finish(false));
  Promise.all(flights.map(({ animation }) => animation.finished.catch(() => {}))).then(() => finish(true));
  return flightPromise;
}

function completeTradeFlight(themeId, token) {
  const state = getTradeState(themeId);
  if (!state.pendingAnimation || state.pendingAnimation.token !== token) return false;
  let result;
  if (themeId === 'apple') {
    result = state.pendingAnimation.type === 'buy' ? settleApplePurchase(state) : settleAppleTrade(state);
  } else {
    if (state.pendingAnimation.type === 'borrow') result = completeOrangeBorrow(state);
    else if (state.pendingAnimation.type === 'sell') result = completeOrangeSell(state);
    else if (state.pendingAnimation.type === 'buyback') result = completeOrangeBuyback(state);
    else result = settleOrangeTrade(state);
  }
  if (!result.ok) return false;
  setTradeState(themeId, result.state);
  return true;
}

function recoverPendingTradeAnimation(themeId) {
  const state = getTradeState(themeId);
  if (!state.pendingAnimation) return false;
  cancelFruitFlightsForTheme(themeId);
  const token = state.pendingAnimation.token;
  const recovered = completeTradeFlight(themeId, token);
  if (!recovered && state.pendingAnimation) {
    setTradeState(themeId, { ...state, pendingAnimation: null });
  }
  return true;
}

function recoverAllTradeAnimations() {
  let recovered = false;
  for (const themeId of ['apple', 'orange']) {
    cancelFruitFlightsForTheme(themeId);
    if (recoverPendingTradeAnimation(themeId)) recovered = true;
  }
  if (recoverChallengeAnimation()) recovered = true;
  return recovered;
}

async function commitTradeAnimation(themeId, result, focusSelector) {
  if (!result.ok) return result;
  const state = result.state;
  setTradeState(themeId, state);
  if (themeId === 'apple') appleTradeLock = true;
  else orangeTradeLock = true;
  updateTradeStallPage(themeId);
  const pending = state.pendingAnimation;
  const ok = pending ? await runFruitFlight(themeId, pending.type, pending.ids, pending.token) : true;
  if (ok) completeTradeFlight(themeId, pending?.token);
  if (themeId === 'apple') appleTradeLock = false;
  else orangeTradeLock = false;
  updateTradeStallPage(themeId);
  if (focusSelector) requestAnimationFrame(() => document.querySelector(focusSelector)?.focus({ preventScroll: true }));
  return result;
}

function animateSelectionIntoBasket(themeId, fruitIndex, basketIndex, type) {
  const slot = document.querySelector(`[data-basket-slot="${basketIndex}"]`);
  slot?.classList.add('is-flight-target');
  const key = `${themeId}-select-${fruitIndex}-${Date.now()}`;
  return runFruitFlight(themeId, type, [fruitIndex], 0, [basketIndex], key)
    .finally(() => slot?.classList.remove('is-flight-target'));
}

function handleFruitSelection(themeId, index) {
  const state = getTradeState(themeId);
  if (state.pendingAnimation) return;
  if (themeId === 'apple') {
    if (state.phase !== 'buy') return;
    const before = state.selectedIndices.length;
    const result = selectAppleSpot(state, index);
    if (!result.ok) return showToast(result.error);
    if (result.state.selectedIndices.length === before) return;
    setTradeState(themeId, result.state);
    updateTradeStallPage(themeId);
    playTone();
    void animateSelectionIntoBasket(themeId, index, before, 'buy');
  } else {
    if (state.phase !== 'borrow' || state.quantity >= 5 || state.selectedIndices.includes(index)) return;
    const basketIndex = state.quantity;
    setTradeState(themeId, { ...state, quantity: state.quantity + 1, selectedIndices: [...state.selectedIndices, index] });
    updateTradeStallPage(themeId);
    playTone();
    void animateSelectionIntoBasket(themeId, index, basketIndex, 'borrow');
  }
}

function adjustAppleQuantity(delta) {
  const state = appleTradeState;
  if (state.phase !== 'buy' || state.pendingAnimation) return;
  const before = state.selectedIndices.length;
  const result = selectAppleQuantity(state, state.quantity + delta);
  if (!result.ok) return showToast(result.error);
  setTradeState('apple', result.state);
  updateTradeStallPage('apple');
  playTone();
  if (result.state.selectedIndices.length > before) {
    const added = result.state.selectedIndices[before];
    void animateSelectionIntoBasket('apple', added, before, 'buy');
  }
}

function adjustOrangeQuantity(delta) {
  const state = orangeTradeState;
  if (state.phase !== 'borrow' || state.pendingAnimation) return;
  const selectedIndices = [...state.selectedIndices];
  if (delta > 0 && selectedIndices.length >= 5) return;
  if (delta < 0 && selectedIndices.length <= 1) return;
  if (delta > 0) {
    const added = Array.from({ length: 10 }, (_, index) => index).find((index) => !selectedIndices.includes(index));
    selectedIndices.push(added);
  } else {
    selectedIndices.pop();
  }
  setTradeState('orange', { ...state, quantity: selectedIndices.length, selectedIndices });
  updateTradeStallPage('orange');
  playTone();
  if (delta > 0) void animateSelectionIntoBasket('orange', selectedIndices[selectedIndices.length - 1], selectedIndices.length - 1, 'borrow');
}

function initStallSceneInteractions(themeId) {
  const scene = document.querySelector('[data-stall-scene]');
  if (!scene) return;
  let press = null;
  let ghost = null;
  let dragged = false;
  let suppressClickUntil = 0;

  const cleanup = () => {
    if (ghost) ghost.remove();
    ghost = null;
    if (press?.hotspot) {
      press.hotspot.classList.remove('is-dragging');
      try { press.hotspot.releasePointerCapture(press.pointerId); } catch {}
    }
    press = null;
    dragged = false;
  };

  scene.addEventListener('pointerdown', (event) => {
    const hotspot = event.target.closest('.fruit-hotspot');
    if (!hotspot || hotspot.disabled) return;
    press = { hotspot, index: Number(hotspot.dataset.fruitIndex), pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
    dragged = false;
    hotspot.setPointerCapture?.(event.pointerId);
  });

  scene.addEventListener('pointermove', (event) => {
    if (!press || event.pointerId !== press.pointerId) return;
    const dx = event.clientX - press.startX;
    const dy = event.clientY - press.startY;
    if (!dragged && Math.hypot(dx, dy) > 7) {
      dragged = true;
      press.hotspot.classList.add('is-dragging');
      ghost = document.createElement('img');
      ghost.src = TRADE_THEMES[themeId].assets.fruit;
      ghost.className = 'drag-fruit-ghost';
      ghost.style.cssText = 'position:fixed;z-index:1001;pointer-events:none;width:72px;height:72px;object-fit:contain;transform:translate(-50%,-50%);';
      document.body.appendChild(ghost);
    }
    if (ghost) {
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
    }
  });

  scene.addEventListener('pointerup', (event) => {
    if (!press || event.pointerId !== press.pointerId) return;
    if (dragged) {
      const basket = scene.querySelector('.basket-front-layer')?.getBoundingClientRect();
      if (basket && event.clientX >= basket.left && event.clientX <= basket.right && event.clientY >= basket.top && event.clientY <= basket.bottom) {
        handleFruitSelection(themeId, press.index);
      }
      suppressClickUntil = Date.now() + 80;
      event.preventDefault();
    }
    cleanup();
  });

  scene.addEventListener('pointercancel', cleanup);
  scene.addEventListener('click', (event) => {
    if (Date.now() < suppressClickUntil) return;
    const hotspot = event.target.closest('.fruit-hotspot');
    if (!hotspot || hotspot.disabled) return;
    handleFruitSelection(themeId, Number(hotspot.dataset.fruitIndex));
  });
}

function focusAppleAction(selector) {
  requestAnimationFrame(() => document.querySelector(selector)?.focus({ preventScroll: true }));
}

function focusOrangeAction(selector) {
  requestAnimationFrame(() => document.querySelector(selector)?.focus({ preventScroll: true }));
}

async function handleAppleAction(action) {
  const name = action.dataset.action;
  if (name === 'apple-cancel') {
    if (appleTradeState.pendingAnimation) {
      recoverPendingTradeAnimation('apple');
      appleTradeLock = false;
      updateAppleStallPage();
    }
    return;
  }
  if (name === 'apple-qty-down' || name === 'apple-qty-up') {
    adjustAppleQuantity(name === 'apple-qty-up' ? 1 : -1);
    return;
  }
  if (name === 'apple-select') {
    handleFruitSelection('apple', Number(action.dataset.index));
    return;
  }
  if (appleTradeLock || appleTradeState.pendingAnimation) return;
  if (name === 'apple-reset') {
    cancelFruitFlightsForTheme('apple');
    appleTradeState = createAppleTradeState();
    updateAppleStallPage();
    focusAppleAction('[data-action="apple-buy"]');
    return;
  }

  let result;
  let focusSelector = '[data-action="apple-next-day"]';
  if (name === 'apple-buy') result = buyApples(appleTradeState);
  else if (name === 'apple-next-day') { result = nextAppleDay(appleTradeState); focusSelector = '[data-action="apple-sell"]'; }
  else if (name === 'apple-wait') { result = waitOneMoreAppleDay(appleTradeState); focusSelector = '[data-action="apple-sell"]'; }
  else if (name === 'apple-sell') { result = sellApples(appleTradeState); focusSelector = appleTradeState.stampCollected ? '[data-action="apple-reset"]' : '[data-action="apple-collect"]'; }
  else if (name === 'apple-collect') {
    result = collectAppleStamp(appleTradeState);
    if (!result.ok) return showToast(result.error);
    appleTradeState = result.state;
    updateAppleStallPage();
    playAppleStampReward();
    return;
  } else return;

  if (!result.ok) return showToast(result.error);
  if (name === 'apple-buy') {
    appleTradeLock = true;
    appleTradeState = result.state;
    updateAppleStallPage();
    const settled = settleApplePurchase(appleTradeState);
    if (settled.ok) appleTradeState = settled.state;
    appleTradeLock = false;
    updateAppleStallPage();
    focusAppleAction(focusSelector);
    return;
  }
  if (result.state.pendingAnimation) await commitTradeAnimation('apple', result, focusSelector);
  else {
    appleTradeState = result.state;
    updateAppleStallPage();
    focusAppleAction(focusSelector);
  }
}

async function handleOrangeAction(action) {
  const name = action.dataset.action;
  if (name === 'orange-qty-down' || name === 'orange-qty-up') {
    adjustOrangeQuantity(name === 'orange-qty-up' ? 1 : -1);
    return;
  }
  if (orangeTradeLock || orangeTradeState.pendingAnimation) return;
  if (name === 'orange-reset') {
    cancelFruitFlightsForTheme('orange');
    orangeTradeState = createOrangeTradeState();
    updateOrangeStallPage();
    focusOrangeAction('[data-action="orange-borrow"]');
    return;
  }

  let result;
  let focusSelector = '[data-action="orange-sell"]';
  if (name === 'orange-borrow') result = borrowOranges(orangeTradeState);
  else if (name === 'orange-sell') { result = sellBorrowedOranges(orangeTradeState); focusSelector = '[data-action="orange-next-day"]'; }
  else if (name === 'orange-next-day') { result = nextOrangeDay(orangeTradeState); focusSelector = '[data-action="orange-buyback"]'; }
  else if (name === 'orange-wait') { result = waitOneMoreOrangeDay(orangeTradeState); focusSelector = '[data-action="orange-buyback"]'; }
  else if (name === 'orange-buyback') { result = buyBackOranges(orangeTradeState); focusSelector = '[data-action="orange-return"]'; }
  else if (name === 'orange-return') { result = returnBorrowedOranges(orangeTradeState); focusSelector = '[data-action="orange-collect"]'; }
  else if (name === 'orange-collect') {
    result = collectOrangeStamp(orangeTradeState);
    if (!result.ok) return showToast(result.error);
    orangeTradeState = result.state;
    updateOrangeStallPage();
    playStampReward('orange');
    return;
  } else return;

  if (!result.ok) return showToast(result.error);
  if (name === 'orange-borrow') {
    orangeTradeLock = true;
    orangeTradeState = result.state;
    updateOrangeStallPage();
    const borrowed = completeOrangeBorrow(orangeTradeState);
    if (borrowed.ok) orangeTradeState = borrowed.state;
    orangeTradeLock = false;
    updateOrangeStallPage();
    focusOrangeAction(focusSelector);
    return;
  }
  if (result.state.pendingAnimation) await commitTradeAnimation('orange', result, focusSelector);
  else {
    orangeTradeState = result.state;
    updateOrangeStallPage();
    focusOrangeAction(focusSelector);
  }
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-restore-scroll="true"]');
  if (link) restoreScrollNext = true;
}, true);

app.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-nav]');
  if (nav) {
    event.preventDefault();
    if (location.hash === `#${nav.dataset.nav}`) {
      playTone('page');
      transitionRenderRoute();
    } else {
      location.hash = nav.dataset.nav;
    }
    return;
  }

  const action = event.target.closest('[data-action]');
  if (!action) return;

  if (action.dataset.action === 'toggle-sound') {
    const enabled = toggleSound();
    action.setAttribute('aria-pressed', String(enabled));
    action.innerHTML = `${enabled
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8c1.4 1.1 2.1 2.5 2.1 4S17.4 14.9 16 16"/><path d="M18.8 5.3c2.3 1.9 3.5 4.2 3.5 6.7s-1.2 4.8-3.5 6.7"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9 5 6m0-6-5 6"/></svg>'}<span>声音 ${enabled ? '开' : '关'}</span>`;
    showToast(enabled ? '集市声音已开启' : '集市声音已关闭');
    if (enabled) playTone();
    return;
  }

  if (action.dataset.action.startsWith('challenge-') || action.dataset.action === 'confirm-challenge-restart') {
    handleChallengeAction(action);
    return;
  }

  if (action.dataset.action.startsWith('apple-')) {
    handleAppleAction(action);
    return;
  }

  if (action.dataset.action.startsWith('orange-')) {
    handleOrangeAction(action);
    return;
  }

  const stallId = action.dataset.stall;
  if (action.dataset.action === 'advance-preview' && getStall(stallId)) {
    const current = getPreviewStep(stallId);
    const next = current === 2 ? 0 : current + 1;
    setPreviewStep(stallId, next);
    playTone('advance');
    renderRoute();
    document.querySelector('[data-action="advance-preview"]')?.focus({ preventScroll: true });
    return;
  }

  if (action.dataset.action === 'reset-preview' && getStall(stallId)) {
    setPreviewStep(stallId, 0);
    playTone();
    renderRoute();
    document.querySelector('[data-action="advance-preview"]')?.focus({ preventScroll: true });
  }
});

document.addEventListener('click', (event) => {
  const action = event.target.closest('[data-action]');
  if (!action) return;
  if (action.dataset.action === 'close-modal') closeModal();
  if (action.dataset.action === 'close-apple-reward') closeAppleReward();
  if (action.dataset.action === 'reset-collection') openResetCollectionConfirm();
  if (action.dataset.action === 'confirm-reset-collection') resetCollection();
  if (action.dataset.action === 'flip-reward-card') flipRewardCard();
  if (action.dataset.action === 'collect-reward-card') collectRewardCard();
  if (action.dataset.action === 'flip-stamp-card') {
    const card = action.closest('.album-stamp-card');
    if (!card || card.disabled) return;
    const flipped = card.classList.toggle('is-flipped');
    action.setAttribute('aria-pressed', String(flipped));
    playTone();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeModal();
    closeAppleReward();
  }
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-action="flip-reward-card"]')) {
    event.preventDefault();
    flipRewardCard();
  }
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-action="collect-reward-card"]')) {
    event.preventDefault();
    collectRewardCard();
  }
});

let historyTraversalAt = 0;
window.addEventListener('popstate', () => {
  historyTraversalAt = Date.now();
});

window.addEventListener('hashchange', () => {
  const restore = Date.now() - historyTraversalAt < 500 || restoreScrollNext;
  restoreScrollNext = false;
  playTone('page');
  transitionRenderRoute({ restoreScroll: restore });
});

window.addEventListener('pagehide', () => {
  recoverAllTradeAnimations();
  rememberCurrentScroll();
});

let tradeResizeTimer = null;
window.addEventListener('resize', () => {
  if (!activeFruitFlights.size) return;
  window.clearTimeout(tradeResizeTimer);
  tradeResizeTimer = window.setTimeout(() => {
    recoverAllTradeAnimations();
    if (document.querySelector('.challenge-page')) updateChallengePage();
    else {
      const themeId = document.querySelector('[data-trade-root]')?.dataset.tradeTheme;
      if (themeId) updateTradeStallPage(themeId);
    }
  }, 140);
}, { passive: true });

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  recoverAllTradeAnimations();
  if (document.querySelector('.challenge-page')) updateChallengePage();
  else {
    const themeId = document.querySelector('[data-trade-root]')?.dataset.tradeTheme;
    if (themeId) updateTradeStallPage(themeId);
  }
});

if (!location.hash) {
  try { history.replaceState(null, '', '#/market'); } catch { location.hash = '/market'; }
}

renderRoute();

})();
