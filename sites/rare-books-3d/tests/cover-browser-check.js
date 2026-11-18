// Run this expression in the browser on an HTTP server rooted at the repository.
// Optional negative control: serve the original malformed bytes at /original.png
// and set window.COVER_PNG_NEGATIVE_CONTROL = '/original.png' before running.
(async () => {
  const url = '/sites/rare-books-3d/preview/cover.png';
  const image = new Image();
  image.src = url + '?decode-verification=' + Date.now();
  await image.decode();
  if (!image.complete || image.naturalWidth !== 1200 || image.naturalHeight !== 600) {
    throw new Error('Unexpected image decode result or dimensions');
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 600;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const rgba = context.getImageData(0, 0, 1200, 600).data;
  const rgb = new Uint8Array(1200 * 600 * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] !== 255) throw new Error('Unexpected transparency');
    rgb[j++] = rgba[i];
    rgb[j++] = rgba[i + 1];
    rgb[j++] = rgba[i + 2];
  }
  const digest = await crypto.subtle.digest('SHA-256', rgb);
  const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  const expected = 'ec99b39f9d4b25c22be2a54322e78928a786b046abf4db6783cb035337199902';
  if (sha256 !== expected) throw new Error('Original RGB pixels changed: ' + sha256);
  const response = await fetch(url, {cache: 'no-store'});
  if (!response.ok) throw new Error('Cover HTTP error: ' + response.status);
  const bitmap = await createImageBitmap(await response.blob());
  if (bitmap.width !== 1200 || bitmap.height !== 600) throw new Error('Bitmap dimensions');
  bitmap.close();
  let negativeControl = 'not requested';
  if (window.COVER_PNG_NEGATIVE_CONTROL) {
    // Some Chrome versions resolve HTMLImageElement.decode() on a partial,
    // corrupt image. createImageBitmap rejects the original malformed stream.
    const brokenResponse = await fetch(window.COVER_PNG_NEGATIVE_CONTROL, {cache: 'no-store'});
    if (!brokenResponse.ok) throw new Error('Negative control HTTP error: ' + brokenResponse.status);
    const brokenBytes = await brokenResponse.arrayBuffer();
    const brokenDigest = await crypto.subtle.digest('SHA-256', brokenBytes);
    const brokenSha256 = Array.from(new Uint8Array(brokenDigest), b => b.toString(16).padStart(2, '0')).join('');
    if (brokenSha256 !== '72ed3c673399c3fb859194dd93c92d042fe81737cdc0dd6f042305e3cbe74636') {
      throw new Error('Negative control is not the original malformed PNG');
    }
    let rejected = false;
    try {
      const brokenBitmap = await createImageBitmap(new Blob([brokenBytes], {type: 'image/png'}));
      brokenBitmap.close();
    } catch { rejected = true; }
    if (!rejected) throw new Error('Malformed PNG unexpectedly decoded as a bitmap');
    negativeControl = 'createImageBitmap rejected';
  }
  return {userAgent: navigator.userAgent, decode: 'passed', complete: image.complete,
    naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
    bitmap: 'passed', rgbBytes: rgb.length, rgbaBytes: rgba.length,
    opaque: true, rgbSha256: sha256, negativeControl};
})()
