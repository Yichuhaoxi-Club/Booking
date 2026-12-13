(function () {
  const STORAGE_KEY = 'yichuhaoxi_clean_v2';
  const LIKE_KEY = 'yichuhaoxi_likes_v1';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; } })();
  const savedLikes = (() => { try { return JSON.parse(localStorage.getItem(LIKE_KEY) || '[]'); } catch { return []; } })();

  const base = window.INITIAL_DATA || { projects: [], activities: [], uiText: {}, holidays: {}, workdays: {} };
  const useBase = !saved || (base.savedAt && (!saved.savedAt || base.savedAt > saved.savedAt));
  const data = useBase ? structuredClone(base) : saved;
  data.uiText = data.uiText || {};
  data.theme = data.theme || { accent: '#B91C1C', bg: '#FAF9F6' };
  data.links = Object.assign({
    wechat: 'https://mp.weixin.qq.com/s/PSuk5zwmVCU8Bg-CZoLBLw',
    xhs: 'https://xhslink.cn/o/3YUHODQnXEx',
    douyin: 'https://v.douyin.com/ssdPslVhnwQ/',
    coop: 'https://www.wjx.top/vm/evZMmaf.aspx',
    reg: 'https://www.wjx.top/vm/wFtmFMl.aspx',
  }, data.links || {});

  const initialDate = (data.activities && data.activities[0] && data.activities[0].date) || '2026-12-11';
  const [initY, initM] = initialDate.split('-').map(Number);

  window.AppState = {
    STORAGE_KEY,
    data,
    likes: new Set(savedLikes),
    category: 'all',
    viewMode: 'split',
    currentYear: initY || 2026,
    currentMonth: (initM || 12) - 1,
    selectedDate: initialDate,
    isEditing: false,
  };

  window.CAT_META = {
    drama: { label: '戏剧演出', badge: 'badge-drama', dot: '#B91C1C' },
    activity: { label: '主题 / 社群活动', badge: 'badge-activity', dot: '#0F766E' },
    rehearsal: { label: '剧组排练', badge: 'badge-rehearsal', dot: '#EAB308' },
  };

  const MAX_HISTORY = 50;
  const historyStack = [JSON.stringify(data)];
  const redoStack = [];

  window.updateHistoryButtons = function () {
    const u = document.getElementById('btn-undo');
    const r = document.getElementById('btn-redo');
    if (u) { u.disabled = historyStack.length <= 1; u.classList.toggle('opacity-40', u.disabled); u.classList.toggle('cursor-not-allowed', u.disabled); }
    if (r) { r.disabled = redoStack.length === 0; r.classList.toggle('opacity-40', r.disabled); r.classList.toggle('cursor-not-allowed', r.disabled); }
  };

  function buildDataJsContent() {
    const payload = Object.assign({}, AppState.data, { savedAt: Date.now() });
    return 'window.INITIAL_DATA = ' + JSON.stringify(payload, null, 2) + ';\n';
  }

  function buildUpdatedIndexHtml(rawHtml) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(rawHtml, 'text/html');
      const uiText = (AppState.data && AppState.data.uiText) || {};
      doc.querySelectorAll('[data-editable]').forEach((el) => {
        const key = el.getAttribute('data-editable');
        if (key && Object.prototype.hasOwnProperty.call(uiText, key) && uiText[key] !== undefined) {
          el.textContent = uiText[key];
        }
      });
      return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML + '\n';
    } catch (e) {
      return rawHtml;
    }
  }

  let _syncTimer = null;
  function setSyncStatus(text) {
    const el = document.getElementById('save-sync-status');
    if (el) el.textContent = text;
  }

  async function syncToDiskAndNetwork() {
    const dataJs = buildDataJsContent();
    let syncedToFile = false;

    if (window._boundDirHandle) {
      try {
        const dataHandle = await window._boundDirHandle.getFileHandle('data.js', { create: true });
        const w1 = await dataHandle.createWritable();
        await w1.write(dataJs);
        await w1.close();

        try {
          const idxHandle = await window._boundDirHandle.getFileHandle('index.html', { create: false });
          const idxFile = await idxHandle.getFile();
          const rawHtml = await idxFile.text();
          const updatedHtml = buildUpdatedIndexHtml(rawHtml);
          const w2 = await idxHandle.createWritable();
          await w2.write(updatedHtml);
          await w2.close();
        } catch (e) {}

        syncedToFile = true;
      } catch (e) {
        console.warn('Directory write failed:', e);
      }
    }

    if (location.protocol === 'http:' || location.protocol === 'https:') {
      try {
        const res = await fetch('/api/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataJs, data: AppState.data })
        });
        if (res.ok) syncedToFile = true;
      } catch (e) {}
    }

    if (syncedToFile) {
      setSyncStatus('已实时写入 data.js & index.html');
    } else {
      setSyncStatus('已实时保存 (本地浏览器)');
    }
  }

  window.saveState = function (skipHistory) {
    AppState.data.savedAt = Date.now();
    const snap = JSON.stringify(AppState.data);
    try { localStorage.setItem(STORAGE_KEY, snap); } catch (e) {}
    if (!skipHistory && historyStack[historyStack.length - 1] !== snap) {
      historyStack.push(snap);
      if (historyStack.length > MAX_HISTORY) historyStack.shift();
      redoStack.length = 0;
    }
    updateHistoryButtons();
    setSyncStatus('保存中...');
    clearTimeout(_syncTimer);
    _syncTimer = setTimeout(syncToDiskAndNetwork, 350);
  };

  window.undoAction = function () {
    if (historyStack.length <= 1) return;
    const current = historyStack.pop();
    redoStack.push(current);
    AppState.data = JSON.parse(historyStack[historyStack.length - 1]);
    saveState(true);
    if (window.renderAll) renderAll();
  };

  window.redoAction = function () {
    if (!redoStack.length) return;
    const next = redoStack.pop();
    historyStack.push(next);
    AppState.data = JSON.parse(next);
    saveState(true);
    if (window.renderAll) renderAll();
  };

  document.addEventListener('DOMContentLoaded', () => {
    const u = document.getElementById('btn-undo');
    const r = document.getElementById('btn-redo');
    if (u) u.onclick = () => undoAction();
    if (r) r.onclick = () => redoAction();
    const bindDirBtn = document.getElementById('btn-bind-dir');
    if (bindDirBtn) {
      bindDirBtn.onclick = async () => {
        if (!window.showDirectoryPicker) {
          alert('当前浏览器不支持目录直写，请使用 Chrome / Edge，或点击「导出 data.js」手动替换文件。');
          return;
        }
        try {
          window._boundDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
          bindDirBtn.textContent = '已绑定本地目录 ✓';
          await syncToDiskAndNetwork();
          if (typeof showToast === 'function') showToast('已绑定本地目录，后续编辑将实时写入 data.js 和 index.html');
        } catch (e) {}
      };
    }
    const exportDataBtn = document.getElementById('btn-export-datajs');
    if (exportDataBtn) {
      exportDataBtn.onclick = () => {
        const blob = new Blob([buildDataJsContent()], { type: 'application/javascript;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'data.js';
        a.click();
        URL.revokeObjectURL(a.href);
        if (typeof showToast === 'function') showToast('已导出最新 data.js');
      };
    }
    updateHistoryButtons();
    document.addEventListener('keydown', (e) => {
      if (!AppState.isEditing) return;
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoAction(); else undoAction();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redoAction();
      }
    });
  });

  window.toggleLike = function (id) {
    const key = String(id);
    if (AppState.likes.has(key)) AppState.likes.delete(key); else AppState.likes.add(key);
    try { localStorage.setItem(LIKE_KEY, JSON.stringify(Array.from(AppState.likes))); } catch (e) {}
    renderAll();
  };

  window.esc = function (str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  };

  window.getFilteredActivities = function (catOverride) {
    const cat = catOverride !== undefined ? catOverride : AppState.category;
    const list = (AppState.data.activities || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (cat === 'liked') return list.filter((a) => AppState.likes.has(String(a.id)));
    return cat === 'all' ? list : list.filter((a) => a.category === cat);
  };

  function renderHeroPosters() {
    const track = document.getElementById('hero-poster-track');
    const prevBtn = document.getElementById('hero-poster-prev');
    const nextBtn = document.getElementById('hero-poster-next');
    const dotsEl = document.getElementById('hero-poster-dots');
    const delBtn = document.getElementById('btn-del-hero-poster');
    const carousel = document.getElementById('hero-poster-carousel');
    if (!track) return;

    let posters = Array.isArray(AppState.data.mainPosters) && AppState.data.mainPosters.length
      ? AppState.data.mainPosters
      : [AppState.data.mainPosterUrl || './assets/main_poster.jpg'];

    if (typeof AppState.heroPosterIndex !== 'number') AppState.heroPosterIndex = 0;
    if (AppState.heroPosterIndex >= posters.length) AppState.heroPosterIndex = posters.length - 1;
    if (AppState.heroPosterIndex < 0) AppState.heroPosterIndex = 0;

    track.innerHTML = posters.map((src, i) => `
      <img ${i === 0 ? 'id="hero-poster"' : ''} src="${esc(src)}" alt="壹出好戏剧团海报 ${i + 1}" class="w-full h-auto object-cover shrink-0" />
    `).join('');

    const updateSlide = () => {
      track.style.transform = `translateX(-${AppState.heroPosterIndex * 100}%)`;
      if (dotsEl) {
        dotsEl.querySelectorAll('button').forEach((d, i) => {
          d.className = i === AppState.heroPosterIndex
            ? 'w-2 h-2 rounded-full bg-white transition'
            : 'w-1.5 h-1.5 rounded-full bg-white/50 hover:bg-white/80 transition';
        });
      }
    };

    const multi = posters.length > 1;
    if (prevBtn) {
      prevBtn.classList.toggle('hidden', !multi);
      prevBtn.onclick = () => {
        AppState.heroPosterIndex = (AppState.heroPosterIndex - 1 + posters.length) % posters.length;
        updateSlide();
      };
    }
    if (nextBtn) {
      nextBtn.classList.toggle('hidden', !multi);
      nextBtn.onclick = () => {
        AppState.heroPosterIndex = (AppState.heroPosterIndex + 1) % posters.length;
        updateSlide();
      };
    }
    if (delBtn) delBtn.classList.toggle('hidden', !multi);

    if (dotsEl) {
      dotsEl.classList.toggle('hidden', !multi);
      dotsEl.innerHTML = posters.map((_, i) => `<button type="button" data-slide-idx="${i}" aria-label="第${i + 1}张"></button>`).join('');
      dotsEl.querySelectorAll('button').forEach((btn) => {
        btn.onclick = () => {
          AppState.heroPosterIndex = Number(btn.getAttribute('data-slide-idx'));
          updateSlide();
        };
      });
    }

    if (carousel && !carousel.dataset.swipeBound) {
      carousel.dataset.swipeBound = '1';
      let startX = 0;
      carousel.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
      carousel.addEventListener('touchend', (e) => {
        const curPosters = (AppState.data.mainPosters && AppState.data.mainPosters.length) ? AppState.data.mainPosters : [AppState.data.mainPosterUrl || './assets/main_poster.jpg'];
        if (curPosters.length <= 1) return;
        const diff = e.changedTouches[0].clientX - startX;
        if (Math.abs(diff) > 35) {
          AppState.heroPosterIndex = diff < 0
            ? (AppState.heroPosterIndex + 1) % curPosters.length
            : (AppState.heroPosterIndex - 1 + curPosters.length) % curPosters.length;
          updateSlide();
        }
      }, { passive: true });
    }

    updateSlide();
  }

  function applyThemeAndLinks() {
    const t = AppState.data.theme || {};
    if (t.accent) document.documentElement.style.setProperty('--accent', t.accent);
    if (t.bg) document.documentElement.style.setProperty('--bg', t.bg);

    const l = AppState.data.links || {};
    ['top-reg-link', 'hero-reg-link', 'biz-reg-link'].forEach((id) => {
      const el = document.getElementById(id); if (el && l.reg) el.href = l.reg;
    });
    ['hero-coop-link', 'biz-coop-link'].forEach((id) => {
      const el = document.getElementById(id); if (el && l.coop) el.href = l.coop;
    });
    if (AppState.data.logoUrl) document.getElementById('brand-logo').src = AppState.data.logoUrl;
    renderHeroPosters();
    if (AppState.data.vipPosterUrl) document.getElementById('vip-poster-img').src = AppState.data.vipPosterUrl;
  }

  function applyEditableText() {
    const ui = AppState.data.uiText || {};
    document.querySelectorAll('[data-editable]').forEach((el) => {
      const key = el.dataset.editable;
      if (ui[key] && document.activeElement !== el) el.textContent = ui[key];
    });
  }

  function renderSocials() {
    const l = AppState.data.links || {};
    const socials = [
      { name: '关注微信公众号', url: l.wechat, icon: 'message-circle', color: '#07C160' },
      { name: '关注小红书', url: l.xhs, icon: 'book-open', color: '#FF2442' },
      { name: '关注抖音', url: l.douyin, icon: 'video', color: '#1C1917' },
    ];
    const mpHtml = l.miniprogram
      ? `<a href="${esc(l.miniprogram)}" target="_blank" rel="noopener noreferrer" class="pill-btn !py-1.5 !px-3 !text-xs hover:!border-[#1C1917]">
          <i data-lucide="smartphone" class="w-3.5 h-3.5" style="color:#07C160"></i>
          <span>微信小程序</span>
          <i data-lucide="external-link" class="w-3 h-3 text-[#A8A29E]"></i>
        </a>`
      : `<span class="pill-btn !py-1.5 !px-3 !text-xs !bg-[#F4F2ED] !text-[#78716C] !border-dashed cursor-default" title="敬请期待">
          <i data-lucide="smartphone" class="w-3.5 h-3.5 text-[#07C160]"></i>
          <span>微信小程序（开发中）</span>
        </span>`;
    document.getElementById('social-links').innerHTML = socials.map((s) =>
      `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="pill-btn !py-1.5 !px-3 !text-xs hover:!border-[#1C1917]">
        <i data-lucide="${s.icon}" class="w-3.5 h-3.5" style="color:${s.color}"></i>
        <span>${s.name}</span>
        <i data-lucide="external-link" class="w-3 h-3 text-[#A8A29E]"></i>
      </a>`
    ).join('') + mpHtml;
  }

  function renderStats() {
    const acts = AppState.data.activities || [];
    document.getElementById('stat-total-drama').textContent = acts.filter((a) => a.category === 'drama').length;
    document.getElementById('stat-total-activity').textContent = acts.filter((a) => a.category === 'activity').length;
    document.getElementById('stat-total-rehearsal').textContent = acts.filter((a) => a.category === 'rehearsal').length;
    document.getElementById('stat-active-days').textContent = `${new Set(acts.map((a) => a.date).filter(Boolean)).size} 天`;
    document.getElementById('activity-total-counter').textContent = `共 ${acts.length} 场`;
    document.getElementById('liked-count').textContent = AppState.likes.size;
  }

  function renderProjects() {
    const grid = document.getElementById('projects-grid');
    const projects = AppState.data.projects || [];
    if (!projects.length) {
      grid.innerHTML = `<div class="col-span-full text-center py-8 text-sm text-[#78716C]">暂无剧目信息</div>`;
      return;
    }
    const typePresets = ['原创剧目', '原创综艺'];
    grid.innerHTML = projects.map((p, idx) => {
      const pm = p.manager || {};
      const curType = p.type || '原创剧目';
      const isCustomType = !typePresets.includes(curType);
      const isOnline = p.status === 'online' || p.status === 'performing';
      const isRehearsing = p.status === 'rehearsing';
      const isIncubating = !p.status || p.status === 'incubating';
      const isCustomStatus = !isOnline && !isRehearsing && !isIncubating;
      const statusBadge = isOnline
        ? '<span class="badge-drama text-[11px] font-medium px-2 py-0.5 rounded-full">热演 / 上线中</span>'
        : isRehearsing
          ? '<span class="badge-rehearsal text-[11px] font-medium px-2 py-0.5 rounded-full">排练中</span>'
          : isIncubating
            ? '<span class="badge-activity text-[11px] font-medium px-2 py-0.5 rounded-full">孵化筹备中</span>'
            : `<span class="badge-activity text-[11px] font-medium px-2 py-0.5 rounded-full">${esc(p.status)}</span>`;
      return `
        <div class="card-clean card-hover p-5 flex flex-col justify-between gap-4">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5">
                <span class="view-only-inline text-xs font-medium text-[#78716C]">${esc(curType)}</span>
                <select data-project-type="${idx}" class="edit-only text-xs font-medium px-2 py-0.5 rounded-md border border-[#D6D3CD] bg-[#FAF9F6] text-[#1C1917] cursor-pointer focus:outline-none focus:border-accent">
                  <option value="原创剧目" ${curType === '原创剧目' ? 'selected' : ''}>原创剧目</option>
                  <option value="原创综艺" ${curType === '原创综艺' ? 'selected' : ''}>原创综艺</option>
                  <option value="__custom__" ${isCustomType ? 'selected' : ''}>${isCustomType ? esc(curType) : '自定义...'}</option>
                </select>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="view-only-inline">${statusBadge}</span>
                <select data-project-status="${idx}" class="edit-only text-[11px] font-medium px-2 py-0.5 rounded-full border border-[#D6D3CD] bg-[#FAF9F6] text-[#1C1917] cursor-pointer focus:outline-none focus:border-accent">
                  <option value="online" ${isOnline ? 'selected' : ''}>热演 / 上线中</option>
                  <option value="rehearsing" ${isRehearsing ? 'selected' : ''}>排练中</option>
                  <option value="incubating" ${isIncubating ? 'selected' : ''}>孵化筹备中</option>
                  <option value="__custom__" ${isCustomStatus ? 'selected' : ''}>${isCustomStatus ? esc(p.status) : '自定义...'}</option>
                </select>
              </div>
            </div>
            <h3 class="font-semibold text-base text-[#1C1917]">${esc(p.name)}</h3>
            <p class="text-xs text-[#57534E] leading-relaxed">${esc(p.desc || p.highlight || '剧组持续打磨中，欢迎联系项目经理了解最新进展。')}</p>
          </div>
          <div class="pt-3 border-t border-[#F0EDE6] flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs font-medium text-[#1C1917] truncate">${esc(pm.pmName || '项目经理')} <span class="text-[#78716C] font-normal">${esc(pm.pmTitle || '')}</span></div>
              <div class="text-[11px] text-[#78716C] truncate">${esc(pm.pmDesc || '扫码添加企业微信')}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button data-open-pm="${idx}" class="pill-btn !py-1 !px-2.5 !text-xs !bg-[#F0FDFA] !text-[#0F766E] !border-[#99F6E4]">
                <i data-lucide="qr-code" class="w-3.5 h-3.5"></i>企业微信
              </button>
              <button data-edit-project="${idx}" class="edit-only text-xs text-accent hover:underline px-1">编辑</button>
              <button data-del-project="${idx}" class="edit-only text-xs text-[#78716C] hover:text-accent">删</button>
            </div>
          </div>
        </div>`;
    }).join('');
    grid.querySelectorAll('[data-project-type]').forEach((sel) => {
      sel.onchange = () => {
        const idx = Number(sel.getAttribute('data-project-type'));
        if (!AppState.data.projects || !AppState.data.projects[idx]) return;
        let val = sel.value;
        if (val === '__custom__') {
          const custom = prompt('请输入项目类型（如：即兴喜剧、戏剧工作坊）：', AppState.data.projects[idx].type || '');
          if (!custom || !custom.trim()) { renderProjects(); return; }
          val = custom.trim();
        }
        AppState.data.projects[idx].type = val;
        saveState();
        renderProjects();
        if (typeof showToast === 'function') showToast('项目类型已更新并保存');
      };
    });
    grid.querySelectorAll('[data-project-status]').forEach((sel) => {
      sel.onchange = () => {
        const idx = Number(sel.getAttribute('data-project-status'));
        if (!AppState.data.projects || !AppState.data.projects[idx]) return;
        let val = sel.value;
        if (val === '__custom__') {
          const custom = prompt('请输入项目进度（如：巡演中、剧本围读）：', '');
          if (!custom || !custom.trim()) { renderProjects(); return; }
          val = custom.trim();
        }
        AppState.data.projects[idx].status = val;
        saveState();
        renderProjects();
        if (typeof showToast === 'function') showToast('项目状态已更新并保存');
      };
    });
  }

  function applyViewMode() {
    const calCol = document.getElementById('calendar-col');
    const detailCol = document.getElementById('detail-col');
    const timelineWrap = document.getElementById('timeline-wrapper');
    const mode = AppState.viewMode;
    calCol.classList.toggle('hidden', mode === 'timeline-only');
    detailCol.classList.toggle('hidden', mode === 'timeline-only');
    calCol.className = mode === 'calendar-only' ? 'lg:col-span-12 card-clean p-5' : 'lg:col-span-7 card-clean p-5';
    detailCol.className = mode === 'calendar-only' ? 'lg:col-span-12 space-y-4' : 'lg:col-span-5 space-y-4';
    timelineWrap.classList.toggle('hidden', mode === 'calendar-only');
  }

  window.renderAll = function () {
    applyThemeAndLinks();
    applyEditableText();
    renderSocials();
    renderStats();
    renderProjects();
    applyViewMode();
    if (window.renderCalendarArea) window.renderCalendarArea();
    if (window.lucide) lucide.createIcons();
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-editable]').forEach((el) => {
      el.addEventListener('blur', () => {
        AppState.data.uiText[el.dataset.editable] = el.textContent.trim();
        saveState();
      });
    });
    document.querySelectorAll('#category-filters button').forEach((btn) => {
      btn.addEventListener('click', () => {
        AppState.category = btn.dataset.cat;
        document.querySelectorAll('#category-filters button').forEach((b) => b.classList.toggle('active', b === btn));
        renderAll();
      });
    });
    document.querySelectorAll('#view-switcher button').forEach((btn) => {
      btn.addEventListener('click', () => {
        AppState.viewMode = btn.dataset.view;
        document.querySelectorAll('#view-switcher button').forEach((b) => b.classList.toggle('active', b === btn));
        renderAll();
      });
    });
    renderAll();
  });
})();
