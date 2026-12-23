(function () {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const formatTime = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const attachSrc = (v) => {
    if (v.dataset.src && v.getAttribute('src') !== v.dataset.src) {
      v.muted = true;
      v.src = v.dataset.src;
    }
  };
  const playLoop = (v) => {
    attachSrc(v);
    if (!reduce) {
      v.play().catch(() => {});
    }
  };
  const loopObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        playLoop(e.target);
      } else {
        e.target.pause();
      }
    });
  }, { rootMargin: '200px 0px' });

  $$('video[data-loop]').forEach((v) => loopObserver.observe(v));

  const LANG_STORAGE_KEY = 'intact-zero-lang';
  const PAGE_TITLES = {
    en: 'INTACT-zero · Zero-Shot Sim-to-Real Robot Demonstrations',
    zh: 'INTACT-zero · 零样本 Sim-to-Real 真机演示',
  };
  let currentLang = 'en';
  let currentCotrainVersion = 'full';
  let currentRolloutKey = null;

  const COTRAIN_VERSIONS = {
    short: {
      src: 'media/previews/cotrain_short.mp4',
      poster: 'media/posters/cotrain_short_poster.jpg',
      badge: 'Highlight Take · 01:34',
      badgeZh: '精华片段 · 01:34',
      res: 'Dual-Arm AgileX Piper · 960×540',
      resZh: '双臂松灵 Piper · 960×540',
      steps: [
        {
          range: '00:00 – 00:19',
          start: 0,
          end: 19,
          title: 'Bimanual Rubik’s Cube Face Turn',
          titleZh: '双臂协同魔方单面旋转',
        },
        {
          range: '00:28 – 00:40',
          start: 28,
          end: 40,
          title: 'Upright Marker Insertion',
          titleZh: '白板笔立式插杯',
        },
        {
          range: '01:01 – 01:34',
          start: 61,
          end: 94,
          title: 'JEPA Letter Arrangement',
          titleZh: 'JEPA 字母积木排列',
        },
      ],
    },
    full: {
      src: 'media/rollouts/cotrain_3tasks.mp4',
      poster: 'media/posters/cotrain_poster.jpg?v=1',
      badge: 'Uncut Multi-Trial · 06:42',
      badgeZh: '无剪辑连续测试 · 06:42',
      res: 'Dual-Arm AgileX Piper · 1280×720',
      resZh: '双臂松灵 Piper · 1280×720',
      steps: [
        {
          range: '00:02 – 02:17',
          start: 2,
          end: 137,
          title: 'Bimanual Rubik’s Cube Face Turn',
          titleZh: '双臂协同魔方单面旋转',
        },
        {
          range: '02:29 – 03:52',
          start: 149,
          end: 232,
          title: 'Upright Marker Insertion',
          titleZh: '白板笔立式插杯',
        },
        {
          range: '04:05 – 06:42',
          start: 245,
          end: 401,
          title: 'JEPA Letter Arrangement',
          titleZh: 'JEPA 字母积木排列',
        },
      ],
    },
  };

  const cotrainVideo = $('#cotrain-video');
  const cotrainStepsList = $('#cotrain-steps');
  const cotrainMetaBadge = $('#cotrain-meta-badge');
  const cotrainMetaRes = $('#cotrain-meta-res');
  const cotrainTabs = $$('#cotrain-tabs button');
  const cotrainSpeedGroup = $('#cotrain-speeds');
  let renderCotrainSteps = () => {};

  if (cotrainVideo && cotrainStepsList) {
    let cotrainBtns = $$('.step-btn[data-start]', cotrainStepsList);
    const getSelectedRate = () => {
      const activeSpeedBtn = cotrainSpeedGroup && $('.speed-btn[aria-pressed="true"]', cotrainSpeedGroup);
      return activeSpeedBtn ? (Number(activeSpeedBtn.dataset.rate) || 1) : 1;
    };

    const setActiveChapter = (t) => {
      if (!cotrainBtns.length) return;
      let activeBtn = cotrainBtns[0];
      for (const b of cotrainBtns) {
        const st = Number(b.dataset.start);
        const en = Number(b.dataset.end);
        if (t >= st && t <= en) {
          activeBtn = b;
          break;
        }
        if (t >= st) activeBtn = b;
      }
      cotrainBtns.forEach((b) => {
        const on = b === activeBtn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-current', on ? 'true' : 'false');
      });
    };

    const seekAndPlay = (video, targetSec) => {
      const apply = () => {
        try { video.currentTime = targetSec; } catch (_) {}
        video.playbackRate = getSelectedRate();
        video.play().catch(() => {});
      };
      if (video.readyState >= 1) {
        apply();
      } else {
        const onMeta = () => {
          video.removeEventListener('loadedmetadata', onMeta);
          apply();
        };
        video.addEventListener('loadedmetadata', onMeta);
        video.load();
      }
    };

    const bindStepButtons = () => {
      cotrainBtns = $$('.step-btn[data-start]', cotrainStepsList);
      cotrainBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const start = Number(btn.dataset.start);
          cotrainBtns.forEach((b) => {
            const on = b === btn;
            b.classList.toggle('active', on);
            b.setAttribute('aria-current', on ? 'true' : 'false');
          });
          seekAndPlay(cotrainVideo, start);
        });
      });
    };

    renderCotrainSteps = (steps, activeIndex = 0) => {
      cotrainStepsList.textContent = '';
      steps.forEach((step, idx) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        const isActive = idx === activeIndex;
        btn.type = 'button';
        btn.className = isActive ? 'step-btn active' : 'step-btn';
        btn.dataset.start = String(step.start);
        btn.dataset.end = String(step.end);
        btn.setAttribute('aria-current', isActive ? 'true' : 'false');

        const timeEl = document.createElement('span');
        timeEl.className = 'step-time';
        timeEl.textContent = step.range;

        const h3 = document.createElement('h3');
        h3.textContent = currentLang === 'zh' ? step.titleZh : step.title;

        btn.append(timeEl, h3);
        li.append(btn);
        cotrainStepsList.append(li);
      });
      bindStepButtons();
    };

    bindStepButtons();

    cotrainVideo.addEventListener('timeupdate', () => {
      setActiveChapter(cotrainVideo.currentTime || 0);
    });

    cotrainTabs.forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const ver = tabBtn.dataset.version;
        const cfg = COTRAIN_VERSIONS[ver];
        if (!cfg) return;
        currentCotrainVersion = ver;
        cotrainTabs.forEach((b) => b.setAttribute('aria-selected', String(b === tabBtn)));
        const rate = getSelectedRate();
        cotrainVideo.pause();
        cotrainVideo.poster = cfg.poster;
        if (cotrainVideo.getAttribute('src') !== cfg.src) {
          cotrainVideo.src = cfg.src;
          cotrainVideo.load();
          cotrainVideo.addEventListener('loadedmetadata', () => {
            cotrainVideo.playbackRate = rate;
          }, { once: true });
        } else {
          try { cotrainVideo.currentTime = 0; } catch (_) {}
          cotrainVideo.playbackRate = rate;
        }
        if (cotrainMetaBadge) {
          cotrainMetaBadge.textContent = currentLang === 'zh' ? cfg.badgeZh : cfg.badge;
        }
        if (cotrainMetaRes) {
          cotrainMetaRes.textContent = currentLang === 'zh' ? cfg.resZh : cfg.res;
        }
        renderCotrainSteps(cfg.steps, 0);
      });
    });
  }

  const bindSpeedGroup = (groupEl, videoEl) => {
    if (!groupEl || !videoEl) return;
    const btns = $$('.speed-btn', groupEl);
    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const rate = Number(btn.dataset.rate) || 1;
        videoEl.playbackRate = rate;
        btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      });
    });
  };

  const syncSpeedHud = (videoEl, hudEl, speedGroupEl) => {
    if (!videoEl || !hudEl) return;
    const raw = videoEl.playbackRate || 1;
    const r = Number.isInteger(raw) ? String(raw) : String(Number(raw.toFixed(2)));
    const rateEl = $('.speed-rate', hudEl);
    const modeEl = $('.speed-mode', hudEl);
    if (rateEl) rateEl.textContent = `${r}×`;
    hudEl.classList.toggle('is-fast', Math.abs(raw - 1) > 0.01);
    if (modeEl) {
      let en = 'Real-time';
      let zh = '实时原速';
      if (raw > 1.01) {
        en = 'Fast-forward';
        zh = '加速播放';
      } else if (raw < 0.99) {
        en = 'Slow motion';
        zh = '慢速播放';
      }
      modeEl.dataset.en = en;
      modeEl.dataset.zh = zh;
      modeEl.textContent = currentLang === 'zh' ? zh : en;
    }
    if (speedGroupEl) {
      $$('.speed-btn', speedGroupEl).forEach((b) => {
        b.setAttribute('aria-pressed', String(Math.abs((Number(b.dataset.rate) || 1) - raw) <= 0.01));
      });
    }
  };

  const bindSpeedHud = (videoEl, hudEl, speedGroupEl) => {
    if (!videoEl || !hudEl) return;
    videoEl.addEventListener('ratechange', () => syncSpeedHud(videoEl, hudEl, speedGroupEl));
    syncSpeedHud(videoEl, hudEl, speedGroupEl);
  };

  const cotrainSpeedHud = $('#cotrain-speed-hud');
  bindSpeedGroup(cotrainSpeedGroup, cotrainVideo);
  bindSpeedHud(cotrainVideo, cotrainSpeedHud, cotrainSpeedGroup);

  const ROLLOUTS = {
    cotrain: {
      title: 'Single-Policy 3-Task Co-Training',
      titleZh: '单策略三任务联合训练',
      meta: '~18M Zero-Shot Sim-to-Real · Dual-Arm AgileX Piper · 06:42 · 1280×720',
      metaZh: '约 18M 零样本 Sim-to-Real · 双臂松灵 Piper · 06:42 · 1280×720',
      src: 'media/rollouts/cotrain_3tasks.mp4',
      poster: 'media/posters/cotrain_poster.jpg?v=1',
      chapters: [
        { label: 'Bimanual Rubik’s Cube Face Turn', labelZh: '双臂协同魔方单面旋转', time: 2 },
        { label: 'Upright Marker Insertion', labelZh: '白板笔立式插杯', time: 149 },
        { label: 'JEPA Letter Arrangement', labelZh: 'JEPA 字母积木排列', time: 245 },
      ],
    },
    jepa: {
      title: 'JEPA Letter Block Arrangement',
      titleZh: 'JEPA 字母积木排列',
      meta: '~18M Zero-Shot Sim-to-Real · Dual-Arm AgileX Piper · 19:37 · 960×540',
      metaZh: '约 18M 零样本 Sim-to-Real · 双臂松灵 Piper · 19:37 · 960×540',
      src: 'media/rollouts/jepa_eval.mp4',
      poster: 'media/posters/jepa_eval_poster.jpg',
      chapters: [
        { label: 'Static Reset Trials', labelZh: '静态重置连续测试', time: 4 },
        { label: 'Dual-Pair Inversion (EJ AP)', labelZh: '双对反序排列 (EJ AP)', time: 193 },
        { label: 'Live Human Perturbation', labelZh: '人为实时干扰测试', time: 990 },
      ],
    },
    cube: {
      title: 'Bimanual Rubik’s Cube Face Turn',
      titleZh: '双臂协同魔方单面旋转',
      meta: '~18M Zero-Shot Sim-to-Real · Dual-Arm AgileX Piper · 20:11 · 960×540',
      metaZh: '约 18M 零样本 Sim-to-Real · 双臂松灵 Piper · 20:11 · 960×540',
      src: 'media/rollouts/cube_eval.mp4',
      poster: 'media/posters/cube_eval_poster.jpg',
      chapters: [
        { label: 'Front-Side Camera', labelZh: '前侧机位', time: 2 },
        { label: 'High-Angle Camera A', labelZh: '俯视机位 A', time: 244 },
        { label: 'High-Angle Camera B', labelZh: '俯视机位 B', time: 412 },
      ],
    },
    pen: {
      title: 'Upright Whiteboard Marker Insertion',
      titleZh: '白板笔立式插杯',
      meta: '~18M Zero-Shot Sim-to-Real · Dual-Arm AgileX Piper · 11:50 · 960×540',
      metaZh: '约 18M 零样本 Sim-to-Real · 双臂松灵 Piper · 11:50 · 960×540',
      src: 'media/rollouts/pen_eval.mp4',
      poster: 'media/posters/pen_eval_poster.jpg',
      chapters: [
        { label: 'Blue Markers', labelZh: '蓝色白板笔', time: 0 },
        { label: 'Red Markers', labelZh: '红色白板笔', time: 118 },
        { label: 'Black Markers', labelZh: '黑色白板笔', time: 302 },
        { label: 'Multi-Marker Clearing', labelZh: '多笔连续清台', time: 628 },
      ],
    },
    cube_recovery: {
      title: 'Rubik’s Cube Autonomous Re-Grasp & Retry',
      titleZh: '魔方自主重抓与二次拧转',
      meta: '~18M Zero-Shot Sim-to-Real · Dual-Arm AgileX Piper · 00:39 · 1272×720',
      metaZh: '约 18M 零样本 Sim-to-Real · 双臂松灵 Piper · 00:39 · 1272×720',
      src: 'media/previews/cube_recovery.mp4',
      poster: 'media/posters/cube_recovery_poster.jpg',
      chapters: [
        { label: 'First Twist Attempt', labelZh: '首次拧转尝试', time: 0 },
        { label: 'Table Re-Grasp & Retry', labelZh: '放回桌面重抓上举', time: 18 },
        { label: 'Second Face Turn', labelZh: '二次单面旋转对齐', time: 34 },
      ],
    },
    cube_inair_recovery: {
      title: 'Rubik’s Cube Autonomous Multi-Turn Error Correction',
      titleZh: '魔方出错后自主连转纠错',
      meta: '~18M Zero-Shot Sim-to-Real · Dual-Arm AgileX Piper · 00:42 · 1280×720',
      metaZh: '约 18M 零样本 Sim-to-Real · 双臂松灵 Piper · 00:42 · 1280×720',
      src: 'media/previews/cube_inair_recovery.mp4',
      poster: 'media/posters/cube_inair_recovery_poster.jpg',
      chapters: [
        { label: 'Initial Wrong-Direction Turn', labelZh: '初始误拧方向', time: 0 },
        { label: 'Consecutive Corrective Turns', labelZh: '自主连转纠错', time: 16 },
        { label: 'Final Alignment & Place', labelZh: '最终对齐与放回', time: 34 },
      ],
    },
    jepa_tracking: {
      title: 'JEPA Block Tracking Under Human Perturbation',
      titleZh: '人为干扰下的 JEPA 积木实时追踪',
      meta: '~18M Zero-Shot Sim-to-Real · Dual-Arm AgileX Piper · 00:32 · 960×544',
      metaZh: '约 18M 零样本 Sim-to-Real · 双臂松灵 Piper · 00:32 · 960×544',
      src: 'media/previews/jepa_tracking.mp4',
      poster: 'media/posters/jepa_tracking_poster.jpg',
      chapters: [
        { label: 'Initial Approach', labelZh: '初始接近抓取', time: 0 },
        { label: 'Continuous Target Pushing', labelZh: '连续人为推离干扰', time: 12 },
        { label: 'Final Re-Grasp & Alignment', labelZh: '最终重抓与对齐', time: 26 },
      ],
    },
    airpods: {
      title: 'Fine-Grained AirPods Case Insertion',
      titleZh: 'AirPods 耳机精细入仓合盖',
      meta: '~18M Zero-Shot Sim-to-Real · Luna V3 (Tianji Gento Luna V3.0) · 03:37 · 1280×720',
      metaZh: '约 18M 零样本 Sim-to-Real · Luna V3（天机 Gento Luna V3.0） · 03:37 · 1280×720',
      src: 'media/rollouts/airpods_rollout.mp4',
      poster: 'media/posters/airpods_eval_poster.jpg',
      chapters: [
        { label: 'Trial 1 (Insert & Close Lid)', labelZh: '第 1 轮（入仓与合盖）', time: 0 },
        { label: 'Mid-Session Resets', labelZh: '中段连续重置测试', time: 52 },
        { label: 'Late-Session Rollouts', labelZh: '后段连续实测', time: 144 },
      ],
    },
    jepa_sim: {
      title: 'JEPA Letter Block Arrangement · Simulation Data',
      titleZh: 'JEPA 字母积木排列 · 仿真数据',
      meta: 'Simulation Data · Dual-Arm AgileX Piper · 00:31 · 960×268',
      metaZh: '仿真数据 · 双臂松灵 Piper · 00:31 · 960×268',
      src: 'media/sim/jepa_sim.mp4',
      poster: 'media/posters/jepa_sim_poster.jpg',
      wide: true,
    },
    cube_sim: {
      title: 'Bimanual Rubik’s Cube Face Turn · Simulation Data',
      titleZh: '双臂协同魔方单面旋转 · 仿真数据',
      meta: 'Simulation Data · Dual-Arm AgileX Piper · 00:16 · 960×268',
      metaZh: '仿真数据 · 双臂松灵 Piper · 00:16 · 960×268',
      src: 'media/sim/cube_sim.mp4',
      poster: 'media/posters/cube_sim_poster.jpg',
      wide: true,
    },
    pen_sim: {
      title: 'Upright Whiteboard Marker Insertion · Simulation Data',
      titleZh: '白板笔立式插杯 · 仿真数据',
      meta: 'Simulation Data · Dual-Arm AgileX Piper · 00:08 · 960×268',
      metaZh: '仿真数据 · 双臂松灵 Piper · 00:08 · 960×268',
      src: 'media/sim/pen_sim.mp4',
      poster: 'media/posters/pen_sim_poster.jpg',
      wide: true,
    },
    airpods_sim: {
      title: 'Fine-Grained AirPods Case Insertion · Simulation Data',
      titleZh: 'AirPods 耳机精细入仓合盖 · 仿真数据',
      meta: 'Simulation Data · Luna V3 (Tianji Gento Luna V3.0) · 00:22 · 960×240',
      metaZh: '仿真数据 · Luna V3（天机 Gento Luna V3.0） · 00:22 · 960×240',
      src: 'media/sim/airpods_sim.mp4',
      poster: 'media/posters/airpods_sim_poster.jpg',
      wide: true,
    },
  };

  const taskTabs = $$('#task-tabs button');
  const taskGrid = $('#task-grid');
  const taskCards = $$('.task-card[data-task]');
  const filterTasks = (selected) => {
    taskTabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === selected)));
    taskGrid.classList.toggle('single', selected !== 'all');
    taskCards.forEach((card) => {
      const show = selected === 'all' || card.dataset.task === selected;
      card.hidden = !show;
      $$('video[data-loop]', card).forEach((vid) => {
        if (show) playLoop(vid);
        else vid.pause();
      });
    });
  };
  taskTabs.forEach((btn) => {
    btn.addEventListener('click', () => filterTasks(btn.dataset.tab));
  });

  $$('.mosaic-tile[data-task]').forEach((tile) => {
    tile.addEventListener('click', () => {
      filterTasks('all');
    });
  });

  const lb = $('#video-lightbox');
  const lbVideo = $('#lb-video');
  const lbTitle = $('#lb-title');
  const lbMeta = $('#lb-meta');
  const lbChapters = $('#lb-chapters');
  const lbSpeedGroup = $('#lb-speeds');
  const lbSpeedHud = $('#lb-speed-hud');
  bindSpeedGroup(lbSpeedGroup, lbVideo);
  bindSpeedHud(lbVideo, lbSpeedHud, lbSpeedGroup);

  const renderTheaterChapters = (chapters) => {
    lbChapters.textContent = '';
    if (chapters && chapters.length) {
      lbChapters.hidden = false;
      chapters.forEach((ch) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chap-chip';
        const ts = document.createElement('span');
        ts.textContent = formatTime(ch.time);
        const label = document.createElement('span');
        label.className = 'chap-label';
        label.textContent = currentLang === 'zh' ? ch.labelZh : ch.label;
        b.append(ts, label);
        b.addEventListener('click', () => {
          const jump = () => {
            try { lbVideo.currentTime = ch.time; } catch (_) {}
            lbVideo.play().catch(() => {});
          };
          if (lbVideo.readyState >= 1) jump();
          else {
            lbVideo.addEventListener('loadedmetadata', jump, { once: true });
            lbVideo.load();
          }
        });
        lbChapters.append(b);
      });
    } else {
      lbChapters.hidden = true;
    }
  };

  const openTheater = (key, startSec = 0) => {
    const item = ROLLOUTS[key];
    if (!item || !lb || !lbVideo) return;
    currentRolloutKey = key;

    if (cotrainVideo) cotrainVideo.pause();
    $$('video[data-loop]').forEach((v) => v.pause());

    lbTitle.textContent = currentLang === 'zh' ? item.titleZh : item.title;
    lbMeta.textContent = currentLang === 'zh' ? item.metaZh : item.meta;
    lb.classList.toggle('is-wide', Boolean(item.wide));
    lbVideo.poster = item.poster;
    lbVideo.src = item.src;
    lbVideo.playbackRate = 1;
    $$('.speed-btn', lbSpeedGroup).forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === 1));
    });
    syncSpeedHud(lbVideo, lbSpeedHud, lbSpeedGroup);

    renderTheaterChapters(item.chapters);

    if (!lb.open) lb.showModal();
    if (startSec > 0) {
      lbVideo.addEventListener('loadedmetadata', () => {
        try { lbVideo.currentTime = startSec; } catch (_) {}
        lbVideo.play().catch(() => {});
      }, { once: true });
    } else {
      lbVideo.play().catch(() => {});
    }
  };

  const closeTheater = () => {
    if (!lb) return;
    currentRolloutKey = null;
    lbVideo.pause();
    lbVideo.removeAttribute('src');
    lbVideo.load();
    lb.classList.remove('is-wide');
    if (lb.open) lb.close();
  };

  if (lb) {
    $('.lb-close', lb).addEventListener('click', closeTheater);
    lb.addEventListener('click', (e) => { if (e.target === lb) closeTheater(); });
    lb.addEventListener('cancel', (e) => { e.preventDefault(); closeTheater(); });
  }

  $$('[data-open-rollout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openTheater(btn.dataset.openRollout, Number(btn.dataset.start || 0));
    });
    if (btn.getAttribute('role') === 'button') {
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openTheater(btn.dataset.openRollout, Number(btn.dataset.start || 0));
        }
      });
    }
  });

  const zhNodes = $$('[data-zh]');
  zhNodes.forEach((el) => { el.dataset.en = el.textContent; });
  const ariaZhNodes = $$('[data-aria-zh]');
  ariaZhNodes.forEach((el) => { el.dataset.ariaEn = el.getAttribute('aria-label') || ''; });
  const langBtns = $$('#lang-switch .lang-btn');

  const setLang = (lang, persist = true) => {
    currentLang = lang === 'zh' ? 'zh' : 'en';
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
    document.title = PAGE_TITLES[currentLang];

    zhNodes.forEach((el) => {
      el.textContent = currentLang === 'zh' ? el.dataset.zh : el.dataset.en;
    });
    ariaZhNodes.forEach((el) => {
      el.setAttribute('aria-label', currentLang === 'zh' ? el.dataset.ariaZh : el.dataset.ariaEn);
    });
    langBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === currentLang));
    });

    const cotrainCfg = COTRAIN_VERSIONS[currentCotrainVersion];
    if (cotrainCfg) {
      if (cotrainMetaBadge) {
        cotrainMetaBadge.textContent = currentLang === 'zh' ? cotrainCfg.badgeZh : cotrainCfg.badge;
      }
      if (cotrainMetaRes) {
        cotrainMetaRes.textContent = currentLang === 'zh' ? cotrainCfg.resZh : cotrainCfg.res;
      }
      if (cotrainStepsList) {
        const curBtns = $$('.step-btn', cotrainStepsList);
        const foundIdx = curBtns.findIndex((b) => b.classList.contains('active'));
        renderCotrainSteps(cotrainCfg.steps, foundIdx >= 0 ? foundIdx : 0);
      }
    }

    if (lb && lb.open && currentRolloutKey && ROLLOUTS[currentRolloutKey]) {
      const item = ROLLOUTS[currentRolloutKey];
      lbTitle.textContent = currentLang === 'zh' ? item.titleZh : item.title;
      lbMeta.textContent = currentLang === 'zh' ? item.metaZh : item.meta;
      renderTheaterChapters(item.chapters);
    }

    if (persist) {
      try { localStorage.setItem(LANG_STORAGE_KEY, currentLang); } catch (_) {}
    }
  };

  const langSwitch = $('#lang-switch');
  if (langSwitch) {
    langSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('.lang-btn');
      const targetLang = btn && btn.dataset.lang !== currentLang
        ? btn.dataset.lang
        : (currentLang === 'en' ? 'zh' : 'en');
      setLang(targetLang, true);
    });
  }

  const urlLang = new URLSearchParams(window.location.search).get('lang');
  let storedLang = null;
  try { storedLang = localStorage.getItem(LANG_STORAGE_KEY); } catch (_) {}
  const initialLang = (urlLang === 'zh' || urlLang === 'en')
    ? urlLang
    : ((storedLang === 'zh' || storedLang === 'en') ? storedLang : 'en');
  setLang(initialLang, false);

  const navLinks = $$('.nav-sections a');
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  navLinks.forEach((a) => {
    const target = $(a.getAttribute('href'));
    if (target) navObserver.observe(target);
  });
})();
