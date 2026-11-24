// ——— 顶楼家具库 · 底部菜单栏（DOM）———
// 分类标签 + 一排可横向滚动的卡片。卡片缩略图由 attic.bake() 用主渲染器现拍。
// 点卡片：没摆 → 摆上；已摆 → 收起。悬停卡片：地上画出它会落在哪儿。

export function atticUI(attic, $, { onFold } = {}) {
  const root = $('attic-cta'), tabs = $('attic-tabs'), cards = $('attic-cards'), cap = $('attic-count');
  let cat = attic.cats[0].id;
  const tabEls = {}, cardEls = {};
  for (const c of attic.cats) {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.cat = c.id;
    b.innerHTML = `<span>${c.name}</span><i class="n"></i>`;
    b.onclick = () => { cat = c.id; sync(); cards.scrollLeft = 0; };
    tabs.append(b); tabEls[c.id] = b;
  }
  for (const d of attic.catalog) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.dataset.key = d.key; b.dataset.cat = d.cat;
    b.innerHTML = `<span class="th"><img alt="" draggable="false"></span><span class="nm">${d.name}</span><span class="ok" aria-hidden="true">✓</span>`;
    b.title = d.tip;
    b.onclick = () => { const r = attic.toggle(d.key); if (r === 'ok') b.classList.add('pop'), setTimeout(() => b.classList.remove('pop'), 300); };
    b.onpointerenter = b.onfocus = () => attic.preview(d.key);
    b.onpointerleave = b.onblur = () => { if (attic.ghostKey === d.key) attic.preview(null); };
    cards.append(b); cardEls[d.key] = b;
  }
  // 竖向滚轮 → 横向滚卡片
  cards.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { cards.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  $('attic-clear').onclick = () => attic.reset();
  const fold = (on) => { root.toggleAttribute('data-fold', on); $('attic-fold').setAttribute('aria-expanded', !on); $('attic-fold').textContent = on ? '家具库' : '收起'; };
  $('attic-fold').onclick = () => { fold(!root.hasAttribute('data-fold')); onFold?.(); };
  // 手机竖屏 / 横屏（矮屏）：默认只露一行头部，点「家具库」展开成抽屉
  const small = () => innerWidth < 600 || innerHeight < 500;
  let wasSmall = small(); if (wasSmall) fold(true);
  // 转屏 / 改窗口：跨过「小屏」界线时按新屏重设一次（同一类屏幕里保留用户的选择）
  const refit = () => { const s = small(); if (s === wasSmall) return false; wasSmall = s; fold(s); return true; };

  function sync() {
    const n = attic.count, N = attic.goal;
    root.dataset.state = n === 0 ? 'empty' : n < N ? 'some' : 'done';
    $('attic-go').innerHTML = n === 0 ? '布置你的房间<span class="plus" aria-hidden="true">＋</span>' : n < N ? '再摆一件<span class="plus" aria-hidden="true">＋</span>' : '补齐推荐<span class="plus" aria-hidden="true">＋</span>';
    // 推荐六件都摆了且已完成 → 按钮变成「清空」的同义（attic.next 会清空）
    const recAll = attic.catalog.filter((d) => d.rec).every((d) => attic.isPlaced(d.key));
    if (n >= N && recAll) $('attic-go').innerHTML = '清空，重新布置';
    $('attic-go').dataset.kind = n >= N && recAll ? 'reset' : 'add';
    $('attic-clear').hidden = n === 0 || (n >= N && recAll);
    // 摆了第一件就能走进去看；住满了变成主按钮
    $('attic-walk').hidden = n === 0; $('attic-walk').toggleAttribute('data-ready', n >= N);
    const sel = attic.sel && attic.items[attic.sel], foc = attic.focus != null ? attic.spots[attic.focus] : null;
    cap.textContent = attic.msg ? attic.msg
      : sel ? `${sel.def.name} · 点它头上的「收起」，或者再点一次卡片`
      : foc ? `选中了一个空位 · 挑一件${foc.cls === 'T' ? '靠墙的高柜或大屏' : foc.cls === 'L' ? '大桌子或沙发' : foc.cls === 'R' ? '地毯' : '单品'}放进去`
      : n === 0 ? `${attic.total} 件家具 · 点一张卡片，它就落进房间`
      : n < N ? `已摆 ${n} 件 · 再摆 ${N - n} 件，这一层就有人住了`
      : `这一层，有人住了 · 已摆 ${n} 件，还空着 ${attic.freeSpots} 个位置`;
    cap.dataset.tone = attic.msg ? 'warn' : '';
    for (const c of attic.cats) {
      const t = tabEls[c.id], k = attic.catalog.filter((d) => d.cat === c.id && attic.isPlaced(d.key)).length;
      t.setAttribute('aria-selected', c.id === cat); t.querySelector('.n').textContent = k || '';
    }
    for (const d of attic.catalog) {
      const b = cardEls[d.key], on = attic.isPlaced(d.key);
      b.hidden = d.cat !== cat;
      b.setAttribute('aria-pressed', on);
      const can = on || attic.canPlace(d.key);
      b.toggleAttribute('data-full', !can);
      b.toggleAttribute('data-sel', attic.sel === d.key);
      b.setAttribute('aria-label', `${d.name}${on ? '，已摆放，点击收起' : can ? '，点击摆进房间' : attic.focus != null ? '，选中的位置放不下' : '，没有放得下的空位'}`);
    }
  }
  function thumb(key, url) { const img = cardEls[key]?.querySelector('img'); if (img) { img.src = url; img.parentElement.dataset.ready = ''; } }
  return { sync, thumb, refit, get visible() { return !root.hidden; }, el: root };
}
