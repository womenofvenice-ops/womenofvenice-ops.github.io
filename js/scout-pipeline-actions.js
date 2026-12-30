function safeDomId(scoutId) {
    return String(scoutId || "").replace(/[^A-Za-z0-9_-]/g, "_");
  }

  function findCandidateByScoutId(scoutId) {
    const cleanId = String(scoutId || "").trim();
    if (!cleanId || !Array.isArray(cachedCandidates)) return null;
    return cachedCandidates.find(c => c && c.scoutId === cleanId) || null;
  }

  function getCandidateDomain(c) {
    if (!c) return "GENERAL";
    const explicit = String(c.primaryDomain || "").trim().toUpperCase();
    if (explicit) return explicit;
    let chronicle = c.eventChronicle;
    if (typeof chronicle === "string") {
      try { chronicle = JSON.parse(chronicle); } catch (e) { chronicle = []; }
    }
    if (Array.isArray(chronicle)) {
      for (let i = chronicle.length - 1; i >= 0; i--) {
        const dv = String(chronicle[i]?.directedVector || chronicle[i]?.directedSector || "").trim().toUpperCase();
        if (dv && dv !== "AUTO_DETECT" && dv !== "GENERAL") return dv;
      }
    }
    return "GENERAL";
  }
  function getCandidateSector(c) { return getCandidateDomain(c); }

  function syncCandidateCacheFromProfileRes_(res) {
    if (!res || !res.scoutId || !Array.isArray(cachedCandidates)) return null;
    const idx = cachedCandidates.findIndex(c => c && c.scoutId === res.scoutId);
    if (idx === -1) return null;
    const c = cachedCandidates[idx];
    if (res.name) c.fullName = res.name;
    if (res.handle !== undefined) c.primaryHandle = res.handle;
    if (res.email !== undefined) c.contactEmail = res.email;
    if (res.phone !== undefined) c.phoneNumber = res.phone;
    if (res.dossier !== undefined) {
      c.livingDossier = res.dossier;
      c.reconDossier = res.dossier;
    }
    if (res.potentialScore != null) {
      c.potentialScore = res.potentialScore;
      c.affinityScore = res.potentialScore;
    }
    if (res.tier) {
      c.entityTier = res.tier;
      c.talentTier = res.tier;
    }
    if (res.engagementStage) {
      c.engagementStage = res.engagementStage;
      c.nurtureStatus = res.engagementStage;
    }
    if (res.drafts) {
      c.draftWhatsapp = res.drafts.whatsapp || "";
      c.draftSocialDm = res.drafts.instagram_dm || res.drafts.social_dm || "";
      c.draftInstagram = c.draftSocialDm;
      c.draftFormalLetter = res.drafts.email || res.drafts.formal_letter || "";
      c.draftEmail = c.draftFormalLetter;
    }
    if (res.gatewayUrl) c.gatewayUrl = res.gatewayUrl;
    if (res.screenerOwnerUrl !== undefined) c.screenerOwnerUrl = res.screenerOwnerUrl;
    if (res.vaultAssetUrl !== undefined) c.vaultAssetUrl = res.vaultAssetUrl;
    if (Array.isArray(res.vectors)) c.detectedVectors = res.vectors;
    if (Array.isArray(res.chronicle)) c.eventChronicle = res.chronicle;
    if (Array.isArray(res.probes)) c.activeProbes = res.probes;
    if (Array.isArray(res.imageUrls)) c.discoveredImages = res.imageUrls;
    if (res.primaryDomain) c.primaryDomain = String(res.primaryDomain).trim().toUpperCase();
    if (res.entityMeta && typeof res.entityMeta === "object") c.entityMeta = res.entityMeta;
    if (res.liveWarmth != null) c.liveWarmth = res.liveWarmth;
    if (res.warmthReason !== undefined) c.warmthReason = res.warmthReason;
    if (res.trajectory !== undefined) c.trajectory = res.trajectory;
    if (res.followThroughStats !== undefined) c.followThroughStats = res.followThroughStats;
    return c;
  }

  function renderDynamicPipelineDomainPills_() {
    const rowEl = document.getElementById("pfSectorRow");
    if (!rowEl) return;

    const counts = {};
    (Array.isArray(cachedCandidates) ? cachedCandidates : []).forEach(c => {
      if (!c || !c.scoutId) return;
      const dom = getCandidateDomain(c);
      counts[dom] = (counts[dom] || 0) + 1;
    });

    const domains = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    if (pipelineFilterState.sector !== "ALL" && !counts[pipelineFilterState.sector]) {
      pipelineFilterState.sector = "ALL";
    }

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    let html = `<span class="pf-label">Domain:</span>`;
    html += `<button type="button" class="pf-pill${pipelineFilterState.sector === "ALL" ? " active" : ""}" data-domain="ALL" onclick="setPipelineFilter('sector', this.dataset.domain, this)">All</button>`;
    domains.forEach(dom => {
      const isAct = pipelineFilterState.sector === dom;
      const label = dom.replace(/_/g, " ");
      html += `<button type="button" class="pf-pill${isAct ? " active" : ""}" data-domain="${safeEscape(dom)}" onclick="setPipelineFilter('sector', this.dataset.domain, this)">${safeEscape(label)} (${counts[dom]})</button>`;
    });
    rowEl.innerHTML = html;
  }
function renderDynamicPipelineMandatePills_() {
    const rowEl = document.getElementById("pfMandateRow");
    if (!rowEl) return;

    const counts = {};
    let restrictedCount = 0;
    (Array.isArray(cachedCandidates) ? cachedCandidates : []).forEach(c => {
      if (!c || !c.scoutId) return;
      const meta = c.entityMeta || {};
      if (String(meta.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED") restrictedCount++;
      (Array.isArray(meta.engagementTags) ? meta.engagementTags : []).forEach(tg => {
        if (tg) counts[tg] = (counts[tg] || 0) + 1;
      });
    });

    const tags = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    const cur = pipelineFilterState.mandate || "ALL";
    if (cur !== "ALL" && cur !== "__RESTRICTED__" && !counts[cur]) {
      pipelineFilterState.mandate = "ALL";
    }
    if (cur === "__RESTRICTED__" && restrictedCount === 0) {
      pipelineFilterState.mandate = "ALL";
    }

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    let html = `<span class="pf-label">Mandate:</span>`;
    html += `<button type="button" class="pf-pill${pipelineFilterState.mandate === "ALL" ? " active" : ""}" data-mandate="ALL" onclick="setPipelineFilter('mandate', this.dataset.mandate, this)">All</button>`;
    if (restrictedCount > 0) {
      html += `<button type="button" class="pf-pill${pipelineFilterState.mandate === "__RESTRICTED__" ? " active" : ""}" data-mandate="__RESTRICTED__" onclick="setPipelineFilter('mandate', this.dataset.mandate, this)">🔒 Restricted (${restrictedCount})</button>`;
    }
    tags.forEach(tg => {
      const isAct = pipelineFilterState.mandate === tg;
      html += `<button type="button" class="pf-pill${isAct ? " active" : ""}" data-mandate="${safeEscape(tg)}" onclick="setPipelineFilter('mandate', this.dataset.mandate, this)">🏷️ ${safeEscape(tg)} (${counts[tg]})</button>`;
    });
    rowEl.innerHTML = html;
  }

  function onPipelineSearchInput(val) {
    pipelineFilterState.search = String(val || "").trim().toLowerCase();
    applyPipelineFilters();
  }

  function setPipelineFilter(kind, value, btnEl) {
    pipelineFilterState[kind] = value;
    const rowMap = { stage: "pfStageRow", tier: "pfTierRow", sector: "pfSectorRow", mandate: "pfMandateRow" };
    const rowEl = document.getElementById(rowMap[kind]);
    if (rowEl) {
      rowEl.querySelectorAll(".pf-pill").forEach(p => p.classList.remove("active"));
    }
    if (btnEl) btnEl.classList.add("active");
    applyPipelineFilters();
    if (kind === "mandate") {
      cachedNetworkPulse = null;
      cachedPulseMandate = "";
      if (isPulseExpanded && typeof fetchNetworkPulse === "function") {
        fetchNetworkPulse(true);
      }
    }
  }

  function getFilteredCandidates() {
    const q = pipelineFilterState.search;
    const st = pipelineFilterState.stage;
    const tr = pipelineFilterState.tier;
    const sec = pipelineFilterState.sector;

    const md = pipelineFilterState.mandate || "ALL";

    return cachedCandidates.filter(c => {
      if (!c || !c.scoutId) return false;
      const stageVal = String(c.engagementStage || c.nurtureStatus || "DISCOVERED").trim().toUpperCase();
      if (st !== "ALL" && stageVal !== st) return false;

      const score = Number(c.potentialScore ?? c.affinityScore ?? 50);
      const tierStr = String(c.entityTier || c.talentTier || "").toUpperCase();
      const isPriority = score >= 80 || tierStr.includes("PRIORITY");
      if (tr === "PRIORITY" && !isPriority) return false;
      if (tr === "PROMISING" && isPriority) return false;

      if (sec !== "ALL" && getCandidateSector(c) !== sec) return false;

      const cMeta = c.entityMeta || {};
      const cTags = Array.isArray(cMeta.engagementTags) ? cMeta.engagementTags : [];
      if (md === "__RESTRICTED__" && String(cMeta.mandateScope || "SHARED_NETWORK").toUpperCase() !== "CLIENT_RESTRICTED") return false;
      if (md !== "ALL" && md !== "__RESTRICTED__" && !cTags.includes(md)) return false;

      if (q) {
        let vecs = c.detectedVectors;
        if (typeof vecs === "string") {
          try { vecs = JSON.parse(vecs); } catch (e) { vecs = [vecs]; }
        }
        const haystack = [
          c.scoutId, c.fullName, c.primaryHandle, c.contactEmail,
          c.livingDossier || c.reconDossier, c.encounterContext,
          getCandidateDomain(c),
          cTags.join(" "),
        getCandidateDomain(c).replace(/_/g, " "),
          cMeta.locationTag || "",
          Array.isArray(cMeta.secondaryEmails) ? cMeta.secondaryEmails.join(" ") : "",
          Array.isArray(vecs) ? vecs.join(" ") : ""
        ].join(" ").toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }

  function applyPipelineFilters() {
    if (typeof renderDynamicPipelineDomainPills_ === "function") renderDynamicPipelineDomainPills_();
    if (typeof renderDynamicPipelineMandatePills_ === "function") renderDynamicPipelineMandatePills_();
      
    const filtered = getFilteredCandidates();
    const briefBtn = document.getElementById("btnMandateBrief");
    if (briefBtn) {
      const mdCur = String(pipelineFilterState.mandate || "ALL").trim();
      briefBtn.style.display = (mdCur !== "ALL" && filtered.length > 0) ? "inline-flex" : "none";
    } 
    const total = Math.max(pipelineTotalCount, cachedCandidates.length);
    const countEl = document.getElementById("pipelineCount");
    if (countEl) countEl.innerText = total;

    const labelEl = document.getElementById("pipelineScopeLabel");
    if (labelEl) {
      if (cachedCandidates.length === 0) {
        labelEl.innerText = "Latest Scouted Candidates";
      } else {
        labelEl.innerText = `Showing ${filtered.length} matching (${cachedCandidates.length} loaded of ${total} total)`;
      }
    }

    const loadMoreWrap = document.getElementById("pipelineLoadMoreWrap");
    if (loadMoreWrap) {
      loadMoreWrap.style.display = pipelineHasMore ? "block" : "none";
    }

    renderPipelineFeed(filtered);
  }

  function switchView(mode) {
    if (typeof resetAllWipeArmTimers_ === "function") resetAllWipeArmTimers_();   
    const targetMode = (mode === "pipeline" || mode === "actions") ? mode : "intake";
    const intakeView = document.getElementById("intakeView");
    const pipelineView = document.getElementById("pipelineView");
    const actionsView = document.getElementById("actionsView");
    const tabIntake = document.getElementById("btnTabIntake");
    const tabPipeline = document.getElementById("btnTabPipeline");
    const tabActions = document.getElementById("btnTabActions");

    if (intakeView) intakeView.style.display = (targetMode === "intake") ? "block" : "none";
    if (pipelineView) pipelineView.style.display = (targetMode === "pipeline") ? "block" : "none";
    if (actionsView) actionsView.style.display = (targetMode === "actions") ? "block" : "none";

    if (tabIntake) tabIntake.classList.toggle("active", targetMode === "intake");
    if (tabPipeline) tabPipeline.classList.toggle("active", targetMode === "pipeline");
    if (tabActions) tabActions.classList.toggle("active", targetMode === "actions");

    if (targetMode === "pipeline") {
      fetchPipeline();
    } else if (targetMode === "actions" && typeof fetchActionQueue === "function") {
      fetchActionQueue();
    }
  }
  async function fetchPipeline(forceRefresh = false, appendMode = false) {
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl || isFetchingPipeline) return false;

    if (!forceRefresh && !appendMode && cachedCandidates.length > 0) {
      applyPipelineFilters();
      return true;
    }

    const container = document.getElementById("pipelineFeedContainer");
    const loadMoreBtn = document.getElementById("btnLoadMorePipeline");
    const offsetToFetch = appendMode ? pipelineNextOffset : 0;

    if (!appendMode && container) {
      container.innerHTML = `<div style="text-align: center; padding: 30px; color: var(--text-muted);">Fetching from cloud...</div>`;
    }
    if (appendMode && loadMoreBtn) {
      loadMoreBtn.disabled = true;
      loadMoreBtn.innerText = "⏳ Loading more...";
    }

    isFetchingPipeline = true;
    try {
      const res = await postScoutApi({ action: "listRecentScouts", limit: 20, offset: offsetToFetch });
      if (!res.ok) throw new Error(res.error || "Failed to load pipeline.");

      const incoming = Array.isArray(res.candidates) ? res.candidates : [];
      if (!appendMode) {
        cachedCandidates = incoming;
      } else {
        const seenIds = new Set(cachedCandidates.map(x => x && x.scoutId).filter(Boolean));
        incoming.forEach(item => {
          if (item && item.scoutId && !seenIds.has(item.scoutId)) {
            seenIds.add(item.scoutId);
            cachedCandidates.push(item);
          }
        });
      }

      pipelineTotalCount = (typeof res.totalCount === "number") ? res.totalCount : cachedCandidates.length;
      pipelineNextOffset = (typeof res.nextOffset === "number") ? res.nextOffset : cachedCandidates.length;
      pipelineHasMore = Boolean(res.hasMore);

      applyPipelineFilters();
      if (typeof refreshMentionedEntitiesLinks_ === "function") {
        refreshMentionedEntitiesLinks_();
      }
    if (forceRefresh && !appendMode && isPulseExpanded && typeof fetchNetworkPulse === "function") {
        fetchNetworkPulse(true);
      }
    return true;
    } catch (err) {
      if (!appendMode && container) {
        container.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--red);">Error loading feed: ${escapeHtml(err.message || err)}</div>`;
      } else {
        alert("⚠️ Could not load more candidates: " + err.message);
      }
      return false;
    } finally {
      isFetchingPipeline = false;
      if (loadMoreBtn) {
        loadMoreBtn.disabled = false;
        loadMoreBtn.innerText = "⬇️ Load More Candidates";
      }
    }
  }

  function loadMorePipeline() {
    if (!pipelineHasMore || isFetchingPipeline) return;
    fetchPipeline(true, true);
  }

  function renderPipelineFeed(candidates) {
    const container = document.getElementById("pipelineFeedContainer");
    if (!candidates || candidates.length === 0) {
      const hasMoreHint = pipelineHasMore
        ? `<div style="margin-top:8px;font-size:0.8rem;">More older records exist in the database — click <b>Load More Candidates</b> below.</div>`
        : "";
      const emptyMsg = cachedCandidates.length > 0
        ? `No loaded candidates match your current filter.${hasMoreHint}`
        : `No candidates scouted yet. Use Field Intake to log your first contact.`;
      container.innerHTML = `<div style="text-align: center; padding: 40px; color: var(--text-muted);">${emptyMsg}</div>`;
      return;
    }

    let html = "";
    candidates.forEach(c => {
      const score = Number(c.potentialScore ?? c.affinityScore ?? 50);
      const waText = encodeURIComponent(c.draftWhatsapp || "");
      const safeIdAttr = escapeHtml(c.scoutId);
      const domId = safeDomId(c.scoutId);
      const isPromoted = String(c.engagementStage || c.nurtureStatus || "").trim().toUpperCase() === "PROMOTED";
      const isArmed = Boolean(typeof deleteArmTimers !== "undefined" && deleteArmTimers[c.scoutId]);

      const domainStr = getCandidateDomain(c);
      const isCasting = Boolean(c.entityMeta && c.entityMeta.isCastingLead) || isPromoted;
      const isInsufficient = Boolean(c.entityMeta && c.entityMeta.dataSufficiency === "INSUFFICIENT_DATA");
      const badgeClass = isInsufficient ? "badge-neutral" : (score >= 80 ? "badge-priority" : "badge-promising");
      const badgeLabel = isInsufficient ? `Insufficient Data` : `${score}% Fit`;
      const warmth = Math.max(0, Math.min(100, Number(c.liveWarmth ?? 0) || 0));
      const warmthCls = warmth >= 65 ? "hot" : (warmth >= 25 ? "warm" : "");
      const scopesList = (c.entityMeta && Array.isArray(c.entityMeta.activeScopes)) ? c.entityMeta.activeScopes : [];
      const extraScopeChips = scopesList
        .filter(sc => sc && sc !== "GENERAL" && sc !== "WOV_CASTING")
        .map(sc => `<span class="scope-chip">${escapeHtml(String(sc).replace(/_/g, " "))}</span>`)
        .join("");
      const locChip = (c.entityMeta && c.entityMeta.locationTag)
        ? `<span class="scope-chip">📍 ${escapeHtml(c.entityMeta.locationTag)}</span>`
        : "";

      const restrictedBadge = (c.entityMeta && String(c.entityMeta.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED")
        ? `<span class="mandate-chip restricted">🔒 RESTRICTED</span>`
        : "";
      const mandateTagBadges = (c.entityMeta && Array.isArray(c.entityMeta.engagementTags))
        ? c.entityMeta.engagementTags.map(tg => tg ? `<span class="mandate-chip">🏷️ ${escapeHtml(tg)}</span>` : "").join("")
        : "";

      html += `
        <div class="pipeline-card" data-scout-id="${safeIdAttr}">
          <div class="pipeline-header">
            <div>
              <h3 class="pipeline-name">${escapeHtml(c.fullName)}<span class="domain-chip${isCasting ? " casting" : ""}">${escapeHtml(domainStr.replace(/_/g, " "))}${isCasting ? " · 🎭 Casting" : ""}</span></h3>
              <div class="pipeline-meta">
                ${c.primaryHandle ? escapeHtml(c.primaryHandle) + ' · ' : ''}
                ${c.contactEmail ? escapeHtml(c.contactEmail) : 'No email recorded'}
              </div>
              ${(extraScopeChips || locChip || restrictedBadge || mandateTagBadges) ? `<div class="scope-row">${restrictedBadge}${mandateTagBadges}${extraScopeChips}${locChip}</div>` : ""}
            </div>
            <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 4px; justify-content: flex-end;">
              <span class="badge ${badgeClass}">${badgeLabel}</span>
              <span class="warmth-badge${warmthCls ? (" " + warmthCls) : ""}">🔥 ${warmth}%</span>
            </div>
          </div>
          <div class="pipeline-dossier">${escapeHtml(c.livingDossier || c.reconDossier || c.encounterContext || "No dossier recorded.")}</div>

          <div class="pipeline-actions">
            <button class="btn-pill push" id="openBtn_${domId}" data-scout-id="${safeIdAttr}" onclick="openProfileFromPipeline(this.dataset.scoutId)">📂 Open Workspace</button>
            ${c.draftWhatsapp ? `<a class="btn-pill wa" href="https://api.whatsapp.com/send?text=${waText}" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>` : ''}
            ${isCasting ? `<button class="btn-pill" data-scout-id="${safeIdAttr}" onclick="copyCandidateLink(this.dataset.scoutId)">🔗 Copy Audition Link</button>` : ''}
            ${isPromoted
              ? `<button class="btn-pill" id="promoteBtn_${domId}" disabled>✅ Promoted</button>`
              : `<button class="btn-pill${isCasting ? " push" : ""}" id="promoteBtn_${domId}" data-scout-id="${safeIdAttr}" onclick="promoteCandidateById(this.dataset.scoutId)" title="${isCasting ? "Push Casting Lead to Core Audition Desk" : "Optional: Promote to Core Studio Audition Desk"}">⚡ Push to Audition Desk</button>`}
            <button class="btn-pill push" id="ownerLinkBtn_${domId}" data-scout-id="${safeIdAttr}" style="${/^https?:\/\//i.test(String(c.screenerOwnerUrl || "")) ? "" : "display:none;"}" onclick="copyOwnerScreenerById(this.dataset.scoutId)" title="Private Owner Link (includes ?cid= Owner Mode — send only to this candidate)">🔗 Owner Screener</button>
            <button type="button" class="btn-pill" id="mergeBtn_${domId}" data-scout-id="${safeIdAttr}" onclick="openMergeModal(this.dataset.scoutId)">🔀 Merge</button>
            <button class="btn-pill danger${isArmed ? " armed" : ""}" id="delBtn_${domId}" data-scout-id="${safeIdAttr}" onclick="handleDoubleTapDelete(this.dataset.scoutId)">${isArmed ? "⚠️ Confirm Wipe (4s)" : "🗑️ Wipe"}</button>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  async function openProfileFromPipeline(scoutId) {
    const c = findCandidateByScoutId(scoutId);
    const targetSid = String((c && c.scoutId) || scoutId || "").trim();
    if (!targetSid || targetSid.indexOf("SCT_") !== 0) return;

    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl) {
      openSettings();
      return;
    }

    const domId = safeDomId(targetSid);
    const btn = document.getElementById(`openBtn_${domId}`);
    if (btn) {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.innerText = "⏳ Opening...";
    }

    try {
      const res = await postScoutApi({ action: "getScoutProfile", scoutId: targetSid });
      if (!res || !res.ok) throw new Error(res?.error || "Failed to load profile.");

      if (c) {
        if (res.screenerOwnerUrl) {
          c.screenerOwnerUrl = res.screenerOwnerUrl;
          if (/^https?:\/\//i.test(String(res.screenerOwnerUrl))) {
            const cardOwnerBtn = document.getElementById(`ownerLinkBtn_${domId}`);
            if (cardOwnerBtn) cardOwnerBtn.style.display = "inline-flex";
          }
        }
        if (res.engagementStage) c.engagementStage = res.engagementStage;
      }

      switchView("intake");
      renderCandidateProfile(res, { preservePipelineCache: true, fromPipeline: true });
    } catch (err) {
      alert("⚠️ Could not open profile workspace: " + err.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = "📂 Open Workspace";
      }
    }
  }

function clearOpenWorkspaceIfMatches_(deletedScoutId) {
    const cleanDel = String(deletedScoutId || "").trim();
    if (!cleanDel) return;
    const openId = String(window.currentScoutId || (typeof currentScoutId !== "undefined" ? currentScoutId : "") || "").trim();
    if (openId !== cleanDel) return;
    if (typeof resetAllWipeArmTimers_ === "function") resetAllWipeArmTimers_();
    window.currentScoutId = "";
    if (typeof currentScoutId !== "undefined") currentScoutId = "";
    window._activeChatScoutId = "";
    window._activeChatHistory = [];
    window._currentProfileDomain = "GENERAL";
    window._currentProfileMeta = {};
    window._activeWorkspaceTab = "intel";

    const rv = document.getElementById("resultsView");
    if (rv) rv.style.display = "none";
    const chatMsgEl = document.getElementById("chatMessages");
    if (chatMsgEl) chatMsgEl.innerHTML = "";
    const chatFollowEl = document.getElementById("chatFollowUps");
    if (chatFollowEl) chatFollowEl.innerHTML = "";
  const briefBox = document.getElementById("preMeetingBriefBox");
    if (briefBox) briefBox.style.display = "none";
    const briefContent = document.getElementById("preMeetingBriefContent");
    if (briefContent) briefContent.innerHTML = "";
    window._currentWarmthReason = "";
    window._currentTrajectory = "";
    window._currentFollowThroughStats = null;
    window._currentNetworkOverlaps = [];
    window._currentMandateScope = "SHARED_NETWORK";
    window._currentEngagementTags = [];    
    const overlapBox = document.getElementById("resNetworkOverlapBox");
    if (overlapBox) overlapBox.style.display = "none";
    const watchBar = document.getElementById("resWatchBar");
    if (watchBar) watchBar.style.display = "none";
    const objBox = document.getElementById("resObjectiveBox");
    if (objBox) { objBox.innerText = ""; objBox.style.display = "none"; }
    if (typeof toggleFeedbackWhyBox === "function") toggleFeedbackWhyBox(false);
    if (typeof renderFeedbackUi_ === "function") renderFeedbackUi_({});
 const driveNoticeBox = document.getElementById("resDriveNoticeBox");
  if (driveNoticeBox) {
    driveNoticeBox.innerText = "";
    driveNoticeBox.style.display = "none";
  } 
const adPortalBtn = document.getElementById("btnOpenAdPortal");
  if (adPortalBtn) {
    adPortalBtn.href = "#";
    adPortalBtn.style.display = "none";
  }    
const deltaBox = document.getElementById("resLatestDeltaBox");
  if (deltaBox) deltaBox.style.display = "none";
  const deltaMeta = document.getElementById("resLatestDeltaMeta");
  if (deltaMeta) deltaMeta.innerText = "";
  const deltaText = document.getElementById("resLatestDeltaText");
  if (deltaText) deltaText.innerText = "";
}
  function resetAllWipeArmTimers_() {
    if (typeof deleteArmTimers === "object" && deleteArmTimers) {
      Object.keys(deleteArmTimers).forEach(k => {
        clearTimeout(deleteArmTimers[k]);
        delete deleteArmTimers[k];
      });
    }
    const wsBtn = document.getElementById("btnWipeWorkspace");
    if (wsBtn) {
      wsBtn.disabled = false;
      wsBtn.classList.remove("armed");
      wsBtn.innerText = "🗑️ Wipe";
    }
    document.querySelectorAll(".btn-pill.danger.armed").forEach(el => {
      el.disabled = false;
      el.classList.remove("armed");
      el.innerText = "🗑️ Wipe";
    });
  }

  async function handleDoubleTapDelete(scoutId, btnEl) {
    const cleanId = String(scoutId || "").trim();
    if (!cleanId || cleanId.indexOf("SCT_") !== 0) return;

    const candidate = (typeof findCandidateByScoutId === "function") ? findCandidateByScoutId(cleanId) : null;
    const domId = safeDomId(cleanId);
    const isWsBtn = Boolean(btnEl && btnEl.id === "btnWipeWorkspace");
    const btn = btnEl || document.getElementById(`delBtn_${domId}`);
    if (!btn) return;

    const armKey = isWsBtn ? ("WS_" + cleanId) : cleanId;
    const targetName = (candidate && candidate.fullName)
      || (String(window.currentScoutId || "").trim() === cleanId ? (document.getElementById("resName")?.innerText || "").trim() : "")
      || cleanId;

    // STEP 1: First Tap -> ARM the button for 4 seconds
    if (!deleteArmTimers[armKey]) {
      btn.classList.add("armed");
      btn.innerText = "⚠️ Confirm Wipe (4s)";

      deleteArmTimers[armKey] = setTimeout(() => {
        const liveBtn = isWsBtn ? document.getElementById("btnWipeWorkspace") : document.getElementById(`delBtn_${domId}`);
        if (liveBtn) {
          liveBtn.disabled = false;
          liveBtn.classList.remove("armed");
          liveBtn.innerText = "🗑️ Wipe";
        }
        delete deleteArmTimers[armKey];
      }, 4000);
      return;
    }

    // STEP 2: Second Tap within 4 seconds -> EXECUTE PERMANENT WIPE
    clearTimeout(deleteArmTimers[armKey]);
    delete deleteArmTimers[armKey];

    btn.disabled = true;
    btn.innerText = "Wiping...";

    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl) {
      alert("Scout Web App URL is missing. Please check Settings.");
      btn.disabled = false;
      btn.classList.remove("armed");
      btn.innerText = "🗑️ Wipe";
      return;
    }

    try {
      const data = await postScoutApi({
        action: "deleteScoutRecord",
        scoutId: cleanId
      });

      if (data && data.ok === true) {
        const removeIdx = Array.isArray(cachedCandidates) ? cachedCandidates.findIndex(item => item && item.scoutId === cleanId) : -1;
        if (removeIdx !== -1) {
          cachedCandidates.splice(removeIdx, 1);
          pipelineNextOffset = Math.max(0, pipelineNextOffset - 1);
        }
        pipelineTotalCount = Math.max(0, pipelineTotalCount - 1);
        applyPipelineFilters();

        if (window._armedSessionScoutId === cleanId) {
          postScoutApi({ action: "armScoutSession", disarm: true })
            .then(() => { if (typeof renderArmedI8Banner_ === "function") renderArmedI8Banner_(null); })
            .catch(() => {});
        }
        if (typeof cachedActionQueue === "object" && cachedActionQueue) {
          if (Array.isArray(cachedActionQueue.openCommitments)) {
            cachedActionQueue.openCommitments = cachedActionQueue.openCommitments.filter(c => c && c.scoutId !== cleanId);
          }
          if (Array.isArray(cachedActionQueue.followUpNudges)) {
            cachedActionQueue.followUpNudges = cachedActionQueue.followUpNudges.filter(n => n && n.scoutId !== cleanId);
          }
         if (Array.isArray(cachedActionQueue.verificationAlerts)) {
            cachedActionQueue.verificationAlerts = cachedActionQueue.verificationAlerts.filter(a => a && a.scoutId !== cleanId);
          }   
          if (typeof renderActionQueue_ === "function") renderActionQueue_();
        }
        if (window._actionsLoadedOnce && typeof fetchActionQueue === "function") fetchActionQueue(true);

        clearOpenWorkspaceIfMatches_(cleanId);
        btn.disabled = false;
        btn.classList.remove("armed");
        btn.innerText = "🗑️ Wipe";
        showToast(`Permanently wiped ${targetName} and vault media.`);
      } else {
        throw new Error((data && data.error) || "Server rejected deletion request.");
      }
    } catch (err) {
      alert("⚠️ Wipe failed: " + err.message);
      btn.disabled = false;
      btn.classList.remove("armed");
      btn.innerText = "🗑️ Wipe";
    }
  }
function openMergeModal(primaryScoutId) {
  const primary = findCandidateByScoutId(primaryScoutId);
  if (!primary) return;

  window._mergePrimaryScoutId = primary.scoutId;
  const nameEl = document.getElementById("mergePrimaryName");
  const idEl = document.getElementById("mergePrimaryId");
  const selectEl = document.getElementById("mergeDuplicateSelect");
  const manualEl = document.getElementById("mergeManualId");
  const confirmBtn = document.getElementById("btnConfirmMerge");

  if (nameEl) nameEl.innerText = primary.fullName || "Unknown Contact";
  if (idEl) idEl.innerText = `[${primary.scoutId}]`;
  if (manualEl) manualEl.value = "";
  const msIn = document.getElementById("mergeSearchInput");
  if (msIn) msIn.value = "";
  const msRes = document.getElementById("mergeSearchResults");
  if (msRes) msRes.innerHTML = "";
  if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.innerText = "🔗 Confirm Merge"; }

  if (selectEl) {
    const eligible = (Array.isArray(cachedCandidates) ? cachedCandidates : []).filter(c => {
      if (!c || !c.scoutId || c.scoutId === primary.scoutId) return false;
      const st = String(c.engagementStage || c.nurtureStatus || "").trim().toUpperCase();
      return st !== "PROMOTED";
    });
    selectEl.innerHTML = "";
    if (!eligible.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.innerText = "— No loaded non-PROMOTED duplicates —";
      selectEl.appendChild(opt);
    } else {
      const defOpt = document.createElement("option");
      defOpt.value = "";
      defOpt.innerText = "— Choose duplicate record to merge —";
      selectEl.appendChild(defOpt);
      eligible.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c.scoutId;
        opt.innerText = `${c.fullName || "Unknown"} (${c.primaryHandle || c.contactEmail || c.scoutId}) [${c.scoutId}]`;
        selectEl.appendChild(opt);
      });
    }
  }

  const modal = document.getElementById("mergeModal");
  if (modal) modal.style.display = "flex";
}

function closeMergeModal() {
  const modal = document.getElementById("mergeModal");
  if (modal) modal.style.display = "none";
  window._mergePrimaryScoutId = "";
}
function pickMergeDuplicateTarget_(scoutId) {
  const cleanId = String(scoutId || "").trim();
  const manualEl = document.getElementById("mergeManualId");
  const selEl = document.getElementById("mergeDuplicateSelect");
  const msIn = document.getElementById("mergeSearchInput");
  const resEl = document.getElementById("mergeSearchResults");
  if (manualEl) manualEl.value = cleanId;
  if (selEl) selEl.value = "";
  if (msIn) msIn.value = cleanId;
  if (resEl) resEl.innerHTML = "";
}

function searchMergeDuplicateTargets_(rawQuery) {
  const query = String(rawQuery || "").trim().toLowerCase();
  const resEl = document.getElementById("mergeSearchResults");
  if (!resEl) return;

  clearTimeout(window._mergeSearchTimer);
  const myTok = (window._mergeSearchToken = (window._mergeSearchToken || 0) + 1);
  if (query.length < 2) {
    resEl.innerHTML = "";
    return;
  }

  const primaryId = String(window._mergePrimaryScoutId || "").trim();
  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const isKnownPromoted = sid => {
    const c = (typeof findCandidateByScoutId === "function") ? findCandidateByScoutId(sid) : null;
    return Boolean(c && String(c.engagementStage || c.nurtureStatus || "").trim().toUpperCase() === "PROMOTED");
  };

  let localHits = [];
  if (Array.isArray(cachedCandidates)) {
    localHits = cachedCandidates.filter(c => {
      if (!c || !c.scoutId || c.scoutId === primaryId || isKnownPromoted(c.scoutId)) return false;
      const meta = c.entityMeta || {};
      const aliasHit = Array.isArray(meta.secondaryNames) && meta.secondaryNames.some(sn => String(sn || "").toLowerCase().includes(query));
      return (c.fullName && c.fullName.toLowerCase().includes(query)) ||
             (c.primaryHandle && c.primaryHandle.toLowerCase().includes(query)) ||
             (c.contactEmail && c.contactEmail.toLowerCase().includes(query)) ||
             aliasHit ||
             c.scoutId.toLowerCase().includes(query);
    }).slice(0, 5);
  }

  const renderHits = hits => {
    if (!hits.length) {
      resEl.innerHTML = `<span style="font-size:0.74rem;color:var(--text-muted);">No matching non-promoted records found.</span>`;
      return;
    }
    resEl.innerHTML = hits.map(m => {
      const mSid = safeEscape(m.scoutId);
      const mName = safeEscape(m.fullName || "Contact");
      const mMeta = safeEscape(m.primaryHandle || m.contactEmail || m.scoutId);
      return `<button type="button" class="btn-pill" data-scout-id="${mSid}" onclick="pickMergeDuplicateTarget_(this.dataset.scoutId)">🔗 ${mName} (${mMeta}) [${mSid}]</button>`;
    }).join("");
  };

  if (localHits.length) renderHits(localHits);
  else resEl.innerHTML = `<span style="font-size:0.74rem;color:var(--text-muted);">Searching cloud...</span>`;

  window._mergeSearchTimer = setTimeout(async () => {
    if (myTok !== window._mergeSearchToken) return;
    try {
      const res = await postScoutApi({ action: "searchScoutProfiles", query: query });
      if (myTok !== window._mergeSearchToken) return;
      if (res && res.ok && Array.isArray(res.matches)) {
        const seen = new Set(localHits.map(x => x.scoutId));
        const cloudHits = res.matches.filter(m => m && m.scoutId && m.scoutId !== primaryId && !isKnownPromoted(m.scoutId) && !seen.has(m.scoutId));
        renderHits(localHits.concat(cloudHits).slice(0, 6));
      } else if (!localHits.length) {
        renderHits([]);
      }
    } catch (e) {
      if (myTok === window._mergeSearchToken && !localHits.length) renderHits([]);
    }
  }, 280);
}

async function executeProfileMerge() {
  const btn = document.getElementById("btnConfirmMerge");
  if (!btn || btn.disabled) return;

  const primaryId = String(window._mergePrimaryScoutId || "").trim();
  const manualId = String(document.getElementById("mergeManualId")?.value || "").trim();
  const selectedId = String(document.getElementById("mergeDuplicateSelect")?.value || "").trim();
  const duplicateId = manualId || selectedId;

  if (!primaryId || primaryId.indexOf("SCT_") !== 0) {
    alert("Missing primary Scout ID.");
    return;
  }
  if (!duplicateId || duplicateId.indexOf("SCT_") !== 0) {
    alert("Please select a duplicate profile or enter a valid SCT_* Scout ID.");
    return;
  }
  if (duplicateId === primaryId) {
    alert("Cannot merge a profile into itself.");
    return;
  }

  const primaryCand = findCandidateByScoutId(primaryId);
  const dupCand = findCandidateByScoutId(duplicateId);
  const primaryLabel = primaryCand ? (primaryCand.fullName || primaryId) : primaryId;
  const dupLabel = dupCand ? `${dupCand.fullName || "Unknown"} (${duplicateId})` : duplicateId;

  if (!confirm(`Merge ${dupLabel} into ${primaryLabel}?\n\nChronicles, vectors, probes, images, and Drive files will move into ${primaryLabel}, and ${duplicateId} will be deleted.`)) {
    return;
  }

  btn.disabled = true;
  btn.innerText = "⏳ Merging...";

  try {
    const res = await postScoutApi({
      action: "mergeScoutRecords",
      primaryScoutId: primaryId,
      duplicateScoutId: duplicateId
    });
    if (!res || !res.ok) {
      throw new Error((res && res.error) || "Merge failed.");
    }

    if (Array.isArray(cachedCandidates)) {
      const dupIdx = cachedCandidates.findIndex(c => c && c.scoutId === duplicateId);
      if (dupIdx !== -1) {
        cachedCandidates.splice(dupIdx, 1);
        pipelineNextOffset = Math.max(0, pipelineNextOffset - 1);
      }
      pipelineTotalCount = Math.max(0, pipelineTotalCount - 1);

      const prof = (res.profile && res.profile.ok) ? res.profile : null;
      if (prof && typeof syncCandidateCacheFromProfileRes_ === "function") {
        syncCandidateCacheFromProfileRes_(prof);
      }

      if (typeof applyPipelineFilters === "function") {
        applyPipelineFilters();
      }
    }

    if (window._armedSessionScoutId === duplicateId) {
      postScoutApi({ action: "armScoutSession", disarm: true })
        .then(() => { if (typeof renderArmedI8Banner_ === "function") renderArmedI8Banner_(null); })
        .catch(() => {});
    }
    if (typeof clearOpenWorkspaceIfMatches_ === "function") {
      clearOpenWorkspaceIfMatches_(duplicateId);
    }
    window._actionsLoadedOnce = false;
    const openWsId = String(window.currentScoutId || (typeof currentScoutId !== "undefined" ? currentScoutId : "") || "").trim();
    const mergedProf = (res.profile && res.profile.ok) ? res.profile : null;
    if (openWsId === primaryId && mergedProf && typeof renderCandidateProfile === "function") {
      const backBtnM = document.getElementById("btnBackToPipeline");
      renderCandidateProfile(mergedProf, {
        preservePipelineCache: true,
        fromPipeline: Boolean(backBtnM && backBtnM.style.display !== "none"),
        skipScroll: true
      });
    }
    closeMergeModal();
    if (typeof showToast === "function") {
      showToast(`🔗 Merged into ${primaryLabel} (${res.movedFilesCount || 0} Drive file(s) moved).`);
    }
  } catch (err) {
    alert("⚠️ Merge notice: " + (err && err.message ? err.message : err));
  } finally {
    btn.disabled = false;
    btn.innerText = "🔗 Confirm Merge";
  }
}

function updateActionsCountBadge_() {
  const cLen = Array.isArray(cachedActionQueue.openCommitments) ? cachedActionQueue.openCommitments.length : 0;
  const nLen = Array.isArray(cachedActionQueue.followUpNudges) ? cachedActionQueue.followUpNudges.length : 0;
  const aLen = Array.isArray(cachedActionQueue.verificationAlerts) ? cachedActionQueue.verificationAlerts.length : 0;
  const rLen = Array.isArray(cachedActionQueue.queueReviewItems) ? cachedActionQueue.queueReviewItems.length : 0;
  const sLen = Array.isArray(cachedActionQueue.notifStagingItems) ? cachedActionQueue.notifStagingItems.length : 0;

  const totalEl = document.getElementById("actionsCount");
  const cEl = document.getElementById("actionsCommitCount");
  const nEl = document.getElementById("actionsNudgeCount");
  const aEl = document.getElementById("actionsAlertsCount");
  const rEl = document.getElementById("actionsReviewCount");
  const sEl = document.getElementById("actionsStagingCount");

  if (totalEl) totalEl.innerText = String(cLen + nLen + aLen + rLen + sLen);
  if (aEl) aEl.innerText = String(aLen);
  if (cEl) cEl.innerText = String(cLen);
  if (nEl) nEl.innerText = String(nLen);
  if (rEl) rEl.innerText = String(rLen);
  if (sEl) sEl.innerText = String(sLen);
}
function renderActionsMandatePills_() {
  const wrap = document.getElementById("actionsMandateControls");
  const rowEl = document.getElementById("afMandateRow");
  if (!wrap || !rowEl) return;

  const counts = {};
  let restrictedCount = 0;
  const seenKey = {};
  const collectItem = item => {
    if (!item || !item.scoutId) return;
    const isRest = String(item.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED";
    if (isRest && !seenKey["R_" + item.scoutId]) {
      seenKey["R_" + item.scoutId] = true;
      restrictedCount++;
    }
    (Array.isArray(item.engagementTags) ? item.engagementTags : []).forEach(tg => {
      if (tg) counts[tg] = (counts[tg] || 0) + 1;
    });
  };
  (Array.isArray(cachedActionQueue.openCommitments) ? cachedActionQueue.openCommitments : []).forEach(collectItem);
  (Array.isArray(cachedActionQueue.followUpNudges) ? cachedActionQueue.followUpNudges : []).forEach(collectItem);
  (Array.isArray(cachedActionQueue.verificationAlerts) ? cachedActionQueue.verificationAlerts : []).forEach(collectItem);
  const tags = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  if (tags.length === 0 && restrictedCount === 0) {
    actionsMandateFilter = "ALL";
    wrap.style.display = "none";
    return;
  }

  if (actionsMandateFilter !== "ALL" && actionsMandateFilter !== "__RESTRICTED__" && !counts[actionsMandateFilter]) {
    actionsMandateFilter = "ALL";
  }
  if (actionsMandateFilter === "__RESTRICTED__" && restrictedCount === 0) {
    actionsMandateFilter = "ALL";
  }

  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  let html = `<span class="pf-label">Mandate:</span>`;
  html += `<button type="button" class="pf-pill${actionsMandateFilter === "ALL" ? " active" : ""}" data-mandate="ALL" onclick="setActionsMandateFilter(this.dataset.mandate)">All</button>`;
  if (restrictedCount > 0) {
    html += `<button type="button" class="pf-pill${actionsMandateFilter === "__RESTRICTED__" ? " active" : ""}" data-mandate="__RESTRICTED__" onclick="setActionsMandateFilter(this.dataset.mandate)">🔒 Restricted</button>`;
  }
  tags.forEach(tg => {
    const isAct = actionsMandateFilter === tg;
    html += `<button type="button" class="pf-pill${isAct ? " active" : ""}" data-mandate="${safeEscape(tg)}" onclick="setActionsMandateFilter(this.dataset.mandate)">🏷️ ${safeEscape(tg)}</button>`;
  });
  rowEl.innerHTML = html;
  wrap.style.display = "block";
}

function setActionsMandateFilter(val) {
  actionsMandateFilter = String(val || "ALL").trim() || "ALL";
  renderActionQueue_();
}

function renderActionQueue_() {
  updateActionsCountBadge_();

  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const commitEl = document.getElementById("actionsCommitList");
  const nudgeEl = document.getElementById("actionsNudgeList");
  const revCard = document.getElementById("actionsReviewCard");
  const revEl = document.getElementById("actionsReviewList");

  renderActionsMandatePills_();
  const matchesActionMandate = it => {
    const md = actionsMandateFilter || "ALL";
    if (md === "ALL") return true;
    if (md === "__RESTRICTED__") return String(it?.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED";
    const itTags = Array.isArray(it?.engagementTags) ? it.engagementTags : [];
    return itTags.includes(md);
  };
  const commits = (Array.isArray(cachedActionQueue.openCommitments) ? cachedActionQueue.openCommitments : []).filter(matchesActionMandate);
  const nudges = (Array.isArray(cachedActionQueue.followUpNudges) ? cachedActionQueue.followUpNudges : []).filter(matchesActionMandate);
  const cCntEl = document.getElementById("actionsCommitCount");
  const nCntEl = document.getElementById("actionsNudgeCount");
  if (cCntEl) cCntEl.innerText = String(commits.length);
  if (nCntEl) nCntEl.innerText = String(nudges.length);
const alerts = (Array.isArray(cachedActionQueue.verificationAlerts) ? cachedActionQueue.verificationAlerts : []).filter(matchesActionMandate);
  const aCntEl = document.getElementById("actionsAlertsCount");
  if (aCntEl) aCntEl.innerText = String(alerts.length);
  const reviews = Array.isArray(cachedActionQueue.queueReviewItems) ? cachedActionQueue.queueReviewItems : [];
  const stgCard = document.getElementById("actionsStagingCard");
  const stgEl = document.getElementById("actionsStagingList");
  const stagings = Array.isArray(cachedActionQueue.notifStagingItems) ? cachedActionQueue.notifStagingItems : [];
  if (stgCard && stgEl) {
    if (!stagings.length) {
      stgEl.innerHTML = "";
      stgCard.style.display = "none";
    } else {
      stgEl.innerHTML = stagings.map(it => {
        const rawStgId = String(it.stagingId || "");
        const stgIdEsc = safeEscape(rawStgId);
        const stgDomId = safeDomId(rawStgId);
        const appUpper = String(it.appTag || "").toUpperCase();
        const appIcon = appUpper === "INSTAGRAM" ? "📸" : (appUpper === "TELEGRAM" ? "✈️" : (appUpper === "LINKEDIN" ? "💼" : (appUpper === "PHONE_CALL" ? "📞" : (appUpper === "CALENDAR" ? "📅" : "💬"))));
        const appLbl = safeEscape(it.appLabel || (appUpper === "INSTAGRAM" ? "Instagram DM" : (appUpper === "TELEGRAM" ? "Telegram" : (appUpper === "LINKEDIN" ? "LinkedIn" : (appUpper === "PHONE_CALL" ? "Phone Call" : (appUpper === "CALENDAR" ? "Calendar" : "WhatsApp"))))));
        const reasonStr = String(it.reason || "UNMATCHED").toUpperCase();
        const reasonCls = reasonStr === "AMBIGUOUS" ? "AMBIGUOUS" : "UNMATCHED";
        const hintParts = [];
        if (it.handleHint) hintParts.push(it.handleHint);
        if (it.phoneHint) hintParts.push(it.phoneHint);
        if (it.emailHint) hintParts.push(it.emailHint);
        const d = it.timestamp ? new Date(it.timestamp) : null;
        const timeStr = (d && !isNaN(d.getTime())) ? d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
        if (timeStr) hintParts.push(timeStr);
        const metaLine = hintParts.length ? ` · ${safeEscape(hintParts.join(" · "))}` : "";
        const warnNote = (reasonStr === "AMBIGUOUS")
          ? `<div style="font-size: 0.72rem; color: var(--amber); margin-top: 2px;">⚠️ Name matches multiple contacts — Link to exact contact or Create Lead.</div>`
          : "";
        return `
          <div class="action-row-item" data-staging-id="${stgIdEsc}">
            <div style="flex: 1; min-width: 200px;">
              <div><span class="staging-pill ${reasonCls}">${safeEscape(reasonStr)}</span>${appIcon} <strong>${safeEscape(it.senderTitle || "Unknown Sender")}</strong><span style="font-size: 0.74rem; color: var(--text-muted);"> (${appLbl}${metaLine})</span></div>
              <div style="font-size: 0.8rem; color: #cbd5e1; margin-top: 3px;">"${safeEscape(it.snippet || "")}"</div>
              ${warnNote}
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <button type="button" class="btn-pill" data-staging-id="${stgIdEsc}" onclick="toggleStagingLinkPicker_(this.dataset.stagingId)">🔗 Link</button>
              <button type="button" class="btn-pill push" data-staging-id="${stgIdEsc}" data-decision="CREATE_LEAD" onclick="resolveNotifStagingItem(this.dataset.stagingId, this.dataset.decision, this)">➕ Create Lead</button>
              <button type="button" class="btn-pill danger" data-staging-id="${stgIdEsc}" data-decision="DISMISS" onclick="resolveNotifStagingItem(this.dataset.stagingId, this.dataset.decision, this)">✕ Dismiss</button>
            </div>
            <div class="stg-link-box" id="stgLinkBox_${stgDomId}" style="display: none;">
              <input type="text" id="stgLinkInput_${stgDomId}" placeholder="Search existing contact (name, handle, email)..." autocomplete="off" data-staging-id="${stgIdEsc}" oninput="searchStagingLinkTarget_(this.dataset.stagingId, this.value)">
              <div class="stg-link-results" id="stgLinkResults_${stgDomId}"></div>
            </div>
          </div>
        `;
      }).join("");
      stgCard.style.display = "block";
    }
  }
  if (commitEl) {
    if (!commits.length) {
      commitEl.innerHTML = `<div style="color: var(--text-muted); font-size: 0.84rem;">No open commitments across active contacts.</div>`;
    } else {
      const renderCommitRow = cm => {
        const disabledAttr = !cm.eventId ? 'disabled title="Legacy commitment missing eventId"' : "";
        const sidEsc = safeEscape(cm.scoutId || "");
        const cmTags = (Array.isArray(cm.engagementTags) ? cm.engagementTags : []).map(tg => ` <span class="mandate-chip">🏷️ ${safeEscape(tg)}</span>`).join("");
        const cmRest = String(cm.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED" ? ` <span class="mandate-chip restricted">🔒</span>` : "";
        return `
          <div class="action-row-item">
            <label class="commit-item" style="flex: 1; min-width: 200px; padding: 0; border-bottom: none;">
              <input type="checkbox" data-scout-id="${sidEsc}" data-event-id="${safeEscape(cm.eventId || "")}" data-commit-idx="${Number(cm.commitIdx || 0)}" ${disabledAttr} onchange="toggleActionQueueCommitment(this)">
              <span><b>${safeEscape(cm.fullName || cm.name || "Contact")}</b>${cmRest}${cmTags} <span style="color: var(--gold);">[${safeEscape(cm.owner || "Team")}]</span>: ${safeEscape(cm.action || "")}${cm.due_hint ? ` <em style="color: var(--gold);">(${safeEscape(cm.due_hint)})</em>` : ""}</span>
            </label>
            <button type="button" class="btn-pill push" data-scout-id="${sidEsc}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true, initialTab: 'act', triggerBtn: this })">📂 Open</button>
          </div>
        `;
      };
      const isMineFn = cm => {
        const side = String((cm && cm.commitmentSide) || "").toUpperCase();
        if (side === "MINE") return true;
        if (side === "THEIRS") return false;
        return /^(claudio|me|i|team|wov)$/i.test(String((cm && cm.owner) || "Team").trim());
      };
      const myCommits = commits.filter(isMineFn);
      const theirCommits = commits.filter(cm => !isMineFn(cm));
      const cSections = [];
      if (myCommits.length) {
        cSections.push(`<div class="commit-group-title">📌 My Promises (${myCommits.length})</div>${myCommits.map(renderCommitRow).join("")}`);
      }
      if (theirCommits.length) {
        cSections.push(`<div class="commit-group-title">🤝 Owed By Contact (${theirCommits.length})</div>${theirCommits.map(renderCommitRow).join("")}`);
      }
      commitEl.innerHTML = cSections.join("");
    }
  }

  if (nudgeEl) {
    if (!nudges.length) {
      nudgeEl.innerHTML = `<div style="color: var(--text-muted); font-size: 0.84rem;">No replies or cooling contacts needing attention right now.</div>`;
    } else {
      nudgeEl.innerHTML = nudges.map(nd => {
        const sidEsc = safeEscape(nd.scoutId || "");
        const nType = String(nd.nudgeType || "COOLING_14D");
        const safeTypeCls = (nType === "NEEDS_REPLY" || nType === "AWAITING_REPLY_5D" || nType === "ACTIVATE_72H") ? nType : "COOLING_14D";
        const nLabel = nType === "NEEDS_REPLY" ? "NEEDS REPLY" : (nType === "AWAITING_REPLY_5D" ? "AWAITING REPLY" : (nType === "ACTIVATE_72H" ? "ACTIVATE 72H" : "COOLING"));
        const isAlreadyActive = String(nd.watchState || "").toUpperCase() === "ACTIVE_WATCH";
        return `
          <div class="action-row-item">
            <div style="flex: 1; min-width: 200px;">
              <div><span class="nudge-pill ${safeTypeCls}">${nLabel}</span><strong>${safeEscape(nd.fullName || nd.name || "Contact")}</strong>${String(nd.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED" ? ` <span class="mandate-chip restricted">🔒</span>` : ""}${(Array.isArray(nd.engagementTags) ? nd.engagementTags : []).map(tg => ` <span class="mandate-chip">🏷️ ${safeEscape(tg)}</span>`).join("")} <span class="domain-chip">${safeEscape(String(nd.primaryDomain || "GENERAL").replace(/_/g, " "))}</span>${nd.liveWarmth != null ? ` <span class="scope-chip">🔥 ${Number(nd.liveWarmth)}%</span>` : ""}${nd.preferredChannel ? ` <span class="scope-chip">📡 ${safeEscape(nd.preferredChannel)}</span>` : ""}</div>
              <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 3px;">${safeEscape(nd.summary || "")}${nd.warmthReason ? ` · ${safeEscape(nd.warmthReason)}` : ""}</div>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              ${!isAlreadyActive ? `<button type="button" class="btn-pill push" data-scout-id="${sidEsc}" onclick="setNudgeWatchState(this.dataset.scoutId, 'ACTIVE_WATCH', this)" title="Boost to Active Watch">⚡</button>` : ""}
              <button type="button" class="btn-pill" data-scout-id="${sidEsc}" onclick="snoozeActionNudge(this.dataset.scoutId, this, 7)">💤 7d</button>
              <button type="button" class="btn-pill" data-scout-id="${sidEsc}" onclick="snoozeActionNudge(this.dataset.scoutId, this, 30)">💤 30d</button>
              <button type="button" class="btn-pill danger" data-scout-id="${sidEsc}" onclick="setNudgeWatchState(this.dataset.scoutId, 'MUTED', this)" title="Mute permanently">🔇</button>
              <button type="button" class="btn-pill push" data-scout-id="${sidEsc}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true, initialTab: 'act', triggerBtn: this })">📂 Open</button>
            </div>
          </div>
        `;
      }).join("");
    }
  }
const alertsCard = document.getElementById("actionsAlertsCard");
  const alertsEl = document.getElementById("actionsAlertsList");
  if (alertsCard && alertsEl) {
    if (!alerts.length) {
      alertsEl.innerHTML = "";
      alertsCard.style.display = "none";
    } else {
      alertsEl.innerHTML = alerts.map(al => {
        const sidEsc = safeEscape(al.scoutId || "");
        const alKind = String(al.alertKind || "DRIFT").toUpperCase();
        const stCls = (alKind === "CONTRADICTION") ? "CONTRADICTION" : "UNVERIFIED";
        const alRest = String(al.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED" ? ` <span class="mandate-chip restricted">🔒</span>` : "";
        const alTags = (Array.isArray(al.engagementTags) ? al.engagementTags : []).map(tg => ` <span class="mandate-chip">🏷️ ${safeEscape(tg)}</span>`).join("");
        return `
          <div class="action-row-item">
            <div style="flex: 1; min-width: 200px;">
              <div><span class="claim-status ${stCls}">${safeEscape(alKind)}</span><strong>${safeEscape(al.fullName || "Contact")}</strong>${alRest}${alTags} <span class="domain-chip">${safeEscape(String(al.primaryDomain || "GENERAL").replace(/_/g, " "))}</span></div>
              <div style="font-size: 0.8rem; color: #e2e8f0; margin-top: 3px;">${safeEscape(al.claim || "")}${al.note ? ` <span style="color: var(--text-muted);">— ${safeEscape(al.note)}</span>` : ""}</div>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <button type="button" class="btn-pill" data-scout-id="${sidEsc}" data-claim-key="${safeEscape(String(al.claim || "").trim().toLowerCase().slice(0, 90))}" onclick="resolveActionAlert(this.dataset.scoutId, this.dataset.claimKey, 'CORROBORATED', this)" title="Mark verified / resolved">✓ Verified</button>
              <button type="button" class="btn-pill danger" data-scout-id="${sidEsc}" data-claim-key="${safeEscape(String(al.claim || "").trim().toLowerCase().slice(0, 90))}" onclick="resolveActionAlert(this.dataset.scoutId, this.dataset.claimKey, 'DISMISSED', this)" title="Dismiss false alarm">✕ Dismiss</button>
              <button type="button" class="btn-pill push" data-scout-id="${sidEsc}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true, initialTab: 'intel', triggerBtn: this })">📂 Inspect Intel</button>
            </div>
          </div>
        `;
      }).join("");
      alertsCard.style.display = "block";
    }
  }
  if (revCard && revEl) {
    const validReviews = reviews.filter(it => it && /^https?:\/\//i.test(String(it.url || "").trim()));
    if (!validReviews.length) {
      revEl.innerHTML = "";
      revCard.style.display = "none";
    } else {
      revEl.innerHTML = validReviews.map(it => `
        <div class="action-row-item">
          <div style="font-size: 0.82rem;">📄 <strong>${safeEscape(it.name || "Audio File")}</strong></div>
          <a class="btn-pill push" href="${safeEscape(String(it.url).trim())}" target="_blank" rel="noopener noreferrer">🔗 Open in Drive</a>
        </div>
      `).join("");
      revCard.style.display = "block";
    }
  }
}
async function resolveActionAlert(scoutId, claimKey, nextStatus, btnEl) {
  const reqScoutId = String(scoutId || "").trim();
  const cleanKey = String(claimKey || "").trim().toLowerCase().slice(0, 90);
  const statusUp = String(nextStatus || "").trim().toUpperCase();
  if (!reqScoutId || reqScoutId.indexOf("SCT_") !== 0 || !cleanKey || (statusUp !== "CORROBORATED" && statusUp !== "DISMISSED")) return;
  if (btnEl && btnEl.disabled) return;

  const rowEl = btnEl ? btnEl.closest(".action-row-item") : null;
  const rowBtns = rowEl ? Array.from(rowEl.querySelectorAll("button")) : (btnEl ? [btnEl] : []);
  const origText = btnEl ? btnEl.innerText : "";

  rowBtns.forEach(b => { b.disabled = true; });
  if (btnEl) btnEl.innerText = "⏳...";

  try {
    const res = await postScoutApi({
      action: "resolveVerificationAlert",
      scoutId: reqScoutId,
      claimKey: cleanKey,
      status: statusUp
    });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to update alert.");

    cachedActionQueue.verificationAlerts = (cachedActionQueue.verificationAlerts || []).filter(al => {
      if (!al || al.scoutId !== reqScoutId) return true;
      const alKey = String(al.claim || "").trim().toLowerCase().slice(0, 90);
      return alKey !== cleanKey;
    });
    if (typeof cachedNetworkPulse !== "undefined") {
      cachedNetworkPulse = null;
      cachedPulseMandate = "";
    }
    if (res.entityMeta) {
      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      if (window.currentScoutId === reqScoutId) {
        window._currentProfileMeta = res.entityMeta;
      }
    }
    renderActionQueue_();
    if (typeof showToast === "function") {
      showToast(statusUp === "CORROBORATED" ? "✓ Marked verified & cleared from alerts." : "✕ Alert dismissed.");
    }
  } catch (err) {
    alert("⚠️ Alert update notice: " + (err && err.message ? err.message : err));
    rowBtns.forEach(b => { b.disabled = false; });
    if (btnEl) btnEl.innerText = origText;
  }
}

async function fetchActionQueue(forceRefresh = false) {
  const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
  if (!webAppUrl || isFetchingActions) return false;
  if (!forceRefresh && window._actionsLoadedOnce) {
    renderActionQueue_();
    return true;
  }

  const refreshBtn = document.getElementById("btnRefreshActions");
  if (refreshBtn) { refreshBtn.disabled = true; refreshBtn.innerText = "⏳ Refreshing..."; }

  isFetchingActions = true;
  try {
    const res = await postScoutApi({ action: "listActionQueue", bypassQueueCache: Boolean(forceRefresh) });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to load actions.");

    cachedActionQueue = {
      openCommitments: Array.isArray(res.openCommitments) ? res.openCommitments : [],
      followUpNudges: Array.isArray(res.followUpNudges) ? res.followUpNudges : [],
      verificationAlerts: Array.isArray(res.verificationAlerts) ? res.verificationAlerts : [],
      queueReviewItems: Array.isArray(res.queueReviewItems) ? res.queueReviewItems : [],
      notifStagingItems: Array.isArray(res.notifStagingItems) ? res.notifStagingItems : []
    };
    window._actionsLoadedOnce = true;
    renderActionQueue_();
    return true;
  } catch (err) {
    const commitEl = document.getElementById("actionsCommitList");
    if (commitEl && !window._actionsLoadedOnce) {
      commitEl.innerHTML = `<div style="color: var(--red); font-size: 0.84rem;">Error loading actions: ${escapeHtml(err && err.message ? err.message : err)}</div>`;
    }
    return false;
  } finally {
    isFetchingActions = false;
    if (refreshBtn) { refreshBtn.disabled = false; refreshBtn.innerText = "🔄 Refresh"; }
  }
}

function syncActionQueueAfterCommitment_(scoutId, eventId, commitIdx, newStatus) {
  if (!window._actionsLoadedOnce || !Array.isArray(cachedActionQueue.openCommitments)) return;
  if (String(newStatus).toUpperCase() === "DONE") {
    cachedActionQueue.openCommitments = cachedActionQueue.openCommitments.filter(c => !(c && c.scoutId === scoutId && c.eventId === eventId && Number(c.commitIdx) === Number(commitIdx)));
    renderActionQueue_();
  } else {
    fetchActionQueue(true);
  }
}

async function toggleActionQueueCommitment(checkboxEl) {
  if (!checkboxEl || checkboxEl.disabled) return;
  const reqScoutId = String(checkboxEl.dataset.scoutId || "").trim();
  const eventId = String(checkboxEl.dataset.eventId || "").trim();
  const commitIdx = Number(checkboxEl.dataset.commitIdx);
  if (!reqScoutId || !eventId || isNaN(commitIdx) || commitIdx < 0) return;

  const nextDone = Boolean(checkboxEl.checked);
  const nextStatus = nextDone ? "DONE" : "OPEN";
  const rowEl = checkboxEl.closest(".action-row-item");
  const prevSnapshot = cachedActionQueue.openCommitments.slice();

  checkboxEl.disabled = true;
  if (rowEl) rowEl.style.opacity = "0.55";

  try {
    const res = await postScoutApi({
      action: "updateCommitmentStatus",
      scoutId: reqScoutId,
      eventId: eventId,
      commitIdx: commitIdx,
      status: nextStatus
    });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to update commitment.");

    if (nextStatus === "DONE") {
      cachedActionQueue.openCommitments = cachedActionQueue.openCommitments.filter(c => !(c && c.scoutId === reqScoutId && c.eventId === eventId && Number(c.commitIdx) === commitIdx));
    }
    renderActionQueue_();

    if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
    if (window.currentScoutId === reqScoutId) {
      if (res.entityMeta) window._currentProfileMeta = res.entityMeta;
      if (Array.isArray(res.chronicle)) {
        renderChronicleList_(res.chronicle);
        renderPhase4Insights_({ scoutId: reqScoutId, chronicle: res.chronicle, entityMeta: res.entityMeta });
      }
      updateWorkspaceTabBadges_({ chronicle: res.chronicle, entityMeta: res.entityMeta });
    }
    if (typeof showToast === "function") showToast("✅ Commitment marked Done!");
  } catch (err) {
    cachedActionQueue.openCommitments = prevSnapshot;
    checkboxEl.checked = !nextDone;
    if (rowEl) rowEl.style.opacity = "1";
    updateActionsCountBadge_();
    alert("⚠️ Commitment notice: " + (err && err.message ? err.message : err));
  } finally {
    checkboxEl.disabled = false;
  }
}

async function snoozeActionNudge(scoutId, btnEl, daysOpt) {
  const reqScoutId = String(scoutId || "").trim();
  if (!reqScoutId || (btnEl && btnEl.disabled)) return;
  const days = (Number(daysOpt) > 0) ? Math.min(Math.floor(Number(daysOpt)), 90) : 7;

  const origText = btnEl ? btnEl.innerText : `💤 ${days}d`;
  if (btnEl) { btnEl.disabled = true; btnEl.innerText = "⏳..."; }

  try {
    const res = await postScoutApi({ action: "snoozeScoutAction", scoutId: reqScoutId, days: days });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to snooze.");

    cachedActionQueue.followUpNudges = (cachedActionQueue.followUpNudges || []).filter(n => n && n.scoutId !== reqScoutId);
    renderActionQueue_();

    if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
    if (window.currentScoutId === reqScoutId && res.entityMeta) {
      window._currentProfileMeta = res.entityMeta;
      if (typeof renderWorkspaceWatchUi_ === "function") renderWorkspaceWatchUi_({ entityMeta: res.entityMeta });
    }
    if (typeof showToast === "function") showToast(`💤 Snoozed for ${days} days.`);
  } catch (err) {
    alert("⚠️ Snooze notice: " + (err && err.message ? err.message : err));
    if (btnEl) { btnEl.disabled = false; btnEl.innerText = origText; }
  }
}

async function setNudgeWatchState(scoutId, nextState, btnEl) {
  const reqScoutId = String(scoutId || "").trim();
  if (!reqScoutId || (btnEl && btnEl.disabled)) return;

  const origText = btnEl ? btnEl.innerText : "";
  if (btnEl) { btnEl.disabled = true; btnEl.innerText = "⏳"; }
  try {
    const res = await postScoutApi({ action: "setWatchState", scoutId: reqScoutId, watchState: nextState });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to update watch state.");

    if (nextState === "MUTED") {
      cachedActionQueue.followUpNudges = (cachedActionQueue.followUpNudges || []).filter(n => n && n.scoutId !== reqScoutId);
    } else if (Array.isArray(cachedActionQueue.followUpNudges)) {
      cachedActionQueue.followUpNudges.forEach(n => {
        if (n && n.scoutId === reqScoutId) {
          n.watchState = nextState;
          if (res.liveWarmth != null) n.liveWarmth = res.liveWarmth;
          if (res.warmthReason !== undefined) n.warmthReason = res.warmthReason;
        }
      });
    }
    renderActionQueue_();

    if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
    if (window.currentScoutId === reqScoutId && res.entityMeta) {
      window._currentProfileMeta = res.entityMeta;
      if (typeof renderWorkspaceWatchUi_ === "function") renderWorkspaceWatchUi_(res);
    }
    if (typeof showToast === "function") {
      showToast(nextState === "MUTED" ? "🔇 Muted permanently." : "⚡ Boosted to Active Watch!");
    }
  } catch (err) {
    alert("⚠️ Watch state notice: " + (err && err.message ? err.message : err));
    if (btnEl) { btnEl.disabled = false; btnEl.innerText = origText; }
  }
}

function toggleStagingLinkPicker_(stagingId) {
  const domId = safeDomId(stagingId);
  const box = document.getElementById(`stgLinkBox_${domId}`);
  const inp = document.getElementById(`stgLinkInput_${domId}`);
  if (!box) return;
  const nextShow = (box.style.display === "none" || !box.style.display);
  box.style.display = nextShow ? "block" : "none";
  if (nextShow && inp) inp.focus();
}

function searchStagingLinkTarget_(stagingId, rawQuery) {
  const query = String(rawQuery || "").trim().toLowerCase();
  const domId = safeDomId(stagingId);
  const resEl = document.getElementById(`stgLinkResults_${domId}`);
  if (!resEl) return;

  if (!window._stgSearchTimers) window._stgSearchTimers = {};
  if (!window._stgSearchTokens) window._stgSearchTokens = {};
  clearTimeout(window._stgSearchTimers[domId]);
  const myTok = (window._stgSearchTokens[domId] = (window._stgSearchTokens[domId] || 0) + 1);

  if (query.length < 2) {
    resEl.innerHTML = "";
    return;
  }

  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const stgEsc = safeEscape(stagingId);

  let localMatches = [];
  if (Array.isArray(cachedCandidates)) {
    localMatches = cachedCandidates.filter(c => {
      if (!c || !c.scoutId) return false;
      const st = String(c.engagementStage || c.nurtureStatus || "").trim().toUpperCase();
      if (st === "ARCHIVED") return false;
      return (c.fullName && c.fullName.toLowerCase().includes(query)) ||
             (c.primaryHandle && c.primaryHandle.toLowerCase().includes(query)) ||
             (c.contactEmail && c.contactEmail.toLowerCase().includes(query)) ||
             c.scoutId.toLowerCase().includes(query);
    }).slice(0, 5);
  }

  const renderHits = hits => {
    if (!hits.length) {
      resEl.innerHTML = `<span style="font-size:0.75rem;color:var(--text-muted);">No matching active contacts.</span>`;
      return;
    }
    resEl.innerHTML = hits.map(m => {
      const mSid = safeEscape(m.scoutId);
      const mName = safeEscape(m.fullName || "Contact");
      const mMeta = safeEscape(m.primaryHandle || m.contactEmail || m.scoutId);
      const mScope = String(m.mandateScope || m.entityMeta?.mandateScope || "").toUpperCase();
      const mTags = Array.isArray(m.engagementTags) ? m.engagementTags : (Array.isArray(m.entityMeta?.engagementTags) ? m.entityMeta.engagementTags : []);
      const lockIcon = (mScope === "CLIENT_RESTRICTED") ? "🔒 " : "";
      const tagHint = mTags.length ? ` · ${safeEscape(mTags[0])}` : "";
      return `<button type="button" class="btn-pill push" data-staging-id="${stgEsc}" data-scout-id="${mSid}" onclick="linkStagedToScout_(this.dataset.stagingId, this.dataset.scoutId, this)">🔗 ${lockIcon}${mName} (${mMeta}${tagHint})</button>`;
    }).join("");
  };

  if (localMatches.length) renderHits(localMatches);
  else resEl.innerHTML = `<span style="font-size:0.75rem;color:var(--text-muted);">Searching...</span>`;

  window._stgSearchTimers[domId] = setTimeout(async () => {
    if (myTok !== window._stgSearchTokens[domId]) return;
    try {
      const res = await postScoutApi({ action: "searchScoutProfiles", query: query });
      if (myTok !== window._stgSearchTokens[domId]) return;
      if (res && res.ok && Array.isArray(res.matches)) {
        const seen = new Set(localMatches.map(x => x.scoutId));
        const combined = localMatches.concat(res.matches.filter(m => m && !seen.has(m.scoutId))).slice(0, 6);
        renderHits(combined);
      } else if (!localMatches.length) {
        renderHits([]);
      }
    } catch (e) {
      if (myTok === window._stgSearchTokens[domId] && !localMatches.length) renderHits([]);
    }
  }, 280);
}

async function linkStagedToScout_(stagingId, targetScoutId, btnEl) {
  const cleanStg = String(stagingId || "").trim();
  const cleanSid = String(targetScoutId || "").trim();
  if (!cleanStg || !cleanSid || cleanSid.indexOf("SCT_") !== 0) return;
  if (btnEl && btnEl.disabled) return;

  const rowEl = btnEl ? btnEl.closest(".action-row-item") : null;
  const rowBtns = rowEl ? Array.from(rowEl.querySelectorAll("button")) : (btnEl ? [btnEl] : []);
  const origText = btnEl ? btnEl.innerText : "";

  rowBtns.forEach(b => { b.disabled = true; });
  if (btnEl) btnEl.innerText = "⏳ Linking...";

  try {
    const res = await postScoutApi({
      action: "resolveNotifStaging",
      stagingId: cleanStg,
      decision: "LINK_TO_SCOUT",
      scoutId: cleanSid
    });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to link staged item.");

    cachedActionQueue.notifStagingItems = (cachedActionQueue.notifStagingItems || []).filter(it => it && it.stagingId !== cleanStg);
    renderActionQueue_();
    window._actionsLoadedOnce = false;
    if (typeof fetchPipeline === "function") fetchPipeline(true);
    if (typeof fetchActionQueue === "function") await fetchActionQueue(true);
    if (window.currentScoutId === cleanSid) {
      try {
        const profRes = await postScoutApi({ action: "getScoutProfile", scoutId: cleanSid });
        if (profRes && profRes.ok && window.currentScoutId === cleanSid) {
          if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(profRes);
          if (typeof renderCandidateProfile === "function") {
            const backBtn = document.getElementById("btnBackToPipeline");
            renderCandidateProfile(profRes, {
              preservePipelineCache: true,
              fromPipeline: Boolean(backBtn && backBtn.style.display !== "none"),
              skipScroll: true
            });
          }
        }
      } catch (eRefWs) {}
    }
    if (typeof showToast === "function") showToast(`🔗 Linked & updated aliases for ${cleanSid}!`);
  } catch (err) {
    alert("⚠️ Link notice: " + (err && err.message ? err.message : err));
    rowBtns.forEach(b => { b.disabled = false; });
    if (btnEl) btnEl.innerText = origText;
  }
}
async function resolveNotifStagingItem(stagingId, decision, btnEl) {
  const cleanId = String(stagingId || "").trim();
  const cleanDec = String(decision || "").trim().toUpperCase();
  if (!cleanId || (cleanDec !== "CREATE_LEAD" && cleanDec !== "DISMISS")) return;
  if (btnEl && btnEl.disabled) return;

  const rowEl = btnEl ? btnEl.closest(".action-row-item") : null;
  const rowBtns = rowEl ? Array.from(rowEl.querySelectorAll("button")) : (btnEl ? [btnEl] : []);
  const origText = btnEl ? btnEl.innerText : "";

  rowBtns.forEach(b => { b.disabled = true; });
  if (btnEl) btnEl.innerText = (cleanDec === "CREATE_LEAD") ? "⏳ Creating..." : "⏳...";

  try {
    const res = await postScoutApi({
      action: "resolveNotifStaging",
      stagingId: cleanId,
      decision: cleanDec
    });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to resolve notification.");

    cachedActionQueue.notifStagingItems = (cachedActionQueue.notifStagingItems || []).filter(it => it && it.stagingId !== cleanId);
    renderActionQueue_();

    if (cleanDec === "CREATE_LEAD") {
      window._actionsLoadedOnce = false;
      if (typeof fetchPipeline === "function") fetchPipeline(true);
      if (typeof fetchActionQueue === "function") await fetchActionQueue(true);
      if (typeof showToast === "function") {
        showToast(res.createdScoutId ? `✅ Created lead ${res.createdScoutId}!` : "✅ Created new lead!");
      }
    } else if (typeof showToast === "function") {
      showToast("Notification dismissed.");
    }
  } catch (err) {
    alert("⚠️ Triage notice: " + (err && err.message ? err.message : err));
    rowBtns.forEach(b => { b.disabled = false; });
    if (btnEl) btnEl.innerText = origText;
  }
}
async function askNetworkScouts() {
  const btn = document.getElementById("btnAskNetwork");
  const inputEl = document.getElementById("networkQueryInput");
  const resultEl = document.getElementById("networkAskResult");
  if (!btn || btn.disabled || !inputEl || !resultEl) return;

  const question = String(inputEl.value || "").trim();
  if (!question) {
    alert("Enter a question to search across your contact network.");
    inputEl.focus();
    return;
  }

  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  btn.disabled = true;
  const orig = btn.innerText;
  btn.innerText = "⏳ Searching...";

  try {
    const activeMandate = (pipelineFilterState.mandate && pipelineFilterState.mandate !== "ALL" && pipelineFilterState.mandate !== "__RESTRICTED__")
      ? pipelineFilterState.mandate
      : "";
    const queryPayload = { action: "queryAllScouts", question: question };
    if (activeMandate) queryPayload.engagementTag = activeMandate;
    const res = await postScoutApi(queryPayload);
    if (!res || !res.ok) throw new Error((res && res.error) || "Network search failed.");

    const matched = Array.isArray(res.matchedProfiles) ? res.matchedProfiles : [];
    const cardsHtml = matched.length
      ? `<div class="network-match-grid">${matched.map(p => {
          const pName = p.name || p.fullName || "Contact";
          const pScore = p.potentialScore ?? 50;
          const pDom = String(p.primaryDomain || "GENERAL").replace(/_/g, " ");
          const pRest = String(p.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED" ? ` <span class="mandate-chip restricted">🔒</span>` : "";
          const pTags = (Array.isArray(p.engagementTags) ? p.engagementTags : []).map(tg => ` <span class="mandate-chip">🏷️ ${safeEscape(tg)}</span>`).join("");
          return `
            <button type="button" class="network-match-card" data-scout-id="${safeEscape(p.scoutId)}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true })">
              <div style="flex: 1; min-width: 180px;">
                <div><strong>${safeEscape(pName)}</strong>${pRest}${pTags} <span class="domain-chip">${safeEscape(pDom)}</span></div>
                <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 3px;">${safeEscape(p.reason || "")}</div>
              </div>
             ${(function() {
                  const sTags = Array.isArray(p.sourceTags) ? p.sourceTags : [];
                  const wPaths = Array.isArray(p.warmPaths) ? p.warmPaths : [];
                  const cChips = sTags.map(t => `<span class="scope-chip">${safeEscape(t)}</span>`).concat(
                    wPaths.map(w => `<span class="scope-chip casting">🤝 ${safeEscape(w)}</span>`)
                  );
                  return cChips.length ? `<div class="network-cite-row">${cChips.join("")}</div>` : "";
                })()}
              </div>
              <span class="badge ${pScore >= 80 ? "badge-priority" : "badge-promising"}" style="font-size: 0.72rem; padding: 3px 8px;">${p.liveWarmth != null ? `🔥 ${Number(p.liveWarmth)}% · ` : ""}${safeEscape(pScore)}% Fit · ${safeEscape(p.engagementStage || "")}</span>
            </button>
          `;
        }).join("")}</div>`
      : "";
    resultEl.innerHTML =
      (res.aiGenerated === false ? `<div class="ai-fallback-note">⚡ Deterministic bridge &amp; keyword match (AI busy)</div>` : "") +
      `<div class="network-answer">${safeEscape(res.answer || "No matching contacts found.")}</div>` +
      `<div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 6px;">Scanned ${Number(res.totalScanned || 0)} contacts (shortlisted ${Number(res.candidatesPassed || 0)}).</div>` +
      cardsHtml;
    resultEl.style.display = "block";
  } catch (err) {
    resultEl.innerHTML = `<div class="network-answer" style="border-left-color: var(--red); color: #ffb4ab;">⚠️ ${safeEscape(err && err.message ? err.message : err)}</div>`;
    resultEl.style.display = "block";
  } finally {
    btn.disabled = false;
    btn.innerText = orig;
  }
}

async function syncScoutGmailNow() {
    const btn = document.getElementById("btnSyncGmail");
    if (!btn || btn.disabled) return;
    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = "⏳ Syncing...";

    try {
      const res = await postScoutApi({ action: "syncScoutGmail" });
      if (!res || !res.ok) throw new Error((res && res.error) || "Gmail sync failed.");

      window._actionsLoadedOnce = false;
      if (typeof fetchPipeline === "function") await fetchPipeline(true);
      if (typeof fetchActionQueue === "function") await fetchActionQueue(true);

      if (typeof showToast === "function") {
        showToast(`📧 Gmail synced: ${Number(res.loggedMessages || 0)} email(s), ${Number(res.createdContacts || 0)} new.`);
      }
    } catch (err) {
      alert("⚠️ Gmail Sync notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }
function applyPulseSearchFilter(term) {
  const cleanTerm = String(term || "").trim();
  const inp = document.getElementById("pipelineSearchInput");
  if (inp) inp.value = cleanTerm;
  pipelineFilterState.search = cleanTerm.toLowerCase();
  applyPipelineFilters();
  const feedEl = document.getElementById("pipelineFeedContainer");
  if (feedEl) feedEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

function applyPulseDomainFilter(domainVal) {
  const cleanDom = String(domainVal || "ALL").trim().toUpperCase();
  const secRow = document.getElementById("pfSectorRow");
  const targetBtn = secRow
    ? Array.from(secRow.querySelectorAll(".pf-pill")).find(b => b.dataset && b.dataset.domain === cleanDom)
    : null;
  if (!targetBtn && cleanDom !== "ALL") {
    applyPulseSearchFilter(cleanDom.replace(/_/g, " "));
    return;
  }
  setPipelineFilter("sector", cleanDom, targetBtn || null);
  const feedEl = document.getElementById("pipelineFeedContainer");
  if (feedEl) feedEl.scrollIntoView({ behavior: "smooth", block: "start" });
}
function pivotToPipelineFilter(term) {
  const cleanTerm = String(term || "").trim();
  const inp = document.getElementById("pipelineSearchInput");
  if (inp) inp.value = cleanTerm;
  pipelineFilterState.search = cleanTerm.toLowerCase();
  if (typeof switchView === "function") switchView("pipeline");
  applyPipelineFilters();
  const feedEl = document.getElementById("pipelineFeedContainer");
  if (feedEl) feedEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderNetworkPulse_(pulseRes) {
  const statsEl = document.getElementById("pulseStatsLine");
  const bodyEl = document.getElementById("networkPulseBody");
  const contentEl = document.getElementById("networkPulseContent");
  const toggleBtn = document.getElementById("btnTogglePulse");
  const refBtn = document.getElementById("btnRefreshPulse");

  if (toggleBtn) toggleBtn.innerText = isPulseExpanded ? "⊟ Hide" : "👁️ Show";
  if (refBtn) refBtn.style.display = isPulseExpanded ? "inline-flex" : "none";
  if (bodyEl) bodyEl.style.display = isPulseExpanded ? "block" : "none";

  if (!pulseRes || !pulseRes.ok) return;
  const st = pulseRes.stats || {};
  if (statsEl) {
    statsEl.innerText = `${Number(st.totalContacts || 0)} contacts · ${Number(st.activeWatchCount || 0)} watch · ${Number(st.verifiedEdges || 0)} edges · 🔥 ${Number(st.avgWarmth || 0)}% avg`;
  }
  if (!contentEl) return;

  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const orgs = Array.isArray(pulseRes.orgRollups) ? pulseRes.orgRollups : [];
  const doms = Array.isArray(pulseRes.domainClusters) ? pulseRes.domainClusters : [];
  const locs = Array.isArray(pulseRes.locationClusters) ? pulseRes.locationClusters : [];
  const rising = Array.isArray(pulseRes.risingVips) ? pulseRes.risingVips : [];
  const cooling = Array.isArray(pulseRes.coolingVips) ? pulseRes.coolingVips : [];

  const orgHtml = orgs.length
    ? orgs.map(o => `<button type="button" class="pf-pill" data-q="${safeEscape("@" + o.domain)}" onclick="applyPulseSearchFilter(this.dataset.q)" title="${safeEscape((o.sampleNames || []).join(", "))}">🏢 @${safeEscape(o.domain)} (${Number(o.count || 0)})</button>`).join("")
    : `<span style="font-size:0.75rem;color:var(--text-muted);">No multi-contact corporate domains yet.</span>`;

  const domHtml = doms.length
    ? doms.map(d => `<button type="button" class="pf-pill" data-dom="${safeEscape(d.domain)}" onclick="applyPulseDomainFilter(this.dataset.dom)">${safeEscape(String(d.domain).replace(/_/g, " "))} (${Number(d.count || 0)})</button>`).join("")
    : `<span style="font-size:0.75rem;color:var(--text-muted);">No specialized domains yet.</span>`;

  const locHtml = locs.length
    ? locs.map(l => `<button type="button" class="pf-pill" data-loc="${safeEscape(l.location)}" onclick="applyPulseSearchFilter(this.dataset.loc)">📍 ${safeEscape(l.location)} (${Number(l.count || 0)})</button>`).join("")
    : `<span style="font-size:0.75rem;color:var(--text-muted);">No locations tagged yet.</span>`;

  const renderVipList = (arr, emptyMsg) => arr.length
    ? arr.map(v => `
        <button type="button" class="pulse-vip-row" data-scout-id="${safeEscape(v.scoutId)}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true })">
          <span><strong>${safeEscape(v.name || "Contact")}</strong> <span class="domain-chip">${safeEscape(String(v.primaryDomain || "GENERAL").replace(/_/g, " "))}</span></span>
          <span>🔥 ${Number(v.liveWarmth || 0)}% · ${Number(v.potentialScore || 50)}%</span>
        </button>
      `).join("")
    : `<div style="font-size:0.75rem;color:var(--text-muted);">${emptyMsg}</div>`;

  const scopeNote = (pulseRes.filterEngagementTag && pulseRes.filterEngagementTag !== "ALL")
    ? `Mandate Scope: ${safeEscape(pulseRes.filterEngagementTag)}`
    : "Shared Network (🔒 Restricted excluded)";

  contentEl.innerHTML =
    `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:8px;">${scopeNote} · Open Commitments: <b>${Number(st.openCommitmentsTotal || 0)}</b> · Alerts: <b>${Number(st.alertsCount || 0)}</b></div>` +
    `<div class="pulse-grid">` +
      `<div class="pulse-subcard"><div class="pulse-subtitle">🏢 Shared Organizations</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${orgHtml}</div></div>` +
      `<div class="pulse-subcard"><div class="pulse-subtitle">🏭 Domains &amp; 📍 Locations</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px;">${domHtml}</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${locHtml}</div></div>` +
      `<div class="pulse-subcard"><div class="pulse-subtitle" style="color:var(--green);">📈 Rising Momentum</div>${renderVipList(rising, "No accelerating contacts right now.")}</div>` +
      `<div class="pulse-subcard"><div class="pulse-subtitle" style="color:var(--amber);">❄️ Cooling VIPs (&ge; 75% Fit)</div>${renderVipList(cooling, "No cooling VIPs right now.")}</div>` +
    `</div>`;
}

async function fetchNetworkPulse(forceRefresh = false) {
  const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
  if (!webAppUrl) return false;

  const activeMandate = (pipelineFilterState.mandate && pipelineFilterState.mandate !== "ALL" && pipelineFilterState.mandate !== "__RESTRICTED__")
    ? pipelineFilterState.mandate
    : "";

  if (!forceRefresh && cachedNetworkPulse && cachedPulseMandate === activeMandate) {
    renderNetworkPulse_(cachedNetworkPulse);
    return true;
  }

  const myPulseTok = (window._pulseFetchToken = (window._pulseFetchToken || 0) + 1);
  const refBtn = document.getElementById("btnRefreshPulse");
  const toggleBtn = document.getElementById("btnTogglePulse");
  if (refBtn) refBtn.disabled = true;
  if (toggleBtn && !cachedNetworkPulse) toggleBtn.innerText = "⏳...";

  isFetchingPulse = true;
  try {
    const payload = { action: "getNetworkPulse" };
    if (activeMandate) payload.engagementTag = activeMandate;
    const res = await postScoutApi(payload);
    if (myPulseTok !== window._pulseFetchToken) return false;
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to load Network Pulse.");

    cachedNetworkPulse = res;
    cachedPulseMandate = activeMandate;
    renderNetworkPulse_(res);
    return true;
  } catch (err) {
    if (myPulseTok === window._pulseFetchToken) {
      const contentEl = document.getElementById("networkPulseContent");
      if (contentEl && isPulseExpanded) {
        contentEl.innerHTML = `<div style="font-size:0.78rem;color:var(--red);margin-top:8px;">⚠️ ${escapeHtml(err && err.message ? err.message : err)}</div>`;
      }
    }
    return false;
  } finally {
    if (myPulseTok === window._pulseFetchToken) {
      isFetchingPulse = false;
      if (refBtn) refBtn.disabled = false;
      if (toggleBtn) toggleBtn.innerText = isPulseExpanded ? "⊟ Hide" : "👁️ Show";
    }
  }
}

function toggleNetworkPulse() {
  isPulseExpanded = !isPulseExpanded;
  renderNetworkPulse_(cachedNetworkPulse);
  if (isPulseExpanded) {
    fetchNetworkPulse(false);
  }
}
  // 🛡️ Self-Healing Connection Guard (Validates /exec + Syncs Desktop Pipeline)
  window.addEventListener("DOMContentLoaded", async () => {
    const savedUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    const savedKey = (localStorage.getItem("wov_scout_key") || "").trim();
    const urlInput = document.getElementById("webAppUrl");
    const keyInput = document.getElementById("scoutAccessKey");
    if (urlInput) urlInput.value = savedUrl;
    if (keyInput) keyInput.value = savedKey;
    if (typeof refreshOfflineQueueBanner === "function") {
      refreshOfflineQueueBanner();
    }
    window.addEventListener("online", function() {
      if (typeof refreshOfflineQueueBanner === "function") refreshOfflineQueueBanner();
    });
    
    if (!savedUrl) {
      openSettings();
      showToast("⚙️ Please configure your Scout Web App /exec URL to sync pipeline.");
      return;
    }

    const check = validateScoutWebAppUrl(savedUrl);
    if (!check.ok) {
      openSettings(check.error);
      return;
    }
    const urlParams = new URLSearchParams(window.location.search);
    const deepScoutId = (urlParams.get("scoutId") || "").trim().toUpperCase();
    const rawDeepTab = (urlParams.get("tab") || "").trim().toLowerCase();
    const isAppendLink = urlParams.get("append") === "1";
    const deepTab = (rawDeepTab === "intel" || rawDeepTab === "act" || rawDeepTab === "chat") ? rawDeepTab : undefined;
    if (/^SCT_[A-Z0-9]{4,20}$/.test(deepScoutId) && typeof openDeepLinkedScoutProfile_ === "function") {
      if (isAppendLink) {
        const okLoaded = await openDeepLinkedScoutProfile_(deepScoutId, { skipScroll: true });
        if (okLoaded) {
          if (typeof setIntakeMode === "function") setIntakeMode("APPEND");
          if (typeof selectProfileForAppend === "function") {
            const loadedName = (document.getElementById("resName")?.innerText || "").trim() || deepScoutId;
            selectProfileForAppend(deepScoutId, loadedName);
          }
          document.getElementById("profileSearchInput")?.blur();
          const micEl = document.getElementById("micBtn");
          if (micEl) micEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      } else {
        openDeepLinkedScoutProfile_(deepScoutId, deepTab ? { initialTab: deepTab } : undefined);
      }
    } else if (rawDeepTab === "actions") {
      switchView("actions");
    }
    if (typeof refreshArmedI8Banner === "function") {
      refreshArmedI8Banner();
    }
      if (typeof loadScopeRegistryFromCloud === "function") {
      loadScopeRegistryFromCloud();
    }
    if ("serviceWorker" in navigator && /^https?:$/i.test(window.location.protocol)) {
      navigator.serviceWorker.register("./sw-scout.js", { scope: "./" }).catch(() => {});
    }
    if (typeof consumePendingSharedTarget_ === "function") {
      consumePendingSharedTarget_();
    }
    if (typeof consumePendingHashClip_ === "function") {
      consumePendingHashClip_();
    }
      setTimeout(async () => {
      const okPipe = await fetchPipeline(true);
      if (okPipe && typeof fetchActionQueue === "function") {
        fetchActionQueue(true);
      }
    }, 500);
  });



