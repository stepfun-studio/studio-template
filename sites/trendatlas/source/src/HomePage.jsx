import React from 'react';
import { ArrowUpRight, Waves } from 'lucide-react';
import { assetUrl } from './assets.js';
import './home.css';

export function BrandMark() {
  return <><span className="brand-symbol"><Waves size={25} strokeWidth={2} aria-hidden="true" /></span><span><b>观潮<span className="brand-period">.</span></b><small>TrendAtlas</small></span></>;
}

export function HomePage({ onEnter, titleRef }) {
  const enter = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onEnter();
  };
  return <div className="landing">
    <a className="skip-link" href="#home-content" onClick={event => { event.preventDefault(); titleRef.current?.focus(); }}>跳转到主要内容</a>
    <header className="landing-header">
      <div className="landing-wordmark"><Waves size={27} strokeWidth={1.6} aria-hidden="true" /><span>观潮<span className="landing-wordmark-en">TrendAtlas</span></span></div>
      <p className="landing-product">欧美新品研究工作台</p>
      <span className="landing-market">United States <span aria-hidden="true">/</span> Europe</span>
    </header>
    <main className="landing-main" id="home-content">
      <div className="landing-title-row">
        <h1 ref={titleRef} tabIndex={-1}><span>看见</span><span>下一季</span></h1>
      </div>
      <div className="landing-intro-row">
        <p className="landing-annotation" lang="en">A sense of what’s next.</p>
        <a className="landing-enter" href="#overview" onClick={enter}><span>进入研究工作台<small lang="en">Enter the workspace</small></span><span className="landing-enter-arrow"><ArrowUpRight size={25} strokeWidth={1.5} aria-hidden="true" /></span></a>
      </div>
      <figure className="landing-spread">
        <div className="landing-photo"><img src={assetUrl('images/interior.jpg')} alt="日光下的家居空间，浅木桌面、棕色皮革与米白织物形成材质对照" width="1400" height="1050" fetchPriority="high" /></div>
        <figcaption><span>生活方式，是产品的起点。</span><span>家居风格参考 · 非市场证据</span></figcaption>
      </figure>
      <div className="landing-bottom-row">
        <p className="landing-description">观察欧美生活方式的变化，把社媒线索与零售观察，<br className="landing-desktop-break" />转成节日装饰和家居新品。</p>
        <p className="landing-method">观察信号<span aria-hidden="true">↗</span>拆解产品<span aria-hidden="true">↗</span>排进企划</p>
      </div>
    </main>
    <footer className="landing-footer">
      <span>为下一季，早一步。</span><p>演示数据 · 非实时采集</p>
    </footer>
  </div>;
}
