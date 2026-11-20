// Run with agent-browser eval --stdin on the live cover, after selecting a viewport/media preference.
(async () => {
  const checks = [];
  const check = (name, condition) => {
    if (!condition) throw new Error(`Cover check failed: ${name}`);
    checks.push(name);
  };
  const wait = () => new Promise(resolve => setTimeout(resolve, 260));
  const root = document.documentElement;
  const zone = document.getElementById('phoneZone');
  const phone = document.getElementById('phone');
  const image = document.getElementById('screenImage');
  const reset = document.getElementById('resetView');
  const turn = direction => document.querySelector(`[data-turn="${direction}"]`).click();
  const state = () => ({ pitch: Number(phone.dataset.pitch), yaw: Number(phone.dataset.yaw) });
  const rect = node => node.getBoundingClientRect();
  const fits = (item, container, tolerance = 1) => item.left >= container.left - tolerance && item.right <= container.right + tolerance && item.top >= container.top - tolerance && item.bottom <= container.bottom + tolerance;
  await Promise.all([document.fonts.ready, image.decode()]);
  check('Actual mobile capture decoded', image.naturalWidth === 780 && image.naturalHeight === 1688);
  check('Local display font loaded', document.fonts.check('italic 700 264px "Sunlit Fraunces"'));
  check('Requested capture label removed', !document.body.innerText.includes('实际界面截图'));
  check('No horizontal document overflow', root.scrollWidth <= innerWidth);
  check('Single phone and complete thickness', document.querySelectorAll('.phone').length === 1 && phone.querySelectorAll('.rim-slice').length === 18);
  check('Screen intrinsic ratio preserved before projection', Math.abs(parseFloat(getComputedStyle(image).width) / parseFloat(getComputedStyle(image).height) - 780 / 1688) < .0001);
  check('Heading fits canvas', [...document.querySelectorAll('h1 span')].every(node => fits(rect(node), rect(document.querySelector('.cover')))));
  check('Attribution and date retained', document.querySelector('.footer').innerText.includes('2026/11/19 14:30') && document.querySelector('.footer').innerText.includes('CC BY 4.0'));
  check('Assets are local', performance.getEntriesByType('resource').every(item => new URL(item.name).origin === location.origin));
  if (root.hasAttribute('data-export')) {
    const cover = rect(document.querySelector('.cover'));
    check('Export always retains 16:9', Math.abs(cover.width / cover.height - 16 / 9) < .0001);
    check('Export has default pose', state().pitch === 9 && state().yaw === -18);
    check('Export hides controls', getComputedStyle(document.querySelector('.phone-tools')).display === 'none' && zone.tabIndex === -1);
    check('Export fits viewport', fits(cover, { left: 0, right: innerWidth, top: 0, bottom: innerHeight }));
    return { viewport: [innerWidth, innerHeight], export: true, checks };
  }
  check('Controls stay at least 44 CSS pixels', [...document.querySelectorAll('button')].every(button => rect(button).width >= 44 && rect(button).height >= 44));
  check('Controls fit viewport width', fits(rect(document.querySelector('.controls')), { left: 0, right: innerWidth, top: -Infinity, bottom: Infinity }));
  check('Drag region permits direct touch gestures', getComputedStyle(zone).touchAction === 'none');
  reset.click();
  await wait();
  const initial = getComputedStyle(phone).transform;
  await wait();
  check('No idle animation', initial === getComputedStyle(phone).transform);
  turn('left'); check('Left button rotates', state().yaw === -25);
  turn('right'); check('Right button rotates', state().yaw === -18);
  turn('up'); check('Up button rotates', state().pitch === 15);
  turn('down'); check('Down button rotates', state().pitch === 9);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  check('Motion preference respected', reduced ? getComputedStyle(phone).transitionDuration === '0s' : phone.classList.contains('is-easing'));
  zone.focus({ preventScroll: true });
  for (const [key, prop, value] of [['ArrowRight', 'yaw', -11], ['ArrowLeft', 'yaw', -18], ['ArrowUp', 'pitch', 15], ['ArrowDown', 'pitch', 9]]) {
    zone.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    check(`${key} rotates`, state()[prop] === value);
  }
  for (const key of ['Home', 'Escape']) {
    turn('right');
    zone.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    check(`${key} resets`, state().pitch === 9 && state().yaw === -18);
  }
  for (const [horizontal, vertical, yaw, pitch] of [['left', 'up', -38, 28], ['right', 'up', 38, 28], ['right', 'down', 38, -24], ['left', 'down', -38, -24]]) {
    for (let index = 0; index < 24; index++) { turn(horizontal); turn(vertical); }
    await wait();
    check(`Rotation bounds ${horizontal}/${vertical}`, state().yaw === yaw && state().pitch === pitch);
    check(`Whole phone fits at ${horizontal}/${vertical}`, fits(rect(phone.querySelector('.phone-front')), rect(document.querySelector('.cover'))));
  }
  reset.click();
  await wait();
  check('Reset restores angled pose', state().pitch === 9 && state().yaw === -18);
  check('Temporary animation hint cleared', !phone.classList.contains('is-moving') && !phone.classList.contains('is-easing'));
  image.dispatchEvent(new Event('error'));
  check('Image error has a visible recovery message', getComputedStyle(document.querySelector('.screen-error')).display !== 'none');
  document.getElementById('screen').classList.remove('failed');
  const linear = value => (value /= 255) <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  const luminance = hex => { const rgb = hex.trim().replace('#', '').match(/../g).map(x => linear(parseInt(x, 16))); return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]; };
  const css = getComputedStyle(root);
  const colors = name => luminance(css.getPropertyValue(name));
  const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const stops = ['--sky', '--sky-deep', '--sky-light'].map(colors);
  const bodyContrast = Math.min(...stops.map(stop => contrast(colors('--body-ink'), stop)));
  const displayContrast = Math.min(...stops.map(stop => contrast(colors('--sun'), stop)));
  check('Supporting copy contrast at all sky stops', bodyContrast >= 4.5);
  check('Large yellow wordmark contrast at all sky stops', displayContrast >= 3);
  return { viewport: [innerWidth, innerHeight], reducedMotion: reduced, checks, bodyContrast, displayContrast };
})();
