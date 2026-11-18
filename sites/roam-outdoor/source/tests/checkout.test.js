import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutTotal, normalizeCart, validateCheckout } from '../src/lib/checkout.js';

test('legacy bags retain quantities and sizes while migrating to the exact new colorway', () => {
  const result = normalizeCart([
    { id: 'a04', color: '琥珀红', size: 'M', quantity: 2, price: 1, src: 'old.png' },
    { id: 'a04', color: '天空蓝', size: 'L', quantity: 1, price: 0 },
    { id: 'c02', color: '琥珀红', size: '均码', quantity: 1, filter: 'tone-red' },
  ]);
  assert.equal(result[0].color, '深海蓝绿');
  assert.equal(result[0].quantity, 2);
  assert.equal(result[0].size, 'M');
  assert.equal(result[0].price, 1680);
  assert.match(result[0].src, /shell-ridge-teal/);
  assert.equal(result[1].color, '冰川蓝');
  assert.equal(result[1].size, 'L');
  assert.match(result[2].src, /cap-teal/);
  assert.equal(result[2].filter, '');
});

test('merged legacy and new color keys stay unique; invalid quantities are ignored', () => {
  const result = normalizeCart([
    { id: 'a04', color: '琥珀红', size: 'M', quantity: 2 },
    { id: 'a04', color: '雾紫', size: 'M', quantity: 3 },
    { id: 'a04', color: '热粉', size: 'M', quantity: -2 },
    { id: 'a04', color: '热粉', size: 'XXXS', quantity: 1 },
    { id: 'unknown', size: 'M', quantity: 1 },
    null,
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].quantity, 5);
  assert.deepEqual(normalizeCart({ items: [] }), []);
});

test('pre-revision bags use revised bitmaps and retain the selected shell color slot', () => {
  const result = normalizeCart([
    { id: 'a01', color: '白色', size: 'S', quantity: 1, src: './assets/shell-white.webp?v=2' },
    { id: 'a04', color: '热粉', size: 'M', quantity: 2, src: './assets/shell-pink.webp?v=2' },
    { id: 'a03', color: '岩灰', size: 'L', quantity: 1, src: './assets/fleece.webp?v=2' },
    { id: 'a05', color: '深岩蓝', size: 'XL', quantity: 1, src: './assets/puffer.webp?v=2' },
    { id: 's02', color: '岩棕', size: '42', quantity: 1, src: './assets/boot-brown.webp?v=2' },
  ]);
  assert.deepEqual(result.map(line => line.color), ['云岩白', '深海蓝绿', '石灰米', '深墨蓝', '深墨蓝']);
  assert.deepEqual(result.map(line => line.src), ['shell-wind-chalk', 'shell-ridge-teal', 'fleece-limestone', 'puffer-ink', 'boot-ridge-ink'].map(name => `./assets/${name}.webp?v=4`));
  assert.equal(result[1].quantity, 2);
});

test('pastel and current bags merge and retain the product silhouette after refresh', () => {
  const result = normalizeCart([
    { id: 'a01', color: '薄荷绿', size: 'M', quantity: 2, src: './assets/shell-mint.webp?v=3' },
    { id: 'a01', color: '冰川蓝', size: 'M', quantity: 3 },
    { id: 'a02', color: '雾紫', size: 'L', quantity: 1 },
    { id: 'a04', color: '杏砂', size: 'XL', quantity: 1 },
    { id: 's03', color: '石灰', size: '40', quantity: 1, filter: 'tone-neutral' },
  ]);
  assert.equal(result.length, 4);
  assert.equal(result[0].quantity, 5);
  assert.match(result[0].src, /shell-wind-glacier/);
  assert.match(result[1].src, /shell-alpine-teal/);
  assert.match(result[2].src, /shell-ridge-chalk/);
  assert.match(result[3].src, /boot-trail-chalk/);
  assert.equal(result[3].filter, '');
  assert.deepEqual(normalizeCart(result), result);
});

test('checkout totals account for each line quantity and use integer minor units', () => {
  assert.equal(checkoutTotal([{ price: 1680, quantity: 2 }, { price: 228, quantity: 1 }]), 3588);
  assert.equal(checkoutTotal([{ price: .1, quantity: 1 }, { price: .2, quantity: 1 }]), .3);
  assert.equal(checkoutTotal([]), 0);
});

test('checkout reports all missing or invalid information', () => {
  const errors = validateCheckout({ recipient: ' ', phone: '123', region: '', address: '家', method: 'unknown' });
  assert.deepEqual(Object.keys(errors), ['recipient', 'phone', 'region', 'address', 'method']);
});

test('checkout accepts either supported demo payment method and formatted phone input', () => {
  for (const method of ['wechat', 'alipay']) {
    assert.deepEqual(validateCheckout({ recipient: '山行测试', phone: '138 0000 0000', region: '浙江省杭州市西湖区', address: '山行路 18 号 201 室', method }), {});
  }
});
