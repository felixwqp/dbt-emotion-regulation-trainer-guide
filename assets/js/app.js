/**
 * DBT 情绪调节与专业培训师研习馆 · 主交互应用引擎 (Agent R2-B)
 * 纯原生 ES6+ 实现，零外部运行时依赖，严格遵循 CSS 类名契约与安全转义规范。
 */
(function () {
  'use strict';

  // ==================== 常量与仓库配置 ====================
  const GITHUB_REPO_BLOB = 'https://github.com/felixwqp/dbt-emotion-regulation-trainer-guide/blob/main/';
  const STORAGE_KEYS = {
    theme: 'dbt_academy_v1_theme',
    fontSize: 'dbt_academy_v1_fontsize',
    completedLessons: 'dbt_academy_v1_completed_lessons',
    dojo: 'dbt_academy_v1_dojo',
    diary: 'dbt_academy_v1_diary',
    planChecks: 'dbt_academy_v1_plan_checks'
  };

  const VALID_VIEWS = ['home', 'skills', 'sos', 'trainer', 'dojo', 'library'];

  const THEMES = [
    { id: 'dawn', label: '晨曦', icon: '🌤️', themeColor: '#264D40' },
    { id: 'sage', label: '青绿', icon: '🌿', themeColor: '#1F4A3E' },
    { id: 'night', label: '夜读', icon: '🌙', themeColor: '#131D1A' }
  ];

  const FONT_SIZES = [
    { id: 'sm', label: '紧凑' },
    { id: 'md', label: '标准' },
    { id: 'lg', label: '大字' }
  ];

  const WEEK_DAYS = [
    { id: 'mon', short: '周一', full: '星期一' },
    { id: 'tue', short: '周二', full: '星期二' },
    { id: 'wed', short: '周三', full: '星期三' },
    { id: 'thu', short: '周四', full: '星期四' },
    { id: 'fri', short: '周五', full: '星期五' },
    { id: 'sat', short: '周六', full: '星期六' },
    { id: 'sun', short: '周日', full: '星期日' }
  ];

  // ==================== 安全工具与存储封装 ====================
  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderParas(raw, cls) {
    const text = String(raw || '').trim();
    if (!text) return '';
    const classAttr = cls ? ` class="${esc(cls)}"` : '';
    return text
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((p) => `<p${classAttr}>${esc(p)}</p>`)
      .join('');
  }

  function linkifyHotlines(raw) {
    return esc(raw).replace(
      /\b(12356|110|120)\b/g,
      '<a href="tel:$1" style="font-weight:700;text-decoration:underline;">$1</a>'
    );
  }

  function safeGetJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeSetJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // 忽略隐私无痕模式配额限制
    }
  }

  function safeGetStr(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeSetStr(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (e) {
      // 忽略异常
    }
  }

  function getTodayWeekdayId() {
    const jsDay = new Date().getDay(); // 0=周日, 1=周一 ... 6=周六
    return jsDay === 0 ? 'sun' : WEEK_DAYS[jsDay - 1].id;
  }

  function createEmptyDiaryState() {
    const days = {};
    WEEK_DAYS.forEach((d) => {
      days[d.id] = {
        suds: 30,
        note: '',
        skills: [],
        logged: false
      };
    });
    return { days };
  }

  // ==================== 全局响应式状态 ====================
  const FOUNDATIONS = window.DBT_FOUNDATIONS || { originStory: { chapters: [], coreQuote: {} }, characters: [], lessons: [] };
  const SKILLS = window.DBT_SKILLS || { sudsRouterIntro: { zones: [] }, modules: [], emotionAtlas: [] };
  const TRAINER = window.DBT_TRAINER || {
    heroIntro: {},
    careerTracks: [],
    fiveStages: [],
    behavioralFoundations: [],
    validationLadder: [],
    sessionTimeline: [],
    certificationGuide: { goldStandard: { checkpoints: [] }, officialTraining: [], pitfallsToAvoid: [], legalAndCrisis: { rules: [] } },
    twelveMonthPlan: [],
    dojoScenarios: []
  };
  const TOOLKIT = window.DBT_TOOLKIT || {
    sosEmotions: [],
    acronyms: [],
    flashcards: [],
    diarySkills: [],
    essentialBooks: [],
    deepReportsIndex: []
  };

  const CHARACTER_MAP = {};
  (FOUNDATIONS.characters || []).forEach((c) => {
    CHARACTER_MAP[c.id] = c;
  });

  const TOTAL_LESSONS_COUNT =
    (FOUNDATIONS.lessons || []).length +
    (SKILLS.modules || []).reduce((acc, m) => acc + ((m.lessons || []).length), 0);

  const state = {
    currentView: 'home',
    theme: safeGetStr(STORAGE_KEYS.theme, 'dawn'),
    fontSize: safeGetStr(STORAGE_KEYS.fontSize, 'md'),

    // 学习进度
    completedLessons: new Set(safeGetJSON(STORAGE_KEYS.completedLessons, [])),

    // Home 状态
    activeCharacterId: null, // 点击主角卡展开剧单
    homeLessonCharFilter: 'all',

    // Skills 状态（默认直奔 6 节情绪调节王牌核心课，减少认知迷航）
    activeSkillModule: 'emotion-regulation', // 'all' | 'emotion-regulation' | 'mindfulness' | 'distress-tolerance' | 'interpersonal-effectiveness'
    activeAtlasFilter: 'all',

    // SOS 急救与呼吸球状态
    sosSuds: 65,
    sosEmotionId: (TOOLKIT.sosEmotions[0] && TOOLKIT.sosEmotions[0].id) || 'anxiety-fear',
    sosBranch: 'notFit', // 'notFit' | 'fits'
    sosCheckedItems: {}, // { 'anxiety-fear:notFit:0': true }
    manualShowBreath: false,
    breathRunning: false,
    breathElapsed: 0,
    breathTimerId: null,

    // Diary 周度日记卡状态
    activeDiaryDay: getTodayWeekdayId(),
    diaryData: (function () {
      const saved = safeGetJSON(STORAGE_KEYS.diary, null);
      const base = createEmptyDiaryState();
      if (saved && saved.days) {
        WEEK_DAYS.forEach((d) => {
          if (saved.days[d.id]) {
            base.days[d.id] = {
              suds: typeof saved.days[d.id].suds === 'number' ? saved.days[d.id].suds : 30,
              note: typeof saved.days[d.id].note === 'string' ? saved.days[d.id].note : '',
              skills: Array.isArray(saved.days[d.id].skills) ? saved.days[d.id].skills : [],
              logged: Boolean(saved.days[d.id].logged)
            };
          }
        });
      }
      return base;
    })(),

    // Trainer 学院状态
    activeTrackFilter: 'all',
    activeSessionIdx: -1,
    checkedPlanGoals: new Set(safeGetJSON(STORAGE_KEYS.planChecks, [])),

    // Dojo 闯关状态
    dojoIndex: 0,
    dojoShowSummary: false,
    dojoProgress: (function () {
      const saved = safeGetJSON(STORAGE_KEYS.dojo, null);
      return {
        choices: (saved && saved.choices) || {},
        bestScores: (saved && saved.bestScores) || {}
      };
    })(),

    // Library 宝库状态
    activeAcronymCode: (TOOLKIT.acronyms[0] && TOOLKIT.acronyms[0].code) || 'TIPP',
    activeFlashcardCat: 'all',
    flashcardQuery: '',
    flippedCards: new Set(),
    activeReportFolder: 'all',

    // 搜索与原稿缓存及焦点归还锚点
    searchIndex: [],
    searchActiveIdx: 0,
    markdownCache: {},
    lastSearchTrigger: null,
    lastReaderTrigger: null
  };

  let toastTimer = null;

  // ==================== 轻提示与剪贴板工具 ====================
  function showToast(msg) {
    const el = document.getElementById('app-toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg || '✅ 已复制到剪贴板'),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || '✅ 已复制到剪贴板');
    } catch (e) {
      showToast('⚠️ 浏览器限制自动复制，请手动选择复制');
    }
    document.body.removeChild(ta);
  }

  function normalizeDocPath(docPath) {
    if (!docPath) return '';
    return String(docPath).replace(/^\.\//, '').replace(/^\/+/, '');
  }

  function toGitHubUrl(docPath) {
    return GITHUB_REPO_BLOB + normalizeDocPath(docPath);
  }

  // ==================== 主题与字号控制 ====================
  function applyThemeAndFont() {
    const themeObj = THEMES.find((t) => t.id === state.theme) || THEMES[0];
    const fontObj = FONT_SIZES.find((f) => f.id === state.fontSize) || FONT_SIZES[1];

    const root = document.documentElement;
    root.setAttribute('data-theme', themeObj.id);
    root.setAttribute('data-fontsize', fontObj.id);
    root.setAttribute('data-font-size', fontObj.id);
    if (document.body) {
      document.body.setAttribute('data-theme', themeObj.id);
    }

    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', themeObj.themeColor);

    const themeBtn = document.getElementById('btn-cycle-theme');
    if (themeBtn) {
      themeBtn.innerHTML = `${themeObj.icon} <span id="theme-btn-text">${esc(themeObj.label)}</span>`;
    }

    const fontBtnText = document.getElementById('font-btn-text');
    if (fontBtnText) {
      fontBtnText.textContent = fontObj.label;
    }
  }

  function cycleTheme() {
    const idx = THEMES.findIndex((t) => t.id === state.theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    state.theme = next.id;
    safeSetStr(STORAGE_KEYS.theme, state.theme);
    applyThemeAndFont();
    showToast(`${next.icon} 已切换为「${next.label}」阅读主题`);
  }

  function cycleFontSize() {
    const idx = FONT_SIZES.findIndex((f) => f.id === state.fontSize);
    const next = FONT_SIZES[(idx + 1) % FONT_SIZES.length];
    state.fontSize = next.id;
    safeSetStr(STORAGE_KEYS.fontSize, state.fontSize);
    applyThemeAndFont();
    showToast(`🔤 已切换为「${next.label}」阅读字号`);
  }

  // ==================== 视图路由导航 ====================
  function switchView(viewId, options) {
    const opts = options || {};
    const target = VALID_VIEWS.includes(viewId) ? viewId : 'home';
    state.currentView = target;

    // 若离开 sos 板块且呼吸正在运行，优雅暂停避免后台滴答消耗
    if (target !== 'sos' && state.breathRunning) {
      stopBreathTimer(false);
    }

    document.querySelectorAll('.view-section').forEach((sec) => {
      const isMatch = sec.getAttribute('data-view-panel') === target;
      sec.classList.toggle('active', isMatch);
      sec.hidden = !isMatch;
    });

    document.querySelectorAll('.nav-btn[data-nav]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-nav') === target;
      btn.classList.toggle('active', isMatch);
      if (isMatch) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (!opts.skipHash) {
      try {
        history.replaceState(null, '', '#' + target);
      } catch (e) {}
    }

    if (!opts.skipScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function scrollToElementWithHighlight(elId) {
    setTimeout(() => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.style.transition = 'box-shadow 0.4s ease';
      el.style.boxShadow = '0 0 0 3px #C96442';
      setTimeout(() => {
        el.style.boxShadow = '';
      }, 1800);
    }, 60);
  }

  // ==================== 全局统计计算与渲染 ====================
  function getDojoStats() {
    const scenarios = TRAINER.dojoScenarios || [];
    let bestTotal = 0;
    let currentTotal = 0;
    let answeredCount = 0;

    scenarios.forEach((sc) => {
      const best = state.dojoProgress.bestScores[sc.id];
      if (typeof best === 'number') bestTotal += best;

      const choiceId = state.dojoProgress.choices[sc.id];
      if (choiceId !== undefined) {
        answeredCount += 1;
        const opt = (sc.options || []).find((o) => o.id === choiceId);
        if (opt) currentTotal += opt.score;
      }
    });

    return {
      bestTotal,
      currentTotal,
      answeredCount,
      maxScore: scenarios.length * 100
    };
  }

  function getDiaryStats() {
    let checkedDays = 0;
    let totalSkillUses = 0;
    const distinctSkills = new Set();
    let sudsSum = 0;

    WEEK_DAYS.forEach((d) => {
      const entry = state.diaryData.days[d.id];
      if (!entry) return;
      const hasSkills = Boolean(entry.skills && entry.skills.length > 0);
      const hasNote = Boolean(entry.note && entry.note.trim());
      const isLogged = Boolean(entry.logged || hasSkills || hasNote);
      if (isLogged) {
        checkedDays += 1;
        sudsSum += Number(entry.suds || 0);
      }
      if (hasSkills) {
        totalSkillUses += entry.skills.length;
        entry.skills.forEach((sk) => distinctSkills.add(sk));
      }
    });

    return {
      checkedDays,
      totalSkillUses,
      distinctSkillCount: distinctSkills.size,
      avgSuds: checkedDays > 0 ? Math.round(sudsSum / checkedDays) : null
    };
  }

  function getDojoRankLabel(score) {
    if (score >= 750) return '🥇 定海神针 · 辩证大师';
    if (score >= 550) return '🥈 稳健控场 · 准独立带领者';
    if (score >= 350) return '🥉 具身成长期 · 进阶练习者';
    if (score > 0) return '🌱 萌新起步 · 正在积累火候';
    return '🎯 待挑战（共 8 关）';
  }

  function renderGlobalProgress() {
    const completedCount = state.completedLessons.size;
    const dojoStats = getDojoStats();
    const diaryStats = getDiaryStats();
    const pct = TOTAL_LESSONS_COUNT > 0 ? Math.round((completedCount / TOTAL_LESSONS_COUNT) * 100) : 0;

    const pill = document.getElementById('header-progress-pill');
    if (pill) {
      pill.textContent = `已学 ${completedCount}/${TOTAL_LESSONS_COUNT} · ${pct}%`;
    }

    const heroStats = document.getElementById('home-hero-stats');
    if (heroStats) {
      heroStats.innerHTML = `
        <div>
          <strong>${completedCount} / ${TOTAL_LESSONS_COUNT} 节</strong>
          <span>📖 已学故事微课（完成度 ${pct}%）</span>
        </div>
        <div>
          <strong>${dojoStats.bestTotal} / ${dojoStats.maxScore} 分</strong>
          <span>🎭 课堂闯关最高分 · ${esc(getDojoRankLabel(dojoStats.bestTotal))}</span>
        </div>
        <div>
          <strong>${diaryStats.checkedDays} / 7 天</strong>
          <span>📅 日记卡打卡（本周调用技能 ${diaryStats.totalSkillUses} 次）</span>
        </div>
        <div>
          <strong>17 篇 · 13.5万字</strong>
          <span>📚 循证原稿全库支持抽屉深读</span>
        </div>
      `;
    }
  }

  function toggleLessonCompleted(lessonId) {
    if (!lessonId) return;
    const isNowDone = !state.completedLessons.has(lessonId);
    if (isNowDone) {
      state.completedLessons.add(lessonId);
    } else {
      state.completedLessons.delete(lessonId);
    }
    safeSetJSON(STORAGE_KEYS.completedLessons, Array.from(state.completedLessons));

    // 原地更新所有匹配卡片与按钮，不闪烁折叠状态
    const card = document.getElementById(`lesson-${lessonId}`);
    if (card) {
      card.classList.toggle('is-completed', isNowDone);
    }
    document.querySelectorAll('.read-check-btn[data-toggle-lesson]').forEach((btn) => {
      if (btn.getAttribute('data-toggle-lesson') !== lessonId) return;
      btn.classList.toggle('done', isNowDone);
      btn.textContent = isNowDone ? '✓ 已学完' : '○ 标记已学 ✓';
      btn.setAttribute('aria-pressed', isNowDone ? 'true' : 'false');
    });

    renderGlobalProgress();
    if (state.activeCharacterId) {
      renderCharacterEpisodes();
    }
    showToast(isNowDone ? `🎉 棒极了！已标记微课完课（${state.completedLessons.size}/${TOTAL_LESSONS_COUNT}）` : '已取消该节微课的已学标记');
  }

  // ==================== 1. HOME 板块渲染 ====================
  function getAllCharacterEpisodes(charId) {
    const episodes = [];
    (FOUNDATIONS.lessons || []).forEach((l) => {
      if (l.storyScene && l.storyScene.characterId === charId) {
        episodes.push({
          lessonId: l.id,
          view: 'home',
          moduleId: null,
          badge: `底层第 ${l.number} 课`,
          lessonTitle: l.title,
          sceneTitle: l.storyScene.sceneTitle,
          preview: l.storyScene.narrative
        });
      }
    });
    (SKILLS.modules || []).forEach((mod) => {
      (mod.lessons || []).forEach((l) => {
        if (l.storyScene && l.storyScene.characterId === charId) {
          episodes.push({
            lessonId: l.id,
            view: 'skills',
            moduleId: mod.id,
            badge: `${mod.icon} ${mod.name} · ${l.code}`,
            lessonTitle: l.title,
            sceneTitle: l.storyScene.title,
            preview: l.storyScene.story
          });
        }
      });
    });
    return episodes;
  }

  function renderOriginStory() {
    const origin = FOUNDATIONS.originStory || {};
    const headerEl = document.getElementById('origin-header-mount');
    const timelineEl = document.getElementById('origin-timeline-mount');
    const quoteEl = document.getElementById('origin-quote-mount');

    if (headerEl) {
      headerEl.innerHTML = `
        <span class="section-eyebrow">${esc(origin.badge || '起源故事')}</span>
        <h2 class="section-title">${esc(origin.title || '')}</h2>
        <p class="section-desc">${esc(origin.lead || '')}</p>
      `;
    }

    if (timelineEl) {
      timelineEl.innerHTML = (origin.chapters || [])
        .map(
          (ch) => `
          <article class="origin-step">
            <span class="origin-year">${esc(ch.year)}</span>
            <h3>${esc(ch.heading)}</h3>
            ${renderParas(ch.story)}
            <div class="origin-insight">💡 <strong>核心洞见：</strong>${esc(ch.insight)}</div>
          </article>
        `
        )
        .join('');
    }

    if (quoteEl && origin.coreQuote) {
      quoteEl.innerHTML = `
        <blockquote class="quote-banner">
          <p>“${esc(origin.coreQuote.text)}”</p>
          <p>${esc(origin.coreQuote.subtext)}</p>
          <footer>— ${esc(origin.coreQuote.author)}</footer>
        </blockquote>
      `;
    }
  }

  function renderCharacters() {
    const grid = document.getElementById('character-grid-mount');
    if (!grid) return;

    grid.innerHTML = (FOUNDATIONS.characters || [])
      .map((c) => {
        const isActive = state.activeCharacterId === c.id;
        const epCount = getAllCharacterEpisodes(c.id).length;
        return `
          <article class="character-card ${isActive ? 'active' : ''}" data-select-char="${esc(c.id)}" tabindex="0" role="button" aria-expanded="${isActive ? 'true' : 'false'}">
            <div>
              <span class="char-avatar" aria-hidden="true">${esc(c.avatar)}</span>
              <h3>${esc(c.name)}</h3>
              <p class="section-desc">${esc(c.role)}</p>
              <span class="char-tag">${esc(c.tag)}</span>
            </div>
            <p>${esc(c.painPoint)}</p>
            <div class="ba-box">
              <div><strong>🌪️ 学 DBT 前：</strong>${esc(c.beforeDBT)}</div>
              <div><strong>🌿 练 DBT 后：</strong>${esc(c.afterDBT)}</div>
            </div>
            <div class="hero-actions">
              <span class="btn-secondary">${isActive ? '▲ 收起 TA 的故事剧单' : `🎬 追剧模式：查看 TA 的全部 ${epCount} 节微课 →`}</span>
            </div>
          </article>
        `;
      })
      .join('');

    renderCharacterEpisodes();
  }

  function renderCharacterEpisodes() {
    const mount = document.getElementById('character-episodes-mount');
    if (!mount) return;

    if (!state.activeCharacterId || !CHARACTER_MAP[state.activeCharacterId]) {
      mount.hidden = true;
      mount.innerHTML = '';
      return;
    }

    const char = CHARACTER_MAP[state.activeCharacterId];
    const episodes = getAllCharacterEpisodes(char.id);
    mount.hidden = false;
    mount.innerHTML = `
      <div class="story-theater">
        <div class="lesson-header">
          <div>
            <span class="story-badge">${esc(char.avatar)} ${esc(char.name)}的成长连续剧 · 全站共 ${episodes.length} 集</span>
            <h3 class="story-title">点击任意一集，直接穿越到对应微课现场</h3>
          </div>
          <button type="button" class="btn-ghost" id="btn-close-char-episodes">✕ 收起剧单</button>
        </div>
        <div class="keypoints-grid">
          ${episodes
            .map((ep, idx) => {
              const done = state.completedLessons.has(ep.lessonId);
              const cleanPreview = String(ep.preview || '').replace(/\s+/g, ' ').trim();
              const shortPreview = cleanPreview.length > 76 ? cleanPreview.slice(0, 76) + '…' : cleanPreview;
              return `
                <div class="keypoint-card">
                  <div class="lesson-meta">
                    <span class="lesson-num">第 ${idx + 1} 集 · ${esc(ep.badge)}</span>
                    <span>${done ? '✓ 已学' : '待读'}</span>
                  </div>
                  <h4 class="kp-title">${esc(ep.sceneTitle)}</h4>
                  <p class="kp-desc">${esc(shortPreview)}</p>
                  <button type="button" class="btn-secondary" data-goto-episode="${esc(ep.lessonId)}" data-episode-view="${esc(ep.view)}" data-episode-mod="${esc(ep.moduleId || '')}">
                    📖 进入微课：《${esc(ep.lessonTitle)}》
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderFoundationsFilterTabs() {
    const tabsEl = document.getElementById('home-char-filter-tabs');
    if (!tabsEl) return;

    const chars = FOUNDATIONS.characters || [];
    const items = [
      { id: 'all', label: `🌟 全部底层逻辑课 (${(FOUNDATIONS.lessons || []).length})` },
      ...chars.map((c) => {
        const count = (FOUNDATIONS.lessons || []).filter((l) => l.storyScene && l.storyScene.characterId === c.id).length;
        return { id: c.id, label: `${c.avatar} 只看${c.name} (${count})` };
      })
    ];

    tabsEl.innerHTML = items
      .map(
        (it) => `
        <button type="button" class="pill-tab ${state.homeLessonCharFilter === it.id ? 'active' : ''}" data-home-char-tab="${esc(it.id)}" role="tab" aria-selected="${state.homeLessonCharFilter === it.id ? 'true' : 'false'}">
          ${esc(it.label)}
        </button>
      `
      )
      .join('');
  }

  function renderFoundationsLessons() {
    renderFoundationsFilterTabs();
    const listEl = document.getElementById('foundations-lesson-list');
    if (!listEl) return;

    const lessons = (FOUNDATIONS.lessons || []).filter((l) => {
      if (state.homeLessonCharFilter === 'all') return true;
      return l.storyScene && l.storyScene.characterId === state.homeLessonCharFilter;
    });

    listEl.innerHTML = lessons
      .map((lesson) => {
        const done = state.completedLessons.has(lesson.id);
        const char = (lesson.storyScene && CHARACTER_MAP[lesson.storyScene.characterId]) || { avatar: '🎭', name: '故事主角' };
        const dd = lesson.deepDive || {};

        return `
          <article class="lesson-card ${done ? 'is-completed' : ''}" id="lesson-${esc(lesson.id)}">
            <div class="lesson-header">
              <div>
                <div class="lesson-meta">
                  <span class="lesson-num">第 ${esc(lesson.number)} 讲 · ${esc(lesson.category)}</span>
                  <span>⏱ ${esc(lesson.readTime)}</span>
                  <span>${esc(char.avatar)} 主角：${esc(char.name)}</span>
                </div>
                <h3 class="lesson-title">${esc(lesson.title)}</h3>
                <p class="section-desc">${esc(lesson.subtitle)}</p>
              </div>
              <button type="button" class="read-check-btn ${done ? 'done' : ''}" data-toggle-lesson="${esc(lesson.id)}" aria-pressed="${done ? 'true' : 'false'}">
                ${done ? '✓ 已学完' : '○ 标记已学 ✓'}
              </button>
            </div>

            <div class="essence-callout">
              <strong>💡 一句话本质：</strong>${esc(lesson.oneLineEssence)}
            </div>

            <div class="story-theater">
              <span class="story-badge">${esc(char.avatar)} 故事剧场 · ${esc(char.name)}</span>
              <h4 class="story-title">${esc(lesson.storyScene && lesson.storyScene.sceneTitle)}</h4>
              ${renderParas(lesson.storyScene && lesson.storyScene.narrative, 'story-text')}
              <div class="story-mechanism">
                <strong>🔍 神经与行为机制透视：</strong>${esc(lesson.storyScene && lesson.storyScene.whatHappened)}
              </div>
            </div>

            <div class="keypoints-grid">
              ${(lesson.keyPoints || [])
                .map(
                  (kp) => `
                  <div class="keypoint-card">
                    <div class="kp-icon" aria-hidden="true">${esc(kp.icon)}</div>
                    <h4 class="kp-title">${esc(kp.title)}</h4>
                    <p class="kp-desc">${esc(kp.desc)}</p>
                    <div class="kp-analogy">🎯 <strong>秒懂比喻：</strong>${esc(kp.analogy)}</div>
                  </div>
                `
                )
                .join('')}
            </div>

            <div class="pitfall-box">
              <div class="pitfall-wrong">
                <strong>❌ 常见误用陷阱：</strong>${esc(lesson.pitfall && lesson.pitfall.wrong)}
              </div>
              <div class="pitfall-right">
                <strong>✅ 辩证校准正解：</strong>${esc(lesson.pitfall && lesson.pitfall.right)}
              </div>
            </div>

            <details class="deep-drawer">
              <summary>🔬 展开硬核神经科学证据、华语本土化研究与奠基文献</summary>
              <div class="deep-content">
                <p><strong>🧠 国际临床与神经生物学实证：</strong>${esc(dd.scienceSummary)}</p>
                <p><strong>🇨🇳 华语文化语境与本土实证：</strong>${esc(dd.chinaContext)}</p>
                ${
                  Array.isArray(dd.keyPapers) && dd.keyPapers.length
                    ? `<div><strong>📚 核心参考文献：</strong><ul>${dd.keyPapers.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`
                    : ''
                }
              </div>
            </details>

            <div class="hero-actions">
              <button type="button" class="btn-secondary" data-open-doc="${esc(dd.sourceDocPath)}" data-doc-title="${esc(dd.sourceDocTitle || lesson.title)}">
                📖 在线深读原稿：${esc(dd.sourceDocTitle || '查看研究原稿')}
              </button>
              <button type="button" class="read-check-btn ${done ? 'done' : ''}" data-toggle-lesson="${esc(lesson.id)}" aria-pressed="${done ? 'true' : 'false'}">
                ${done ? '✓ 已学完' : '○ 标记已学 ✓'}
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // ==================== 2. SKILLS 板块渲染 ====================
  function renderSudsIntro() {
    const intro = SKILLS.sudsRouterIntro || {};
    const headerEl = document.getElementById('skills-suds-header');
    const zonesEl = document.getElementById('suds-zones-mount');

    if (headerEl) {
      headerEl.innerHTML = `
        <span class="section-eyebrow">SUDS 0–100 情绪温度路由总则</span>
        <h2 class="section-title">${esc(intro.title || '')}</h2>
        <p class="section-desc">${esc(intro.subtitle || '')}</p>
        <div class="hero-actions">
          <button type="button" class="btn-primary" data-jump-view="sos">🚨 打开实时情绪急救导航仪测一测 →</button>
        </div>
      `;
    }

    if (zonesEl) {
      zonesEl.innerHTML = (intro.zones || [])
        .map((z) => {
          const zoneClass = z.zone === 'red' ? 'zone-red' : z.zone === 'yellow' ? 'zone-yellow' : 'zone-green';
          const badgeEmoji = z.zone === 'red' ? '🔴' : z.zone === 'yellow' ? '🟡' : '🟢';
          return `
            <article class="suds-zone-card ${zoneClass}">
              <h3>${badgeEmoji} ${esc(z.range)}</h3>
              <p><strong>🧠 大脑状态：</strong>${esc(z.brainState)}</p>
              <p><strong>✅ 当下黄金动作：</strong>${esc(z.doAction)}</p>
              <p><strong>🚫 绝对禁区：</strong>${esc(z.dontAction)}</p>
            </article>
          `;
        })
        .join('');
    }
  }

  function renderSkillsModules() {
    const tabsEl = document.getElementById('skills-module-tabs');
    const bannerEl = document.getElementById('skills-module-banner');
    const listEl = document.getElementById('skills-lesson-list');
    if (!tabsEl || !listEl) return;

    const modules = SKILLS.modules || [];
    const totalSkillLessons = modules.reduce((sum, m) => sum + (m.lessons || []).length, 0);
    const erMod = modules.find((m) => m.id === 'emotion-regulation');
    const otherMods = modules.filter((m) => m.id !== 'emotion-regulation');

    const tabItems = [
      ...(erMod ? [{ id: erMod.id, label: `${erMod.icon} 情绪调节王牌核心 (${(erMod.lessons || []).length})` }] : []),
      { id: 'all', label: `🌟 全部微课 (${totalSkillLessons})` },
      ...otherMods.map((m) => ({ id: m.id, label: `${m.icon} ${m.name} (${(m.lessons || []).length})` }))
    ];

    tabsEl.innerHTML = tabItems
      .map(
        (t) => `
        <button type="button" class="pill-tab ${state.activeSkillModule === t.id ? 'active' : ''}" data-skill-mod-tab="${esc(t.id)}" role="tab" aria-selected="${state.activeSkillModule === t.id ? 'true' : 'false'}">
          ${esc(t.label)}
        </button>
      `
      )
      .join('');

    const selectedMod = modules.find((m) => m.id === state.activeSkillModule);
    if (bannerEl) {
      if (selectedMod) {
        bannerEl.innerHTML = `
          <div class="essence-callout">
            <strong>${esc(selectedMod.icon)} ${esc(selectedMod.name)}（${esc(selectedMod.enName)} · ${esc(selectedMod.pole)}）：${esc(selectedMod.tagline)}</strong>
            ${renderParas(selectedMod.summary)}
          </div>
        `;
      } else {
        bannerEl.innerHTML = `
          <div class="essence-callout">
            <strong>⚖️ 接纳与改变双翼齐飞：</strong>核心正念与痛苦耐受构成「接纳翼」（稳住风暴不把事情搞砸），情绪调节与人际效能构成「改变翼」（改写神经回路与关系模式）。点击上方「🎛️ 情绪调节王牌核心 (6)」可单独聚焦核心模块。
          </div>
        `;
      }
    }

    const lessonsToRender = [];
    modules.forEach((mod) => {
      if (state.activeSkillModule === 'all' || state.activeSkillModule === mod.id) {
        (mod.lessons || []).forEach((lesson) => {
          lessonsToRender.push({ mod, lesson });
        });
      }
    });

    listEl.innerHTML = lessonsToRender
      .map(({ mod, lesson }) => {
        const done = state.completedLessons.has(lesson.id);
        const char = (lesson.storyScene && CHARACTER_MAP[lesson.storyScene.characterId]) || { avatar: '🎭', name: '主角' };

        return `
          <article class="lesson-card ${done ? 'is-completed' : ''}" id="lesson-${esc(lesson.id)}">
            <div class="lesson-header">
              <div>
                <div class="lesson-meta">
                  <span class="lesson-num">${esc(lesson.code)}</span>
                  <span>${esc(mod.icon)} ${esc(mod.name)} · ${esc(mod.pole)}</span>
                  <span>${esc(char.avatar)} ${esc(char.name)}</span>
                </div>
                <h3 class="lesson-title">${esc(lesson.title)}</h3>
              </div>
              <button type="button" class="read-check-btn ${done ? 'done' : ''}" data-toggle-lesson="${esc(lesson.id)}" aria-pressed="${done ? 'true' : 'false'}">
                ${done ? '✓ 已学完' : '○ 标记已学 ✓'}
              </button>
            </div>

            <div class="essence-callout">
              <strong>💡 一句话本质：</strong>${esc(lesson.oneLineEssence)}
            </div>

            <div class="story-theater">
              <span class="story-badge">${esc(char.avatar)} 故事剧场 · ${esc(char.name)}</span>
              <h4 class="story-title">${esc(lesson.storyScene && lesson.storyScene.title)}</h4>
              ${renderParas(lesson.storyScene && lesson.storyScene.story, 'story-text')}
            </div>

            <div>
              <h4>🛠️ 分步实操口诀</h4>
              <div class="steps-list">
                ${(lesson.coreSteps || [])
                  .map(
                    (st) => `
                    <div class="step-item">
                      <span class="step-num">${esc(st.step)}</span>
                      <div>
                        <div class="step-name">${esc(st.name)}</div>
                        <div class="step-detail">${esc(st.detail)}</div>
                      </div>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <div class="pitfall-box">
              <div class="pitfall-wrong">
                <strong>⚠️ 新手常见踩坑：</strong>${esc(lesson.pitfall && lesson.pitfall.trap)}
              </div>
              <div class="pitfall-right">
                <strong>✅ 临床精准修正：</strong>${esc(lesson.pitfall && lesson.pitfall.fix)}
              </div>
            </div>

            <details class="deep-drawer">
              <summary>🔬 展开临床机制与带组教学深潜笔记</summary>
              <div class="deep-content">
                <p>${esc(lesson.deepNote)}</p>
              </div>
            </details>

            <div class="hero-actions">
              <button type="button" class="btn-secondary" data-open-doc="${esc(lesson.sourceDocPath)}" data-doc-title="${esc(mod.name + ' · ' + lesson.title)}">
                📖 在线深读对应研究原稿
              </button>
              <button type="button" class="read-check-btn ${done ? 'done' : ''}" data-toggle-lesson="${esc(lesson.id)}" aria-pressed="${done ? 'true' : 'false'}">
                ${done ? '✓ 已学完' : '○ 标记已学 ✓'}
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderEmotionAtlas() {
    const crownEl = document.getElementById('shame-guilt-crown-banner');
    const tabsEl = document.getElementById('atlas-filter-tabs');
    const gridEl = document.getElementById('emotion-atlas-grid');
    const atlas = SKILLS.emotionAtlas || [];

    if (crownEl) {
      crownEl.innerHTML = `
        <strong>👑 情绪调节皇冠级黄金区分：羞耻（Shame）vs. 内疚（Guilt）</strong>
        <p>
          <strong>羞耻</strong>攻击的是<strong>“我是谁”</strong>（觉得自己是个瑕疵品、怕被群体唾弃踢出局，本能冲动是躲藏隐瞒；若并无道德过错却羞耻，越道歉越伤自尊，正解是<strong>昂首挺胸向安全伙伴公开真相</strong>）；
          <strong>内疚</strong>指向的是<strong>“我做了什么行为”</strong>（具体行为<strong>违背了你自己内心认同的核心道德价值观</strong>：若契合事实则<strong>诚恳致歉弥补一次到位</strong>；若只是拒绝他人不合理要求后冒出的“讨好型假内疚”，并未违背你的核心道德准则，则<strong>挺直脊背绝不多余道歉</strong>）！
        </p>
      `;
    }

    if (tabsEl) {
      tabsEl.innerHTML = [
        { id: 'all', label: `🌈 全部八大情绪 (${atlas.length})` },
        ...atlas.map((e, i) => ({ id: String(i), label: `${e.emoji} ${e.emotion.split(' ')[0]}` }))
      ]
        .map(
          (t) => `
          <button type="button" class="pill-tab ${state.activeAtlasFilter === t.id ? 'active' : ''}" data-atlas-tab="${esc(t.id)}" role="tab" aria-selected="${state.activeAtlasFilter === t.id ? 'true' : 'false'}">
            ${esc(t.label)}
          </button>
        `
        )
        .join('');
    }

    if (gridEl) {
      const filtered = atlas.filter((_, idx) => state.activeAtlasFilter === 'all' || state.activeAtlasFilter === String(idx));
      gridEl.innerHTML = filtered
        .map(
          (item) => `
          <article class="atlas-card">
            <h3>${esc(item.emoji)} ${esc(item.emotion)}</h3>
            <p><strong>⚡ 本能行动冲动：</strong>${esc(item.urge)}</p>
            <p><strong>🔍 何时契合客观事实：</strong>${esc(item.fitsFactsWhen)}</p>
            <p><strong>🔄 不契合事实时 → 相反行动：</strong>${esc(item.oppositeAction)}</p>
            <p><strong>🛠️ 契合事实时 → 问题解决：</strong>${esc(item.problemSolving)}</p>
            <div class="distinction-banner">
              <strong>💎 核心辨析：</strong>${esc(item.keyDistinction)}
            </div>
          </article>
        `
        )
        .join('');
    }
  }

  // ==================== 3. SOS 急救导航仪与呼吸球 + 周度日记卡 ====================
  function getSudsMeta(score) {
    if (score >= 70) {
      return {
        zone: 'red',
        badgeText: `${score} 分 · 🔴 红灯淹没区（>=70）`,
        brainHint: '🚨 警报：当前已越过“技能崩溃点”，大脑前额叶理智刹车离线！请先执行下方红灯生理急救与 4-6 节律呼吸，降温后再核查事实。',
        color: '#B43E2B'
      };
    }
    if (score >= 30) {
      return {
        zone: 'yellow',
        badgeText: `${score} 分 · 🟡 黄灯调节区（30–69）`,
        brainHint: '⚖️ 黄金窗口：情绪明显翻涌但前额叶尚在线！非常适合回答下方“核查事实”提问，再分流执行相反行动或问题解决。',
        color: '#B8741A'
      };
    }
    return {
      zone: 'green',
      badgeText: `${score} 分 · 🟢 绿灯平稳区（0–29）`,
      brainHint: '🌿 智慧心在线：身心相对平稳。可提前演练情绪处方（Cope Ahead），或在下方电子周度日记卡打卡巩固神经回路。',
      color: '#264D40'
    };
  }

  function stopBreathTimer(resetUI) {
    if (state.breathTimerId) {
      clearInterval(state.breathTimerId);
      state.breathTimerId = null;
    }
    state.breathRunning = false;
    if (resetUI) {
      state.breathElapsed = 0;
      const circle = document.getElementById('sos-breath-circle');
      const label = document.getElementById('sos-breath-label');
      const status = document.getElementById('sos-breath-status');
      const btn = document.getElementById('btn-toggle-breath');
      if (circle) {
        circle.classList.remove('inhale', 'exhale');
      }
      if (label) label.textContent = '准备呼吸';
      if (status) status.textContent = '每轮 10 秒（4秒吸气 · 6秒慢呼气），共 6 轮激活迷走神经刹车';
      if (btn) btn.textContent = '🌬️ 开始 60 秒跟随呼吸';
    }
  }

  function announceBreathSr(msg) {
    const srEl = document.getElementById('sos-breath-sr-announce');
    if (srEl) srEl.textContent = msg;
  }

  function updateBreathTickDOM() {
    const circle = document.getElementById('sos-breath-circle');
    const label = document.getElementById('sos-breath-label');
    const status = document.getElementById('sos-breath-status');
    const btn = document.getElementById('btn-toggle-breath');

    if (!circle || !label) return;

    if (state.breathElapsed >= 60) {
      stopBreathTimer(false);
      circle.classList.remove('inhale', 'exhale');
      label.textContent = '降温完成 ✓';
      if (status) {
        status.textContent = '🎉 60 秒迷走神经节律呼吸已完成！若心率有所平复，可点击下方按钮降分进入核查事实。';
      }
      if (btn) btn.textContent = '🔄 再做一轮 60 秒跟随呼吸';
      announceBreathSr('60 秒迷走神经节律呼吸已完成');
      showToast('🌿 60 秒节律呼吸完成！为你刚才稳住自己的努力鼓掌');
      return;
    }

    const cycleNum = Math.floor(state.breathElapsed / 10) + 1;
    const secInCycle = state.breathElapsed % 10; // 0..9
    const remaining = 60 - state.breathElapsed;

    if (secInCycle < 4) {
      circle.classList.add('inhale');
      circle.classList.remove('exhale');
      label.textContent = `吸气 ${secInCycle + 1}`;
      if (secInCycle === 0) {
        announceBreathSr(`第 ${cycleNum} 轮，吸气 4 秒`);
      }
    } else {
      circle.classList.remove('inhale');
      circle.classList.add('exhale');
      label.textContent = `慢呼气 ${secInCycle - 3}`;
      if (secInCycle === 4) {
        announceBreathSr(`慢呼气 6 秒`);
      }
    }

    if (status) {
      status.textContent = `正在跟随第 ${cycleNum} / 6 轮 · 剩余 ${remaining} 秒（呼气比吸气长，心率正在缓缓下降）`;
    }
    if (btn) {
      btn.textContent = '⏸️ 暂停跟随呼吸';
    }
  }

  function toggleBreathTimer() {
    if (state.breathRunning) {
      stopBreathTimer(false);
      const circle = document.getElementById('sos-breath-circle');
      const label = document.getElementById('sos-breath-label');
      const btn = document.getElementById('btn-toggle-breath');
      const status = document.getElementById('sos-breath-status');
      if (circle) circle.classList.remove('inhale', 'exhale');
      if (label) label.textContent = '已暂停';
      if (btn) btn.textContent = '▶️ 继续跟随呼吸';
      if (status) status.textContent = `已暂停（已完成 ${state.breathElapsed} / 60 秒），随时可继续`;
      announceBreathSr('已暂停跟随呼吸');
      return;
    }

    if (state.breathElapsed >= 60) {
      state.breathElapsed = 0;
    }
    state.breathRunning = true;
    updateBreathTickDOM();
    state.breathTimerId = setInterval(() => {
      state.breathElapsed += 1;
      updateBreathTickDOM();
    }, 1000);
  }

  function getActiveSosEmotion() {
    const list = TOOLKIT.sosEmotions || [];
    return list.find((e) => e.id === state.sosEmotionId) || list[0] || null;
  }

  function renderSosSliderHeader() {
    const meta = getSudsMeta(state.sosSuds);
    const rangeInput = document.getElementById('sos-suds-range');
    const badge = document.getElementById('sos-score-badge');
    const hint = document.getElementById('sos-brain-hint');

    if (rangeInput && Number(rangeInput.value) !== state.sosSuds) {
      rangeInput.value = String(state.sosSuds);
    }
    if (badge) {
      badge.textContent = meta.badgeText;
      badge.className = `suds-score-badge zone-${meta.zone}`;
      badge.setAttribute('data-zone', meta.zone);
    }
    if (hint) {
      hint.textContent = meta.brainHint;
    }

    document.querySelectorAll('[data-suds-preset]').forEach((btn) => {
      const v = Number(btn.getAttribute('data-suds-preset'));
      const isMatch =
        (v < 30 && state.sosSuds < 30) ||
        (v >= 30 && v < 70 && state.sosSuds >= 30 && state.sosSuds < 70) ||
        (v >= 70 && state.sosSuds >= 70);
      btn.classList.toggle('active', isMatch);
    });
  }

  function renderSosEmotionChips() {
    const chipsEl = document.getElementById('sos-emotion-chips');
    if (!chipsEl) return;
    chipsEl.innerHTML = (TOOLKIT.sosEmotions || [])
      .map((emo) => {
        const active = emo.id === state.sosEmotionId;
        return `
          <button type="button" class="emotion-chip ${active ? 'active' : ''}" data-sos-emotion="${esc(emo.id)}" role="radio" aria-checked="${active ? 'true' : 'false'}">
            <span>${esc(emo.emoji)}</span>
            <span>${esc(emo.label)}</span>
          </button>
        `;
      })
      .join('');
  }

  function getCrisis90BannerHtml() {
    if (state.sosSuds < 90) return '';
    return `
      <div class="redline-alert" role="alert" style="margin-bottom: 1rem;">
        <strong>🆘 温暖生命守望（极高痛苦预警 SUDS ≥ 90）：你此刻承受着巨大的煎熬，请一定不要独自硬扛！</strong>
        <p style="margin: 0.4rem 0 0;">
          痛到极点并不是你的错，更不代表你“没救了”。若你正浮现强烈的自伤冲动或轻生念头，请先放下手边的危险物品，直接点击拨打
          <a href="tel:12356" style="font-weight:700;text-decoration:underline;">12356（全国统一心理援助热线）</a>，
          或紧急求助 <a href="tel:120" style="font-weight:700;text-decoration:underline;">120</a> / <a href="tel:110" style="font-weight:700;text-decoration:underline;">110</a> 及身边信任的亲友陪伴。活着熬过这阵浪头，永远是第一优先级。
        </p>
      </div>
    `;
  }

  function renderSosEmergencyAndFactCheck() {
    const emo = getActiveSosEmotion();
    if (!emo) return;

    const redMount = document.getElementById('sos-red-emergency-mount');
    const factMount = document.getElementById('sos-factcheck-mount');
    const isRedZone = state.sosSuds >= 70;
    const showBreathBox = isRedZone || state.manualShowBreath;

    // 若呼吸正在运行且盒子依然可见，只更新情绪动作文字与90分高危守护条而不销毁呼吸球 DOM，确保 CSS 动画不断帧
    if (redMount) {
      const existingWidget = document.getElementById('sos-breath-circle');
      if (state.breathRunning && showBreathBox && existingWidget) {
        const actionTextEl = document.getElementById('sos-high-suds-action-text');
        if (actionTextEl) {
          actionTextEl.textContent = emo.highSudsAction;
        }
        const crisisMountEl = document.getElementById('sos-crisis-90-mount');
        if (crisisMountEl) {
          crisisMountEl.innerHTML = getCrisis90BannerHtml();
        }
      } else {
        if (!showBreathBox && state.breathRunning) {
          stopBreathTimer(false);
        }
        if (showBreathBox) {
          redMount.innerHTML = `
            <div class="suds-zone-card zone-red" id="sos-red-card">
              <div id="sos-crisis-90-mount">${getCrisis90BannerHtml()}</div>
              <div class="lesson-header">
                <div>
                  <span class="story-badge">${isRedZone ? '🚨 红灯生理急救已自动置顶（SUDS ≥ 70）' : '🌬️ 迷走神经节律呼吸练习'}</span>
                  <h3>先别逼自己想道理！用躯体急刹车把前额叶接回线上</h3>
                </div>
                ${
                  !isRedZone
                    ? `<button type="button" class="btn-ghost" id="btn-hide-manual-breath">✕ 收起呼吸球</button>`
                    : ''
                }
              </div>
              <p><strong>🩺 当下身体与念头信号：</strong>${esc(emo.bodyClue)}</p>
              <p><strong>🧊 针对「${esc(emo.label)}」的 60 秒生理急救动作：</strong><span id="sos-high-suds-action-text">${esc(emo.highSudsAction)}</span></p>

              <div class="breath-widget">
                <span class="sr-only" id="sos-breath-sr-announce" aria-live="polite"></span>
                <div class="breath-circle" id="sos-breath-circle">
                  <span class="breath-label" id="sos-breath-label">准备呼吸</span>
                </div>
                <p id="sos-breath-status">每轮 10 秒（4秒吸气 · 6秒慢呼气），共 6 轮激活副交感神经刹车</p>
                <div class="hero-actions">
                  <button type="button" class="btn-primary" id="btn-toggle-breath">🌬️ 开始 60 秒跟随呼吸</button>
                  ${
                    isRedZone
                      ? `<button type="button" class="btn-secondary" id="btn-cooled-down">🌡️ 我已降温至 70 分以下，继续核查事实 ↓</button>`
                      : ''
                  }
                </div>
              </div>
            </div>
          `;
        } else {
          redMount.innerHTML = `
            <div class="essence-callout">
              <div>
                <strong>🩺 「${esc(emo.emoji)} ${esc(emo.label)}」常见躯体与念头线索：</strong>${esc(emo.bodyClue)}
              </div>
              <div class="hero-actions">
                <button type="button" class="btn-ghost" id="btn-show-manual-breath">🌬️ 需要先平复心率？展开 4秒吸·6秒呼 动态呼吸球</button>
              </div>
            </div>
          `;
        }
      }
    }

    if (factMount) {
      const branchObj = state.sosBranch === 'fits' ? emo.ifFits : emo.ifNotFit;
      const checklist = (branchObj && branchObj.checklist) || [];

      const prescriptionCardHtml = `
        <div class="prescription-card" id="sos-prescription-box">
          <span class="section-eyebrow">第三步 · 核查事实与双路行动分流</span>
          <h3>🔍 灵魂核查一问：${esc(emo.factCheckQuestion)}</h3>
          <div class="pill-tabs" role="tablist" aria-label="事实核查分流结果">
            <button type="button" class="pill-tab ${state.sosBranch === 'notFit' ? 'active' : ''}" data-sos-branch="notFit" role="tab" aria-selected="${state.sosBranch === 'notFit' ? 'true' : 'false'}">
              ❌ 不契合客观事实（或顺应冲动有害）→ 生成相反行动清单
            </button>
            <button type="button" class="pill-tab ${state.sosBranch === 'fits' ? 'active' : ''}" data-sos-branch="fits" role="tab" aria-selected="${state.sosBranch === 'fits' ? 'true' : 'false'}">
              ✅ 契合客观事实 → 生成问题解决 / 修复清单
            </button>
          </div>

          <div class="essence-callout">
            <strong>💊 专属技能处方：${esc(branchObj && branchObj.skill)}</strong>
            <p class="section-desc">逐项勾选你准备立刻执行的微动作（相反行动须从姿态、表情到行动 100% 彻底执行）：</p>
          </div>

          <div>
            ${checklist
              .map((item, idx) => {
                const key = `${emo.id}:${state.sosBranch}:${idx}`;
                const checked = Boolean(state.sosCheckedItems[key]);
                return `
                  <label class="checklist-item">
                    <input type="checkbox" data-sos-check="${esc(key)}" ${checked ? 'checked' : ''} />
                    <span>${esc(item)}</span>
                  </label>
                `;
              })
              .join('')}
          </div>

          <div class="hero-actions">
            <button type="button" class="btn-primary" id="btn-copy-prescription">📋 一键复制我的当下急救处方</button>
            <button type="button" class="btn-secondary" id="btn-sync-sos-to-diary">📝 同步记录到下方今日日记卡</button>
          </div>
        </div>
      `;

      if (isRedZone) {
        factMount.innerHTML = `
          <details class="deep-drawer" id="sos-red-fact-drawer">
            <summary>🔒 当前处于红灯风暴区（≥70分），现在无需费脑想道理！请先做上方 60 秒降温呼吸，点击【🌡️ 我已降温】自动解锁下一步（或点此手动展开）</summary>
            <div class="deep-content">
              ${prescriptionCardHtml}
            </div>
          </details>
        `;
      } else {
        factMount.innerHTML = prescriptionCardHtml;
      }
    }
  }

  function renderSosAll() {
    renderSosSliderHeader();
    renderSosEmotionChips();
    renderSosEmergencyAndFactCheck();
  }

  function copyCurrentPrescription() {
    const emo = getActiveSosEmotion();
    if (!emo) return;
    const branchObj = state.sosBranch === 'fits' ? emo.ifFits : emo.ifNotFit;
    const branchLabel = state.sosBranch === 'fits' ? '契合客观事实 → 启动问题解决/修复' : '不契合客观事实（或冲动有害）→ 执行 100% 相反行动';
    const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });

    const lines = [
      `【DBT 当下情绪急救处方卡】`,
      `生成时间：${nowStr}`,
      `当前痛苦度：SUDS ${state.sosSuds} / 100 分`,
      `主导情绪：${emo.emoji} ${emo.label}`,
      state.sosSuds >= 70 ? `红灯生理急刹：${emo.highSudsAction}` : `躯体觉察线索：${emo.bodyClue}`,
      `核查事实提问：${emo.factCheckQuestion}`,
      `我的分流判断：${branchLabel}`,
      `调用核心技能：${branchObj.skill}`,
      `具体行动步骤：`
    ];

    (branchObj.checklist || []).forEach((step, idx) => {
      const key = `${emo.id}:${state.sosBranch}:${idx}`;
      const mark = state.sosCheckedItems[key] ? '[✓]' : '[ ]';
      lines.push(`  ${mark} ${idx + 1}. ${step}`);
    });

    lines.push(`—— 来自「DBT 情绪调节与专业培训师研习馆」`);
    copyTextToClipboard(lines.join('\n'), '📋 已复制专属急救处方卡！可粘贴到备忘录或发给信任的伙伴');
  }

  // ==================== 周度日记卡打卡器 ====================
  function saveDiaryState() {
    safeSetJSON(STORAGE_KEYS.diary, state.diaryData);
    renderGlobalProgress();
  }

  function renderDiaryWeekStatsBar() {
    const statsEl = document.getElementById('diary-week-stats');
    const tabsEl = document.getElementById('diary-day-tabs');
    const stats = getDiaryStats();
    const avgSudsDisplay = stats.avgSuds !== null ? `${stats.avgSuds} 分` : '—';

    if (statsEl) {
      statsEl.innerHTML = `
        <div class="essence-callout">
          <strong>📊 本周实修进度：</strong>已打卡 <strong>${stats.checkedDays} / 7</strong> 天 · 累计练习技能 <strong>${stats.totalSkillUses}</strong> 次（点亮 <strong>${stats.distinctSkillCount} / ${(TOOLKIT.diarySkills || []).length}</strong> 项技能） · 周均最高痛苦度 <strong>${avgSudsDisplay}</strong>
        </div>
      `;
    }

    if (tabsEl) {
      const todayId = getTodayWeekdayId();
      tabsEl.innerHTML = WEEK_DAYS.map((d) => {
        const entry = state.diaryData.days[d.id];
        const hasData = Boolean(entry && (entry.logged || (entry.skills && entry.skills.length > 0) || (entry.note && entry.note.trim())));
        const isToday = d.id === todayId;
        const isActive = d.id === state.activeDiaryDay;
        return `
          <button type="button" class="pill-tab ${isActive ? 'active' : ''}" data-diary-day="${esc(d.id)}" role="tab" aria-selected="${isActive ? 'true' : 'false'}">
            ${esc(d.short)}${isToday ? '·今' : ''}${hasData ? ' ✓' : ''}
          </button>
        `;
      }).join('');
    }
  }

  function renderDiaryCard() {
    const tabsEl = document.getElementById('diary-day-tabs');
    const editorEl = document.getElementById('diary-day-editor');
    const skillsGridEl = document.getElementById('diary-skills-grid');
    if (!tabsEl || !editorEl || !skillsGridEl) return;

    renderDiaryWeekStatsBar();

    const dayMeta = WEEK_DAYS.find((d) => d.id === state.activeDiaryDay) || WEEK_DAYS[0];
    const dayEntry = state.diaryData.days[dayMeta.id];

    editorEl.innerHTML = `
      <div class="suds-slider-wrap">
        <div class="lesson-header">
          <label for="diary-day-suds"><strong>${esc(dayMeta.full)} · 今日最高情绪痛苦度（0–100 分）：</strong></label>
          <span class="suds-score-badge" id="diary-day-suds-badge">${dayEntry.suds} 分</span>
        </div>
        <input type="range" id="diary-day-suds" class="suds-range" min="0" max="100" step="1" value="${dayEntry.suds}" />
        <div>
          <label for="diary-day-note"><strong>今日主导情绪与触发情境一句话记录：</strong></label>
          <input type="text" id="diary-day-note" class="search-input" value="${esc(dayEntry.note)}" placeholder="例：下午开会被打断感到委屈 65 分，用慢呼气+核查事实稳住了没摔门..." maxlength="200" />
        </div>
      </div>
    `;

    skillsGridEl.innerHTML = (TOOLKIT.diarySkills || [])
      .map((sk) => {
        const checked = dayEntry.skills.includes(sk.id);
        return `
          <button type="button" class="diary-skill-item ${checked ? 'checked' : ''}" data-diary-skill="${esc(sk.id)}" aria-pressed="${checked ? 'true' : 'false'}">
            <span>${checked ? '✅' : '⬜'}</span>
            <span><strong>[${esc(sk.module)}]</strong> ${esc(sk.name)}</span>
          </button>
        `;
      })
      .join('');
  }

  function generateDiaryMarkdown() {
    const stats = getDiaryStats();
    const skillMap = {};
    (TOOLKIT.diarySkills || []).forEach((s) => {
      skillMap[s.id] = `[${s.module}] ${s.name}`;
    });

    const dateStr = new Date().toISOString().slice(0, 10);
    const avgSudsMd = stats.avgSuds !== null ? `${stats.avgSuds} / 100 分` : '—（暂无打卡记录）';
    const lines = [
      `# DBT 周度情绪调节与技能实修日记卡`,
      ``,
      `- **导出日期**：${dateStr}`,
      `- **本周打卡天数**：${stats.checkedDays} / 7 天`,
      `- **本周累计调用技能**：${stats.totalSkillUses} 次（覆盖 ${stats.distinctSkillCount} / ${(TOOLKIT.diarySkills || []).length || 16} 项核心技能）`,
      `- **本周平均最高 SUDS**：${avgSudsMd}`,
      ``,
      `## 一、每日痛苦度与技能调用总表`,
      ``,
      `| 星期 | 最高 SUDS | 主导情绪与情境备注 | 当日调用的 DBT 技能 |`,
      `| :--- | :---: | :--- | :--- |`
    ];

    WEEK_DAYS.forEach((d) => {
      const entry = state.diaryData.days[d.id];
      const isLogged = Boolean(entry && (entry.logged || (entry.skills && entry.skills.length > 0) || (entry.note && entry.note.trim())));
      if (!isLogged) {
        lines.push(`| ${d.full} | 未记录 | — | — |`);
        return;
      }
      const noteClean = (entry.note || '—').replace(/\|/g, '｜').replace(/\n/g, ' ');
      const skillNames =
        entry.skills && entry.skills.length
          ? entry.skills.map((id) => skillMap[id] || id).join('；')
          : '—';
      lines.push(`| ${d.full} | ${entry.suds} 分 | ${noteClean} | ${skillNames} |`);
    });

    lines.push(
      ``,
      `## 二、周末智慧心自我复盘提问`,
      ``,
      `1. **正强化自我肯定**：这周哪一次我哪怕只忍住了 3 秒没按旧冲动行事，值得给自己一个大大的肯定？`,
      `2. **缺失链排查**：哪一天情绪冲上 70 分却忘了用技能？当时阻碍我的念头是什么？下周如何提前应对（Cope Ahead）？`,
      ``
    );

    return lines.join('\n');
  }

  function downloadDiaryMarkdown() {
    const md = generateDiaryMarkdown();
    const dateStr = new Date().toISOString().slice(0, 10);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DBT-Weekly-Diary-${dateStr}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('📥 已生成并下载本周 DBT Markdown 复盘日记！');
  }

  // ==================== 4. TRAINER 学院板块渲染 ====================
  function renderTrainerSection() {
    // 1. 周老师蜕变故事引子
    const heroMount = document.getElementById('trainer-hero-mount');
    const hi = TRAINER.heroIntro || {};
    if (heroMount) {
      heroMount.innerHTML = `
        <div class="hero-card">
          <span class="hero-badge">🧑‍🏫 周老师的 365 天蜕变实录 · Trainer Growth Academy</span>
          <h1 class="hero-title">${esc(hi.title || '')}</h1>
          <p class="hero-lead">${esc(hi.subtitle || '')}</p>
          <div class="story-theater">
            <span class="story-badge">📖 真实起步故事 · 从照本宣科被摔笔到定海神针</span>
            ${renderParas(hi.zhouStory || '', 'story-text')}
          </div>
          <div class="hero-actions">
            <button type="button" class="btn-primary" data-jump-view="dojo">🎭 去课堂危机模拟器检验你的带组功力 →</button>
            <button type="button" class="btn-secondary" data-open-doc="./05-professional-trainer-roadmap-and-curriculum/01-zero-to-pro-trainer-roadmap.md" data-doc-title="DBT 培训师胜任力模型与五阶成长路径">📖 深读师资胜任力原稿</button>
          </div>
        </div>
      `;
    }

    // 2. 四大赛道
    renderTrainerTracks();

    // 3. 五阶进化路线图
    const stagesMount = document.getElementById('trainer-stages-mount');
    if (stagesMount) {
      stagesMount.innerHTML = (TRAINER.fiveStages || [])
        .map(
          (st) => `
          <article class="stage-node">
            <div class="lesson-meta">
              <span class="lesson-num">${esc(st.stage)}</span>
              <span>🗓️ ${esc(st.period)}</span>
            </div>
            <h3>${esc(st.name)}</h3>
            <p><strong>🏆 蜕变里程碑：</strong>${esc(st.milestone)}</p>
            <p><strong>⚡ 核心实修动作：</strong>${esc(st.keyAction)}</p>
          </article>
        `
        )
        .join('');
    }

    // 4. Q1-Q4 12个月刻意练习打卡蓝图
    renderTrainer12MonthPlan();

    // 5. 五大行为主义底层法则
    const behMount = document.getElementById('trainer-behavioral-mount');
    if (behMount) {
      behMount.innerHTML = (TRAINER.behavioralFoundations || [])
        .map(
          (b, idx) => `
          <article class="keypoint-card">
            <span class="lesson-num">法则 0${idx + 1}</span>
            <h3 class="kp-title">${esc(b.concept)}</h3>
            <p class="kp-desc"><strong>📖 大白话精解：</strong>${esc(b.plainExplain)}</p>
            <div class="kp-analogy">🎭 <strong>周老师课堂实战镜鉴：</strong>${esc(b.classroomExample)}</div>
          </article>
        `
        )
        .join('');
    }

    // 6. Level 1-6 六级确认正反话术对照阶梯
    const valMount = document.getElementById('trainer-validation-mount');
    if (valMount) {
      valMount.innerHTML = (TRAINER.validationLadder || [])
        .map(
          (v) => `
          <article class="val-card">
            <div class="lesson-meta">
              <span class="lesson-num">${esc(v.level)}</span>
              <strong>${esc(v.name)}</strong>
            </div>
            <p>${esc(v.essence)}</p>
            <div class="val-bad">
              <strong>❌ 踩雷无效化示范：</strong>${esc(v.badExample)}
            </div>
            <div class="val-good">
              <strong>✅ 高水准确认话术：</strong>${esc(v.goodExample)}
            </div>
          </article>
        `
        )
        .join('');
    }

    // 7. 150分钟标准团体课时间轴沙盘
    renderSessionTimeline();

    // 8. 国际/华语认证指南、选课五避坑 & 精神卫生法与12356热线
    renderCertAndLegal();
  }

  function renderTrainerTracks() {
    const tabsEl = document.getElementById('trainer-track-tabs');
    const gridEl = document.getElementById('trainer-tracks-grid');
    const tracks = TRAINER.careerTracks || [];
    if (!tabsEl || !gridEl) return;

    tabsEl.innerHTML = [
      { id: 'all', label: `🧭 四大赛道全览对比 (${tracks.length})` },
      ...tracks.map((t) => ({ id: t.id, label: t.badge }))
    ]
      .map(
        (tab) => `
        <button type="button" class="pill-tab ${state.activeTrackFilter === tab.id ? 'active' : ''}" data-track-tab="${esc(tab.id)}" role="tab" aria-selected="${state.activeTrackFilter === tab.id ? 'true' : 'false'}">
          ${esc(tab.label)}
        </button>
      `
      )
      .join('');

    const visibleTracks = tracks.filter((t) => state.activeTrackFilter === 'all' || state.activeTrackFilter === t.id);
    gridEl.innerHTML = visibleTracks
      .map(
        (tr) => `
        <article class="track-card">
          <span class="char-tag">${esc(tr.badge)}</span>
          <h3>${esc(tr.title)}</h3>
          <p><strong>👥 适合人群与资质背景：</strong>${esc(tr.whoFits)}</p>
          <p><strong>✅ 可合规开展的课程与服务：</strong>${esc(tr.whatYouCanDo)}</p>
          <div class="redline-alert">
            <strong>🚨 严守法规与伦理红线：</strong>${esc(tr.redLine)}
          </div>
          <p><strong>🗺️ 推荐受训与进阶路径：</strong>${esc(tr.recommendedPath)}</p>
        </article>
      `
      )
      .join('');
  }

  function renderTrainer12MonthPlan() {
    const mount = document.getElementById('trainer-12month-mount');
    if (!mount) return;

    mount.innerHTML = (TRAINER.twelveMonthPlan || [])
      .map((q, qIdx) => {
        const goals = q.goals || [];
        return `
          <article class="keypoint-card">
            <span class="lesson-num">${esc(q.quarter)}</span>
            <h4 class="kp-title">${esc(q.theme)}</h4>
            <div>
              ${goals
                .map((g, gIdx) => {
                  const key = `q${qIdx}_g${gIdx}`;
                  const checked = state.checkedPlanGoals.has(key);
                  return `
                    <label class="checklist-item">
                      <input type="checkbox" data-plan-goal="${esc(key)}" ${checked ? 'checked' : ''} />
                      <span>${esc(g)}</span>
                    </label>
                  `;
                })
                .join('')}
            </div>
            <div class="kp-analogy">
              📦 <strong>季度里程碑交付物：</strong>${esc(q.deliverable)}
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderSessionTimeline() {
    const barEl = document.getElementById('trainer-session-bar');
    const listEl = document.getElementById('trainer-timeline-mount');
    const timeline = TRAINER.sessionTimeline || [];
    if (!barEl || !listEl) return;

    const rawMinutes = timeline.map((row) => {
      const m = String(row.minutes).match(/(\d+)\s*min/i);
      return m ? Number(m[1]) : 20;
    });
    const flexWeights = rawMinutes.map((mins) => Math.max(mins, 16));

    barEl.innerHTML = timeline
      .map((row, idx) => {
        const active = state.activeSessionIdx === idx;
        return `
          <button type="button" class="session-seg-btn ${active ? 'active' : ''}" style="flex: ${flexWeights[idx]}" data-session-seg="${idx}" role="tab" aria-selected="${active ? 'true' : 'false'}" title="${esc(row.phase + ' · ' + row.minutes)}">
            ${esc(row.phase)} (${rawMinutes[idx]}m)
          </button>
        `;
      })
      .join('');

    listEl.innerHTML = timeline
      .map((row, idx) => {
        const highlighted = state.activeSessionIdx === idx;
        return `
          <article class="timeline-row ${highlighted ? 'active' : ''}" id="session-row-${idx}">
            <div>
              <span class="lesson-num">${esc(row.minutes)}</span>
              <h3>${esc(row.phase)}</h3>
            </div>
            <div>
              <p><strong>👩‍🏫 主带领者 (Leader) 职责：</strong>${esc(row.leaderRole)}</p>
              <p><strong>🧑‍🤝‍🧑 副带领者 (Co-Leader) 配合：</strong>${esc(row.coLeaderRole)}</p>
              <div class="essence-callout">
                <strong>🌟 课堂黄金铁律：</strong>${esc(row.goldenRule)}
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderCertAndLegal() {
    const mount = document.getElementById('trainer-cert-legal-mount');
    if (!mount) return;
    const cg = TRAINER.certificationGuide || {};
    const gs = cg.goldStandard || {};
    const legal = cg.legalAndCrisis || {};

    mount.innerHTML = `
      <div class="lesson-card">
        <span class="section-eyebrow">国际临床认证最高金标准</span>
        <h3 class="lesson-title">🏅 ${esc(gs.name || '')}</h3>
        ${renderParas(gs.summary || '')}
        <div>
          ${(gs.checkpoints || [])
            .map(
              (cp, i) => `
              <div class="step-item">
                <span class="step-num">${i + 1}</span>
                <div class="step-detail">${esc(cp)}</div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>

      <div class="keypoints-grid">
        ${(cg.officialTraining || [])
          .map(
            (org) => `
            <article class="keypoint-card">
              <h4 class="kp-title">🏛️ ${esc(org.org)}</h4>
              <p class="kp-desc">${esc(org.desc)}</p>
            </article>
          `
          )
          .join('')}
      </div>

      <div class="pitfall-box">
        <div class="pitfall-wrong">
          <h4>🛡️ 报班选课防割韭菜 · 五条避坑铁律</h4>
          <ul>
            ${(cg.pitfallsToAvoid || []).map((p) => `<li>${esc(p)}</li>`).join('')}
          </ul>
        </div>
        <div class="pitfall-right">
          <h4>⚖️ ${esc(legal.lawTitle || '《中华人民共和国精神卫生法》合规生命线')}</h4>
          <ul>
            ${(legal.rules || []).map((r) => `<li>${esc(r)}</li>`).join('')}
          </ul>
          <div class="redline-alert">
            <strong>☎️ 全国危机干预与医疗转介生命线：</strong>${linkifyHotlines(legal.hotline || '12356 全国统一心理援助热线')}
          </div>
        </div>
      </div>
    `;
  }

  // ==================== 5. DOJO 棘手课堂模拟器渲染 ====================
  function renderDojoArena() {
    const mount = document.getElementById('dojo-arena-mount');
    if (!mount) return;

    const scenarios = TRAINER.dojoScenarios || [];
    if (!scenarios.length) return;

    if (state.dojoIndex < 0 || state.dojoIndex >= scenarios.length) {
      state.dojoIndex = 0;
    }

    const sc = scenarios[state.dojoIndex];
    const stats = getDojoStats();
    const chosenId = state.dojoProgress.choices[sc.id];
    const chosenOpt = (sc.options || []).find((o) => o.id === chosenId) || null;
    const progressPct = Math.round((stats.answeredCount / scenarios.length) * 100);

    // 通关勋章与弱项复盘卡
    let summaryHtml = '';
    if (state.dojoShowSummary || stats.answeredCount === scenarios.length) {
      const weakScenarios = scenarios.filter((item) => {
        const cid = state.dojoProgress.choices[item.id];
        const copt = (item.options || []).find((o) => o.id === cid);
        return !copt || copt.score < 100;
      });

      summaryHtml = `
        <div class="hero-card" id="dojo-final-report">
          <span class="hero-badge">🏆 八大棘手课堂通关结算报告</span>
          <h3 class="hero-title">${esc(getDojoRankLabel(stats.currentTotal))}</h3>
          <p class="hero-lead">
            本轮总得分：<strong>${stats.currentTotal} / ${stats.maxScore}</strong> 分 · 历史最高纪录：<strong>${stats.bestTotal} / ${stats.maxScore}</strong> 分
          </p>
          ${
            weakScenarios.length === 0
              ? `<div class="essence-callout">🎉 <strong>满分大满贯！</strong>你在面对摔笔质疑、连续三周交白卷、丧亲误用相反行动、课堂自伤细节传染、拍桌争辩全盘接纳、超时吐槽茶话会、闭眼正念创伤闪回与入营急性危机求救这八大高能挑战时，全部精准拿捏了「深度确认感受金核 + 铁腕稳守伦理与技能边界」的辩证平衡点！</div>`
              : `
                <div class="pitfall-box">
                  <div class="pitfall-wrong">
                    <strong>🔍 待精进弱项复盘（共 ${weakScenarios.length} 关未达 100 分）：</strong>
                    <p>新手常在“急于讲道理自证（0分无效化）”与“无底线顺从退让（50分失守边界）”两极摇摆。点击下方题号一键重练：</p>
                    <div class="hero-actions">
                      ${weakScenarios
                        .map(
                          (w, idx) =>
                            `<button type="button" class="btn-secondary" data-dojo-jump="${scenarios.indexOf(w)}">🔁 重练第 ${w.number} 关：${esc(w.title)}</button>`
                        )
                        .join('')}
                    </div>
                  </div>
                  <div class="pitfall-right">
                    <strong>📚 针对性补强建议：</strong>建议返回「🎓 学院」重温 <strong>Level 1–6 六级确认话术阶梯</strong> 与 <strong>五大行为主义底层法则</strong>，体会如何用“同时（And）”替代“但是（But）”。
                  </div>
                </div>
              `
          }
          <div class="hero-actions">
            <button type="button" class="btn-ghost" id="btn-reset-dojo-round">🔄 清空本轮作答重新闯关（保留历史最高分）</button>
          </div>
        </div>
      `;
    }

    mount.innerHTML = `
      <div class="dojo-HUD">
        <div>
          <strong>关卡进度：第 ${sc.number} / ${scenarios.length} 关</strong>
          <span> · ${esc(sc.difficulty)}</span>
        </div>
        <div>
          <span>已作答 <strong>${stats.answeredCount}/${scenarios.length}</strong></span>
          <span> · 本轮 <strong>${stats.currentTotal}</strong> 分</span>
          <span> · 历史最高 <strong>${stats.bestTotal}/${stats.maxScore}</strong> 分</span>
        </div>
      </div>

      <div class="dojo-progress-bar" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
        <div style="width: ${progressPct}%;"></div>
      </div>

      <div class="pill-tabs" role="tablist" aria-label="自由切换闯关题号">
        ${scenarios
          .map((item, idx) => {
            const cid = state.dojoProgress.choices[item.id];
            const copt = (item.options || []).find((o) => o.id === cid);
            let mark = '';
            if (copt) {
              mark = copt.score === 100 ? ' 🌟' : copt.score === 50 ? ' ⚠️' : ' 💥';
            }
            return `
              <button type="button" class="pill-tab ${idx === state.dojoIndex ? 'active' : ''}" data-dojo-jump="${idx}" role="tab" aria-selected="${idx === state.dojoIndex ? 'true' : 'false'}">
                第 ${item.number} 关${mark}
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="dojo-scene-box">
        <span class="story-badge">🎬 课堂高压突发危机现场 · 第 ${sc.number} 关</span>
        <h3 class="lesson-title">${esc(sc.title)}</h3>
        <div class="student-bubble">
          ${esc(sc.scene)}
        </div>
      </div>

      <div>
        <p><strong>请选择你作为带领者（Trainer）当下的第一回应：</strong></p>
        <div class="dojo-options">
          ${(sc.options || [])
            .map((opt) => {
              const isSelected = chosenId === opt.id;
              const scoreClass = isSelected ? `selected-${opt.score}` : '';
              const optionLetter = String(opt.id).toUpperCase();
              return `
                <button type="button" class="dojo-opt-btn ${scoreClass}" data-dojo-choose="${esc(opt.id)}" data-scenario-id="${esc(sc.id)}">
                  <div>
                    <strong>选项 ${esc(optionLetter)}${chosenOpt ? ` · 【${esc(opt.style)} · ${opt.score}分】` : ''}</strong>
                  </div>
                  <p>${esc(opt.reply)}</p>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      ${
        chosenOpt
          ? `
            <div class="dojo-feedback-box" aria-live="polite">
              <h4>
                ${
                  chosenOpt.score === 100
                    ? '🏆 100 分 · 辩证高手回应！'
                    : chosenOpt.score === 50
                    ? '⚠️ 50 分 · 讨好退让或失衡陷阱（还可更进一步）'
                    : '❌ 0 分 · 触碰无效化或临床伦理红线'
                }
                <span> — 风格诊断：${esc(chosenOpt.style)}</span>
              </h4>
              <p>${esc(chosenOpt.feedback)}</p>
              <div class="dojo-takeaway">
                <strong>🗝️ 本关核心带组心法锦囊：</strong>${esc(sc.takeaway)}
              </div>
              <div class="hero-actions">
                ${
                  state.dojoIndex > 0
                    ? `<button type="button" class="btn-ghost" data-dojo-jump="${state.dojoIndex - 1}">← 上一关</button>`
                    : ''
                }
                ${
                  state.dojoIndex < scenarios.length - 1
                    ? `<button type="button" class="btn-primary" data-dojo-jump="${state.dojoIndex + 1}">挑战下一关（第 ${state.dojoIndex + 2} 关）→</button>`
                    : `<button type="button" class="btn-primary" id="btn-scroll-dojo-summary">🏅 查看八关通关总评与勋章 ↓</button>`
                }
              </div>
            </div>
          `
          : ''
      }

      ${summaryHtml}
    `;
  }

  function handleDojoChoice(scenarioId, optionId) {
    const sc = (TRAINER.dojoScenarios || []).find((s) => s.id === scenarioId);
    if (!sc) return;
    const opt = (sc.options || []).find((o) => o.id === optionId);
    if (!opt) return;

    state.dojoProgress.choices[scenarioId] = optionId;
    const prevBest = state.dojoProgress.bestScores[scenarioId] || 0;
    if (opt.score >= prevBest) {
      state.dojoProgress.bestScores[scenarioId] = opt.score;
    }
    safeSetJSON(STORAGE_KEYS.dojo, state.dojoProgress);

    renderDojoArena();
    renderGlobalProgress();

    if (opt.score === 100) {
      showToast('🏆 100 分！精准拿捏了“深度确认 + 坚定改变”的辩证张力');
    } else if (opt.score === 50) {
      showToast('⚠️ 50 分：接住了情绪但松动了结构边界，试着对比 100 分答案');
    } else {
      showToast('❌ 0 分 · 触碰无效化或临床伦理红线，请看下方解析校准');
    }
  }

  // ==================== 6. LIBRARY 宝库板块渲染 ====================
  function renderAcronymDecoder() {
    const selectorEl = document.getElementById('acronym-selector-mount');
    const detailEl = document.getElementById('acronym-detail-mount');
    const list = TOOLKIT.acronyms || [];
    if (!selectorEl || !detailEl || !list.length) return;

    selectorEl.innerHTML = list
      .map((acr) => {
        const active = acr.code === state.activeAcronymCode;
        return `
          <button type="button" class="pill-tab ${active ? 'active' : ''}" data-acronym-code="${esc(acr.code)}" role="tab" aria-selected="${active ? 'true' : 'false'}">
            <strong>${esc(acr.code)}</strong>
          </button>
        `;
      })
      .join('');

    const current = list.find((a) => a.code === state.activeAcronymCode) || list[0];
    detailEl.innerHTML = `
      <article class="lesson-card">
        <div class="lesson-header">
          <div>
            <span class="char-tag">${esc(current.module)}</span>
            <h3 class="lesson-title">${esc(current.code)} — ${esc(current.oneLine)}</h3>
            <p class="section-desc"><strong>⏱ 最佳调用时机：</strong>${esc(current.whenToUse)}</p>
          </div>
        </div>
        <div>
          ${(current.letters || [])
            .map(
              (l) => `
              <div class="acronym-letter-row">
                <span class="letter-badge">${esc(l.letter)}</span>
                <div>
                  <strong>${esc(l.en)}</strong>
                  <p>${esc(l.zh)}</p>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </article>
    `;
  }

  function renderFlashcards() {
    const tabsEl = document.getElementById('flashcard-category-tabs');
    const gridEl = document.getElementById('flashcard-grid-mount');
    const countLabel = document.getElementById('flashcard-count-label');
    const cards = TOOLKIT.flashcards || [];
    if (!tabsEl || !gridEl) return;

    const cats = Array.from(new Set(cards.map((c) => c.category)));
    tabsEl.innerHTML = [
      { id: 'all', label: `🗂️ 全部分类 (${cards.length})` },
      ...cats.map((c) => ({
        id: c,
        label: `${c} (${cards.filter((x) => x.category === c).length})`
      }))
    ]
      .map(
        (t) => `
        <button type="button" class="pill-tab ${state.activeFlashcardCat === t.id ? 'active' : ''}" data-flashcard-cat="${esc(t.id)}" role="tab" aria-selected="${state.activeFlashcardCat === t.id ? 'true' : 'false'}">
          ${esc(t.label)}
        </button>
      `
      )
      .join('');

    const q = state.flashcardQuery.trim().toLowerCase();
    const filtered = cards
      .map((card, idx) => ({ card, idx }))
      .filter(({ card }) => {
        if (state.activeFlashcardCat !== 'all' && card.category !== state.activeFlashcardCat) {
          return false;
        }
        if (!q) return true;
        const hay = `${card.en} ${card.cnMainland} ${card.cnTaiwan} ${card.category} ${card.eli5} ${card.tip}`.toLowerCase();
        return hay.includes(q);
      });

    if (countLabel) {
      countLabel.textContent = `当前展示 ${filtered.length} / ${cards.length} 张术语闪卡（点击卡片切换展开实操贴士）`;
    }

    if (!filtered.length) {
      gridEl.innerHTML = `<div class="essence-callout">未找到匹配的术语闪卡，请尝试清空搜索词或切换至「全部分类」。</div>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map(({ card, idx }) => {
        const isFlipped = state.flippedCards.has(idx);
        const diffNote = card.cnMainland !== card.cnTaiwan ? '⚡ 两岸译名有差异' : '✓ 两岸译名一致';
        return `
          <article class="flashcard ${isFlipped ? 'flipped' : ''}" id="flashcard-item-${idx}" data-flip-card="${idx}" tabindex="0" role="button" aria-expanded="${isFlipped ? 'true' : 'false'}">
            <div class="lesson-meta">
              <span class="lesson-num">${esc(card.category)}</span>
              <span>${diffNote}</span>
            </div>
            <h3>${esc(card.en)}</h3>
            <div class="ba-box">
              <div><strong>🇨🇳 大陆译名：</strong>${esc(card.cnMainland)}</div>
              <div><strong>🇹🇼 台湾译名：</strong>${esc(card.cnTaiwan)}</div>
            </div>
            <p><strong>🗣️ 秒懂大白话：</strong>${esc(card.eli5)}</p>
            <div class="flashcard-detail">
              <strong>✨ 临床与生活微贴士：</strong>${esc(card.tip)}
            </div>
            <div class="section-desc">
              <strong>${isFlipped ? '▲ 点击收起实操微贴士' : '💡 点击卡片展开实操微贴士 →'}</strong>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderEssentialBooks() {
    const mount = document.getElementById('books-grid-mount');
    if (!mount) return;
    mount.innerHTML = (TOOLKIT.essentialBooks || [])
      .map(
        (b) => `
        <article class="report-card">
          <span class="char-tag">📚 ${esc(b.tier)}</span>
          <h3>${esc(b.title)}</h3>
          <p class="section-desc"><em>${esc(b.enTitle)}</em></p>
          <p><strong>✍️ 作者与简体版：</strong>${esc(b.author)}</p>
          <p><strong>🔍 繁中版与译本避坑：</strong>${esc(b.taiwanNote)}</p>
          <div class="essence-callout">
            <strong>💡 必读理由：</strong>${esc(b.whyRead)}
          </div>
        </article>
      `
      )
      .join('');
  }

  function renderDeepReports() {
    const tabsEl = document.getElementById('reports-folder-tabs');
    const gridEl = document.getElementById('reports-grid-mount');
    const reports = TOOLKIT.deepReportsIndex || [];
    if (!tabsEl || !gridEl) return;

    const folders = Array.from(new Set(reports.map((r) => r.folder)));
    tabsEl.innerHTML = [
      { id: 'all', label: `📂 全部深度原稿 (${reports.length})` },
      ...folders.map((f) => ({ id: f, label: `${f} (${reports.filter((x) => x.folder === f).length})` }))
    ]
      .map(
        (t) => `
        <button type="button" class="pill-tab ${state.activeReportFolder === t.id ? 'active' : ''}" data-report-folder="${esc(t.id)}" role="tab" aria-selected="${state.activeReportFolder === t.id ? 'true' : 'false'}">
          ${esc(t.label)}
        </button>
      `
      )
      .join('');

    const visible = reports.filter((r) => state.activeReportFolder === 'all' || r.folder === state.activeReportFolder);
    gridEl.innerHTML = visible
      .map((rep) => {
        const ghUrl = toGitHubUrl(rep.path);
        return `
          <article class="report-card">
            <div class="lesson-meta">
              <span class="lesson-num">${esc(rep.folder)}</span>
              <span>📝 ${esc(rep.words)}</span>
            </div>
            <h3>${esc(rep.title)}</h3>
            <p><strong>✨ 核心精华：</strong>${esc(rep.highlight)}</p>
            <div class="hero-actions">
              <button type="button" class="btn-primary" data-open-doc="${esc(rep.path)}" data-doc-title="${esc(rep.title)}">
                📖 在线深读原稿
              </button>
              <a href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer" class="btn-ghost">
                ↗ GitHub 源文档
              </a>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // ==================== 升级版安全 Markdown / LaTeX / Mermaid 渲染引擎与阅读抽屉 ====================
  function sanitizeHref(rawHref) {
    const trimmed = String(rawHref || '').trim();
    if (/^(javascript|vbscript|data):/i.test(trimmed)) {
      return '#';
    }
    return trimmed;
  }

  function slugifyHeading(raw) {
    return String(raw || '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_~]/g, '')
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
  }

  function renderInlineMath(rawExpr) {
    let s = String(rawExpr || '')
      .replace(/\\leftrightarrow(?![A-Za-z])/g, '↔')
      .replace(/\\Leftrightarrow(?![A-Za-z])/g, '⇔')
      .replace(/\\rightarrow(?![A-Za-z])/g, '→')
      .replace(/\\Rightarrow(?![A-Za-z])/g, '⇒')
      .replace(/\\to(?![A-Za-z])/g, '→')
      .replace(/\\leftarrow(?![A-Za-z])/g, '←')
      .replace(/\\Leftarrow(?![A-Za-z])/g, '⇐')
      .replace(/\\geq?(?![A-Za-z])/g, '≥')
      .replace(/\\leq?(?![A-Za-z])/g, '≤')
      .replace(/\\neq?(?![A-Za-z])/g, '≠')
      .replace(/\\times(?![A-Za-z])/g, '×')
      .replace(/\\pm(?![A-Za-z])/g, '±')
      .replace(/\\approx(?![A-Za-z])/g, '≈')
      .replace(/\\cdot(?![A-Za-z])/g, '·')
      .replace(/\\alpha(?![A-Za-z])/g, 'α')
      .replace(/\\beta(?![A-Za-z])/g, 'β')
      .replace(/\\gamma(?![A-Za-z])/g, 'γ')
      .replace(/\\delta(?![A-Za-z])/g, 'δ')
      .replace(/\\Delta(?![A-Za-z])/g, 'Δ')
      .replace(/\\mu(?![A-Za-z])/g, 'μ')
      .replace(/\\sigma(?![A-Za-z])/g, 'σ')
      .replace(/\\[,;]\s*/g, ' ')
      .replace(/_\{([^}]+)\}/g, '<sub>$1</sub>')
      .replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>')
      .replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>')
      .replace(/\^([A-Za-z0-9+-])/g, '<sup>$1</sup>');
    return `<span class="math-inline">${s.trim()}</span>`;
  }

  function parseInlineMarkdown(rawText) {
    // 1. 先完整 HTML 转义防注入
    let text = esc(rawText);

    // 2. 保护行内代码 `code`（内部原样保留，不参与 <br> 或 LaTeX 解析）
    const codeSlots = [];
    text = text.replace(/`([^`]+)`/g, (_, codeContent) => {
      const token = `@@INLINE_CODE_${codeSlots.length}@@`;
      codeSlots.push(`<code>${codeContent}</code>`);
      return token;
    });

    // 3. 放行安全的行内 <br> / <br/> 换行（修复复杂表格 400+ 处 &lt;br&gt;）
    text = text.replace(/&lt;br\s*\/?&gt;/gi, '<br />');

    // 4. 处理转义美元符 \$ 与行内 LaTeX 数学公式 $...$
    text = text.replace(/\\\$/g, '@@ESCAPED_DOLLAR@@');
    const mathSlots = [];
    text = text.replace(/\$((?:[^$\\]|\\.)+)\$/g, (_, expr) => {
      const token = `@@INLINE_MATH_${mathSlots.length}@@`;
      mathSlots.push(renderInlineMath(expr));
      return token;
    });

    // 5. 链接 [label](url)：区分抽屉内 #slug 锚点、站内 .md 原稿与外部链接
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, rawUrl) => {
      const unescapedUrl = rawUrl.replace(/&amp;/g, '&').replace(/&#39;/g, "'");
      const safeUrl = sanitizeHref(unescapedUrl);
      if (safeUrl.startsWith('#') && safeUrl.length > 1) {
        const slug = safeUrl.slice(1);
        return `<a href="${esc(safeUrl)}" data-reader-anchor="${esc(slug)}">${label}</a>`;
      }
      if (/\.md(#.*)?$/i.test(safeUrl) && !/^https?:\/\//i.test(safeUrl)) {
        const hashIdx = safeUrl.indexOf('#');
        const cleanDoc = hashIdx >= 0 ? safeUrl.slice(0, hashIdx) : safeUrl;
        const hashFrag = hashIdx >= 0 ? safeUrl.slice(hashIdx + 1) : '';
        const plainTitle = label.replace(/@@INLINE_(?:CODE|MATH)_\d+@@/g, '').replace(/[*_~]/g, '').trim();
        return `<a href="#" data-open-doc="${esc(cleanDoc)}"${hashFrag ? ` data-open-hash="${esc(hashFrag)}"` : ''} data-doc-title="${esc(plainTitle || cleanDoc)}">📖 ${label}</a>`;
      }
      return `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
    });

    // 6. 加粗、斜体与删除线
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>');

    // 7. 全局安全还原数学槽位、转义 $ 与行内代码槽位（用 split/join 杜绝特殊替换符问题）
    mathSlots.forEach((mathHtml, idx) => {
      text = text.split(`@@INLINE_MATH_${idx}@@`).join(mathHtml);
    });
    text = text.split('@@ESCAPED_DOLLAR@@').join('$');
    codeSlots.forEach((htmlSnippet, idx) => {
      text = text.split(`@@INLINE_CODE_${idx}@@`).join(htmlSnippet);
    });

    return text;
  }

  function cleanMermaidLabel(raw) {
    return String(raw || '')
      .trim()
      .replace(/^["']+|["']+$/g, '')
      .replace(/<br\s*\/?>/gi, ' / ')
      .replace(/"/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function renderMermaidReadableBlock(mermaidSrc) {
    const rawLines = String(mermaidSrc || '').replace(/\r\n/g, '\n').split('\n');
    const nodeMap = {};
    const subgraphs = [];
    let currentSubgraph = null;

    // 第一遍扫描：提取所有 subgraph 标题与节点中文标签存入 nodeMap[ID]
    rawLines.forEach((rawLine) => {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('%%')) return;

      const subMatch =
        trimmed.match(/^subgraph\s+([A-Za-z0-9_]+)\s*\[\s*"([^"]+)"\s*\]/i) ||
        trimmed.match(/^subgraph\s+([A-Za-z0-9_]+)\s*\[([^\]]+)\]/i);
      if (subMatch) {
        const sgId = subMatch[1];
        const sgTitle = cleanMermaidLabel(subMatch[2]);
        nodeMap[sgId] = `【${sgTitle}】`;
        currentSubgraph = { id: sgId, title: sgTitle, members: [] };
        subgraphs.push(currentSubgraph);
        return;
      }
      if (/^end\b/i.test(trimmed)) {
        currentSubgraph = null;
        return;
      }

      let m;
      const stadiumRe = /\b([A-Za-z0-9_]+)\(\[\s*"([^"]+)"\s*\]\)/g;
      while ((m = stadiumRe.exec(trimmed)) !== null) {
        nodeMap[m[1]] = cleanMermaidLabel(m[2]);
        if (currentSubgraph && !currentSubgraph.members.includes(m[1])) currentSubgraph.members.push(m[1]);
      }

      const squareQuoteRe = /\b([A-Za-z0-9_]+)\[\s*"([^"]+)"\s*\]/g;
      while ((m = squareQuoteRe.exec(trimmed)) !== null) {
        if (m[1].toLowerCase() === 'subgraph') continue;
        nodeMap[m[1]] = cleanMermaidLabel(m[2]);
        if (currentSubgraph && !currentSubgraph.members.includes(m[1])) currentSubgraph.members.push(m[1]);
      }

      const diamondQuoteRe = /\b([A-Za-z0-9_]+)\{\s*"([^"]+)"\s*\}/g;
      while ((m = diamondQuoteRe.exec(trimmed)) !== null) {
        nodeMap[m[1]] = `❓ ${cleanMermaidLabel(m[2])}`;
        if (currentSubgraph && !currentSubgraph.members.includes(m[1])) currentSubgraph.members.push(m[1]);
      }

      const roundQuoteRe = /\b([A-Za-z0-9_]+)\(\s*"([^"]+)"\s*\)/g;
      while ((m = roundQuoteRe.exec(trimmed)) !== null) {
        nodeMap[m[1]] = cleanMermaidLabel(m[2]);
        if (currentSubgraph && !currentSubgraph.members.includes(m[1])) currentSubgraph.members.push(m[1]);
      }
    });

    // 统计出现在连线中的节点，以便补充纯分组静态条目展示
    const connectedIds = new Set();
    const steps = [];

    // 第二遍扫描：先剥离行内节点定义只留纯 ID，再精准解析 <--> / -.-> / ==> / --> 与边标签
    rawLines.forEach((rawLine) => {
      const trimmed = rawLine.trim();
      if (
        !trimmed ||
        trimmed.startsWith('%%') ||
        /^(flowchart|graph|sequenceDiagram|stateDiagram|classDiagram|style|classDef|linkStyle|direction|subgraph|end\b)/i.test(trimmed)
      ) {
        return;
      }

      if (!/(?:<-->|-\.->|==>|-->)/.test(trimmed)) return;

      let simplified = trimmed
        .replace(/\b([A-Za-z0-9_]+)\(\[\s*"([^"]+)"\s*\]\)/g, (_, id, lbl) => {
          if (!nodeMap[id]) nodeMap[id] = cleanMermaidLabel(lbl);
          return id;
        })
        .replace(/\b([A-Za-z0-9_]+)\[\s*"([^"]+)"\s*\]/g, (_, id, lbl) => {
          if (!nodeMap[id]) nodeMap[id] = cleanMermaidLabel(lbl);
          return id;
        })
        .replace(/\b([A-Za-z0-9_]+)\{\s*"([^"]+)"\s*\}/g, (_, id, lbl) => {
          if (!nodeMap[id]) nodeMap[id] = `❓ ${cleanMermaidLabel(lbl)}`;
          return id;
        })
        .replace(/\b([A-Za-z0-9_]+)\(\s*"([^"]+)"\s*\)/g, (_, id, lbl) => {
          if (!nodeMap[id]) nodeMap[id] = cleanMermaidLabel(lbl);
          return id;
        })
        .replace(/\b([A-Za-z0-9_]+)\[([^"\]\n]+)\]/g, (_, id, lbl) => {
          if (!nodeMap[id]) nodeMap[id] = cleanMermaidLabel(lbl);
          return id;
        })
        .replace(/\b([A-Za-z0-9_]+)\{([^"\}\n]+)\}/g, (_, id, lbl) => {
          if (!nodeMap[id]) nodeMap[id] = `❓ ${cleanMermaidLabel(lbl)}`;
          return id;
        });

      const edgeRe = /\s*(<-->|-\.->|==>|-->)\s*(?:\|"?([^"|]+)"?\|\s*)?/g;
      let lastIdx = 0;
      let match;
      const renderedSegments = [];

      const resolveId = (rawId) => {
        const cleanId = rawId.trim();
        if (!cleanId) return '';
        connectedIds.add(cleanId);
        return nodeMap[cleanId] || cleanMermaidLabel(cleanId);
      };

      while ((match = edgeRe.exec(simplified)) !== null) {
        const leftId = simplified.slice(lastIdx, match.index);
        if (leftId.trim()) {
          renderedSegments.push(resolveId(leftId));
        }
        const op = match[1];
        const edgeLbl = match[2] ? cleanMermaidLabel(match[2]) : '';
        if (op === '<-->') {
          renderedSegments.push(edgeLbl ? ` ⟷（${edgeLbl}）⟷ ` : ' ⟷ ');
        } else if (op === '-.->') {
          renderedSegments.push(edgeLbl ? ` ┈┈（${edgeLbl}）┈┈▶ ` : ' ┈┈▶ ');
        } else if (op === '==>') {
          renderedSegments.push(edgeLbl ? ` ══（${edgeLbl}）══▶ ` : ' ══▶ ');
        } else {
          renderedSegments.push(edgeLbl ? ` ──（${edgeLbl}）──▶ ` : ' ──▶ ');
        }
        lastIdx = edgeRe.lastIndex;
      }

      const rightId = simplified.slice(lastIdx);
      if (rightId.trim()) {
        renderedSegments.push(resolveId(rightId));
      }

      if (renderedSegments.length >= 3) {
        steps.push(renderedSegments.join(''));
      }
    });

    const groupSummaries = subgraphs
      .map((sg) => {
        const standaloneMembers = sg.members.filter((id) => !connectedIds.has(id) && nodeMap[id]);
        if (!standaloneMembers.length) return '';
        return `📦 【${sg.title}】包含：${standaloneMembers.map((id) => nodeMap[id]).join('；')}`;
      })
      .filter(Boolean);

    const allDisplayLines = [...groupSummaries, ...steps];
    const stepListHtml = allDisplayLines.length
      ? `<ul>${allDisplayLines.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`
      : '';

    return `
      <div class="essence-callout">
        <strong>📊 结构化逻辑流程图解析：</strong>
        ${stepListHtml}
        <details class="deep-drawer">
          <summary>查看原始 Mermaid 流程图定义代码</summary>
          <div class="deep-content"><pre><code>${esc(mermaidSrc)}</code></pre></div>
        </details>
      </div>
    `;
  }

  function formatListItemContent(rawItemText) {
    const trimmed = String(rawItemText || '').trim();
    const taskMatch = trimmed.match(/^\[([ xX])\]\s+([\s\S]*)$/);
    if (taskMatch) {
      const isChecked = taskMatch[1].toLowerCase() === 'x';
      return `<span class="md-task-box" aria-hidden="true">${isChecked ? '✅' : '☐'}</span>${parseInlineMarkdown(taskMatch[2].trim())}`;
    }
    return parseInlineMarkdown(trimmed);
  }

  function renderSubItemsHtml(subItems) {
    if (!subItems.length) return '';
    const html = [];
    let idx = 0;
    html.push('<ul>');
    while (idx < subItems.length) {
      const cur = subItems[idx];
      let inner = cur.html;
      const deepChildren = [];
      idx += 1;
      while (idx < subItems.length && subItems[idx].deep && !cur.deep) {
        deepChildren.push(`<li>${subItems[idx].html}</li>`);
        idx += 1;
      }
      if (deepChildren.length) {
        inner += `<ul>${deepChildren.join('')}</ul>`;
      }
      html.push(`<li>${inner}</li>`);
    }
    html.push('</ul>');
    return html.join('');
  }

  function renderQuoteInnerLines(rawLines) {
    const blocks = [];
    let k = 0;
    while (k < rawLines.length) {
      const ql = rawLines[k].trim();
      if (!ql) {
        k += 1;
        continue;
      }
      if (/^[-*+]\s+/.test(ql)) {
        const ulItems = [];
        while (k < rawLines.length && /^[-*+]\s+/.test(rawLines[k].trim())) {
          ulItems.push(`<li>${formatListItemContent(rawLines[k].trim().replace(/^[-*+]\s+/, ''))}</li>`);
          k += 1;
        }
        blocks.push(`<ul>${ulItems.join('')}</ul>`);
        continue;
      }
      if (/^\d+\.\s+/.test(ql)) {
        const firstNumMatch = ql.match(/^(\d+)\.\s+/);
        const startNum = firstNumMatch ? Number(firstNumMatch[1]) : 1;
        const olItems = [];
        while (k < rawLines.length && /^\d+\.\s+/.test(rawLines[k].trim())) {
          olItems.push(`<li>${formatListItemContent(rawLines[k].trim().replace(/^\d+\.\s+/, ''))}</li>`);
          k += 1;
        }
        blocks.push(`<ol${startNum !== 1 ? ` start="${startNum}"` : ''}>${olItems.join('')}</ol>`);
        continue;
      }
      const paraGroup = [];
      while (
        k < rawLines.length &&
        rawLines[k].trim() !== '' &&
        !/^[-*+]\s+/.test(rawLines[k].trim()) &&
        !/^\d+\.\s+/.test(rawLines[k].trim())
      ) {
        paraGroup.push(parseInlineMarkdown(rawLines[k].trim()));
        k += 1;
      }
      if (paraGroup.length) {
        blocks.push(`<p>${paraGroup.join('<br />')}</p>`);
      }
    }
    return blocks.join('');
  }

  function renderMarkdownToHtml(markdown, baseDir) {
    const normalized = String(markdown || '').replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    const htmlParts = [];
    const toc = [];
    let headingSeq = 0;

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      // 空行
      if (!trimmed) {
        i += 1;
        continue;
      }

      // 围栏代码块 ```
      if (trimmed.startsWith('```')) {
        const lang = trimmed.slice(3).trim().toLowerCase();
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1; // 跳过闭合 ```
        const codeBody = codeLines.join('\n');
        if (lang === 'mermaid') {
          htmlParts.push(renderMermaidReadableBlock(codeBody));
        } else {
          htmlParts.push(`<pre><code class="lang-${esc(lang || 'text')}">${esc(codeBody)}</code></pre>`);
        }
        continue;
      }

      // 水平分割线
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        htmlParts.push('<hr />');
        i += 1;
        continue;
      }

      // 标题 # ~ ######（生成章节 ID 与 GitHub 兼容中文锚点 slug）
      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const rawHeading = headingMatch[2].trim();
        headingSeq += 1;
        const anchorId = `md-sec-${headingSeq}`;
        const slug = slugifyHeading(rawHeading);
        if (level === 2) {
          toc.push({ id: anchorId, text: rawHeading.replace(/[*`~]/g, '') });
        }
        htmlParts.push(
          `<h${level} id="${anchorId}" data-heading-slug="${esc(slug)}">${parseInlineMarkdown(rawHeading)}</h${level}>`
        );
        i += 1;
        continue;
      }

      // Markdown 表格（支持转义竖线 \| 与外层滚动容器）
      if (trimmed.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
        const parseCells = (rowStr) => {
          let s = rowStr.trim().replace(/\\\|/g, '@@ESCAPED_PIPE@@');
          if (s.startsWith('|')) s = s.slice(1);
          if (s.endsWith('|')) s = s.slice(0, -1);
          return s.split('|').map((c) => parseInlineMarkdown(c.replace(/@@ESCAPED_PIPE@@/g, '|').trim()));
        };

        const headers = parseCells(lines[i]);
        i += 2; // 跳过表头与分隔行
        const bodyRows = [];
        while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
          bodyRows.push(parseCells(lines[i]));
          i += 1;
        }

        htmlParts.push(`
          <div class="md-table-wrap">
            <table>
              <thead>
                <tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr>
              </thead>
              <tbody>
                ${bodyRows
                  .map(
                    (row) =>
                      `<tr>${headers.map((_, cIdx) => `<td>${row[cIdx] !== undefined ? row[cIdx] : ''}</td>`).join('')}</tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `);
        continue;
      }

      // 引用块 > 及 GitHub 风格 [!NOTE]/[!TIP]/[!IMPORTANT]/[!WARNING]/[!CAUTION] 告警框
      if (trimmed.startsWith('>')) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i += 1;
        }

        const firstLine = (quoteLines[0] || '').trim();
        const alertMatch = firstLine.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
        if (alertMatch) {
          const kind = alertMatch[1].toUpperCase();
          const restFirst = alertMatch[2] ? alertMatch[2].trim() : '';
          const bodyLines = restFirst ? [restFirst, ...quoteLines.slice(1)] : quoteLines.slice(1);
          const alertMetaMap = {
            WARNING: { badge: '🚨 安全警示', cls: 'redline-alert md-alert' },
            CAUTION: { badge: '🚨 安全警示', cls: 'redline-alert md-alert' },
            IMPORTANT: { badge: '⚡ 核心要点', cls: 'distinction-banner md-alert' },
            TIP: { badge: '💡 实操贴士', cls: 'essence-callout md-alert' },
            NOTE: { badge: '📌 补充说明', cls: 'essence-callout md-alert' }
          };
          const meta = alertMetaMap[kind] || alertMetaMap.NOTE;
          htmlParts.push(`
            <div class="${meta.cls}">
              <div class="md-alert-badge"><strong>${meta.badge}</strong></div>
              ${renderQuoteInnerLines(bodyLines)}
            </div>
          `);
        } else {
          htmlParts.push(`<blockquote class="essence-callout">${renderQuoteInnerLines(quoteLines)}</blockquote>`);
        }
        continue;
      }

      // 无序列表（支持 [ ] / [x] 复选框与缩进子列表）
      if (/^\s{0,1}[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s{0,1}[-*+]\s+/.test(lines[i])) {
          const mainText = lines[i].replace(/^\s{0,1}[-*+]\s+/, '');
          let liHtml = formatListItemContent(mainText);
          const subItems = [];
          i += 1;
          while (i < lines.length) {
            const subM = lines[i].match(/^(\s{2,})(?:[-*+]|\d+\.)\s+(.+)$/);
            if (subM) {
              const indentLen = subM[1].replace(/\t/g, '  ').length;
              subItems.push({ deep: indentLen >= 5, html: formatListItemContent(subM[2]) });
              i += 1;
              continue;
            }
            break;
          }
          if (subItems.length) {
            liHtml += renderSubItemsHtml(subItems);
          }
          items.push(`<li>${liHtml}</li>`);
          if (i < lines.length && lines[i].trim() === '' && i + 1 < lines.length && /^\s{0,1}[-*+]\s+/.test(lines[i + 1])) {
            i += 1;
          }
        }
        htmlParts.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      // 有序列表（保留起始序号，遇到缩进子列表嵌套在当前 <li> 内而不重置为 1.）
      const olStartMatch = line.match(/^\s{0,1}(\d+)\.\s+(.+)$/);
      if (olStartMatch) {
        const startNum = Number(olStartMatch[1]);
        const items = [];
        while (i < lines.length) {
          const curMatch = lines[i].match(/^\s{0,1}(\d+)\.\s+(.+)$/);
          if (!curMatch) break;
          let liHtml = formatListItemContent(curMatch[2]);
          const subItems = [];
          i += 1;
          while (i < lines.length) {
            const subM = lines[i].match(/^(\s{2,})(?:[-*+]|\d+\.)\s+(.+)$/);
            if (subM) {
              const indentLen = subM[1].replace(/\t/g, '  ').length;
              subItems.push({ deep: indentLen >= 5, html: formatListItemContent(subM[2]) });
              i += 1;
              continue;
            }
            if (lines[i].trim() === '' && i + 1 < lines.length && /^\s{2,}(?:[-*+]|\d+\.)\s+/.test(lines[i + 1])) {
              i += 1;
              continue;
            }
            break;
          }
          if (subItems.length) {
            liHtml += renderSubItemsHtml(subItems);
          }
          items.push(`<li>${liHtml}</li>`);
          if (i < lines.length && lines[i].trim() === '' && i + 1 < lines.length && /^\s{0,1}\d+\.\s+/.test(lines[i + 1])) {
            i += 1;
          }
        }
        htmlParts.push(`<ol${startNum !== 1 ? ` start="${startNum}"` : ''}>${items.join('')}</ol>`);
        continue;
      }

      // 普通段落（合并连续文本行）
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !lines[i].trim().startsWith('#') &&
        !lines[i].trim().startsWith('```') &&
        !lines[i].trim().startsWith('>') &&
        !/^\s*[-*+]\s+/.test(lines[i]) &&
        !/^\s*\d+\.\s+/.test(lines[i]) &&
        !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
      ) {
        paraLines.push(parseInlineMarkdown(lines[i].trim()));
        i += 1;
      }
      if (paraLines.length) {
        htmlParts.push(`<p>${paraLines.join(' ')}</p>`);
      } else {
        i += 1;
      }
    }

    // 修正相对路径原稿跳转基准目录（精准区分根目录 ./01-xxx/... 与同级目录 ./02-file.md）
    let finalHtml = htmlParts.join('\n');
    if (baseDir) {
      finalHtml = finalHtml.replace(/data-open-doc="([^"]+)"/g, (full, rel) => {
        if (
          /^\.?\/0[1-6]-[a-z0-9-]+\//i.test(rel) ||
          /^\.?\/00-executive-summary/i.test(rel) ||
          /^\.?\/README\.md$/i.test(rel)
        ) {
          return full;
        }
        const resolved = resolveRelativeDocPath(baseDir, rel);
        return `data-open-doc="${esc(resolved)}"`;
      });
    }

    const tocHtml =
      toc.length > 1
        ? `
          <nav class="essence-callout" aria-label="本文章节速览">
            <strong>📑 章节速览直达：</strong>
            <div class="pill-tabs">
              ${toc.map((item) => `<a href="#${item.id}" class="pill-tab" data-reader-anchor="${item.id}">${esc(item.text)}</a>`).join('')}
            </div>
          </nav>
        `
        : '';

    return tocHtml + finalHtml;
  }

  function resolveRelativeDocPath(baseDir, relPath) {
    if (String(relPath || '').startsWith('/')) {
      return '.' + relPath;
    }
    const stack = baseDir.split('/').filter(Boolean);
    relPath.split('/').forEach((seg) => {
      if (!seg || seg === '.') return;
      if (seg === '..') {
        stack.pop();
      } else {
        stack.push(seg);
      }
    });
    return './' + stack.join('/');
  }

  function scrollReaderToAnchor(rawAnchor) {
    if (!rawAnchor) return;
    const bodyEl = document.getElementById('reader-body');
    if (!bodyEl) return;
    let decoded = rawAnchor;
    try {
      decoded = decodeURIComponent(rawAnchor);
    } catch (e) {}

    let targetEl = bodyEl.querySelector(`[id="${CSS.escape(decoded)}"]`) || document.getElementById(decoded);
    if (!targetEl) {
      const normSlug = slugifyHeading(decoded);
      targetEl =
        bodyEl.querySelector(`[data-heading-slug="${CSS.escape(decoded.toLowerCase())}"]`) ||
        (normSlug ? bodyEl.querySelector(`[data-heading-slug="${CSS.escape(normSlug)}"]`) : null);
    }
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function openReaderDrawer(docPath, docTitle, docHash) {
    if (!docPath) return;
    const cleanRel = './' + normalizeDocPath(docPath);
    const ghUrl = toGitHubUrl(cleanRel);

    const reportMeta = (TOOLKIT.deepReportsIndex || []).find((r) => normalizeDocPath(r.path) === normalizeDocPath(cleanRel));
    const displayTitle = docTitle || (reportMeta && reportMeta.title) || normalizeDocPath(cleanRel);
    const folderLabel = (reportMeta && `${reportMeta.folder} · ${reportMeta.words}`) || '深度循证研究原稿';

    const backdrop = document.getElementById('reader-backdrop');
    const drawer = document.getElementById('reader-drawer');
    const titleEl = document.getElementById('reader-doc-title');
    const folderEl = document.getElementById('reader-doc-folder');
    const ghLink = document.getElementById('reader-github-link');
    const bodyEl = document.getElementById('reader-body');

    if (!backdrop || !drawer || !bodyEl) return;

    if (!backdrop.classList.contains('open') && document.activeElement instanceof HTMLElement) {
      state.lastReaderTrigger = document.activeElement;
    }

    if (titleEl) titleEl.textContent = displayTitle;
    if (folderEl) folderEl.textContent = folderLabel;
    if (ghLink) ghLink.setAttribute('href', ghUrl);

    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    drawer.classList.add('open');
    document.body.style.overflow = 'hidden';
    bodyEl.scrollTop = 0;

    setTimeout(() => {
      const closeBtn = document.getElementById('btn-close-reader');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }, 30);

    const baseDir = normalizeDocPath(cleanRel).split('/').slice(0, -1).join('/');

    if (state.markdownCache[cleanRel]) {
      bodyEl.innerHTML = renderMarkdownToHtml(state.markdownCache[cleanRel], baseDir);
      if (docHash) {
        setTimeout(() => scrollReaderToAnchor(docHash), 50);
      }
      return;
    }

    bodyEl.innerHTML = `
      <div class="essence-callout">
        ⏳ 正在加载《${esc(displayTitle)}》万字循证原稿，请稍候...
      </div>
    `;

    fetch(cleanRel)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((mdText) => {
        state.markdownCache[cleanRel] = mdText;
        bodyEl.innerHTML = renderMarkdownToHtml(mdText, baseDir);
        if (docHash) {
          setTimeout(() => scrollReaderToAnchor(docHash), 50);
        }
      })
      .catch(() => {
        const isFileProto = window.location.protocol === 'file:';
        bodyEl.innerHTML = `
          <div class="pitfall-box">
            <div class="pitfall-wrong">
              <h4>📄 本地直接双击打开提示（浏览器安全策略限制）</h4>
              <p>
                ${
                  isFileProto
                    ? '检测到您当前通过本地 <code>file://</code> 协议直接打开网页，现代浏览器的同源安全策略（CORS）不允许直接读取本地 Markdown 文件。'
                    : '当前网络环境未能读取到该篇原稿文件。'
                }
              </p>
              <p>您可以在项目根目录运行 <code>python3 -m http.server 8080</code> 后访问 <code>http://localhost:8080</code> 享受丝滑抽屉内阅读，或直接点击下方按钮在 GitHub 在线阅读完整原稿：</p>
              <div class="hero-actions">
                <a href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer" class="btn-primary">
                  ↗ 在 GitHub 阅读《${esc(displayTitle)}》完整源文档
                </a>
              </div>
            </div>
          </div>
        `;
      });
  }

  function closeReaderDrawer() {
    const backdrop = document.getElementById('reader-backdrop');
    const drawer = document.getElementById('reader-drawer');
    // 关闭前先移出抽屉内部焦点，彻底消除 Blocked aria-hidden 警告
    if (backdrop && backdrop.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (state.lastReaderTrigger && document.contains(state.lastReaderTrigger)) {
      try {
        state.lastReaderTrigger.focus({ preventScroll: true });
      } catch (e) {}
    }
    if (backdrop) {
      backdrop.classList.remove('open');
      backdrop.setAttribute('aria-hidden', 'true');
    }
    if (drawer) {
      drawer.classList.remove('open');
    }
    syncBodyScrollLock();
  }

  // ==================== 全局搜索（⌘K / Ctrl+K） ====================
  function buildSearchIndex() {
    const idx = [];

    // 1. 底层逻辑 5 课
    (FOUNDATIONS.lessons || []).forEach((l) => {
      const char = (l.storyScene && CHARACTER_MAP[l.storyScene.characterId]) || {};
      idx.push({
        type: '🌱 底层微课',
        title: `第 ${l.number} 讲 · ${l.title}`,
        snippet: l.oneLineEssence,
        keywords: `${l.title} ${l.subtitle} ${l.oneLineEssence} ${char.name || ''} ${(l.storyScene && l.storyScene.sceneTitle) || ''} ${(l.keyPoints || []).map((k) => k.title + ' ' + k.analogy).join(' ')}`,
        action: () => {
          state.homeLessonCharFilter = 'all';
          renderFoundationsLessons();
          switchView('home', { skipScroll: true });
          scrollToElementWithHighlight(`lesson-${l.id}`);
        }
      });
    });

    // 2. 四大模块 12 节技能微课
    (SKILLS.modules || []).forEach((mod) => {
      (mod.lessons || []).forEach((l) => {
        const char = (l.storyScene && CHARACTER_MAP[l.storyScene.characterId]) || {};
        idx.push({
          type: `${mod.icon} ${mod.name}微课`,
          title: `${l.code} · ${l.title}`,
          snippet: l.oneLineEssence,
          keywords: `${l.code} ${l.title} ${mod.name} ${mod.enName} ${l.oneLineEssence} ${char.name || ''} ${(l.coreSteps || []).map((s) => s.name + ' ' + s.detail).join(' ')}`,
          action: () => {
            state.activeSkillModule = 'all';
            renderSkillsModules();
            switchView('skills', { skipScroll: true });
            scrollToElementWithHighlight(`lesson-${l.id}`);
          }
        });
      });
    });

    // 3. 八大情绪图谱 & SOS 急救处方
    (SKILLS.emotionAtlas || []).forEach((em, emIdx) => {
      idx.push({
        type: '🗺️ 情绪图谱',
        title: `${em.emoji} ${em.emotion} · 核查事实与相反行动`,
        snippet: em.keyDistinction,
        keywords: `${em.emotion} ${em.urge} ${em.fitsFactsWhen} ${em.oppositeAction} ${em.problemSolving} ${em.keyDistinction}`,
        action: () => {
          state.activeAtlasFilter = String(emIdx);
          renderEmotionAtlas();
          switchView('skills', { skipScroll: true });
          scrollToElementWithHighlight('skills-atlas-section');
        }
      });
    });

    (TOOLKIT.sosEmotions || []).forEach((se) => {
      idx.push({
        type: '🚨 实时急救',
        title: `${se.emoji} ${se.label} · 30秒急救处方`,
        snippet: se.factCheckQuestion,
        keywords: `${se.label} ${se.bodyClue} ${se.highSudsAction} ${se.factCheckQuestion} ${se.ifNotFit.skill} ${se.ifFits.skill}`,
        action: () => {
          state.sosEmotionId = se.id;
          renderSosAll();
          switchView('sos', { skipScroll: true });
          scrollToElementWithHighlight('sos-router-section');
        }
      });
    });

    // 4. 11 组黄金口诀
    (TOOLKIT.acronyms || []).forEach((acr) => {
      idx.push({
        type: '🔤 黄金口诀',
        title: `${acr.code}（${acr.module}）`,
        snippet: `${acr.oneLine} · ${acr.whenToUse}`,
        keywords: `${acr.code} ${acr.module} ${acr.oneLine} ${acr.whenToUse} ${(acr.letters || []).map((l) => l.en + ' ' + l.zh).join(' ')}`,
        action: () => {
          state.activeAcronymCode = acr.code;
          renderAcronymDecoder();
          switchView('library', { skipScroll: true });
          scrollToElementWithHighlight('library-acronyms');
        }
      });
    });

    // 5. 30 张两岸术语闪卡
    (TOOLKIT.flashcards || []).forEach((fc, fcIdx) => {
      idx.push({
        type: '🗂️ 两岸术语卡',
        title: `${fc.en}｜大陆：${fc.cnMainland} / 台湾：${fc.cnTaiwan}`,
        snippet: fc.eli5,
        keywords: `${fc.en} ${fc.cnMainland} ${fc.cnTaiwan} ${fc.category} ${fc.eli5} ${fc.tip}`,
        action: () => {
          state.activeFlashcardCat = 'all';
          state.flashcardQuery = '';
          const inputEl = document.getElementById('flashcard-search-input');
          if (inputEl) inputEl.value = '';
          state.flippedCards.add(fcIdx);
          renderFlashcards();
          switchView('library', { skipScroll: true });
          scrollToElementWithHighlight(`flashcard-item-${fcIdx}`);
        }
      });
    });

    // 6. Trainer 学院精选核心板块（六级确认 / 精神卫生法 12356 / 四大赛道）
    idx.push({
      type: '🎓 讲师内功',
      title: 'Level 1–6 六级确认（Validation）正反话术对照阶梯',
      snippet: '先关掉杏仁核警报，再推技能改变——对比无效化踩雷与高手确认示范',
      keywords: '确认 Validation 六级确认 V1 V6 真诚平等 无效化 周老师 话术',
      action: () => {
        switchView('trainer', { skipScroll: true });
        scrollToElementWithHighlight('trainer-validation-mount');
      }
    });

    idx.push({
      type: '⚖️ 法规与热线',
      title: '《精神卫生法》三条合规生命线 & 12356 全国心理援助热线',
      snippet: (TRAINER.certificationGuide && TRAINER.certificationGuide.legalAndCrisis && TRAINER.certificationGuide.legalAndCrisis.hotline) || '12356',
      keywords: '精神卫生法 12356 心理危机 自杀转介 认证 DBT-LBC BTech 避坑 合规红线',
      action: () => {
        switchView('trainer', { skipScroll: true });
        scrollToElementWithHighlight('trainer-cert-section');
      }
    });

    // 7. 8 道课堂闯关题
    (TRAINER.dojoScenarios || []).forEach((sc, scIdx) => {
      idx.push({
        type: '🎭 课堂闯关',
        title: `第 ${sc.number} 关 · ${sc.title}`,
        snippet: sc.takeaway,
        keywords: `${sc.title} ${sc.difficulty} ${sc.scene} ${sc.takeaway}`,
        action: () => {
          state.dojoIndex = scIdx;
          renderDojoArena();
          switchView('dojo', { skipScroll: true });
          scrollToElementWithHighlight('dojo-arena-mount');
        }
      });
    });

    // 8. 17 篇深度研究原稿
    (TOOLKIT.deepReportsIndex || []).forEach((rep) => {
      idx.push({
        type: '📄 万字原稿',
        title: `[${rep.folder}] ${rep.title}（${rep.words}）`,
        snippet: rep.highlight,
        keywords: `${rep.folder} ${rep.title} ${rep.highlight} ${rep.path}`,
        action: () => {
          openReaderDrawer(rep.path, rep.title);
        }
      });
    });

    state.searchIndex = idx;
  }

  function highlightEscapedText(rawStr, query) {
    const text = String(rawStr || '');
    if (!query) return esc(text);
    const lowerText = text.toLowerCase();
    const lowerQ = query.toLowerCase();
    const pos = lowerText.indexOf(lowerQ);
    if (pos === -1) return esc(text);
    const before = esc(text.slice(0, pos));
    const match = esc(text.slice(pos, pos + query.length));
    const after = esc(text.slice(pos + query.length));
    return `${before}<mark>${match}</mark>${after}`;
  }

  function getFilteredSearchHits(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    const scored = [];

    state.searchIndex.forEach((item, index) => {
      const titleLower = item.title.toLowerCase();
      const hay = `${item.title} ${item.snippet} ${item.keywords}`.toLowerCase();
      const allMatched = tokens.every((tk) => hay.includes(tk));
      if (!allMatched) return;

      let weight = 10;
      if (titleLower.includes(q)) weight += 50;
      if (item.snippet.toLowerCase().includes(q)) weight += 20;
      scored.push({ item, index, weight });
    });

    scored.sort((a, b) => b.weight - a.weight);
    return scored.slice(0, 24);
  }

  function renderSearchResults(query) {
    const resEl = document.getElementById('global-search-results');
    if (!resEl) return;

    const q = String(query || '').trim();
    if (!q) {
      resEl.setAttribute('role', 'region');
      const hotTags = ['TIPP', '核查事实', '羞耻', 'DEAR MAN', '智慧心', '六级确认', '12356', '林晓'];
      resEl.innerHTML = `
        <div class="essence-callout">
          <p><strong>🔥 热门检索词一键直达：</strong></p>
          <div class="pill-tabs">
            ${hotTags.map((tag) => `<button type="button" class="pill-tab" data-quick-search="${esc(tag)}">${esc(tag)}</button>`).join('')}
          </div>
          <p class="section-desc">支持检索全站 17 节微课、8 大情绪图谱、11 组口诀、30 张两岸术语闪卡、8 道课堂危机闯关与 17 篇万字原稿。</p>
        </div>
      `;
      return;
    }

    const hits = getFilteredSearchHits(q);
    if (!hits.length) {
      resEl.setAttribute('role', 'region');
      resEl.innerHTML = `<div class="essence-callout">未找到包含「<strong>${esc(q)}</strong>」的内容，试试搜索 <code>TIPP</code>、<code>相反行动</code>、<code>确认</code> 或 <code>DEAR MAN</code>。</div>`;
      return;
    }

    resEl.setAttribute('role', 'listbox');
    if (state.searchActiveIdx >= hits.length) {
      state.searchActiveIdx = 0;
    }

    resEl.innerHTML = hits
      .map(
        ({ item, index }, i) => `
        <button type="button" class="search-hit ${i === state.searchActiveIdx ? 'active' : ''}" data-search-hit-idx="${index}" role="option" aria-selected="${i === state.searchActiveIdx ? 'true' : 'false'}">
          <div class="lesson-meta">
            <span class="lesson-num">${esc(item.type)}</span>
          </div>
          <div><strong>${highlightEscapedText(item.title, q)}</strong></div>
          <div class="section-desc">${highlightEscapedText(item.snippet, q)}</div>
        </button>
      `
      )
      .join('');
  }

  function openSearchModal() {
    const backdrop = document.getElementById('search-backdrop');
    const modal = document.getElementById('search-modal');
    const input = document.getElementById('global-search-input');
    if (!backdrop || !input) return;

    if (!backdrop.classList.contains('open') && document.activeElement instanceof HTMLElement) {
      state.lastSearchTrigger = document.activeElement;
    }

    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    if (modal) modal.classList.add('open');
    document.body.style.overflow = 'hidden';

    state.searchActiveIdx = 0;
    renderSearchResults(input.value);
    setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  }

  function closeSearchModal(restoreFocus) {
    const shouldRestore = restoreFocus !== false;
    const backdrop = document.getElementById('search-backdrop');
    const modal = document.getElementById('search-modal');
    // 关闭前先移出弹窗内部焦点，彻底消除 Blocked aria-hidden 警告
    if (backdrop && backdrop.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (shouldRestore && state.lastSearchTrigger && document.contains(state.lastSearchTrigger)) {
      try {
        state.lastSearchTrigger.focus({ preventScroll: true });
      } catch (e) {}
    }
    if (backdrop) {
      backdrop.classList.remove('open');
      backdrop.setAttribute('aria-hidden', 'true');
    }
    if (modal) modal.classList.remove('open');
    syncBodyScrollLock();
  }

  function syncBodyScrollLock() {
    const sOpen = document.getElementById('search-backdrop')?.classList.contains('open');
    const rOpen = document.getElementById('reader-backdrop')?.classList.contains('open');
    document.body.style.overflow = sOpen || rOpen ? 'hidden' : '';
  }

  // ==================== 全局事件委托与交互绑定 ====================
  function bindEvents() {
    // 全局点击委托
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      // 1. 顶部与底部主导航切换
      const navBtn = target.closest('[data-nav]');
      if (navBtn) {
        e.preventDefault();
        switchView(navBtn.getAttribute('data-nav'));
        return;
      }

      // 2. Hero / 快捷跨板块跳转按钮 & 页内锚点跳转
      const scrollTargetBtn = target.closest('[data-scroll-target]');
      if (scrollTargetBtn) {
        const targetId = scrollTargetBtn.getAttribute('data-scroll-target');
        if (targetId) scrollToElementWithHighlight(targetId);
        return;
      }

      const jumpViewBtn = target.closest('[data-jump-view]');
      if (jumpViewBtn) {
        switchView(jumpViewBtn.getAttribute('data-jump-view'));
        return;
      }

      const jumpSkillsBtn = target.closest('[data-jump-skills]');
      if (jumpSkillsBtn) {
        const modId = jumpSkillsBtn.getAttribute('data-jump-skills') || 'emotion-regulation';
        state.activeSkillModule = modId;
        renderSkillsModules();
        switchView('skills', { skipScroll: true });
        scrollToElementWithHighlight('skills-modules-section');
        return;
      }

      // 3. 顶栏进度胶囊点击
      if (target.closest('#header-progress-pill')) {
        switchView('home');
        return;
      }

      // 4. 主题与字号切换
      if (target.closest('#btn-cycle-theme')) {
        cycleTheme();
        return;
      }
      if (target.closest('#btn-cycle-font')) {
        cycleFontSize();
        return;
      }

      // 5. 搜索弹窗开关与点击结果
      if (target.closest('#btn-open-search')) {
        openSearchModal();
        return;
      }
      if (target.closest('#btn-close-search') || target.id === 'search-backdrop') {
        closeSearchModal();
        return;
      }
      const quickSearchBtn = target.closest('[data-quick-search]');
      if (quickSearchBtn) {
        const input = document.getElementById('global-search-input');
        const kw = quickSearchBtn.getAttribute('data-quick-search') || '';
        if (input) {
          input.value = kw;
          state.searchActiveIdx = 0;
          renderSearchResults(kw);
          input.focus();
        }
        return;
      }
      const searchHitBtn = target.closest('[data-search-hit-idx]');
      if (searchHitBtn) {
        const idx = Number(searchHitBtn.getAttribute('data-search-hit-idx'));
        const entry = state.searchIndex[idx];
        closeSearchModal(false);
        if (entry && typeof entry.action === 'function') {
          entry.action();
        }
        return;
      }

      // 6. 打开 / 关闭原稿阅读抽屉 & 目录锚点
      const openDocTrigger = target.closest('[data-open-doc]');
      if (openDocTrigger) {
        e.preventDefault();
        openReaderDrawer(
          openDocTrigger.getAttribute('data-open-doc'),
          openDocTrigger.getAttribute('data-doc-title'),
          openDocTrigger.getAttribute('data-open-hash')
        );
        return;
      }
      if (target.closest('#btn-close-reader') || target.id === 'reader-backdrop') {
        closeReaderDrawer();
        return;
      }
      const readerAnchor = target.closest('[data-reader-anchor]');
      if (readerAnchor) {
        e.preventDefault();
        scrollReaderToAnchor(readerAnchor.getAttribute('data-reader-anchor'));
        return;
      }

      // 7. 微课标记已学
      const checkBtn = target.closest('[data-toggle-lesson]');
      if (checkBtn) {
        toggleLessonCompleted(checkBtn.getAttribute('data-toggle-lesson'));
        return;
      }

      // 8. 主角卡片选择 & 追剧剧单跳转
      const charCard = target.closest('[data-select-char]');
      if (charCard) {
        const cid = charCard.getAttribute('data-select-char');
        state.activeCharacterId = state.activeCharacterId === cid ? null : cid;
        renderCharacters();
        if (state.activeCharacterId) {
          scrollToElementWithHighlight('character-episodes-mount');
        }
        return;
      }
      if (target.closest('#btn-close-char-episodes')) {
        state.activeCharacterId = null;
        renderCharacters();
        return;
      }
      const epBtn = target.closest('[data-goto-episode]');
      if (epBtn) {
        const lessonId = epBtn.getAttribute('data-goto-episode');
        const view = epBtn.getAttribute('data-episode-view');
        const modId = epBtn.getAttribute('data-episode-mod');
        if (view === 'home') {
          state.homeLessonCharFilter = 'all';
          renderFoundationsLessons();
          switchView('home', { skipScroll: true });
          scrollToElementWithHighlight(`lesson-${lessonId}`);
        } else {
          state.activeSkillModule = modId || 'all';
          renderSkillsModules();
          switchView('skills', { skipScroll: true });
          scrollToElementWithHighlight(`lesson-${lessonId}`);
        }
        return;
      }

      // 9. Home 底层微课按主角过滤
      const homeCharTab = target.closest('[data-home-char-tab]');
      if (homeCharTab) {
        state.homeLessonCharFilter = homeCharTab.getAttribute('data-home-char-tab') || 'all';
        renderFoundationsLessons();
        return;
      }

      // 10. Skills 模块胶囊切换 & 八大情绪图谱筛选
      const skillModTab = target.closest('[data-skill-mod-tab]');
      if (skillModTab) {
        state.activeSkillModule = skillModTab.getAttribute('data-skill-mod-tab') || 'all';
        renderSkillsModules();
        return;
      }
      const atlasTab = target.closest('[data-atlas-tab]');
      if (atlasTab) {
        state.activeAtlasFilter = atlasTab.getAttribute('data-atlas-tab') || 'all';
        renderEmotionAtlas();
        return;
      }

      // 11. SOS 急救导航仪交互
      const presetBtn = target.closest('[data-suds-preset]');
      if (presetBtn) {
        state.sosSuds = Number(presetBtn.getAttribute('data-suds-preset'));
        renderSosAll();
        return;
      }
      const emoChip = target.closest('[data-sos-emotion]');
      if (emoChip) {
        state.sosEmotionId = emoChip.getAttribute('data-sos-emotion');
        renderSosEmotionChips();
        renderSosEmergencyAndFactCheck();
        return;
      }
      if (target.closest('#btn-toggle-breath')) {
        toggleBreathTimer();
        return;
      }
      if (target.closest('#btn-show-manual-breath')) {
        state.manualShowBreath = true;
        renderSosEmergencyAndFactCheck();
        return;
      }
      if (target.closest('#btn-hide-manual-breath')) {
        state.manualShowBreath = false;
        stopBreathTimer(false);
        renderSosEmergencyAndFactCheck();
        return;
      }
      if (target.closest('#btn-cooled-down')) {
        stopBreathTimer(false);
        state.sosSuds = 55;
        state.manualShowBreath = false;
        renderSosAll();
        scrollToElementWithHighlight('sos-prescription-box');
        showToast('🌡️ 太棒了！已切换至 55 分黄灯窗口，现在一起核查客观事实吧');
        return;
      }
      const branchBtn = target.closest('[data-sos-branch]');
      if (branchBtn) {
        state.sosBranch = branchBtn.getAttribute('data-sos-branch') === 'fits' ? 'fits' : 'notFit';
        renderSosEmergencyAndFactCheck();
        return;
      }
      if (target.closest('#btn-copy-prescription')) {
        copyCurrentPrescription();
        return;
      }
      if (target.closest('#btn-sync-sos-to-diary')) {
        const emo = getActiveSosEmotion();
        const todayId = getTodayWeekdayId();
        state.activeDiaryDay = todayId;
        const todayEntry = state.diaryData.days[todayId];
        if (emo && todayEntry) {
          const wasLogged = Boolean(
            todayEntry.logged ||
              (todayEntry.skills && todayEntry.skills.length > 0) ||
              (todayEntry.note && todayEntry.note.trim())
          );
          todayEntry.suds = wasLogged ? Math.max(todayEntry.suds, state.sosSuds) : state.sosSuds;
          const prefix = `${emo.emoji}${emo.label}（SUDS ${state.sosSuds}分）`;
          todayEntry.note = todayEntry.note ? `${todayEntry.note}；${prefix}` : prefix;
          todayEntry.logged = true;
          saveDiaryState();
          renderDiaryCard();
          scrollToElementWithHighlight('sos-diary-section');
          showToast('📝 已同步定位至今日日记卡，记得顺手勾选你刚才用到的技能！');
        }
        return;
      }

      // 12. 周度日记卡交互
      const diaryDayBtn = target.closest('[data-diary-day]');
      if (diaryDayBtn) {
        state.activeDiaryDay = diaryDayBtn.getAttribute('data-diary-day') || 'mon';
        renderDiaryCard();
        return;
      }
      const diarySkillBtn = target.closest('[data-diary-skill]');
      if (diarySkillBtn) {
        const skId = diarySkillBtn.getAttribute('data-diary-skill');
        const entry = state.diaryData.days[state.activeDiaryDay];
        if (entry && skId) {
          const idx = entry.skills.indexOf(skId);
          if (idx >= 0) {
            entry.skills.splice(idx, 1);
          } else {
            entry.skills.push(skId);
          }
          entry.logged = true;
          saveDiaryState();
          renderDiaryCard();
        }
        return;
      }
      if (target.closest('#btn-export-diary')) {
        downloadDiaryMarkdown();
        return;
      }
      if (target.closest('#btn-copy-diary')) {
        copyTextToClipboard(generateDiaryMarkdown(), '📋 已复制本周完整 Markdown 日记卡到剪贴板！');
        return;
      }
      if (target.closest('#btn-reset-diary')) {
        if (window.confirm('确定要清空本周 7 天的日记卡记录吗？')) {
          state.diaryData = createEmptyDiaryState();
          saveDiaryState();
          renderDiaryCard();
          showToast('🗑️ 已重置本周日记卡');
        }
        return;
      }

      // 13. Trainer 赛道筛选 & 150分钟时间条交互
      const trackTab = target.closest('[data-track-tab]');
      if (trackTab) {
        state.activeTrackFilter = trackTab.getAttribute('data-track-tab') || 'all';
        renderTrainerTracks();
        return;
      }
      const sessionSeg = target.closest('[data-session-seg]');
      if (sessionSeg) {
        const idx = Number(sessionSeg.getAttribute('data-session-seg'));
        state.activeSessionIdx = state.activeSessionIdx === idx ? -1 : idx;
        renderSessionTimeline();
        if (state.activeSessionIdx >= 0) {
          scrollToElementWithHighlight(`session-row-${idx}`);
        }
        return;
      }

      // 14. Dojo 闯关交互
      const dojoChooseBtn = target.closest('[data-dojo-choose]');
      if (dojoChooseBtn) {
        handleDojoChoice(dojoChooseBtn.getAttribute('data-scenario-id'), dojoChooseBtn.getAttribute('data-dojo-choose'));
        return;
      }
      const dojoJumpBtn = target.closest('[data-dojo-jump]');
      if (dojoJumpBtn) {
        state.dojoIndex = Number(dojoJumpBtn.getAttribute('data-dojo-jump'));
        renderDojoArena();
        scrollToElementWithHighlight('dojo-arena-mount');
        return;
      }
      if (target.closest('#btn-scroll-dojo-summary')) {
        state.dojoShowSummary = true;
        renderDojoArena();
        scrollToElementWithHighlight('dojo-final-report');
        return;
      }
      if (target.closest('#btn-reset-dojo-round')) {
        state.dojoProgress.choices = {};
        state.dojoIndex = 0;
        state.dojoShowSummary = false;
        safeSetJSON(STORAGE_KEYS.dojo, state.dojoProgress);
        renderDojoArena();
        renderGlobalProgress();
        showToast('🔄 已重置本轮闯关记录，开始全新挑战吧！');
        return;
      }

      // 15. Library 宝库口诀、术语闪卡、原稿筛选
      const acrBtn = target.closest('[data-acronym-code]');
      if (acrBtn) {
        state.activeAcronymCode = acrBtn.getAttribute('data-acronym-code');
        renderAcronymDecoder();
        return;
      }
      const fcCatBtn = target.closest('[data-flashcard-cat]');
      if (fcCatBtn) {
        state.activeFlashcardCat = fcCatBtn.getAttribute('data-flashcard-cat') || 'all';
        renderFlashcards();
        return;
      }
      const flipCardEl = target.closest('[data-flip-card]');
      if (flipCardEl) {
        const idx = Number(flipCardEl.getAttribute('data-flip-card'));
        if (state.flippedCards.has(idx)) {
          state.flippedCards.delete(idx);
        } else {
          state.flippedCards.add(idx);
        }
        renderFlashcards();
        return;
      }
      if (target.closest('#btn-flip-all-cards')) {
        const total = (TOOLKIT.flashcards || []).length;
        const btn = document.getElementById('btn-flip-all-cards');
        if (state.flippedCards.size >= total) {
          state.flippedCards.clear();
          if (btn) btn.textContent = '💡 全部展开贴士';
        } else {
          for (let i = 0; i < total; i += 1) state.flippedCards.add(i);
          if (btn) btn.textContent = '▲ 全部收起贴士';
        }
        renderFlashcards();
        return;
      }
      const repFolderBtn = target.closest('[data-report-folder]');
      if (repFolderBtn) {
        state.activeReportFolder = repFolderBtn.getAttribute('data-report-folder') || 'all';
        renderDeepReports();
        return;
      }

      // 16. 重置全站学习记录
      if (target.closest('#btn-reset-all-progress')) {
        if (window.confirm('确定要清空本地保存的微课已学进度、闯关分数与周度日记卡吗？此操作不可撤销。')) {
          state.completedLessons.clear();
          state.dojoProgress = { choices: {}, bestScores: {} };
          state.diaryData = createEmptyDiaryState();
          state.checkedPlanGoals.clear();
          safeSetJSON(STORAGE_KEYS.completedLessons, []);
          safeSetJSON(STORAGE_KEYS.dojo, state.dojoProgress);
          safeSetJSON(STORAGE_KEYS.diary, state.diaryData);
          safeSetJSON(STORAGE_KEYS.planChecks, []);
          renderAllSections();
          showToast('🔄 已重置所有本地学习记录');
        }
      }
    });

    // 表单输入与复选框事件委托
    document.addEventListener('input', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      // SOS 滑块实时响应
      if (target.id === 'sos-suds-range') {
        const prevRed = state.sosSuds >= 70;
        const prevCrisis90 = state.sosSuds >= 90;
        state.sosSuds = Number(target.value);
        const nowRed = state.sosSuds >= 70;
        const nowCrisis90 = state.sosSuds >= 90;
        renderSosSliderHeader();
        if (prevRed !== nowRed || prevCrisis90 !== nowCrisis90 || !state.breathRunning) {
          renderSosEmergencyAndFactCheck();
        }
        return;
      }

      // 日记卡每日 SUDS 滑块与备注
      if (target.id === 'diary-day-suds') {
        const entry = state.diaryData.days[state.activeDiaryDay];
        if (entry) {
          entry.suds = Number(target.value);
          entry.logged = true;
          const badge = document.getElementById('diary-day-suds-badge');
          if (badge) badge.textContent = `${entry.suds} 分`;
          saveDiaryState();
          renderDiaryWeekStatsBar();
        }
        return;
      }
      if (target.id === 'diary-day-note') {
        const entry = state.diaryData.days[state.activeDiaryDay];
        if (entry) {
          entry.note = target.value;
          if (target.value.trim()) entry.logged = true;
          saveDiaryState();
          renderDiaryWeekStatsBar();
        }
        return;
      }

      // 术语闪卡关键词过滤
      if (target.id === 'flashcard-search-input') {
        state.flashcardQuery = target.value;
        renderFlashcards();
        return;
      }

      // 全局搜索实时输入
      if (target.id === 'global-search-input') {
        state.searchActiveIdx = 0;
        renderSearchResults(target.value);
      }
    });

    document.addEventListener('change', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement)) return;

      // SOS 处方行动项勾选
      const sosCheckKey = target.getAttribute('data-sos-check');
      if (sosCheckKey) {
        state.sosCheckedItems[sosCheckKey] = target.checked;
        return;
      }

      // Trainer 12个月刻意练习打卡保存
      const planKey = target.getAttribute('data-plan-goal');
      if (planKey) {
        if (target.checked) {
          state.checkedPlanGoals.add(planKey);
        } else {
          state.checkedPlanGoals.delete(planKey);
        }
        safeSetJSON(STORAGE_KEYS.planChecks, Array.from(state.checkedPlanGoals));
        showToast(target.checked ? '✅ 已点亮该项刻意练习目标！' : '已取消该项打卡');
      }
    });

    // <details class="deep-drawer"> 同步 .open 类名以兼容不同 CSS 写法
    document.addEventListener(
      'toggle',
      (e) => {
        const target = e.target;
        if (target instanceof HTMLDetailsElement && target.classList.contains('deep-drawer')) {
          target.classList.toggle('open', target.open);
        }
      },
      true
    );

    // 全局键盘快捷键：⌘K / Ctrl+K 唤起搜索，ESC 关闭弹窗/抽屉，搜索上下键导航，卡片回车无障碍支持
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchBackdrop = document.getElementById('search-backdrop');
        if (searchBackdrop && searchBackdrop.classList.contains('open')) {
          closeSearchModal();
        } else {
          openSearchModal();
        }
        return;
      }

      if (e.key === 'Escape') {
        const searchBackdrop = document.getElementById('search-backdrop');
        const readerBackdrop = document.getElementById('reader-backdrop');
        if (searchBackdrop && searchBackdrop.classList.contains('open')) {
          e.preventDefault();
          closeSearchModal(true);
          return;
        }
        if (readerBackdrop && readerBackdrop.classList.contains('open')) {
          e.preventDefault();
          closeReaderDrawer();
          return;
        }
        return;
      }

      // 搜索弹窗内上下方向键与回车跳转
      const searchBackdrop = document.getElementById('search-backdrop');
      if (searchBackdrop && searchBackdrop.classList.contains('open')) {
        const input = document.getElementById('global-search-input');
        const hits = getFilteredSearchHits(input ? input.value : '');
        if (hits.length > 0) {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            state.searchActiveIdx = (state.searchActiveIdx + 1) % hits.length;
            renderSearchResults(input.value);
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            state.searchActiveIdx = (state.searchActiveIdx - 1 + hits.length) % hits.length;
            renderSearchResults(input.value);
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            const picked = hits[state.searchActiveIdx] || hits[0];
            closeSearchModal(false);
            if (picked && picked.item && typeof picked.item.action === 'function') {
              picked.item.action();
            }
            return;
          }
        }
      }

      // 支持键盘聚焦主角卡或术语闪卡按 Enter/Space 触发点击
      if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof Element) {
        if (e.target.matches('[data-select-char], [data-flip-card]')) {
          e.preventDefault();
          e.target.click();
        }
      }
    });

    // URL Hash 变化同步切换板块
    window.addEventListener('hashchange', () => {
      const h = window.location.hash.replace(/^#/, '');
      if (VALID_VIEWS.includes(h) && h !== state.currentView) {
        switchView(h, { skipHash: true });
      }
    });
  }

  // ==================== 全量初始化与 PWA 注册 ====================
  function renderAllSections() {
    renderGlobalProgress();
    renderOriginStory();
    renderCharacters();
    renderFoundationsLessons();

    renderSudsIntro();
    renderSkillsModules();
    renderEmotionAtlas();

    renderSosAll();
    renderDiaryCard();

    renderTrainerSection();
    renderDojoArena();

    renderAcronymDecoder();
    renderFlashcards();
    renderEssentialBooks();
    renderDeepReports();
  }

  function registerServiceWorkerSafely() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
          // 静默容错，不影响主功能
        });
      });
    }
  }

  function init() {
    applyThemeAndFont();
    buildSearchIndex();
    renderAllSections();
    bindEvents();

    const initialHash = window.location.hash.replace(/^#/, '');
    if (VALID_VIEWS.includes(initialHash)) {
      switchView(initialHash, { skipHash: true, skipScroll: true });
    } else {
      switchView('home', { skipHash: true, skipScroll: true });
    }

    registerServiceWorkerSafely();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
