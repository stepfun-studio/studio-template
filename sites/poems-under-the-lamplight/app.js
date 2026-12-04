const poems = [
  {
    id: "bai",
    lamp: "素方灯",
    volume: "灯前一人",
    title: "邯郸冬至夜思家",
    meta: "唐 · 白居易",
    author: "白居易",
    bio: "白居易，字乐天，唐代诗人。冬至夜宿邯郸驿舍，他先看见灯前自己的影子，再想象家人正坐在灯下谈起远行人。",
    artSource: "人物参考《晚笑堂竹庄画传》；AI 绘制的诗意小景。",
    portrait: "assets/web/portraits/bai.webp",
    scene: "assets/web/scenes/bai-unlit.webp",
    sceneLit: "assets/web/scenes/bai-lit.webp",
    sceneAlt: "冬夜驿舍，旅人抱膝望窗，案上陶油灯尚未点燃",
    lampRect: [32, 53, 9, 15],
    format: "vertical",
    lines: [
      "邯郸驿里逢冬至，",
      "抱膝灯前影伴身。",
      "想得家中夜深坐，",
      "还应说着远行人。"
    ],
    source: "https://ctext.org/text.pl?if=gb&node=191449&remap=gb"
  },
  {
    id: "huang",
    lamp: "六角灯",
    volume: "夜雨十年",
    title: "寄黄几复",
    meta: "北宋 · 黄庭坚",
    author: "黄庭坚",
    bio: "黄庭坚，字鲁直，号山谷道人，北宋诗人、书法家。他寄诗给老友黄几复，把春日相聚的一杯酒和分别后的十年雨夜，写进相邻两句。",
    artSource: "人物参考《历代圣贤名人像》；AI 绘制的诗意小景。",
    portrait: "assets/web/portraits/huang.webp",
    scene: "assets/web/scenes/huang-unlit.webp",
    sceneLit: "assets/web/scenes/huang-lit.webp",
    sceneAlt: "江边雨榭，案头油灯旁放着两只青白瓷酒杯",
    lampRect: [19, 52, 12, 20],
    format: "horizontal",
    stanzas: [
      ["我居北海君南海，寄雁传书谢不能。"],
      ["桃李春风一杯酒，江湖夜雨十年灯。"]
    ],
    source: "https://zh.wikisource.org/zh-hans/寄黃幾復"
  },
  {
    id: "xin",
    lamp: "朱砂鱼灯",
    volume: "蓦然回首",
    title: "青玉案·元夕",
    meta: "南宋 · 辛弃疾",
    author: "辛弃疾",
    bio: "辛弃疾，字幼安，号稼轩，南宋词人。词的前面写灯市、车马与笙箫，到结尾把目光收在灯火渐疏的一角。",
    artSource: "面容衣着为艺术想象，姿态参考现代纪念雕塑；AI 绘制的诗意小景。",
    portrait: "assets/web/portraits/xin.webp",
    scene: "assets/web/scenes/xin-unlit.webp",
    sceneLit: "assets/web/scenes/xin-lit.webp",
    sceneAlt: "元夕街巷，前景朱砂鱼灯尚暗，远处人影隐约",
    lampRect: [8, 15, 22, 35],
    format: "horizontal",
    stanzas: [
      [
        "东风夜放花千树。更吹落、星如雨。",
        "宝马雕车香满路。凤箫声动，玉壶光转，一夜鱼龙舞。"
      ],
      [
        "蛾儿雪柳黄金缕，笑语盈盈暗香去。",
        "众里寻他千百度，蓦然回首，那人却在，灯火阑珊处。"
      ]
    ],
    source: "https://zh.wikisource.org/zh-hans/青玉案·元夕"
  },
  {
    id: "nalan",
    lamp: "椭圆纱灯",
    volume: "千帐入夜",
    title: "长相思·山一程",
    meta: "清 · 纳兰性德",
    author: "纳兰性德",
    bio: "纳兰性德，字容若，清代词人，曾任侍卫。上片写山程水驿与千帐灯火，下片写帐中风雪；人在塞外，心里念着故园。",
    artSource: "人物参考清·禹之鼎《纳兰容若像》；AI 绘制的诗意小景。",
    portrait: "assets/web/portraits/nalan.webp",
    scene: "assets/web/scenes/nalan-unlit.webp",
    sceneLit: "assets/web/scenes/nalan-lit.webp",
    sceneAlt: "风雪营地，近处帐柱上系着一盏尚未点亮的椭圆纱灯",
    lampRect: [16, 18, 12, 25],
    format: "horizontal",
    stanzas: [
      ["山一程，水一程，身向榆关那畔行，夜深千帐灯。"],
      ["风一更，雪一更，聒碎乡心梦不成，故园无此声。"]
    ],
    source: "https://zh.wikisource.org/zh-hans/通志堂集/07"
  },
  {
    id: "li",
    lamp: "海棠纱灯",
    volume: "夜剪灯花",
    title: "蝶恋花·暖雨晴风初破冻",
    meta: "宋 · 李清照",
    author: "李清照",
    bio: "李清照，号易安居士，宋代词人。词里先写雨后的柳芽和梅花，到夜深时只留下剪弄灯芯的动作，春愁便落在这一剪之间。",
    artSource: "人物参考清人摹李易安像；AI 绘制的诗意小景。",
    portrait: "assets/web/portraits/li.webp",
    scene: "assets/web/scenes/li-unlit.webp",
    sceneLit: "assets/web/scenes/li-lit.webp",
    sceneAlt: "春窗案头，青袖手握灯剪，靠近沉暗的铜灯芯",
    lampRect: [29, 55, 10, 22],
    format: "horizontal",
    stanzas: [
      [
        "暖雨晴风初破冻，柳眼梅腮，已觉春心动。",
        "酒意诗情谁与共？泪融残粉花钿重。"
      ],
      [
        "乍试夹衫金缕缝，山枕斜欹，枕损钗头凤。",
        "独抱浓愁无好梦，夜阑犹剪灯花弄。"
      ]
    ],
    source: "https://www.gushiwen.cn/shiwenv_c7e5bbdc720e.aspx"
  },
  {
    id: "zha",
    lamp: "竹篾渔灯",
    volume: "满河星影",
    title: "舟夜书所见",
    meta: "清 · 查慎行",
    author: "查慎行",
    bio: "查慎行，浙江海宁人，清代诗人，著有《敬业堂诗集》。诗中只有一盏渔灯，风一吹，一点倒影才化作满河碎光。",
    artSource: "人物参考《清代学者像传》；AI 绘制的诗意小景。",
    portrait: "assets/web/portraits/zha.webp",
    scene: "assets/web/scenes/zha-unlit.webp",
    sceneLit: "assets/web/scenes/zha-lit.webp",
    sceneAlt: "夜河上的乌篷船，船头竹篾渔灯尚未点亮",
    lampRect: [16, 20, 13, 25],
    format: "vertical",
    lines: [
      "月黑见渔灯，",
      "孤光一点萤。",
      "微微风簇浪，",
      "散作满河星。"
    ],
    source: "https://zh.wikisource.org/wiki/舟夜書所見"
  }
];

const homeArtSize = { width: 1672, height: 941 };
const homeLamps = {
  bai: { box: [379, 300, 137, 154], center: 448, tagTop: 65 },
  huang: { box: [546, 317, 139, 195], center: 616, tagTop: 69 },
  xin: { box: [696, 297, 281, 210], center: 814, tagTop: 69 },
  nalan: { box: [963, 311, 123, 204], center: 1023, tagTop: 69 },
  li: { box: [1108, 321, 175, 200], center: 1194, tagTop: 69 },
  zha: { box: [1306, 320, 94, 185], center: 1352, tagTop: 69 }
};
const storageKey = "dengxia-you-shi-lit-v1";
const homePanQuery = window.matchMedia("(max-width: 819px), (max-width: 900px) and (orientation: portrait)");
const compactReaderQuery = window.matchMedia("(max-width: 1099px), (max-height: 640px)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const homeStage = document.getElementById("homeStage");
const lampLayer = document.getElementById("lampLayer");
const progressLamps = document.getElementById("progressLamps");
const readProgress = document.getElementById("readProgress");
const readerLayer = document.getElementById("readerLayer");
const readerStage = document.getElementById("readerStage");
const readerCopy = document.getElementById("readerCopy");
const readerMobile = document.getElementById("readerMobile");
const sceneImage = document.getElementById("sceneImage");
const sceneLitImage = document.getElementById("sceneLitImage");
const interactionLayer = document.getElementById("interactionLayer");
const mobileInteractionLayer = document.getElementById("mobileInteractionLayer");
const closeBtn = document.getElementById("closeBtn");
const mobileCloseBtn = document.getElementById("mobileCloseBtn");
const copyBtn = document.getElementById("copyBtn");
const mobileCopyBtn = document.getElementById("mobileCopyBtn");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const mobilePrevBtn = document.getElementById("mobilePrevBtn");
const mobileNextBtn = document.getElementById("mobileNextBtn");
const readerCount = document.getElementById("readerCount");
const mobileReaderCount = document.getElementById("mobileReaderCount");
const crossLink = document.getElementById("crossLink");
const mobileCrossLink = document.getElementById("mobileCrossLink");
const scrollLaunch = document.getElementById("scrollLaunch");
const liveRegion = document.getElementById("liveRegion");

let activeIndex = -1;
let isOpening = false;
let isClosing = false;
let lastFocus = null;
let homeScrollPosition = 0;
let suppressLampFocusScroll = false;
let lampButtons = [];
let lampOverlays = [];
let readSet = loadReadSet();
let currentLit = false;
let lightTimer = null;

function loadReadSet() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return new Set(Array.isArray(value) ? value.filter(id => poems.some(p => p.id === id)) : []);
  } catch {
    return new Set();
  }
}

function saveReadSet() {
  try { localStorage.setItem(storageKey, JSON.stringify([...readSet])); } catch { /* 私密模式下仍可阅读 */ }
}

function buildLamps() {
  progressLamps.innerHTML = "";
  poems.forEach(poem => {
    const progressLamp = document.createElement("span");
    progressLamp.className = "progress-lamp";
    progressLamp.dataset.id = poem.id;
    progressLamps.appendChild(progressLamp);
  });

  poems.forEach(poem => {
    const { box, center, tagTop } = homeLamps[poem.id];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lamp-hotspot";
    button.style.setProperty("--x", `${center / homeArtSize.width * 100}%`);
    button.style.setProperty("--tag-top", `${(tagTop - 28) / 42 * 100}%`);
    button.dataset.id = poem.id;
    button.setAttribute("aria-label", `打开${poem.volume}，${poem.meta}《${poem.title}》`);
    button.innerHTML = `
      <span class="lamp-label">${poem.volume}<span class="lamp-author">${poem.meta}</span></span>
      <span class="read-mark" aria-hidden="true"></span>
    `;
    button.addEventListener("click", () => openReader(poem.id, button));
    button.addEventListener("focus", () => {
      if (homePanQuery.matches && button.matches(":focus-visible") && !suppressLampFocusScroll) {
        button.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", inline: "center", block: "nearest" });
      }
    });
    lampLayer.appendChild(button);
    lampButtons.push(button);

    const overlay = document.createElement("img");
    overlay.className = "lamp-lit-overlay";
    overlay.src = `assets/web/lamps/${poem.id}.png`;
    overlay.alt = "";
    overlay.draggable = false;
    const [x, y, width, height] = box;
    overlay.style.left = `${x / homeArtSize.width * 100}%`;
    overlay.style.top = `${y / homeArtSize.height * 100}%`;
    overlay.style.width = `${width / homeArtSize.width * 100}%`;
    overlay.style.height = `${height / homeArtSize.height * 100}%`;
    lampLayer.appendChild(overlay);
    lampOverlays.push({ id: poem.id, element: overlay });
  });
  updateReadUI();
}

function updateReadUI() {
  lampButtons.forEach(button => {
    const isRead = readSet.has(button.dataset.id);
    button.classList.toggle("is-read", isRead);
    const poem = poems.find(p => p.id === button.dataset.id);
    button.setAttribute("aria-label", `打开${poem.volume}，${poem.meta}《${poem.title}》${isRead ? "，已点亮" : ""}`);
  });
  lampOverlays.forEach(overlay => {
    overlay.element.classList.toggle("is-lit", readSet.has(overlay.id));
  });
  readProgress.textContent = readSet.size ? `六卷 · 已点亮 ${readSet.size} / 6` : "六卷 · 尚未点灯";
  progressLamps.querySelectorAll(".progress-lamp").forEach(lamp => {
    lamp.classList.toggle("is-lit", readSet.has(lamp.dataset.id));
  });
}

function markRead(id) {
  if (!readSet.has(id)) {
    readSet.add(id);
    saveReadSet();
    updateReadUI();
    const overlay = lampOverlays.find(item => item.id === id);
    if (overlay) {
      overlay.element.classList.add("just-lit");
      window.setTimeout(() => overlay.element.classList.remove("just-lit"), 1400);
    }
  }
}

function setFields(poem) {
  document.querySelectorAll('[data-field="volume"]').forEach(el => el.textContent = poem.volume);
  document.querySelectorAll('[data-field="title"]').forEach(el => el.textContent = poem.title);
  document.querySelectorAll('[data-field="meta"]').forEach(el => el.textContent = poem.meta);
  document.querySelectorAll('[data-field="author"]').forEach(el => el.textContent = poem.author);
  document.querySelectorAll('[data-field="bio"]').forEach(el => el.textContent = poem.bio);
  document.querySelectorAll('[data-field="artSource"]').forEach(el => el.textContent = poem.artSource);
  document.querySelectorAll('[data-field="portrait"]').forEach(el => {
    el.src = poem.portrait;
    el.alt = `${poem.author}诗意人物插画`;
  });
  document.querySelectorAll('[data-field="source"]').forEach(el => {
    el.href = poem.source;
    el.textContent = "原文出处 ↗";
  });
  document.querySelectorAll('[data-field="mobileScene"]').forEach(el => {
    el.src = poem.scene;
    el.alt = poem.sceneAlt;
  });
  document.querySelectorAll('[data-field="mobileSceneLit"]').forEach(el => {
    el.src = poem.sceneLit;
    el.alt = poem.sceneAlt;
  });
  sceneImage.src = poem.scene;
  sceneImage.alt = poem.sceneAlt;
  sceneLitImage.src = poem.sceneLit;
  sceneLitImage.alt = poem.sceneAlt;
  document.querySelectorAll(".read-ignite").forEach(button => {
    button.setAttribute("aria-label", `点灯读诗，展开《${poem.title}》`);
  });
  const count = `${String(activeIndex + 1).padStart(2, "0")} / 06`;
  readerCount.textContent = count;
  mobileReaderCount.textContent = count;
  setControlsEnabled(false);
  crossLink.hidden = mobileCrossLink.hidden = poem.id !== "zha";
}

function setControlsEnabled(enabled) {
  copyBtn.disabled = mobileCopyBtn.disabled = !enabled;
  prevBtn.disabled = mobilePrevBtn.disabled = !enabled || activeIndex === 0;
  nextBtn.disabled = mobileNextBtn.disabled = !enabled || activeIndex === poems.length - 1;
  document.querySelectorAll('[data-field="source"]').forEach(el => {
    el.tabIndex = enabled ? 0 : -1;
    el.style.pointerEvents = enabled ? "auto" : "none";
  });
}

function segmentElement(segment) {
  if (typeof segment === "string") return document.createTextNode(segment);
  return document.createTextNode(segment.text);
}

function renderPoem(poem, mobile = false) {
  const container = document.createElement("div");
  container.className = poem.format === "vertical"
    ? `poem ${mobile ? "mobile-vertical" : "vertical"}`
    : "poem horizontal";

  if (poem.format === "vertical") {
    poem.lines.forEach(line => {
      const span = document.createElement("span");
      span.className = "poem-line";
      if (Array.isArray(line)) line.forEach(segment => span.appendChild(segmentElement(segment)));
      else span.appendChild(segmentElement(line));
      container.appendChild(span);
    });
  } else {
    poem.stanzas.forEach(stanza => {
      const p = document.createElement("p");
      stanza.forEach((line, index) => {
        if (index) p.appendChild(document.createElement("br"));
        if (Array.isArray(line)) line.forEach(segment => p.appendChild(segmentElement(segment)));
        else if (mobile && typeof line === "string") {
          line.split(/(?<=[，。！？；])/u).forEach(phrase => {
            const span = document.createElement("span");
            span.className = "poem-phrase";
            span.textContent = phrase;
            p.appendChild(span);
          });
        } else p.appendChild(segmentElement(line));
      });
      container.appendChild(p);
    });
  }
  return container;
}

function familyGhostSVG() {
  return `
    <svg viewBox="0 0 100 180" aria-hidden="true">
      <g fill="currentColor">
        <circle cx="27" cy="48" r="10" opacity=".72"/>
        <path d="M12 92 Q27 70 42 92 L46 142 H8 Z" opacity=".58"/>
        <circle cx="67" cy="42" r="11" opacity=".78"/>
        <path d="M50 88 Q67 66 84 88 L89 145 H45 Z" opacity=".64"/>
        <circle cx="51" cy="82" r="7" opacity=".55"/>
        <path d="M41 117 Q51 99 61 117 L64 151 H38 Z" opacity=".5"/>
      </g>
      <path d="M7 157 H93" stroke="currentColor" stroke-width="2" opacity=".35"/>
    </svg>
  `;
}

function rainMemorySVG() {
  return `
    <svg viewBox="0 0 400 300" aria-hidden="true">
      <rect width="400" height="300" fill="#e7ddc7"/>
      <g fill="#22374b">
        <rect x="42" y="54" width="122" height="158" rx="2"/>
        <rect x="236" y="54" width="122" height="158" rx="2"/>
      </g>
      <g fill="#d6a45d" opacity=".82">
        <rect x="57" y="72" width="92" height="123"/>
        <rect x="251" y="72" width="92" height="123"/>
      </g>
      <g stroke="#23384b" stroke-width="7">
        <path d="M103 60 V216 M42 132 H164 M297 60 V216 M236 132 H358"/>
      </g>
      <g>
        <path class="rain-line" d="M18 20 L2 78 M72 4 L52 70 M132 18 L112 82 M190 2 L170 70 M250 16 L230 82 M310 4 L290 70 M370 20 L350 78"/>
        <path class="rain-line" d="M30 118 L10 176 M84 102 L64 160 M144 116 L124 174 M202 100 L182 158 M262 114 L242 172 M322 102 L302 160 M382 118 L362 176"/>
      </g>
      <path d="M183 238 Q200 224 217 238" fill="none" stroke="#9b6b43" stroke-width="2" opacity=".55"/>
    </svg>
  `;
}

function scissorsSVG() {
  return `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <circle cx="12" cy="35" r="5"/><circle cx="36" cy="35" r="5"/>
        <path class="blade-a" d="M16 32 L38 8"/>
        <path class="blade-b" d="M32 32 L10 8"/>
      </g>
    </svg>
  `;
}

function createSceneAction(className, label, action, content = label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `scene-action ${className}`;
  button.dataset.action = action;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-pressed", "false");
  button.innerHTML = content;
  button.addEventListener("click", () => handleAction(action, button));
  return button;
}

function createMobileAction(label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "mobile-scene-action";
  button.dataset.action = action;
  button.textContent = label;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => handleAction(action, button));
  mobileInteractionLayer.appendChild(button);
  mobileInteractionLayer.setAttribute("aria-hidden", "false");
}

function setupRainDrag() {
  const drag = document.createElement("div");
  drag.className = "rain-drag";
  drag.tabIndex = 0;
  drag.setAttribute("role", "button");
  drag.setAttribute("aria-label", "拖开短卷，查看夜雨十年");
  drag.textContent = "拖开短卷 →";
  let startX = 0;
  let distance = 0;
  let dragging = false;
  drag.addEventListener("pointerdown", event => {
    dragging = true;
    startX = event.clientX;
    distance = 0;
    drag.setPointerCapture(event.pointerId);
    drag.classList.add("is-dragging");
  });
  drag.addEventListener("pointermove", event => {
    if (!dragging) return;
    distance = Math.max(0, Math.min(70, event.clientX - startX));
    drag.style.transform = `translateX(${distance}px)`;
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    drag.classList.remove("is-dragging");
    if (distance > 32) handleAction("rain", drag);
    else drag.style.transform = "";
  };
  drag.addEventListener("pointerup", release);
  drag.addEventListener("pointercancel", release);
  drag.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleAction("rain", drag);
    }
  });
  interactionLayer.appendChild(drag);
}

function setupWaterGesture() {
  const water = document.createElement("div");
  water.className = "water-gesture";
  water.tabIndex = 0;
  water.setAttribute("role", "button");
  water.setAttribute("aria-label", "轻划水面，散作满河星光");
  interactionLayer.appendChild(water);
  let drawing = false;
  const draw = event => {
    const rect = water.getBoundingClientRect();
    scatterStars(interactionLayer, event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, 2);
  };
  water.addEventListener("pointerdown", event => {
    drawing = true;
    water.setPointerCapture(event.pointerId);
    draw(event);
  });
  water.addEventListener("pointermove", event => { if (drawing) draw(event); });
  water.addEventListener("pointerup", () => { drawing = false; });
  water.addEventListener("pointercancel", () => { drawing = false; });
  water.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      scatterStars(interactionLayer);
    }
  });

  const mobileWater = document.createElement("div");
  mobileWater.className = "mobile-water-gesture";
  mobileWater.setAttribute("aria-hidden", "true");
  mobileInteractionLayer.appendChild(mobileWater);
  let mobileDrawing = false;
  const mobileDraw = event => {
    const rect = mobileWater.getBoundingClientRect();
    scatterStars(mobileInteractionLayer, event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, 2);
  };
  mobileWater.addEventListener("pointerdown", event => {
    mobileDrawing = true;
    mobileWater.setPointerCapture(event.pointerId);
    mobileDraw(event);
    scatterStars(mobileInteractionLayer, undefined, undefined, undefined, undefined, 10);
  });
  mobileWater.addEventListener("pointermove", event => { if (mobileDrawing) mobileDraw(event); });
  mobileWater.addEventListener("pointerup", () => { mobileDrawing = false; });
  mobileWater.addEventListener("pointercancel", () => { mobileDrawing = false; });
}

function createLampButton(poem, mobile = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = mobile ? "mobile-lamp-trigger" : "lamp-trigger";
  const [left, top, width, height] = poem.lampRect;
  button.style.left = `${left}%`;
  button.style.top = `${top}%`;
  button.style.width = `${width}%`;
  button.style.height = `${height}%`;
  button.setAttribute("aria-label", `点亮${poem.lamp}，显现《${poem.title}》`);
  button.addEventListener("click", lightLamp);
  return button;
}

function buildInteraction(poem) {
  interactionLayer.className = "interaction-layer";
  interactionLayer.innerHTML = "";
  interactionLayer.setAttribute("aria-hidden", "false");
  mobileInteractionLayer.innerHTML = "";
  mobileInteractionLayer.setAttribute("aria-hidden", "false");
  readerStage.classList.remove("wide-revealed", "pullback", "lamp-lit", "is-lit");
  readerLayer.classList.remove("lamp-lit", "is-lit");
  sceneImage.classList.remove("is-closeup");
  interactionLayer.appendChild(createLampButton(poem, false));
  mobileInteractionLayer.appendChild(createLampButton(poem, true));
}

function cancelPendingReveal() {
  if (lightTimer) window.clearTimeout(lightTimer);
  lightTimer = null;
  currentLit = false;
}

function lightLamp() {
  if (currentLit || activeIndex < 0 || isClosing) return;
  const poem = poems[activeIndex];
  currentLit = true;
  readerLayer.classList.add("lamp-lit");
  readerStage.classList.add("lamp-lit");
  document.querySelectorAll(".lamp-trigger, .mobile-lamp-trigger").forEach(button => button.disabled = true);
  markRead(poem.id);
  liveRegion.textContent = `已点亮${poem.lamp}`;

  const reveal = () => {
    lightTimer = null;
    readerLayer.classList.add("is-lit");
    readerStage.classList.add("is-lit");
    setControlsEnabled(true);
    liveRegion.textContent = `《${poem.title}》与作者信息已显现`;
    (compactReaderQuery.matches ? mobileCloseBtn : closeBtn).focus({ preventScroll: true });
  };
  if (reducedMotion.matches) reveal();
  else lightTimer = window.setTimeout(reveal, 400);
}

function populateReader(poem) {
  cancelPendingReveal();
  setFields(poem);
  buildInteraction(poem);
  document.querySelectorAll('[data-field="poem"]').forEach(el => {
    el.innerHTML = "";
    el.appendChild(renderPoem(poem, el.classList.contains("mobile-poem")));
  });
  readerCopy.scrollTop = 0;
  copyBtn.textContent = "复制诗文";
  mobileCopyBtn.textContent = "复制诗文";
}

function openReader(id, source) {
  if (isOpening || isClosing) return;
  const index = poems.findIndex(p => p.id === id);
  if (index < 0) return;
  homeScrollPosition = homeStage.scrollLeft;
  if (source && homePanQuery.matches) {
    const rect = source.getBoundingClientRect();
    if (rect.left < 0 || rect.right > window.innerWidth) {
      homeStage.scrollLeft = Math.max(0, source.offsetLeft - homeStage.clientWidth / 2);
      homeScrollPosition = homeStage.scrollLeft;
    }
  }
  activeIndex = index;
  lastFocus = source || document.activeElement;
  populateReader(poems[index]);

  if (reducedMotion.matches) {
    showReader();
    return;
  }

  isOpening = true;
  launchScroll(source).then(() => {
    isOpening = false;
    showReader();
  }).catch(() => {
    isOpening = false;
    showReader();
  });
}

function getLampRect(index = activeIndex) {
  const button = lampButtons[index] || lastFocus;
  if (!button) {
    return { left: window.innerWidth * .45, top: window.innerHeight * .45, width: 100, height: 100 };
  }
  return button.getBoundingClientRect();
}

function resetLaunchAnimations() {
  scrollLaunch.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
}

function launchScroll(source) {
  const rect = (source || lampButtons[activeIndex])?.getBoundingClientRect() || {
    left: window.innerWidth * .45, top: window.innerHeight * .45, width: 100, height: 100
  };
  const startX = rect.left + rect.width / 2 - 60;
  const startY = rect.top + rect.height * .72 - 17;
  const endX = window.innerWidth / 2 - 60;
  const endY = window.innerHeight / 2 - 17;
  const dx = endX - startX;
  const dy = endY - startY;

  scrollLaunch.style.left = `${startX}px`;
  scrollLaunch.style.top = `${startY}px`;
  scrollLaunch.style.opacity = "1";
  const paper = scrollLaunch.querySelector(".launch-paper");
  const leftRod = scrollLaunch.querySelector(".launch-rod-left");
  const rightRod = scrollLaunch.querySelector(".launch-rod-right");
  const options = { duration: 1550, easing: "cubic-bezier(.22,.61,.36,1)", fill: "forwards" };

  const move = scrollLaunch.animate([
    { transform: "translate(0,0) scale(.48)", opacity: 0, offset: 0 },
    { transform: `translate(${dx * .08}px,${dy * .08}px) scale(.62)`, opacity: 1, offset: .12 },
    { transform: `translate(${dx * .38}px,${dy * .38}px) scale(1.45)`, opacity: 1, offset: .44 },
    { transform: `translate(${dx}px,${dy}px) scale(4.8)`, opacity: .98, offset: .8 },
    { transform: `translate(${dx}px,${dy}px) scale(6.4)`, opacity: 0, offset: 1 }
  ], options);
  const unfold = paper.animate([
    { transform: "scaleX(.12)", offset: 0 },
    { transform: "scaleX(.28)", offset: .32 },
    { transform: "scaleX(1)", offset: .8 },
    { transform: "scaleX(1)", offset: 1 }
  ], options);
  const rods = [
    leftRod.animate([
      { transform: "translateX(26px)", offset: 0 },
      { transform: "translateX(0)", offset: .76 },
      { transform: "translateX(0)", offset: 1 }
    ], options),
    rightRod.animate([
      { transform: "translateX(-26px)", offset: 0 },
      { transform: "translateX(0)", offset: .76 },
      { transform: "translateX(0)", offset: 1 }
    ], options)
  ];
  return Promise.all([move.finished, unfold.finished, ...rods.map(item => item.finished)]).finally(() => {
    scrollLaunch.style.opacity = "0";
    resetLaunchAnimations();
  });
}

function showReader() {
  homeStage.inert = true;
  readerLayer.hidden = false;
  readerLayer.scrollTop = 0;
  requestAnimationFrame(() => readerLayer.classList.add("is-visible"));
  window.setTimeout(() => {
    if (readerLayer.hidden || currentLit || isClosing) return;
    const target = compactReaderQuery.matches
      ? mobileInteractionLayer.querySelector(".mobile-lamp-trigger")
      : interactionLayer.querySelector(".lamp-trigger");
    if (target) target.focus({ preventScroll: true });
  }, reducedMotion.matches ? 0 : 780);
  liveRegion.textContent = `已展开${poems[activeIndex].volume}，${poems[activeIndex].title}`;
}

function finishClose() {
  cancelPendingReveal();
  [readerMobile, readerStage].forEach(layout => {
    layout.getAnimations().forEach(animation => animation.cancel());
  });
  resetLaunchAnimations();
  scrollLaunch.style.opacity = "0";
  readerLayer.hidden = true;
  homeStage.inert = false;
  readerLayer.classList.remove("is-visible", "is-lit", "lamp-lit");
  readerStage.classList.remove("pullback", "wide-revealed", "is-lit", "lamp-lit");
  sceneImage.classList.remove("is-closeup");
  isClosing = false;
  homeStage.scrollLeft = homeScrollPosition;
  suppressLampFocusScroll = true;
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  suppressLampFocusScroll = false;
  liveRegion.textContent = "已合卷，回到夜廊";
}

function closeReader() {
  if (isClosing || readerLayer.hidden) return;
  if (reducedMotion.matches) {
    finishClose();
    return;
  }

  isClosing = true;
  cancelPendingReveal();
  const compact = compactReaderQuery.matches;
  const target = compact ? readerMobile : readerStage;
  const sourceRect = getLampRect();
  target.animate([
    { opacity: 1, transform: compact ? "translateY(0)" : "scale(1)" },
    { opacity: 0, transform: compact ? "translateY(12px)" : "scale(.985)" }
  ], { duration: 600, easing: "cubic-bezier(.65,0,.35,1)", fill: "forwards" });

  window.setTimeout(() => {
    if (readerLayer.hidden) return;
    const startX = window.innerWidth / 2 - 60;
    const startY = window.innerHeight / 2 - 17;
    const endX = sourceRect.left + sourceRect.width / 2 - 60;
    const endY = sourceRect.top + sourceRect.height * .72 - 17;
    const dx = endX - startX;
    const dy = endY - startY;

    scrollLaunch.style.left = `${startX}px`;
    scrollLaunch.style.top = `${startY}px`;
    scrollLaunch.style.opacity = "1";
    const paper = scrollLaunch.querySelector(".launch-paper");
    const leftRod = scrollLaunch.querySelector(".launch-rod-left");
    const rightRod = scrollLaunch.querySelector(".launch-rod-right");
    const options = { duration: 1350, easing: "cubic-bezier(.22,.61,.36,1)", fill: "forwards" };

    const move = scrollLaunch.animate([
      { transform: "translate(0,0) scale(4.8)", opacity: 1, offset: 0 },
      { transform: "translate(0,0) scale(4.65)", opacity: 1, offset: .16 },
      { transform: `translate(${dx}px,${dy}px) scale(.58)`, opacity: 1, offset: .86 },
      { transform: `translate(${dx}px,${dy}px) scale(.48)`, opacity: 0, offset: 1 }
    ], options);
    const fold = paper.animate([
      { transform: "scaleX(1)", offset: 0 },
      { transform: "scaleX(1)", offset: .18 },
      { transform: "scaleX(.12)", offset: .9 },
      { transform: "scaleX(.12)", offset: 1 }
    ], options);
    const rods = [
      leftRod.animate([
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(0)", offset: .2 },
        { transform: "translateX(26px)", offset: .9 },
        { transform: "translateX(26px)", offset: 1 }
      ], options),
      rightRod.animate([
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(0)", offset: .2 },
        { transform: "translateX(-26px)", offset: .9 },
        { transform: "translateX(-26px)", offset: 1 }
      ], options)
    ];
    Promise.all([move.finished, fold.finished, ...rods.map(item => item.finished)])
      .then(finishClose)
      .catch(finishClose);
  }, 280);

  window.setTimeout(() => {
    if (isClosing) finishClose();
  }, 2600);
}

function goToPoem(id) {
  if (isOpening || isClosing) return;
  const index = poems.findIndex(p => p.id === id);
  if (index < 0) return;
  activeIndex = index;
  populateReader(poems[index]);
  readerLayer.scrollTop = 0;
  const compact = compactReaderQuery.matches;
  const target = compact ? readerMobile : readerStage;
  target.animate(
    [{ opacity: .35, transform: compact ? "translateY(8px)" : "scale(.99)" }, { opacity: 1, transform: "none" }],
    { duration: reducedMotion.matches ? 1 : 460, easing: "cubic-bezier(.22,.61,.36,1)" }
  );
  (compact ? mobileCloseBtn : closeBtn).focus({ preventScroll: true });
  liveRegion.textContent = `已展开${poems[activeIndex].volume}，${poems[activeIndex].title}`;
}

function navigateReader(delta) {
  const next = activeIndex + delta;
  if (next >= 0 && next < poems.length) goToPoem(poems[next].id);
}

function segmentText(segment) {
  if (typeof segment === "string") return segment;
  if (Array.isArray(segment)) return segment.map(segmentText).join("");
  return segment.text;
}

function getPlainText() {
  const poem = poems[activeIndex];
  if (!poem) return "";
  if (poem.format === "vertical") {
    return `${poem.title}\n${poem.meta}\n${poem.lines.map(segmentText).join("\n")}`;
  }
  const stanzas = poem.stanzas.map(stanza => stanza.map(segmentText).join("\n"));
  return `${poem.title}\n${poem.meta}\n${stanzas.join("\n\n")}`;
}

async function copyPoem() {
  const text = getPlainText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }
  copyBtn.textContent = "已复制";
  mobileCopyBtn.textContent = "已复制";
  liveRegion.textContent = "诗文已复制";
  window.setTimeout(() => {
    copyBtn.textContent = "复制诗文";
    mobileCopyBtn.textContent = "复制诗文";
  }, 1600);
}

function trapFocus(event) {
  if (event.key !== "Tab") return;
  const focusable = [...readerLayer.querySelectorAll("button, a[href], [tabindex='0']")]
    .filter(el => !el.disabled && el.getClientRects().length);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

document.addEventListener("keydown", event => {
  if (!readerLayer.hidden) {
    const focused = document.activeElement;
    if ((event.key === "Enter" || event.key === " ") &&
        (focused.classList.contains("lamp-trigger") || focused.classList.contains("mobile-lamp-trigger"))) {
      event.preventDefault();
      lightLamp();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeReader();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigateReader(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      navigateReader(1);
    } else {
      trapFocus(event);
    }
    return;
  }

  if ((event.key === "Enter" || event.key === " ") && document.activeElement.classList.contains("lamp-hotspot")) {
    event.preventDefault();
    const button = document.activeElement;
    openReader(button.dataset.id, button);
    return;
  }

  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    const current = lampButtons.indexOf(document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = (current + delta + lampButtons.length) % lampButtons.length;
    lampButtons[next].focus();
  }
});

closeBtn.addEventListener("click", closeReader);
mobileCloseBtn.addEventListener("click", closeReader);
copyBtn.addEventListener("click", copyPoem);
mobileCopyBtn.addEventListener("click", copyPoem);
prevBtn.addEventListener("click", () => navigateReader(-1));
nextBtn.addEventListener("click", () => navigateReader(1));
mobilePrevBtn.addEventListener("click", () => navigateReader(-1));
mobileNextBtn.addEventListener("click", () => navigateReader(1));
crossLink.addEventListener("click", event => { event.preventDefault(); goToPoem("bai"); });
mobileCrossLink.addEventListener("click", event => { event.preventDefault(); goToPoem("bai"); });
readerLayer.addEventListener("click", event => {
  if (event.target === readerLayer && !compactReaderQuery.matches) closeReader();
});

document.querySelectorAll(".read-ignite").forEach(button => button.addEventListener("click", lightLamp));

function syncReaderLayout() {
  const compact = compactReaderQuery.matches;
  readerLayer.setAttribute("aria-labelledby", compact ? "mobileReaderTitle" : "readerTitle");
  if (!readerLayer.hidden && !isClosing) {
    (compact ? mobileCloseBtn : closeBtn).focus({ preventScroll: true });
  }
}

compactReaderQuery.addEventListener("change", syncReaderLayout);
syncReaderLayout();
buildLamps();

const requestedPoem = new URLSearchParams(window.location.search).get("poem");
const requestedIndex = poems.findIndex(poem => poem.id === requestedPoem);
if (requestedIndex >= 0) {
  window.setTimeout(() => lampButtons[requestedIndex].click(), 180);
}
