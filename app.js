// 核心交互逻辑：独立填报、实时冲突弹窗与标黄、自动隐藏过期、联网同步
(function () {
  window.VENUES = window.SyncEngine.loadLocalVenues();
  window.BOOKING_RULES = window.SyncEngine.loadLocalRules();
  let bookings = window.SyncEngine.loadLocalBookings();
  let currentView = "overview";
  let currentVenueId = window.VENUES[0].id;
  let pendingBooking = null;

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function updateSyncPill(state, text) {
    const pill = document.getElementById("syncStatus");
    pill.className = `sync-pill ${state}`;
    document.getElementById("syncStatusText").textContent = text;
  }

  function renderAll() {
    const cleaned = window.SyncEngine.purgeExpired(bookings);
    if (cleaned.length !== bookings.length) {
      bookings = cleaned;
      window.SyncEngine.saveLocalBookings(bookings);
    }
    const lockBtn = document.getElementById("btnLockAll");
    if (lockBtn && window.AdminManager) {
      lockBtn.style.display = window.AdminManager.hasAnyUnlocked() ? "" : "none";
    }
    window.Renderer.renderOverview(bookings);
    window.Renderer.renderMasterTable(bookings, {
      venue: document.getElementById("filterVenue").value,
      status: document.getElementById("filterStatus").value,
      search: document.getElementById("filterSearch").value.trim()
    });
    const vObj = window.VENUES.find(v => v.id === currentVenueId) || window.VENUES[0];
    window.Renderer.renderVenueWorkspace(bookings, vObj);
  }

  function switchView(view, venueId) {
    if (view === "venue") {
      const targetId = venueId || currentVenueId;
      if (window.AdminManager && !window.AdminManager.isVenueUnlocked(targetId)) {
        window.AdminManager.requestVenueEntry(targetId, () => switchView("venue", targetId));
        return;
      }
    }
    currentView = view;
    if (venueId) currentVenueId = venueId;
    document.querySelectorAll(".view").forEach(s => s.classList.remove("active"));
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    if (view === "venue") {
      document.getElementById("view-venue").classList.add("active");
      const btn = document.querySelector(`.tab[data-venue-id="${currentVenueId}"]`);
      if (btn) btn.classList.add("active");
    } else {
      document.getElementById(`view-${view}`).classList.add("active");
      const btn = document.querySelector(`.tab[data-view="${view}"]`);
      if (btn) btn.classList.add("active");
    }
    renderAll();
  }

  function findConflicts(candidate) {
    return bookings.filter(b => b.id !== candidate.id && !window.Renderer.isExpired(b) && window.Renderer.isOverlap(b, candidate));
  }

  async function pushAllToCloud(successMsg) {
    try {
      const res = await window.SyncEngine.pushRemote(bookings, window.VENUES, window.BOOKING_RULES);
      if (res.synced) {
        const t = new Date().toTimeString().slice(0, 5);
        updateSyncPill("online", `已联网同步 ${t}`);
        showToast(`${successMsg}（已联网同步）`);
      } else {
        showToast(`${successMsg}（本地模式）`);
      }
    } catch (e) {
      updateSyncPill("offline", "云端同步失败");
      showToast(`已存本地，云端同步失败：${e.message}`);
    }
  }

  async function commitBooking(item) {
    const idx = bookings.findIndex(b => b.id === item.id);
    if (idx >= 0) bookings[idx] = item;
    else bookings.push(item);
    renderAll();
    await pushAllToCloud("预约已保存");
  }

  function showConflictModal(item, conflicts, mode, onConfirm) {
    pendingBooking = { item, mode, onConfirm };
    document.getElementById("conflictModalMsg").textContent =
      `「${item.venue}」在 ${item.date} ${item.start}-${item.end} 已被预定，请选择其他时间或场地：`;
    document.getElementById("conflictDetails").innerHTML = conflicts
      .map(c => `• ${c.start}-${c.end} · ${c.topic}（联系人：${c.contact}）`).join("<br/>");
    document.getElementById("conflictModal").classList.remove("hidden");
  }

  function showAlertModal(msg, errors) {
    document.getElementById("alertModalMsg").textContent = msg;
    document.getElementById("alertModalList").innerHTML = errors.map(e => `<li>${e}</li>`).join("");
    document.getElementById("alertModal").classList.remove("hidden");
  }

  function validateBookingFields(fields) {
    const errors = [];
    fields.forEach(f => {
      const el = document.getElementById(f.id);
      if (!el) return;
      el.classList.remove("input-error");
      const val = (el.value || "").trim();
      if (f.type === "phone") {
        if (!/^1\d{10}$/.test(val)) {
          el.classList.add("input-error");
          errors.push("联系电话必须为 11 位有效手机号");
        }
      } else if (f.type === "people") {
        if (!val || Number(val) < 1) {
          el.classList.add("input-error");
          errors.push("请填写有效的人数（至少 1 人）");
        }
      } else if (!val) {
        el.classList.add("input-error");
        errors.push(`请填写「${f.label}」`);
      }
    });
    const startEl = document.getElementById(fields.find(f => f.role === "start").id);
    const endEl = document.getElementById(fields.find(f => f.role === "end").id);
    if (startEl.value && endEl.value && endEl.value <= startEl.value) {
      endEl.classList.add("input-error");
      errors.push("结束时间必须晚于开始时间");
    }
    if (errors.length > 0) {
      showAlertModal("除备注外，其余信息均为必填项，请补充标红方框：", errors);
      return false;
    }
    return true;
  }

  function handleBookingSubmit(item, onSuccess) {
    const conflicts = findConflicts(item);
    if (conflicts.length > 0) {
      showConflictModal(item, conflicts, "submit", () => {
        commitBooking(item);
        if (onSuccess) onSuccess();
      });
      return;
    }
    commitBooking(item);
    if (onSuccess) onSuccess();
  }

  async function syncNow(silent) {
    const cfg = window.SyncEngine.loadConfig();
    if (cfg.provider === "local" || !cfg.endpoint) {
      updateSyncPill("offline", "本地模式（点击联网）");
      if (!silent) showToast("当前为本地模式，可在「联网设置」中配置云端同步");
      return;
    }
    updateSyncPill("syncing", "正在同步...");
    try {
      const remote = await window.SyncEngine.pullRemote();
      if (remote) {
        bookings = remote.bookings;
        if (remote.venues) {
          window.VENUES = remote.venues;
          refreshVenueSelectors();
        }
        if (typeof remote.rules === "string") {
          window.BOOKING_RULES = remote.rules;
        }
      }
      renderAll();
      const t = new Date().toTimeString().slice(0, 5);
      updateSyncPill("online", `已联网同步 ${t}`);
      if (!silent) showToast("云端数据已更新");
    } catch (e) {
      updateSyncPill("offline", "同步异常（点击检查）");
      if (!silent) showToast(`同步失败：${e.message}`);
    }
  }

  function populateTimeSelects() {
    const options = [];
    for (let h = 7; h <= 23; h++) {
      const hh = String(h).padStart(2, "0");
      options.push(`<option value="${hh}:00">${hh}:00</option>`);
      options.push(`<option value="${hh}:30">${hh}:30</option>`);
    }
    const html = options.join("");
    ["inlineStart", "inlineEnd", "editStart", "editEnd"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    });
    document.getElementById("inlineStart").value = "18:30";
    document.getElementById("inlineEnd").value = "20:30";
  }

  function setSelectTime(id, val) {
    const el = document.getElementById(id);
    if (!el || !val) return;
    if (![...el.options].some(o => o.value === val)) {
      el.insertAdjacentHTML("beforeend", `<option value="${val}">${val}</option>`);
    }
    el.value = val;
  }

  function refreshVenueSelectors() {
    const venueTabs = document.getElementById("venueTabs");
    const filterVenue = document.getElementById("filterVenue");
    const editVenue = document.getElementById("editVenue");
    const prevFilter = filterVenue.value;
    venueTabs.innerHTML = "";
    filterVenue.innerHTML = `<option value="">全部场地</option>`;
    editVenue.innerHTML = "";
    window.VENUES.forEach(v => {
      const activeCls = currentView === "venue" && currentVenueId === v.id ? " active" : "";
      const dot = `<span class="venue-dot" style="background:${v.color || "#0071e3"};"></span>`;
      venueTabs.insertAdjacentHTML("beforeend", `<button class="tab${activeCls}" data-venue-id="${v.id}">${dot}${v.shortName}</button>`);
      filterVenue.insertAdjacentHTML("beforeend", `<option value="${v.name}">${v.name}</option>`);
      editVenue.insertAdjacentHTML("beforeend", `<option value="${v.name}">${v.name}</option>`);
    });
    filterVenue.value = prevFilter;
  }

  function syncModalDocsUI() {
    const ds = window.ZhangyangDocs.draftState;
    const setTask = (id, tagId, done, doneTxt, waitTxt) => {
      const el = document.getElementById(id);
      const tag = document.getElementById(tagId);
      if (el) el.classList.toggle("done", Boolean(done));
      if (tag) tag.textContent = done ? doneTxt : waitTxt;
    };
    setTask("modalTask1", "modalTask1Tag", ds.downloadedPledge, "✅ 已下载", "待下载");
    setTask("modalTask2", "modalTask2Tag", ds.pledgeFile, "✅ 已上传", "未上传");
    setTask("modalTask3", "modalTask3Tag", ds.downloadedForm, "✅ 已下载", "待下载");
    setTask("modalTask4", "modalTask4Tag", ds.formFile, "✅ 已上传", "未上传");
    const pn = document.getElementById("modalPledgeName");
    const fn = document.getElementById("modalFormName");
    if (pn) pn.textContent = ds.pledgeFile ? `📄 ${ds.pledgeFile.name}` : "";
    if (fn) fn.textContent = ds.formFile ? `📊 ${ds.formFile.name}` : "";
  }

  async function handleZyFileSelected(file, kind, inputEl) {
    if (!file) return;
    const res = await window.ZhangyangDocs.validateUploadedFile(file, kind);
    if (!res.ok) {
      if (inputEl) inputEl.value = "";
      showAlertModal("文件校验未通过，请重新上传：", [res.reason]);
      return;
    }
    if (kind === "pledge") window.ZhangyangDocs.draftState.pledgeFile = res.fileObj;
    else window.ZhangyangDocs.draftState.formFile = res.fileObj;
    window.ZhangyangDocs.saveDraft();
    syncModalDocsUI();
    renderAll();
    showToast(`「${res.fileObj.name}」校验通过，已上传`);
  }

  function initUI() {
    // 渲染场地标签与下拉框及24小时制时间选项
    populateTimeSelects();
    refreshVenueSelectors();

    // 管理员地点信息编辑
    window.AdminManager.initAdminEvents({
      onRefresh: renderAll,
      onLocked: () => {
        if (currentView === "venue") switchView("overview");
        else renderAll();
      },
      showToast,
      onVenueUpdated: async (oldName, newName) => {
        if (oldName !== newName) {
          bookings.forEach(b => { if (b.venue === oldName) b.venue = newName; });
        }
        window.SyncEngine.saveLocalVenues(window.VENUES);
        refreshVenueSelectors();
        renderAll();
        try {
          const res = await window.SyncEngine.pushRemote(bookings, window.VENUES, window.BOOKING_RULES);
          showToast(res.synced ? "地点信息已更新并同步云端" : "地点信息已更新（本地）");
        } catch (e) {
          showToast(`地点已更新，云端同步失败：${e.message}`);
        }
      },
      onRulesUpdated: async (newRules) => {
        window.SyncEngine.saveLocalRules(newRules);
        renderAll();
        try {
          const res = await window.SyncEngine.pushRemote(bookings, window.VENUES, window.BOOKING_RULES);
          showToast(res.synced ? "预定规范已更新并同步云端" : "预定规范已更新（本地）");
        } catch (e) {
          showToast(`规范已更新，云端同步失败：${e.message}`);
        }
      }
    });

    // 导航切换
    document.getElementById("navTabs").addEventListener("click", e => {
      const tab = e.target.closest(".tab");
      if (!tab) return;
      if (tab.dataset.venueId) switchView("venue", tab.dataset.venueId);
      else if (tab.dataset.view) switchView(tab.dataset.view);
    });
    document.getElementById("syncStatus").addEventListener("click", () => switchView("sync"));
    document.getElementById("btnSyncNow").addEventListener("click", () => syncNow(false));

    // 大汇总跳转独立场地 & 卡片新建预约
    document.getElementById("venueSummaryGrid").addEventListener("click", e => {
      const newBtn = e.target.closest("[data-new-venue]");
      if (newBtn) {
        openEditModal(null, newBtn.dataset.newVenue);
        return;
      }
      const btn = e.target.closest("[data-jump-venue]");
      if (btn) switchView("venue", btn.dataset.jumpVenue);
    });

    // 点击 KPI 卡片查看具体信息
    document.getElementById("kpiGrid").addEventListener("click", e => {
      const card = e.target.closest("[data-kpi-action]");
      if (!card) return;
      document.getElementById("filterVenue").value = "";
      document.getElementById("filterSearch").value = "";
      if (card.dataset.kpiAction === "conflict") {
        document.getElementById("filterStatus").value = "conflict";
      } else {
        document.getElementById("filterStatus").value = "";
      }
      switchView("master");
    });

    // 筛选
    ["filterVenue", "filterStatus", "filterSearch"]
      .forEach(id => document.getElementById(id).addEventListener("input", renderAll));

    // 输入时自动清除标红
    document.addEventListener("input", e => {
      if (e.target.classList && e.target.classList.contains("input-error")) {
        e.target.classList.remove("input-error");
      }
    });
    document.getElementById("btnAlertOk").addEventListener("click", () => {
      document.getElementById("alertModal").classList.add("hidden");
    });

    // 独立场地快速填报 + 实时冲突预检（不用填完即可弹窗提醒）
    const checkInlineHint = () => {
      const candidate = {
        id: "__preview__",
        venue: document.getElementById("inlineVenue").value,
        date: document.getElementById("inlineDate").value,
        start: document.getElementById("inlineStart").value,
        end: document.getElementById("inlineEnd").value
      };
      if (candidate.date && candidate.start && candidate.end && candidate.end > candidate.start) {
        const c = findConflicts(candidate);
        document.getElementById("inlineConflictHint").textContent =
          c.length ? `⚠️ 该时段与「${c[0].topic} (${c[0].start}-${c[0].end})」冲突` : "";
        if (c.length) showConflictModal(candidate, c, "preview", null);
      } else {
        document.getElementById("inlineConflictHint").textContent = "";
      }
    };
    ["inlineDate", "inlineStart", "inlineEnd"].forEach(id => document.getElementById(id).addEventListener("change", checkInlineHint));

    document.getElementById("inlineBookingForm").addEventListener("submit", e => {
      e.preventDefault();
      const vName = document.getElementById("inlineVenue").value;
      const vObj = window.VENUES.find(v => v.name === vName);
      const needPlate = Boolean((vObj && (vObj.needPlate || vObj.id === "zhangyang")) || vName.includes("张杨北路"));
      const fields = [
        { id: "inlineDate", label: "预约日期" },
        { id: "inlineStart", label: "开始时间", role: "start" },
        { id: "inlineEnd", label: "结束时间", role: "end" },
        { id: "inlinePeople", label: "人数", type: "people" },
        { id: "inlineTopic", label: "主题活动" },
        { id: "inlineContact", label: "联系人" },
        { id: "inlinePhone", label: "联系电话", type: "phone" }
      ];
      if (needPlate) fields.push({ id: "inlinePlate", label: "车牌信息" });
      if (!validateBookingFields(fields)) return;

      const ds = window.ZhangyangDocs.draftState;
      const item = {
        id: "bk_" + Date.now(),
        ownerId: window.SyncEngine.getClientId(),
        venue: vName,
        date: document.getElementById("inlineDate").value,
        start: document.getElementById("inlineStart").value,
        end: document.getElementById("inlineEnd").value,
        team: "壹出好戏剧团",
        people: Number(document.getElementById("inlinePeople").value) || 1,
        topic: document.getElementById("inlineTopic").value.trim(),
        contact: document.getElementById("inlineContact").value.trim(),
        phone: document.getElementById("inlinePhone").value.trim(),
        plate: document.getElementById("inlinePlate").value.trim(),
        pledgeFile: needPlate ? ds.pledgeFile : null,
        formFile: needPlate ? ds.formFile : null,
        status: "pending",
        note: document.getElementById("inlineNote").value.trim()
      };
      handleBookingSubmit(item, () => {
        e.target.reset();
        document.getElementById("inlineStart").value = "18:30";
        document.getElementById("inlineEnd").value = "20:30";
        document.getElementById("inlineConflictHint").textContent = "";
      });
    });

    // 冲突弹窗按钮
    document.getElementById("btnConflictCancel").addEventListener("click", () => {
      pendingBooking = null;
      document.getElementById("conflictModal").classList.add("hidden");
    });
    document.getElementById("btnConflictForce").addEventListener("click", () => {
      if (pendingBooking && pendingBooking.mode === "submit" && pendingBooking.onConfirm) {
        pendingBooking.onConfirm();
      }
      pendingBooking = null;
      document.getElementById("conflictModal").classList.add("hidden");
    });

    // 张杨北路 4 步任务下载/上传与管理员下载附件
    document.addEventListener("click", e => {
      const dlTpl = e.target.closest("[data-zy-dl]");
      if (dlTpl) {
        if (dlTpl.dataset.zyDl === "pledge") window.ZhangyangDocs.draftState.downloadedPledge = true;
        if (dlTpl.dataset.zyDl === "form") window.ZhangyangDocs.draftState.downloadedForm = true;
        window.ZhangyangDocs.saveDraft();
        syncModalDocsUI();
        renderAll();
        return;
      }
      const dlDraft = e.target.closest("[data-dl-draft]");
      if (dlDraft) {
        const ds = window.ZhangyangDocs.draftState;
        const fileObj = dlDraft.dataset.dlDraft === "pledge" ? ds.pledgeFile : ds.formFile;
        if (fileObj && fileObj.dataUrl) {
          window.ZhangyangDocs.triggerDownloadDataUrl(fileObj.dataUrl, fileObj.name);
        }
        return;
      }
      const dlDoc = e.target.closest("[data-dl-doc]");
      if (dlDoc) {
        const bk = bookings.find(x => x.id === dlDoc.dataset.id);
        if (!bk) return;
        const fileObj = dlDoc.dataset.dlDoc === "pledge" ? bk.pledgeFile : bk.formFile;
        if (fileObj && fileObj.dataUrl) {
          window.ZhangyangDocs.triggerDownloadDataUrl(fileObj.dataUrl, fileObj.name);
        }
        return;
      }
      const delDraft = e.target.closest("[data-del-draft]");
      if (delDraft) {
        if (!window.AdminManager || !window.AdminManager.isUnlocked()) return;
        const kind = delDraft.dataset.delDraft;
        const label = kind === "pledge" ? "承诺书" : "申请表";
        if (!confirm(`确定删除卡片已上传的「${label}」吗？`)) return;
        if (kind === "pledge") window.ZhangyangDocs.draftState.pledgeFile = null;
        else window.ZhangyangDocs.draftState.formFile = null;
        window.ZhangyangDocs.saveDraft();
        syncModalDocsUI();
        renderAll();
        showToast(`已删除待下载的${label}`);
        return;
      }
      const delDoc = e.target.closest("[data-del-doc]");
      if (delDoc) {
        if (!window.AdminManager || !window.AdminManager.isUnlocked()) return;
        const bk = bookings.find(x => x.id === delDoc.dataset.id);
        if (!bk) return;
        const kind = delDoc.dataset.delDoc;
        const label = kind === "pledge" ? "承诺书" : "申请表";
        if (!confirm(`确定删除「${bk.date} ${bk.contact}」上传的${label}吗？`)) return;
        if (kind === "pledge") bk.pledgeFile = null;
        else bk.formFile = null;
        renderAll();
        pushAllToCloud(`已删除${label}`);
        return;
      }
    });
    document.addEventListener("change", e => {
      const up = e.target.closest("[data-zy-upload]");
      if (up && up.files && up.files[0]) {
        handleZyFileSelected(up.files[0], up.dataset.zyUpload, up);
      }
    });
    document.getElementById("modalPledgeInput").addEventListener("change", e => {
      if (e.target.files[0]) handleZyFileSelected(e.target.files[0], "pledge", e.target);
    });
    document.getElementById("modalFormInput").addEventListener("change", e => {
      if (e.target.files[0]) handleZyFileSelected(e.target.files[0], "form", e.target);
    });

    // 表格行操作（确认切换 / 复制格式 / 编辑 / 删除）
    document.addEventListener("click", e => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const b = bookings.find(x => x.id === btn.dataset.id);
      if (!b) return;
      const vObj = window.VENUES.find(v => v.name === b.venue);
      const isManager = Boolean(window.AdminManager && (window.AdminManager.isUnlocked() || (vObj && window.AdminManager.isVenueUnlocked(vObj.id))));
      const isOwner = Boolean(b.ownerId && b.ownerId === window.SyncEngine.getClientId());
      if (btn.dataset.act === "confirm") {
        if (!isManager) { showToast("仅场地老师或管理员可确认排期"); return; }
        b.status = b.status === "confirmed" ? "pending" : "confirmed";
        commitBooking(b);
      } else if (btn.dataset.act === "conflict") {
        if (!isManager) { showToast("仅场地老师或管理员可标记冲突"); return; }
        b.status = b.status === "conflict" ? "pending" : "conflict";
        commitBooking(b);
      } else if (btn.dataset.act === "copy") {
        const wd = window.Renderer.getWeekday(b.date);
        const plateLine = b.plate ? `\n车牌信息：${b.plate}` : "";
        const txt = `时间：${b.date} ${wd} ${b.start}~${b.end}\n场地：${b.venue}\n团队：${b.team || "壹出好戏剧团"}\n人数：${b.people}\n主题：${b.topic}\n联系人：${b.contact}\n联系电话：${b.phone || ""}${plateLine}`;
        navigator.clipboard?.writeText(txt).then(() => showToast("已复制标准预约格式"));
      } else if (btn.dataset.act === "edit") {
        if (!isManager && !isOwner) { showToast("仅可编辑自己填写的预约"); return; }
        openEditModal(b);
      } else if (btn.dataset.act === "delete") {
        if (!isManager && !isOwner) { showToast("仅可删除自己填写的预约"); return; }
        if (confirm(`确定删除「${b.topic}」预约吗？`)) {
          bookings = bookings.filter(x => x.id !== b.id);
          renderAll();
          pushAllToCloud("已删除预约");
        }
      }
    });

    // 弹窗新建/编辑
    const toggleEditPlate = () => {
      const vName = document.getElementById("editVenue").value;
      const vObj = window.VENUES.find(v => v.name === vName);
      const need = Boolean((vObj && (vObj.needPlate || vObj.id === "zhangyang")) || vName.includes("张杨北路"));
      document.getElementById("editPlateWrap").style.display = need ? "" : "none";
      document.getElementById("editZyDocsWrap").style.display = need ? "" : "none";
      if (need) syncModalDocsUI();
    };
    const checkEditConflict = () => {
      const candidate = {
        id: document.getElementById("editId").value || "__preview__",
        venue: document.getElementById("editVenue").value,
        date: document.getElementById("editDate").value,
        start: document.getElementById("editStart").value,
        end: document.getElementById("editEnd").value
      };
      if (candidate.venue && candidate.date && candidate.start && candidate.end && candidate.end > candidate.start) {
        const c = findConflicts(candidate);
        if (c.length) showConflictModal(candidate, c, "preview", null);
      }
    };
    document.getElementById("editVenue").addEventListener("change", () => { toggleEditPlate(); checkEditConflict(); });
    ["editDate", "editStart", "editEnd"].forEach(id => document.getElementById(id).addEventListener("change", checkEditConflict));

    document.getElementById("btnQuickAdd").addEventListener("click", () => { openEditModal(null); toggleEditPlate(); });
    document.getElementById("btnEditCancel").addEventListener("click", () => document.getElementById("editModal").classList.add("hidden"));
    document.getElementById("modalBookingForm").addEventListener("submit", e => {
      e.preventDefault();
      const vName = document.getElementById("editVenue").value;
      const vObj = window.VENUES.find(v => v.name === vName);
      const needPlate = Boolean((vObj && (vObj.needPlate || vObj.id === "zhangyang")) || vName.includes("张杨北路"));
      const fields = [
        { id: "editVenue", label: "预定场地" },
        { id: "editDate", label: "预约日期" },
        { id: "editStart", label: "开始时间", role: "start" },
        { id: "editEnd", label: "结束时间", role: "end" },
        { id: "editPeople", label: "人数", type: "people" },
        { id: "editTopic", label: "主题活动" },
        { id: "editContact", label: "联系人" },
        { id: "editPhone", label: "联系电话", type: "phone" }
      ];
      if (needPlate) fields.push({ id: "editPlate", label: "车牌信息" });
      if (!validateBookingFields(fields)) return;

      const ds = window.ZhangyangDocs.draftState;
      const existing = bookings.find(x => x.id === document.getElementById("editId").value);
      const finalPledge = ds.pledgeFile || (existing && existing.pledgeFile) || null;
      const finalForm = ds.formFile || (existing && existing.formFile) || null;
      if (needPlate) {
        const docErrors = [];
        if (!finalPledge) docErrors.push("请先完成任务 2：上传已签字的《承诺书》");
        if (!finalForm) docErrors.push("请先完成任务 4：上传已填写的《场地使用登记申请表》");
        if (docErrors.length > 0) {
          showAlertModal("预约张杨北路教室需先上传以下文件：", docErrors);
          return;
        }
      }

      const item = {
        id: document.getElementById("editId").value || ("bk_" + Date.now()),
        ownerId: existing ? existing.ownerId : window.SyncEngine.getClientId(),
        venue: vName,
        date: document.getElementById("editDate").value,
        start: document.getElementById("editStart").value,
        end: document.getElementById("editEnd").value,
        team: "壹出好戏剧团",
        people: Number(document.getElementById("editPeople").value) || 1,
        topic: document.getElementById("editTopic").value.trim(),
        contact: document.getElementById("editContact").value.trim(),
        phone: document.getElementById("editPhone").value.trim(),
        plate: document.getElementById("editPlate").value.trim(),
        pledgeFile: needPlate ? finalPledge : null,
        formFile: needPlate ? finalForm : null,
        status: document.getElementById("editStatus").value || "pending",
        note: document.getElementById("editNote").value.trim()
      };
      if (needPlate) {
        ds.pledgeFile = null;
        ds.formFile = null;
        window.ZhangyangDocs.saveDraft();
      }
      document.getElementById("editModal").classList.add("hidden");
      handleBookingSubmit(item, null);
    });

    // 联网配置 & 导入导出
    const cfg = window.SyncEngine.loadConfig();
    document.getElementById("syncProvider").value = cfg.provider;
    document.getElementById("syncEndpoint").value = cfg.endpoint || "";
    document.getElementById("syncApiKey").value = cfg.apiKey || "";
    document.getElementById("syncConfigForm").addEventListener("submit", e => {
      e.preventDefault();
      const saveSync = () => {
        window.SyncEngine.saveConfig({
          provider: document.getElementById("syncProvider").value,
          endpoint: document.getElementById("syncEndpoint").value.trim(),
          apiKey: document.getElementById("syncApiKey").value.trim()
        });
        syncNow(false);
      };
      if (window.AdminManager && !window.AdminManager.isUnlocked()) {
        window.AdminManager.requestAuthThen(saveSync);
      } else {
        saveSync();
      }
    });
    document.getElementById("btnCopySyncLink").addEventListener("click", () => {
      const url = window.SyncEngine.buildShareUrl();
      if (!url) {
        showToast("请先配置并保存云端同步地址");
        return;
      }
      navigator.clipboard?.writeText(url).then(() => showToast("已复制团队联网链接，成员打开即可自动联网"));
    });
    document.getElementById("btnExportCsv").addEventListener("click", exportCsv);
    document.getElementById("btnExportJson").addEventListener("click", () => {
      downloadBlob(JSON.stringify(bookings, null, 2), "壹出好戏剧团_场地预约备份.json", "application/json");
    });
    document.getElementById("inputImportJson").addEventListener("change", e => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          if (Array.isArray(parsed)) { bookings = parsed; window.SyncEngine.pushRemote(bookings); renderAll(); showToast("导入成功"); }
        } catch { showToast("JSON 文件格式无效"); }
      };
      r.readAsText(f);
    });

    // 跨标签页实时同步 & 定时刷新（自动隐藏过期 + 云端拉取）
    window.addEventListener("storage", e => {
      if (e.key === window.SyncEngine.DATA_KEY) { bookings = window.SyncEngine.loadLocalBookings(); renderAll(); }
    });
    setInterval(() => {
      const before = bookings.length;
      const cleaned = window.SyncEngine.purgeExpired(bookings);
      if (cleaned.length !== before) {
        bookings = cleaned;
        window.SyncEngine.pushRemote(bookings, window.VENUES, window.BOOKING_RULES).catch(() => {});
      }
      renderAll();
      syncNow(true);
    }, 15000);
    renderAll();
    syncNow(true);
  }

  function openEditModal(b, presetVenueName) {
    document.querySelectorAll("#modalBookingForm .input-error").forEach(el => el.classList.remove("input-error"));
    document.getElementById("editModalTitle").textContent = b ? "编辑场地预约" : "新建场地预约";
    document.getElementById("editId").value = b ? b.id : "";
    document.getElementById("editVenue").value = b ? b.venue : (presetVenueName || window.VENUES[0].name);
    document.getElementById("editDate").value = b ? b.date : new Date().toISOString().slice(0, 10);
    setSelectTime("editStart", b ? b.start : "18:30");
    setSelectTime("editEnd", b ? b.end : "20:30");
    document.getElementById("editPeople").value = b ? b.people : 6;
    document.getElementById("editStatus").value = b ? b.status : "pending";
    document.getElementById("editTopic").value = b ? b.topic : "";
    document.getElementById("editContact").value = b ? b.contact : "";
    document.getElementById("editPhone").value = b ? b.phone : "";
    document.getElementById("editPlate").value = b ? (b.plate || "") : "";
    const vName = document.getElementById("editVenue").value;
    const vObj = window.VENUES.find(v => v.name === vName);
    const need = Boolean((vObj && (vObj.needPlate || vObj.id === "zhangyang")) || vName.includes("张杨北路"));
    document.getElementById("editPlateWrap").style.display = need ? "" : "none";
    document.getElementById("editZyDocsWrap").style.display = need ? "" : "none";
    if (need) {
      if (b && b.pledgeFile) window.ZhangyangDocs.draftState.pledgeFile = b.pledgeFile;
      if (b && b.formFile) window.ZhangyangDocs.draftState.formFile = b.formFile;
      syncModalDocsUI();
    }
    document.getElementById("editNote").value = b ? b.note : "";
    document.getElementById("editModal").classList.remove("hidden");
  }

  function exportCsv() {
    const header = "场地,日期,开始时间,结束时间,人数,主题活动,联系人,电话,车牌信息,状态,备注\n";
    const rows = bookings.map(b => [b.venue, b.date, b.start, b.end, b.people, b.topic, b.contact, b.phone, b.plate || "", b.status, b.note]
      .map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadBlob("\uFEFF" + header + rows, "壹出好戏剧团_预约大表.csv", "text/csv;charset=utf-8");
  }

  function downloadBlob(content, filename, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = filename;
    a.click();
  }

  document.addEventListener("DOMContentLoaded", initUI);
})();
