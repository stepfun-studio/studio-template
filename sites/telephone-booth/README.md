# 电话亭 / telephone-booth

一座藏在银杏树下的红色微缩电话亭，配有分层花草、踏步石与短木凳。观众可切换昼夜和晴雨雪天气，推门进亭、摘下听筒并连续拨号，第 11 位触发接通结局。

A tiny red phone booth hidden under a ginkgo tree, featuring layered plants, stepping stones, and a short wooden bench. Visitors can switch between day and night, as well as sunny, rainy, or snowy weather. You can push the door open, pick up the receiver, and dial repeatedly—the 11th call triggers the connected ending.

## Files

- `index.html` — self-contained offline build; open directly in a modern browser.
- `src/index.html` — editable source with the original module structure and CDN import map.
- `preview/cover.png` — gallery cover.
- `preview/video.mp4` — silent 16:9 preview video.

## Run the editable source

The editable source loads Three.js `0.170.0` and addons from a CDN, so it needs an internet connection and a local HTTP server:

```bash
cd sites/telephone-booth
python3 -m http.server 8080
```

Then open `http://localhost:8080/src/`.

## Controls

- Drag to orbit; scroll or pinch to zoom.
- Use the top-right controls to switch lighting and weather.
- Click the booth to enter.
- Click the receiver to pick it up or put it back.
- Dial 11 digits to trigger the connected ending.
