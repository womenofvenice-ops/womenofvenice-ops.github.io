// ==========================================
  // SHARED FRONTEND STATE (Loaded 1st)
  // ==========================================
  let activeDrafts = { whatsapp: "", instagram_dm: "", email: "" };
  let currentScoutId = "";
  let currentGatewayUrl = "";
  let currentScreenerOwnerUrl = "";
  let currentPhone = "";
  let currentActiveChannel = "whatsapp";
  let photoAssetBase64 = null;
  let photoMimeType = "image/jpeg";
  let audioAssetBase64 = null;
  let audioMimeType = "audio/wav";
  let mediaRecorder = null;
  let audioChunks = [];

  const MAX_RAW_MEDIA_BYTES = 7.5 * 1024 * 1024;
  const MAX_AUDIO_RECORD_MS = 300000; // 5 minutes
  window._step1ExtraFiles = [];
  window._currentProfileDomain = "GENERAL";
  window._currentProfileMeta = {};
  window._activeWorkspaceTab = "intel";
  window._currentMandateScope = "SHARED_NETWORK";
  window._currentEngagementTags = [];
  window._scopeRegistryList = [
    { id: "GENERAL", label: "General Relationship", osintAnchors: "", evalPromptFocus: "", allowGatewayLink: false, promotionTarget: "", isBuiltIn: true },
    { id: "WOV_CASTING", label: "WOV Casting / Studio Lead", osintAnchors: "", evalPromptFocus: "", allowGatewayLink: true, promotionTarget: "PROSPECTS_CRM", isBuiltIn: true }
  ];
  window._scopeRegistryMap = {
    GENERAL: window._scopeRegistryList[0],
    WOV_CASTING: window._scopeRegistryList[1]
  };
  window._intakeSelectedScopes = [];
  window._customLensesDraft = [];
  window._activeBriefMode = "SINGLE";
  window._currentBriefMandateLabel = "";
  let intakeMode = "NEW"; // 'NEW' or 'APPEND'
  let selectedAppendScoutId = "";
  let selectedAppendName = "";
  let searchDebounceTimer = null;
  let activeSearchToken = 0;
  let lastAutocompleteMatches = [];

  let activeMediaStream = null;
  let activeAudioObjectUrl = null;
  let activeWavRecorder = null;
  let isAudioBusy = false; // Prevents race conditions during permission or encoding
  let audioMaxTimer = null;
  let audioElapsedTimer = null;
  let audioRecordStartedAt = 0;

  let currentEmail = ""; // State variable for email pre-population
  window._activeChatScoutId = "";
  window._activeChatHistory = [];
  window._currentMentionedEntities = [];
  window._entityCloudSearchCache = {};
  window._workspaceExpandAll = false;
  try { window._workspaceExpandAll = localStorage.getItem("wov_ws_expand_all") === "1"; } catch (eEx) {}

  let cachedCandidates = [];
  let pipelineTotalCount = 0;
  let pipelineNextOffset = 0;
  let pipelineHasMore = false;
  let isFetchingPipeline = false;
  let pipelineFilterState = { search: "", stage: "ALL", tier: "ALL", sector: "ALL", mandate: "ALL" };
  let actionsMandateFilter = "ALL";
let cachedNetworkPulse = null;
  let cachedPulseMandate = "";
  let isFetchingPulse = false;
  let isPulseExpanded = false;
  let deleteArmTimers = {};

  const WOV_OFFLINE_DB = "wov_scout_offline_db";
  const WOV_OFFLINE_STORE = "pending_captures";
  let isRetryingOfflineQueue = false;

  window._mergePrimaryScoutId = "";
  window._armTargetScoutId = "";
  window._armedSessionScoutId = "";

  let cachedActionQueue = { openCommitments: [], followUpNudges: [], verificationAlerts: [], queueReviewItems: [], notifStagingItems: [] };
  let isFetchingActions = false;


  function validateScoutWebAppUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) {
      return { ok: false, error: "Web App URL is required." };
    }
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch (e) {
      return { ok: false, error: "Invalid URL format. Paste the full https://script.google.com/.../exec URL." };
    }
    if (parsed.protocol !== "https:" || parsed.hostname !== "script.google.com") {
      return { ok: false, error: "URL must start with https://script.google.com/..." };
    }
    const path = parsed.pathname;
    if (path.includes("/macros/library/")) {
      return { ok: false, error: "You pasted a /macros/library/ link. Deploy as a Web App and copy the /exec URL." };
    }
    if (/\/dev$/i.test(path)) {
      return { ok: false, error: "You pasted a /dev test link. Use the production /exec URL." };
    }
    if (/\/edit$/i.test(path)) {
      return { ok: false, error: "You pasted an Apps Script /edit link instead of the deployed /exec URL." };
    }
    if (!/^(\/macros\/s\/|\/a\/macros\/[^/]+\/s\/|\/a\/[^/]+\/macros\/s\/)[A-Za-z0-9_-]+\/exec$/i.test(path)) {
      return { ok: false, error: "URL must be a deployed Apps Script Web App ending in /exec." };
    }
    return { ok: true, url: trimmed };
  }

  /**
   * Centralized GAS Web App POST dispatcher:
   * Enforces /exec URL guard, injects scoutKey if configured, and handles auth lockouts.
   */
  async function postScoutApi(payload, fetchOpts = {}) {
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    const check = validateScoutWebAppUrl(webAppUrl);
    if (!check.ok) {
      openSettings(check.error);
      throw new Error(check.error);
    }

    const scoutKey = (localStorage.getItem("wov_scout_key") || "").trim();
    const bodyObj = Object.assign({}, payload);
    if (scoutKey) bodyObj.scoutKey = scoutKey;

    const reqInit = {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(bodyObj)
    };
    if (fetchOpts && fetchOpts.signal) reqInit.signal = fetchOpts.signal;

    const resp = await fetch(check.url, reqInit);
    const rawText = await resp.text();
    let data = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch (eParse) {
      if (!resp.ok) throw new Error(`Server returned HTTP ${resp.status}.`);
      throw new Error("Server returned non-JSON response (check /exec deployment or Google sign-in session).");
    }
    if (!resp.ok) {
      throw new Error((data && data.error) || `Server returned HTTP ${resp.status}.`);
    }
    if (data && !data.ok && /unauthorized|access key/i.test(String(data.error || ""))) {
      openSettings(data.error);
    }
    return data;
  }

  function openSettings(errorMsg = "", preserveInputs = false) {
    const urlInput = document.getElementById("webAppUrl");
    const keyInput = document.getElementById("scoutAccessKey");
    const errEl = document.getElementById("settingsError");

    if (!preserveInputs) {
      if (urlInput) urlInput.value = (localStorage.getItem("wov_scout_url") || "").trim();
      if (keyInput) keyInput.value = (localStorage.getItem("wov_scout_key") || "").trim();
    }

    if (errEl) {
      if (errorMsg) {
        errEl.innerText = errorMsg;
        errEl.style.display = "block";
      } else {
        errEl.innerText = "";
        errEl.style.display = "none";
      }
    }
    document.getElementById("settingsModal").style.display = "flex";
    const tmPanel = document.getElementById("tasteMemoryPanel");
    if (tmPanel) tmPanel.style.display = "none";
    const bkRes = document.getElementById("backupExportResult");
    if (bkRes) { bkRes.innerHTML = ""; bkRes.style.display = "none"; }
    if (typeof renderDesktopBookmarklet_ === "function") renderDesktopBookmarklet_();
    const lp = document.getElementById("industryLensesPanel");
    if (lp) lp.style.display = "none";
   if (keyInput) keyInput.classList.add("secret-mask-input");
    const keyEyeBtn = document.getElementById("btnToggleAccessKey");
    if (keyEyeBtn) keyEyeBtn.innerText = "👁️"; 
  }

  function closeSettings() {
    document.getElementById("settingsModal").style.display = "none";
  }
function toggleAccessKeyMask() {
    const keyIn = document.getElementById("scoutAccessKey");
    const eyeBtn = document.getElementById("btnToggleAccessKey");
    if (!keyIn) return;
    const masked = keyIn.classList.toggle("secret-mask-input");
    if (eyeBtn) eyeBtn.innerText = masked ? "👁️" : "🙈";
  }

  function saveSettings() {
    const url = (document.getElementById("webAppUrl")?.value || "").trim();
    const key = (document.getElementById("scoutAccessKey")?.value || "").trim();
    const check = validateScoutWebAppUrl(url);

    if (!check.ok) {
      openSettings(check.error, true);
      return;
    }

    localStorage.setItem("wov_scout_url", check.url);
    if (key) {
      localStorage.setItem("wov_scout_key", key);
    } else {
      localStorage.removeItem("wov_scout_key");
    }

    closeSettings();
    showToast("Configuration saved & verified.");
    if (typeof fetchPipeline === "function") {
      Promise.resolve(fetchPipeline(true)).then(okPipe => {
        if (okPipe && typeof fetchActionQueue === "function") fetchActionQueue(true);
      });
    }
    const pendingDeepId = (new URLSearchParams(window.location.search).get("scoutId") || "").trim().toUpperCase();
    if (/^SCT_[A-Z0-9]{4,20}$/.test(pendingDeepId) && !window.currentScoutId && typeof openDeepLinkedScoutProfile_ === "function") {
      openDeepLinkedScoutProfile_(pendingDeepId);
    }
   if (typeof refreshArmedI8Banner === "function") {
      refreshArmedI8Banner();
    } 
    if (typeof consumePendingSharedTarget_ === "function") {
      consumePendingSharedTarget_();
    }
    if (typeof consumePendingHashClip_ === "function") {
      consumePendingHashClip_();
    }
    if (typeof loadScopeRegistryFromCloud === "function") {
      loadScopeRegistryFromCloud(true);
    }
  }
async function exportScoutVaultFromSettings() {
    const btn = document.getElementById("btnExportVaultBackup");
    const outEl = document.getElementById("backupExportResult");
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl) {
      openSettings("Save a valid /exec URL first before exporting backup.", true);
      return;
    }
    if (!btn || btn.disabled) return;

    const rawTag = String(document.getElementById("backupTagFilter")?.value || "").trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24);
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = "⏳ Exporting to Drive...";
    if (outEl) { outEl.innerHTML = ""; outEl.style.display = "none"; }

    try {
      const payload = { action: "exportScoutVault" };
      if (rawTag && rawTag !== "ALL") payload.engagementTag = rawTag;
      const res = await postScoutApi(payload);
      if (!res || !res.ok) throw new Error((res && res.error) || "Backup export failed.");

      if (outEl) {
        const links = [];
        if (res.folderUrl && /^https?:\/\//i.test(res.folderUrl)) {
          links.push(`<a class="btn-pill push" href="${escapeHtml(res.folderUrl)}" target="_blank" rel="noopener noreferrer">📂 Drive Folder</a>`);
        }
        if (res.jsonUrl && /^https?:\/\//i.test(res.jsonUrl)) {
          links.push(`<a class="btn-pill" href="${escapeHtml(res.jsonUrl)}" target="_blank" rel="noopener noreferrer">📄 JSON</a>`);
        }
        if (res.csvUrl && /^https?:\/\//i.test(res.csvUrl)) {
          links.push(`<a class="btn-pill" href="${escapeHtml(res.csvUrl)}" target="_blank" rel="noopener noreferrer">📊 CSV</a>`);
        }
        outEl.innerHTML =
          `<div style="margin-bottom:6px;">✅ Exported <b>${Number(res.exportedCount || 0)}</b> contact(s), <b>${Number(res.archiveIndexCount || 0)}</b> archive index(es)${res.excludedGdprCount ? `, <b>${Number(res.excludedGdprCount)}</b> excluded` : ""}.</div>` +
          (links.length ? `<div class="backup-links">${links.join("")}</div>` : "");
        outEl.style.display = "block";
      }
      showToast("💾 Vault backup saved to Drive!");
    } catch (err) {
      alert("⚠️ Backup notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }
function buildDesktopBookmarkletCode_() {
    const baseLiteral = JSON.stringify(window.location.origin + window.location.pathname);
    const code = `(function(){var t=document.title||"",u=location.href||"",s=window.getSelection?String(window.getSelection()):"";s=s.trim();var m=document.querySelector("main,article,[role='main']"),mt=(m&&m.innerText)?m.innerText.trim():"",bt=(document.body&&document.body.innerText)?document.body.innerText.trim():"",b=s||(mt.length>=120?mt:bt);if(!s){var cm=b.search(/\\n\\s*(?:Potrebbe interessarti|In evidenza per te|Tutte le categorie|Annunci simili)\\b/i);if(cm>=200)b=b.slice(0,cm).trim();}b=b.replace(/\\n{3,}/g,"\\n\\n");if(b.length>4000)b=b.slice(0,4000);var p=JSON.stringify({t:t.slice(0,200),u:u,b:b}),d=${baseLiteral},e=encodeURIComponent(p);if(e.length<=12000){window.open(d+"#clip="+e,"_blank");}else if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(p).then(function(){window.open(d+"?clip=1","_blank");},function(){window.open(d+"#clip="+encodeURIComponent(JSON.stringify({t:t.slice(0,200),u:u,b:b.slice(0,1500)})),"_blank");});}else{window.open(d+"#clip="+encodeURIComponent(JSON.stringify({t:t.slice(0,200),u:u,b:b.slice(0,1500)})),"_blank");}})();`;
    return "javascript:" + code;
  }

  function renderDesktopBookmarklet_() {
    const linkEl = document.getElementById("bookmarkletClipLink");
    if (!linkEl) return;
    linkEl.setAttribute("href", buildDesktopBookmarkletCode_());
  }

  async function copyDesktopBookmarklet() {
    const code = buildDesktopBookmarkletCode_();
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(code);
      if (typeof showToast === "function") showToast("📋 Bookmarklet code copied! Paste as a bookmark URL.");
    } catch (err) {
      window.prompt("Copy bookmarklet URL:", code);
    }
  }
const INDUSTRY_LENS_PRESETS_ = {
    DEAL_FLOW: {
      id: "DEAL_FLOW",
      label: "Deal Flow / Investor",
      osintAnchors: '(investor OR venture OR "family office" OR fund OR LP OR portfolio)',
      evalPromptFocus: "Evaluate capital deployment mandate, check size, decision authority, recent investments, and co-investment synergy."
    },
    HOSPITALITY: {
      id: "HOSPITALITY",
      label: "Hospitality Partner",
      osintAnchors: '(hotel OR hospitality OR restaurant OR concierge OR resort OR "creative director")',
      evalPromptFocus: "Evaluate venue prestige, decision authority, seasonal calendar alignment, and partnership or hosting potential."
    },
    EXEC_SEARCH: {
      id: "EXEC_SEARCH",
      label: "Executive Search",
      osintAnchors: "(executive OR VP OR director OR C-suite OR board OR advisory)",
      evalPromptFocus: "Evaluate leadership track record, domain seniority, career move signals, and placement or advisory fit."
    },
    LUXURY_BRAND: {
      id: "LUXURY_BRAND",
      label: "Luxury Brand",
      osintAnchors: '(luxury OR fashion OR maison OR "brand director" OR campaign OR PR)',
      evalPromptFocus: "Evaluate brand tier, creative direction, campaign/sponsorship decision authority, and cultural alignment."
    },
    INBOUND_AD_COLLAB: {
      id: "INBOUND_AD_COLLAB",
      label: "Inbound Ad / Collaboration",
      osintAnchors: "(agency OR casting OR production OR commercial OR sponsorship OR campaign)",
      evalPromptFocus: "Evaluate sender legitimacy and red flags, identify missing budget, timeline, usage rights, or deliverables, and draft a concise qualifying reply."
    }
  };

  async function loadScopeRegistryFromCloud(forceRefresh) {
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl || (window._scopeRegistryLoaded && !forceRefresh)) return false;
    try {
      const res = await postScoutApi({ action: "getScopeRegistry" });
      if (!res || !res.ok || !Array.isArray(res.scopes)) return false;
      window._scopeRegistryLoaded = true;
      window._scopeRegistryList = res.scopes;
      const nextMap = {};
      const customDraft = [];
      res.scopes.forEach(sc => {
        if (!sc || !sc.id) return;
        nextMap[sc.id] = sc;
        if (!sc.isBuiltIn && sc.id !== "GENERAL" && sc.id !== "WOV_CASTING") {
          customDraft.push(Object.assign({}, sc));
        }
      });
      window._scopeRegistryMap = nextMap;
      window._customLensesDraft = customDraft;
      if (typeof renderIntakeLensPicker_ === "function") renderIntakeLensPicker_();
      if (typeof renderEditLensPicker_ === "function") renderEditLensPicker_();
      renderSettingsLensesList_();
      return true;
    } catch (eReg) {
      return false;
    }
  }

  function toggleIndustryLensesPanel() {
    const panel = document.getElementById("industryLensesPanel");
    if (!panel) return;
    const nextShow = (panel.style.display === "none" || !panel.style.display);
    panel.style.display = nextShow ? "block" : "none";
    if (nextShow) {
      renderSettingsLensesList_();
      loadScopeRegistryFromCloud(false);
    }
  }

  function renderSettingsLensesList_() {
    const listEl = document.getElementById("lensesEditorList");
    if (!listEl) return;
    const items = Array.isArray(window._customLensesDraft) ? window._customLensesDraft : [];
    if (items.length === 0) {
      listEl.innerHTML = `<div style="font-size:0.76rem;color:var(--text-muted);">No custom lenses yet. Click a preset above + <b>Stage Lens</b> + <b>Save Lenses</b>. (GENERAL &amp; WOV_CASTING are built-in.)</div>`;
      return;
    }
    listEl.innerHTML = items.map(sc => {
      const idEsc = escapeHtml(sc.id);
      return `
        <div class="lens-editor-item">
          <div style="flex:1;min-width:160px;">
            <div><strong>${escapeHtml(sc.label || sc.id)}</strong> <code>${idEsc}</code></div>
            ${sc.osintAnchors ? `<div style="color:var(--text-muted);margin-top:2px;">OSINT: ${escapeHtml(sc.osintAnchors)}</div>` : ""}
            ${sc.evalPromptFocus ? `<div style="color:#cbd5e1;margin-top:2px;">Focus: ${escapeHtml(sc.evalPromptFocus.slice(0, 120))}${sc.evalPromptFocus.length > 120 ? "..." : ""}</div>` : ""}
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-pill" data-scope-id="${idEsc}" onclick="editCustomLensForm(this.dataset.scopeId)">✏️</button>
            <button type="button" class="btn-pill danger" data-scope-id="${idEsc}" onclick="removeCustomLens(this.dataset.scopeId)">✕</button>
          </div>
        </div>
      `;
    }).join("");
  }

  function applyLensPresetToEditor(presetKey) {
    const p = INDUSTRY_LENS_PRESETS_[presetKey];
    if (!p) return;
    const idEl = document.getElementById("lensIdInput");
    const lblEl = document.getElementById("lensLabelInput");
    const ancEl = document.getElementById("lensAnchorsInput");
    const focEl = document.getElementById("lensFocusInput");
    if (idEl) idEl.value = p.id;
    if (lblEl) lblEl.value = p.label;
    if (ancEl) ancEl.value = p.osintAnchors;
    if (focEl) focEl.value = p.evalPromptFocus;
  }

  function editCustomLensForm(scopeId) {
    const item = (window._customLensesDraft || []).find(s => s && s.id === scopeId);
    if (!item) return;
    const idEl = document.getElementById("lensIdInput");
    const lblEl = document.getElementById("lensLabelInput");
    const ancEl = document.getElementById("lensAnchorsInput");
    const focEl = document.getElementById("lensFocusInput");
    if (idEl) idEl.value = item.id || "";
    if (lblEl) lblEl.value = item.label || "";
    if (ancEl) ancEl.value = item.osintAnchors || "";
    if (focEl) focEl.value = item.evalPromptFocus || "";
  }

  function addOrUpdateCustomLens() {
    const rawId = String(document.getElementById("lensIdInput")?.value || "").trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
    if (!rawId || rawId.length < 2 || ["GENERAL", "WOV_CASTING", "AUTO_DETECT", "ALL"].includes(rawId)) {
      alert("Enter a valid custom Lens ID (e.g. DEAL_FLOW; GENERAL/WOV_CASTING are reserved).");
      return;
    }
    const label = String(document.getElementById("lensLabelInput")?.value || rawId).trim().slice(0, 60) || rawId;
    const osintAnchors = String(document.getElementById("lensAnchorsInput")?.value || "").trim().slice(0, 200);
    const evalPromptFocus = String(document.getElementById("lensFocusInput")?.value || "").trim().slice(0, 400);

    if (!Array.isArray(window._customLensesDraft)) window._customLensesDraft = [];
    const idx = window._customLensesDraft.findIndex(s => s && s.id === rawId);
    const prev = (idx !== -1 && window._customLensesDraft[idx]) ? window._customLensesDraft[idx] : {};
    const entry = {
      id: rawId,
      label: label,
      osintAnchors: osintAnchors,
      evalPromptFocus: evalPromptFocus,
      allowGatewayLink: Boolean(prev.allowGatewayLink),
      promotionTarget: String(prev.promotionTarget || "")
    };
    if (idx !== -1) {
      window._customLensesDraft[idx] = entry;
    } else {
      if (window._customLensesDraft.length >= 12) {
        alert("Maximum 12 custom industry lenses allowed.");
        return;
      }
      window._customLensesDraft.push(entry);
    }
    ["lensIdInput", "lensLabelInput", "lensAnchorsInput", "lensFocusInput"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    renderSettingsLensesList_();
    showToast(`Staged ${label} — click 💾 Save Lenses to apply.`);
  }

  function removeCustomLens(scopeId) {
    window._customLensesDraft = (window._customLensesDraft || []).filter(s => s && s.id !== scopeId);
    renderSettingsLensesList_();
  }

  async function saveCustomLensesToCloud() {
    const btn = document.getElementById("btnSaveLenses");
    if (!btn || btn.disabled) return;
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = "⏳ Saving...";
    try {
      const res = await postScoutApi({
        action: "saveScopeConfig",
        scopes: Array.isArray(window._customLensesDraft) ? window._customLensesDraft : []
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to save lenses.");
      if (Array.isArray(res.scopes)) {
        window._scopeRegistryList = res.scopes;
        const m = {};
        const customDraft = [];
        res.scopes.forEach(sc => {
          if (!sc || !sc.id) return;
          m[sc.id] = sc;
          if (!sc.isBuiltIn && sc.id !== "GENERAL" && sc.id !== "WOV_CASTING") customDraft.push(Object.assign({}, sc));
        });
        window._scopeRegistryMap = m;
        window._customLensesDraft = customDraft;
      }
      renderSettingsLensesList_();
      if (typeof renderIntakeLensPicker_ === "function") renderIntakeLensPicker_();
      if (typeof renderEditLensPicker_ === "function") renderEditLensPicker_();
      showToast("🏭 Industry lenses saved!");
    } catch (err) {
      alert("⚠️ Lens save notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }
  function toggleTasteMemoryPanel() {
    const panel = document.getElementById("tasteMemoryPanel");
    if (!panel) return;
    if (panel.style.display === "none" || !panel.style.display) {
      panel.style.display = "block";
      loadTasteMemory();
    } else {
      panel.style.display = "none";
    }
  }

  async function loadTasteMemory() {
    const btn = document.getElementById("btnLoadTasteMemory");
    const inputEl = document.getElementById("tasteLearnedInput");
    const rubricEl = document.getElementById("tasteRubricPreview");
    const logsEl = document.getElementById("tasteLogsPreview");
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl) {
      openSettings("Save a valid /exec URL first before loading Taste Memory.", true);
      return;
    }
    if (btn && btn.disabled) return;
    const orig = btn ? btn.innerText : "👁️ View / Edit Taste";
    if (btn) { btn.disabled = true; btn.innerText = "⏳ Loading..."; }

    try {
      const res = await postScoutApi({ action: "getTasteMemory" });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to load taste memory.");

      if (inputEl) inputEl.value = String(res.learnedPatterns || "");
      if (rubricEl) {
        const hasRubric = Boolean(res.decisionRubric);
        rubricEl.innerHTML = hasRubric
          ? `<strong>Manual Rubric Active (SCOUT_DECISION_RUBRIC):</strong> ${escapeHtml(String(res.decisionRubric).slice(0, 180))}${String(res.decisionRubric).length > 180 ? "..." : ""}`
          : "Manual Rubric (SCOUT_DECISION_RUBRIC): Not set (preserved on reset).";
      }
      if (logsEl) {
        const fb = Array.isArray(res.feedbackLog) ? res.feedbackLog : [];
        const bh = Array.isArray(res.behaviorLog) ? res.behaviorLog : [];
        const lines = [];
        if (fb.length) {
          lines.push(`Explicit Ratings (${fb.length}):`);
          fb.slice(-5).reverse().forEach(x => {
            lines.push(`• [${x.at || ""}] ${x.vote || ""} ${x.name || x.sid || ""} (${x.domain || "GENERAL"})${x.reason ? " — " + x.reason : ""}`);
          });
        }
        if (bh.length) {
          lines.push(`Behavioral Signals (${bh.length}):`);
          bh.slice(-5).reverse().forEach(x => {
            lines.push(`• [${x.at || ""}] ${x.outcome || ""} (${x.sid || ""})`);
          });
        }
        if (lines.length > 0) {
          logsEl.textContent = lines.join("\n");
          logsEl.style.display = "block";
        } else {
          logsEl.textContent = "";
          logsEl.style.display = "none";
        }
      }
    } catch (err) {
      alert("⚠️ Taste Memory notice: " + (err && err.message ? err.message : err));
    } finally {
      if (btn) { btn.disabled = false; btn.innerText = orig; }
    }
  }

  async function saveTasteMemoryEdits() {
    const btn = document.getElementById("btnSaveTasteMemory");
    const inputEl = document.getElementById("tasteLearnedInput");
    if (!btn || btn.disabled || !inputEl) return;

    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = "⏳ Saving...";
    try {
      const res = await postScoutApi({
        action: "resetTasteMemory",
        learnedPatterns: String(inputEl.value || "").trim()
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to save patterns.");
      inputEl.value = String(res.learnedPatterns || "");
      showToast("💾 Learned taste patterns updated!");
    } catch (err) {
      alert("⚠️ Save notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }

  async function resetTasteMemoryStore() {
    const btn = document.getElementById("btnResetTasteMemory");
    const inputEl = document.getElementById("tasteLearnedInput");
    const clearLogs = Boolean(document.getElementById("tasteClearLogsCheck")?.checked);
    if (!btn || btn.disabled) return;
    if (!confirm(`Reset distilled Taste Memory${clearLogs ? " and clear rating/behavioral logs" : ""}? (Manual SCOUT_DECISION_RUBRIC stays intact.)`)) {
      return;
    }

    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = "⏳ Resetting...";
    try {
      const res = await postScoutApi({
        action: "resetTasteMemory",
        clearLogs: clearLogs
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to reset taste memory.");
      if (inputEl) inputEl.value = "";
      if (clearLogs) {
        const logsEl = document.getElementById("tasteLogsPreview");
        if (logsEl) { logsEl.textContent = ""; logsEl.style.display = "none"; }
      }
      showToast("🗑️ Taste Memory reset!");
    } catch (err) {
      alert("⚠️ Reset notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }
  function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.innerText = msg;
    toast.style.opacity = "1";
    setTimeout(() => { toast.style.opacity = "0"; }, 2500);
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  }

function isOfflineTransportError_(err) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (!err) return false;
  if (err.name === "TypeError") return true;
  const msg = String(err.message || err).toLowerCase();
  return /failed to fetch|networkerror|load failed|network request failed|network error/.test(msg);
}

function openOfflineDb_() {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") { resolve(null); return; }
    try {
      const req = indexedDB.open(WOV_OFFLINE_DB, 1);
      req.onupgradeneeded = function(e) {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(WOV_OFFLINE_STORE)) {
          db.createObjectStore(WOV_OFFLINE_STORE, { keyPath: "id", autoIncrement: true });
        }
      };
      req.onsuccess = function(e) { resolve(e.target.result); };
      req.onerror = function() { resolve(null); };
    } catch (eIdb) {
      resolve(null);
    }
  });
}

async function savePendingCaptureToIdb_(payload, label) {
  const db = await openOfflineDb_();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WOV_OFFLINE_STORE, "readwrite");
      const store = tx.objectStore(WOV_OFFLINE_STORE);
      store.add({
        queuedAt: Date.now(),
        displayLabel: String(label || "Capture").trim(),
        payload: payload
      });
      tx.oncomplete = function() { db.close(); resolve(true); };
      tx.onerror = function() { db.close(); resolve(false); };
    } catch (ePut) {
      try { db.close(); } catch (eC) {}
      resolve(false);
    }
  });
}

async function getAllPendingCapturesFromIdb_() {
  const db = await openOfflineDb_();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WOV_OFFLINE_STORE, "readonly");
      const store = tx.objectStore(WOV_OFFLINE_STORE);
      const req = store.getAll();
      req.onsuccess = function() {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => (a.queuedAt || 0) - (b.queuedAt || 0));
        db.close();
        resolve(list);
      };
      req.onerror = function() { db.close(); resolve([]); };
    } catch (eGet) {
      try { db.close(); } catch (eC) {}
      resolve([]);
    }
  });
}

async function deletePendingCaptureFromIdb_(recordId) {
  const db = await openOfflineDb_();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WOV_OFFLINE_STORE, "readwrite");
      tx.objectStore(WOV_OFFLINE_STORE).delete(recordId);
      tx.oncomplete = function() { db.close(); resolve(); };
      tx.onerror = function() { db.close(); resolve(); };
    } catch (eDel) {
      try { db.close(); } catch (eC) {}
      resolve();
    }
  });
}

async function refreshOfflineQueueBanner() {
  const banner = document.getElementById("offlineQueueBanner");
  if (!banner) return;
  const items = await getAllPendingCapturesFromIdb_();
  if (!items.length) {
    banner.style.display = "none";
    return;
  }
  const titleEl = document.getElementById("offlineQueueTitle");
  const subEl = document.getElementById("offlineQueueSub");
  if (titleEl) {
    titleEl.innerText = `📡 ${items.length} Pending Offline Capture${items.length > 1 ? "s" : ""}`;
  }
  if (subEl) {
    const latest = items[items.length - 1];
    subEl.innerText = `Latest queued: ${latest.displayLabel || "Field Capture"} — tap Retry when back online.`;
  }
  banner.style.display = "flex";
}

async function retryOfflineQueue() {
  if (isRetryingOfflineQueue) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    showToast("Still offline — reconnect before retrying.");
    return;
  }

  const items = await getAllPendingCapturesFromIdb_();
  if (!items.length) {
    await refreshOfflineQueueBanner();
    return;
  }

  const retryBtn = document.getElementById("btnRetryOfflineQueue");
  const clearBtn = document.getElementById("btnClearOfflineQueue");
  isRetryingOfflineQueue = true;
  if (retryBtn) { retryBtn.disabled = true; retryBtn.innerText = `⏳ Uploading (1/${items.length})...`; }
  if (clearBtn) clearBtn.disabled = true;

  let sentCount = 0;
  let lastSuccessRes = null;

  try {
    for (let i = 0; i < items.length; i++) {
      if (retryBtn) retryBtn.innerText = `⏳ Uploading (${i + 1}/${items.length})...`;
      const item = items[i];
      if (!item || !item.payload) {
        if (item && item.id != null) await deletePendingCaptureFromIdb_(item.id);
        continue;
      }
      const res = await postScoutApi(item.payload);
      if (!res || !res.ok) {
        throw new Error((res && res.error) || "Server rejected queued capture.");
      }
      await deletePendingCaptureFromIdb_(item.id);
      sentCount++;
      lastSuccessRes = res;
    }

    if (lastSuccessRes && typeof renderCandidateProfile === "function") {
      renderCandidateProfile(lastSuccessRes);
    }
    if (sentCount > 0 && typeof showToast === "function") {
      showToast(`✅ Uploaded ${sentCount} pending capture${sentCount > 1 ? "s" : ""}!`);
    }
  } catch (err) {
    alert("⚠️ Offline queue retry paused: " + (err && err.message ? err.message : err));
  } finally {
    isRetryingOfflineQueue = false;
    if (retryBtn) { retryBtn.disabled = false; retryBtn.innerText = "🔄 Retry Pending Upload"; }
    if (clearBtn) clearBtn.disabled = false;
    await refreshOfflineQueueBanner();
  }
}

async function clearOfflineQueue() {
  const items = await getAllPendingCapturesFromIdb_();
  if (!items.length) {
    await refreshOfflineQueueBanner();
    return;
  }
  if (!confirm(`Discard ${items.length} pending offline capture(s)? This cannot be undone.`)) return;
  for (let i = 0; i < items.length; i++) {
    if (items[i] && items[i].id != null) {
      await deletePendingCaptureFromIdb_(items[i].id);
    }
  }
  await refreshOfflineQueueBanner();
  if (typeof showToast === "function") showToast("Offline queue cleared.");
}


  window._actionsLoadedOnce = false;
