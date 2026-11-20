// Evaluate on the template's HTTP page. Decode, seek and actually play the media.
(async () => {
  const imageResult = await (0, eval)(await fetch('tests/cover-browser-check.js').then(r => r.text()));
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.src = 'preview/video.mp4?check=' + Date.now();
  document.body.append(video);
  const waitFor = event => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Video ' + event + ' timed out')), 10000);
    video.addEventListener(event, () => { clearTimeout(timeout); resolve(); }, { once: true });
    video.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('Video decode failed')); }, { once: true });
  });
  try {
    await waitFor('loadeddata');
    if (video.videoWidth !== 1280 || video.videoHeight !== 720 || video.duration < 5) throw new Error('Video format mismatch');
    const canvas = document.createElement('canvas');
    canvas.width = 160; canvas.height = 90;
    const ctx = canvas.getContext('2d');
    const hashes = [];
    for (const time of [0.25, 2.5, 4.5]) {
      const seeked = waitFor('seeked'); video.currentTime = time; await seeked;
      ctx.drawImage(video, 0, 0, 160, 90);
      const pixels = ctx.getImageData(0, 0, 160, 90).data;
      hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)), b => b.toString(16).padStart(2, '0')).join(''));
    }
    if (new Set(hashes).size < 2) throw new Error('Preview has no changing frames');
    video.currentTime = 0;
    await video.play();
    await new Promise(resolve => setTimeout(resolve, 500));
    if (video.paused || video.currentTime <= 0) throw new Error('Playback did not advance');
    return { image: imageResult, video: { width: video.videoWidth, height: video.videoHeight, duration: video.duration, playback: 'passed', frameHashes: hashes } };
  } finally { video.pause(); video.remove(); }
})()
