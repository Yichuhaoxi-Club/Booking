(function () {
  function openModal(id) { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }

  function readFileAsDataUrl(file, cb) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => cb(reader.result);
    reader.readAsDataURL(file);
  }

  function jumpToDate(ds) {
    if (!ds) return;
    const [y, m] = ds.split('-').map(Number);
    AppState.currentYear = y;
    AppState.currentMonth = m - 1;
    AppState.selectedDate = ds;
    closeModal('metric-modal');
    renderAll();
    document.getElementById('calendar-section').scrollIntoView({ behavior: 'smooth' });
  }

  function openMetricModal(metric) {
    const body = document.getElementById('metric-modal-body');
    const acts = (AppState.data.activities || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const titles = {
      drama: { title: '近期演出总场次', sub: '所有已排期的原创戏剧演出与舞台呈现', badge: 'badge-drama', cat: 'drama' },
      activity: { title: '近期主题 / 社群活动', sub: '剧本围读、工作坊与剧团主题聚会', badge: 'badge-activity', cat: 'activity' },
      rehearsal: { title: '近期剧组排练场次', sub: '各剧组日常排练与合成日程', badge: 'badge-rehearsal', cat: 'rehearsal' },
      activeDays: { title: '近期活跃日期总览', sub: '按日期汇总剧团有安排的每一天，点击可直达日历', badge: 'badge-days', cat: null },
    };
    const cfg = titles[metric];
    let html = '';

    if (metric === 'activeDays') {
      const grouped = {};
      acts.forEach((a) => { (grouped[a.date] = grouped[a.date] || []).push(a); });
      const dates = Object.keys(grouped).sort();
      html = dates.length ? dates.map((ds) => {
        const list = grouped[ds];
        const hol = (AppState.data.holidays || {})[ds];
        return `<div class="p-4 rounded-xl bg-[#FAF9F6] border border-[#E8E5DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2"><span class="font-semibold text-sm">${esc(ds)}</span>${hol ? `<span class="badge-drama text-[11px] px-2 py-0.5 rounded-full">${esc(hol)}</span>` : ''}<span class="text-xs text-[#78716C]">共 ${list.length} 场</span></div>
            <div class="text-xs text-[#57534E]">${list.map((a) => esc(a.title)).join(' · ')}</div>
          </div>
          <button data-jump-date="${esc(ds)}" class="pill-btn !text-xs shrink-0">在日历中查看 →</button>
        </div>`;
      }).join('') : `<p class="text-sm text-[#78716C] py-6 text-center">暂无活跃日期</p>`;
    } else {
      const list = acts.filter((a) => a.category === cfg.cat);
      html = list.length ? list.map((a) => `
        <div class="p-4 rounded-xl bg-[#FAF9F6] border border-[#E8E5DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2"><span class="${cfg.badge} text-[11px] font-medium px-2 py-0.5 rounded-full">${esc(a.date)}</span><span class="text-xs text-[#78716C]">${esc(a.time || '时间待定')}</span></div>
            <div class="font-semibold text-sm">${esc(a.title)}</div>
            <div class="text-xs text-[#57534E]">${esc(a.location || '地点待定')}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button data-jump-date="${esc(a.date)}" class="pill-btn !text-xs">定位日历</button>
            <button data-open-activity="${esc(a.id)}" class="pill-btn bg-accent !text-white border-accent !text-xs">查看详情</button>
          </div>
        </div>`).join('') : `<p class="text-sm text-[#78716C] py-6 text-center">该分类下暂无场次</p>`;
    }

    body.innerHTML = `
      <div class="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-[#E8E5DE]">
        <div><h3 class="text-lg font-semibold">${cfg.title}</h3><p class="text-xs text-[#78716C] mt-0.5">${cfg.sub}</p></div>
        <button data-close-modal="metric-modal" class="pill-btn !px-3 !py-1 text-xs">关闭</button>
      </div>
      <div class="space-y-3">${html}</div>`;
    openModal('metric-modal');
  }

  function openPmModal(idx) {
    const proj = AppState.data.projects[idx];
    if (!proj) return;
    const pm = proj.manager || {};
    const body = document.getElementById('pm-modal-body');
    body.innerHTML = `
      <div class="flex items-start justify-between gap-3 pb-3 mb-4 border-b border-[#E8E5DE]">
        <div>
          <span class="badge-activity text-[11px] font-medium px-2 py-0.5 rounded-full">项目经理企业微信</span>
          <h3 class="text-base font-semibold mt-1">${esc(proj.name)}</h3>
        </div>
        <button data-close-modal="pm-modal" class="pill-btn !px-2.5 !py-1 text-xs">关闭</button>
      </div>
      <div class="text-center space-y-3">
        <div>
          <div class="font-semibold text-base text-[#1C1917]">${esc(pm.pmName || '项目经理')} <span class="text-xs font-normal text-[#78716C]">${esc(pm.pmTitle || '')}</span></div>
          <p class="text-xs text-[#57534E] mt-1">${esc(pm.pmDesc || '使用微信或企业微信扫码，直接联络项目经理了解排练、演读与专场合作安排')}</p>
        </div>
        <div id="pm-qr-container" class="inline-flex p-3 bg-white border border-[#E8E5DE] rounded-2xl shadow-sm"></div>
        <div class="text-xs text-[#78716C]">💬 支持企业微信 / 微信直接扫码添加联络</div>
      </div>`;
    openModal('pm-modal');
    const box = document.getElementById('pm-qr-container');
    if (pm.pmQr && pm.pmQr.startsWith('data:image')) {
      box.innerHTML = `<img src="${pm.pmQr}" alt="企业微信二维码" class="w-44 h-44 object-contain rounded-lg" />`;
    } else if (window.QRCode) {
      new QRCode(box, { text: pm.pmQr || `https://work.weixin.qq.com/ca/cwm_${proj.id || idx}`, width: 176, height: 176 });
    }
  }

  function openActivityModal(id) {
    const a = (AppState.data.activities || []).find((x) => String(x.id) === String(id));
    if (!a) return;
    const meta = CAT_META[a.category] || { label: '活动', badge: 'badge-activity' };
    const regUrl = a.signupUrl || AppState.data.links.reg;
    const body = document.getElementById('activity-modal-body');
    body.innerHTML = `
      <div class="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-[#E8E5DE]">
        <div class="space-y-1.5">
          <span class="${meta.badge} text-xs font-medium px-2.5 py-0.5 rounded-full">${meta.label}</span>
          <h3 class="text-lg font-semibold">${esc(a.title)}</h3>
        </div>
        <button data-close-modal="activity-modal" class="pill-btn !px-3 !py-1 text-xs">关闭</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mb-4">
        <div class="p-3 rounded-xl bg-[#FAF9F6] border border-[#E8E5DE]"><div class="text-[#78716C]">日期与时间</div><div class="font-medium mt-1">${esc(a.date)} ${esc(a.time || '')}</div></div>
        <button type="button" data-open-map="${esc(a.location || '')}" class="p-3 rounded-xl bg-[#FAF9F6] border border-[#E8E5DE] hover:border-accent text-left transition" title="点击选择地图导航"><div class="text-[#78716C] flex items-center justify-between"><span>活动地点</span><span class="text-accent text-[11px]">地图导航 →</span></div><div class="font-medium mt-1 underline decoration-dotted underline-offset-2">${esc(a.location || '待定')}</div></button>
        <div class="p-3 rounded-xl bg-[#FAF9F6] border border-[#E8E5DE]"><div class="text-[#78716C]">费用 / 报名</div><div class="font-medium mt-1">${esc(a.price || a.fee || '见报名说明')}</div></div>
      </div>
      <p class="text-sm text-[#57534E] leading-relaxed mb-4">${esc(a.summary || a.desc || '欢迎报名参与壹出好戏剧团线下活动。')}</p>
      <div class="pt-4 border-t border-[#F0EDE6] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div id="act-qr-box" class="p-2 bg-white border border-[#E8E5DE] rounded-xl"></div>
          <div class="text-xs text-[#57534E] space-y-1">
            <div class="font-medium text-[#1C1917]">微信扫码或点击直达报名</div>
            <div>支持一键写入日历（提前2小时提醒）</div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-add-ics="${esc(a.id)}" class="pill-btn !bg-[#F0FDFA] !text-[#0F766E] !border-[#99F6E4] !px-4 !py-2">加入设备日历（提前2h提醒）</button>
          <a href="${esc(regUrl)}" target="_blank" rel="noopener noreferrer" class="pill-btn bg-accent !text-white border-accent !px-5 !py-2">立即在线报名 →</a>
        </div>
      </div>`;
    openModal('activity-modal');
    const qrBox = document.getElementById('act-qr-box');
    if (a.qrImage && a.qrImage.startsWith('data:image')) {
      qrBox.innerHTML = `<img src="${a.qrImage}" class="w-24 h-24 object-contain" />`;
    } else if (window.QRCode && regUrl) {
      new QRCode(qrBox, { text: regUrl, width: 92, height: 92 });
    }
  }

  function openSettingsModal() {
    const t = AppState.data.theme;
    const l = AppState.data.links;
    const presets = ['#B91C1C', '#0F766E', '#1D4ED8', '#B45309', '#1C1917'];
    document.getElementById('settings-modal-body').innerHTML = `
      <div class="flex items-center justify-between pb-3 mb-4 border-b border-[#E8E5DE]">
        <h3 class="text-base font-semibold">配色、品牌与外链设置</h3>
        <button data-close-modal="settings-modal" class="pill-btn !px-3 !py-1 text-xs">关闭</button>
      </div>
      <form id="settings-form" class="space-y-4 text-xs">
        <div class="space-y-2.5">
          <div class="font-semibold text-[#1C1917]">大师精选配色方案（6 套高质感预设，点击即时预览）</div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${[
              { name: '经典剧场红', desc: '暖象牙 × 幕布猩红', accent: '#B91C1C', bg: '#FAF9F6' },
              { name: '莫兰迪松石', desc: '云石浅白 × 沉静松石', accent: '#0F766E', bg: '#F6F9F8' },
              { name: '包豪斯钴蓝', desc: '美术馆白 × 先锋钴蓝', accent: '#1D4ED8', bg: '#F8FAFC' },
              { name: '京都暖金陶', desc: '和纸米白 × 暖琥珀金', accent: '#B45309', bg: '#FDFBF7' },
              { name: '克莱因深紫', desc: '浅雾紫白 × 实验深紫', accent: '#6D28D9', bg: '#FAF8FF' },
              { name: '胶片森林绿', desc: '复古奶油 × 电影墨绿', accent: '#166534', bg: '#F9F8F3' },
            ].map((p) => `
              <button type="button" data-preset-accent="${p.accent}" data-preset-bg="${p.bg}" class="p-2.5 rounded-xl border border-[#E8E5DE] hover:border-[#1C1917] text-left transition flex items-center gap-2.5 bg-white">
                <div class="flex -space-x-1.5 shrink-0">
                  <span class="w-5 h-5 rounded-full border border-black/10" style="background:${p.accent}"></span>
                  <span class="w-5 h-5 rounded-full border border-black/10" style="background:${p.bg}"></span>
                </div>
                <div class="min-w-0">
                  <div class="font-semibold text-[#1C1917] truncate">${p.name}</div>
                  <div class="text-[10px] text-[#78716C] truncate">${p.desc}</div>
                </div>
              </button>`).join('')}
          </div>
          <div class="flex flex-wrap items-center gap-3 pt-1">
            <label class="flex items-center gap-1.5">自定义主色调 <input type="color" name="accent" value="${esc(t.accent)}" class="w-7 h-7 rounded cursor-pointer border border-[#E8E5DE]" /></label>
            <label class="flex items-center gap-1.5">自定义背景色 <input type="color" name="bg" value="${esc(t.bg)}" class="w-7 h-7 rounded cursor-pointer border border-[#E8E5DE]" /></label>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="block"><span class="text-[#78716C]">微信公众号链接</span><input name="wechat" value="${esc(l.wechat)}" class="mt-1 w-full border border-[#E8E5DE] rounded-xl px-3 py-2" /></label>
          <label class="block"><span class="text-[#78716C]">小红书链接</span><input name="xhs" value="${esc(l.xhs)}" class="mt-1 w-full border border-[#E8E5DE] rounded-xl px-3 py-2" /></label>
          <label class="block"><span class="text-[#78716C]">抖音链接</span><input name="douyin" value="${esc(l.douyin)}" class="mt-1 w-full border border-[#E8E5DE] rounded-xl px-3 py-2" /></label>
          <label class="block"><span class="text-[#78716C]">微信小程序链接（留空显示“开发中”）</span><input name="miniprogram" placeholder="上线后填入小程序链接" value="${esc(l.miniprogram || '')}" class="mt-1 w-full border border-[#E8E5DE] rounded-xl px-3 py-2" /></label>
          <label class="block"><span class="text-[#78716C]">商务合作问卷链接</span><input name="coop" value="${esc(l.coop)}" class="mt-1 w-full border border-[#E8E5DE] rounded-xl px-3 py-2" /></label>
          <label class="block"><span class="text-[#78716C]">在线报名登记链接</span><input name="reg" value="${esc(l.reg)}" class="mt-1 w-full border border-[#E8E5DE] rounded-xl px-3 py-2" /></label>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" data-close-modal="settings-modal" class="pill-btn">取消</button>
          <button type="submit" class="pill-btn bg-accent !text-white border-accent">保存设置</button>
        </div>
      </form>`;
    openModal('settings-modal');
    document.querySelectorAll('[data-preset-color]').forEach((b) => {
      b.onclick = () => { document.querySelector('#settings-form [name=accent]').value = b.dataset.presetColor; };
    });
    const settingsForm = document.getElementById('settings-form');
    settingsForm.querySelectorAll('[data-preset-accent]').forEach((btn) => {
      btn.onclick = () => {
        settingsForm.elements.accent.value = btn.dataset.presetAccent;
        settingsForm.elements.bg.value = btn.dataset.presetBg;
        document.documentElement.style.setProperty('--accent', btn.dataset.presetAccent);
        document.documentElement.style.setProperty('--bg-page', btn.dataset.presetBg);
      };
    });
    settingsForm.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      AppState.data.theme = { accent: fd.get('accent'), bg: fd.get('bg') };
      AppState.data.links = { wechat: fd.get('wechat'), xhs: fd.get('xhs'), douyin: fd.get('douyin'), miniprogram: fd.get('miniprogram'), coop: fd.get('coop'), reg: fd.get('reg') };
      saveState(); closeModal('settings-modal'); renderAll();
    };
  }

  function openEditor(type, idOrIdx) {
    const body = document.getElementById('editor-modal-body');
    if (type === 'activity') {
      const item = idOrIdx != null ? AppState.data.activities.find((x) => String(x.id) === String(idOrIdx)) : null;
      let qrImageVal = item?.qrImage || '';
      body.innerHTML = `
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-base font-semibold">${item ? '编辑活动与智能提取' : '新增活动'}</h3>
          <button type="button" data-close-modal="editor-modal" class="pill-btn !px-3 !py-1 text-xs">关闭</button>
        </div>
        <div class="p-3.5 mb-4 rounded-xl bg-[#FEF2F2]/60 border border-[#FECACA] space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-accent">✨ 智能信息提取器</span>
            <span id="extract-status" class="text-[11px] text-[#78716C]">粘贴整段活动文案，一键填入下方格子</span>
          </div>
          <textarea id="raw-activity-input" rows="3" placeholder="例如：&#10;活动名称：《雷雨》剧本围读&#10;时间：2026年12月20日 19:30-21:30&#10;地点：上海静安戏剧排练厅&#10;费用：59元/人&#10;简介：经典片段围读与角色剖析..." class="w-full text-xs bg-white border border-[#E8E5DE] rounded-xl px-3 py-2"></textarea>
          <div class="flex justify-end">
            <button type="button" id="btn-run-extract" class="pill-btn bg-accent !text-white border-accent !py-1 !px-3 !text-xs">一键提取并填充</button>
          </div>
        </div>
        <form id="edit-act-form" class="space-y-3 text-sm">
          <input name="title" required placeholder="活动名称" value="${esc(item?.title || '')}" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2" />
          <div class="grid grid-cols-2 gap-3">
            <select name="category" class="border border-[#E8E5DE] rounded-xl px-3 py-2">
              <option value="drama" ${item?.category === 'drama' ? 'selected' : ''}>戏剧演出</option>
              <option value="activity" ${item?.category === 'activity' ? 'selected' : ''}>主题 / 社群活动</option>
              <option value="rehearsal" ${item?.category === 'rehearsal' ? 'selected' : ''}>剧组排练</option>
            </select>
            <input name="date" type="date" required value="${esc(item?.date || AppState.selectedDate)}" class="border border-[#E8E5DE] rounded-xl px-3 py-2" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <input name="time" placeholder="时间（如 19:30-21:30）" value="${esc(item?.time || '')}" class="border border-[#E8E5DE] rounded-xl px-3 py-2" />
            <input name="price" placeholder="费用说明（如 免费 / 99元）" value="${esc(item?.price || item?.fee || '')}" class="border border-[#E8E5DE] rounded-xl px-3 py-2" />
          </div>
          <input name="location" placeholder="活动地点" value="${esc(item?.location || '')}" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2" />
          <input name="signupUrl" placeholder="专属报名链接（留空则使用默认在线报名链接）" value="${esc(item?.signupUrl || '')}" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2" />
          <label class="block text-xs text-[#57534E]">自定义报名二维码图片（可选）<input type="file" accept="image/*" id="act-qr-upload" class="mt-1 block w-full text-xs" /></label>
          <textarea name="summary" rows="3" placeholder="活动简介" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2">${esc(item?.summary || item?.desc || '')}</textarea>
          <div class="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E5DE] space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-semibold text-[#1C1917]">🔁 批量添加重复场次 / 周期排期（内容不变，可微调时间与场地）</span>
              <div class="flex items-center gap-1.5">
                <button type="button" id="btn-add-repeat-week" class="pill-btn !py-1 !px-2.5 !text-[11px]">+ 按周递增(+7天)</button>
                <button type="button" id="btn-add-repeat-row" class="pill-btn !py-1 !px-2.5 !text-[11px] bg-accent !text-white border-accent">+ 添加一场</button>
              </div>
            </div>
            <div id="repeat-sessions-list" class="space-y-2"></div>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal="editor-modal" class="pill-btn">取消</button>
            <button type="submit" class="pill-btn bg-accent !text-white border-accent">保存</button>
          </div>
        </form>`;
      openModal('editor-modal');
      document.getElementById('btn-run-extract').onclick = () => {
        const raw = document.getElementById('raw-activity-input').value;
        if (!raw.trim()) return;
        const parsed = window.parseActivityText ? window.parseActivityText(raw, AppState.currentYear) : {};
        const form = document.getElementById('edit-act-form');
        let count = 0;
        ['title', 'category', 'date', 'time', 'price', 'location', 'signupUrl', 'summary'].forEach((k) => {
          if (parsed[k] && form.elements[k]) { form.elements[k].value = parsed[k]; count++; }
        });
        document.getElementById('extract-status').textContent = `已自动提取并填充 ${count} 项字段，可继续微调后保存`;
      };
      document.getElementById('act-qr-upload').onchange = (e) => readFileAsDataUrl(e.target.files[0], (url) => { qrImageVal = url; });
      const repeatList = document.getElementById('repeat-sessions-list');
      const addRepeatRow = (daysOffset) => {
        const form = document.getElementById('edit-act-form');
        const rows = repeatList.querySelectorAll('.repeat-row');
        const baseDateStr = rows.length ? rows[rows.length - 1].querySelector('[data-r-date]').value : form.elements.date.value;
        let nextDate = baseDateStr || AppState.selectedDate;
        if (daysOffset && baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)) {
          const [yy, mm, dd] = baseDateStr.split('-').map(Number);
          const utc = new Date(Date.UTC(yy, mm - 1, dd + daysOffset));
          nextDate = `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, '0')}-${String(utc.getUTCDate()).padStart(2, '0')}`;
        }
        const row = document.createElement('div');
        row.className = 'repeat-row grid grid-cols-12 gap-2 items-center';
        row.innerHTML = `
          <input type="date" data-r-date value="${esc(nextDate)}" class="col-span-4 border border-[#E8E5DE] bg-white rounded-lg px-2 py-1.5 text-xs" />
          <input type="text" data-r-time placeholder="时间" value="${esc(form.elements.time.value)}" class="col-span-3 border border-[#E8E5DE] bg-white rounded-lg px-2 py-1.5 text-xs" />
          <input type="text" data-r-loc placeholder="场地（可微调）" value="${esc(form.elements.location.value)}" class="col-span-4 border border-[#E8E5DE] bg-white rounded-lg px-2 py-1.5 text-xs" />
          <button type="button" class="col-span-1 text-xs text-[#78716C] hover:text-accent" onclick="this.parentElement.remove()">删</button>`;
        repeatList.appendChild(row);
      };
      document.getElementById('btn-add-repeat-row').onclick = () => addRepeatRow(0);
      document.getElementById('btn-add-repeat-week').onclick = () => addRepeatRow(7);
      document.getElementById('edit-act-form').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const base = { title: fd.get('title'), category: fd.get('category'), date: fd.get('date'), time: fd.get('time'), price: fd.get('price'), location: fd.get('location'), signupUrl: fd.get('signupUrl'), summary: fd.get('summary'), qrImage: qrImageVal };
        const obj = Object.assign({ id: item?.id || 'act_' + Date.now() }, base);
        if (item) Object.assign(item, obj); else AppState.data.activities.push(obj);
        repeatList.querySelectorAll('.repeat-row').forEach((row, idx) => {
          const rDate = row.querySelector('[data-r-date]').value;
          if (!rDate) return;
          AppState.data.activities.push(Object.assign({}, base, {
            id: `act_${Date.now()}_r${idx}`,
            date: rDate,
            time: row.querySelector('[data-r-time]').value || base.time,
            location: row.querySelector('[data-r-loc]').value || base.location,
          }));
        });
        saveState(); closeModal('editor-modal'); renderAll();
      };
    } else {
      const item = idOrIdx != null ? AppState.data.projects[idOrIdx] : null;
      let pmQrVal = item?.manager?.pmQr || '';
      body.innerHTML = `
        <h3 class="text-base font-semibold mb-4">${item ? '编辑剧目与项目经理企业微信' : '新增剧目'}</h3>
        <form id="edit-proj-form" class="space-y-3 text-sm">
          <input name="name" required placeholder="剧目名称" value="${esc(item?.name || '')}" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2" />
          <div class="grid grid-cols-2 gap-3">
            <input name="pmName" placeholder="项目经理姓名" value="${esc(item?.manager?.pmName || '')}" class="border border-[#E8E5DE] rounded-xl px-3 py-2" />
            <input name="pmTitle" placeholder="头衔（如 项目制作人）" value="${esc(item?.manager?.pmTitle || '')}" class="border border-[#E8E5DE] rounded-xl px-3 py-2" />
          </div>
          <input name="pmDesc" placeholder="职责说明" value="${esc(item?.manager?.pmDesc || '')}" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2" />
          <input name="pmQrUrl" placeholder="企业微信二维码链接（或下方上传二维码图片）" value="${esc(pmQrVal.startsWith('data:') ? '' : pmQrVal)}" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2" />
          <label class="block text-xs text-[#57534E]">上传企业微信二维码图片<input type="file" accept="image/*" id="pm-qr-upload" class="mt-1 block w-full text-xs" /></label>
          <textarea name="desc" rows="3" placeholder="剧目简介" class="w-full border border-[#E8E5DE] rounded-xl px-3 py-2">${esc(item?.desc || '')}</textarea>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" data-close-modal="editor-modal" class="pill-btn">取消</button>
            <button type="submit" class="pill-btn bg-accent !text-white border-accent">保存</button>
          </div>
        </form>`;
      openModal('editor-modal');
      document.getElementById('pm-qr-upload').onchange = (e) => readFileAsDataUrl(e.target.files[0], (url) => { pmQrVal = url; });
      document.getElementById('edit-proj-form').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const finalQr = fd.get('pmQrUrl').trim() || pmQrVal;
        const obj = { ...(item || { id: 'proj-' + Date.now(), status: 'rehearsing', type: '原创剧目' }), name: fd.get('name'), desc: fd.get('desc'), manager: { pmName: fd.get('pmName'), pmTitle: fd.get('pmTitle'), pmDesc: fd.get('pmDesc'), pmQr: finalQr } };
        if (item) AppState.data.projects[idOrIdx] = obj; else AppState.data.projects.push(obj);
        saveState(); closeModal('editor-modal'); renderAll();
      };
    }
  }

  document.addEventListener('click', (e) => {
    const likeBtn = e.target.closest('[data-like-activity]');
    if (likeBtn) return toggleLike(likeBtn.dataset.likeActivity);
    const pmBtn = e.target.closest('[data-open-pm]');
    if (pmBtn) return openPmModal(Number(pmBtn.dataset.openPm));
    const metricBtn = e.target.closest('[data-metric]');
    if (metricBtn) return openMetricModal(metricBtn.dataset.metric);
    const actBtn = e.target.closest('[data-open-activity]');
    if (actBtn) { closeModal('metric-modal'); return openActivityModal(actBtn.dataset.openActivity); }
    const jumpBtn = e.target.closest('[data-jump-date]');
    if (jumpBtn) return jumpToDate(jumpBtn.dataset.jumpDate);
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) return closeModal(closeBtn.dataset.closeModal);
    if (e.target.classList.contains('modal-backdrop')) e.target.classList.remove('open');

    const editAct = e.target.closest('[data-edit-activity]');
    if (editAct) return openEditor('activity', editAct.dataset.editActivity);
    const delAct = e.target.closest('[data-del-activity]');
    if (delAct && confirm('确认删除该活动吗？')) {
      AppState.data.activities = AppState.data.activities.filter((x) => String(x.id) !== String(delAct.dataset.delActivity));
      saveState(); return renderAll();
    }
    const editProj = e.target.closest('[data-edit-project]');
    if (editProj) return openEditor('project', Number(editProj.dataset.editProject));
    const delProj = e.target.closest('[data-del-project]');
    if (delProj && confirm('确认删除该剧目吗？')) {
      AppState.data.projects.splice(Number(delProj.dataset.delProject), 1);
      saveState(); return renderAll();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    ['btn-open-vip-top', 'btn-open-vip-hero', 'btn-open-vip-biz'].forEach((id) => {
      const el = document.getElementById(id); if (el) el.onclick = () => openModal('vip-modal');
    });
    const setBtn = document.getElementById('btn-open-settings'); if (setBtn) setBtn.onclick = openSettingsModal;
    const addActBtn = document.getElementById('btn-add-activity'); if (addActBtn) addActBtn.onclick = () => openEditor('activity', null);
    const addProjBtn = document.getElementById('btn-add-project'); if (addProjBtn) addProjBtn.onclick = () => openEditor('project', null);
    const upHero = document.getElementById('upload-hero-poster');
    if (upHero) upHero.onchange = (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      if (!Array.isArray(AppState.data.mainPosters) || !AppState.data.mainPosters.length) {
        AppState.data.mainPosters = [AppState.data.mainPosterUrl || './assets/main_poster.jpg'];
      }
      let done = 0;
      files.forEach((file) => {
        readFileAsDataUrl(file, (url) => {
          AppState.data.mainPosters.push(url);
          AppState.data.mainPosterUrl = AppState.data.mainPosters[0];
          done++;
          if (done === files.length) {
            AppState.heroPosterIndex = AppState.data.mainPosters.length - 1;
            saveState();
            renderAll();
            if (typeof showToast === 'function') showToast(`已添加 ${files.length} 张海报`);
          }
        });
      });
      e.target.value = '';
    };
    const delHero = document.getElementById('btn-del-hero-poster');
    if (delHero) delHero.onclick = () => {
      if (!Array.isArray(AppState.data.mainPosters) || AppState.data.mainPosters.length <= 1) return;
      const idx = AppState.heroPosterIndex || 0;
      AppState.data.mainPosters.splice(idx, 1);
      AppState.data.mainPosterUrl = AppState.data.mainPosters[0];
      AppState.heroPosterIndex = Math.max(0, idx - 1);
      saveState();
      renderAll();
      if (typeof showToast === 'function') showToast('已删除当前海报');
    };
    const upVip = document.getElementById('upload-vip-poster'); if (upVip) upVip.onchange = (e) => readFileAsDataUrl(e.target.files[0], (url) => { AppState.data.vipPosterUrl = url; saveState(); renderAll(); });
    const resetBtn = document.getElementById('btn-reset-data'); if (resetBtn) resetBtn.onclick = () => { if (confirm('确认恢复默认数据吗？')) { localStorage.removeItem(AppState.STORAGE_KEY); location.reload(); } };
    const toggleBtn = document.getElementById('btn-toggle-edit');
    const toggleLabel = document.getElementById('btn-toggle-edit-label');
    const setEditMode = (editing) => {
      AppState.isEditing = editing;
      document.body.classList.toggle('is-editing', editing);
      document.querySelectorAll('[data-editable]').forEach((el) => { el.contentEditable = editing ? 'true' : 'false'; });
      if (toggleBtn) toggleBtn.classList.toggle('active', editing);
      if (toggleLabel) toggleLabel.textContent = editing ? '编辑模式 · 切回预览' : '预览模式 · 解锁编辑';
    };
    setEditMode(false);
    if (toggleBtn) toggleBtn.onclick = () => {
      if (AppState.isEditing) {
        setEditMode(false);
        if (typeof showToast === 'function') showToast('已切换为预览模式（用户交互模式）');
        return;
      }
      const adminPwd = (AppState.data && AppState.data.adminPassword) || 'Yichuhaoxi@2024';
      const input = prompt('请输入密码：');
      if (input === null) return;
      if (input.trim() !== adminPwd) {
        alert('密码错误，当前仅限预览模式（用户交互模式）。');
        return;
      }
      setEditMode(true);
      if (typeof showToast === 'function') showToast('验证通过，已进入编辑模式');
    };
    const expViewBtn = document.getElementById('btn-export-viewonly');
    if (expViewBtn) expViewBtn.onclick = () => window.exportViewOnlyHTML && window.exportViewOnlyHTML();
    const expBtn = document.getElementById('btn-export-html');
    if (expBtn) expBtn.onclick = () => window.exportEditableHTML && window.exportEditableHTML();

    // Real-time auto-save on contenteditable input
    let saveTimer = null;
    document.addEventListener('input', (e) => {
      const el = e.target.closest && e.target.closest('[data-editable]');
      if (!el || !AppState.isEditing) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const key = el.getAttribute('data-editable');
        if (key && AppState.data) {
          AppState.data[key] = el.innerText.trim();
          saveState();
          if (typeof showToast === 'function') showToast('已实时保存');
        }
      }, 400);
    });
  });
})();
