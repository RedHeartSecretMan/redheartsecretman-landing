// Page controller: bilingual copy, smooth inertial scrolling, 60fps physically
// synchronized kinetic Work titles & gliding dot ring, interactive Macintosh
// CRT reel switching, editorial reveals, and WebGL stage bridge.
(() => {
  // Ordinary visits land cleanly at Home (y = 0) even if a stale #work hash is
  // present. A #footer deep link from the license page lands at the footer instead.
  if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  const initialHash = (typeof window !== 'undefined' && window.location?.hash) || '';
  const startAtFooter = initialHash === '#footer';
  if (startAtFooter) {
    // Render the footer landing in its final layout immediately; no boot veil or entrance motion.
    document.documentElement?.classList?.add('landing-footer');
    document.documentElement?.classList?.remove('is-booting');
    document.body?.classList?.add('webgl-ready');
    document.body?.classList?.remove('booting');
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    if (initialHash && initialHash !== '#home' && !startAtFooter) {
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch { /* ignore */ }
    }
    if (!startAtFooter) window.scrollTo(0, 0);
    window.addEventListener?.('pageshow', (event) => {
      if (!event.persisted && !startAtFooter) window.scrollTo(0, 0);
    });
  }

  const REPO = 'https://github.com/RedHeartSecretMan';
  const SCHOLAR_PAPER = (id) => `https://scholar.google.com/citations?view_op=view_citation&hl=zh-CN&user=DSZT_oUAAAAJ&citation_for_view=DSZT_oUAAAAJ:${id}`;
  const PAPER_SPT = SCHOLAR_PAPER('9yKSN-GCB0IC');
  const PAPER_PRDCNN = SCHOLAR_PAPER('d1gkVwhDpl0C');

  const projects = {
    en: [
      { number: '01', kind: 'repo', type: 'LLM inference', title: 'vllm-oxide', tags: ['Rust', 'CUDA', 'KV Cache'], description: 'An open-source LLM inference engine built with Rust, Candle and custom CUDA kernels, supporting continuous batching and paged KV caching.' },
      { number: '02', kind: 'repo', type: 'Cluster serving', title: 'vllm-dsf-rearguard', tags: ['Python', 'vLLM', '8x A100'], description: 'Pinned DeepSeek-V4.1-Flash adaptation and evidence-based serving benchmarks on 8x A100 SXM4 80GB with guarded launch and weight verification.' },
      { number: '03', kind: 'repo', type: 'Agent workflows', title: 'dag-skill', tags: ['Agents', 'Git', 'Python'], description: 'Coordinates approved Spec-and-Ticket dependency graphs in Git repositories with isolated execution agents, evidence-aware review and bounded rework.' },
      { number: '04', kind: 'repo', type: 'Agent harness', title: 'dsh-plugins', tags: ['JavaScript', 'Cordis', 'Bundles'], description: 'Self-contained DeepSeek Harness plugin catalog shipping session-title-template and capability-aware session-video-intake bundles with zero shared runtime.' },
      { number: '05', kind: 'repo', type: 'Agent config', title: 'agent-recipes', tags: ['Skills', 'MCP', 'Dotfiles'], description: 'Unified personal configuration linking global AGENTS.md rules, commit-pinned Skills and MCP manifests across Codex, Claude, DSH and Cursor.' },
      { number: '06', kind: 'repo', type: 'Data research', title: 'a-share-research-skill', tags: ['Python', 'Data', 'Research'], description: 'An evidence-first deterministic CLI for A-share research preserving security identity, as-of date, audited sources and reproducible valuation lineage.' },
      { number: '07', kind: 'repo', type: 'Network routing', title: 'clash-pooling', tags: ['Python', 'Mihomo', 'Proxy'], description: 'Automatically partitions Clash / Mihomo nodes into verified regional pools via live exit-IP probes, deterministic manifests and url-test failover.' },
      { number: '08', kind: 'repo', type: 'Media tools', title: 'any-translate', tags: ['AngelScript', 'LLM', 'Subtitles'], description: 'A single-file PotPlayer real-time subtitle translation plugin connecting seamlessly to any LLM or custom JSON translation API.' },
      { number: '09', kind: 'paper', type: 'Computational optics', title: 'Speckle-Transformer', href: PAPER_SPT, tags: ['Opto-Electronic Adv.', 'Scattering', 'Transformer'], description: 'High-performance non-local generic face reconstruction through scattering media using the lightweight Speckle-Transformer (SpT) UNet (Opto-Electronic Advances, 2023).' },
      { number: '10', kind: 'paper', type: 'Adaptive optics', title: 'Aberration-PRDCNN', href: PAPER_PRDCNN, tags: ['J. Microscopy', 'Zernike', 'Self-Attention'], description: 'High-accuracy direct optical aberration determination and phase retrieval using self-attention-armed deep convolutional neural networks (Journal of Microscopy, 2022).' },
    ],
    zh: [
      { number: '01', kind: 'repo', type: '\u5927\u6a21\u578b\u63a8\u7406', title: 'vllm-oxide', tags: ['Rust', 'CUDA', 'KV Cache'], description: '\u57fa\u4e8e Rust\u3001Candle \u4e0e\u81ea\u5b9a\u4e49 CUDA \u7b97\u5b50\u7684\u5f00\u6e90\u5927\u6a21\u578b\u63a8\u7406\u5f15\u64ce\uff0c\u652f\u6301\u8fde\u7eed\u6279\u5904\u7406\u548c\u5206\u9875 KV Cache\u3002' },
      { number: '02', kind: 'repo', type: '\u96c6\u7fa4\u63a8\u7406\u9002\u914d', title: 'vllm-dsf-rearguard', tags: ['Python', 'vLLM', '8x A100'], description: '\u9762\u5411 8\u00d7 A100 SXM4 80GB \u7684 DeepSeek-V4.1-Flash \u9002\u914d\u5c42\u4e0e\u53ef\u590d\u73b0\u6027\u80fd\u5b9e\u9a8c\uff0c\u8986\u76d6\u6743\u91cd\u6821\u9a8c\u3001\u955c\u50cf\u6784\u5efa\u4e0e\u5b88\u62a4\u542f\u52a8\u3002' },
      { number: '03', kind: 'repo', type: 'Agent \u534f\u4f5c', title: 'dag-skill', tags: ['Agents', 'Git', 'Python'], description: '\u5728 Git \u9879\u76ee\u4e2d\u534f\u8c03\u5df2\u6279\u51c6\u7684 Spec \u4e0e Ticket \u4f9d\u8d56\u56fe\uff0c\u7ec4\u7ec7\u72ec\u7acb Agent \u5b8c\u6210\u5b9e\u73b0\u3001\u8bc1\u636e\u5ba1\u67e5\u4e0e\u6709\u754c\u8fd4\u5de5\u3002' },
      { number: '04', kind: 'repo', type: '\u63d2\u4ef6\u751f\u6001', title: 'dsh-plugins', tags: ['JavaScript', 'Cordis', 'Bundles'], description: 'DeepSeek Harness \u81ea\u5305\u542b\u63d2\u4ef6\u76ee\u5f55\uff0c\u5305\u542b session-title-template \u4f1a\u8bdd\u6807\u9898\u6a21\u677f\u4e0e session-video-intake \u89c6\u9891\u8f93\u5165\u9002\u914d\u63d2\u4ef6\uff0c\u72ec\u7acb\u5b89\u88c5\u4e14\u96f6\u5171\u4eab\u8fd0\u884c\u65f6\u3002' },
      { number: '05', kind: 'repo', type: 'Agent \u914d\u7f6e\u98df\u8c31', title: 'agent-recipes', tags: ['Skills', 'MCP', 'Dotfiles'], description: '\u8de8 Codex\u3001Claude\u3001DSH \u4e0e Cursor \u7684\u4e2a\u4eba Agent \u89c4\u5219\u3001\u7248\u672c\u9501\u5b9a Skills \u4e0e MCP \u58f0\u660e\u540c\u6b65\u5de5\u5177\u96c6\u3002' },
      { number: '06', kind: 'repo', type: '\u6570\u636e\u7814\u7a76', title: 'a-share-research-skill', tags: ['Python', 'Data', 'Research'], description: '\u901a\u8fc7\u786e\u5b9a\u6027 Python CLI \u7ec4\u7ec7\u8bc1\u636e\u4f18\u5148\u7684 A \u80a1\u7814\u7a76\uff0c\u4e25\u683c\u4fdd\u7559\u8bc1\u5238\u8eab\u4efd\u3001\u89c2\u6d4b\u65f6\u70b9\u3001\u6570\u636e\u6765\u6e90\u4e0e\u4f30\u503c\u8c31\u7cfb\u3002' },
      { number: '07', kind: 'repo', type: '\u7f51\u7edc\u8def\u7531\u6c60', title: 'clash-pooling', tags: ['Python', 'Mihomo', 'Proxy'], description: '\u6309\u5b9e\u6d4b\u51fa\u53e3\u5730\u533a\u81ea\u52a8\u5212\u5206 Clash / Mihomo \u8282\u70b9\u6c60\uff0c\u81ea\u52a8\u6392\u9664\u975e\u5408\u89c4\u51fa\u53e3\u5e76\u6301\u7eed\u5b9a\u65f6\u6838\u9a8c\u3002' },
      { number: '08', kind: 'repo', type: '\u97f3\u89c6\u9891\u5de5\u5177', title: 'any-translate', tags: ['AngelScript', 'LLM', 'Subtitles'], description: 'PotPlayer \u5355\u6587\u4ef6\u5b9e\u65f6\u5b57\u5e55\u7ffb\u8bd1\u63d2\u4ef6\uff0c\u53ef\u63a5\u5165\u4efb\u610f LLM \u6216\u81ea\u5b9a\u4e49 JSON \u7ffb\u8bd1\u63a5\u53e3\u3002' },
      { number: '09', kind: 'paper', type: '\u8ba1\u7b97\u5149\u5b66\u8bba\u6587', title: 'Speckle-Transformer', href: PAPER_SPT, tags: ['Opto-Electronic Adv.', '\u6563\u5c04\u6210\u50cf', 'Transformer'], description: '\u57fa\u4e8e\u8f7b\u91cf\u7ea7 Speckle-Transformer (SpT) UNet \u7684\u975e\u5c40\u57df\u6563\u6591\u4eba\u8138\u91cd\u5efa\u6a21\u578b\uff0c\u53d1\u8868\u4e8e Opto-Electronic Advances (2023)\u3002' },
      { number: '10', kind: 'paper', type: '\u81ea\u9002\u5e94\u5149\u5b66\u8bba\u6587', title: 'Aberration-PRDCNN', href: PAPER_PRDCNN, tags: ['J. Microscopy', 'Zernike', '\u81ea\u6ce8\u610f\u529b'], description: '\u5229\u7528\u81ea\u6ce8\u610f\u529b\u589e\u5f3a\u6df1\u5ea6\u5377\u79ef\u7f51\u7edc\u5b9e\u73b0\u9ad8\u7cbe\u5ea6\u76f4\u63a5\u50cf\u5dee\u6d4b\u91cf\u4e0e\u8865\u507f\uff0c\u53d1\u8868\u4e8e Journal of Microscopy (2022)\u3002' },
    ],
  };
  for (const list of Object.values(projects)) {
    for (const project of list) {
      if (!project.href) project.href = `${REPO}/${project.title}`;
    }
  }

  const translations = {
    en: {
      skip: 'Skip to content',
      nav: { home: 'Home', work: 'Work', about: 'About', contact: 'Contact' },
      resume: 'R\u00e9sum\u00e9',
      hero: { title: 'Make<br><em>intelligence</em><br>usable<span class="period">.</span>', note: 'Welcome to my personal site', lines: ['Make', 'intelligence', 'usable.'] },
      work: { kicker: 'WORK', description: 'Selected open-source systems and photonics publications spanning inference engines, cluster serving, agent workflows and computational optics.', link: 'View project', paperLink: 'View paper', prev: 'Previous project', next: 'Next project' },
      about: {
        kicker: 'ABOUT',
        title: 'Making systems<br><em>hold up to inspection.</em>',
        p1: 'I work between models, infrastructure and their users, making complex AI systems runnable, explainable and ready for the next iteration.',
        ch1: 'Runtime & Accelerators',
        p2: 'Over the past year at Iluvatar, I have worked on model application testing across vLLM, CUDA, model runtimes and heterogeneous accelerators, from deployment and compatibility to correctness and performance regression.',
        ch2: 'Vision & Photonics',
        p3: 'Before that, I helped productize intelligent transportation systems and traffic VLMs, and earlier researched scattering imaging and aberration compensation, contributing to eight papers.',
        ch3: 'Engineering Method',
        p4: 'I like turning an unclear problem into clear What, Why and How, then putting the answer into code, tests and documentation.',
      },
      coupon: {
        title: 'Inspect the full dossier.',
        note: 'Explore the interactive 3D r\u00e9sum\u00e9 covering accelerator testing, vision systems, and photonics research.',
        field: 'Dossier',
        letterKicker: 'ARCHIVAL DOSSIER \u00b7 SHANGHAI',
        letterTitle: 'Interactive 3D R\u00e9sum\u00e9',
        letterBody: 'Accelerator testing, LLM runtime engineering, visual language systems, and photonics research \u2014 curated in an inspectable interactive dossier.',
      },
      contact: {
        kicker: 'CONTACT',
        title: 'Have a problem<br><em>worth solving?</em>',
        description: 'If you are building an AI product, inference platform or developer tool, let\u2019s talk.',
        studioCity: 'SHANGHAI',
        cardNote: 'LLM runtime testing \u00b7 Heterogeneous inference engineering \u00b7 Reproducible AI tooling',
        statusIdle: 'Available for collaboration \u00b7 Shanghai (UTC+8)',
        statusEmail: 'Click to compose mail directly',
        statusResume: 'Enter the interactive 3D r\u00e9sum\u00e9',
        statusGithub: 'Explore LLM inference & agent repositories',
        statusScholar: 'Browse eight photonics & optics publications',
        statusLocation: 'Shanghai based \u00b7 Open to remote & local teams',
        resumeLabel: 'R\u00e9sum\u00e9',
        socialLabel: 'GitHub',
        scholarLabel: 'Publications',
        locationLabel: 'Based in',
        location: 'Shanghai, China',
      },
      footer: { top: 'Back to top', seal: 'MODEL SYSTEMS \u00b7 VERIFIABLE AI', license: 'Licences' },
      langLabel: '\u4e2d\u6587',
      title: 'Wang Hao \u2014 AI Engineer',
      description: 'Wang Hao \u2014 model application testing, inference systems, vision algorithms and reproducible AI tools.',
    },
    zh: {
      skip: '\u8df3\u8f6c\u5230\u6b63\u6587',
      nav: { home: '\u9996\u9875', work: '\u9879\u76ee', about: '\u5173\u4e8e', contact: '\u8054\u7cfb' },
      resume: '\u7b80\u5386',
      hero: { title: '\u8ba9<br><em>\u667a\u80fd</em><br>\u771f\u6b63\u53ef\u7528<span class="period">\u3002</span>', note: '\u6b22\u8fce\u6765\u5230\u6211\u7684\u4e2a\u4eba\u4e3b\u9875', lines: ['\u8ba9', '\u667a\u80fd', '\u771f\u6b63\u53ef\u7528\u3002'] },
      work: { kicker: '\u9879\u76ee', description: '\u7cbe\u9009\u5f00\u6e90\u5de5\u7a0b\u4e0e\u5149\u5b50\u5b66\u4ee3\u8868\u8bba\u6587\uff0c\u6db5\u76d6\u63a8\u7406\u5f15\u64ce\u3001\u96c6\u7fa4\u9002\u914d\u3001Agent \u534f\u4f5c\u4e0e\u8ba1\u7b97\u5149\u5b66\u3002', link: '\u67e5\u770b\u9879\u76ee', paperLink: '\u67e5\u770b\u8bba\u6587', prev: '\u4e0a\u4e00\u4e2a\u9879\u76ee', next: '\u4e0b\u4e00\u4e2a\u9879\u76ee' },
      about: {
        kicker: '\u5173\u4e8e',
        title: '\u8ba9\u7cfb\u7edf<br><em>\u7ecf\u5f97\u8d77\u68c0\u9a8c\u3002</em>',
        p1: '\u6211\u5728\u6a21\u578b\u3001\u57fa\u7840\u8bbe\u65bd\u548c\u4f7f\u7528\u8005\u4e4b\u95f4\u5de5\u4f5c\uff0c\u8ba9\u590d\u6742\u7684 AI \u7cfb\u7edf\u80fd\u88ab\u8fd0\u884c\u3001\u88ab\u89e3\u91ca\uff0c\u4e5f\u80fd\u5728\u4e0b\u4e00\u6b21\u8fed\u4ee3\u4e2d\u88ab\u91cd\u65b0\u9a8c\u8bc1\u3002',
        ch1: '\u8fd0\u884c\u65f6\u4e0e\u5f02\u6784\u7b97\u529b',
        p2: '\u8fc7\u53bb\u4e00\u5e74\uff0c\u6211\u5728\u5929\u6570\u667a\u82af\u4ece\u4e8b\u6a21\u578b\u5e94\u7528\u6d4b\u8bd5\u5f00\u53d1\uff0c\u5173\u6ce8 vLLM\u3001CUDA\u3001\u6a21\u578b\u8fd0\u884c\u65f6\u548c\u5f02\u6784\u52a0\u901f\u73af\u5883\uff0c\u4ece\u90e8\u7f72\u3001\u517c\u5bb9\u6027\u4e00\u8def\u8986\u76d6\u5230\u6b63\u786e\u6027\u548c\u6027\u80fd\u56de\u5f52\u3002',
        ch2: '\u89c6\u89c9\u7b97\u6cd5\u4e0e\u8ba1\u7b97\u5149\u5b66',
        p3: '\u6b64\u524d\uff0c\u6211\u53c2\u4e0e\u667a\u6167\u4ea4\u901a\u7cfb\u7edf\u548c\u4ea4\u901a\u5782\u57df\u89c6\u89c9\u8bed\u8a00\u6a21\u578b\u7684\u4ea7\u54c1\u5316\uff1b\u66f4\u65e9\u5728\u5149\u5b50\u82af\u7247\u7814\u7a76\u9662\u7814\u7a76\u6563\u5c04\u6210\u50cf\u4e0e\u50cf\u5dee\u8865\u507f\uff0c\u53c2\u4e0e\u53d1\u8868 8 \u7bc7\u8bba\u6587\u3002',
        ch3: '\u53ef\u5ba1\u67e5\u7684\u5de5\u7a0b\u65b9\u6cd5',
        p4: '\u6211\u559c\u6b22\u628a\u4e00\u4e2a\u6a21\u7cca\u7684\u95ee\u9898\u62c6\u6210\u6e05\u6670\u7684 What\u3001Why \u548c How\uff0c\u518d\u628a\u7b54\u6848\u5199\u8fdb\u4ee3\u7801\u3001\u6d4b\u8bd5\u548c\u6587\u6863\u91cc\u3002',
      },
      coupon: {
        title: '\u67e5\u770b\u5b8c\u6574\u4ea4\u4e92\u7b80\u5386\u3002',
        note: '\u6d4f\u89c8\u4ea4\u4e92\u5f0f 3D \u7b80\u5386\uff0c\u5b8c\u6574\u4e86\u89e3\u5f02\u6784\u52a0\u901f\u6d4b\u8bd5\u3001\u89c6\u89c9\u7b97\u6cd5\u4e0e\u5149\u5b50\u6210\u50cf\u7814\u7a76\u7ecf\u5386\u3002',
        field: '\u7b80\u5386\u6863\u6848',
        letterKicker: '\u4e2a\u4eba\u6863\u6848 \u00b7 \u4e0a\u6d77',
        letterTitle: '\u4ea4\u4e92\u5f0f 3D \u4e2a\u4eba\u7b80\u5386',
        letterBody: '\u6db5\u76d6\u5f02\u6784\u7b97\u529b\u6d4b\u8bd5\u3001\u5927\u6a21\u578b\u63a8\u7406\u8fd0\u884c\u65f6\u3001\u667a\u6167\u4ea4\u901a\u89c6\u89c9\u7b97\u6cd5\u4e0e\u5149\u5b50\u6210\u50cf\u7814\u7a76\uff0c\u6b63\u5728\u4e3a\u4f60\u5c55\u5f00\u5b8c\u6574\u6863\u6848\u3002',
      },
      contact: {
        kicker: '\u8054\u7cfb',
        title: '\u6709\u503c\u5f97<br><em>\u89e3\u51b3\u7684\u95ee\u9898\uff1f</em>',
        description: '\u5982\u679c\u4f60\u6b63\u5728\u6784\u5efa AI \u4ea7\u54c1\u3001\u63a8\u7406\u5e73\u53f0\u6216\u5f00\u53d1\u8005\u5de5\u5177\uff0c\u6b22\u8fce\u548c\u6211\u804a\u804a\u3002',
        studioCity: '\u4e0a\u6d77',
        cardNote: '\u5927\u6a21\u578b\u63a8\u7406\u6d4b\u8bd5 \u00b7 \u5f02\u6784\u7b97\u529b\u5de5\u7a0b \u00b7 \u53ef\u590d\u73b0 AI \u5de5\u5177\u94fe',
        statusIdle: '\u968f\u65f6\u6b22\u8fce\u6765\u4fe1\u4ea4\u6d41 \u00b7 \u4e0a\u6d77 (UTC+8)',
        statusEmail: '\u70b9\u51fb\u5524\u8d77\u90ae\u4ef6\u5ba2\u6237\u7aef \u00b7 \u76f4\u63a5\u81f4\u4fe1',
        statusResume: '\u8fdb\u5165\u4ea4\u4e92\u5f0f 3D \u4e2a\u4eba\u7b80\u5386\u7a7a\u95f4',
        statusGithub: '\u6d4f\u89c8\u5927\u6a21\u578b\u63a8\u7406\u4e0e Agent \u5f00\u6e90\u4ed3\u5e93',
        statusScholar: '\u67e5\u9605 8 \u7bc7\u8ba1\u7b97\u5149\u5b66\u4e0e\u5149\u5b50\u5b66\u53d1\u8868\u8bba\u6587',
        statusLocation: '\u5e38\u9a7b\u4e0a\u6d77 \u00b7 \u652f\u6301\u8fdc\u7a0b\u4e0e\u540c\u57ce\u6280\u672f\u5408\u4f5c',
        resumeLabel: '\u4ea4\u4e92\u7b80\u5386',
        socialLabel: '\u5f00\u6e90\u4ee3\u7801',
        scholarLabel: '\u5b66\u672f\u8bba\u6587',
        locationLabel: '\u5e38\u9a7b\u57ce\u5e02',
        location: '\u4e2d\u56fd \u00b7 \u4e0a\u6d77',
      },
      footer: { top: '\u56de\u5230\u9876\u90e8', seal: '\u6a21\u578b\u7cfb\u7edf \u00b7 \u53ef\u9a8c\u8bc1 AI', license: '\u8bb8\u53ef' },
      langLabel: 'EN',
      title: '\u738b\u660a \u2014 AI \u5de5\u7a0b\u5e08',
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
  const isHandheld = (() => {
    try {
      const ua = navigator.userAgent || '';
      if (/Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua)) return true;
      return Boolean(window.matchMedia?.('(pointer: coarse)')?.matches && Math.min(window.innerWidth || 1280, window.innerHeight || 800) <= 820);
    } catch {
      return false;
    }
  })();

  // Layout viewport height from the 100svh hero section: browser toolbars can hide or
  // show while scrolling, but the page scroll narrative must keep using a stable height.
  let layoutCacheDirty = true;
  let cachedVh = 0;
  let cachedInnerW = (typeof window !== 'undefined' && window.innerWidth) || 1200;
  let cachedMaxScroll = 0;
  let cachedAboutTop = 0;
  let cachedAboutHeight = 0;
  let cachedHasAbout = false;
  const heroSectionEl = typeof document.getElementById === 'function' ? document.getElementById('home') : null;
  const aboutSectionEl = typeof document.getElementById === 'function' ? document.getElementById('about') : null;

  const refreshLayoutMetrics = () => {
    layoutCacheDirty = false;
    cachedInnerW = (typeof window !== 'undefined' && window.innerWidth) || 1200;
    const sy = (typeof window !== 'undefined' && window.scrollY) || 0;
    let vh = (typeof window !== 'undefined' && window.innerHeight) || 1;
    try {
      const hero = heroSectionEl || (typeof document.getElementById === 'function' ? document.getElementById('home') : null);
      const heroHeight = hero?.getBoundingClientRect?.().height || 0;
      if (document.body?.classList?.contains('webgl-ready') && heroHeight > 1) vh = heroHeight;
    } catch { /* fall back to innerHeight */ }
    cachedVh = vh;
    cachedMaxScroll = Math.max(0, (document.documentElement?.scrollHeight || 0) - ((typeof window !== 'undefined' && window.innerHeight) || 0));
    const about = aboutSectionEl || (typeof document.getElementById === 'function' ? document.getElementById('about') : null);
    if (about) {
      // Measure untransformed layout offsetTop so CSS translate3d on .paper NEVER pollutes cachedAboutTop!
      let layoutTop = 0;
      let node = about;
      while (node && typeof node.offsetTop === 'number') {
        layoutTop += node.offsetTop;
        node = node.offsetParent;
      }
      if (layoutTop > 0) {
        cachedAboutTop = layoutTop;
        cachedAboutHeight = about.offsetHeight || about.getBoundingClientRect?.().height || 0;
        cachedHasAbout = true;
      } else if (typeof about.getBoundingClientRect === 'function') {
        const r = about.getBoundingClientRect();
        cachedAboutTop = r.top + sy;
        cachedAboutHeight = r.height;
        cachedHasAbout = true;
      } else {
        cachedHasAbout = false;
      }
    } else {
      cachedHasAbout = false;
    }
  };
  const invalidateLayoutMetrics = () => { layoutCacheDirty = true; };

  const stableViewportHeight = () => {
    if (layoutCacheDirty || cachedVh <= 1) refreshLayoutMetrics();
    return cachedVh || (window.innerHeight || 1);
  };
  const carousel = query('[data-carousel]');
  const carouselRail = query('.carousel-rail');
  const heroCueEl = query('.hero-cue');
  const dossierTheaterEl = query('[data-dossier-theater]');
  const dotsHost = query('[data-dots]');
  const dotsRing = query('[data-dots-ring]');
  const titleStage = query('[data-work-title-stage]');
  const stageCanvas = typeof document.getElementById === 'function' ? document.getElementById('stage-canvas') : null;
  const body = document.body;

  // --- Initial language: saved user choice, then IP country, with browser fallback ---
  const IP_LANGUAGE_ENDPOINT = 'https://api.country.is/';
  const IP_LOOKUP_TIMEOUT_MS = 1200;
  const ZH_COUNTRY_CODES = new Set(['CN', 'HK', 'TW', 'MO']);
  const ZH_TIMEZONE = /^(Asia\/(Shanghai|Hong_Kong|Taipei|Macau|Chongqing|Urumqi|Harbin)|PRC)$/;

  const savedLanguage = (() => {
    try {
      const value = localStorage.getItem('landing-language');
      return value === 'en' || value === 'zh' ? value : null;
    } catch {
      return null;
    }
  })();

  const detectBrowserLanguage = () => {
    try {
      const tags = Array.isArray(navigator.languages) && navigator.languages.length
        ? navigator.languages
        : [navigator.language].filter(Boolean);
      for (const tag of tags) {
        const normalized = String(tag).toLowerCase();
        if (normalized.startsWith('zh')) return 'zh';
        if (normalized.startsWith('en')) return 'en';
      }
      const zone = Intl.DateTimeFormat?.().resolvedOptions?.().timeZone || '';
      if (ZH_TIMEZONE.test(zone)) return 'zh';
      if (zone) return 'en';
    } catch { /* fall through to Chinese */ }
    return 'zh';
  };

  const languageFromCountryCode = (value) => {
    if (typeof value !== 'string') return null;
    const code = value.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return null;
    return ZH_COUNTRY_CODES.has(code) ? 'zh' : 'en';
  };

  const detectLanguageByIp = async () => {
    if (typeof fetch !== 'function' || navigator.onLine === false) return null;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), IP_LOOKUP_TIMEOUT_MS) : 0;
    try {
      const response = await fetch(IP_LANGUAGE_ENDPOINT, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: controller?.signal,
      });
      if (!response.ok) return null;
      const data = await response.json();
      return languageFromCountryCode(data?.country ?? data?.country_code);
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  let language = savedLanguage || detectBrowserLanguage();
  let languageLocked = Boolean(savedLanguage);
  let slotCursor = 0; // Monotonic continuous slot cursor — guarantees shortest-path smooth spinning!
  let current = 0;
  let stage = null;
  let paperEnvelope = null;
  let metalPlaque = null;

  const list = () => projects[language];
  const copy = () => translations[language];

  const year = query('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  // --- Silky Inertial Wheel Scroll + Per-Section Center Detent Damping ---
  let smoothTarget = window.scrollY || 0;
  let smoothRaf = 0;
  let smoothLastMs = 0;
  let isSmoothScrolling = false;
  let lastWrittenScroll = -1;
  let cinemaRaf = 0;
  let cinemaToken = 0;
  let lastCinemaY = -1;
  let enterWorkTimer = 0;
  let settleTimer = 0;
  let detentLock = { anchorId: null, lockedAt: 0, lastEventAt: 0, absorbed: 0, dir: 0 };
  let lastWheelAbsStep = 0;

  const maxScroll = () => {
    if (layoutCacheDirty) refreshLayoutMetrics();
    return cachedMaxScroll;
  };
  const footerTargetY = () => {
    const footer = typeof document.getElementById === 'function' ? document.getElementById('footer') : null;
    if (footer) {
      const top = Math.round(footer.getBoundingClientRect().top + (window.scrollY || 0));
      if (Number.isFinite(top) && top > 0) return top;
    }
    return maxScroll();
  };
  const snapToFooter = () => {
    if (typeof window.scrollTo === 'function') {
      window.scrollTo(0, Math.min(maxScroll(), footerTargetY()));
    }
  };
  let footerLandingObserver = null;
  let footerLandingPinned = false;
  const releaseFooterLandingPin = () => {
    footerLandingPinned = false;
    footerLandingObserver?.disconnect();
    footerLandingObserver = null;
  };
  const keepFooterInView = () => {
    if (startAtFooter && footerLandingPinned) snapToFooter();
  };
  const pinFooterLanding = () => {
    if (!startAtFooter || footerLandingPinned) return;
    footerLandingPinned = true;
    snapToFooter();
    window.addEventListener?.('pointerdown', releaseFooterLandingPin, { once: true, passive: true });
    window.addEventListener?.('wheel', releaseFooterLandingPin, { once: true, passive: true });
    window.addEventListener?.('touchstart', releaseFooterLandingPin, { once: true, passive: true });
    window.addEventListener?.('keydown', releaseFooterLandingPin, { once: true });
    window.addEventListener?.('load', keepFooterInView, { once: true });
    if (typeof ResizeObserver !== 'undefined') {
      footerLandingObserver = new ResizeObserver(keepFooterInView);
      const main = typeof document.querySelector === 'function' ? document.querySelector('main') : null;
      if (main) footerLandingObserver.observe(main);
      if (document.body) footerLandingObserver.observe(document.body);
    }
  };
  const getSectionAnchors = () => {
    if (layoutCacheDirty) refreshLayoutMetrics();
    const vh = stableViewportHeight();
    const ms = maxScroll();
    const aboutY = cachedHasAbout ? Math.round(cachedAboutTop) : Math.round(vh * 3.2);
    return [
      { id: 'home', y: 0, halo: Math.min(125, vh * 0.14) },
      { id: 'work', y: Math.round(vh * 1.04), halo: Math.min(145, vh * 0.16) },
      { id: 'about', y: Math.min(ms, aboutY), halo: Math.min(145, vh * 0.16) },
      { id: 'contact', y: ms, halo: Math.min(145, vh * 0.16) },
    ];
  };
  const clearSettleTimer = () => {
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = 0;
  };
  const clearEnterWorkTimer = () => {
    if (enterWorkTimer) clearTimeout(enterWorkTimer);
    enterWorkTimer = 0;
  };
  const clearDetentLock = () => {
    detentLock = { anchorId: null, lockedAt: 0, lastEventAt: 0, absorbed: 0, dir: 0 };
  };
  const stopCinemaGlide = () => {
    cinemaToken += 1;
    if (cinemaRaf) cancelAnimationFrame(cinemaRaf);
    cinemaRaf = 0;
    lastCinemaY = -1;
  };
  const stopSmooth = () => {
    clearSettleTimer();
    clearEnterWorkTimer();
    if (smoothRaf) cancelAnimationFrame(smoothRaf);
    smoothRaf = 0;
    isSmoothScrolling = false;
    lastWrittenScroll = -1;
    stopCinemaGlide();
  };
  const stepSmooth = (now) => {
    const cur = window.scrollY || 0;
    if (lastWrittenScroll >= 0 && Math.abs(cur - lastWrittenScroll) > 3.5) {
      stopSmooth();
      return;
    }
    const ts = typeof now === 'number' ? now : performance.now();
    const dt = smoothLastMs > 0 ? Math.min(0.05, Math.max(0.001, (ts - smoothLastMs) / 1000)) : 1 / 60;
    smoothLastMs = ts;
    const diff = smoothTarget - cur;
    if (Math.abs(diff) < 0.8) {
      window.scrollTo(0, smoothTarget);
      if (smoothRaf) cancelAnimationFrame(smoothRaf);
      smoothRaf = 0;
      smoothLastMs = 0;
      isSmoothScrolling = false;
      lastWrittenScroll = -1;
      return;
    }
    // dt-invariant exponential ease (matches 0.14 per frame at 60Hz across 120Hz/240Hz displays)
    const alpha = 1 - Math.exp(-9.0 * dt);
    const nextY = cur + diff * alpha;
    window.scrollTo(0, nextY);
    const actualY = window.scrollY || 0;
    if (Math.abs(actualY - cur) < 0.15) {
      if (Math.abs(diff) <= 4) window.scrollTo(0, smoothTarget);
      if (smoothRaf) cancelAnimationFrame(smoothRaf);
      smoothRaf = 0;
      smoothLastMs = 0;
      isSmoothScrolling = false;
      lastWrittenScroll = -1;
      return;
    }
    lastWrittenScroll = actualY;
    smoothRaf = requestAnimationFrame(stepSmooth);
  };
  const glideTo = (y) => {
    stopCinemaGlide();
    if (reduceMotion) {
      window.scrollTo(0, Math.max(0, Math.min(maxScroll(), y)));
      return;
    }
    smoothTarget = Math.max(0, Math.min(maxScroll(), y));
    if (!isSmoothScrolling) {
      isSmoothScrolling = true;
      smoothLastMs = performance.now();
      lastWrittenScroll = window.scrollY || 0;
      smoothRaf = requestAnimationFrame(stepSmooth);
    }
  };
  const scheduleDetentSettle = () => {
    clearSettleTimer();
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      const cur = isSmoothScrolling ? smoothTarget : (window.scrollY || 0);
      const anchors = getSectionAnchors();
      let best = null;
      let bestDist = Infinity;
      for (const a of anchors) {
        const d = Math.abs(cur - a.y);
        if (d <= a.halo && d < bestDist) {
          bestDist = d;
          best = a;
        }
      }
      if (best && bestDist > 2.5) {
        cinemaGlideTo(best.y, Math.round(Math.min(540, Math.max(320, 260 + bestDist * 1.1))));
      }
    }, 175);
  };

  // Timed C2-smooth sight-line dolly glide for clicks (Macintosh hardware & nav links):
  // low-peak-velocity sine-cubic blend matching the unhurried organic pace of wheel scrolling!
  const easeSightLine = (t) => {
    const c = Math.min(1, Math.max(0, t));
    const sine = 0.5 - Math.cos(c * Math.PI) * 0.5;
    const cubic = c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) * 0.5;
    return sine * 0.65 + cubic * 0.35;
  };
  const cinemaGlideTo = (y, customDuration) => {
    stopSmooth();
    const dest = Math.max(0, Math.min(maxScroll(), y));
    if (reduceMotion) {
      window.scrollTo(0, dest);
      return;
    }
    const startY = window.scrollY || 0;
    const delta = dest - startY;
    if (Math.abs(delta) < 2) {
      window.scrollTo(0, dest);
      return;
    }
    const duration = customDuration || Math.round(Math.min(1950, Math.max(1350, 1180 + Math.abs(delta) * 0.36)));
    const startAt = performance.now();
    const token = ++cinemaToken;
    lastCinemaY = startY;
    const tick = (now) => {
      if (token !== cinemaToken) return;
      const curY = window.scrollY || 0;
      if (lastCinemaY >= 0 && Math.abs(curY - lastCinemaY) > 3.5) {
        stopCinemaGlide();
        return;
      }
      const p = Math.min(1, (now - startAt) / duration);
      const nextY = startY + delta * easeSightLine(p);
      window.scrollTo(0, nextY);
      lastCinemaY = window.scrollY || 0;
      if (p < 1 && token === cinemaToken) {
        cinemaRaf = requestAnimationFrame(tick);
      } else if (token === cinemaToken) {
        cinemaRaf = 0;
        lastCinemaY = -1;
      }
    };
    cinemaRaf = requestAnimationFrame(tick);
  };

  // Diegetic in-CRT power-on helper: wakes the Macintosh CRT screen right inside
  // the 3D monitor (zero fullscreen takeover, zero Home flash!) so whether you stay
  // on Home OR glide/scroll straight into the monitor glass, the loading bar plays
  // seamlessly on/inside the CRT display and dissolves directly into content!
  const wakeMacintoshCrt = (bootMs) => {
    if (stage && !stage.powered) {
      stage.powerOnBoot?.(bootMs);
    }
  };

  if (!reduceMotion && typeof window.addEventListener === 'function') {
    window.addEventListener('wheel', (event) => {
      if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (dossierTheaterEl?.classList?.contains('is-active')) {
        event.preventDefault();
        return;
      }
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      // Scrolling down while Macintosh is OFF wakes the CRT right inside the monitor
      // while letting your scroll glide continuously into the screen!
      if (stage && event.deltaY > 0 && (window.scrollY || 0) < stableViewportHeight() * 0.45) {
        stage.ensureDiskInserted?.();
        if (!stage.powered) wakeMacintoshCrt();
      }
      event.preventDefault();
      const interruptedCinema = Boolean(cinemaRaf || enterWorkTimer);
      clearSettleTimer();
      if (interruptedCinema) {
        stopCinemaGlide();
        clearEnterWorkTimer();
        clearDetentLock();
      }
      if (!isSmoothScrolling) smoothTarget = window.scrollY || 0;
      const factor = event.deltaMode === 1 ? 36 : event.deltaMode === 2 ? window.innerHeight : 1;
      const rawStep = event.deltaY * factor * 0.90;
      const dir = Math.sign(rawStep);
      if (!dir) return;

      const now = performance.now();
      const anchors = getSectionAnchors();
      const curY = window.scrollY || 0;
      const absStep = Math.abs(rawStep);
      const prevAbs = lastWheelAbsStep;
      lastWheelAbsStep = absStep;

      // 1. Gesture-aware center-detent cushion: absorbs the trailing inertial coasting of the
      //    SAME trackpad/wheel flick that just crossed into Home/Work/About/Contact so you never
      //    overshoot, while releasing immediately on a brief gesture pause (>165ms), direction
      //    reversal, or a deliberate fresh re-flick acceleration spike!
      if (detentLock.anchorId) {
        const gap = now - detentLock.lastEventAt;
        const elapsed = now - detentLock.lockedAt;
        const freshReFlick = elapsed > 190 && absStep > Math.max(prevAbs * 1.45, 38);
        const sustainedPush = elapsed > 520 && detentLock.absorbed > 620;
        if (dir !== detentLock.dir || gap > 165 || freshReFlick || sustainedPush) {
          clearDetentLock();
        } else {
          detentLock.lastEventAt = now;
          detentLock.absorbed += absStep;
          const locked = anchors.find((a) => a.id === detentLock.anchorId);
          if (locked) {
            glideTo(locked.y);
            scheduleDetentSettle();
            return;
          }
        }
      }

      // 2. Apply subtle watch-crown magnetic viscosity right near a section's sweet spot when approaching it
      let dampedStep = rawStep;
      const orderedAnchors = dir > 0 ? anchors : [...anchors].reverse();
      if (!interruptedCinema) {
        for (const a of orderedAnchors) {
          const distToAnchor = a.y - smoothTarget;
          if (Math.sign(distToAnchor) === dir && Math.abs(distToAnchor) < 135) {
            const proximity = 1 - Math.abs(distToAnchor) / 135;
            dampedStep *= (1 - proximity * 0.28);
            break;
          }
        }
      }

      const prevTarget = smoothTarget;
      let nextTarget = Math.max(0, Math.min(maxScroll(), prevTarget + dampedStep));

      // 3. Catch & cushion cleanly at the FIRST section sweet spot crossed in the travel direction!
      for (const a of orderedAnchors) {
        const crossedDown = dir > 0 && prevTarget < a.y - 2 && nextTarget >= a.y && curY < a.y - 28;
        const crossedUp = dir < 0 && prevTarget > a.y + 2 && nextTarget <= a.y && curY > a.y + 28;
        if (crossedDown || crossedUp) {
          nextTarget = a.y;
          detentLock = { anchorId: a.id, lockedAt: now, lastEventAt: now, absorbed: 0, dir };
          break;
        }
      }

      glideTo(nextTarget);
      scheduleDetentSettle();
    }, { passive: false });

    window.addEventListener('touchstart', () => { clearDetentLock(); stopSmooth(); }, { passive: true });
    window.addEventListener('pointerdown', (e) => {
      if (!cinemaRaf && !enterWorkTimer) return;
      if (e.target?.closest?.('a[href^="#"]')) return;
      clearDetentLock();
      stopSmooth();
    }, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => {
      if (['Escape', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
        clearDetentLock();
        stopSmooth();
      }
    });

    for (const anchor of queryAll('a[href^="#"]')) {
      anchor.addEventListener('click', (event) => {
        const id = anchor.getAttribute('href')?.slice(1);
        const target = id ? document.getElementById(id) : null;
        if (!target) return;
        event.preventDefault();
        if (layoutCacheDirty) refreshLayoutMetrics();
        const dest = id === 'work'
          ? stableViewportHeight() * 1.04
          : id === 'about' && cachedHasAbout
            ? cachedAboutTop
            : target.getBoundingClientRect().top + (window.scrollY || 0);
        if (id === 'work' && stage) {
          stage.ensureDiskInserted?.();
          if (!stage.powered) wakeMacintoshCrt(2280);
        }
        if (id === 'about' || id === 'contact') ensureOffscreenScenes?.();
        cinemaGlideTo(dest);
      });
    }
  }

  // --- 60fps Continuous Kinetic Work Headers & Gliding Dot Ring ----------
  const setSilkTitle = (node, title) => {
    if (node.dataset?.silkTitle === title) return;
    if (node.dataset) node.dataset.silkTitle = title;
    node.setAttribute('aria-label', title);
    node.textContent = '';
    const chars = [...title];
    const spanMax = Math.max(1, chars.length - 1);
    chars.forEach((ch, charIdx) => {
      const span = document.createElement('span');
      span.className = 'work-char';
      span.setAttribute('aria-hidden', 'true');
      span.style?.setProperty?.('--u', (charIdx / spanMax).toFixed(4));
      span.style?.setProperty?.('--row', '0');
      span.textContent = ch === ' ' ? '\u00a0' : ch;
      node.appendChild(span);
    });
  };

  const setSilkMetaText = (node, text, uStart = 0.14, uSpan = 0.34) => {
    if (node.dataset?.silkMeta === text) return;
    if (node.dataset) node.dataset.silkMeta = text;
    node.setAttribute('aria-label', text);
    node.textContent = '';
    const chars = [...text];
    const spanMax = Math.max(1, chars.length - 1);
    chars.forEach((ch, idx) => {
      const span = document.createElement('span');
      span.className = 'work-char';
      span.setAttribute('aria-hidden', 'true');
      const u = uStart + (idx / spanMax) * uSpan;
      span.style?.setProperty?.('--u', u.toFixed(4));
      span.style?.setProperty?.('--row', '1');
      span.textContent = ch === ' ' ? '\u00a0' : ch;
      node.appendChild(span);
    });
  };

  const slideHeaders = [];
  if (titleStage && typeof document.createElement === 'function') {
    list().forEach((project) => {
      const wrap = document.createElement('div');
      wrap.className = 'work-slide-header';
      const h3 = document.createElement('h3');
      h3.className = 'work-slide-title';
      setSilkTitle(h3, project.title);

      const meta = document.createElement('div');
      meta.className = 'work-slide-meta';
      const typeSpan = document.createElement('span');
      typeSpan.className = 'work-meta-type';
      const sep = document.createElement('span');
      sep.className = 'work-meta-sep work-char';
      sep.setAttribute('aria-hidden', 'true');
      sep.style?.setProperty?.('--u', '0.50');
      sep.style?.setProperty?.('--row', '1');
      sep.textContent = '\u00b7';

      const link = document.createElement('a');
      link.className = 'project-link';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.href = project.href;
      const linkLabel = document.createElement('span');
      linkLabel.className = 'project-link-text';
      // Supersampled fixed-buffer 2D Canvas breathing silk curve (3-pass Gaussian-band-limited ink:
      // ZERO SVG filter-box jumping, ZERO subpixel scanline stair-step shimmer!)
      const linkRule = document.createElement('canvas');
      linkRule.className = 'project-link-rule';
      linkRule.setAttribute('aria-hidden', 'true');
      link.append(linkLabel, linkRule);
      link.addEventListener('pointerenter', () => { linkRule._hoverTarget = 1; });
      link.addEventListener('pointerleave', () => { linkRule._hoverTarget = 0; });

      meta.append(typeSpan, sep, link);
      wrap.append(h3, meta);
      titleStage.appendChild(wrap);
      slideHeaders.push({
        wrap,
        h3,
        meta,
        typeSpan,
        link,
        linkLabel,
        lastHidden: false,
        lastOpacity: '',
        lastMetaOpacity: '',
        lastTransform: '',
        lastMetaTransform: '',
        lastPointer: '',
        lastAria: '',
        lastFilter: '',
      });
    });
  }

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

  // --- Unified 60fps Physical Silk-Momentum Harmonic Engine (Zero-Jitter!) ---
  // Replaces CSS @keyframes + --amp mutation & letter-spacing reflow with ONE
  // pure-math C∞ harmonic silk wave + 2nd-order underdamped physical momentum pendulum!
  const silkGroups = new Map();
  let silkRaf = 0;
  let silkLastTime = performance.now();

  const dampVal = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

  const readSilkSizeScale = (node) => {
    if (typeof getComputedStyle !== 'function') return 1;
    // Measure the headline element itself when a silk group wraps a title + meta block
    // (e.g. .work-slide-header inherits 16px body text while .work-slide-title is 42..76px).
    const heading = node?.querySelector?.('.work-slide-title') || node;
    const size = Number.parseFloat(getComputedStyle(heading).fontSize) || 0;
    // Keep the desktop 58px+ headline wave amplitude; smaller headlines (phones) scale
    // proportionally so individual glyphs keep the same visual rhythm without baseline drift.
    return size > 0 ? Math.min(1, size / 58) : 1;
  };

  const collectSilkChars = (node) => {
    if (!node || typeof node.querySelectorAll !== 'function') return [];
    return [...node.querySelectorAll('.work-char')].map((el) => {
      const u = Number.parseFloat(el.style?.getPropertyValue?.('--u') || '0.5') || 0.5;
      const row = Number.parseFloat(el.style?.getPropertyValue?.('--row') || '0') || 0;
      return {
        el,
        u,
        row,
        p1Off: u * 2.45 + row * 0.44,
        p2Off: u * 1.72 + row * 0.58,
        drape: 0.58 + 0.42 * Math.sin(u * Math.PI),
        trail: 0.68 + u * 0.48,
      };
    });
  };

  const ruleItemByCanvas = new WeakMap();
  const ruleResizeObs = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver((entries) => {
      for (const entry of entries) {
        const item = ruleItemByCanvas.get(entry.target);
        if (item) item.measuredW = entry.contentRect?.width || entry.target.clientWidth || item.measuredW;
      }
    })
    : null;

  const collectRuleCanvases = (node) => {
    if (!node || typeof node.querySelectorAll !== 'function') return [];
    return [...node.querySelectorAll('canvas.project-link-rule')].map((canvas) => {
      const item = {
        canvas,
        ctx: typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null,
        measuredW: canvas.clientWidth || 0,
        cssW: 0,
        scale: 0,
        hover: 0,
        gradW: 0,
        gradHover: -1,
        grads: null,
        pts: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
      };
      ruleItemByCanvas.set(canvas, item);
      ruleResizeObs?.observe(canvas);
      return item;
    });
  };

  // Precomputed 5-sample harmonic constants & hoisted Bézier tracer (zero per-frame closures/sin(u*π))
  const SILK_RULE_SAMPLES = Array.from({ length: 5 }, (_, s) => {
    const frac = s / 4;
    const u = 0.46 + frac * 0.48;
    return {
      frac,
      p1Off: u * 2.65 + 1.05 * 0.44,
      p2Off: u * 1.85 + 1.05 * 0.58,
      drape: 0.58 + 0.42 * Math.sin(u * Math.PI),
      trail: 0.68 + u * 0.48,
    };
  });

  const traceSilkBezier = (ctx, pts) => {
    const samples = pts.length;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < samples - 1; i += 1) {
      const p0 = pts[i > 0 ? i - 1 : 0];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 < samples ? i + 2 : samples - 1];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2[0], p2[1]);
    }
  };

  // Paint one silky zero-shimmer Gaussian-band-limited Catmull-Rom Cubic Bézier curve onto supersampled Canvas!
  // Zero layout reads inside rAF (width cached by ResizeObserver) and cached CanvasGradients!
  const drawSilkRuleCanvas = (item, t, amp, swayX, swayY, dt, sizeScale = 1) => {
    const { canvas, ctx } = item;
    if (!ctx) return;
    if (item.measuredW < 8) item.measuredW = canvas.clientWidth || 0;
    const cssW = item.measuredW;
    const cssH = 24;
    if (cssW < 8) return;
    const scale = Math.min(2.5, Math.max(2, window.devicePixelRatio || 1));
    if (Math.abs(cssW - item.cssW) > 0.5 || scale !== item.scale) {
      item.cssW = cssW;
      item.scale = scale;
      canvas.width = Math.round(cssW * scale);
      canvas.height = Math.round(cssH * scale);
      item.grads = null;
    }
    const targetH = canvas._hoverTarget ? 1 : 0;
    item.hover = dampVal(item.hover, targetH, 10, dt);
    const h = item.hover;

    const padX = 6;
    const spanW = Math.max(12, cssW - padX * 2);
    const cy = cssH * 0.5;
    const pts = item.pts;
    const t1 = t * 1.18;
    const t2 = t * 0.74;
    for (let s = 0; s < 5; s += 1) {
      const sample = SILK_RULE_SAMPLES[s];
      const phase = t1 - sample.p1Off;
      const phase2 = t2 + sample.p2Off;
      pts[s][0] = padX + sample.frac * spanW + Math.max(-4.5, Math.min(4.5, swayX * sample.trail * 0.65 * sizeScale));
      pts[s][1] = cy + ((Math.sin(phase) * 2.25 + Math.sin(phase2) * 0.86) * amp + swayY * sample.drape * 0.85) * sizeScale;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (!item.grads || Math.abs(cssW - item.gradW) > 0.5 || Math.abs(h - item.gradHover) > 0.008) {
      const makeGrad = (r, g, b, alpha) => {
        const grad = ctx.createLinearGradient(padX, 0, cssW - padX, 0);
        grad.addColorStop(0, `rgba(${r},${g},${b},${(alpha * 0.68).toFixed(3)})`);
        grad.addColorStop(0.10, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
        grad.addColorStop(0.90, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},${(alpha * 0.68).toFixed(3)})`);
        return grad;
      };
      item.grads = [
        makeGrad(255, 244, 228, 0.14 + h * 0.10),
        makeGrad(250, 243, 234, 0.34 + h * 0.22),
        makeGrad(255, 250, 242, 0.62 + h * 0.30),
      ];
      item.gradW = cssW;
      item.gradHover = h;
    }

    // 3-pass Gaussian-band-limited optical silk stroke: mathematically eliminates subpixel scanline shimmer!
    traceSilkBezier(ctx, pts);
    ctx.strokeStyle = item.grads[0];
    ctx.lineWidth = 3.6;
    ctx.stroke();

    traceSilkBezier(ctx, pts);
    ctx.strokeStyle = item.grads[1];
    ctx.lineWidth = 2.0;
    ctx.stroke();

    traceSilkBezier(ctx, pts);
    ctx.strokeStyle = item.grads[2];
    ctx.lineWidth = 1.05;
    ctx.stroke();
  };

  const ensureSilkGroup = (node) => {
    if (!node) return null;
    let g = silkGroups.get(node);
    if (!g) {
      g = {
        node,
        chars: collectSilkChars(node),
        ruleCanvases: collectRuleCanvases(node),
        sizeScale: readSilkSizeScale(node),
        active: false,
        breathImpulse: 0,
        breathBoost: 0,
        swayX: 0,
        swayVelX: 0,
        swayY: 0,
        swayVelY: 0,
      };
      silkGroups.set(node, g);
    }
    return g;
  };

  const refreshSilkGroup = (node) => {
    const g = ensureSilkGroup(node);
    if (g) {
      g.chars = collectSilkChars(node);
      g.ruleCanvases = collectRuleCanvases(node);
      g.sizeScale = readSilkSizeScale(node);
      if (reduceMotion && g.ruleCanvases.length) {
        for (const rc of g.ruleCanvases) drawSilkRuleCanvas(rc, 0, 0, 0, 0, 0.016);
      }
    }
  };

  const startSilkLoop = () => {
    if (reduceMotion || silkRaf || document.hidden || typeof requestAnimationFrame !== 'function') return;
    silkLastTime = performance.now();
    silkRaf = requestAnimationFrame(stepSilkWave);
  };

  const setSilkActive = (node, isActive) => {
    const g = ensureSilkGroup(node);
    if (!g) return;
    g.active = Boolean(isActive);
    if (g.active) startSilkLoop();
  };

  const triggerSilkMomentum = (node, { vx = 0, vy = 0, breath = 1.0 } = {}) => {
    if (!node || reduceMotion) return;
    const g = ensureSilkGroup(node);
    if (!g) return;
    g.breathImpulse = Math.max(g.breathImpulse, breath);
    g.swayVelX = Math.max(-36, Math.min(36, g.swayVelX + vx));
    g.swayVelY = Math.max(-24, Math.min(24, g.swayVelY + vy));
    g.active = true;
    startSilkLoop();
  };

  const stepSilkWave = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - silkLastTime) / 1000));
    silkLastTime = now;
    const t = now * 0.001;
    let anyActive = false;

    for (const g of silkGroups.values()) {
      if (!g.active || !g.chars.length) continue;
      anyActive = true;

      // Two-pole C² smooth breathing envelope (ZERO step jump, smooth slow swell -> ~2.4s calm exhale!)
      g.breathImpulse = g.breathImpulse > 1e-4 ? dampVal(g.breathImpulse, 0, 1.02, dt) : 0;
      g.breathBoost = (g.breathBoost > 1e-4 || g.breathImpulse > 0) ? dampVal(g.breathBoost, g.breathImpulse * 1.18, 3.8, dt) : 0;

      // Slow, graceful underdamped silk pendulum (ω_n = 2.75 rad/s, ζ = 0.48 -> ONE silky follow-through arc!)
      if (Math.abs(g.swayX) > 1e-4 || Math.abs(g.swayVelX) > 1e-4) {
        const ax = -7.56 * g.swayX - 2.64 * g.swayVelX;
        g.swayVelX += ax * dt;
        g.swayX += g.swayVelX * dt;
      } else {
        g.swayX = 0;
        g.swayVelX = 0;
      }
      if (Math.abs(g.swayY) > 1e-4 || Math.abs(g.swayVelY) > 1e-4) {
        const ay = -7.56 * g.swayY - 2.64 * g.swayVelY;
        g.swayVelY += ay * dt;
        g.swayY += g.swayVelY * dt;
      } else {
        g.swayY = 0;
        g.swayVelY = 0;
      }

      const amp = 1 + g.breathBoost;
      const sizeScale = g.sizeScale || 1;
      const ampScale = amp * sizeScale;
      const swayXs = g.swayX * sizeScale;
      const swayYs = g.swayY * sizeScale;
      const t1 = t * 1.18;
      const t2 = t * 0.74;
      for (let i = 0; i < g.chars.length; i += 1) {
        const ch = g.chars[i];
        const phase = t1 - ch.p1Off;
        const phase2 = t2 + ch.p2Off;
        const sinP2 = Math.sin(phase2);

        const tx = Math.cos(phase * 0.86) * 0.62 * ampScale + swayXs * ch.trail;
        const ty = (Math.sin(phase) * 2.15 + sinP2 * 0.82) * ampScale + swayYs * ch.drape;
        const tz = (Math.sin(phase + 0.52) * 4.8 + Math.cos(phase2) * 1.6) * ampScale + swayXs * 0.52 * ch.drape;
        const ry = (Math.cos(phase) * 2.05 + sinP2 * 0.68) * ampScale + swayXs * 0.46;
        const rx = -Math.sin(phase + 0.34) * 1.25 * ampScale - swayYs * 0.34;
        const rz = Math.cos(phase + 0.22) * 0.38 * ampScale - swayXs * 0.11;

        ch.el.style.transform = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,${tz.toFixed(2)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
      }

      // Paint zero-shimmer supersampled breathing silk curve in exact lockstep with characters above!
      if (g.ruleCanvases && g.ruleCanvases.length) {
        for (let r = 0; r < g.ruleCanvases.length; r += 1) {
          drawSilkRuleCanvas(g.ruleCanvases[r], t, amp, g.swayX, g.swayY, dt, sizeScale);
        }
      }
    }

    silkRaf = anyActive ? requestAnimationFrame(stepSilkWave) : 0;
  };

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('resize', () => {
      invalidateLayoutMetrics();
      for (const g of silkGroups.values()) {
        g.sizeScale = readSilkSizeScale(g.node);
        for (const rc of g.ruleCanvases || []) rc.measuredW = rc.canvas.clientWidth || rc.measuredW;
      }
      lastKineticPos = NaN;
    }, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const layoutObs = new ResizeObserver(invalidateLayoutMetrics);
      if (document.body) layoutObs.observe(document.body);
      if (aboutSectionEl) layoutObs.observe(aboutSectionEl);
    }
    document.addEventListener?.('visibilitychange', () => {
      if (document.hidden) {
        if (silkRaf) {
          cancelAnimationFrame(silkRaf);
          silkRaf = 0;
        }
      } else {
        for (const g of silkGroups.values()) {
          if (g.active) {
            startSilkLoop();
            break;
          }
        }
      }
    });
  }

  // Called every animation frame at 120fps with exact damped continuous slot float & velocity!
  // Skips redundant DOM style mutations once the active slide has settled cleanly at rest.
  let lastRingX = -999;
  let lastRingOpacity = '';
  let lastAnchoredSlot = -1;
  let lastKineticPos = NaN;
  let lastKineticVel = NaN;
  let workMoving = false;
  let workMoveDir = 1;
  let workWasInView = false;
  let lastWorkFrameTime = performance.now();
  const syncKineticWorkUi = (continuousPos, velocity = 0, force = false) => {
    const count = slideHeaders.length;
    if (!count) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastWorkFrameTime) / 1000));
    lastWorkFrameTime = now;
    if (!force && !workMoving
      && Math.abs(continuousPos - lastKineticPos) < 1e-4
      && Math.abs(velocity) < 1e-4
      && Math.abs(lastKineticVel) < 1e-4) {
      return;
    }
    lastKineticPos = continuousPos;
    lastKineticVel = velocity;
    const travel = Math.min(204, cachedInnerW * 0.15);

    const nearestRaw = Math.round(continuousPos);
    const nearestIdx = ((nearestRaw % count) + count) % count;
    const distToNearest = Math.abs(continuousPos - nearestRaw);
    if (Math.abs(velocity) > 0.18) {
      workMoveDir = Math.sign(velocity);
    }
    if (Math.abs(velocity) > 0.28 || distToNearest > 0.12) {
      workMoving = true;
    } else if (workMoving && distToNearest < 0.08 && Math.abs(velocity) < 0.38) {
      workMoving = false;
      if (nearestIdx !== lastAnchoredSlot || Math.abs(velocity) > 0.008) {
        lastAnchoredSlot = nearestIdx;
        // Inject smooth physical braking momentum in direction of travel + calm swelled breathing!
        triggerSilkMomentum(slideHeaders[nearestIdx]?.wrap, {
          vx: -workMoveDir * 28.0,
          vy: -4.2,
          breath: 1.02,
        });
      }
    }

    for (let i = 0; i < count; i += 1) {
      // Shortest signed modular distance from current wheel angle to project i in [-count/2, +count/2]
      let delta = ((i - continuousPos) % count + count) % count;
      if (delta > count * 0.5) delta -= count;
      const absD = Math.abs(delta);
      const slide = slideHeaders[i];
      const { wrap, meta } = slide;

      if (absD > 0.86) {
        if (!slide.lastHidden || force) {
          slide.lastHidden = true;
          slide.lastOpacity = '0';
          slide.lastMetaOpacity = '';
          slide.lastPointer = 'none';
          slide.lastAria = 'true';
          slide.lastFilter = 'none';
          wrap.style.opacity = '0';
          wrap.style.pointerEvents = 'none';
          wrap.style.filter = 'none';
          wrap.setAttribute('aria-hidden', 'true');
        }
        setSilkActive(wrap, false);
        continue;
      }

      slide.lastHidden = false;
      // Expressive fast-slow vapor-glide crossfade (ZERO letter-spacing reflow, ZERO blur-cutoff snap!)
      const t = Math.max(0, 1 - absD / 0.68);
      const rawEase = t * t * t * (t * (t * 6 - 15) + 10);
      // Snap settled slides to exact 1 so CSS opacity < 1 never flattens preserve-3d perspective!
      const ease = rawEase > 0.999 ? 1 : rawEase;
      const inv = 1 - ease;
      // Smoothly taper blur to 0 well before landing (absD < 0.065) so layer never snaps on settle!
      const blurNorm = Math.max(0, (absD - 0.065) / 0.62);
      const blur = reduceMotion ? 0 : Math.min(11, Math.pow(blurNorm, 1.55) * 14.5);
      const tx = reduceMotion ? 0 : delta * travel * (0.74 + absD * 0.26);
      const ty = reduceMotion ? 0 : -inv * 11;
      const scale = reduceMotion ? 1 : 0.95 + 0.05 * ease;

      const wrapOp = ease === 1 ? '1' : ease.toFixed(4);
      if (slide.lastOpacity !== wrapOp) {
        slide.lastOpacity = wrapOp;
        wrap.style.opacity = wrapOp;
      }
      const ptr = absD < 0.26 ? 'auto' : 'none';
      if (slide.lastPointer !== ptr) {
        slide.lastPointer = ptr;
        wrap.style.pointerEvents = ptr;
      }
      const aria = absD >= 0.34 ? 'true' : 'false';
      if (slide.lastAria !== aria) {
        slide.lastAria = aria;
        wrap.setAttribute('aria-hidden', aria);
      }
      const wrapTf = (Math.abs(tx) < 0.01 && Math.abs(ty) < 0.01 && scale > 0.9999)
        ? 'none'
        : `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      if (slide.lastTransform !== wrapTf) {
        slide.lastTransform = wrapTf;
        wrap.style.transform = wrapTf;
      }
      const flt = blur > 0.04 ? `blur(${blur.toFixed(2)}px)` : 'none';
      if (slide.lastFilter !== flt) {
        slide.lastFilter = flt;
        wrap.style.filter = flt;
      }
      const metaOp = ease === 1 ? '1' : Math.pow(ease, 1.15).toFixed(4);
      if (slide.lastMetaOpacity !== metaOp) {
        slide.lastMetaOpacity = metaOp;
        meta.style.opacity = metaOp;
      }
      const metaTf = (reduceMotion || inv < 0.001) ? '' : `translate3d(0, ${(inv * 6).toFixed(2)}px, 0)`;
      if (slide.lastMetaTransform !== metaTf) {
        slide.lastMetaTransform = metaTf;
        meta.style.transform = metaTf;
      }

      // Keep silk wave active ONLY while Work's UI is actually visible (never spin hidden rAF on Home/#footer/no-WebGL!)
      setSilkActive(wrap, workUiWasVisible && ease > 0.02);
      if (ease > 0.04 && Math.abs(velocity) > 0.04 && !reduceMotion) {
        const g = ensureSilkGroup(wrap);
        if (g) {
          g.swayVelX = Math.max(-34, Math.min(34, g.swayVelX - velocity * 17.5 * dt));
        }
      }
    }

    // Smoothly glide the luminous outer ring across pagination dots!
    if (dotsRing && dots.length === count) {
      const stepPx = 30; // 22px button + 8px gap
      const modPos = ((continuousPos % count) + count) % count;
      // When wrapping smoothly between last dot (N-1) and first dot (0), fade ring gracefully across seam
      const wrapFade = modPos > count - 1
        ? 1 - Math.sin((modPos - (count - 1)) * Math.PI)
        : 1;
      const clampedIdx = modPos > count - 0.5 ? 0 : Math.min(count - 1, modPos);
      const rx = clampedIdx * stepPx;
      if (Math.abs(rx - lastRingX) > 0.05) {
        dotsRing.style.transform = `translate3d(${rx.toFixed(2)}px, 0, 0)`;
        lastRingX = rx;
      }
      const opStr = wrapFade.toFixed(3);
      if (lastRingOpacity !== opStr) {
        lastRingOpacity = opStr;
        dotsRing.style.opacity = opStr;
      }
    }
  };

  let lastSlideHeaderLang = '';
  const renderProject = () => {
    const items = list();
    const project = items[current];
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

    // Only rebuild all 10 kinetic slide headers when language changes (avoids 400+ DOM rebuilds
    // and 10 forced layout reflows on every fast filmstrip switch!)
    if (lastSlideHeaderLang !== language) {
      lastSlideHeaderLang = language;
      slideHeaders.forEach(({ wrap, h3, typeSpan, link, linkLabel }, idx) => {
        const item = items[idx];
        if (!item) return;
        const ctaText = item.kind === 'paper' ? text.work.paperLink : text.work.link;
        setSilkTitle(h3, item.title);
        setSilkMetaText(typeSpan, item.type, 0.14, 0.34);
        link.href = item.href;
        link.setAttribute('aria-label', `${ctaText}: ${item.title}`);
        setSilkMetaText(linkLabel, ctaText, 0.56, 0.32);
        refreshSilkGroup(wrap);
      });
    }

    dots.forEach((dot, index) => {
      dot.setAttribute('aria-selected', String(index === current));
      dot.setAttribute('aria-label', items[index].title);
    });
    const prevBtn = query('[data-carousel-step="-1"]');
    const nextBtn = query('[data-carousel-step="1"]');
    if (prevBtn) prevBtn.setAttribute('aria-label', text.work.prev);
    if (nextBtn) nextBtn.setAttribute('aria-label', text.work.next);

    if (carousel) carousel.dataset.index = String(current);
    stage?.setSlot(slotCursor, current);
    lastKineticPos = NaN;
    if (!stage || reduceMotion) syncKineticWorkUi(slotCursor, 0, true);
    emit('landing-project-change');
  };

  function select(index) {
    const count = list().length;
    const target = ((index % count) + count) % count;
    if (target === current) return;
    // Shortest modular step so clicking any dot rotates cleanly in the closest direction
    let delta = ((target - current) % count + count) % count;
    if (delta > count * 0.5) delta -= count;
    slotCursor += delta;
    current = target;
    renderProject();
  }

  const move = (step) => {
    const count = list().length;
    slotCursor += step;
    current = ((slotCursor % count) + count) % count;
    renderProject();
  };

  const commitSlotCursor = (targetCursor) => {
    const count = list().length;
    if (!count || !Number.isFinite(targetCursor)) return;
    slotCursor = Math.round(targetCursor);
    current = ((slotCursor % count) + count) % count;
    renderProject();
  };

  // The CRT auto-cycles while resting on Home; adopt its live project so the
  // centered film frame, title and dots are already in sync when entering Work.
  const syncProjectFromStage = (index) => {
    const count = list().length;
    if (!count) return;
    const target = ((index % count) + count) % count;
    if (target === current) return;
    let delta = ((target - current) % count + count) % count;
    if (delta > count * 0.5) delta -= count;
    slotCursor += delta;
    current = target;
    renderProject();
  };

  for (const btn of queryAll('[data-carousel-step]')) {
    btn.addEventListener('click', () => move(Number(btn.dataset.carouselStep) || 1));
  }

  // Global capture-phase horizontal trackpad/wheel carousel controller:
  // Always preventDefault() on horizontal-dominant swipes from the VERY FIRST 1px tick so macOS Chrome/Safari
  // NEVER hijacks two-finger swipes into Browser Back/Forward navigation, while gliding 1 project per swipe!
  if (carousel && typeof window.addEventListener === 'function') {
    const horizSwipe = { accum: 0, locked: false, lockedAt: 0, lastAt: 0, dir: 0, absorbed: 0, prevAbs: 0, resetTimer: 0 };
    const clearHorizDrag = () => {
      horizSwipe.accum = 0;
      stage?.setDrag?.(0);
    };
    window.addEventListener('wheel', (event) => {
      if (event.ctrlKey || event.metaKey) return;
      const absX = Math.abs(event.deltaX || 0);
      const absY = Math.abs(event.deltaY || 0);
      if (absX <= 0.3 || absX <= absY * 0.80) return;

      // Always block horizontal browser history back/forward swipe across the entire showcase!
      event.preventDefault();

      const vh = stableViewportHeight();
      const sy = window.scrollY || 0;
      const inWorkZone = sy >= vh * 0.60 && sy <= vh * 1.55;
      if (!inWorkZone) return;

      const factor = event.deltaMode === 1 ? 36 : event.deltaMode === 2 ? (window.innerWidth || 1200) : 1;
      const dx = event.deltaX * factor;
      const absDx = Math.abs(dx);
      const dir = Math.sign(dx);
      if (!dir) return;

      const now = performance.now();
      const gap = now - horizSwipe.lastAt;
      const prevAbs = horizSwipe.prevAbs;
      horizSwipe.prevAbs = absDx;
      horizSwipe.lastAt = now;

      clearTimeout(horizSwipe.resetTimer);
      horizSwipe.resetTimer = setTimeout(clearHorizDrag, 145);

      if (gap > 165 || (horizSwipe.dir && dir !== horizSwipe.dir)) {
        horizSwipe.locked = false;
        horizSwipe.accum = 0;
        horizSwipe.absorbed = 0;
      }
      horizSwipe.dir = dir;

      if (horizSwipe.locked) {
        const elapsed = now - horizSwipe.lockedAt;
        // Distinguish a genuine rapid re-swipe / fast horizontal wheel burst from macOS trackpad inertia tail
        const freshReSwipe = elapsed > 125 && absDx > Math.max(prevAbs * 1.4, 24);
        const sustainedPush = elapsed > 260 && horizSwipe.absorbed > 180;
        if (!freshReSwipe && !sustainedPush) {
          horizSwipe.absorbed += absDx;
          return;
        }
        horizSwipe.locked = false;
        horizSwipe.accum = 0;
        horizSwipe.absorbed = 0;
      }

      horizSwipe.accum += dx;
      // Live tactile film-strip follow while fingers are gliding toward the step threshold
      if (!reduceMotion && Math.abs(horizSwipe.accum) < 32) {
        stage?.setDrag?.(Math.max(-0.34, Math.min(0.34, horizSwipe.accum / 160)), true);
      }
      if (Math.abs(horizSwipe.accum) >= 32) {
        clearTimeout(horizSwipe.resetTimer);
        const swipeDir = horizSwipe.accum > 0 ? 1 : -1;
        // Scale physical impulse smoothly with swipe strength so fast horizontal wheel/trackpad flicks
        // start fast and decelerate monotonically instead of stuttering step-pause-step!
        const impulseVel = swipeDir * Math.min(10.5, 2.8 + Math.max(0, absDx - 28) * 0.085);
        if (stage?.coastImpulse) {
          const targetSlot = stage.coastImpulse(swipeDir, impulseVel);
          commitSlotCursor(targetSlot);
        } else {
          stage?.setDrag?.(0, false);
          move(swipeDir);
        }
        horizSwipe.accum = 0;
        horizSwipe.locked = true;
        horizSwipe.lockedAt = now;
        horizSwipe.absorbed = 0;
      }
    }, { passive: false, capture: true });
  }

  if (carousel) {
    carousel.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
    });

    // Coalesce non-dragging film-frame raycasting to at most once per animation frame
    let filmHoverRaf = 0;
    let filmHoverX = 0;
    let filmHoverY = 0;
    let filmHoverBlocked = false;
    let wasOverFilmFrame = false;
    const runFilmHoverTest = () => {
      filmHoverRaf = 0;
      if (drag) return;
      const over = !filmHoverBlocked && Boolean(stage?.hitTestFilmFrame(filmHoverX, filmHoverY));
      if (over !== wasOverFilmFrame) {
        wasOverFilmFrame = over;
        carousel.classList.toggle('over-frame', over);
      }
    };

    let drag = null;
    const span = () => (carousel.clientWidth || 900) * 0.42;
    const VEL_WINDOW_MS = 85;
    const sampleDragVelocity = (samples, now) => {
      if (!samples.length) return 0;
      const last = samples[samples.length - 1];
      // If the hand braked to rest before releasing, physical coast momentum has bled off
      if (now - last.t > 90) return 0;
      let oldest = samples[0];
      for (let i = samples.length - 1; i >= 0; i -= 1) {
        oldest = samples[i];
        if (last.t - oldest.t >= 28) break;
      }
      const dt = (last.t - oldest.t) / 1000;
      if (dt < 0.012) return 0;
      return (last.x - oldest.x) / dt;
    };

    carousel.addEventListener('pointerdown', (event) => {
      if (event.target.closest('a, button')) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const now = performance.now();
      drag = {
        pointerId: event.pointerId,
        pointerType: event.pointerType || 'mouse',
        startX: event.clientX,
        startY: event.clientY,
        axis: null,
        offset: 0,
        samples: [{ x: event.clientX, t: now }],
      };
      try { carousel.setPointerCapture?.(event.pointerId); } catch { /* synthetic events */ }
    });
    carousel.addEventListener('pointermove', (event) => {
      if (!drag) {
        filmHoverX = event.clientX;
        filmHoverY = event.clientY;
        filmHoverBlocked = Boolean(event.target.closest('a, button'));
        if (!filmHoverRaf && typeof requestAnimationFrame === 'function') {
          filmHoverRaf = requestAnimationFrame(runFilmHoverTest);
        }
        return;
      }
      if (event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.axis) {
        if (drag.pointerType === 'mouse') {
          if (Math.hypot(dx, dy) > 5) drag.axis = 'x';
        } else if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
          drag.axis = Math.abs(dx) >= Math.abs(dy) * 0.88 ? 'x' : 'y';
        }
        if (drag.axis === 'x') {
          carousel.classList.add('is-dragging');
          if (wasOverFilmFrame) {
            wasOverFilmFrame = false;
            carousel.classList.remove('over-frame');
          }
        }
      }
      if (drag.axis !== 'x') return;
      event.preventDefault();
      const now = performance.now();
      drag.offset = dx;
      drag.samples.push({ x: event.clientX, t: now });
      while (drag.samples.length > 2 && now - drag.samples[0].t > VEL_WINDOW_MS) {
        drag.samples.shift();
      }
      stage?.setDrag(-dx / span(), true);
    });
    carousel.addEventListener('pointerleave', () => {
      if (filmHoverRaf) {
        cancelAnimationFrame(filmHoverRaf);
        filmHoverRaf = 0;
      }
      if (wasOverFilmFrame) {
        wasOverFilmFrame = false;
        carousel.classList.remove('over-frame');
      }
    });
    const finishDrag = (event) => {
      if (!drag || (event && event.pointerId !== drag.pointerId)) return;
      const { offset, axis, samples } = drag;
      drag = null;
      carousel.classList.remove('is-dragging');
      const now = performance.now();
      const s = Math.max(120, span());
      if (axis === 'x') {
        const dragSlots = -offset / s;
        const velPx = sampleDragVelocity(samples, now);
        const slotVel = Math.max(-16, Math.min(16, -velPx / s));
        if (stage?.releaseDrag) {
          // Stage computes exact monotonic exponential-decay trajectory starting at true release velocity
          const targetSlot = stage.releaseDrag(slotVel, { minDragSlots: dragSlots, maxJump: 6 });
          if (targetSlot !== slotCursor) {
            commitSlotCursor(targetSlot);
          }
        } else {
          const projected = dragSlots + slotVel * 0.20;
          let steps = Math.round(projected);
          if (steps === 0) {
            if (Math.abs(slotVel) >= 1.35) steps = Math.sign(slotVel);
            else if (Math.abs(dragSlots) >= 0.22) steps = Math.sign(dragSlots);
          }
          steps = Math.max(-4, Math.min(4, steps));
          stage?.setDrag(0, false);
          if (steps !== 0) move(steps);
        }
      } else {
        stage?.setDrag(0, false);
        if (!axis && event?.type === 'pointerup') {
          const hit = stage?.hitTestFilmFrame(event.clientX, event.clientY);
          if (hit) {
            const project = list()[hit.projectIndex];
            if (project?.href) {
              if (hit.projectIndex !== current) select(hit.projectIndex);
              window.open(project.href, '_blank', 'noopener,noreferrer');
            }
          }
        }
      }
    };
    carousel.addEventListener('pointerup', finishDrag);
    carousel.addEventListener('pointercancel', finishDrag);
    carousel.addEventListener('lostpointercapture', () => finishDrag());
  }

  // Pre-bake cold-press 300gsm cotton-rag fiber relief tile ONCE on offscreen canvas
  // (replaces costly CPU SVG feTurbulence+feDiffuseLighting so Work -> About composites at locked 120fps!)
  let cottonTileBaked = false;
  const bakeCottonPaperTile = () => {
    if (cottonTileBaked) return;
    cottonTileBaked = true;
    const aboutEl = typeof document.getElementById === 'function' ? document.getElementById('about') : null;
    if (!aboutEl || typeof document.createElement !== 'function') return;
    const c = document.createElement('canvas');
    if (typeof c.getContext !== 'function') return;
    const size = 256;
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    // Deterministic seeded noise for seamless tileable embossed cotton-rag tooth
    let seed = 19840520;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const hmap = new Float32Array(size * size);
    // Tileable 3-octave value noise
    const addOctave = (grid, amp) => {
      const vals = new Float32Array(grid * grid);
      for (let i = 0; i < vals.length; i += 1) vals[i] = rnd();
      const step = size / grid;
      for (let y = 0; y < size; y += 1) {
        const gy = y / step;
        const y0 = Math.floor(gy) % grid;
        const y1 = (y0 + 1) % grid;
        const fy = gy - Math.floor(gy);
        const sy = fy * fy * (3 - 2 * fy);
        for (let x = 0; x < size; x += 1) {
          const gx = x / step;
          const x0 = Math.floor(gx) % grid;
          const x1 = (x0 + 1) % grid;
          const fx = gx - Math.floor(gx);
          const sx = fx * fx * (3 - 2 * fx);
          const v0 = vals[y0 * grid + x0] * (1 - sx) + vals[y0 * grid + x1] * sx;
          const v1 = vals[y1 * grid + x0] * (1 - sx) + vals[y1 * grid + x1] * sx;
          hmap[y * size + x] += (v0 * (1 - sy) + v1 * sy) * amp;
        }
      }
    };
    addOctave(16, 0.55);
    addOctave(32, 0.30);
    addOctave(64, 0.15);
    // Directional warm top-left embossing relief matching feDiffuseLighting look
    for (let y = 0; y < size; y += 1) {
      const ym = ((y - 1 + size) % size) * size;
      const yp = ((y + 1) % size) * size;
      const row = y * size;
      for (let x = 0; x < size; x += 1) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;
        const dx = hmap[row + xp] - hmap[row + xm];
        const dy = hmap[yp + x] - hmap[ym + x];
        const shade = Math.max(-1, Math.min(1, (-dx * 0.72 - dy * 0.72) * 3.8));
        const idx = (row + x) * 4;
        if (shade >= 0) {
          d[idx] = 255; d[idx + 1] = 252; d[idx + 2] = 244; d[idx + 3] = Math.round(shade * 64);
        } else {
          d[idx] = 98; d[idx + 1] = 80; d[idx + 2] = 58; d[idx + 3] = Math.round(-shade * 68);
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    // Subtle organic cotton-rag fibers & warm deckle pulp speckles baked into the single cached tile
    ctx.lineWidth = 0.75;
    for (let i = 0; i < 240; i += 1) {
      const x = rnd() * size;
      const y = rnd() * size;
      const len = 4 + rnd() * 10;
      const a = rnd() * Math.PI * 2;
      ctx.strokeStyle = rnd() > 0.5 ? 'rgba(110, 90, 66, 0.12)' : 'rgba(255, 252, 245, 0.18)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    for (let i = 0; i < 420; i += 1) {
      const x = rnd() * size;
      const y = rnd() * size;
      ctx.fillStyle = rnd() > 0.55 ? 'rgba(74, 56, 38, 0.12)' : 'rgba(255, 253, 248, 0.16)';
      ctx.fillRect(x, y, 1.2, 1.2);
    }
    try {
      if (typeof c.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        c.toBlob((blob) => {
          if (!blob) return;
          aboutEl.style.setProperty('--cotton-tile', `url("${URL.createObjectURL(blob)}")`);
        }, 'image/png');
      } else {
        aboutEl.style.setProperty('--cotton-tile', `url("${c.toDataURL('image/png')}")`);
      }
    } catch { /* fallback remains active */ }
  };

  // Wait for the local display faces before scenes paint their first canvas textures.
  const ensureDisplayFonts = async () => {
    if (!document.fonts?.load) return;
    try {
      const ipaFont = document.documentElement.dataset.fontSource === 'ipa';
      await Promise.all([
        document.fonts.load('400 64px "STIX Two Text"', 'WANG HAO'),
        document.fonts.load('italic 400 64px "STIX Two Text"', 'WANG HAO'),
        ...(ipaFont ? [] : [document.fonts.load('400 64px "LXGW Neo ZhiSong"', '王昊上海欢迎')]),
        document.fonts.load('400 64px "Sarasa Mono SC"', '信号同步中点击弹出软盘重新载入'),
      ]);
    } catch { /* fall back to system fonts */ }
  };

  // --- Real Three.js PBR 3D Paper Envelope & Unfolding Letter Experience ---
  let paperEnvelopePromise = null;
  const startPaperEnvelope = () => {
    if (paperEnvelopePromise) return paperEnvelopePromise;
    paperEnvelopePromise = (async () => {
      const hostLink = query('[data-dossier-envelope]');
      const envelopeCanvas = query('[data-envelope-canvas]');
      const theater = query('[data-dossier-theater]');
      if (!hostLink || !envelopeCanvas) return null;
      try {
        await ensureDisplayFonts();
        const { initPaperEnvelope } = await import('./scene/paper-envelope.mjs?v=crt-stage-157');
        paperEnvelope = initPaperEnvelope({
          hostLink,
          canvas: envelopeCanvas,
          theater,
          getCopy: () => ({ ...copy(), language }),
          reduceMotion,
        });
        if (paperEnvelope) {
          body?.classList.add('envelope-3d-ready');
          invalidateLayoutMetrics();
          paperEnvelope.resize?.();
        } else if (startAtFooter) {
          document.documentElement?.classList?.remove('landing-footer');
        }
        return paperEnvelope;
      } catch (error) {
        if (startAtFooter) document.documentElement?.classList?.remove('landing-footer');
        console.warn('3D archival paper envelope unavailable; using paper card fallback:', error);
        return null;
      }
    })();
    return paperEnvelopePromise;
  };

  // Apply cohesive Home/Work silk-air breathing wave to the Contact finale headline
  const applySilkHeadline = (node) => {
    if (!node || reduceMotion || typeof document.createElement !== 'function') return;
    const rawHtml = node.innerHTML;
    const parts = rawHtml.split(/<br\s*\/?>/i);
    const plain = parts.map((p) => p.replace(/<[^>]+>/g, '')).join(' ');
    node.setAttribute('aria-label', plain);
    node.textContent = '';
    parts.forEach((part, rowIdx) => {
      if (rowIdx > 0) node.appendChild(document.createElement('br'));
      const emMatch = part.match(/^\s*<em>([\s\S]*)<\/em>\s*$/i);
      const container = emMatch ? document.createElement('em') : document.createDocumentFragment();
      const text = emMatch ? emMatch[1] : part.replace(/<[^>]+>/g, '');
      const chars = [...text];
      const spanMax = Math.max(1, chars.length - 1);
      chars.forEach((ch, charIdx) => {
        const span = document.createElement('span');
        span.className = 'work-char';
        span.setAttribute('aria-hidden', 'true');
        span.style?.setProperty?.('--u', (charIdx / spanMax).toFixed(4));
        span.style?.setProperty?.('--row', String(rowIdx));
        span.textContent = ch === ' ' ? '\u00a0' : ch;
        container.appendChild(span);
      });
      node.appendChild(container);
    });
  };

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
    for (const link of queryAll('a[href^="./licenses.html"], a[href^="licenses.html"]')) {
      link.setAttribute('href', `./licenses.html?lang=${language}`);
    }
    for (const node of queryAll('[data-copy-html]')) {
      const value = pick(text, node.dataset.copyHtml);
      if (typeof value === 'string') node.innerHTML = value;
    }
    for (const node of queryAll('[data-silk-headline]')) {
      applySilkHeadline(node);
      refreshSilkGroup(node);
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
    invalidateLayoutMetrics();
    stage?.setContent({ projects: list(), language, hero: heroSpec() });
    paperEnvelope?.refreshLanguage?.();
    metalPlaque?.refreshLanguage?.();
    emit('landing-language-change');
  };

  const heroSpec = () => ({
    lines: copy().hero.lines.map((line, index) => ({ text: line, accent: index === 1 })),
    note: copy().hero.note,
    size: language === 'zh' ? 356 : 334,
    leading: language === 'zh' ? 1.08 : 0.91,
  });

  query('[data-lang-toggle]')?.addEventListener('click', () => {
    languageLocked = true;
    applyLanguage(language === 'zh' ? 'en' : 'zh');
  });

  // --- Scroll & Stage Bridge ---------------------------------------------
  const sections = queryAll('main section[id]');
  const navLinks = queryAll('[data-nav]');
  let targetScroll = 0;

  const sCurve = (t) => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
  };

  let handheldPaperStarted = false;
  let handheldMetalStarted = false;
  let offscreenScenesArmed = false;
  const idleWarmTimers = [];
  const clearIdleWarmTimers = () => {
    while (idleWarmTimers.length) clearTimeout(idleWarmTimers.pop());
  };
  const ensureOffscreenScenes = () => {
    if (offscreenScenesArmed) return;
    offscreenScenesArmed = true;
    clearIdleWarmTimers();
    bakeCottonPaperTile();
    if (!isHandheld) {
      Promise.resolve(startPaperEnvelope())
        .then((env) => env?.warmUp?.())
        .catch(() => {});
      Promise.resolve(startContactExperience())
        .then((plaque) => plaque?.warmUp?.())
        .catch(() => {});
    }
  };
  const armHandheldScenes = (viewport) => {
    if (!isHandheld) return;
    if (!handheldPaperStarted && aboutSectionEl) {
      if (aboutSectionEl.getBoundingClientRect().top <= viewport + 320) {
        handheldPaperStarted = true;
        bakeCottonPaperTile();
        Promise.resolve(startPaperEnvelope())
          .then(() => paperEnvelope?.warmUp?.())
          .catch(() => {});
      }
    }
    if (!handheldMetalStarted) {
      const contactEl = document.getElementById('contact');
      if (contactEl && contactEl.getBoundingClientRect().top <= viewport + 200) {
        handheldMetalStarted = true;
        Promise.resolve(startContactExperience())
          .then(() => metalPlaque?.warmUp?.())
          .catch(() => {});
      }
    }
  };
  const cachedVars = { dolly: '', workUi: '', aboutEnter: '', carouselOpacity: '' };
  let currentWorkUi = 0;
  let currentCover = 1;
  let currentCrtBoot = 0;
  let paperSettled = false;
  let wasInWork = false;
  let wasOnPaper = false;
  const isWebglReady = () => Boolean(body?.classList?.contains('webgl-ready'));
  const clearScrollInlineStyles = () => {
    cachedVars.dolly = '';
    cachedVars.workUi = '';
    cachedVars.aboutEnter = '';
    cachedVars.carouselOpacity = '';
    if (heroCueEl?.style) {
      heroCueEl.style.opacity = '';
      heroCueEl.style.transform = '';
    }
    if (carousel?.style) carousel.style.opacity = '';
    if (titleStage?.style) titleStage.style.transform = '';
    if (carouselRail?.style) carouselRail.style.transform = '';
    if (aboutSectionEl?.style) aboutSectionEl.style.transform = '';
  };
  const syncCarouselOpacity = () => {
    if (!carousel || !isWebglReady()) return;
    const bootFade = Math.max(0, Math.min(1, 1 - currentCrtBoot * 3));
    const op = (currentWorkUi * currentCover * bootFade).toFixed(3);
    if (cachedVars.carouselOpacity !== op) {
      cachedVars.carouselOpacity = op;
      carousel.style.opacity = op;
    }
  };

  const onScroll = () => {
    if (layoutCacheDirty) refreshLayoutMetrics();
    const viewport = stableViewportHeight();
    targetScroll = window.scrollY || 0;
    if (!startAtFooter && !offscreenScenesArmed && targetScroll > viewport * 1.15) {
      ensureOffscreenScenes();
    }
    armHandheldScenes(viewport);
    // Native scrollbar / touch scroll into CRT wakes the CRT & seats an ejected floppy automatically!
    if (stage && targetScroll > 12 && targetScroll < viewport * 1.4) {
      stage.ensureDiskInserted?.();
      if (!stage.powered) wakeMacintoshCrt();
    }
    const webglActive = isWebglReady();
    const dolly = Math.min(1, targetScroll / viewport);
    // Zero-dead-scroll continuous cinema:
    // 0.00..1.00 vh: Hero -> Dolly into CRT -> Work film ring
    // 1.00..1.08 vh: Crisp Work showcase landing detent
    // 1.08..2.20 vh: Continuous zoom into active 35mm frame -> razor-sharp 2K flat display
    // 2.20..3.20 vh: Immediate CRT-framed About emergence -> full archival paper spread
    const workExit = Math.min(1, Math.max(0, (targetScroll - viewport * 1.08) / (viewport * 1.12)));
    const workUiIn = sCurve((dolly - 0.72) / 0.28);
    const workUiOut = 1 - sCurve(workExit / 0.26);
    const workUi = workUiIn * workUiOut;
    currentWorkUi = workUi;
    // Drive scroll-coupled transforms/opacity directly on leaf nodes ONLY when WebGL stage is active
    // (preserves body:not(.webgl-ready) readable document fallback and prefers-reduced-motion: reduce!).
    if (webglActive) {
      const dollyKey = dolly.toFixed(3);
      if (heroCueEl && cachedVars.dolly !== dollyKey) {
        cachedVars.dolly = dollyKey;
        heroCueEl.style.opacity = String(Math.max(0, 1 - dolly * 3.1).toFixed(3));
        heroCueEl.style.transform = reduceMotion ? '' : `translate3d(${(-dolly * 28).toFixed(2)}vw, 0, 0)`;
      }
      const workUiKey = workUi.toFixed(3);
      if (cachedVars.workUi !== workUiKey) {
        cachedVars.workUi = workUiKey;
        const invWorkUi = 1 - workUi;
        if (titleStage) titleStage.style.transform = reduceMotion ? '' : `translate3d(0, ${(invWorkUi * 16).toFixed(2)}px, 0)`;
        if (carouselRail) carouselRail.style.transform = reduceMotion ? '' : `translate3d(0, ${(invWorkUi * 12).toFixed(2)}px, 0)`;
        syncCarouselOpacity();
      }
    }
    const inWorkNow = dolly >= 0.72;
    if (inWorkNow !== wasInWork) {
      wasInWork = inWorkNow;
      body?.classList.toggle('in-work', inWorkNow);
    }
    // Fire a living physical momentum breath-swell the exact moment Work's title condenses into view!
    if (workUi > 0.78 && !workWasInView) {
      workWasInView = true;
      lastAnchoredSlot = current;
      triggerSilkMomentum(slideHeaders[current]?.wrap, { vx: 0, vy: -11.5, breath: 0.96 });
    } else if (workUi < 0.32) {
      workWasInView = false;
    }
    stage?.setScroll(dolly);
    stage?.setWorkExit?.(workExit);

    const about = aboutSectionEl || (typeof document.getElementById === 'function' ? document.getElementById('about') : null);
    if (!about) return;
    // Use cached document offset (updated on resize / ResizeObserver) to avoid per-scroll layout reflow
    const aboutTop = cachedHasAbout ? (cachedAboutTop - targetScroll) : about.getBoundingClientRect().top;
    const aboutBottom = cachedHasAbout ? (aboutTop + cachedAboutHeight) : about.getBoundingClientRect().bottom;
    const onPaper = aboutTop <= 48 && aboutBottom > 56;
    if (onPaper !== wasOnPaper) {
      wasOnPaper = onPaper;
      body?.classList.toggle('on-paper', onPaper);
    }

    // Drive #about's entrance via direct non-inherited transform (NEVER mutate a custom property
    // like --about-enter on #about per scroll frame, which cascades StyleRecalc & --cotton-tile
    // across every descendant and inline SVG inside #about for ~13ms/frame!)
    const aboutEnterValue = sCurve(1 - aboutTop / (viewport * 0.90));
    const settled = aboutEnterValue >= 0.9995;
    if (webglActive) {
      const aboutTransform = (settled || reduceMotion) ? '' : `translate3d(0, ${((1 - aboutEnterValue) * 40).toFixed(2)}px, 0)`;
      if (cachedVars.aboutEnter !== aboutTransform) {
        cachedVars.aboutEnter = aboutTransform;
        about.style.transform = aboutTransform;
      }
    }
    // Release the compositor layer once the paper has landed, keeping the 3D silk
    // headline glyphs crisp at rest without changing the entrance choreography.
    if (paperSettled !== settled) {
      paperSettled = settled;
      about.classList.toggle('paper-settled', settled);
    }

    if (!stage) return;
    const cover = sCurve(aboutTop / (viewport * 0.44));
    currentCover = cover;
    syncCarouselOpacity();
    stage.setFade(cover);
    stage.setActive(aboutTop > 0);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { invalidateLayoutMetrics(); onScroll(); }, { passive: true });

  // Track interactive Macintosh hardware hover & clicks (Screen, Keyboard, Mouse, Power Switch!)
  const enterWorkFromHardware = () => {
    clearEnterWorkTimer();
    const dest = stableViewportHeight() * 1.04;
    stage?.ensureDiskInserted?.();
    if (stage && !stage.powered) {
      wakeMacintoshCrt(1500);
    }
    cinemaGlideTo(dest, 1500);
  };

  // Coalesce high-frequency pointermove hardware raycasting to at most once per animation frame!
  let hwHoverRaf = 0;
  let hwPointerX = 0;
  let hwPointerY = 0;
  let hwBlockedByUi = false;
  let wasOverCrt = false;
  const runHwHoverTest = () => {
    hwHoverRaf = 0;
    if (stage && (window.scrollY || 0) < stableViewportHeight() * 0.72 && !hwBlockedByUi) {
      const hit = stage.hitTestHardware?.(hwPointerX, hwPointerY);
      stage.setHoveredKey?.(hit?.part === 'keyboard' ? hit.keyMesh : null);
      const over = Boolean(hit);
      if (over !== wasOverCrt) {
        wasOverCrt = over;
        body?.classList.toggle('over-crt', over);
      }
    } else {
      stage?.setHoveredKey?.(null);
      if (wasOverCrt) {
        wasOverCrt = false;
        body?.classList.remove('over-crt');
      }
    }
  };

  window.addEventListener('pointermove', (event) => {
    // Touch scrolling should move the page, never the desktop-style pointer parallax camera.
    if (event.pointerType === 'touch') return;
    if (!reduceMotion) {
      stage?.setPointer((event.clientX / (cachedInnerW || 1)) * 2 - 1, (event.clientY / (window.innerHeight || 1)) * 2 - 1);
    }
    hwPointerX = event.clientX;
    hwPointerY = event.clientY;
    hwBlockedByUi = Boolean(event.target?.closest?.('header, a, button'));
    if (!hwHoverRaf && typeof requestAnimationFrame === 'function') {
      hwHoverRaf = requestAnimationFrame(runHwHoverTest);
    }
  }, { passive: true });

  window.addEventListener('click', (event) => {
    if (event.target?.closest?.('header, a, button')) return;
    if (!stage || stage.booting || (window.scrollY || 0) >= stableViewportHeight() * 0.72) return;
    const hit = stage.hitTestHardware?.(event.clientX, event.clientY);
    if (!hit) return;
    if (hit.part === 'power') {
      if (stage.powered) {
        stage.togglePower(false);
      } else {
        // Turning back ON via the Power Switch boots strictly inside the 3D Macintosh CRT on Home!
        stage.powerOnBoot?.();
      }
    } else if (hit.part === 'drive') {
      stage.toggleDisk?.();
    } else if (hit.part === 'keyboard') {
      stage.pressKey(hit.keyMesh);
      clearTimeout(enterWorkTimer);
      enterWorkTimer = setTimeout(enterWorkFromHardware, 260);
    } else if (hit.part === 'mouse') {
      stage.pressMouse();
      clearTimeout(enterWorkTimer);
      enterWorkTimer = setTimeout(enterWorkFromHardware, 240);
    } else if (hit.part === 'screen') {
      enterWorkFromHardware();
    }
  });

  if (typeof IntersectionObserver !== 'undefined' && sections.length) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of navLinks) link.classList.toggle('active', link.dataset.nav === entry.target.id);
      }
    }, { rootMargin: '-35% 0px -55% 0px' });
    for (const section of sections) observer.observe(section);

    const revealNodes = queryAll('[data-reveal]');
    if (startAtFooter) {
      for (const node of revealNodes) node.classList.add('is-visible');
    }
    if (revealNodes.length && !reduceMotion) {
      body?.classList.add('reveal-ready');
      const revealObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      for (const node of revealNodes) revealObserver.observe(node);
    }

    // Re-armable physical silk momentum observer for About & Contact headlines:
    // every time scrolling arrives at a section, its headline breathes deeper with smooth
    // vertical follow-through inertia before calming organically to its resting rhythm!
    const silkHeadlines = queryAll('[data-silk-headline]');
    if (silkHeadlines.length && !reduceMotion) {
      const armed = new WeakMap();
      let lastSilkScrollY = window.scrollY || 0;
      let firstSilkPass = true;
      for (const el of silkHeadlines) armed.set(el, true);
      const silkObserver = new IntersectionObserver((entries) => {
        const curY = window.scrollY || 0;
        const dirY = curY >= lastSilkScrollY ? -1 : 1;
        lastSilkScrollY = curY;
        const suppressEntrance = startAtFooter && firstSilkPass;
        for (const entry of entries) {
          setSilkActive(entry.target, entry.isIntersecting);
          if (entry.isIntersecting) {
            if (armed.get(entry.target)) {
              armed.set(entry.target, false);
              if (!suppressEntrance) {
                triggerSilkMomentum(entry.target, { vx: 0, vy: dirY * 11.0, breath: 0.96 });
              }
            }
          } else {
            armed.set(entry.target, true);
          }
        }
        firstSilkPass = false;
      }, { threshold: 0.25 });
      for (const el of silkHeadlines) silkObserver.observe(el);
    }
  }

  // --- Stage -------------------------------------------------------------
  const releaseBootVeil = () => {
    document.documentElement?.classList?.remove('is-booting');
    body?.classList?.remove('booting');
  };

  let workUiWasVisible = false;
  const startStage = async () => {
    if (!stageCanvas) {
      releaseBootVeil();
      return;
    }
    const bootFailsafe = setTimeout(() => {
      if (!stage && !startAtFooter) releaseBootVeil();
    }, 3500);
    try {
      const { createStage } = await import('./scene/stage.mjs?v=crt-stage-157');
      clearTimeout(bootFailsafe);
      let lastCrtBoot = -1;
      stage = await createStage({
        canvas: stageCanvas,
        reduceMotion,
        onHeroProjectChange: syncProjectFromStage,
        onCarouselFrame: ({ position, velocity = 0, crtBoot = 0, dolly = 0 }) => {
          // Only drive the Work typography/rule canvases while Work's UI is actually visible
          // (zero wasted DOM transforms or 2D canvas redraws on Home or during Work -> About!).
          if (dolly > 0.58 && currentWorkUi > 0.002) {
            const entered = !workUiWasVisible;
            workUiWasVisible = true;
            syncKineticWorkUi(position, velocity, entered);
          } else if (workUiWasVisible) {
            workUiWasVisible = false;
            for (const { wrap } of slideHeaders) setSilkActive(wrap, false);
          }
          if (Math.abs(crtBoot - lastCrtBoot) > 0.004) {
            lastCrtBoot = crtBoot;
            currentCrtBoot = crtBoot;
            syncCarouselOpacity();
          }
        },
      });
      body.classList.add('webgl-ready');
      invalidateLayoutMetrics();
      if (stage.booting && !startAtFooter) {
        body.classList.add('booting');
        let skipOnce = null;
        const finishBoot = () => {
          if (skipOnce) {
            window.removeEventListener('pointerdown', skipOnce);
            window.removeEventListener('wheel', skipOnce);
            window.removeEventListener('keydown', skipOnce);
            skipOnce = null;
          }
          stage?.skipBoot();
          releaseBootVeil();
        };
        // Release header fade-in right as the optical boot-to-Hero cross-dissolve completes
        const headerTimer = setTimeout(releaseBootVeil, 1040);
        const bootTimer = setTimeout(finishBoot, 1380);
        skipOnce = () => {
          clearTimeout(headerTimer);
          clearTimeout(bootTimer);
          finishBoot();
        };
        window.addEventListener('pointerdown', skipOnce, { passive: true });
        window.addEventListener('wheel', skipOnce, { passive: true });
        window.addEventListener('keydown', skipOnce);
      } else {
        stage?.skipBoot();
        if (!startAtFooter) releaseBootVeil();
      }
      stage.setContent({ projects: list(), language, hero: heroSpec() });
      stage.setSlot(slotCursor, current);
      syncKineticWorkUi(slotCursor);
    } catch (error) {
      clearTimeout(bootFailsafe);
      console.warn('WebGL stage unavailable; using the document fallback:', error);
      body?.classList.remove('webgl-ready');
      clearScrollInlineStyles();
      if (!startAtFooter) releaseBootVeil();
      stageCanvas.classList?.add('stage-fallback');
    }
    // Ordinary fresh loads begin on Home (y = 0); #footer deep links land at the footer.
    if (typeof window.scrollTo === 'function') {
      if (startAtFooter) keepFooterInView();
      else if ((window.scrollY || 0) > 0) window.scrollTo(0, 0);
    }
    onScroll();
  };

  // --- Contact Full-Bleed 3D Architectural CNC Titanium Gallery Stage ----
  let contactExperiencePromise = null;
  const startContactExperience = () => {
    if (contactExperiencePromise) return contactExperiencePromise;
    contactExperiencePromise = (async () => {
      const contactSection = typeof document.getElementById === 'function' ? document.getElementById('contact') : null;
      const metalCanvas = query('[data-metal-canvas]');
      const metalSlot = query('[data-metal-slot]');
      if (!contactSection || !metalCanvas) return null;
      try {
        await ensureDisplayFonts();
        const { initMetalPlaque } = await import('./scene/metal-plaque.mjs?v=crt-stage-157');
        metalPlaque = initMetalPlaque({
          section: contactSection,
          canvas: metalCanvas,
          slotEl: metalSlot,
          getCopy: () => ({ ...copy(), language }),
          reduceMotion,
        });
        if (metalPlaque) {
          body?.classList.add('metal-3d-ready');
          invalidateLayoutMetrics();
          metalPlaque.resize?.();
          if (startAtFooter) metalPlaque.warmUp?.();
        } else if (startAtFooter) {
          document.documentElement?.classList?.remove('landing-footer');
        }
        return metalPlaque;
      } catch (error) {
        if (startAtFooter) document.documentElement?.classList?.remove('landing-footer');
        console.warn('3D CNC titanium studio unavailable; using fallback card:', error);
        return null;
      }
    })();
    return contactExperiencePromise;
  };

  const scheduleIdleWarmups = () => {
    // Phones initialize About / Contact only as they approach (see armHandheldScenes)
    // and #footer deep-links manage their own Contact-first init sequence.
    if (isHandheld || startAtFooter) return;
    // Split offscreen scene creation and async WebGL shader warm-up across separate timed slices
    // strictly after Home's boot completes, while leaving offscreenScenesArmed false until they run
    // so early nav clicks or fast scrolls can still trigger immediate ensureOffscreenScenes()!
    idleWarmTimers.push(setTimeout(() => { bakeCottonPaperTile(); }, 1420));
    idleWarmTimers.push(setTimeout(() => {
      startPaperEnvelope()
        .then((env) => env?.warmUp?.())
        .catch(() => {});
    }, 1560));
    idleWarmTimers.push(setTimeout(() => {
      offscreenScenesArmed = true;
      startContactExperience()
        .then((plaque) => plaque?.warmUp?.())
        .catch(() => {});
    }, 1920));
  };

  applyLanguage(language, false);
  if (startAtFooter) {
    pinFooterLanding();
    setTimeout(bakeCottonPaperTile, 900);
  }
  if (!startAtFooter) {
    startStage();
  } else {
    // The hero CRT stage is offscreen on a direct #footer landing; pre-reserved layout
    // keeps the page stable immediately, and the stage wakes on first interaction/idle.
    let footerStageStarted = false;
    let footerStageTimer = 0;
    const footerStageEvents = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
    const startFooterStage = () => {
      if (footerStageStarted) return;
      footerStageStarted = true;
      if (footerStageTimer) clearTimeout(footerStageTimer);
      for (const evt of footerStageEvents) window.removeEventListener?.(evt, startFooterStage);
      startStage();
    };
    footerStageTimer = setTimeout(startFooterStage, 2200);
    for (const evt of footerStageEvents) {
      window.addEventListener?.(evt, startFooterStage, { once: true, passive: true });
    }
  }
  if (!savedLanguage) {
    detectLanguageByIp().then((detected) => {
      if (detected && !languageLocked && detected !== language) {
        applyLanguage(detected, false);
      }
    });
  }
  if (!isHandheld) {
    if (startAtFooter) {
      // Contact is the only visible scene on a #footer landing; load the offscreen
      // About envelope once the titanium studio is initialized.
      Promise.resolve(startContactExperience()).then(() => startPaperEnvelope());
    }
  } else if (startAtFooter) {
    handheldPaperStarted = true;
    handheldMetalStarted = true;
    Promise.resolve(startContactExperience()).then(() => startPaperEnvelope());
  }
  scheduleIdleWarmups();
  let initialFontsLoaded = false;
  document.fonts?.ready?.then(() => {
    if (initialFontsLoaded) return;
    initialFontsLoaded = true;
    keepFooterInView();
  });
})();
