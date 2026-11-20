import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { assetPath } from "../lib/runtime.js";

function CoverArtwork({ portrait, onPortraitError, onEnter, entryRef, decorative = false }) {
  const Entry = decorative ? "span" : "button";
  return (
    <>
      <header className="cover-header">
        <span className="cover-brand">女神衣橱</span>
        <span className="cover-studio-label">你的私人搭配工作室</span>
      </header>

      <h1 className="cover-masthead" id={decorative ? undefined : "cover-title"}>
        MUSE<span className="sr-only"> · 女神衣橱</span>
      </h1>

      <div className={`cover-portrait cover-portrait--${portrait}`}>
        {portrait !== "unavailable" && (
          <img
            src={assetPath(
              portrait === "cutout"
                ? "images/model.webp"
                : "images/model-alternate.jpg",
            )}
            alt="身穿米色皮衣与长裤的时装人物"
            width={portrait === "cutout" ? 563 : 1200}
            height={portrait === "cutout" ? 1690 : 1803}
            fetchPriority="high"
            onError={onPortraitError}
          />
        )}
      </div>

      <div className="cover-invitation">
        <p className="cover-headline">
          把每一天，<br />穿成喜欢的模样。
        </p>
        <p className="cover-description">从心情出发，发现属于你的穿搭灵感。</p>
        <Entry
          ref={decorative ? undefined : entryRef}
          className="button cover-enter"
          onClick={decorative ? undefined : onEnter}
        >
          <span>{decorative ? "正在开启…" : "开启我的衣橱"}</span>
          <Icon name="arrow-up-right" size={20} />
        </Entry>
      </div>

      <div className="cover-signature" aria-hidden="true">
        <span>Your style.</span>
        <span>Your muse.</span>
      </div>

      <footer className="cover-footer">
        <span>A WARDROBE THAT FEELS LIKE YOU.</span>
        <span>每一种风格，都是你。</span>
      </footer>
      <span className="cover-door-seam" aria-hidden="true" />
      <span className="cover-door-handles" aria-hidden="true" />
      {portrait === "unavailable" && (
        <p className="cover-image-notice" role="status">
          人物图片暂时无法显示，你仍可进入衣橱。
        </p>
      )}
    </>
  );
}

export default function OpeningCover({ onEnter, entryRef, opening = false, onOpened }) {
  const [portrait, setPortrait] = useState("cutout");
  const shell = useRef(null);

  useEffect(() => {
    if (!opening) return;
    const root = shell.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let firstFrame = 0;
    let secondFrame = 0;
    let settled = false;
    let animations = [];
    const finish = () => {
      if (settled) return;
      settled = true;
      onOpened();
    };
    const skip = (event) => {
      if (event.key === "Escape") finish();
    };
    const onMotion = () => { if (motion.matches) finish(); };
    const onVisibility = () => { if (document.hidden) finish(); };

    root.focus({ preventScroll: true });
    // Let the underlying workspace mount and paint before revealing it.
    firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        if (settled) return;
        const doors = [...root.querySelectorAll(".cover-door")];
        if (motion.matches || !doors.every((door) => door.animate)) {
          finish();
          return;
        }
        const style = getComputedStyle(root);
        // Vite can minify `900ms` to `.9s`; WAAPI always expects milliseconds.
        const time = style.getPropertyValue("--duration-door").trim();
        const duration = parseFloat(time) * (time.endsWith("ms") ? 1 : 1000);
        const easing = style.getPropertyValue("--ease-door").trim();
        animations = doors.map((door) => door.animate(
          [
            { transform: "translateX(0) rotateY(0deg)" },
            { transform: getComputedStyle(door).getPropertyValue("--door-open-transform").trim() },
          ],
          { duration, easing, fill: "forwards" },
        ));
        Promise.all(animations.map((animation) => animation.finished)).then(finish).catch(() => {});
      });
    });
    window.addEventListener("keydown", skip);
    window.addEventListener("resize", finish);
    motion.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      settled = true;
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      animations.forEach((animation) => animation.cancel());
      window.removeEventListener("keydown", skip);
      window.removeEventListener("resize", finish);
      motion.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [opening, onOpened]);

  const artwork = {
    portrait,
    onPortraitError: () => setPortrait(portrait === "cutout" ? "photo" : "unavailable"),
    onEnter,
    entryRef,
  };

  return (
    <div
      ref={shell}
      className="cover-shell"
      data-opening={opening || undefined}
      role={opening ? "region" : undefined}
      tabIndex={opening ? -1 : undefined}
      aria-label={opening ? "正在打开衣橱" : undefined}
    >
      <main className="opening-cover" aria-labelledby="cover-title" inert={opening}>
        <CoverArtwork {...artwork} />
      </main>
      {opening && (
        <>
          <div className="cover-doors" aria-hidden="true" inert>
            {["left", "right"].map((side) => (
              <div className={`cover-door cover-door--${side}`} key={side}>
                <div className="opening-cover cover-door-art">
                  <CoverArtwork {...artwork} decorative />
                </div>
              </div>
            ))}
          </div>
          <p className="sr-only" role="status">正在打开衣橱…</p>
        </>
      )}
    </div>
  );
}
