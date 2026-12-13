(function () {
  function pad(n) { return String(n).padStart(2, '0'); }

  function parseStartEnd(dateStr, timeStr) {
    const [y, m, d] = (dateStr || '2026-12-11').split('-').map(Number);
    const times = String(timeStr || '').match(/\d{1,2}[:：]\d{2}/g) || [];
    const toHM = (s, defH, defM) => {
      if (!s) return [defH, defM];
      const [h, min] = s.replace('：', ':').split(':').map(Number);
      return [isNaN(h) ? defH : h, isNaN(min) ? defM : min];
    };
    const [sh, sm] = toHM(times[0], 19, 0);
    const [eh, em] = times[1] ? toHM(times[1], sh + 2, sm) : [Math.min(sh + 2, 23), sm];
    const fmt = (hh, mm) => `${y}${pad(m)}${pad(d)}T${pad(hh)}${pad(mm)}00`;
    return { start: fmt(sh, sm), end: fmt(eh, em) };
  }

  function icsEsc(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }

  window.downloadActivityICS = function (id) {
    const a = (AppState.data.activities || []).find((x) => String(x.id) === String(id));
    if (!a) return;
    const { start, end } = parseStartEnd(a.date, a.time);
    const now = new Date();
    const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//YiChuHaoXi//EventCalendar//CN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${a.id}@yichuhaoxi`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${icsEsc(a.title)}`,
      `LOCATION:${icsEsc(a.location || '')}`,
      `DESCRIPTION:${icsEsc(a.summary || a.desc || '壹出好戏剧团活动')}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:-PT2H',
      `DESCRIPTION:提醒：${icsEsc(a.title)} 将在 2 小时后开始`,
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(a.title || '活动日程').replace(/[\\/:*?"<>|]/g, '_')}.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  window.openMapNavModal = function (address) {
    const addr = String(address || '').trim();
    if (!addr || addr === '待定' || addr === '地点待定') return;
    const q = encodeURIComponent(addr);
    const maps = [
      { name: '高德地图', url: `https://uri.amap.com/search?keyword=${q}`, desc: '推荐 · 手机/网页均支持' },
      { name: '百度地图', url: `https://api.map.baidu.com/geocoder?address=${q}&output=html`, desc: '国内常用路线规划' },
      { name: '腾讯地图', url: `https://apis.map.qq.com/uri/v1/search?keyword=${q}`, desc: '微信生态快速导航' },
      { name: 'Apple 地图', url: `https://maps.apple.com/?q=${q}`, desc: 'iPhone / Mac 原生导航' },
    ];
    const body = document.getElementById('map-modal-body');
    body.innerHTML = `
      <div class="flex items-start justify-between gap-3 pb-3 mb-4 border-b border-[#E8E5DE]">
        <div>
          <h3 class="text-base font-semibold text-[#1C1917]">选择地图导航</h3>
          <p class="text-xs text-[#57534E] mt-1">${esc(addr)}</p>
        </div>
        <button data-close-modal="map-modal" class="pill-btn !px-2.5 !py-1 text-xs">关闭</button>
      </div>
      <div class="space-y-2.5">
        ${maps.map((m) => `
          <a href="${m.url}" target="_blank" rel="noopener noreferrer" class="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E8E5DE] hover:border-[#1C1917] transition">
            <div>
              <div class="text-sm font-medium text-[#1C1917]">${m.name}</div>
              <div class="text-[11px] text-[#78716C]">${m.desc}</div>
            </div>
            <span class="text-xs font-medium text-accent">前往导航 →</span>
          </a>`).join('')}
      </div>
      <div class="pt-3 mt-3 border-t border-[#F0EDE6] flex justify-end">
        <button type="button" id="btn-copy-addr" class="pill-btn !text-xs">复制地址</button>
      </div>`;
    document.getElementById('map-modal').classList.add('open');
    document.getElementById('btn-copy-addr').onclick = () => {
      if (navigator.clipboard) navigator.clipboard.writeText(addr);
      document.getElementById('btn-copy-addr').textContent = '已复制地址';
    };
  };

  document.addEventListener('click', (e) => {
    const icsBtn = e.target.closest('[data-add-ics]');
    if (icsBtn) return window.downloadActivityICS(icsBtn.dataset.addIcs);
    const mapBtn = e.target.closest('[data-open-map]');
    if (mapBtn) return window.openMapNavModal(mapBtn.dataset.openMap);
  });
})();
