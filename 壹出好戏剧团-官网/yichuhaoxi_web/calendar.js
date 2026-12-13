(function () {
  function pad(n) { return String(n).padStart(2, '0'); }

  function renderSelectedMonthBadge() {
    const label = `${AppState.currentYear}年${AppState.currentMonth + 1}月`;
    const badge = document.getElementById('selected-month-badge');
    if (badge) badge.textContent = label;
    const calLabel = document.getElementById('calendar-month-label');
    if (calLabel) calLabel.textContent = label;
  }

  function renderCalendar() {
    const y = AppState.currentYear;
    const m = AppState.currentMonth;
    renderSelectedMonthBadge();

    const grid = document.getElementById('calendar-grid');
    const firstDay = new Date(y, m, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const prevMonthDays = new Date(y, m, 0).getDate();

    const filtered = getFilteredActivities();
    const byDate = {};
    filtered.forEach((a) => {
      if (!byDate[a.date]) byDate[a.date] = [];
      byDate[a.date].push(a);
    });

    const holidays = AppState.data.holidays || {};
    const workdays = AppState.data.workdays || {};
    const cells = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push(`<div class="cal-cell other-month"><div class="text-xs text-[#A8A29E]">${prevMonthDays - i}</div></div>`);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
      const acts = byDate[ds] || [];
      const isSelected = AppState.selectedDate === ds;
      const hol = holidays[ds];
      const work = workdays[ds];
      const dots = acts.slice(0, 4).map((a) => {
        const color = (CAT_META[a.category] || {}).dot || '#1C1917';
        return `<span class="cal-dot" style="background:${color}"></span>`;
      }).join('');

      cells.push(`
        <div class="cal-cell ${isSelected ? 'selected' : ''}" data-date="${ds}">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold ${isSelected ? 'text-accent' : 'text-[#1C1917]'}">${d}</span>
            ${hol ? `<span class="text-[10px] text-accent font-medium">${esc(hol)}</span>` : work ? `<span class="text-[10px] text-[#78716C]">班</span>` : ''}
          </div>
          ${acts.length ? `
            <div class="mt-1.5 flex items-center gap-1 flex-wrap">${dots}</div>
            <div class="mt-1 text-[10px] text-[#57534E] truncate">${esc(acts[0].title)}</div>
          ` : ''}
        </div>`);
    }

    grid.innerHTML = cells.join('');
    grid.querySelectorAll('[data-date]').forEach((cell) => {
      cell.addEventListener('click', () => {
        AppState.selectedDate = cell.dataset.date;
        renderCalendar();
        renderSelectedDatePanel();
        if (window.lucide) lucide.createIcons();
      });
    });
  }

  function renderActivityCard(a, isSelectedDay) {
    const meta = CAT_META[a.category] || { label: '活动', badge: 'badge-activity' };
    const liked = AppState.likes.has(String(a.id));
    return `
      <div class="p-3.5 rounded-xl border transition space-y-2 ${isSelectedDay ? 'bg-[#FEF2F2]/40 border-accent/50' : 'bg-[#FAF9F6] border-[#E8E5DE] hover:border-[#D6D3CD]'}">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="${meta.badge} text-[11px] font-medium px-2 py-0.5 rounded-full">${meta.label}</span>
            <span class="text-xs font-semibold ${isSelectedDay ? 'text-accent' : 'text-[#57534E]'}">${esc(a.date)}</span>
          </div>
          <button data-like-activity="${esc(a.id)}" class="like-btn pill-btn !py-0.5 !px-2 !text-[11px] ${liked ? 'liked' : ''}">
            <i data-lucide="heart" class="w-3 h-3"></i>${liked ? '已想看' : '想看'}
          </button>
        </div>
        <div class="font-semibold text-sm text-[#1C1917]">${esc(a.title)}</div>
        <div class="text-xs text-[#57534E] flex items-center gap-1.5">
          <i data-lucide="clock" class="w-3.5 h-3.5 text-[#78716C] shrink-0"></i>
          <span>${esc(a.time || '时间待定')}</span>
        </div>
        <button type="button" data-open-map="${esc(a.location || '')}" class="text-xs text-[#57534E] hover:text-accent flex items-center gap-1.5 text-left w-full" title="点击选择地图导航">
          <i data-lucide="map-pin" class="w-3.5 h-3.5 text-accent shrink-0"></i>
          <span class="truncate underline decoration-dotted underline-offset-2">${esc(a.location || '地点待定')}</span>
        </button>
        <div class="pt-1 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <button data-open-activity="${esc(a.id)}" class="text-xs font-medium text-accent hover:underline">查看详情 →</button>
            <button data-add-ics="${esc(a.id)}" class="text-xs text-[#0F766E] hover:underline flex items-center gap-1"><i data-lucide="calendar-plus" class="w-3 h-3"></i>加入日历</button>
          </div>
          <div class="edit-only items-center gap-2">
            <button data-edit-activity="${esc(a.id)}" class="text-xs text-[#57534E] hover:text-[#1C1917]">编辑</button>
            <button data-del-activity="${esc(a.id)}" class="text-xs text-[#78716C] hover:text-accent">删除</button>
          </div>
        </div>
      </div>`;
  }

  function renderSelectedDatePanel() {
    const panel = document.getElementById('selected-date-panel');
    const y = AppState.currentYear;
    const m = AppState.currentMonth;
    const monthPrefix = `${y}-${pad(m + 1)}`;
    const monthLabel = `${y}年${m + 1}月`;
    const allFiltered = getFilteredActivities();
    const selectedDate = AppState.selectedDate || `${monthPrefix}-01`;

    const dayActs = allFiltered
      .filter((a) => a.date === selectedDate)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    const monthActs = allFiltered
      .filter((a) => (a.date || '').startsWith(monthPrefix))
      .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));

    const dayBox = `
      <div class="pb-4 mb-4 border-b-2 border-[#F0EDE6]">
        <div class="flex items-center justify-between pb-3 mb-3 border-b border-[#F0EDE6]">
          <div>
            <div class="text-xs text-accent font-medium">选中日期排期</div>
            <div class="text-base font-semibold text-[#1C1917]">${esc(selectedDate)}</div>
          </div>
          <span class="pill-btn !py-0.5 !px-2.5 !text-xs !cursor-default bg-[#FEF2F2] text-accent border-accent/30">${dayActs.length} 场活动</span>
        </div>
        ${dayActs.length
          ? `<div class="space-y-3 max-h-[260px] overflow-y-auto pr-1">${dayActs.map((a) => renderActivityCard(a, true)).join('')}</div>`
          : `<div class="py-5 text-center rounded-xl bg-[#FAF9F6] border border-dashed border-[#E8E5DE] space-y-1">
               <p class="text-xs font-medium text-[#57534E]">${esc(selectedDate)} 暂无排期</p>
               <p class="text-[11px] text-[#78716C]">点击左侧日历其他日期可查看当日活动</p>
             </div>`
        }
      </div>`;

    const monthHeader = `
      <div class="flex items-center justify-between pb-3 mb-3 border-b border-[#F0EDE6]">
        <div>
          <div class="text-xs text-[#78716C]">本月全部排期</div>
          <div class="text-base font-semibold text-[#1C1917]">${esc(monthLabel)}</div>
        </div>
        <span class="pill-btn !py-0.5 !px-2.5 !text-xs !cursor-default bg-[#FAF9F6]">共 ${monthActs.length} 场活动</span>
      </div>`;

    const monthBody = monthActs.length
      ? `<div class="space-y-3 max-h-[340px] overflow-y-auto pr-1">${monthActs.map((a) => renderActivityCard(a, a.date === selectedDate)).join('')}</div>`
      : `<div class="py-8 text-center space-y-2">
           <p class="text-sm text-[#57534E]">${esc(monthLabel)}暂无安排</p>
           <p class="text-xs text-[#78716C]">点击日历上方左右箭头切换月份，或点击上方数据卡片快速浏览</p>
         </div>`;

    panel.innerHTML = dayBox + monthHeader + monthBody;
  }

  function renderTimeline() {
    const wrap = document.getElementById('activities-timeline');
    const acts = getFilteredActivities();
    if (!acts.length) {
      wrap.innerHTML = `<div class="col-span-full card-clean p-8 text-center text-sm text-[#78716C]">当前筛选条件下暂无活动</div>`;
      return;
    }
    wrap.innerHTML = acts.map((a) => {
      const meta = CAT_META[a.category] || { label: '活动', badge: 'badge-activity' };
      const liked = AppState.likes.has(String(a.id));
      return `
        <div class="card-clean card-hover p-5 flex flex-col justify-between gap-3">
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="${meta.badge} text-[11px] font-medium px-2.5 py-0.5 rounded-full">${meta.label}</span>
              <div class="flex items-center gap-2">
                <span class="text-xs font-medium text-[#57534E]">${esc(a.date)} · ${esc(a.time || '')}</span>
                <button data-like-activity="${esc(a.id)}" class="like-btn pill-btn !py-0.5 !px-2 !text-[11px] ${liked ? 'liked' : ''}">
                  <i data-lucide="heart" class="w-3 h-3"></i>${liked ? '已想看' : '想看'}
                </button>
              </div>
            </div>
            <h4 class="font-semibold text-base text-[#1C1917]">${esc(a.title)}</h4>
            <p class="text-xs text-[#57534E] line-clamp-2">${esc(a.summary || a.desc || a.location || '')}</p>
          </div>
          <div class="pt-3 border-t border-[#F0EDE6] flex items-center justify-between gap-2 text-xs">
            <button type="button" data-open-map="${esc(a.location || '')}" class="text-[#57534E] hover:text-accent truncate underline decoration-dotted underline-offset-2 text-left" title="点击选择地图导航">📍 ${esc(a.location || '地点待定')}</button>
            <div class="flex items-center gap-3 shrink-0">
              <button data-add-ics="${esc(a.id)}" class="font-medium text-[#0F766E] hover:underline">加入日历</button>
              <button data-open-activity="${esc(a.id)}" class="font-medium text-accent hover:underline">查看详情</button>
              <button data-edit-activity="${esc(a.id)}" class="edit-only text-[#57534E] hover:text-[#1C1917]">编辑</button>
              <button data-del-activity="${esc(a.id)}" class="edit-only text-[#78716C] hover:text-accent">删除</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  window.renderCalendarArea = function () {
    renderCalendar();
    renderSelectedDatePanel();
    renderTimeline();
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-prev-month').addEventListener('click', () => {
      AppState.currentMonth--;
      if (AppState.currentMonth < 0) { AppState.currentMonth = 11; AppState.currentYear--; }
      renderAll();
    });
    document.getElementById('btn-next-month').addEventListener('click', () => {
      AppState.currentMonth++;
      if (AppState.currentMonth > 11) { AppState.currentMonth = 0; AppState.currentYear++; }
      renderAll();
    });
  });
})();
