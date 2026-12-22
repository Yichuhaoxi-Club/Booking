// 管理员密码解锁与地点信息编辑模块
(function () {
  const ADMIN_PWD = "Yichuhaoxi@2024";
  const VENUE_PASSWORDS = {
    zhenguang: "zhangzhifeng",
    mengxiang: "sunxudong",
    jingwan: "wangjialiang",
    baotun: "lihong",
    zhangyang: "sevenwang"
  };
  const SESSION_KEY = "yichu_admin_unlocked_v1";
  const VENUE_SESSION_KEY = "yichu_venue_unlocked_v1";
  let pendingAction = null;
  let pendingVenueEntry = null;
  let rulesHistory = [];
  let rulesHistoryIdx = -1;

  function getUnlockedVenues() {
    try {
      return JSON.parse(sessionStorage.getItem(VENUE_SESSION_KEY)) || [];
    } catch {
      return [];
    }
  }

  function isVenueUnlocked(venueId) {
    if (isUnlocked()) return true;
    return getUnlockedVenues().includes(venueId);
  }

  function unlockVenue(venueId) {
    const list = getUnlockedVenues();
    if (!list.includes(venueId)) {
      list.push(venueId);
      sessionStorage.setItem(VENUE_SESSION_KEY, JSON.stringify(list));
    }
  }

  function pushRulesSnapshot(html) {
    if (rulesHistory[rulesHistoryIdx] === html) return;
    rulesHistory = rulesHistory.slice(0, rulesHistoryIdx + 1);
    rulesHistory.push(html);
    rulesHistoryIdx = rulesHistory.length - 1;
  }

  function isUnlocked() {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  }

  function unlock() {
    sessionStorage.setItem(SESSION_KEY, "1");
  }

  function lock() {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(VENUE_SESSION_KEY);
  }

  function hasAnyUnlocked() {
    return isUnlocked() || getUnlockedVenues().length > 0;
  }

  function openVenueEditModal(venueId) {
    const v = window.VENUES.find(x => x.id === venueId);
    if (!v) return;
    document.getElementById("editVenueId").value = v.id;
    document.getElementById("editVenueName").value = v.name;
    document.getElementById("editVenueShort").value = v.shortName;
    document.getElementById("editVenueManager").value = v.manager || "";
    document.getElementById("editVenueHours").value = v.hours || "";
    document.getElementById("editVenueNote").value = v.note || "";
    document.getElementById("venueEditModal").classList.remove("hidden");
  }

  function openRulesEditModal() {
    const raw = window.BOOKING_RULES || "";
    const html = /<[a-z][\s\S]*>/i.test(raw) ? raw : raw.replace(/</g, "&lt;").replace(/\n/g, "<br/>");
    document.getElementById("editRulesEditor").innerHTML = html;
    rulesHistory = [html];
    rulesHistoryIdx = 0;
    document.getElementById("rulesEditModal").classList.remove("hidden");
  }

  function requestVenueEntry(venueId, onVerified) {
    if (isVenueUnlocked(venueId)) {
      onVerified();
      return;
    }
    const v = (window.VENUES || []).find(x => x.id === venueId);
    pendingVenueEntry = { venueId, onVerified };
    document.getElementById("venueAuthTitle").textContent = `🔐 进入「${v ? v.shortName : "场地"}」管理`;
    document.getElementById("venueAuthDesc").textContent = `请输入「${v ? v.name : "当前场地"}」的专属管理密码（或超级管理员密码）：`;
    document.getElementById("venuePasswordInput").value = "";
    document.getElementById("venueAuthError").textContent = "";
    document.getElementById("venueAuthModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("venuePasswordInput").focus(), 50);
  }

  function requestAuthThen(action) {
    if (isUnlocked()) {
      action();
      return;
    }
    pendingAction = action;
    document.getElementById("adminPasswordInput").value = "";
    document.getElementById("adminAuthError").textContent = "";
    document.getElementById("adminAuthModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("adminPasswordInput").focus(), 50);
  }

  function initAdminEvents(callbacks) {
    document.addEventListener("click", e => {
      const editBtn = e.target.closest("#btnEditVenueInfo");
      if (editBtn) {
        const vid = editBtn.dataset.venueId;
        if (isVenueUnlocked(vid)) {
          openVenueEditModal(vid);
        } else {
          requestVenueEntry(vid, () => openVenueEditModal(vid));
        }
        return;
      }
      if (e.target.closest("#btnEditRules")) {
        requestAuthThen(() => openRulesEditModal());
        return;
      }
      if (e.target.closest("#btnLockAdmin") || e.target.closest("#btnLockAll")) {
        lock();
        if (callbacks.onLocked) callbacks.onLocked();
        else callbacks.onRefresh();
        callbacks.showToast("已锁定所有管理权限");
      }
    });

    document.getElementById("btnVenueAuthCancel").addEventListener("click", () => {
      pendingVenueEntry = null;
      document.getElementById("venueAuthModal").classList.add("hidden");
    });

    document.getElementById("venueAuthForm").addEventListener("submit", e => {
      e.preventDefault();
      if (!pendingVenueEntry) return;
      const pwd = document.getElementById("venuePasswordInput").value.trim();
      const expected = VENUE_PASSWORDS[pendingVenueEntry.venueId];
      if ((expected && pwd === expected) || pwd === ADMIN_PWD) {
        if (pwd === ADMIN_PWD) unlock();
        unlockVenue(pendingVenueEntry.venueId);
        document.getElementById("venueAuthModal").classList.add("hidden");
        const cb = pendingVenueEntry.onVerified;
        pendingVenueEntry = null;
        callbacks.showToast("密码验证成功，已进入场地管理");
        if (cb) cb();
      } else {
        document.getElementById("venueAuthError").textContent = "管理密码错误，请重新输入";
      }
    });

    document.getElementById("btnAdminAuthCancel").addEventListener("click", () => {
      pendingAction = null;
      document.getElementById("adminAuthModal").classList.add("hidden");
    });

    document.getElementById("adminAuthForm").addEventListener("submit", e => {
      e.preventDefault();
      const pwd = document.getElementById("adminPasswordInput").value;
      if (pwd === ADMIN_PWD) {
        unlock();
        document.getElementById("adminAuthModal").classList.add("hidden");
        callbacks.onRefresh();
        callbacks.showToast("管理员权限已解锁");
        if (pendingAction) pendingAction();
        pendingAction = null;
      } else {
        document.getElementById("adminAuthError").textContent = "密码错误，请重试";
      }
    });

    const editor = document.getElementById("editRulesEditor");
    editor.addEventListener("input", () => pushRulesSnapshot(editor.innerHTML));

    document.getElementById("rulesToolbar").addEventListener("click", e => {
      const btn = e.target.closest("button");
      if (!btn) return;
      editor.focus();
      if (btn.dataset.history === "undo") {
        if (rulesHistoryIdx > 0) {
          rulesHistoryIdx--;
          editor.innerHTML = rulesHistory[rulesHistoryIdx];
        }
        return;
      }
      if (btn.dataset.history === "redo") {
        if (rulesHistoryIdx < rulesHistory.length - 1) {
          rulesHistoryIdx++;
          editor.innerHTML = rulesHistory[rulesHistoryIdx];
        }
        return;
      }
      if (btn.dataset.history === "reset") {
        editor.innerHTML = window.INITIAL_RULES || "";
        pushRulesSnapshot(editor.innerHTML);
        callbacks.showToast("已恢复默认预定规范（点击保存后生效）");
        return;
      }
      if (btn.dataset.highlight === "time") {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
          const mark = document.createElement("mark");
          mark.textContent = sel.toString();
          const range = sel.getRangeAt(0);
          range.deleteContents();
          range.insertNode(mark);
          pushRulesSnapshot(editor.innerHTML);
        }
      } else if (btn.dataset.cmd) {
        document.execCommand(btn.dataset.cmd, false, btn.dataset.val || null);
        pushRulesSnapshot(editor.innerHTML);
      }
    });

    document.getElementById("btnRulesEditCancel").addEventListener("click", () => {
      document.getElementById("rulesEditModal").classList.add("hidden");
    });

    document.getElementById("rulesEditForm").addEventListener("submit", e => {
      e.preventDefault();
      const html = document.getElementById("editRulesEditor").innerHTML.trim();
      if (!html) return;
      document.getElementById("rulesEditModal").classList.add("hidden");
      callbacks.onRulesUpdated(html);
    });

    document.getElementById("btnVenueEditCancel").addEventListener("click", () => {
      document.getElementById("venueEditModal").classList.add("hidden");
    });

    document.getElementById("venueEditForm").addEventListener("submit", e => {
      e.preventDefault();
      const id = document.getElementById("editVenueId").value;
      const newName = document.getElementById("editVenueName").value.trim();
      const newShort = document.getElementById("editVenueShort").value.trim();
      const newManager = document.getElementById("editVenueManager").value.trim();
      const newHours = document.getElementById("editVenueHours").value.trim();
      const newNote = document.getElementById("editVenueNote").value.trim();
      if (!newName || !newShort) return;

      const v = window.VENUES.find(x => x.id === id);
      if (!v) return;
      const oldName = v.name;
      v.name = newName;
      v.shortName = newShort;
      v.manager = newManager;
      v.hours = newHours;
      v.note = newNote;

      document.getElementById("venueEditModal").classList.add("hidden");
      callbacks.onVenueUpdated(oldName, newName);
    });
  }

  window.AdminManager = {
    isUnlocked,
    isVenueUnlocked,
    hasAnyUnlocked,
    requestVenueEntry,
    requestAuthThen,
    initAdminEvents
  };
})();
