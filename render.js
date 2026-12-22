// 视图渲染模块：大汇总、预约大表、独立场地工作区
(function () {
  const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

  function getWeekday(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return isNaN(d) ? "" : WEEKDAYS[d.getDay()];
  }

  function isExpired(b) {
    if (!b.date || !b.end) return false;
    const endDt = new Date(`${b.date}T${b.end}:00`);
    return !isNaN(endDt) && endDt < new Date();
  }

  function toMinutes(t) {
    const [h, m] = (t || "00:00").split(":").map(Number);
    return h * 60 + m;
  }

  function isOverlap(a, b) {
    if (a.venue !== b.venue || a.date !== b.date) return false;
    return toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end);
  }

  function computeConflictIds(bookings) {
    const active = bookings.filter(b => !isExpired(b));
    const ids = new Set();
    active.forEach(b => {
      if (b.status === "conflict") ids.add(b.id);
    });
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        if (isOverlap(active[i], active[j])) {
          ids.add(active[i].id);
          ids.add(active[j].id);
        }
      }
    }
    return ids;
  }

  function sortBookings(list) {
    return [...list].sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));
  }

  function getVenueMeta(name) {
    return (window.VENUES || []).find(v => v.name === name) || {
      color: "#64748b", bg: "#f1f5f9", shortName: name, manager: ""
    };
  }

  function renderOverview(bookings) {
    const unlocked = window.AdminManager && window.AdminManager.isUnlocked();
    const rulesBanner = document.getElementById("rulesBanner");
    if (rulesBanner) {
      const rawRules = window.BOOKING_RULES || "";
      const htmlRules = /<[a-z][\s\S]*>/i.test(rawRules) ? rawRules : rawRules.replace(/</g, "&lt;").replace(/\n/g, "<br/>");
      rulesBanner.innerHTML = `
        <div class="rules-card-head">
          <h3>📌 场地预定规范</h3>
          <button class="btn btn-secondary btn-sm" id="btnEditRules">
            ${unlocked ? "🔓 编辑规范" : "🔒 管理员编辑规范"}
          </button>
        </div>
        <div class="rules-content">${htmlRules}</div>
      `;
    }

    const conflictIds = computeConflictIds(bookings);
    const active = bookings.filter(b => !isExpired(b));
    const totalPeople = active.reduce((s, b) => s + (Number(b.people) || 0), 0);

    document.getElementById("kpiGrid").innerHTML = `
      <div class="kpi-card clickable" data-kpi-action="active" title="点击查看全部有效预约明细">
        <div class="kpi-label">当前有效预约</div>
        <div class="kpi-value">${active.length}</div>
        <div class="kpi-sub">覆盖 ${window.VENUES.length} 个常驻场地 · <span style="color:var(--primary);font-weight:600;">点击查看详情 →</span></div>
      </div>
      <div class="kpi-card clickable ${conflictIds.size ? "warn" : ""}" data-kpi-action="conflict" title="点击查看所有冲突预约明细">
        <div class="kpi-label">时间冲突预警</div>
        <div class="kpi-value">${conflictIds.size}</div>
        <div class="kpi-sub">${conflictIds.size ? "已在表格中标黄提示" : "当前无重叠冲突"} · <span style="color:var(--primary);font-weight:600;">点击查看详情 →</span></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">待排练总人次</div>
        <div class="kpi-value">${totalPeople}</div>
        <div class="kpi-sub">有效场次累计参与人数（过期已自动清理）</div>
      </div>
    `;

    const grid = document.getElementById("venueSummaryGrid");
    grid.innerHTML = window.VENUES.map(v => {
      const vList = sortBookings(active.filter(b => b.venue === v.name));
      const vConflicts = vList.filter(b => conflictIds.has(b.id)).length;
      const vPending = vList.filter(b => b.status === "pending").length;
      const itemsHtml = vList.length
        ? vList.slice(0, 4).map(b => `
            <li class="venue-mini-item ${conflictIds.has(b.id) ? "conflict" : ""}">
              <span><b>${b.date.slice(5)} (${getWeekday(b.date)})</b> ${b.start}-${b.end} · ${b.topic}</span>
              <span>${b.contact} (${b.people}人)</span>
            </li>`).join("")
        : `<li class="muted small">暂无有效预约</li>`;

      const vColor = v.color || "#0071e3";
      const vBg = v.bg || "#eff6ff";
      const isZy = Boolean(v.needPlate || v.id === "zhangyang" || (v.name || "").includes("张杨北路"));
      const ds = window.ZhangyangDocs ? window.ZhangyangDocs.draftState : {};
      const zyBoxHtml = isZy ? `
        <div class="zy-task-box">
          <div class="zy-task-title">
            <span>📋 预约张杨北路教室必做 4 项任务</span>
            <span class="muted small">上传后自动校验空文件/未签名</span>
          </div>
          <div class="zy-task-list">
            <div class="zy-task-item ${ds.downloadedPledge ? "done" : ""}">
              <div class="zy-task-head"><span>1. 下载承诺书并签字</span><span>${ds.downloadedPledge ? "✅ 已下载" : "待下载"}</span></div>
              <a class="btn btn-secondary btn-sm" href="./templates/浦东新区工人文化宫场馆使用承诺书.pdf" download="浦东新区工人文化宫场馆使用承诺书.pdf" data-zy-dl="pledge">⬇ 下载承诺书 (PDF)</a>
            </div>
            <div class="zy-task-item ${ds.pledgeFile ? "done" : ""}">
              <div class="zy-task-head"><span>2. 上传签字的承诺书</span><span>${ds.pledgeFile ? "✅ 已上传" : "未上传"}</span></div>
              <label class="btn btn-primary btn-sm" style="cursor:pointer;width:fit-content;">⬆ 上传承诺书<input type="file" data-zy-upload="pledge" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" hidden /></label>
              ${ds.pledgeFile ? `<div class="zy-file-name">📄 ${ds.pledgeFile.name}</div>` : ""}
            </div>
            <div class="zy-task-item ${ds.downloadedForm ? "done" : ""}">
              <div class="zy-task-head"><span>3. 下载申请表并填写</span><span>${ds.downloadedForm ? "✅ 已下载" : "待下载"}</span></div>
              <a class="btn btn-secondary btn-sm" href="./templates/03浦东新区工人文化宫场地使用登记申请表.xlsx" download="03浦东新区工人文化宫场地使用登记申请表.xlsx" data-zy-dl="form">⬇ 下载申请表 (Excel)</a>
            </div>
            <div class="zy-task-item ${ds.formFile ? "done" : ""}">
              <div class="zy-task-head"><span>4. 上传填写好的申请表</span><span>${ds.formFile ? "✅ 已上传" : "未上传"}</span></div>
              <label class="btn btn-primary btn-sm" style="cursor:pointer;width:fit-content;">⬆ 上传申请表<input type="file" data-zy-upload="form" accept=".xlsx,.xls,.pdf,.jpg,.jpeg,.png" hidden /></label>
              ${ds.formFile ? `<div class="zy-file-name">📊 ${ds.formFile.name}</div>` : ""}
            </div>
          </div>
        </div>` : "";

      return `
        <div class="venue-card" style="border-top:4px solid ${vColor};">
          <div class="venue-card-head">
            <div class="venue-title-row">
              <span class="venue-pill" style="background:${vBg};color:${vColor};">
                <span class="venue-dot" style="background:${vColor};margin-right:0;"></span>${v.shortName}
              </span>
              <h3>${v.name}</h3>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button class="btn btn-primary btn-sm" data-new-venue="${v.name}">+ 新建预约</button>
              <button class="btn btn-secondary btn-sm" data-jump-venue="${v.id}">🔒 进入管理 →</button>
            </div>
          </div>
          <div class="venue-meta-row">
            ${v.hours ? `<span class="hours-tag">🕒 可约：${v.hours}</span>` : ""}
            ${v.manager ? `<span class="manager-tag">👤 管辖：${v.manager}</span>` : ""}
            <span>${v.note || "暂无场地说明"}</span>
          </div>
          ${zyBoxHtml}
          <div class="venue-stats">
            <div class="venue-stat-box ${vList.length ? "has-items" : ""}">
              <span class="venue-stat-lbl">有效预约</span>
              <span class="venue-stat-num">${vList.length}</span>
            </div>
            <div class="venue-stat-box ${vPending ? "has-pending" : ""}">
              <span class="venue-stat-lbl">待确认</span>
              <span class="venue-stat-num">${vPending}</span>
            </div>
            <div class="venue-stat-box ${vConflicts ? "has-conflict" : ""}">
              <span class="venue-stat-lbl">${vConflicts ? "⚠️ 冲突" : "冲突"}</span>
              <span class="venue-stat-num">${vConflicts}</span>
            </div>
          </div>
          <ul class="venue-mini-list">${itemsHtml}</ul>
        </div>`;
    }).join("");
  }

  function renderRow(b, conflictIds, includeVenueCol, showPlateCol) {
    const expired = isExpired(b);
    const conflict = conflictIds.has(b.id);
    const cls = [conflict ? "conflict-row" : "", expired ? "expired-row" : ""].join(" ").trim();
    const statusBadge = b.status === "confirmed"
      ? `<span class="badge badge-confirmed">已确认 ✓</span>`
      : b.status === "conflict"
        ? `<span class="badge badge-manual-conflict">有冲突 ✕</span>`
        : `<span class="badge badge-pending">待确认</span>`;
    const conflictBadge = (conflict && b.status !== "conflict") ? `<span class="badge badge-conflict">⚠️ 时间重叠</span>` : "";
    const expiredBadge = expired ? `<span class="badge badge-expired">已过期</span>` : "";
    const confirmCls = b.status === "confirmed" ? "btn-check-active" : "";
    const conflictCls = b.status === "conflict" ? "btn-cross-active" : "";

    const vMeta = getVenueMeta(b.venue);
    const isManager = Boolean(window.AdminManager && (window.AdminManager.isUnlocked() || (vMeta.id && window.AdminManager.isVenueUnlocked(vMeta.id))));
    const isOwner = Boolean(b.ownerId && window.SyncEngine && b.ownerId === window.SyncEngine.getClientId());
    const canModify = isManager || isOwner;
    const venueCell = includeVenueCol
      ? `<td><span class="venue-pill" style="background:${vMeta.bg};color:${vMeta.color};" title="${b.venue}"><span class="venue-dot" style="background:${vMeta.color};margin-right:0;"></span>${vMeta.shortName}</span></td>`
      : "";
    const plateCell = showPlateCol ? `<td>${b.plate || "<span class='muted'>-</span>"}</td>` : "";
    const docsCell = showPlateCol ? `<td><div class="doc-dl-links">
      ${b.pledgeFile ? `<button class="doc-dl-btn" data-dl-doc="pledge" data-id="${b.id}">📄 下载承诺书</button>` : `<span class="muted small">未传承诺书</span>`}
      ${b.formFile ? `<button class="doc-dl-btn" data-dl-doc="form" data-id="${b.id}">📊 下载申请表</button>` : `<span class="muted small">未传申请表</span>`}
    </div></td>` : "";
    const masterPlateHint = (!showPlateCol && b.plate) ? `<div class="muted small">🚗 车牌：${b.plate}</div>` : "";
    const masterDocsHint = (!showPlateCol && (b.pledgeFile || b.formFile)) ? `<div class="doc-dl-links" style="margin-top:4px;">
      ${b.pledgeFile ? `<button class="doc-dl-btn" data-dl-doc="pledge" data-id="${b.id}">📄 承诺书</button>` : ""}
      ${b.formFile ? `<button class="doc-dl-btn" data-dl-doc="form" data-id="${b.id}">📊 申请表</button>` : ""}
    </div>` : "";

    return `
      <tr class="${cls}">
        ${venueCell}
        <td>${b.date} <span class="muted">${getWeekday(b.date)}</span></td>
        <td><b>${b.start} - ${b.end}</b></td>
        <td>${b.people || "-"} 人</td>
        <td>${b.topic}</td>
        <td>${b.contact}<br/><span class="muted small">${b.phone || ""}</span></td>
        ${plateCell}
        ${docsCell}
        <td>${statusBadge}${conflictBadge}${expiredBadge}</td>
        <td class="muted small">${b.note || "-"}${masterPlateHint}${masterDocsHint}</td>
        <td style="white-space:nowrap;">
          ${isManager ? `<button class="btn btn-secondary btn-sm ${confirmCls}" data-act="confirm" data-id="${b.id}" title="打勾：确认可预约">✓</button>
          <button class="btn btn-secondary btn-sm ${conflictCls}" data-act="conflict" data-id="${b.id}" title="打叉：标记为有冲突">✕</button>` : ""}
          <button class="btn btn-secondary btn-sm" data-act="copy" data-id="${b.id}" title="复制预约格式">📋</button>
          ${canModify ? `<button class="btn btn-secondary btn-sm" data-act="edit" data-id="${b.id}">编辑</button>
          <button class="btn btn-danger-ghost btn-sm" data-act="delete" data-id="${b.id}">删除</button>` : `<span class="muted small" title="仅创建者本人或管理员可修改">🔒 他人</span>`}
        </td>
      </tr>`;
  }

  function renderMasterTable(bookings, filters) {
    const conflictIds = computeConflictIds(bookings);

    const filtered = sortBookings(bookings.filter(b => {
      if (isExpired(b)) return false;
      if (filters.venue && b.venue !== filters.venue) return false;
      if (filters.status === "confirmed" && b.status !== "confirmed") return false;
      if (filters.status === "pending" && b.status !== "pending") return false;
      if (filters.status === "conflict" && !conflictIds.has(b.id)) return false;
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const hay = `${b.venue} ${b.topic} ${b.contact} ${b.phone} ${b.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }));

    const tbody = document.getElementById("masterTableBody");
    tbody.innerHTML = filtered.length
      ? filtered.map(b => renderRow(b, conflictIds, true, false)).join("")
      : `<tr><td colspan="9" class="muted" style="text-align:center;padding:28px;">暂无符合条件的预约记录</td></tr>`;
  }

  function renderVenueWorkspace(bookings, venueObj) {
    const conflictIds = computeConflictIds(bookings);
    const unlocked = window.AdminManager && window.AdminManager.isUnlocked();
    const venueUnlocked = window.AdminManager && window.AdminManager.isVenueUnlocked(venueObj.id);
    const showPlate = Boolean(venueObj.needPlate || venueObj.id === "zhangyang" || (venueObj.name || "").includes("张杨北路"));
    document.getElementById("inlineVenue").value = venueObj.name;
    const inlinePlateWrap = document.getElementById("inlinePlateWrap");
    if (inlinePlateWrap) inlinePlateWrap.style.display = showPlate ? "" : "none";
    const headRow = document.getElementById("venueTableHead");
    if (headRow) {
      headRow.innerHTML = `
        <th>日期 / 星期</th><th>时段</th><th>人数</th><th>主题活动</th>
        <th>联系人 / 电话</th>${showPlate ? "<th>车牌信息</th><th>承诺书 / 申请表</th>" : ""}<th>状态</th><th>备注</th><th>操作</th>`;
    }
    const vColor = venueObj.color || "#0071e3";
    const ds = window.ZhangyangDocs ? window.ZhangyangDocs.draftState : {};
    const zyBookings = bookings.filter(b => b.venue === venueObj.name && !isExpired(b) && (b.pledgeFile || b.formFile));
    const zyDownloadItems = [];
    if (ds.pledgeFile) {
      zyDownloadItems.push(`<span class="doc-item-wrap">
        <button class="doc-dl-btn" data-dl-draft="pledge">📄 下载卡片已传承诺书：${ds.pledgeFile.name}</button>
        ${unlocked ? `<button class="doc-del-btn" data-del-draft="pledge" title="超级管理员删除该文件">✕</button>` : ""}
      </span>`);
    }
    if (ds.formFile) {
      zyDownloadItems.push(`<span class="doc-item-wrap">
        <button class="doc-dl-btn" data-dl-draft="form">📊 下载卡片已传申请表：${ds.formFile.name}</button>
        ${unlocked ? `<button class="doc-del-btn" data-del-draft="form" title="超级管理员删除该文件">✕</button>` : ""}
      </span>`);
    }
    zyBookings.forEach(b => {
      if (b.pledgeFile) {
        zyDownloadItems.push(`<span class="doc-item-wrap">
          <button class="doc-dl-btn" data-dl-doc="pledge" data-id="${b.id}">📄 ${b.date} ${b.contact} · 承诺书 (${b.pledgeFile.name})</button>
          ${unlocked ? `<button class="doc-del-btn" data-del-doc="pledge" data-id="${b.id}" title="超级管理员删除该文件">✕</button>` : ""}
        </span>`);
      }
      if (b.formFile) {
        zyDownloadItems.push(`<span class="doc-item-wrap">
          <button class="doc-dl-btn" data-dl-doc="form" data-id="${b.id}">📊 ${b.date} ${b.contact} · 申请表 (${b.formFile.name})</button>
          ${unlocked ? `<button class="doc-del-btn" data-del-doc="form" data-id="${b.id}" title="超级管理员删除该文件">✕</button>` : ""}
        </span>`);
      }
    });
    const zyAdminPanel = showPlate ? `
      <div class="zy-task-box" style="margin-bottom:14px;">
        <div class="zy-task-title">
          <span>📂 用户已上传的承诺书与申请表（管理员下载区）</span>
          <span class="muted small">共 ${zyDownloadItems.length} 份可下载文件</span>
        </div>
        <div class="doc-dl-links" style="flex-direction:row;flex-wrap:wrap;gap:8px;">
          ${zyDownloadItems.length ? zyDownloadItems.join("") : `<span class="muted small">暂无用户上传的文件，用户在「张杨北路」卡片或预约弹窗上传后将显示在此处。</span>`}
        </div>
      </div>` : "";

    document.getElementById("venueWorkspaceHeader").innerHTML = `
      <div class="card" style="margin-bottom:14px;border-left:5px solid ${vColor};display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
        <div style="flex:1;min-width:280px;">
          <h2 style="margin-bottom:6px;">📍 ${venueObj.name}</h2>
          <div class="venue-meta-row">
            ${venueObj.hours ? `<span class="hours-tag">🕒 可约时间：${venueObj.hours}</span>` : ""}
            ${venueObj.manager ? `<span class="manager-tag">👤 管辖：${venueObj.manager}</span>` : ""}
            <span>${venueObj.note || "暂无场地说明"} · 本页仅管理该场地排期，提交时自动校验时间冲突</span>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn btn-secondary btn-sm" id="btnEditVenueInfo" data-venue-id="${venueObj.id}">
            ${venueUnlocked ? "✏️ 编辑地点信息" : "🔒 编辑地点信息"}
          </button>
          <button class="btn btn-secondary btn-sm" id="btnLockAdmin" title="锁定权限并退出当前场地管理">🔒 锁定退出</button>
        </div>
      </div>
      ${zyAdminPanel}`;

    const list = sortBookings(bookings.filter(b => b.venue === venueObj.name && !isExpired(b)));
    const tbody = document.getElementById("venueTableBody");
    const colSpan = showPlate ? 10 : 8;
    tbody.innerHTML = list.length
      ? list.map(b => renderRow(b, conflictIds, false, showPlate)).join("")
      : `<tr><td colspan="${colSpan}" class="muted" style="text-align:center;padding:28px;">当前场地暂无有效预约</td></tr>`;
  }

  window.Renderer = {
    getWeekday,
    isExpired,
    isOverlap,
    computeConflictIds,
    renderOverview,
    renderMasterTable,
    renderVenueWorkspace
  };
})();
