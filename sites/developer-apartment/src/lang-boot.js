// 中英文切换的启动壳（不进主包；build.mjs 压缩后放进 index.html / attic.html 的最后一个 <script>）。
// 同一个 HTML 里带着中文、英文两份完整页面（<script type="application/json" id="apt-doc-zh|en">），
// 解析时按语言把其中一份 document.write 进来；切换时原地拆掉旧页面再写入另一份——
// 不跳转、不刷新，只认这一个入口文件，任何能打开 index.html 的环境都能切。
// 初始语言：?lang=en|zh-CN → localStorage（apt-language）→ 中文。
(() => {
  const W = window, KEY = 'apt-language';
  const read = (id) => { const el = document.getElementById(id), s = JSON.parse(el.textContent); el.remove(); return s; };
  const DOC = { zh: read('apt-doc-zh'), en: read('apt-doc-en') };
  const norm = (v) => (/^en/i.test(v || '') ? 'en' : /^zh/i.test(v || '') ? 'zh' : null);
  let lang = null;
  try { lang = norm(new URLSearchParams(location.search).get('lang')) || norm(localStorage.getItem(KEY)); } catch {}
  lang = lang || 'zh';

  // 旧页面的渲染循环、定时器、WebGL 上下文要能整代作废：
  // rAF / setTimeout 回调带着"代号"，换页后旧代的回调直接丢弃（循环自然停）；setInterval 记下来统一清。
  let gen = 0;
  const raf = W.requestAnimationFrame.bind(W), st = W.setTimeout.bind(W), si = W.setInterval.bind(W), ci = W.clearInterval.bind(W);
  const intervals = new Set(), gls = new Set();
  W.requestAnimationFrame = (cb) => { const g = gen; return raf((t) => { if (g === gen) cb(t); }); };
  W.setTimeout = (cb, ms, ...a) => { const g = gen; return typeof cb === 'function' ? st((...x) => { if (g === gen) cb(...x); }, ms, ...a) : st(cb, ms, ...a); };
  W.setInterval = (...a) => { const id = si(...a); intervals.add(id); return id; };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const c = getContext.call(this, type, ...a);
    if (c && /webgl/i.test(type)) gls.add(c);
    return c;
  };

  function teardown() {
    gen++;
    for (const id of intervals) ci(id);
    intervals.clear();
    for (const gl of gls) { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} }
    gls.clear();
    try { delete W.__THREE__; } catch {}   // three.js 的全局版本标记：新页面再导入时不报“重复实例”
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch {}
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch {}
  }

  // 页面里的「中文 | EN」按钮调用：to = 'zh' | 'en'；hash = 切过去要停在哪（#room=… / #attic=…）
  W.__aptLang = (to, hash) => {
    to = norm(to);
    if (!to || to === lang) return;
    lang = to;
    try { localStorage.setItem(KEY, to === 'en' ? 'en' : 'zh-CN'); } catch {}
    try {
      const u = new URL(location.href);
      if (u.searchParams.has('lang')) u.searchParams.set('lang', to === 'en' ? 'en' : 'zh-CN');
      u.hash = hash || '';
      history.replaceState(history.state, '', u.href);
    } catch {}
    teardown();
    document.open();
    document.write(DOC[to]);
    document.close();
  };
  W.__aptLang.current = () => lang;

  document.write(DOC[lang]);
})();
