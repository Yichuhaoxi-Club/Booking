// 联网实时同步与本地持久化引擎（支持预约记录 + 场地信息同步）
(function () {
  const DATA_KEY = "yichu_venue_bookings_v1";
  const VENUES_KEY = "yichu_venue_list_v1";
  const RULES_KEY = "yichu_venue_rules_v1";
  const RULES_VER_KEY = "yichu_venue_rules_ver";
  const CURRENT_RULES_VER = "20261222_v2";
  const CFG_KEY = "yichu_venue_sync_cfg_v1";
  const CLIENT_KEY = "yichu_venue_client_id_v1";

  function getClientId() {
    let cid = localStorage.getItem(CLIENT_KEY);
    if (!cid) {
      cid = "u_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(CLIENT_KEY, cid);
    }
    return cid;
  }

  function initConfigFromUrl() {
    try {
      const hash = window.location.hash || "";
      if (hash.startsWith("#sync=")) {
        const b64 = decodeURIComponent(hash.slice(6));
        const jsonStr = decodeURIComponent(escape(atob(b64)));
        const parsed = JSON.parse(jsonStr);
        if (parsed && parsed.endpoint && parsed.provider) {
          localStorage.setItem(CFG_KEY, JSON.stringify(parsed));
          history.replaceState(null, "", window.location.pathname + window.location.search);
        }
      }
    } catch {}
  }

  function loadConfig() {
    initConfigFromUrl();
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.provider) return parsed;
      }
    } catch {}
    return Object.assign({ provider: "local", endpoint: "", apiKey: "" }, window.DEFAULT_SYNC_CONFIG || {});
  }

  function buildShareUrl() {
    const cfg = loadConfig();
    if (cfg.provider === "local" || !cfg.endpoint) return "";
    const jsonStr = JSON.stringify({ provider: cfg.provider, endpoint: cfg.endpoint, apiKey: cfg.apiKey || "" });
    const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
    const base = window.location.href.split("#")[0];
    return `${base}#sync=${encodeURIComponent(b64)}`;
  }

  function saveConfig(cfg) {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  }

  function isBookingExpired(b) {
    if (!b || !b.date || !b.end) return false;
    const endDt = new Date(`${b.date}T${b.end}:00`);
    return !isNaN(endDt) && endDt < new Date();
  }

  function purgeExpired(list) {
    return (Array.isArray(list) ? list : []).filter(b => !isBookingExpired(b));
  }

  function loadLocalBookings() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const active = purgeExpired(parsed);
        if (active.length !== parsed.length) saveLocalBookings(active);
        return active;
      }
    } catch {}
    return purgeExpired(JSON.parse(JSON.stringify(window.INITIAL_BOOKINGS || [])));
  }

  function saveLocalBookings(bookings) {
    const active = purgeExpired(bookings);
    localStorage.setItem(DATA_KEY, JSON.stringify(active));
    return active;
  }

  function loadLocalVenues() {
    const defaults = window.VENUES || [];
    try {
      const raw = localStorage.getItem(VENUES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          return parsed.map(v => {
            const def = defaults.find(d => d.id === v.id) || {};
            return { ...def, ...v, hours: v.hours || def.hours || "" };
          });
        }
      }
    } catch {}
    return JSON.parse(JSON.stringify(defaults));
  }

  function saveLocalVenues(venues) {
    window.VENUES = venues;
    localStorage.setItem(VENUES_KEY, JSON.stringify(venues));
  }

  function loadLocalRules() {
    try {
      const ver = localStorage.getItem(RULES_VER_KEY);
      if (ver !== CURRENT_RULES_VER) {
        localStorage.setItem(RULES_VER_KEY, CURRENT_RULES_VER);
        localStorage.setItem(RULES_KEY, window.INITIAL_RULES || "");
        return window.INITIAL_RULES || "";
      }
      const raw = localStorage.getItem(RULES_KEY);
      if (raw !== null) return raw;
    } catch {}
    return window.INITIAL_RULES || "";
  }

  function saveLocalRules(rules) {
    window.BOOKING_RULES = rules;
    localStorage.setItem(RULES_VER_KEY, CURRENT_RULES_VER);
    localStorage.setItem(RULES_KEY, rules);
  }

  function buildHeaders(cfg, isWrite) {
    const h = { "Content-Type": "application/json" };
    if (cfg.apiKey) {
      if (cfg.provider === "jsonbin") h["X-Master-Key"] = cfg.apiKey;
      else h["Authorization"] = `Bearer ${cfg.apiKey}`;
    }
    if (cfg.provider === "jsonbin" && !isWrite) h["X-Bin-Meta"] = "false";
    return h;
  }

  async function pullRemote() {
    const cfg = loadConfig();
    if (cfg.provider === "local" || !cfg.endpoint) return null;
    const res = await fetch(cfg.endpoint, { method: "GET", headers: buildHeaders(cfg, false) });
    if (!res.ok) throw new Error(`拉取失败 (${res.status})`);
    const json = await res.json();
    const payload = json && json.record ? json.record : json;
    const list = Array.isArray(payload) ? payload : payload.bookings;
    if (!Array.isArray(list)) throw new Error("云端数据格式不正确");
    const active = saveLocalBookings(list);
    if (!Array.isArray(payload) && Array.isArray(payload.venues) && payload.venues.length) {
      saveLocalVenues(payload.venues);
    }
    if (!Array.isArray(payload) && typeof payload.rules === "string") {
      saveLocalRules(payload.rules);
    }
    return { bookings: active, venues: loadLocalVenues(), rules: loadLocalRules() };
  }

  async function pushRemote(bookings, venues, rules) {
    const active = saveLocalBookings(bookings);
    if (venues) saveLocalVenues(venues);
    if (typeof rules === "string") saveLocalRules(rules);
    const cfg = loadConfig();
    if (cfg.provider === "local" || !cfg.endpoint) return { synced: false };
    const body = {
      updatedAt: new Date().toISOString(),
      bookings: active,
      venues: venues || loadLocalVenues(),
      rules: typeof rules === "string" ? rules : loadLocalRules()
    };
    const res = await fetch(cfg.endpoint, {
      method: "PUT",
      headers: buildHeaders(cfg, true),
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`同步写入失败 (${res.status})`);
    return { synced: true };
  }

  window.SyncEngine = {
    DATA_KEY,
    VENUES_KEY,
    RULES_KEY,
    getClientId,
    loadConfig,
    saveConfig,
    buildShareUrl,
    purgeExpired,
    loadLocalBookings,
    saveLocalBookings,
    loadLocalVenues,
    saveLocalVenues,
    loadLocalRules,
    saveLocalRules,
    pullRemote,
    pushRemote
  };
})();
