"""Build the portable offline H5. Only the Python standard library is required."""
import re
import base64
import sys
from pathlib import Path

source = Path(__file__).resolve().parent
destination = Path(sys.argv[1]) if len(sys.argv) > 1 else source / "index.html"
destination.parent.mkdir(parents=True, exist_ok=True)


def read(name):
    return (source / name).read_text(encoding="utf-8-sig")


library = read("vendor/three.module.js")
export = re.search(r"^export\s*\{([^}]+)\};?\s*$", library, re.M)
if not export:
    raise RuntimeError("Expected the bundled r170 module's export block")
entries = []
for item in export.group(1).split(","):
    names = item.strip().split(" as ")
    entries.append(names[0] if len(names) == 1 else f"{names[1]}:{names[0]}")
library = library[:export.start()] + "return {" + ",".join(entries) + "};"
modules = "\n".join(read(file) for file in ["ivy.js", "lane.js", "world.js", "pigment.js", "light.js", "sky.js", "splat-samples.js", "edge-flight.js", "relief.js", "splats.js", "burst.js", "view.js", "street.js", "visit.js", "app.js"])
painting=base64.b64encode((source/"starry-night.webp").read_bytes()).decode("ascii")
modules=modules.replace("__STARRY_PAINT_DATA__", "data:image/webp;base64,"+painting)
boot = """
requestAnimationFrame(() => setTimeout(async () => {
  try { await mountPainting(THREE); }
  catch (error) {
    console.error(error);
    document.getElementById("loadingText").textContent = /webgl|context/i.test(error.message)
      ? "Enable hardware acceleration in a browser with WebGL 2, then refresh."
      : "The painting could not load. Refresh to try again.";
  }
}, 0));
"""
script = "/*\n" + read("vendor/THREE-LICENSE.txt") + "\n*/\nconst THREE=(()=>{\n" + library + "\n})();\n" + modules + boot
script = re.sub(r"</script", r"<\\/script", script, flags=re.I)
html = read("page.html").replace("/*INLINE:style*/", read("style.css")).replace("/*INLINE:app*/", script)
destination.write_text(html, encoding="utf-8")
print(f"{destination.name} ({destination.stat().st_size:,} bytes)")
