// Page controller: bilingual copy, the Work carousel, navigation state, and the
// bridge to the fixed WebGL stage in ./scene/stage.mjs. Without WebGL the page
// stays a readable document and this file still drives copy and the carousel.
(() => {
  const REPO = 'https://github.com/RedHeartSecretMan';
  const RESUME = 'https://me.redheartsecretman.top/';

  const projects = {
    en: [
      { number: '01', type: 'LLM inference', title: 'vllm-oxide', tags: ['Rust', 'CUDA', 'KV Cache'], description: 'An open-source LLM inference engine built with Rust, Candle and custom CUDA kernels, supporting continuous batching and KV caching.' },
      { number: '02', type: 'Agent workflows', title: 'dag-skill', tags: ['Agents', 'Git', 'Python'], description: 'Coordinates approved ticket dependency graphs in Git projects, guiding agents through implementation, validation and integration.' },
      { number: '03', type: 'Data research', title: 'a-share-research-skill', tags: ['Python', 'Data', 'Research'], description: 'A deterministic CLI for A-share research that preserves security identity, observation time, sources and calculation provenance.' },
      { number: '04', type: 'Media tools', title: 'any-translate', tags: ['AngelScript', 'LLM', 'Subtitles'], description: 'A real-time subtitle translation plugin for PotPlayer, connecting to LLM and custom JSON translation APIs.' },
    ],
    zh: [
      { number: '01', type: '\u5927\u6a21\u578b\u63a8\u7406', title: 'vllm-oxide', tags: ['Rust', 'CUDA', 'KV Cache'], description: '\u57fa\u4e8e Rust\u3001Candle \u4e0e\u81ea\u5b9a\u4e49 CUDA \u7b97\u5b50\u7684\u5f00\u6e90\u5927\u6a21\u578b\u63a8\u7406\u5f15\u64ce\uff0c\u652f\u6301\u8fde\u7eed\u6279\u5904\u7406\u548c KV Cache\u3002' },
      { number: '02', type: 'AGENT \u534f\u4f5c', title: 'dag-skill', tags: ['Agents', 'Git', 'Python'], description: '\u5728 Git \u9879\u76ee\u4e2d\u534f\u8c03\u5df2\u6279\u51c6\u7684 Ticket \u4f9d\u8d56\u56fe\uff0c\u7ec4\u7ec7 Agent \u5b8c\u6210\u5b9e\u73b0\u3001\u9a8c\u8bc1\u4e0e\u96c6\u6210\u3002' },
      { number: '03', type: '\u6570\u636e\u7814\u7a76', title: 'a-share-research-skill', tags: ['Python', 'Data', 'Research'], description: '\u901a\u8fc7\u786e\u5b9a\u6027 CLI \u7ec4\u7ec7 A \u80a1\u7814\u7a76\uff0c\u4fdd\u7559\u8bc1\u5238\u8eab\u4efd\u3001\u89c2\u6d4b\u65f6\u70b9\u3001\u6570\u636e\u6765\u6e90\u4e0e\u8ba1\u7b97\u8c31\u7cfb\u3002' },
      { number: '04', type: '\u97f3\u89c6\u9891\u5de5\u5177', title: 'any-translate', tags: ['AngelScript', 'LLM', 'Subtitles'], description: 'PotPlayer \u5b9e\u65f6\u5b57\u5e55\u7ffb\u8bd1\u63d2\u4ef6\uff0c\u53ef\u63a5\u5165\u591a\u79cd LLM \u548c\u81ea\u5b9a\u4e49 JSON \u7ffb\u8bd1\u63a5\u53e3\u3002' },
    ],
  };
  for (const list of Object.values(projects)) {
    for (const project of list) project.href = `${REPO}/${project.title}`;
  }

  const translations = {
    en: {
      skip: 'Skip to content',
      nav: { home: 'Home', work: 'Work', about: 'About', contact: 'Contact' },
      resume: 'R\u00e9sum\u00e9',
      hero: { title: 'Make<br><em>intelligence</em><br>usable<span class="period">.</span>', note: 'Scroll to inspect my work', lines: ['Make', 'intelligence', 'usable.'] },
      work: { kicker: 'WORK', description: 'A selection of open-source projects spanning model inference, agent workflows, data research and developer tools.', hint: 'Drag or use the arrow keys', link: 'View project' },
      about: {
        kicker: 'ABOUT',
        title: 'Making digital work<br><em>more inspectable.</em>',
        p1: 'I work between models, infrastructure and their users, making complex AI systems runnable, explainable and ready for the next iteration.',
        p2: 'Over the past year at Iluvatar, I have worked on model application testing across vLLM, CUDA, model runtimes and heterogeneous accelerators, from deployment and compatibility to correctness and performance regression.',
        p3: 'Before that, I helped productize intelligent transportation systems and traffic VLMs, and earlier researched scattering imaging and aberration compensation, contributing to eight papers.',
        p4: `I like turning an unclear problem into clear What, Why and How, then putting the answer into code, tests and documentation. Read my <a href="${RESUME}" target="_blank" rel="noopener noreferrer">full r\u00e9sum\u00e9</a> to learn more.`,
      },
      contact: {
        kicker: 'CONTACT',
        title: 'Have a problem<br><em>worth solving?</em>',
        description: 'If you are building an AI product, inference platform or developer tool, let\u2019s talk.',
        emailLabel: 'General enquiries', resumeLabel: 'R\u00e9sum\u00e9', socialLabel: 'Social', locationLabel: 'Based in', location: 'Shanghai, China',
      },
      footer: { top: 'Back to top' },
      langLabel: '\u4e2d\u6587',
      title: 'Wang Hao \u2014 AI Application Test Engineer',
      description: 'Wang Hao \u2014 model application testing, inference systems, vision algorithms and reproducible AI tools.',
    },
    zh: {
      skip: '\u8df3\u8f6c\u5230\u6b63\u6587',
      nav: { home: '\u9996\u9875', work: '\u9879\u76ee', about: '\u5173\u4e8e', contact: '\u8054\u7cfb' },
      resume: '\u7b80\u5386',
      hero: { title: '\u8ba9<br><em>\u667a\u80fd</em><br>\u771f\u6b63\u53ef\u7528<span class="period">\u3002</span>', note: '\u5411\u4e0b\u6d4f\u89c8\u9879\u76ee', lines: ['\u8ba9', '\u667a\u80fd', '\u771f\u6b63\u53ef\u7528\u3002'] },
      work: { kicker: '\u9879\u76ee', description: '\u7cbe\u9009\u5f00\u6e90\u9879\u76ee\uff0c\u6db5\u76d6\u6a21\u578b\u63a8\u7406\u3001Agent \u534f\u4f5c\u3001\u6570\u636e\u7814\u7a76\u4e0e\u5f00\u53d1\u8005\u5de5\u5177\u3002', hint: '\u62d6\u52a8\u6216\u4f7f\u7528\u65b9\u5411\u952e\u5207\u6362', link: '\u67e5\u770b\u9879\u76ee' },
      about: {
        kicker: '\u5173\u4e8e',
        title: '\u8ba9\u6570\u5b57\u5de5\u4f5c<br><em>\u66f4\u6613\u7406\u89e3\u3002</em>',
        p1: '\u6211\u5728\u6a21\u578b\u3001\u57fa\u7840\u8bbe\u65bd\u548c\u4f7f\u7528\u8005\u4e4b\u95f4\u5de5\u4f5c\uff0c\u8ba9\u590d\u6742\u7684 AI \u7cfb\u7edf\u80fd\u88ab\u8fd0\u884c\u3001\u88ab\u89e3\u91ca\uff0c\u4e5f\u80fd\u5728\u4e0b\u4e00\u6b21\u8fed\u4ee3\u4e2d\u88ab\u91cd\u65b0\u9a8c\u8bc1\u3002',
        p2: '\u8fc7\u53bb\u4e00\u5e74\uff0c\u6211\u5728\u5929\u6570\u667a\u82af\u4ece\u4e8b\u6a21\u578b\u5e94\u7528\u6d4b\u8bd5\u5f00\u53d1\uff0c\u5173\u6ce8 vLLM\u3001CUDA\u3001\u6a21\u578b\u8fd0\u884c\u65f6\u548c\u5f02\u6784\u52a0\u901f\u73af\u5883\uff0c\u4ece\u90e8\u7f72\u3001\u517c\u5bb9\u6027\u4e00\u8def\u8986\u76d6\u5230\u6b63\u786e\u6027\u548c\u6027\u80fd\u56de\u5f52\u3002',
        p3: '\u6b64\u524d\uff0c\u6211\u53c2\u4e0e\u667a\u6167\u4ea4\u901a\u7cfb\u7edf\u548c\u4ea4\u901a\u5782\u57df\u89c6\u89c9\u8bed\u8a00\u6a21\u578b\u7684\u4ea7\u54c1\u5316\uff1b\u66f4\u65e9\u5728\u5149\u5b50\u82af\u7247\u7814\u7a76\u9662\u7814\u7a76\u6563\u5c04\u6210\u50cf\u4e0e\u50cf\u5dee\u8865\u507f\uff0c\u53c2\u4e0e\u53d1\u8868 8 \u7bc7\u8bba\u6587\u3002',
        p4: `\u6211\u559c\u6b22\u628a\u4e00\u4e2a\u6a21\u7cca\u7684\u95ee\u9898\u62c6\u6210\u6e05\u6670\u7684 What\u3001Why \u548c How\uff0c\u518d\u628a\u7b54\u6848\u5199\u8fdb\u4ee3\u7801\u3001\u6d4b\u8bd5\u548c\u6587\u6863\u91cc\u3002\u6b22\u8fce\u67e5\u770b\u6211\u7684<a href="${RESUME}" target="_blank" rel="noopener noreferrer">\u5b8c\u6574\u7b80\u5386</a>\u3002`,
      },
      contact: {
        kicker: '\u8054\u7cfb',
        title: '\u6709\u503c\u5f97<br><em>\u89e3\u51b3\u7684\u95ee\u9898\uff1f</em>',
        description: '\u5982\u679c\u4f60\u6b63\u5728\u6784\u5efa AI \u4ea7\u54c1\u3001\u63a8\u7406\u5e73\u53f0\u6216\u5f00\u53d1\u8005\u5de5\u5177\uff0c\u6b22\u8fce\u548c\u6211\u804a\u804a\u3002',
        emailLabel: '\u90ae\u4ef6', resumeLabel: '\u7b80\u5386', socialLabel: '\u793e\u4ea4', locationLabel: '\u6240\u5728\u57ce\u5e02', location: '\u4e2d\u56fd\uff0c\u4e0a\u6d77',
      },
      footer: { top: '\u56de\u5230\u9876\u90e8' },
      langLabel: 'EN',
      title: '\u738b\u660a \u2014 AI \u5e94\u7528\u6d4b\u8bd5\u5de5\u7a0b\u5e08',
      description: '\u738b\u660a\u7684\u4e2a\u4eba\u4e3b\u9875\uff1a\u6a21\u578b\u5e94\u7528\u6d4b\u8bd5\u5f00\u53d1\u3001\u63a8\u7406\u7cfb\u7edf\u3001\u89c6\u89c9\u7b97\u6cd5\u4e0e\u53ef\u590d\u73b0\u7684 AI \u5de5\u5177\u3002',
    },
  };

  const pick = (table, path) => path.split('.').reduce((value, key) => (value == null ? value : value[key]), table);
  const query = (selector) => (typeof document.querySelector === 'function' ? document.querySelector(selector) : null);
  const queryAll = (selector) => (typeof document.querySelectorAll === 'function' ? [...document.querySelectorAll(selector)] : []);
  const emit = (name) => {
    if (typeof window.dispatchEvent !== 'function') return;
    window.dispatchEvent(typeof Event === 'function' ? new Event(name) : { type: name });
  };

  const reduceMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const carousel = query('[data-carousel]');
  const dotsHost = query('[data-dots]');
  const stageCanvas = typeof document.getElementById === 'function' ? document.getElementById('stage-canvas') : null;
  const body = document.body;

  let language = (() => {
    try { return localStorage.getItem('landing-language') === 'en' ? 'en' : 'zh'; } catch { return 'zh'; }
  })();
  let current = 0;
  let turns = 0;
  let stage = null;

  const list = () => projects[language];
  const copy = () => translations[language];

  const year = query('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  // --- Work carousel -----------------------------------------------------
  const dots = [];
  if (dotsHost && typeof document.createElement === 'function') {
    list().forEach((project, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('role', 'tab');
      dot.addEventListener('click', () => select(index));
      dotsHost.appendChild(dot);
      dots.push(dot);
    });
  }

  const renderProject = () => {
    const project = list()[current];
    const text = copy();
    const set = (selector, value) => {
      const node = query(selector);
      if (node) node.textContent = value;
    };
    set('[data-project-title]', project.title);
    set('[data-project-type]', project.type);
    set('[data-project-description]', project.description);
    const tags = query('[data-project-tags]');
    if (tags) tags.innerHTML = project.tags.map((tag) => `<span>${tag}</span>`).join('');
    const link = query('[data-project-link]');
    if (link) {
      link.href = project.href;
      link.textContent = text.work.link;
      link.setAttribute('aria-label', `${text.work.link}: ${project.title}`);
    }
    dots.forEach((dot, index) => {
      dot.setAttribute('aria-selected', String(index === current));
      dot.setAttribute('aria-label', list()[index].title);
    });
    if (carousel) carousel.dataset.index = String(current);
    stage?.setProject(current, { wrapped: turns });
    emit('landing-project-change');
  };

  function select(index) {
    const count = list().length;
    const next = ((index % count) + count) % count;
    if (next === current) return;
    current = next;
    renderProject();
  }

  const move = (step) => {
    const count = list().length;
    const next = current + step;
    // Track whole turns so the film strip keeps spinning the way the user dragged.
    turns += Math.floor(next / count) - Math.floor(current / count);
    if (next < 0) turns -= 1;
    else if (next >= count) turns += 1;
    current = ((next % count) + count) % count;
    renderProject();
  };

  if (carousel) {
    carousel.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
    });

    let lastWheel = 0;
    carousel.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaX) < 12 || Math.abs(event.deltaX) < Math.abs(event.deltaY)) return;
      const now = performance.now();
      if (now - lastWheel < 320) return;
      event.preventDefault();
      lastWheel = now;
      move(event.deltaX > 0 ? 1 : -1);
    }, { passive: false });

    let drag = null;
    const span = () => (carousel.clientWidth || 900) * 0.42;
    carousel.addEventListener('pointerdown', (event) => {
      if (event.target.closest('a, button')) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, axis: null, offset: 0 };
      carousel.classList.add('is-dragging');
      carousel.setPointerCapture?.(event.pointerId);
    });
    carousel.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (drag.axis !== 'x') return;
      event.preventDefault();
      drag.offset = dx;
      stage?.setDrag(-dx / span());
    });
    const finishDrag = (event) => {
      if (!drag || (event && event.pointerId !== drag.pointerId)) return;
      const { offset, axis } = drag;
      drag = null;
      carousel.classList.remove('is-dragging');
      stage?.setDrag(0);
      if (axis === 'x' && Math.abs(offset) > 42) move(offset < 0 ? 1 : -1);
    };
    carousel.addEventListener('pointerup', finishDrag);
    carousel.addEventListener('pointercancel', finishDrag);
    carousel.addEventListener('lostpointercapture', () => finishDrag());
  }

  // --- Language ----------------------------------------------------------
  const applyLanguage = (next, persist = true) => {
    language = next === 'en' ? 'en' : 'zh';
    const text = copy();
    if (document.documentElement) document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    if (body) body.dataset.language = language;
    document.title = text.title;
    query('meta[name="description"]')?.setAttribute('content', text.description);
    for (const node of queryAll('[data-copy]')) {
      const value = pick(text, node.dataset.copy);
      if (typeof value === 'string') node.textContent = value;
    }
    for (const node of queryAll('[data-copy-html]')) {
      const value = pick(text, node.dataset.copyHtml);
      if (typeof value === 'string') node.innerHTML = value;
    }
    const toggle = query('[data-lang-toggle]');
    if (toggle) {
      toggle.textContent = text.langLabel;
      toggle.setAttribute('aria-label', language === 'zh' ? 'Switch to English' : '\u5207\u6362\u4e2d\u6587');
    }
    if (persist) {
      try { localStorage.setItem('landing-language', language); } catch { /* storage is optional */ }
    }
    renderProject();
    stage?.setContent({ projects: list(), language, hero: heroSpec() });
    emit('landing-language-change');
  };

  // Latin serif tolerates tighter leading than full-width CJK glyphs.
  const heroSpec = () => ({
    lines: copy().hero.lines.map((line, index) => ({ text: line, accent: index === 1 })),
    size: language === 'zh' ? 215 : 200,
    leading: language === 'zh' ? 1.08 : 0.92,
  });

  query('[data-lang-toggle]')?.addEventListener('click', () => applyLanguage(language === 'zh' ? 'en' : 'zh'));

  // --- Scroll ------------------------------------------------------------
  const sections = queryAll('main section[id]');
  const navLinks = queryAll('[data-nav]');
  let targetScroll = 0;

  const onScroll = () => {
    const viewport = window.innerHeight || 1;
    targetScroll = window.scrollY || 0;
    const dolly = Math.min(1, targetScroll / viewport);
    document.documentElement?.style.setProperty('--dolly', dolly.toFixed(3));
    stage?.setScroll(dolly);
    const about = typeof document.getElementById === 'function' ? document.getElementById('about') : null;
    if (!about) return;
    const top = about.getBoundingClientRect().top;
    // The header sits on cream once the paper pages reach it.
    body?.classList.toggle('on-paper', top <= 72);
    if (!stage) return;
    const cover = Math.min(1, Math.max(0, top / (viewport * 0.45)));
    document.documentElement?.style.setProperty('--cover', cover.toFixed(3));
    stage.setFade(cover);
    stage.setActive(top > 0);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('pointermove', (event) => {
    if (reduceMotion) return;
    stage?.setPointer((event.clientX / (window.innerWidth || 1)) * 2 - 1, (event.clientY / (window.innerHeight || 1)) * 2 - 1);
  }, { passive: true });

  if (typeof IntersectionObserver !== 'undefined' && sections.length) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of navLinks) link.classList.toggle('active', link.dataset.nav === entry.target.id);
      }
    }, { rootMargin: '-35% 0px -55% 0px' });
    for (const section of sections) observer.observe(section);
  }

  // --- Stage -------------------------------------------------------------
  const startStage = async () => {
    if (!stageCanvas) return;
    try {
      const { createStage } = await import('./scene/stage.mjs?v=crt-stage-1');
      stage = await createStage({ canvas: stageCanvas, reduceMotion });
      body.classList.add('webgl-ready');
      if (stage.booting) {
        body.classList.add('booting');
        setTimeout(() => body.classList.remove('booting'), 2600);
      }
      stage.setContent({ projects: list(), language, hero: heroSpec() });
      stage.setProject(current, { wrapped: turns });
      onScroll();
    } catch (error) {
      console.warn('WebGL stage unavailable; using the document fallback:', error);
      body?.classList.remove('webgl-ready', 'booting');
      stageCanvas.classList?.add('stage-fallback');
    }
  };

  applyLanguage(language, false);
  startStage();
})();
