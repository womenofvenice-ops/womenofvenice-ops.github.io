  /**
   * 🛡️ HEADSHOT GALLERY BUILDER (Anti-Hotlink, Mixed-Content & Auto-Display Guard)
   */
  function renderHeadshotGallery(imageUrls, containerId = "resGallery") {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!Array.isArray(imageUrls) || imageUrls.length === 0) {
      container.innerHTML = "";
      container.style.display = "none";
      return;
    }

    const toSafeHttps = (url) => {
      if (typeof url !== "string") return "";
      const trimmed = url.trim();
      if (!/^https?:\/\//i.test(trimmed)) return "";
      return trimmed.replace(/^http:\/\//i, "https://");
    };

    container.innerHTML = "";
    let appendedCount = 0;

    imageUrls.forEach(item => {
      const primaryRaw = typeof item === "string" ? item : (item?.imageUrl || item?.thumbnailUrl);
      const primaryUrl = toSafeHttps(primaryRaw);
      if (!primaryUrl) return;

      const fallbackUrl = typeof item === "object" && item !== null
        ? toSafeHttps(item.thumbnailUrl)
        : "";

      const a = document.createElement("a");
      a.href = primaryUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.title = "View Full Source";

      const img = document.createElement("img");
      img.className = "headshot-thumb";
      img.src = primaryUrl;
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer"; // 🛡️ Bypasses third-party CDN hotlink 403s
      img.alt = "Candidate headshot";

      let triedFallback = false;
      img.onerror = function() {
        // Retry once with cached Serper thumbnailUrl if origin imageUrl 403s
        if (!triedFallback && fallbackUrl && fallbackUrl !== this.src) {
          triedFallback = true;
          this.src = fallbackUrl;
          a.href = fallbackUrl;
          return;
        }
        // Hide the entire <a> wrapper so dead items don't leave empty flex gaps
        a.style.display = "none";
        const anyVisible = Array.from(container.children).some(el => el.style.display !== "none");
        if (!anyVisible) container.style.display = "none";
      };

      a.appendChild(img);
      container.appendChild(a);
      appendedCount++;
    });

    container.style.display = appendedCount > 0 ? "flex" : "none"; // 🛡️ Auto-unhides only if valid URLs exist
  }

  async function openDeepLinkedScoutProfile_(scoutId, extraOpts) {
    const opts = (extraOpts && typeof extraOpts === "object") ? extraOpts : {};
    const trigBtn = opts.triggerBtn || null;
  const origBtnHtml = trigBtn ? trigBtn.innerHTML : "";
  if (trigBtn) {
    if (trigBtn.disabled) return;
    trigBtn.disabled = true;
    trigBtn.innerText = "⏳...";
  }
  try {
    const res = await postScoutApi({ action: "getScoutProfile", scoutId: scoutId });
    if (!res || !res.ok) {
      if (typeof showToast === "function") showToast("⚠️ Could not open " + scoutId + ": " + ((res && res.error) || "Not found"));
      return false;
    }
    if (typeof syncCandidateCacheFromProfileRes_ === "function") {
      syncCandidateCacheFromProfileRes_(res);
    }
    switchView("intake");
    renderCandidateProfile(res, {
      preservePipelineCache: true,
      fromPipeline: Boolean(opts.fromPipeline),
      initialTab: opts.initialTab || undefined,
      skipScroll: Boolean(opts.skipScroll)
    });
    return true;
  } catch (err) {
    if (typeof showToast === "function") showToast("⚠️ Deep-link notice: " + (err && err.message ? err.message : err));
    return false;
  } finally {
    if (trigBtn) {
      trigBtn.disabled = false;
      trigBtn.innerHTML = origBtnHtml;
    }
  }
}

  function applyWorkspaceTabUi_() {
    const root = document.getElementById("wsPanesRoot");
    const expandBtn = document.getElementById("btnWsExpandAll");
    const activeTab = window._activeWorkspaceTab || "intel";
    const isExpand = Boolean(window._workspaceExpandAll);

    if (root) root.classList.toggle("ws-expand-all", isExpand);
    if (expandBtn) {
      expandBtn.classList.toggle("active", isExpand);
      expandBtn.innerText = isExpand ? "⊟ Tab View" : "⊞ Expand All";
    }

    ["intel", "act", "chat"].forEach(t => {
      const btn = document.getElementById("wsTabBtn_" + t);
      const pane = document.getElementById("wsPane_" + t);
      const isAct = (t === activeTab);
      if (btn) btn.classList.toggle("active", !isExpand && isAct);
      if (pane) pane.classList.toggle("active", isAct);
    });
  }

  function switchWorkspaceTab(tabName) {
    if (["intel", "act", "chat"].indexOf(tabName) === -1) return;
    window._activeWorkspaceTab = tabName;
    if (window._workspaceExpandAll) {
      window._workspaceExpandAll = false;
      try { localStorage.setItem("wov_ws_expand_all", "0"); } catch (eS) {}
    }
    applyWorkspaceTabUi_();
  }

  function toggleWorkspaceExpandAll() {
    window._workspaceExpandAll = !window._workspaceExpandAll;
    try { localStorage.setItem("wov_ws_expand_all", window._workspaceExpandAll ? "1" : "0"); } catch (eS) {}
    applyWorkspaceTabUi_();
  }

  function updateWorkspaceTabBadges_(dataOpt) {
    const meta = (dataOpt && dataOpt.entityMeta && typeof dataOpt.entityMeta === "object")
      ? dataOpt.entityMeta
      : (window._currentProfileMeta || {});
    const chron = (dataOpt && Array.isArray(dataOpt.chronicle)) ? dataOpt.chronicle : null;

    const intelBadge = document.getElementById("wsTabBadge_intel");
    if (intelBadge) {
      const claims = Array.isArray(meta.claimsToVerify) ? meta.claimsToVerify : [];
      const warnCount = claims.filter(c => c && (c.status === "CONTRADICTION" || c.status === "UNVERIFIED")).length;
      if (warnCount > 0) {
        intelBadge.innerText = "⚠️ " + warnCount;
        intelBadge.classList.add("warn");
        intelBadge.style.display = "inline-block";
      } else {
        intelBadge.style.display = "none";
        intelBadge.classList.remove("warn");
      }
    }

    const actBadge = document.getElementById("wsTabBadge_act");
    if (actBadge) {
      const openCount = Number(meta.openCommitmentCount != null ? meta.openCommitmentCount : (Array.isArray(meta.openCommitments) ? meta.openCommitments.length : 0)) || 0;
      actBadge.innerText = String(openCount);
      actBadge.classList.toggle("warn", openCount > 0);
    }

    const chatBadge = document.getElementById("wsTabBadge_chat");
    if (chatBadge && chron) {
      chatBadge.innerText = String(chron.length);
    }
  }

  function renderFeedbackUi_(metaOpt) {
    const meta = metaOpt || window._currentProfileMeta || {};
    const fb = (meta.feedback && typeof meta.feedback === "object") ? meta.feedback : {};
    const vote = String(fb.vote || "NONE").toUpperCase();
    const upBtn = document.getElementById("btnFeedbackUp");
    const downBtn = document.getElementById("btnFeedbackDown");
    if (upBtn) upBtn.classList.toggle("active-up", vote === "UP");
    if (downBtn) downBtn.classList.toggle("active-down", vote === "DOWN");
  }

  function toggleFeedbackWhyBox(show, voteLabel) {
    const box = document.getElementById("feedbackWhyBox");
    if (!box) return;
    box.style.display = show ? "block" : "none";
    const lbl = document.getElementById("feedbackWhyVoteLabel");
    if (lbl && voteLabel) lbl.innerText = voteLabel === "UP" ? "👍 Priority" : "👎 Low Fit";
    if (show) {
      const inp = document.getElementById("feedbackWhyInput");
      if (inp) {
        inp.value = String(window._currentProfileMeta?.feedback?.reason || "");
        inp.focus();
      }
    }
  }

  async function handleFeedbackVote(voteChoice) {
    const reqScoutId = String(window.currentScoutId || "").trim();
    if (!reqScoutId || reqScoutId.indexOf("SCT_") !== 0) return;

    const curVote = String(window._currentProfileMeta?.feedback?.vote || "NONE").toUpperCase();
    const nextVote = (curVote === voteChoice) ? "NONE" : voteChoice;

    const upBtn = document.getElementById("btnFeedbackUp");
    const downBtn = document.getElementById("btnFeedbackDown");
    if ((upBtn && upBtn.disabled) || (downBtn && downBtn.disabled)) return;
    if (upBtn) upBtn.disabled = true;
    if (downBtn) downBtn.disabled = true;

    try {
      const res = await postScoutApi({
        action: "submitFeedback",
        scoutId: reqScoutId,
        vote: nextVote,
        reason: nextVote === "NONE" ? "" : String(window._currentProfileMeta?.feedback?.reason || "")
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Feedback save failed.");
      if (window.currentScoutId !== reqScoutId) return;

      if (res.entityMeta) window._currentProfileMeta = res.entityMeta;
      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      renderFeedbackUi_(window._currentProfileMeta);
      toggleFeedbackWhyBox(nextVote !== "NONE", nextVote);
      if (typeof showToast === "function") {
        showToast(nextVote === "NONE" ? "Rating cleared." : (nextVote === "UP" ? "👍 Marked Priority signal" : "👎 Marked Low Fit signal"));
      }
    } catch (err) {
      alert("⚠️ Feedback notice: " + (err && err.message ? err.message : err));
    } finally {
      if (upBtn) upBtn.disabled = false;
      if (downBtn) downBtn.disabled = false;
    }
  }

  async function saveFeedbackReason() {
    const btn = document.getElementById("btnSaveFeedbackWhy");
    if (!btn || btn.disabled) return;
    const reqScoutId = String(window.currentScoutId || "").trim();
    const curVote = String(window._currentProfileMeta?.feedback?.vote || "NONE").toUpperCase();
    if (!reqScoutId || curVote === "NONE") return;

    const reason = (document.getElementById("feedbackWhyInput")?.value || "").trim();
    btn.disabled = true;
    const orig = btn.innerText;
    btn.innerText = "⏳ Saving...";

    try {
      const res = await postScoutApi({
        action: "submitFeedback",
        scoutId: reqScoutId,
        vote: curVote,
        reason: reason
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to save feedback reason.");
      if (window.currentScoutId !== reqScoutId) return;

      if (res.entityMeta) window._currentProfileMeta = res.entityMeta;
      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      toggleFeedbackWhyBox(false);
      if (typeof showToast === "function") showToast("💾 Taste note saved!");
    } catch (err) {
      alert("⚠️ Feedback notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }

  async function loadPreMeetingBrief() {
    const btn = document.getElementById("btnPreMeetingBrief");
    const box = document.getElementById("preMeetingBriefBox");
    const contentEl = document.getElementById("preMeetingBriefContent");
    const reqScoutId = String(window.currentScoutId || "").trim();
    if (!btn || btn.disabled || !reqScoutId || reqScoutId.indexOf("SCT_") !== 0) return;

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    btn.disabled = true;
    const orig = btn.innerText;
    btn.innerText = "⏳ Briefing...";

    try {
      const res = await postScoutApi({ action: "preMeetingBrief", scoutId: reqScoutId });
      if (!res || !res.ok || !res.brief) throw new Error((res && res.error) || "Brief unavailable.");
      if (window.currentScoutId !== reqScoutId) return;

      const b = res.brief;
      const qs = Array.isArray(b.twoBestQuestions) ? b.twoBestQuestions.filter(Boolean) : [];
      if (contentEl) {
        contentEl.innerHTML =
          `<div style="margin-bottom:6px;"><b>Who:</b> ${safeEscape(b.who || "")}</div>` +
          `<div style="margin-bottom:6px;"><b>Last Touch:</b> ${safeEscape(b.lastInteraction || "")}</div>` +
          `<div style="margin-bottom:6px;"><b>Open Promises &amp; Gaps:</b> ${safeEscape(b.openPromisesAndGaps || "")}</div>` +
          (qs.length ? `<div><b>Ask Next:</b> ${qs.map(q => "• " + safeEscape(q)).join("<br>")}</div>` : "") +
          (res.aiGenerated === false ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:6px;">Deterministic fallback (offline/busy AI)</div>` : "");
      }
      if (box) box.style.display = "block";
    } catch (err) {
      alert("⚠️ Brief notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }

  function matchesChronicleFilter_(evt, filterKey) {
    const fk = String(filterKey || "ALL").toUpperCase();
    if (fk === "ALL") return true;
    const sc = String((evt && evt.sourceChannel) || "").toUpperCase();
    const et = String((evt && evt.eventType) || "").toUpperCase();
    const dv = String((evt && evt.deviceTag) || "").toLowerCase();
    if (fk === "AUDIO") return et === "WEARABLE_LONGFORM_AUDIO" || et === "POV_VIDEO_CAPTURE" || et.indexOf("AUDIO") !== -1 || dv === "i8";
    if (fk === "EMAIL") return sc === "GMAIL" || et.indexOf("GMAIL") !== -1;
    if (fk === "MSG") return sc === "TASKER_NOTIF" || sc === "PHONE_CALL" || /(WHATSAPP|INSTAGRAM|TELEGRAM|LINKEDIN|PHONE_CALL)/.test(et);
    if (fk === "RECON") return sc === "DEEP_RECON" || et === "DEEP_RECON_INVESTIGATION";
    if (fk === "PINS") return et === "CHAT_PINNED_INSIGHT";
    return true;
  }

  function setChronicleFilter(filterKey) {
    const fk = String(filterKey || "ALL").toUpperCase();
    window._activeChronicleFilter = fk;
    const bar = document.getElementById("chronicleFilterRow");
    if (bar) {
      bar.querySelectorAll(".pf-pill").forEach(btn => {
        btn.classList.toggle("active", String(btn.dataset.ch || "").toUpperCase() === fk);
      });
    }
    renderChronicleList_(Array.isArray(window._currentChronicleArr) ? window._currentChronicleArr : []);
  }

  function renderChronicleList_(chronicleArr) {
    const chronicleBox = document.getElementById("resChronicleBox");
    const chronicleList = document.getElementById("resChronicleList");
    if (!chronicleBox || !chronicleList) return;

    window._currentChronicleArr = Array.isArray(chronicleArr) ? chronicleArr.slice() : [];
    const activeFilter = String(window._activeChronicleFilter || "ALL").toUpperCase();
    const bar = document.getElementById("chronicleFilterRow");
    if (bar) {
      bar.querySelectorAll(".pf-pill").forEach(btn => {
        btn.classList.toggle("active", String(btn.dataset.ch || "").toUpperCase() === activeFilter);
      });
    }

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    if (window._currentChronicleArr.length > 0) {
      const events = window._currentChronicleArr.slice().reverse().filter(evt => matchesChronicleFilter_(evt, activeFilter));
      if (!events.length) {
        chronicleList.innerHTML = `<div style="font-size:0.8rem;color:var(--text-muted);padding:8px 0;">No events match the selected channel filter.</div>`;
        chronicleBox.style.display = "block";
        return;
      }
      chronicleList.innerHTML = events.map(evt => {
        const d = evt?.timestamp ? new Date(evt.timestamp) : null;
        const dateLabel = (d && !isNaN(d.getTime())) ? d.toLocaleString() : String(evt?.timestamp || "");
        const typeLabel = String(evt?.eventType || "EVENT").replace(/_/g, " ");

        const bodyParts = [];
        if (evt?.inputNotes) bodyParts.push("Notes: " + evt.inputNotes);
        if (evt?.extractedContent) bodyParts.push("Captured Media/Audio: " + evt.extractedContent);
        const bodyText = bodyParts.join("\n") || "Media or capture logged.";

        const rawTx = String(evt?.transcriptUrl || "").trim();
        const rawMedia = String(evt?.mediaUrl || "").trim();
        const extraUrls = Array.isArray(evt?.extraMediaUrls)
          ? evt.extraMediaUrls.map(u => String(u || "").trim()).filter(u => /^https?:\/\//i.test(u))
          : [];
        const mediaLinks = [];
        if (/^https?:\/\//i.test(rawTx)) {
          mediaLinks.push(`<a class="btn-pill push" href="${safeEscape(rawTx)}" target="_blank" rel="noopener noreferrer">📄 Transcript (.txt)</a>`);
        }
        if (/^https?:\/\//i.test(rawMedia)) {
          mediaLinks.push(`<a class="btn-pill" href="${safeEscape(rawMedia)}" target="_blank" rel="noopener noreferrer">📎 Open Event Media</a>`);
        }
        extraUrls.forEach((eu, eIdx) => {
          mediaLinks.push(`<a class="btn-pill" href="${safeEscape(eu)}" target="_blank" rel="noopener noreferrer">📎 Open Media #${eIdx + 2}</a>`);
        });
        const mediaHtml = mediaLinks.length
          ? `<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">${mediaLinks.join("")}</div>`
          : "";

        return `
          <div class="chronicle-item">
            <div class="chronicle-meta">
              <span>${safeEscape(typeLabel)}</span>
              <span style="color: var(--text-muted); font-weight: 400;">${safeEscape(dateLabel)}</span>
            </div>
            <div class="chronicle-text">${safeEscape(bodyText)}</div>
            ${mediaHtml}
          </div>
        `;
      }).join("");
      chronicleBox.style.display = "block";
    } else {
      chronicleList.innerHTML = "";
      chronicleBox.style.display = "none";
    }
  }

  function normEntityCompare_(v) {
    return String(v || "").replace(/[.\-_]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }

  async function toggleServerCommitmentStatus(checkboxEl) {
    if (!checkboxEl || checkboxEl.disabled) return;
    const reqScoutId = String(checkboxEl.dataset.scoutId || window.currentScoutId || "").trim();
    const eventId = String(checkboxEl.dataset.eventId || "").trim();
    const commitIdx = Number(checkboxEl.dataset.commitIdx);
    if (!reqScoutId || !eventId || isNaN(commitIdx) || commitIdx < 0) return;

    const nextDone = Boolean(checkboxEl.checked);
    const nextStatus = nextDone ? "DONE" : "OPEN";
    const rowEl = checkboxEl.closest(".commit-item");

    checkboxEl.disabled = true;
    if (rowEl) rowEl.classList.toggle("done", nextDone);

    try {
      const res = await postScoutApi({
        action: "updateCommitmentStatus",
        scoutId: reqScoutId,
        eventId: eventId,
        commitIdx: commitIdx,
        status: nextStatus
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to update commitment.");
      if (window.currentScoutId !== reqScoutId) return;

      if (res.entityMeta) window._currentProfileMeta = res.entityMeta;
      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      if (Array.isArray(res.chronicle)) {
        renderChronicleList_(res.chronicle);
        renderPhase4Insights_({ scoutId: reqScoutId, chronicle: res.chronicle, entityMeta: res.entityMeta });
      }
      updateWorkspaceTabBadges_({ chronicle: res.chronicle, entityMeta: res.entityMeta });
      if (typeof syncActionQueueAfterCommitment_ === "function") {
        syncActionQueueAfterCommitment_(reqScoutId, eventId, commitIdx, nextStatus);
      }
      if (typeof showToast === "function") showToast(nextDone ? "✅ Commitment marked Done!" : "↩️ Commitment reopened.");
    } catch (err) {
      checkboxEl.checked = !nextDone;
      if (rowEl) rowEl.classList.toggle("done", !nextDone);
      alert("⚠️ Commitment sync notice: " + (err && err.message ? err.message : err));
    } finally {
      checkboxEl.disabled = false;
    }
  }

  function spawnLeadFromEntity(entityName, entityContext) {
    const cleanName = String(entityName || "").trim();
    if (!cleanName) return;
    if (typeof switchView === "function") switchView("intake");
    if (typeof setIntakeMode === "function") setIntakeMode("NEW");
    if (typeof clearAllMediaAttachments === "function") clearAllMediaAttachments();
    const notesEl = document.getElementById("fieldNotes");
    if (notesEl) {
      const ctx = String(entityContext || "").trim();
      notesEl.value = ctx ? `${cleanName} — ${ctx}` : cleanName;
      notesEl.scrollIntoView({ behavior: "smooth", block: "center" });
      notesEl.focus();
    }
    if (typeof showToast === "function") showToast(`➕ Pre-filled intake for ${cleanName}.`);
  }

  function renderEntityChipsDom_(entities, reqScoutId) {
    const box = document.getElementById("resEntitiesBox");
    const listEl = document.getElementById("resEntitiesList");
    if (!box || !listEl || window.currentScoutId !== reqScoutId) return;

    if (!Array.isArray(entities) || entities.length === 0) {
      listEl.innerHTML = "";
      box.style.display = "none";
      return;
    }

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    const loadedList = (typeof cachedCandidates !== "undefined" && Array.isArray(cachedCandidates)) ? cachedCandidates : [];

    const selfNameNorm = normEntityCompare_(document.getElementById("resName")?.innerText || "");

    listEl.innerHTML = entities.map(ent => {
      const nameStr = String((ent && ent.name) || "").trim();
      if (!nameStr) return "";
      const ctxStr = String((ent && ent.context) || "").trim();
      const typeStr = String((ent && ent.type) || "").trim();
      const normName = normEntityCompare_(nameStr);
      if (!normName || normName === "claudio" || (selfNameNorm && normName === selfNameNorm)) return "";
      let matchedCand = normName
        ? loadedList.find(c => c && c.scoutId !== reqScoutId && normEntityCompare_(c.fullName) === normName)
        : null;
      if (!matchedCand && normName && window._entityCloudSearchCache && window._entityCloudSearchCache[normName]) {
        const cachedMatch = window._entityCloudSearchCache[normName];
        if (cachedMatch && cachedMatch.scoutId !== reqScoutId) matchedCand = cachedMatch;
      }
      if (matchedCand) {
        const candScope = String(matchedCand.mandateScope || matchedCand.entityMeta?.mandateScope || "SHARED_NETWORK").toUpperCase();
        const candTags = Array.isArray(matchedCand.engagementTags)
          ? matchedCand.engagementTags
          : (Array.isArray(matchedCand.entityMeta?.engagementTags) ? matchedCand.entityMeta.engagementTags : []);
        const selfScope = String(window._currentMandateScope || "SHARED_NETWORK").toUpperCase();
        const selfTags = Array.isArray(window._currentEngagementTags) ? window._currentEngagementTags : [];
        const sharesMandateTag = selfTags.some(t => candTags.includes(t));
        if ((candScope === "CLIENT_RESTRICTED" || selfScope === "CLIENT_RESTRICTED") && !sharesMandateTag) {
          matchedCand = null;
        }
      }
      if (matchedCand) {
        return `<button type="button" class="entity-chip linked" data-scout-id="${safeEscape(matchedCand.scoutId)}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true })" title="${safeEscape(ctxStr || matchedCand.fullName)}">📂 ${safeEscape(nameStr)} (${safeEscape(matchedCand.scoutId)})</button>`;
      }
      return `<button type="button" class="entity-chip" data-name="${safeEscape(nameStr)}" data-context="${safeEscape(ctxStr)}" onclick="spawnLeadFromEntity(this.dataset.name, this.dataset.context)" title="${safeEscape(ctxStr || typeStr)}">➕ ${safeEscape(nameStr)}${typeStr ? " · " + safeEscape(typeStr) : ""}</button>`;
    }).filter(Boolean).join("");

    box.style.display = listEl.innerHTML ? "block" : "none";
  }

  async function refreshMentionedEntitiesLinks_() {
    const entities = Array.isArray(window._currentMentionedEntities) ? window._currentMentionedEntities : [];
    const reqScoutId = String(window.currentScoutId || "").trim();
    renderEntityChipsDom_(entities, reqScoutId);
    if (!entities.length || !reqScoutId) return;

    const loadedList = (typeof cachedCandidates !== "undefined" && Array.isArray(cachedCandidates)) ? cachedCandidates : [];
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl) return;

    const toLookup = [];
    entities.forEach(ent => {
      if (!ent || toLookup.length >= 5) return;
      const typeUpper = String(ent.type || "PERSON").toUpperCase();
      const nameStr = String(ent.name || "").trim();
      const normName = normEntityCompare_(nameStr);
      if (typeUpper !== "PERSON" || nameStr.length < 3 || !normName) return;
      const inRam = loadedList.some(c => c && c.scoutId !== reqScoutId && normEntityCompare_(c.fullName) === normName);
      if (inRam || Object.prototype.hasOwnProperty.call(window._entityCloudSearchCache, normName)) return;
      toLookup.push({ nameStr: nameStr, normName: normName });
    });

    if (!toLookup.length) return;

    let updatedAny = false;
    for (let i = 0; i < toLookup.length; i++) {
      if (window.currentScoutId !== reqScoutId) return;
      const item = toLookup[i];
      try {
        const res = await postScoutApi({ action: "searchScoutProfiles", query: item.nameStr });
        if (window.currentScoutId !== reqScoutId) return;
        const hit = (res && res.ok && Array.isArray(res.matches))
          ? res.matches.find(m => m && m.scoutId !== reqScoutId && normEntityCompare_(m.fullName) === item.normName)
          : null;
        window._entityCloudSearchCache[item.normName] = hit || null;
        if (hit) updatedAny = true;
      } catch (eLook) {}
    }

    if (updatedAny && window.currentScoutId === reqScoutId) {
      renderEntityChipsDom_(entities, reqScoutId);
    }
  }
function goToRecommendedDraft(rawChan) {
    const ch = String(rawChan || "").trim().toUpperCase();
    const uiChan = (ch === "EMAIL" || ch === "FORMAL_LETTER")
      ? "email"
      : ((ch.indexOf("INSTAGRAM") !== -1 || ch === "IG" || ch === "SOCIAL_DM") ? "instagram_dm" : "whatsapp");
    if (typeof switchChannel === "function") switchChannel(uiChan);
    const box = document.getElementById("draftContent");
    if (box) {
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      box.focus();
    }
  }

  function copyDraftAndOpenPortal(rawUrl) {
    const cleanUrl = String(rawUrl || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) return;
    const draftText = String(document.getElementById("draftContent")?.value || "").trim();
    let copiedAttempted = false;
    if (draftText && navigator.clipboard && navigator.clipboard.writeText) {
      copiedAttempted = true;
      navigator.clipboard.writeText(draftText).catch(() => {});
    }
    const win = window.open(cleanUrl, "_blank", "noopener,noreferrer");
    if (typeof showToast === "function") {
      if (!win) {
        showToast(copiedAttempted ? "📋 Draft copied — tap 🔗 Open Ad / Portal!" : "Tap 🔗 Open Ad / Portal to open listing.");
      } else {
        showToast(copiedAttempted ? "📋 Draft copied & listing opened!" : "🔗 Listing opened!");
      }
    }
  }

  function renderPhase4Insights_(data) {
    const recBox = document.getElementById("resRecommendedMoveBox");
    const recContent = document.getElementById("resRecommendedMoveContent");
    const commBox = document.getElementById("resCommitmentsBox");
    const commList = document.getElementById("resCommitmentsList");
    const entBox = document.getElementById("resEntitiesBox");

    if (recBox) recBox.style.display = "none";
    if (commBox) commBox.style.display = "none";
    if (entBox) entBox.style.display = "none";
    window._currentMentionedEntities = [];

    const chronicle = Array.isArray(data && data.chronicle) ? data.chronicle : [];
    if (!chronicle.length) return;

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    let latestRec = null;
    let latestSerpConf = "";
    const allCommitments = [];
    const seenEnts = {};
    const collectedEnts = [];
    const selfNameNorm = normEntityCompare_((data && (data.name || data.fullName)) || document.getElementById("resName")?.innerText || "");
    chronicle.forEach(ev => {
      if (!ev || typeof ev !== "object") return;
      if (ev.recommendedAction && typeof ev.recommendedAction === "object" && ev.recommendedAction.best_choice) {
        latestRec = ev.recommendedAction;
        latestSerpConf = String(ev.serpMatchConfidence || "").trim();
      }
      if (Array.isArray(ev.commitments)) {
        ev.commitments.forEach((cm, cIdx) => {
          if (cm && cm.action) {
            allCommitments.push({
              scoutId: String((data && data.scoutId) || window.currentScoutId || ""),
              eventId: String(ev.eventId || ""),
              commitIdx: cIdx,
              isDone: String(cm.status || "OPEN").toUpperCase() === "DONE",
              owner: String(cm.owner || "Team").trim(),
              action: String(cm.action).trim(),
              due: String(cm.due_hint || "").trim()
            });
          }
        });
      }
      if (Array.isArray(ev.mentionedEntities)) {
        ev.mentionedEntities.forEach(en => {
          const nm = String((en && en.name) || "").trim();
          const nk = normEntityCompare_(nm);
          if (nm && nk && nk !== "claudio" && (!selfNameNorm || nk !== selfNameNorm) && !seenEnts[nk]) {
            seenEnts[nk] = true;
            collectedEnts.push(en);
          }
        });
      }
    });

    if (recBox && recContent && latestRec) {
      const alts = Array.isArray(latestRec.alternatives) ? latestRec.alternatives.filter(Boolean) : [];
      recContent.innerHTML =
        `<div><strong>${safeEscape(latestRec.best_choice)}</strong>` +
        (latestRec.best_channel ? ` <span class="vector-tag" style="margin-left:6px;">${safeEscape(latestRec.best_channel)}</span>` : "") +
        (latestRec.confidence != null ? ` <span style="font-size:0.75rem;color:var(--text-muted);">(${safeEscape(latestRec.confidence)}% conf.)</span>` : "") +
        (latestSerpConf ? ` <span style="font-size:0.75rem;color:var(--text-muted);">· Web: ${safeEscape(latestSerpConf === "NONE" ? "None" : latestSerpConf)}</span>` : "") +
        `</div>` +
        (latestRec.optimal_timing ? `<div style="font-size:0.78rem;color:var(--gold);margin-top:4px;">⏱️ Timing: ${safeEscape(latestRec.optimal_timing)}</div>` : "") +
        (latestRec.rationale ? `<div style="font-size:0.82rem;color:#cbd5e1;margin-top:4px;">${safeEscape(latestRec.rationale)}</div>` : "") +
        (alts.length ? `<div style="font-size:0.76rem;color:var(--text-muted);margin-top:6px;">Alternatives: ${alts.map(a => safeEscape(a)).join(" · ")}</div>` : "") +
        (function() {
          const recChanRaw = String(latestRec.best_channel || "WHATSAPP").trim().toUpperCase();
          const recChanDisp = (recChanRaw === "HOLD") ? "WHATSAPP" : recChanRaw;
          const adBtnEl = document.getElementById("btnOpenAdPortal");
          const livePortalHref = (adBtnEl && adBtnEl.style.display !== "none" && /^https?:\/\//i.test(adBtnEl.getAttribute("href") || ""))
            ? String(adBtnEl.getAttribute("href") || "").trim()
            : "";
          return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">` +
            `<button type="button" class="btn-pill push" data-chan="${safeEscape(recChanDisp)}" onclick="goToRecommendedDraft(this.dataset.chan)">👇 Review &amp; Send (${safeEscape(recChanDisp.replace(/_/g, " "))})</button>` +
            (livePortalHref ? `<button type="button" class="btn-pill" data-url="${safeEscape(livePortalHref)}" onclick="copyDraftAndOpenPortal(this.dataset.url)">📋 Copy Draft &amp; Open Listing →</button>` : "") +
            `</div>`;
        })();
      recBox.style.display = "block";
    }

    if (commBox && commList && allCommitments.length > 0) {
      commList.innerHTML = allCommitments.map(cm => {
        const disabledAttr = !cm.eventId ? 'disabled title="Legacy commitment missing eventId"' : "";
        return `
          <label class="commit-item${cm.isDone ? " done" : ""}">
            <input type="checkbox" data-scout-id="${safeEscape(cm.scoutId)}" data-event-id="${safeEscape(cm.eventId)}" data-commit-idx="${cm.commitIdx}" ${cm.isDone ? "checked" : ""} ${disabledAttr} onchange="toggleServerCommitmentStatus(this)">
            <span><b>${safeEscape(cm.owner)}:</b> ${safeEscape(cm.action)}${cm.due ? ` <em style="color:var(--gold);">(${safeEscape(cm.due)})</em>` : ""}</span>
          </label>
        `;
      }).join("");
      commBox.style.display = "block";
    }

    window._currentMentionedEntities = collectedEnts;
    refreshMentionedEntitiesLinks_();
  }
  function renderDossierWithTags_(rawText, safeEscape) {
    const escaped = safeEscape(String(rawText || ""));
    return escaped
      .replace(/\[FIELD_VERBATIM\]/g, '<span class="prov-tag prov-field">[FIELD_VERBATIM]</span>')
      .replace(/\[WEB_CORROBORATED\]/g, '<span class="prov-tag prov-web">[WEB_CORROBORATED]</span>')
      .replace(/\[INFERRED\]/g, '<span class="prov-tag prov-inferred">[INFERRED]</span>')
      .replace(/\[SUPERSEDED\]/g, '<span class="prov-tag prov-superseded">[SUPERSEDED]</span>')
      .replace(/\[PRIOR_ANALYSIS\]/g, '<span class="prov-tag prov-prior">[PRIOR_ANALYSIS]</span>');
  }

  function renderWorkspaceWatchUi_(dataOpt) {
    const bar = document.getElementById("resWatchBar");
    const pill = document.getElementById("resWatchPill");
    const wMetaEl = document.getElementById("resWarmthMeta");
    const relEl = document.getElementById("resReliabilityChip");
    const objBox = document.getElementById("resObjectiveBox");
    const boostBtn = document.getElementById("btnBoostWatch");
    const passiveBtn = document.getElementById("btnPassiveWatch");
    const muteBtn = document.getElementById("btnMuteWatch");
    const unmuteBtn = document.getElementById("btnUnmuteWatch");
    const snzSel = document.getElementById("wsSnoozeSelect");

    if (dataOpt && dataOpt.warmthReason !== undefined) window._currentWarmthReason = String(dataOpt.warmthReason || "");
    if (dataOpt && dataOpt.trajectory !== undefined) window._currentTrajectory = String(dataOpt.trajectory || "");
    if (dataOpt && dataOpt.followThroughStats !== undefined) window._currentFollowThroughStats = dataOpt.followThroughStats;

    const meta = (dataOpt && dataOpt.entityMeta && typeof dataOpt.entityMeta === "object")
      ? dataOpt.entityMeta
      : (window._currentProfileMeta || {});
    const watchSt = String(meta.watchState || "PASSIVE").trim().toUpperCase();
    const snzMs = meta.snoozedUntil ? new Date(meta.snoozedUntil).getTime() : 0;
    const isSnoozed = Boolean(snzMs && !isNaN(snzMs) && snzMs > Date.now());

    if (bar && pill) {
      let pillCls = "watch-pill";
      let pillTxt = watchSt === "ACTIVE_WATCH" ? "⚡ ACTIVE WATCH" : (watchSt === "MUTED" ? "🔇 MUTED" : "PASSIVE");
      if (watchSt === "ACTIVE_WATCH") pillCls += " active-watch";
      else if (watchSt === "MUTED") pillCls += " muted";
      if (isSnoozed) {
        pillCls += " snoozed";
        pillTxt += ` · 💤 Until ${new Date(snzMs).toLocaleDateString()}`;
      }
      pill.className = pillCls;
      pill.innerText = pillTxt;
      bar.style.display = "flex";
    }

    if (boostBtn) boostBtn.style.display = (watchSt !== "ACTIVE_WATCH") ? "inline-flex" : "none";
    if (passiveBtn) passiveBtn.style.display = (watchSt === "ACTIVE_WATCH") ? "inline-flex" : "none";
    if (muteBtn) muteBtn.style.display = (watchSt !== "MUTED") ? "inline-flex" : "none";
    if (unmuteBtn) unmuteBtn.style.display = (watchSt === "MUTED") ? "inline-flex" : "none";
    if (snzSel) snzSel.value = "";

    if (wMetaEl) {
      const reasonStr = String(window._currentWarmthReason || "").trim();
      const trajStr = String(window._currentTrajectory || "").trim().toUpperCase();
      const parts = [];
      if (trajStr && trajStr !== "COLD") parts.push(trajStr);
      if (reasonStr) parts.push(reasonStr);
      if (parts.length > 0) {
        wMetaEl.innerText = parts.join(" · ");
        wMetaEl.style.display = "inline";
      } else {
        wMetaEl.innerText = "";
        wMetaEl.style.display = "none";
      }
    }

    if (relEl) {
      const fStats = window._currentFollowThroughStats;
      if (fStats && fStats.totalCount > 0 && fStats.followThroughRatio != null) {
        relEl.innerText = `🤝 Follow-Through: ${fStats.doneCount}/${fStats.totalCount} (${fStats.followThroughRatio}%)`;
        relEl.style.display = "inline-block";
      } else {
        relEl.innerText = "";
        relEl.style.display = "none";
      }
    }

    if (objBox) {
      const objStr = String(meta.objective || "").trim();
      if (objStr) {
        objBox.innerText = `🎯 Objective: ${objStr}`;
        objBox.style.display = "block";
      } else {
        objBox.innerText = "";
        objBox.style.display = "none";
      }
    }
  }

  async function setWorkspaceWatchState(nextState) {
    const reqScoutId = String(window.currentScoutId || "").trim();
    if (!reqScoutId || reqScoutId.indexOf("SCT_") !== 0) return;

    const btnIds = ["btnBoostWatch", "btnPassiveWatch", "btnMuteWatch", "btnUnmuteWatch"];
    btnIds.forEach(id => { const el = document.getElementById(id); if (el) el.disabled = true; });
    try {
      const res = await postScoutApi({
        action: "setWatchState",
        scoutId: reqScoutId,
        watchState: nextState
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to update watch state.");
      if (window.currentScoutId !== reqScoutId) return;

      if (res.entityMeta) window._currentProfileMeta = res.entityMeta;
      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      renderWorkspaceWatchUi_(res);
      const editWatchEl = document.getElementById("editWatchState");
      if (editWatchEl && res.watchState) editWatchEl.value = res.watchState;
      if (res.liveWarmth != null) {
        const wBadge = document.getElementById("resWarmthBadge");
        if (wBadge) {
          const wVal = Math.max(0, Math.min(100, Number(res.liveWarmth) || 0));
          const wCls = wVal >= 65 ? "hot" : (wVal >= 25 ? "warm" : "");
          wBadge.className = "warmth-badge" + (wCls ? (" " + wCls) : "");
          wBadge.innerText = `🔥 ${wVal}% Warmth`;
          wBadge.style.display = "inline-block";
        }
      }
      window._actionsLoadedOnce = false;
      if (typeof showToast === "function") {
        showToast(nextState === "ACTIVE_WATCH" ? "⚡ Boosted to Active Watch!" : (nextState === "MUTED" ? "🔇 Muted permanently from proactive triggers." : "↺ Set to Passive."));
      }
    } catch (err) {
      alert("⚠️ Watch state notice: " + (err && err.message ? err.message : err));
    } finally {
      btnIds.forEach(id => { const el = document.getElementById(id); if (el) el.disabled = false; });
    }
  }

  async function snoozeWorkspaceFromSelect(selectEl) {
    if (!selectEl) return;
    const rawVal = String(selectEl.value || "").trim();
    if (rawVal === "") return;
    const reqScoutId = String(window.currentScoutId || "").trim();
    if (!reqScoutId || reqScoutId.indexOf("SCT_") !== 0) { selectEl.value = ""; return; }

    const daysNum = Number(rawVal);
    selectEl.disabled = true;
    try {
      const payload = (daysNum === 0)
        ? { action: "snoozeScoutAction", scoutId: reqScoutId, clear: true }
        : { action: "snoozeScoutAction", scoutId: reqScoutId, days: daysNum };
      const res = await postScoutApi(payload);
      if (!res || !res.ok) throw new Error((res && res.error) || "Snooze failed.");
      if (window.currentScoutId !== reqScoutId) return;

      if (res.entityMeta) window._currentProfileMeta = res.entityMeta;
      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      renderWorkspaceWatchUi_({ entityMeta: window._currentProfileMeta });
      window._actionsLoadedOnce = false;
      if (typeof showToast === "function") {
        showToast(daysNum === 0 ? "↺ Snooze cleared." : `💤 Snoozed for ${daysNum} days.`);
      }
    } catch (err) {
      alert("⚠️ Snooze notice: " + (err && err.message ? err.message : err));
    } finally {
      selectEl.disabled = false;
      selectEl.value = "";
    }
  }

  async function runDeepReconWorkspace() {
    const btn = document.getElementById("btnDeepRecon");
    const reqScoutId = String(window.currentScoutId || "").trim();
    if (!btn || btn.disabled || !reqScoutId || reqScoutId.indexOf("SCT_") !== 0) return;

    const curObj = String((window._currentProfileMeta && window._currentProfileMeta.objective) || "").trim();
    const objPrompt = window.prompt("Investigation Objective for Deep Recon (optional — press OK to run, Cancel to abort):", curObj);
    if (objPrompt === null) return;

    const orig = btn.innerText;
    btn.disabled = true;
    btn.innerText = "⏳ Recon...";
    try {
      const res = await postScoutApi({
        action: "deepReconScout",
        scoutId: reqScoutId,
        objective: String(objPrompt || "").trim().slice(0, 200),
        forceRefresh: true
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Deep Recon failed.");

      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      window._actionsLoadedOnce = false;
      if (window.currentScoutId === reqScoutId) {
        const backBtn = document.getElementById("btnBackToPipeline");
        const wasFromPipeline = Boolean(backBtn && backBtn.style.display !== "none");
        renderCandidateProfile(res, {
          preservePipelineCache: true,
          fromPipeline: wasFromPipeline,
          initialTab: "intel",
          skipScroll: true
        });
      }
      if (typeof showToast === "function") showToast("🕵️ Deep Recon Matrix updated!");
    } catch (err) {
      alert("⚠️ Deep Recon notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = orig;
    }
  }
function renderNetworkOverlaps_(overlapsArr) {
    const box = document.getElementById("resNetworkOverlapBox");
    const listEl = document.getElementById("resNetworkOverlapList");
    if (!box || !listEl) return;

    const list = Array.isArray(overlapsArr) ? overlapsArr : [];
    if (!list.length) {
      listEl.innerHTML = "";
      box.style.display = "none";
      return;
    }

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    const curMeta = (window._currentProfileMeta && typeof window._currentProfileMeta === "object") ? window._currentProfileMeta : {};
    const linkedIds = new Set(
      (Array.isArray(curMeta.connectedTo) ? curMeta.connectedTo : []).map(e => e && e.scoutId).filter(Boolean)
    );
    if (curMeta.introducedBy && curMeta.introducedBy.scoutId) {
      linkedIds.add(curMeta.introducedBy.scoutId);
    }

    listEl.innerHTML = list.map(it => {
      if (!it || !it.scoutId) return "";
      const sidEsc = safeEscape(it.scoutId);
      const reasonsArr = Array.isArray(it.reasons) ? it.reasons : [];
      const reasonsStr = reasonsArr.join(" · ");
      const isDirect = linkedIds.has(it.scoutId) || reasonsArr.some(r => String(r || "").indexOf("Direct:") === 0);
      return `
        <div class="overlap-item">
          <button type="button" class="overlap-open-btn" data-scout-id="${sidEsc}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true })">
            <div><strong>${safeEscape(it.name || "Contact")}</strong> <span class="domain-chip">${safeEscape(String(it.primaryDomain || "GENERAL").replace(/_/g, " "))}</span></div>
            ${reasonsStr ? `<div class="overlap-reasons">${safeEscape(reasonsStr)}</div>` : ""}
          </button>
          <div class="overlap-item-actions">
            ${!isDirect ? `<button type="button" class="btn-pill push" data-scout-id="${sidEsc}" onclick="confirmOverlapEdge(this.dataset.scoutId, this)" title="Verify and save connection to graph">🔗 Link Edge</button>` : ""}
            ${(!isDirect && it.bestBridgeScoutId) ? `<button type="button" class="btn-pill" data-connector-id="${safeEscape(it.bestBridgeScoutId)}" data-target-name="${safeEscape(it.name || "Contact")}" onclick="openAskIntroDraft(this.dataset.connectorId, this.dataset.targetName, this)" title="Draft a warm intro request to ${safeEscape(it.bestBridgeName || "connector")}">🤝 Ask Intro</button>` : ""}
            <button type="button" class="btn-pill" data-scout-id="${sidEsc}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true })">Open →</button>
          </div>
        </div>
      `;
    }).filter(Boolean).join("");

    box.style.display = listEl.innerHTML ? "block" : "none";
  }
async function confirmOverlapEdge(targetScoutId, btnEl) {
    const reqScoutId = String(window.currentScoutId || "").trim();
    const cleanTarget = String(targetScoutId || "").trim();
    if (!reqScoutId || reqScoutId.indexOf("SCT_") !== 0 || !cleanTarget || cleanTarget.indexOf("SCT_") !== 0 || reqScoutId === cleanTarget) return;
    if (btnEl && btnEl.disabled) return;

    const orig = btnEl ? btnEl.innerText : "🔗 Link Edge";
    if (btnEl) { btnEl.disabled = true; btnEl.innerText = "⏳ Linking..."; }

    try {
      const res = await postScoutApi({
        action: "updateScoutProfile",
        scoutId: reqScoutId,
        appendConnectedTo: [{ scoutId: cleanTarget, relType: "COLLEAGUE" }]
      });
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to save graph edge.");
      if (typeof cachedNetworkPulse !== "undefined") {
        cachedNetworkPulse = null;
        cachedPulseMandate = "";
      }
      if (typeof syncCandidateCacheFromProfileRes_ === "function") syncCandidateCacheFromProfileRes_(res);
      if (window.currentScoutId === reqScoutId && typeof renderCandidateProfile === "function") {
        const backBtn = document.getElementById("btnBackToPipeline");
        renderCandidateProfile(res, {
          preservePipelineCache: true,
          fromPipeline: Boolean(backBtn && backBtn.style.display !== "none"),
          skipScroll: true
        });
      }
      if (typeof showToast === "function") showToast("🔗 Connection verified & saved to graph!");
    } catch (err) {
      alert("⚠️ Graph edge notice: " + (err && err.message ? err.message : err));
      if (btnEl) { btnEl.disabled = false; btnEl.innerText = orig; }
    }
  }
async function openAskIntroDraft(connectorId, targetName, btnEl) {
    const cleanConn = String(connectorId || "").trim();
    const cleanTarget = String(targetName || "this contact").trim();
    if (!cleanConn || cleanConn.indexOf("SCT_") !== 0) return;

    const ok = await openDeepLinkedScoutProfile_(cleanConn, { fromPipeline: true, initialTab: "act", triggerBtn: btnEl });
    if (!ok) return;

    const connName = (document.getElementById("resName")?.innerText || "").trim();
    const first = connName ? connName.split(/\s+/)[0] : "";
    const isIt = /^\s*(\+39|0039)/.test(String(currentPhone || "")) || /\.it$/i.test(String(currentEmail || ""));
    const introDraft = isIt
      ? `Ciao${first ? " " + first : ""}, spero tutto bene! Ho notato che conosci ${cleanTarget} — ti dispiacerebbe metterci in contatto con una breve presentazione? Grazie mille.`
      : `Hi${first ? " " + first : ""}, hope you're well! I noticed you know ${cleanTarget} — would you be open to making a quick warm intro when convenient? Appreciate it.`;

    const chanKey = (typeof currentActiveChannel === "string" && currentActiveChannel) ? currentActiveChannel : "whatsapp";
    if (typeof activeDrafts === "object" && activeDrafts) activeDrafts[chanKey] = introDraft;
    const draftEl = document.getElementById("draftContent");
    if (draftEl) {
      draftEl.value = introDraft;
      if (typeof updateWordCount === "function") updateWordCount();
      draftEl.scrollIntoView({ behavior: "smooth", block: "center" });
      draftEl.focus();
    }
    if (typeof showToast === "function") showToast(`🤝 Intro draft ready for ${connName || cleanConn}!`);
  }

async function draftFromNextMove(useCurrentTab = false, tweakOpts = null) {
    const moveBtn = document.getElementById("btnDraftFromMove");
    const tabBtn = document.getElementById("btnDraftThisTab");
    const tweakBtn = document.getElementById("btnTweakDraft");
    const isTweak = Boolean(tweakOpts && tweakOpts.currentDraft && tweakOpts.tweakInstruction);
    const activeBtn = isTweak ? (tweakBtn || moveBtn) : (useCurrentTab ? (tabBtn || moveBtn) : (moveBtn || tabBtn));
    const reqScoutId = String(window.currentScoutId || "").trim();
    if (!activeBtn || activeBtn.disabled || (moveBtn && moveBtn.disabled) || (tabBtn && tabBtn.disabled) || (tweakBtn && tweakBtn.disabled) || !reqScoutId || reqScoutId.indexOf("SCT_") !== 0) return;

    const orig = activeBtn.innerText;
    if (moveBtn) moveBtn.disabled = true;
    if (tabBtn) tabBtn.disabled = true;
    if (tweakBtn) tweakBtn.disabled = true;
    activeBtn.innerText = isTweak ? "⏳ Rewriting..." : "⏳ Drafting...";

    try {
      const reqPayload = {
        action: "draftFromNextMove",
        scoutId: reqScoutId
      };
      if ((useCurrentTab || isTweak) && typeof currentActiveChannel === "string" && currentActiveChannel) {
        reqPayload.channel = currentActiveChannel;
      }
      if (isTweak) {
        reqPayload.currentDraft = String(tweakOpts.currentDraft).slice(0, 2000);
        reqPayload.tweakInstruction = String(tweakOpts.tweakInstruction).slice(0, 300);
      }
      const langVal = String(document.getElementById("draftLangSelect")?.value || "").trim().toLowerCase();
      if (langVal) reqPayload.lang = langVal;
      const res = await postScoutApi(reqPayload);
      if (!res || !res.ok || !res.draft) throw new Error((res && res.error) || "Could not generate draft.");
      if (window.currentScoutId !== reqScoutId) return;

      const uiChan = (res.uiChannel === "email" || res.uiChannel === "instagram_dm") ? res.uiChannel : "whatsapp";
      if (typeof activeDrafts === "object" && activeDrafts) {
        activeDrafts[uiChan] = String(res.draft);
      }
      if (typeof switchChannel === "function") {
        switchChannel(uiChan);
      } else {
        const draftEl = document.getElementById("draftContent");
        if (draftEl) draftEl.value = String(res.draft);
      }
      if (isTweak && res.aiGenerated !== false) {
        const twIn = document.getElementById("draftTweakInput");
        if (twIn) twIn.value = "";
      }
      const draftBox = document.getElementById("draftContent");
      if (draftBox) draftBox.focus();
      if (typeof showToast === "function") {
        if (isTweak && res.aiGenerated === false) {
          showToast("⚠️ AI busy — kept your current draft.");
        } else {
          showToast(res.aiGenerated === false
            ? "✉️ Template draft ready (AI busy)."
            : (isTweak ? "✨ Draft refined!" : (`✉️ Draft ready${res.focusUsed ? (" · " + res.focusUsed) : ""}!`)));
        }
      }
    } catch (err) {
      alert("⚠️ Draft notice: " + (err && err.message ? err.message : err));
    } finally {
      if (moveBtn) moveBtn.disabled = false;
      if (tabBtn) tabBtn.disabled = false;
      if (tweakBtn) tweakBtn.disabled = false;
      activeBtn.innerText = orig;
    }
  }

  function tweakCurrentDraft() {
    const draftText = String(document.getElementById("draftContent")?.value || "").trim();
    const twIn = document.getElementById("draftTweakInput");
    const instr = String(twIn?.value || "").trim();
    if (!draftText) {
      alert("Generate or write a draft first before asking for a rewrite.");
      return;
    }
    if (!instr) {
      if (twIn) twIn.focus();
      alert("Enter a short tweak instruction (e.g. shorter, informal tu, ask about budget).");
      return;
    }
    draftFromNextMove(true, { currentDraft: draftText, tweakInstruction: instr });
  }

function sanitizeBriefText_(rawText) {
    const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
    const kept = [];
    for (let i = 0; i < lines.length; i++) {
      let ln = lines[i];
      if (/\[SUPERSEDED\]/i.test(ln)) continue;
      ln = ln
        .replace(/\[(FIELD_VERBATIM|WEB_CORROBORATED|INFERRED|SUPERSEDED|PRIOR_ANALYSIS)\]\s*/gi, "")
        .replace(/\bSCT_[A-Z0-9]{4,20}\b/gi, "")
        .replace(/\bgw_[a-z0-9_-]{4,}\b/gi, "")
        .replace(/https?:\/\/\S*screener\.html\S*/gi, "")
        .replace(/\bWOV_CASTING\b/gi, "")
        .replace(/\bSCOUT_DECISION_RUBRIC\b/gi, "")
        .replace(/\bSCOUT_INTELLIGENCE_DB\b/gi, "")
        .replace(/\b(potentialScore|liveWarmth|warmthReason|activeScopes)\b/gi, "")
        .replace(/\bassisting\s+Claudio\b/gi, "assisting the Principal")
        .replace(/\bways\s+Claudio\s+brings\s+value\b/gi, "ways our advisory team brings value")
        .replace(/\bClaudio\s+brings\b/gi, "our advisory team brings")
        .replace(/\bClaudio(?:'s|’s)\b/gi, "the Principal's")
        .replace(/\b(for|to|with)\s+Claudio\b/gi, "$1 the Principal")
        .replace(/\bClaudio\b/gi, "the Principal")
        .replace(/\(\s*\)/g, "")
        .replace(/[ \t]{2,}/g, " ")
        .trimEnd();
      kept.push(ln);
    }
    return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  function buildSanitizedClientBrief_() {
    const reqSid = String(window.currentScoutId || "").trim();
    const src = (window._currentBriefSourceData && window._currentBriefSourceData.scoutId === reqSid)
      ? window._currentBriefSourceData
      : null;
    if (!src) return "";

    const meta = (window._currentProfileMeta && typeof window._currentProfileMeta === "object") ? window._currentProfileMeta : {};
    const titleStr = sanitizeBriefText_(document.getElementById("briefTitleInput")?.value || "") || "Intelligence Brief";
    const framingStr = sanitizeBriefText_(document.getElementById("briefFramingInput")?.value || "") || "Principal / Advisory Team";
    const incSources = Boolean(document.getElementById("briefIncSources")?.checked);
    const incClaims = Boolean(document.getElementById("briefIncClaims")?.checked);
    const incProbes = Boolean(document.getElementById("briefIncProbes")?.checked);
    const incFollow = Boolean(document.getElementById("briefIncFollowThrough")?.checked);
    const incFooter = Boolean(document.getElementById("briefIncFooter")?.checked);

    const out = [];
    out.push(`# ${titleStr}`);
    out.push("");
    out.push(`**Subject:** ${sanitizeBriefText_(src.name)}`);
    out.push(`**Prepared For:** ${framingStr}`);
    out.push(`**Date:** ${new Date().toISOString().slice(0, 10)}`);

    const contactBits = [];
    if (src.handle) contactBits.push(src.handle);
    if (src.email) contactBits.push(src.email);
    if (src.phone) contactBits.push(src.phone);
    if (meta.locationTag) contactBits.push(sanitizeBriefText_(meta.locationTag));
    if (src.primaryDomain && src.primaryDomain !== "GENERAL") contactBits.push(src.primaryDomain.replace(/_/g, " "));
    if (contactBits.length) {
      out.push(`**Profile:** ${contactBits.join(" · ")}`);
    }

    out.push("");
    out.push("## Strategic Synthesis");
    out.push(sanitizeBriefText_(src.dossier) || "No synthesis recorded yet.");

    if (incClaims && Array.isArray(meta.claimsToVerify) && meta.claimsToVerify.length > 0) {
      const claimLines = [];
      meta.claimsToVerify.forEach(cl => {
        if (!cl || !cl.claim) return;
        const st = String(cl.status || "UNVERIFIED").toUpperCase();
        if (st === "DISMISSED") return;
        const cTxt = sanitizeBriefText_(cl.claim);
        const nTxt = cl.note ? sanitizeBriefText_(cl.note) : "";
        if (cTxt) {
          claimLines.push(`- **[${st}]** ${cTxt}${nTxt ? ` — ${nTxt}` : ""}`);
        }
      });
      if (claimLines.length) {
        out.push("");
        out.push("## Claims & Verification Status");
        out.push(claimLines.join("\n"));
      }
    }

    const serpConf = String(meta.serpMatchConfidence || "").trim().toUpperCase();
    const verifiedLinks = (incSources && serpConf === "HIGH" && Array.isArray(meta.sourceLinks))
      ? meta.sourceLinks.filter(s => s && /^https?:\/\//i.test(String(s.url || "").trim()))
      : [];
    if (verifiedLinks.length > 0) {
      out.push("");
      out.push("## Verified Public Sources");
      verifiedLinks.forEach(s => {
        const sTitle = sanitizeBriefText_(String(s.title || s.url).slice(0, 100)) || "Public Source";
        out.push(`- ${sTitle}: ${String(s.url).trim()}`);
      });
    }

    if (incProbes && Array.isArray(src.probes) && src.probes.length > 0) {
      const probeLines = src.probes.map(p => {
        const txt = (typeof p === "string") ? p : (p?.suggested_human_experiment || p?.uncertainty || "");
        const cleanP = sanitizeBriefText_(txt);
        return cleanP ? `- ${cleanP}` : "";
      }).filter(Boolean);
      if (probeLines.length) {
        out.push("");
        out.push("## Targeted Diligence Questions");
        out.push(probeLines.join("\n"));
      }
    }

    const fStats = window._currentFollowThroughStats;
    if (incFollow && fStats && fStats.totalCount > 0 && fStats.followThroughRatio != null) {
      out.push("");
      out.push("## Commitment Follow-Through");
      out.push(`- Completed ${fStats.doneCount} of ${fStats.totalCount} tracked commitments (${fStats.followThroughRatio}%).`);
    }

    if (incFooter) {
      out.push("");
      out.push("---");
      out.push("Prepared with AI-assisted research synthesis; reviewed and verified by Principal.");
    }

    return out.join("\n").trim();
  }

  function clampCleanPhrase_(rawStr, maxLen) {
    const s = String(rawStr || "").replace(/\s+/g, " ").trim();
    if (!s || s.length <= maxLen) return s;
    let cut = s.slice(0, maxLen);
    const lastSpace = cut.lastIndexOf(" ");
    if (lastSpace > Math.floor(maxLen * 0.55)) {
      cut = cut.slice(0, lastSpace);
    }
    cut = cut.replace(/[,;:\-(/]+$/, "").trim();
    const openParens = (cut.match(/\(/g) || []).length;
    const closeParens = (cut.match(/\)/g) || []).length;
    if (openParens > closeParens) {
      const lastOpen = cut.lastIndexOf("(");
      if (lastOpen > Math.floor(maxLen * 0.4)) {
        cut = cut.slice(0, lastOpen).replace(/[,;:\-(/]+$/, "").trim();
      } else {
        cut += ")";
      }
    }
    return cut + "…";
  }

  function extractShortlistLeverage_(rawSummary) {
    const cleaned = sanitizeBriefText_(String(rawSummary || ""));
    if (!cleaned) return "";
    const lines = cleaned.split("\n").map(l => l.replace(/^[-*•#]+\s*/, "").trim()).filter(Boolean);
    const isEmptyHeader = ln => /^(?:🎯|⚖️|🚩|🤝|📈)?\s*\*{0,2}[A-Z][A-Z\s,&/]{3,48}\*{0,2}\s*:?\s*$/.test(ln);
    const substantive = lines.filter(ln => !isEmptyHeader(ln) && !/^single snapshot/i.test(ln));
    if (!substantive.length) return "";
    const pref = substantive.find(ln => /(MUTUAL LEVERAGE|INCENTIVES|DECISION AUTHORITY|opportunity|collab|partner|budget|role)/i.test(ln)) || substantive[0];
    return pref.replace(/\*{1,2}/g, "").replace(/^(?:🎯|⚖️|🚩|🤝|📈)\s*[^:]{3,45}:\s*/i, "").replace(/\|/g, "/").trim();
  }

  function getEligibleMandateShortlist_() {
    if (typeof getFilteredCandidates !== "function") return [];
    const gdprRe = /(OPT(ED)?_?OUT|TAKEDOWN|REVOKED|ERASED|DELETED)/i;
    return getFilteredCandidates().filter(c => {
      if (!c || !c.scoutId) return false;
      const st = String(c.engagementStage || c.nurtureStatus || "").trim().toUpperCase();
      if (st === "ARCHIVED") return false;
      const blob = st + " " + String(c.encounterContext || "") + " " + JSON.stringify(c.entityMeta || {});
      return !gdprRe.test(blob);
    }).slice(0, 15);
  }

  function buildMandateShortlistBrief_() {
    const list = getEligibleMandateShortlist_();
    if (!list.length) return "";

    const cleanCell = v => sanitizeBriefText_(String(v || "")).replace(/\s+/g, " ").replace(/\|/g, "/").trim();
    const titleStr = cleanCell(document.getElementById("briefTitleInput")?.value || "") || "Mandate Shortlist Brief";
    const framingStr = cleanCell(document.getElementById("briefFramingInput")?.value || "") || "Principal / Advisory Team";
    const incClaims = Boolean(document.getElementById("briefIncClaims")?.checked);
    const incProbes = Boolean(document.getElementById("briefIncProbes")?.checked);
    const incFooter = Boolean(document.getElementById("briefIncFooter")?.checked);

    const out = [];
    out.push(`# ${titleStr}`);
    out.push("");
    out.push(`**Mandate Scope:** ${cleanCell(window._currentBriefMandateLabel || "Active Mandate")}`);
    out.push(`**Prepared For:** ${framingStr}`);
    out.push(`**Date:** ${new Date().toISOString().slice(0, 10)} · **Candidates Reviewed:** ${list.length}`);
    out.push("");

    const headers = ["Subject", "Domain & Location"];
    if (incClaims) headers.push("Verification Status");
    headers.push("Key Leverage & Context");
    if (incProbes) headers.push("Next Diligence Probe");

    out.push("| " + headers.join(" | ") + " |");
    out.push("| " + headers.map(() => "---").join(" | ") + " |");

    list.forEach(c => {
      const meta = (c.entityMeta && typeof c.entityMeta === "object") ? c.entityMeta : {};
      const subj = cleanCell(c.fullName || "Subject") || "Subject";
      const dom = (typeof getCandidateDomain === "function") ? getCandidateDomain(c) : (c.primaryDomain || "GENERAL");
      const domLoc = [dom !== "GENERAL" ? dom.replace(/_/g, " ") : "", meta.locationTag || ""].filter(Boolean).map(cleanCell).join(" · ") || "General";

      const rowCells = [subj, domLoc];

      if (incClaims) {
        const claims = Array.isArray(meta.claimsToVerify) ? meta.claimsToVerify : [];
        const contradictions = claims.filter(cl => cl && String(cl.status || "").toUpperCase() === "CONTRADICTION").length;
        const corroborated = claims.filter(cl => cl && String(cl.status || "").toUpperCase() === "CORROBORATED").length;
        const serpHigh = String(meta.serpMatchConfidence || "").toUpperCase() === "HIGH";
        let verifStr = serpHigh ? "Web verified (HIGH)" : "Field-only / Unverified";
        if (contradictions > 0) verifStr = `${contradictions} contradiction(s) flagged`;
        else if (corroborated > 0) verifStr = `${corroborated} claim(s) corroborated`;
        rowCells.push(cleanCell(verifStr));
      }

      const rawSummary = String(c.livingDossier || c.reconDossier || c.encounterContext || "").trim();
      const levTxt = extractShortlistLeverage_(rawSummary) || "Pending deeper context";
      rowCells.push(clampCleanPhrase_(levTxt, 145));

      if (incProbes) {
        const probesArr = Array.isArray(c.activeProbes) ? c.activeProbes : [];
        const p0 = probesArr[0];
        const pTxt = (typeof p0 === "string") ? p0 : ((p0 && (p0.suggested_human_experiment || p0.uncertainty)) || "");
        rowCells.push(clampCleanPhrase_(cleanCell(pTxt), 110) || "Confirm core availability & priorities");
      }

      out.push("| " + rowCells.join(" | ") + " |");
    });

    if (incFooter) {
      out.push("");
      out.push("---");
      out.push("Prepared with AI-assisted research synthesis; reviewed and verified by Principal.");
    }

    return out.join("\n").trim();
  }

  function refreshClientBriefPreview_() {
    const ta = document.getElementById("briefPreviewTextarea");
    if (!ta) return;
    ta.value = (window._activeBriefMode === "MANDATE_SHORTLIST")
      ? buildMandateShortlistBrief_()
      : buildSanitizedClientBrief_();
  }

  function openClientBriefModal() {
    const reqSid = String(window.currentScoutId || "").trim();
    const src = (window._currentBriefSourceData && window._currentBriefSourceData.scoutId === reqSid)
      ? window._currentBriefSourceData
      : null;
    if (!reqSid || !src) {
      alert("Open a contact profile first.");
      return;
    }

    window._activeBriefMode = "SINGLE";
    window._currentBriefMandateLabel = "";

    const meta = (window._currentProfileMeta && typeof window._currentProfileMeta === "object") ? window._currentProfileMeta : {};
    const tags = Array.isArray(window._currentEngagementTags) ? window._currentEngagementTags : [];
    const titleEl = document.getElementById("briefTitleInput");
    const activeScopes = Array.isArray(meta.activeScopes) ? meta.activeScopes : [];
    const regMap = (window._scopeRegistryMap && typeof window._scopeRegistryMap === "object") ? window._scopeRegistryMap : {};
    let lensLabel = "";
    for (let si = 0; si < activeScopes.length; si++) {
      const scId = String(activeScopes[si] || "").trim().toUpperCase();
      if (!scId || scId === "GENERAL") continue;
      if (scId === "WOV_CASTING") {
        lensLabel = "Talent Evaluation";
        continue;
      }
      lensLabel = (regMap[scId] && regMap[scId].label) ? String(regMap[scId].label).trim() : scId.replace(/_/g, " ");
      break;
    }
    if (titleEl) {
      const baseTitle = lensLabel ? `${lensLabel} Brief` : "Intelligence Brief";
      titleEl.value = tags.length ? `${baseTitle} — ${tags[0]}` : baseTitle;
    }
    const tipEl = document.getElementById("briefDeepReconTip");
    if (tipEl) {
      const hasMatrix = /INCENTIVES|DECISION AUTHORITY|CONTRADICTIONS|MUTUAL LEVERAGE/i.test(src.dossier || "");
      tipEl.style.display = hasMatrix ? "none" : "block";
    }

    const serpConf = String(meta.serpMatchConfidence || "").trim().toUpperCase();
    const hasHighSources = serpConf === "HIGH" && Array.isArray(meta.sourceLinks) && meta.sourceLinks.some(s => s && /^https?:\/\//i.test(String(s.url || "").trim()));
    const srcCb = document.getElementById("briefIncSources");
    const srcWrap = document.getElementById("briefIncSourcesWrap");
    if (srcCb) {
      srcCb.disabled = !hasHighSources;
      srcCb.checked = hasHighSources;
    }
    if (srcWrap) {
      srcWrap.style.display = "inline-flex";
      srcWrap.title = hasHighSources
        ? "Verified high-confidence public links"
        : "Disabled: web sources are not HIGH-confidence verified (namesake safety)";
      srcWrap.style.opacity = hasHighSources ? "1" : "0.55";
    }

    const fStats = window._currentFollowThroughStats;
    const hasFollow = Boolean(fStats && fStats.totalCount > 0 && fStats.followThroughRatio != null);
    const followWrap = document.getElementById("briefIncFollowWrap");
    const followCb = document.getElementById("briefIncFollowThrough");
    if (followWrap) followWrap.style.display = hasFollow ? "inline-flex" : "none";
    if (followCb) followCb.checked = hasFollow;

    refreshClientBriefPreview_();
    const modal = document.getElementById("clientBriefModal");
    if (modal) modal.style.display = "flex";
  }

  function openMandateBriefModal() {
    const list = getEligibleMandateShortlist_();
    if (!list.length) {
      alert("No active non-archived contacts in the current Mandate view.");
      return;
    }

    const rawMandate = String((typeof pipelineFilterState !== "undefined" && pipelineFilterState.mandate) || "ALL").trim();
    const mandateLbl = (rawMandate === "__RESTRICTED__") ? "Client-Restricted" : rawMandate;

    window._activeBriefMode = "MANDATE_SHORTLIST";
    window._currentBriefMandateLabel = mandateLbl;

    const titleEl = document.getElementById("briefTitleInput");
    if (titleEl) {
      titleEl.value = (mandateLbl && mandateLbl !== "ALL") ? `Mandate Shortlist — ${mandateLbl}` : "Mandate Shortlist Brief";
    }

    const tipEl = document.getElementById("briefDeepReconTip");
    if (tipEl) tipEl.style.display = "none";
    const srcWrap = document.getElementById("briefIncSourcesWrap");
    if (srcWrap) srcWrap.style.display = "none";
    const followWrap = document.getElementById("briefIncFollowWrap");
    if (followWrap) followWrap.style.display = "none";

    refreshClientBriefPreview_();
    const modal = document.getElementById("clientBriefModal");
    if (modal) modal.style.display = "flex";
  }

  function closeClientBriefModal() {
    window._activeBriefMode = "SINGLE";
    const srcWrap = document.getElementById("briefIncSourcesWrap");
    if (srcWrap) srcWrap.style.display = "inline-flex";
    const modal = document.getElementById("clientBriefModal");
    if (modal) modal.style.display = "none";
  }

  async function copyClientBriefMarkdown() {
    const mdText = String(document.getElementById("briefPreviewTextarea")?.value || "").trim();
    if (!mdText) {
      if (typeof showToast === "function") showToast("Brief is empty.");
      return;
    }
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(mdText);
      if (typeof showToast === "function") showToast("📋 Client Brief Markdown copied!");
    } catch (err) {
      window.prompt("Copy Client Brief (Markdown):", mdText);
    }
  }

  function downloadClientBriefMarkdown() {
    const mdText = String(document.getElementById("briefPreviewTextarea")?.value || "").trim();
    if (!mdText) return;
    const isShortlist = (window._activeBriefMode === "MANDATE_SHORTLIST");
    const baseRaw = isShortlist ? (window._currentBriefMandateLabel || "mandate") : (window._currentBriefSourceData?.name || "contact");
    const safeSlug = String(baseRaw).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const prefix = isShortlist ? "mandate_shortlist" : "client_brief";
    const fname = `${prefix}_${safeSlug || "export"}_${new Date().toISOString().slice(0, 10)}.md`;
    const blob = new Blob([mdText], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (typeof showToast === "function") showToast("⬇️ Downloaded .md brief!");
  }

  function renderSafeBriefInline_(rawLine, safeEscape) {
    const urlRe = /(https?:\/\/[^\s<>"')]+)/gi;
    const renderBoldAndText = seg => {
      const parts = String(seg || "").split(/\*\*([^*]+)\*\*/g);
      return parts.map((p, idx) => (idx % 2 === 1) ? `<strong>${safeEscape(p)}</strong>` : safeEscape(p)).join("");
    };
    let outHtml = "";
    let lastIdx = 0;
    let m;
    while ((m = urlRe.exec(rawLine)) !== null) {
      if (m.index > lastIdx) outHtml += renderBoldAndText(rawLine.slice(lastIdx, m.index));
      const cleanUrl = String(m[1]).replace(/[.,;:!?]+$/, "");
      const trail = String(m[1]).slice(cleanUrl.length);
      outHtml += `<a href="${safeEscape(cleanUrl)}" target="_blank" rel="noopener noreferrer">${safeEscape(cleanUrl)}</a>${safeEscape(trail)}`;
      lastIdx = m.index + m[0].length;
    }
    if (lastIdx < rawLine.length) outHtml += renderBoldAndText(rawLine.slice(lastIdx));
    return outHtml;
  }

  function printClientBriefPdf() {
    const mdText = String(document.getElementById("briefPreviewTextarea")?.value || "").trim();
    const printEl = document.getElementById("clientBriefPrintArea");
    if (!mdText || !printEl) return;

    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    const lines = mdText.replace(/\r\n/g, "\n").split("\n");
    const htmlOut = [];
    let inList = false;
    let afterHr = false;
    let tableRows = [];
    const closeList = () => {
      if (inList) { htmlOut.push("</ul>"); inList = false; }
    };
    const flushTable = () => {
      if (!tableRows.length) return;
      const parseCells = ln => ln.replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
      const headCells = parseCells(tableRows[0]);
      htmlOut.push(`<table><thead><tr>${headCells.map(c => `<th>${renderSafeBriefInline_(c, safeEscape)}</th>`).join("")}</tr></thead><tbody>`);
      for (let ti = 1; ti < tableRows.length; ti++) {
        if (/^\|?[\s\-:|]+\|?$/.test(tableRows[ti])) continue;
        const rCells = parseCells(tableRows[ti]);
        htmlOut.push(`<tr>${headCells.map((_, ci) => `<td>${renderSafeBriefInline_(rCells[ci] || "", safeEscape)}</td>`).join("")}</tr>`);
      }
      htmlOut.push("</tbody></table>");
      tableRows = [];
    };

    lines.forEach(rawLine => {
      const line = rawLine.trim();
      if (!line) {
        closeList();
        flushTable();
        return;
      }
      if (line.charAt(0) === "|" && line.indexOf("|", 1) !== -1) {
        closeList();
        tableRows.push(line);
        return;
      }
      flushTable();
      if (/^---+$/.test(line)) {
        closeList();
        htmlOut.push("<hr>");
        afterHr = true;
        return;
      }
      if (line.indexOf("# ") === 0) {
        closeList();
        htmlOut.push(`<h1>${renderSafeBriefInline_(line.slice(2), safeEscape)}</h1>`);
        return;
      }
      if (line.indexOf("## ") === 0) {
        closeList();
        htmlOut.push(`<h2>${renderSafeBriefInline_(line.slice(3), safeEscape)}</h2>`);
        return;
      }
      if (/^[-•]\s+/.test(line)) {
        if (!inList) { htmlOut.push("<ul>"); inList = true; }
        htmlOut.push(`<li>${renderSafeBriefInline_(line.replace(/^[-•]\s+/, ""), safeEscape)}</li>`);
        return;
      }
      closeList();
      if (afterHr) {
        htmlOut.push(`<p class="brief-print-footer">${renderSafeBriefInline_(line, safeEscape)}</p>`);
      } else {
        htmlOut.push(`<p>${renderSafeBriefInline_(line, safeEscape)}</p>`);
      }
    });
    closeList();
    flushTable();
    
    printEl.innerHTML = htmlOut.join("");
    window.print();
  }
function renderLatestDelta_(data) {
    const box = document.getElementById("resLatestDeltaBox");
    const metaEl = document.getElementById("resLatestDeltaMeta");
    const textEl = document.getElementById("resLatestDeltaText");
    if (!box || !metaEl || !textEl) return;

    const chron = Array.isArray(data && data.chronicle) ? data.chronicle : [];
    if (chron.length < 2) {
      metaEl.innerText = "";
      textEl.innerText = "";
      box.style.display = "none";
      return;
    }

    let deltaMeta = "";
    let deltaText = "";

    const dossierStr = String((data && data.dossier) || "");
    const shiftM = dossierStr.match(/(?:^|\n)\s*(?:[-*•]\s*)?(?:📈\s*)?\*{0,2}POSITION SHIFTS\*{0,2}\s*:\s*([\s\S]*?)(?=\n\s*(?:[-*•]\s*)?(?:🎯|⚖️|🚩|🤝|📈)|$)/i);
    if (shiftM && shiftM[1]) {
      const cleanShift = String(shiftM[1]).replace(/\s+/g, " ").trim();
      if (cleanShift && !/^(single snapshot|no prior delta|none|n\/a)/i.test(cleanShift)) {
        deltaMeta = "Position Shift";
        deltaText = cleanShift.slice(0, 320);
      }
    }

    if (!deltaText) {
      let latestEv = null;
      for (let i = chron.length - 1; i >= 0; i--) {
        const ev = chron[i];
        if (!ev || typeof ev !== "object") continue;
        if (String(ev.eventType || "").toUpperCase() === "PROFILE_MERGED" && i > 0) continue;
        const snippet = String(ev.extractedContent || ev.inputNotes || "").replace(/\s+/g, " ").trim();
        if (snippet) {
          latestEv = ev;
          deltaText = snippet.slice(0, 280) + (snippet.length > 280 ? "..." : "");
          break;
        }
      }
      if (latestEv) {
        const d = latestEv.timestamp ? new Date(latestEv.timestamp) : null;
        const dLabel = (d && !isNaN(d.getTime())) ? d.toLocaleDateString() : "";
        const tLabel = String(latestEv.eventType || "UPDATE").replace(/_/g, " ");
        deltaMeta = [tLabel, dLabel].filter(Boolean).join(" · ");
      }
    }

    if (!deltaText) {
      metaEl.innerText = "";
      textEl.innerText = "";
      box.style.display = "none";
      return;
    }

    metaEl.innerText = deltaMeta;
    textEl.innerText = deltaText;
    box.style.display = "block";
  }

  // =========================================================================
  // 🎯 CANDIDATE PROFILE RENDERER (Hardened Production · Crash-Safe)
  // Scope-Synchronized · Null-Shielded · Audio Teardown · Safe Array Mutate
  // =========================================================================
  function renderCandidateProfile(data, options = {}) {
  if (!data || typeof data !== "object") return;
  if (typeof resetAllWipeArmTimers_ === "function") resetAllWipeArmTimers_();
  // 🛡️ Synchronize Global & Lexical Scopes
  window.currentScoutId = data.scoutId || "";
  const prevActiveSid = window._activeChatScoutId || "";
  window._currentProfileDomain = String(data.primaryDomain || "GENERAL").trim().toUpperCase();
  window._currentProfileMeta = (data.entityMeta && typeof data.entityMeta === "object") ? data.entityMeta : {};
  window._currentMandateScope = String(window._currentProfileMeta.mandateScope || "SHARED_NETWORK").trim().toUpperCase();
  window._currentEngagementTags = Array.isArray(window._currentProfileMeta.engagementTags) ? window._currentProfileMeta.engagementTags.slice(0, 3) : [];
  if (options && options.initialTab) {
    window._activeWorkspaceTab = options.initialTab;
  } else if (data.scoutId && data.scoutId !== prevActiveSid) {
    window._activeWorkspaceTab = "intel";
  }

  if (data.scoutId && data.scoutId !== prevActiveSid) {
    window._activeChatHistory = [];
    const chatMsgEl = document.getElementById("chatMessages");
    if (chatMsgEl) chatMsgEl.innerHTML = "";
    const chatFollowEl = document.getElementById("chatFollowUps");
    if (chatFollowEl) chatFollowEl.innerHTML = "";
    const chatWebCb = document.getElementById("chatRunWebCheck");
    if (chatWebCb) chatWebCb.checked = false;
    const chatWebIn = document.getElementById("chatWebQuery");
    if (chatWebIn) { chatWebIn.value = ""; chatWebIn.style.display = "none"; }
    const chatQIn = document.getElementById("chatQuestionInput");
    if (chatQIn) chatQIn.value = "";
    const dLangSel = document.getElementById("draftLangSelect");
    if (dLangSel) dLangSel.value = "";
    const twIn = document.getElementById("draftTweakInput");
    if (twIn) twIn.value = "";
    window._activeChronicleFilter = "ALL";
    const briefBox = document.getElementById("preMeetingBriefBox");
      if (briefBox) briefBox.style.display = "none";
      const briefContent = document.getElementById("preMeetingBriefContent");
      if (briefContent) briefContent.innerHTML = "";
      if (typeof toggleFeedbackWhyBox === "function") toggleFeedbackWhyBox(false);
    }
    if (String(data.scoutId || "") !== prevActiveSid) {
      window._currentWarmthReason = "";
      window._currentTrajectory = "";
      window._currentFollowThroughStats = null;
    }
if (String(data.scoutId || "") !== prevActiveSid) {
      window._currentNetworkOverlaps = [];
    }
    if (Array.isArray(data.networkOverlaps)) {
      window._currentNetworkOverlaps = data.networkOverlaps;
    }
    if (data.warmthReason !== undefined) window._currentWarmthReason = String(data.warmthReason || "");
    if (data.trajectory !== undefined) window._currentTrajectory = String(data.trajectory || "");
    if (data.followThroughStats !== undefined) window._currentFollowThroughStats = data.followThroughStats;
    window._activeChatScoutId = data.scoutId || "";
  if (typeof currentScoutId !== "undefined") currentScoutId = window.currentScoutId;
  if (typeof currentGatewayUrl !== "undefined") currentGatewayUrl = data.gatewayUrl || "";
    if (typeof currentScreenerOwnerUrl !== "undefined") currentScreenerOwnerUrl = String(data.screenerOwnerUrl || "").trim();
  if (typeof currentEmail !== "undefined") {
    currentEmail = (data.email && !/^(unknown|unknown@example\.com)$/i.test(data.email)) ? data.email : "";
  }
  if (typeof currentPhone !== "undefined") currentPhone = data.phone || "";
  if (typeof activeDrafts !== "undefined") activeDrafts = data.drafts || {};

  // 🛡️ Only invalidate pipeline cache after writes, NOT when opening from Pipeline
    if (!options.preservePipelineCache && typeof cachedCandidates !== "undefined" && Array.isArray(cachedCandidates)) {
      cachedCandidates.length = 0;
      if (typeof pipelineTotalCount !== "undefined") pipelineTotalCount = 0;
      if (typeof pipelineNextOffset !== "undefined") pipelineNextOffset = 0;
      if (typeof pipelineHasMore !== "undefined") pipelineHasMore = false;
    }

  // 🛡️ Safe inline fallback for HTML escaping
  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // Workspace Toolbar Buttons (Back to Pipeline & Vault Link)
  const backBtn = document.getElementById("btnBackToPipeline");
  if (backBtn) {
    backBtn.style.display = options.fromPipeline ? "inline-flex" : "none";
  }

  const ownerLinkBtn = document.getElementById("btnCopyOwnerScreener");
    if (ownerLinkBtn) {
      ownerLinkBtn.style.display = /^https?:\/\//i.test(currentScreenerOwnerUrl) ? "inline-flex" : "none";
    }

    const vaultLink = document.getElementById("resVaultLink");
  if (vaultLink) {
    const rawVault = String(data.vaultAssetUrl || "").trim();
    if (/^https?:\/\//i.test(rawVault)) {
      vaultLink.href = rawVault;
      vaultLink.style.display = "inline-flex";
    } else {
      vaultLink.href = "#";
      vaultLink.style.display = "none";
    }
  }

  // 🛡️ Null-Safe Header Elements
  const nameEl = document.getElementById("resName");
  if (nameEl) nameEl.innerText = data.name || "Identified Contact";

  const profMeta = window._currentProfileMeta || {};
  const isAlreadyPromoted = String(data.engagementStage || data.nurtureStatus || "").trim().toUpperCase() === "PROMOTED";
  const isCastingLead = Boolean(profMeta.isCastingLead) || isAlreadyPromoted;
  const domainStr = String(window._currentProfileDomain || "GENERAL").replace(/_/g, " ");

  const domChip = document.getElementById("resDomainChip");
  if (domChip) {
    domChip.innerText = isCastingLead ? `${domainStr} · 🎭 Casting` : domainStr;
    domChip.classList.toggle("casting", isCastingLead);
  }
const idChip = document.getElementById("resScoutIdChip");
  if (idChip) {
    const activeSid = String(window.currentScoutId || "").trim();
    if (activeSid) {
      idChip.innerText = `📋 ${activeSid}`;
      idChip.style.display = "inline-flex";
    } else {
      idChip.innerText = "";
      idChip.style.display = "none";
    }
  }
  const metaEl = document.getElementById("resMeta");
  if (metaEl) {
    const metaParts = [];
    if (data.handle) metaParts.push(data.handle);
    if (data.email && !/^(unknown|unknown@example\.com)$/i.test(data.email)) metaParts.push(data.email);
    if (data.phone && !/^[\s+\-().0]+$/.test(data.phone)) metaParts.push(data.phone);
    if (data.engagementStage) metaParts.push(data.engagementStage);
    metaEl.innerText = metaParts.join(" · ") || "Direct Contact Tracked";
  }
const cleanField = v => {
    const s = String(v || "").trim();
    return /^(unknown|unknown@example\.com|n\/a|none|null)$/i.test(s) ? "" : s;
  };
  const cleanPhoneCheck = pStr => {
    const p = cleanField(pStr);
    return /^[\s+\-().0]+$/.test(p) ? "" : p;
  };
  let portalUrl = "";
  if (Array.isArray(data.chronicle)) {
    for (let pi = data.chronicle.length - 1; pi >= 0; pi--) {
      const ev = data.chronicle[pi];
      if (!ev || typeof ev !== "object") continue;
      const candUrls = [ev.mediaUrl].concat(Array.isArray(ev.extraMediaUrls) ? ev.extraMediaUrls : []);
      for (let ui = 0; ui < candUrls.length; ui++) {
        const u = String(candUrls[ui] || "").trim();
        if (/^https?:\/\//i.test(u) && u.toLowerCase().indexOf("drive.google.com") === -1) {
          portalUrl = u;
          break;
        }
      }
      if (portalUrl) break;
    }
  }
  const isPortalOnly = Boolean(!cleanField(data.email) && !cleanPhoneCheck(data.phone) && portalUrl);
  const adPortalBtn = document.getElementById("btnOpenAdPortal");
  if (adPortalBtn) {
    if (isPortalOnly && portalUrl) {
      adPortalBtn.href = portalUrl;
      adPortalBtn.style.display = "inline-flex";
    } else {
      adPortalBtn.href = "#";
      adPortalBtn.style.display = "none";
    }
  }

const scopeRow = document.getElementById("resScopeRow");
  if (scopeRow) {
    const scopeList = (Array.isArray(profMeta.activeScopes) && profMeta.activeScopes.length > 0)
      ? profMeta.activeScopes
      : [isCastingLead ? "WOV_CASTING" : "GENERAL"];
    const hasNonGeneralDomain = Boolean(window._currentProfileDomain && window._currentProfileDomain !== "GENERAL");
    const nonGeneralScopes = scopeList.filter(sc => String(sc || "").trim().toUpperCase() !== "GENERAL");
    const displayScopes = (nonGeneralScopes.length > 0 || hasNonGeneralDomain) ? nonGeneralScopes : scopeList;
    const chips = displayScopes.map(sc => {
      const cleanSc = String(sc || "").trim().toUpperCase();
      if (!cleanSc) return "";
      return `<span class="scope-chip${cleanSc === "WOV_CASTING" ? " casting" : ""}">${safeEscape(cleanSc.replace(/_/g, " "))}</span>`;
    }).filter(Boolean);
    if (profMeta.preferredChannel) {
      chips.push(`<span class="scope-chip">📡 ${safeEscape(String(profMeta.preferredChannel).replace(/_/g, " "))}</span>`);
    }
    if (profMeta.cadenceDays && Number(profMeta.cadenceDays) !== 14) {
      chips.push(`<span class="scope-chip">⏱️ ${Number(profMeta.cadenceDays)}d cadence</span>`);
    }
    if (profMeta.locationTag) {
      chips.push(`<button type="button" class="scope-chip scope-pivot-btn" data-q="${safeEscape(profMeta.locationTag)}" onclick="pivotToPipelineFilter(this.dataset.q)" title="Filter Pipeline by location">📍 ${safeEscape(profMeta.locationTag)}</button>`);
    }
    const cleanEmForDom = cleanField(data.email).toLowerCase();
    const emDomM = cleanEmForDom.match(/@([a-z0-9.-]+\.[a-z]{2,})$/i);
    if (emDomM && emDomM[1] && !/^(gmail|googlemail|icloud|me|mac|yahoo|ymail|hotmail|outlook|live|msn|proton|protonmail|pm|aol|libero|virgilio|alice|tin|tiscali|pec|aruba|fastwebnet|gmx|mail|example|test)\./i.test(emDomM[1])) {
      chips.push(`<button type="button" class="scope-chip scope-pivot-btn" data-q="${safeEscape("@" + emDomM[1])}" onclick="pivotToPipelineFilter(this.dataset.q)" title="Filter Pipeline by company domain">🏢 @${safeEscape(emDomM[1])}</button>`);
    }
    if (String(profMeta.mandateScope || "").toUpperCase() === "CLIENT_RESTRICTED") {
      chips.push(`<span class="mandate-chip restricted">🔒 CLIENT RESTRICTED</span>`);
    }
    if (Array.isArray(profMeta.engagementTags)) {
      profMeta.engagementTags.forEach(tg => {
        if (tg) chips.push(`<span class="mandate-chip">🏷️ ${safeEscape(tg)}</span>`);
      });
    }
    if (isPortalOnly) {
      chips.push(`<span class="scope-chip">🌐 Portal-Only (Reply via Listing)</span>`);
    }
    if (Array.isArray(profMeta.secondaryNames)) {
      const selfNormNm = normEntityCompare_(data.name || "");
      profMeta.secondaryNames.forEach(sn => {
        const cleanSn = String(sn || "").trim();
        if (cleanSn && normEntityCompare_(cleanSn) !== selfNormNm) {
          chips.push(`<span class="scope-chip">🏷️ aka ${safeEscape(cleanSn)}</span>`);
        }
      });
    }
    if (Array.isArray(data.chronicle)) {
      const chanSeen = {};
      const addChanChip = (key, label) => {
        if (!chanSeen[key] && Object.keys(chanSeen).length < 5) {
          chanSeen[key] = true;
          chips.push(`<span class="channel-chip">${label}</span>`);
        }
      };
      data.chronicle.forEach(ev => {
        if (!ev || typeof ev !== "object") return;
        const sc = String(ev.sourceChannel || "").toUpperCase();
        const et = String(ev.eventType || "").toUpperCase();
        const dv = String(ev.deviceTag || "").toLowerCase();
        if (et.indexOf("WHATSAPP") !== -1) addChanChip("WA", "💬 WA");
        else if (et.indexOf("INSTAGRAM") !== -1) addChanChip("IG", "📸 IG");
        else if (et.indexOf("TELEGRAM") !== -1) addChanChip("TG", "✈️ TG");
        else if (et.indexOf("LINKEDIN") !== -1) addChanChip("LI", "💼 LI");
        else if (sc === "GMAIL" || et.indexOf("GMAIL") !== -1) addChanChip("EM", "📧 Email");
        else if (sc === "PHONE_CALL" || et === "PHONE_CALL_LOG") addChanChip("CL", "📞 Call");
        else if (et === "WEARABLE_LONGFORM_AUDIO" || dv === "i8") addChanChip("I8", "🎙️ i8");
        else if (et === "POV_VIDEO_CAPTURE") addChanChip("VD", "🕶️ Video");
        else if (et === "DRIVE_PDF_INGEST" || et === "DRIVE_IMAGE_INGEST") addChanChip("DC", "📄 Doc");
      });
    }
    scopeRow.innerHTML = chips.join("");
    scopeRow.style.display = chips.length > 0 ? "flex" : "none";
  }

  const graphRow = document.getElementById("resGraphRow");
  if (graphRow) {
    const gChips = [];
    const intro = profMeta.introducedBy;
    if (intro && (intro.scoutId || intro.name)) {
      const introSid = String(intro.scoutId || "").trim();
      const cachedIntro = (introSid && typeof findCandidateByScoutId === "function") ? findCandidateByScoutId(introSid) : null;
      const introLbl = intro.name || (cachedIntro && cachedIntro.fullName) || introSid;
      if (introSid && introSid.indexOf("SCT_") === 0) {
        gChips.push(`<button type="button" class="graph-chip" data-scout-id="${safeEscape(introSid)}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true })">🤝 Intro: ${safeEscape(introLbl)}</button>`);
      } else {
        gChips.push(`<span class="scope-chip">🤝 Intro: ${safeEscape(introLbl)}</span>`);
      }
    }
    if (Array.isArray(profMeta.connectedTo) && profMeta.connectedTo.length > 0) {
      profMeta.connectedTo.forEach(edge => {
        if (!edge || !edge.scoutId) return;
        const eSid = String(edge.scoutId).trim();
        const cachedEdge = (typeof findCandidateByScoutId === "function") ? findCandidateByScoutId(eSid) : null;
        const eName = (cachedEdge && cachedEdge.fullName) ? `${cachedEdge.fullName} (${eSid})` : eSid;
        const eRel = String(edge.relType || "COLLEAGUE").replace(/_/g, " ");
        gChips.push(`<button type="button" class="graph-chip" data-scout-id="${safeEscape(eSid)}" onclick="openDeepLinkedScoutProfile_(this.dataset.scoutId, { fromPipeline: true })">🔗 ${safeEscape(eName)} · ${safeEscape(eRel)}</button>`);
      });
    }
    graphRow.innerHTML = gChips.join("");
    graphRow.style.display = gChips.length > 0 ? "flex" : "none";
  }
  const badge = document.getElementById("resBadge");
  if (badge) {
    const score = data.potentialScore ?? data.affinityScore ?? 50;
    const tier = data.tier || "PROMISING_OPPORTUNITY";
    const isInsufficient = String(profMeta.dataSufficiency || "").toUpperCase() === "INSUFFICIENT_DATA";
    if (isInsufficient) {
      badge.innerText = `Insufficient Data · ${score}% Fit`;
      badge.className = "badge badge-neutral";
    } else {
      badge.innerText = `${score}% Fit · ${String(tier).replace(/_/g, " ")}`;
      badge.className = "badge " + (score >= 80 ? "badge-priority" : "badge-promising");
    }
  }

  const warmthBadge = document.getElementById("resWarmthBadge");
  if (warmthBadge) {
    let resolvedWarmth = data.liveWarmth;
    if (resolvedWarmth == null) {
      const wE = Number(profMeta.wEnergy || 0) || 0;
      const wA = Number(profMeta.wAnchorMs || 0) || 0;
      if (wE > 0 && wA > 0) {
        const daysSince = Math.max(0, (Date.now() - wA) / 86400000);
        const liveE = wE * Math.exp(-(Math.LN2 / 21) * daysSince);
        resolvedWarmth = Math.round(100 * (1 - Math.exp(-0.35 * liveE)));
      } else {
        resolvedWarmth = 0;
      }
    }
    const warmthVal = Math.max(0, Math.min(100, Number(resolvedWarmth) || 0));
    const wCls = warmthVal >= 65 ? "hot" : (warmthVal >= 25 ? "warm" : "");
    warmthBadge.className = "warmth-badge" + (wCls ? (" " + wCls) : "");
    warmthBadge.innerText = `🔥 ${warmthVal}% Warmth`;
    warmthBadge.style.display = "inline-block";
  }

  if (typeof renderFeedbackUi_ === "function") renderFeedbackUi_(profMeta);
  if (typeof renderWorkspaceWatchUi_ === "function") renderWorkspaceWatchUi_(data);
  const editPanel = document.getElementById("contactEditPanel");
  if (editPanel) editPanel.style.display = "none";

  const editNameEl = document.getElementById("editName");
  const editHandleEl = document.getElementById("editHandle");
  const editEmailEl = document.getElementById("editEmail");
  const editPhoneEl = document.getElementById("editPhone");
  const editStageEl = document.getElementById("editStage");
  const editDomainEl = document.getElementById("editPrimaryDomain");
  const editCastEl = document.getElementById("editCastingToggle");
  const editSecEmEl = document.getElementById("editSecondaryEmails");
  const editSecHdEl = document.getElementById("editSecondaryHandles");
  const editSecPhEl = document.getElementById("editSecondaryPhones");

  if (editNameEl) editNameEl.value = String(data.name || "").trim();
  if (editHandleEl) editHandleEl.value = cleanField(data.handle);
  if (editEmailEl) editEmailEl.value = cleanField(data.email);
  if (editPhoneEl) {
    const p = cleanField(data.phone);
    editPhoneEl.value = /^[\s+\-().0]+$/.test(p) ? "" : p;
  }
  if (editDomainEl) editDomainEl.value = String(window._currentProfileDomain || "GENERAL");
  if (editCastEl) editCastEl.checked = isCastingLead;
  if (editSecEmEl) editSecEmEl.value = Array.isArray(profMeta.secondaryEmails) ? profMeta.secondaryEmails.join(", ") : "";
  if (editSecHdEl) editSecHdEl.value = Array.isArray(profMeta.secondaryHandles) ? profMeta.secondaryHandles.join(", ") : "";
  if (editSecPhEl) editSecPhEl.value = Array.isArray(profMeta.secondaryPhones) ? profMeta.secondaryPhones.join(", ") : "";
  const editSecNmEl = document.getElementById("editSecondaryNames");
  if (editSecNmEl) editSecNmEl.value = Array.isArray(profMeta.secondaryNames) ? profMeta.secondaryNames.join(", ") : "";
  if (editStageEl) {
    const st = String(data.engagementStage || "").trim().toUpperCase();
    const promotedOpt = editStageEl.querySelector('option[value="PROMOTED"]');
    if (promotedOpt) {
      promotedOpt.disabled = (st !== "PROMOTED");
      promotedOpt.innerText = (st === "PROMOTED") ? "PROMOTED" : "PROMOTED (Use ⚡ Push button)";
    }
    editStageEl.value = ["DISCOVERED", "CALIBRATED", "CONTACTED", "RESPONDED", "PROMOTED", "ARCHIVED"].includes(st) ? st : "";
  }
    const editScopesEl = document.getElementById("editActiveScopes");
  const editCadenceEl = document.getElementById("editCadenceDays");
  const editPrefChEl = document.getElementById("editPreferredChannel");
  const editLocEl = document.getElementById("editLocationTag");
  const editIntroEl = document.getElementById("editIntroducedBy");
  const editConnEl = document.getElementById("editConnectedTo");
  const editArchEl = document.getElementById("editArchiveReason");

  if (editScopesEl) {
    const scArr = (Array.isArray(profMeta.activeScopes) && profMeta.activeScopes.length > 0)
      ? profMeta.activeScopes
      : [isCastingLead ? "WOV_CASTING" : "GENERAL"];
    editScopesEl.value = scArr.join(", ");
  }
  if (typeof renderEditLensPicker_ === "function") renderEditLensPicker_();
  if (editCadenceEl) {
    const cadNum = Number(profMeta.cadenceDays);
    editCadenceEl.value = [7, 14, 30, 90].includes(cadNum) ? String(cadNum) : "14";
  }
  if (editPrefChEl) editPrefChEl.value = String(profMeta.preferredChannel || "").toUpperCase();
  if (editLocEl) editLocEl.value = String(profMeta.locationTag || "");
  if (editIntroEl) {
    const introObj = profMeta.introducedBy;
    if (introObj && (introObj.name || introObj.scoutId)) {
      editIntroEl.value = (introObj.name && introObj.scoutId)
        ? `${introObj.name} (${introObj.scoutId})`
        : String(introObj.scoutId || introObj.name || "");
    } else {
      editIntroEl.value = "";
    }
  }
  if (editConnEl) {
    editConnEl.value = Array.isArray(profMeta.connectedTo)
      ? profMeta.connectedTo.filter(e => e && e.scoutId).map(e => `${e.scoutId}:${e.relType || "COLLEAGUE"}`).join(", ")
      : "";
  }
  if (editArchEl) editArchEl.value = "";
  if (typeof toggleEditArchiveReason_ === "function") toggleEditArchiveReason_();
  const editWatchEl = document.getElementById("editWatchState");
  const editObjEl = document.getElementById("editObjective");
  if (editWatchEl) {
    const wsCur = String(profMeta.watchState || "PASSIVE").trim().toUpperCase();
    editWatchEl.value = ["PASSIVE", "ACTIVE_WATCH", "MUTED"].includes(wsCur) ? wsCur : "PASSIVE";
  }
  if (editObjEl) editObjEl.value = String(profMeta.objective || "");
  const editEngTagsEl = document.getElementById("editEngagementTags");
  const editMandScopeEl = document.getElementById("editMandateScope");
  if (editEngTagsEl) {
    editEngTagsEl.value = Array.isArray(profMeta.engagementTags) ? profMeta.engagementTags.join(", ") : "";
  }
  if (editMandScopeEl) {
    editMandScopeEl.value = String(profMeta.mandateScope || "SHARED_NETWORK").trim().toUpperCase() === "CLIENT_RESTRICTED"
      ? "CLIENT_RESTRICTED"
      : "SHARED_NETWORK";
  } 
window._currentBriefSourceData = {
    scoutId: String(data.scoutId || "").trim(),
    name: String(data.name || "").trim() || "Subject",
    handle: cleanField(data.handle),
    email: cleanField(data.email),
    phone: cleanField(data.phone),
    primaryDomain: String(window._currentProfileDomain || "GENERAL").trim(),
    dossier: String(data.dossier || "").trim(),
    probes: Array.isArray(data.probes) ? data.probes.slice() : [],
    capturedAt: String(data.capturedAt || "").trim()
  };
  const promoWsBtn = document.getElementById("btnPromoteWorkspace");
  if (promoWsBtn) {
    promoWsBtn.disabled = isAlreadyPromoted;
    promoWsBtn.innerText = isAlreadyPromoted ? "✅ Promoted" : "⚡ Push to Audition Desk";
    promoWsBtn.classList.toggle("push", isCastingLead && !isAlreadyPromoted);
  }
  const driveNoticeBox = document.getElementById("resDriveNoticeBox");
if (driveNoticeBox) {
  const dNotice = String(data.driveArchivalNotice || "").trim();
  const aNotice = String(data.adFetchNotice || "").trim();
  const noticeLines = [];
  if (dNotice) noticeLines.push("⚠️ Drive Vault Archival Notice: " + dNotice);
  if (aNotice) noticeLines.push("⚠️ " + aNotice);
  if (noticeLines.length > 0) {
    driveNoticeBox.innerText = noticeLines.join("\n");
    driveNoticeBox.style.display = "block";
  } else {
    driveNoticeBox.innerText = "";
    driveNoticeBox.style.display = "none";
  }
}

let uiSerpConf = String(profMeta.serpMatchConfidence || "").trim().toUpperCase();
if (!uiSerpConf && Array.isArray(data.chronicle)) {
  for (let ci = data.chronicle.length - 1; ci >= 0; ci--) {
    const evConf = String((data.chronicle[ci] && data.chronicle[ci].serpMatchConfidence) || "").trim().toUpperCase();
    if (evConf) { uiSerpConf = evConf; break; }
  }
}
const isAmbiguousWeb = ["LOW", "AMBIGUOUS", "REJECTED", "NONE"].indexOf(uiSerpConf) !== -1;

// 1. Render Discovered Headshots Gallery (Suppress on LOW / AMBIGUOUS / REJECTED namesake hits)
if (isAmbiguousWeb) {
  const galEl = document.getElementById("resGallery");
  if (galEl) {
    galEl.innerHTML = "";
    galEl.style.display = "none";
  }
} else if (typeof renderHeadshotGallery === "function") {
  renderHeadshotGallery(data.imageUrls || [], "resGallery");
}

  // 2. Render Dynamic Competency Vectors
  const vectorsEl = document.getElementById("resVectors");
  if (vectorsEl) {
    if (Array.isArray(data.vectors) && data.vectors.length > 0) {
      vectorsEl.innerHTML = data.vectors
        .map(v => `<span class="vector-tag">${safeEscape(String(v ?? "").replace(/_/g, " "))}</span>`)
        .join("");
      vectorsEl.style.display = "flex";
    } else {
      vectorsEl.style.display = "none";
    }
  }

  // 3. Render Living Dossier Text
  const dossierEl = document.getElementById("resDossier");
  if (dossierEl) {
    const rawDossierStr = data.dossier || "Living entity chronicle updated.";
    if (typeof renderDossierWithTags_ === "function") {
      dossierEl.innerHTML = renderDossierWithTags_(rawDossierStr, safeEscape);
    } else {
      dossierEl.innerText = rawDossierStr;
    }
  }

  // 4. Render Active Directorial Probes
  const probesBox = document.getElementById("resProbesBox");
  const probesList = document.getElementById("resProbesList");
  if (probesBox && probesList) {
    if (Array.isArray(data.probes) && data.probes.length > 0) {
      probesList.innerHTML = data.probes.map(p => {
        const probeText = (typeof p === "string") ? p : (p?.suggested_human_experiment || p?.uncertainty || JSON.stringify(p));
        return `<div class="probe-item">${safeEscape(probeText)}</div>`;
      }).join("");
      probesBox.style.display = "block";
    } else {
      probesBox.style.display = "none";
    }
  }

  // 5. Render Cumulative Interaction Chronicle (Newest First)
  renderChronicleList_(data.chronicle || []);
  if (typeof renderLatestDelta_ === "function") {
    renderLatestDelta_(data);
  }
  renderPhase4Insights_(data);
if (typeof renderNetworkOverlaps_ === "function") {
    renderNetworkOverlaps_(window._currentNetworkOverlaps || []);
  }
const claimsBox = document.getElementById("resClaimsBox");
  const claimsList = document.getElementById("resClaimsList");
  if (claimsBox && claimsList) {
    const claims = Array.isArray(profMeta.claimsToVerify) ? profMeta.claimsToVerify : [];
    if (claims.length > 0) {
      claimsList.innerHTML = claims.map(cl => {
        const st = String((cl && cl.status) || "UNVERIFIED").toUpperCase();
        const stCls = (st === "CONTRADICTION" || st === "CORROBORATED" || st === "DISMISSED") ? st : "UNVERIFIED";
        return `<div class="claim-row"><span class="claim-status ${stCls}">${safeEscape(st)}</span><b>${safeEscape(cl.claim || "")}</b>${cl.note ? ` — ${safeEscape(cl.note)}` : ""}</div>`;
      }).join("");
      claimsBox.style.display = "block";
    } else {
      claimsList.innerHTML = "";
      claimsBox.style.display = "none";
    }
  }

  const srcBox = document.getElementById("resSourcesBox");
  const srcList = document.getElementById("resSourcesList");
  const srcAudit = document.getElementById("resSourcesAudit");
  if (srcBox && srcList) {
    const rawSrcs = Array.isArray(profMeta.sourceLinks) ? profMeta.sourceLinks : [];
    const validSrcs = rawSrcs.filter(s => s && /^https?:\/\//i.test(String(s.url || "").trim()));
    const auditStr = String(profMeta.searchAuditStatus || "").trim();
    if (srcAudit) srcAudit.innerText = auditStr ? `Search Audit: ${auditStr}` : "";
    if (validSrcs.length > 0) {
    const linksHtml = validSrcs.map(s => `<a class="btn-pill" href="${safeEscape(String(s.url).trim())}" target="_blank" rel="noopener noreferrer">🌐 ${safeEscape(String(s.title || s.url).slice(0, 48))}</a>`).join("");
    if (isAmbiguousWeb) {
      srcList.innerHTML = `<details class="sources-details"><summary>⚠️ Unverified / Ambiguous Web Hits (Namesake Risk — Tap to Inspect)</summary><div class="source-links-list" style="margin-top:8px;">${linksHtml}</div></details>`;
    } else {
      srcList.innerHTML = linksHtml;
    }
    srcBox.style.display = "block";
    } else if (auditStr && auditStr !== "SKIPPED") {
      srcList.innerHTML = `<span style="font-size:0.78rem;color:var(--text-muted);">No public web links matched (${safeEscape(auditStr)}).</span>`;
      srcBox.style.display = "block";
    } else {
      srcList.innerHTML = "";
      srcBox.style.display = "none";
    }
  }

  updateWorkspaceTabBadges_({ chronicle: data.chronicle || [], entityMeta: profMeta });
  applyWorkspaceTabUi_();
    
  // 🛡️ Reset Media Assets & UI only after real intake submit (preserve unsent Step 1 media when opening from Pipeline/Actions or saving edits)
  if (!options.fromPipeline && !options.preservePipelineCache) {
    if (typeof clearAllMediaAttachments === "function") clearAllMediaAttachments();
    const statusEl = document.getElementById("captureStatus");
    if (statusEl) statusEl.innerText = "Ready for next capture";
  }

  // Reveal Results View & Populate Default Channel
  const resultsView = document.getElementById("resultsView");
  if (resultsView) resultsView.style.display = "block";

  if (typeof switchChannel === "function") {
    switchChannel("whatsapp");
  }
  if (resultsView && !options.skipScroll) {
  requestAnimationFrame(() => {
    resultsView.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}
}
  
  // Human-in-the-Loop Message Editing
  function switchChannel(channel) {
    currentActiveChannel = channel;
    document.querySelectorAll(".channel-tab").forEach(tab => tab.classList.remove("active"));
    
    if (channel === "whatsapp") document.getElementById("tabWa").classList.add("active");
    if (channel === "instagram_dm") document.getElementById("tabIg").classList.add("active");
    if (channel === "email") document.getElementById("tabEmail").classList.add("active");

    const draftTextarea = document.getElementById("draftContent");
    draftTextarea.value = activeDrafts[channel] || "";
    updateWordCount();
    updateLaunchButton();
  }

  function updateWordCount() {
    const text = document.getElementById("draftContent").value.trim();
    const count = text ? text.split(/\s+/).length : 0;
    document.getElementById("wordCount").innerText = `${count} words`;
    // Update in-memory copy so edits persist across tab switches
    activeDrafts[currentActiveChannel] = document.getElementById("draftContent").value;
    updateLaunchButton();
  }

  function updateLaunchButton() {
    const btn = document.getElementById("btnLaunchApp");
    const gmailBtn = document.getElementById("btnLaunchGmailWeb");
    const rawText = document.getElementById("draftContent").value;
    const text = encodeURIComponent(rawText);

    if (currentActiveChannel === "whatsapp") {
      btn.className = "btn-action whatsapp";
      btn.innerText = "📲 Open in WhatsApp";
      btn.setAttribute("target", "_blank");
      btn.rel = "noopener noreferrer";
      const rawPhone = String(currentPhone || "").trim();
      let waDigits = rawPhone.replace(/\D/g, "");
      if (waDigits.indexOf("00") === 0) waDigits = waDigits.slice(2);
      const hasIntlPhone = (/^\s*(\+|00)/.test(rawPhone) && waDigits.length >= 9) || waDigits.length >= 11;
      btn.href = hasIntlPhone
        ? `https://api.whatsapp.com/send?phone=${encodeURIComponent(waDigits)}&text=${text}`
        : `https://api.whatsapp.com/send?text=${text}`;
      btn.style.display = "block";
      if (gmailBtn) gmailBtn.style.display = "none";
    } else if (currentActiveChannel === "email") {
      const isCast = Boolean(window._currentProfileMeta && window._currentProfileMeta.isCastingLead);
      const subj = isCast ? "Women of Venice // Directorial Invitation" : "Following up";
      btn.className = "btn-action highlight";
      btn.innerText = "✉️ Open in Mail Client";
      btn.removeAttribute("target");
      btn.removeAttribute("rel");
      btn.href = `mailto:${encodeURIComponent(currentEmail)}?subject=${encodeURIComponent(subj)}&body=${text}`;
      btn.style.display = "block";
      if (gmailBtn) {
        gmailBtn.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(currentEmail)}&su=${encodeURIComponent(subj)}&body=${text}`;
        gmailBtn.style.display = "block";
      }
    } else {
      btn.style.display = "none";
      if (gmailBtn) gmailBtn.style.display = "none";
    }
  }
function openGoogleCalendarSchedule() {
    const reqSid = String(window.currentScoutId || "").trim();
    if (!reqSid || reqSid.indexOf("SCT_") !== 0) {
      alert("Open a contact profile first.");
      return;
    }
    const rawName = (document.getElementById("resName")?.innerText || "").trim() || "Contact";
    const safeTitle = "Meeting — " + sanitizeBriefText_(rawName).slice(0, 80);
    const meta = (window._currentProfileMeta && typeof window._currentProfileMeta === "object") ? window._currentProfileMeta : {};
    const safeLoc = meta.locationTag ? sanitizeBriefText_(meta.locationTag).slice(0, 100) : "";

    const cleanGuest = String(typeof currentEmail !== "undefined" ? currentEmail : "").trim();
    const hasValidGuest = Boolean(
      cleanGuest &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanGuest) &&
      !/^unknown@|@(example\.(com|org|net)|test\.com)$/i.test(cleanGuest)
    );

    const detailLines = ["Meeting with " + sanitizeBriefText_(rawName) + "."];
    const openComms = Array.isArray(meta.openCommitments) ? meta.openCommitments : [];
    if (openComms.length > 0) {
      detailLines.push("");
      detailLines.push("Open items:");
      openComms.slice(0, 4).forEach(cm => {
        if (cm && cm.action) {
          detailLines.push("- " + sanitizeBriefText_(String(cm.owner || "Team") + ": " + String(cm.action)));
        }
      });
    }
    const safeDetails = sanitizeBriefText_(detailLines.join("\n")).slice(0, 800);

    const params = new URLSearchParams();
    params.set("action", "TEMPLATE");
    params.set("text", safeTitle);
    if (safeDetails) params.set("details", safeDetails);
    if (safeLoc) params.set("location", safeLoc);
    if (hasValidGuest) params.set("add", cleanGuest);

    const calUrl = "https://calendar.google.com/calendar/render?" + params.toString();
    const win = window.open(calUrl, "_blank", "noopener,noreferrer");
    if (!win && typeof showToast === "function") {
      showToast("⚠️ Popup blocked — allow popups for this site to open Calendar.");
    }
  }

  async function copyCurrentDraft() {
    const text = document.getElementById("draftContent")?.value || "";
    if (!text) {
      showToast("Draft is empty.");
      return;
    }
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      showToast("Copied draft to clipboard!");
    } catch (err) {
      window.prompt("Copy draft message:", text);
    }
  }

  // Update CRM Lifecycle
  async function markCandidateContacted() {
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl || !currentScoutId) return;

    const stageSelect = document.getElementById("editStage");
    const currentStage = String(stageSelect?.value || "").trim().toUpperCase();
    if (currentStage === "PROMOTED" && !confirm("This candidate is already PROMOTED. Change Scout Desk stage back to CONTACTED?")) {
      return;
    }

    const btn = document.querySelector('[onclick*="markCandidateContacted"]');
    if (btn && btn.disabled) return;
    const origText = btn ? btn.innerText : "✅ Mark Contacted";
    if (btn) {
      btn.disabled = true;
      btn.innerText = "⏳ Updating...";
    }

    try {
      const res = await postScoutApi({
        action: "updateNurtureStatus",
        scoutId: currentScoutId,
        newStatus: "CONTACTED"
      });
      if (!res || !res.ok) {
        throw new Error((res && res.error) || "Failed to update status.");
      }

      if (stageSelect) stageSelect.value = "CONTACTED";
      const promotedOpt = stageSelect?.querySelector('option[value="PROMOTED"]');
      if (promotedOpt) {
        promotedOpt.disabled = true;
        promotedOpt.innerText = "PROMOTED (Use ⚡ Push button)";
      }

      const metaEl = document.getElementById("resMeta");
      if (metaEl) {
        const h = (document.getElementById("editHandle")?.value || "").trim();
        const e = (document.getElementById("editEmail")?.value || "").trim();
        const p = (document.getElementById("editPhone")?.value || "").trim();
        metaEl.innerText = [h, e, p, "CONTACTED"].filter(Boolean).join(" · ") || "CONTACTED";
      }

      if (typeof currentScreenerOwnerUrl !== "undefined") currentScreenerOwnerUrl = "";
      const wsOwnerBtn = document.getElementById("btnCopyOwnerScreener");
      if (wsOwnerBtn) wsOwnerBtn.style.display = "none";
      const wsPromoBtn = document.getElementById("btnPromoteWorkspace");
      if (wsPromoBtn) {
        wsPromoBtn.disabled = false;
        wsPromoBtn.classList.add("push");
        wsPromoBtn.innerText = "⚡ Push to Audition Desk";
      }

      const cached = (typeof findCandidateByScoutId === "function") ? findCandidateByScoutId(currentScoutId) : null;
      if (cached) {
        cached.engagementStage = "CONTACTED";
        cached.nurtureStatus = "CONTACTED";
        cached.screenerOwnerUrl = "";
      }
      if (res.entityMeta && typeof res.entityMeta === "object") {
        window._currentProfileMeta = res.entityMeta;
        if (cached) cached.entityMeta = res.entityMeta;
      }
      if (res.liveWarmth != null) {
        if (cached) cached.liveWarmth = res.liveWarmth;
        const wBadge = document.getElementById("resWarmthBadge");
        if (wBadge) {
          const wVal = Math.max(0, Math.min(100, Number(res.liveWarmth) || 0));
          const wCls = wVal >= 65 ? "hot" : (wVal >= 25 ? "warm" : "");
          wBadge.className = "warmth-badge" + (wCls ? (" " + wCls) : "");
          wBadge.innerText = `🔥 ${wVal}% Warmth`;
          wBadge.style.display = "inline-block";
        }
      }
      window._actionsLoadedOnce = false;
      if (typeof applyPipelineFilters === "function" && Array.isArray(cachedCandidates) && cachedCandidates.length > 0) {
        applyPipelineFilters();
      }

      showToast("Updated database status to CONTACTED.");
    } catch (e) {
      showToast("Error updating status: " + e.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerText = origText;
      }
    }
    }

function appendToCurrentWorkspaceProfile() {
  if (!currentScoutId) return;
  const currentName = document.getElementById("resName")?.innerText || "Selected Contact";
  if (typeof setIntakeMode === "function") setIntakeMode("APPEND");
  if (typeof selectProfileForAppend === "function") selectProfileForAppend(currentScoutId, currentName);
  document.getElementById("profileSearchInput")?.blur();
  document.getElementById("intakeView")?.scrollIntoView({ behavior: "smooth" });
}

  function toggleContactEditPanel(forceState) {
    const panel = document.getElementById("contactEditPanel");
    if (!panel) return;
    const shouldShow = (typeof forceState === "boolean")
      ? forceState
      : (panel.style.display === "none" || !panel.style.display);
    panel.style.display = shouldShow ? "block" : "none";
  }
function toggleEditArchiveReason_() {
    const stageVal = String(document.getElementById("editStage")?.value || "").trim().toUpperCase();
    const wrap = document.getElementById("editArchiveReasonWrap");
    if (wrap) wrap.style.display = (stageVal === "ARCHIVED") ? "block" : "none";
  }

  function syncEditCastingToScopes_(checked) {
    const el = document.getElementById("editActiveScopes");
    if (!el) return;
    let tokens = String(el.value || "").split(/[\n,;]+/).map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "")).filter(Boolean);
    if (checked) {
      if (!tokens.includes("WOV_CASTING")) tokens.push("WOV_CASTING");
    } else {
      tokens = tokens.filter(t => t !== "WOV_CASTING");
      if (!tokens.length) tokens = ["GENERAL"];
    }
    el.value = Array.from(new Set(tokens)).join(", ");
  }

  function syncEditScopesToCasting_(rawVal) {
    const cb = document.getElementById("editCastingToggle");
    if (cb) {
      const tokens = String(rawVal || "").split(/[\n,;]+/).map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "")).filter(Boolean);
      cb.checked = tokens.includes("WOV_CASTING");
    }
    renderEditLensPicker_();
  }

  function renderEditLensPicker_() {
    const row = document.getElementById("editLensPickerRow");
    const el = document.getElementById("editActiveScopes");
    if (!row || !el) return;
    const customList = (Array.isArray(window._scopeRegistryList) ? window._scopeRegistryList : [])
      .filter(sc => sc && sc.id && sc.id !== "GENERAL" && sc.id !== "WOV_CASTING" && !sc.isBuiltIn);
    if (customList.length === 0) {
      row.innerHTML = "";
      row.style.display = "none";
      return;
    }
    const tokens = String(el.value || "").split(/[\n,;]+/).map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "")).filter(Boolean);
    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    row.innerHTML = customList.map(sc => {
      const isAct = tokens.includes(sc.id);
      return `<button type="button" class="pf-pill${isAct ? " active" : ""}" data-scope-id="${safeEscape(sc.id)}" onclick="toggleEditLensPill(this.dataset.scopeId)">🏭 ${safeEscape(sc.label || sc.id)}</button>`;
    }).join("");
    row.style.display = "flex";
  }

  function toggleEditLensPill(scopeId) {
    const el = document.getElementById("editActiveScopes");
    if (!el) return;
    const cleanId = String(scopeId || "").trim().toUpperCase();
    if (!cleanId) return;
    let tokens = String(el.value || "").split(/[\n,;]+/).map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "")).filter(s => s && s !== "AUTO_DETECT");
    if (tokens.includes(cleanId)) {
      tokens = tokens.filter(t => t !== cleanId);
    } else {
      tokens = tokens.filter(t => t !== "GENERAL");
      tokens.push(cleanId);
    }
    if (!tokens.length) tokens = ["GENERAL"];
    el.value = Array.from(new Set(tokens)).slice(0, 6).join(", ");
    syncEditScopesToCasting_(el.value);
  }
  async function saveContactOverride() {
    const btn = document.getElementById("btnSaveContact");
    if (!btn || btn.disabled) return;

    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    const activeScoutId = (typeof currentScoutId !== "undefined" && currentScoutId)
      ? currentScoutId
      : (window.currentScoutId || "");

    if (!webAppUrl || !activeScoutId) {
      alert("Missing active scout profile or Web App URL in Settings.");
      return;
    }

    const name = (document.getElementById("editName")?.value || "").trim();
    const handle = (document.getElementById("editHandle")?.value || "").trim();
    const email = (document.getElementById("editEmail")?.value || "").trim();
    const phone = (document.getElementById("editPhone")?.value || "").trim();
    const stageVal = (document.getElementById("editStage")?.value || "").trim();

    if (!name) {
      alert("Contact name cannot be empty.");
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert("Please enter a valid email address (or leave it blank to clear).");
      return;
    }

    const rawDomain = (document.getElementById("editPrimaryDomain")?.value || "").trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
    const primaryDomain = rawDomain || "GENERAL";
    const isCastingLead = Boolean(document.getElementById("editCastingToggle")?.checked);
    const secondaryEmails = (document.getElementById("editSecondaryEmails")?.value || "").trim();
    const secondaryHandles = (document.getElementById("editSecondaryHandles")?.value || "").trim();
    const secondaryPhones = (document.getElementById("editSecondaryPhones")?.value || "").trim();
    const secondaryNames = (document.getElementById("editSecondaryNames")?.value || "").trim();
    let activeScopes = String(document.getElementById("editActiveScopes")?.value || "")
      .split(/[\n,;]+/)
      .map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, ""))
      .filter(s => s && s !== "AUTO_DETECT");
    activeScopes = Array.from(new Set(activeScopes));
    if (isCastingLead && !activeScopes.includes("WOV_CASTING")) activeScopes.push("WOV_CASTING");
    if (!isCastingLead) activeScopes = activeScopes.filter(s => s !== "WOV_CASTING");
    if (!activeScopes.length) activeScopes = ["GENERAL"];

    const cadenceDays = Number(document.getElementById("editCadenceDays")?.value || 14);
    const preferredChannel = String(document.getElementById("editPreferredChannel")?.value || "").trim().toUpperCase();
    const locationTag = String(document.getElementById("editLocationTag")?.value || "").trim();
    const archiveReason = String(document.getElementById("editArchiveReason")?.value || "").trim();

    const rawIntro = String(document.getElementById("editIntroducedBy")?.value || "").trim();
    let introducedBy = null;
    if (rawIntro) {
      const sidMatch = rawIntro.match(/(SCT_[A-Z0-9]{4,20})/i);
      const introSid = sidMatch ? sidMatch[1].toUpperCase() : "";
      let introName = rawIntro
        .replace(/\(\s*SCT_[A-Z0-9]{4,20}\s*\)/gi, "")
        .replace(/SCT_[A-Z0-9]{4,20}/gi, "")
        .trim();
      if (!introName && introSid && typeof findCandidateByScoutId === "function") {
        const foundIntro = findCandidateByScoutId(introSid);
        if (foundIntro && foundIntro.fullName) introName = foundIntro.fullName;
      }
      if (introSid !== activeScoutId && (introSid || introName)) {
        introducedBy = { scoutId: introSid, name: introName };
      }
    }

    const rawConn = String(document.getElementById("editConnectedTo")?.value || "").trim();
    const connectedTo = [];
    if (rawConn) {
      rawConn.split(/[\n,;]+/).forEach(tok => {
        const parts = tok.split(/[:|]/).map(s => s.trim()).filter(Boolean);
        if (!parts.length) return;
        if (parts.length > 1) {
          const sidMatch = parts[0].match(/(SCT_[A-Z0-9]{4,20})/i);
          if (!sidMatch) return;
          const cSid = sidMatch[1].toUpperCase();
          if (cSid === activeScoutId) return;
          const rel = String(parts[1] || "COLLEAGUE").toUpperCase().replace(/[^A-Z0-9_]+/g, "_");
          connectedTo.push({ scoutId: cSid, relType: rel });
        } else {
          const globalIds = parts[0].match(/SCT_[A-Z0-9]{4,20}/gi) || [];
          globalIds.forEach(rawId => {
            const cSid = rawId.toUpperCase();
            if (cSid !== activeScoutId) connectedTo.push({ scoutId: cSid, relType: "COLLEAGUE" });
          });
        }
      });
      if (connectedTo.length === 0) {
        alert("Connected Contacts requires at least one valid SCT_* ID (e.g. SCT_C09BE2BE:COLLEAGUE).");
        return;
      }
    }

    const payload = {
      action: "updateScoutProfile",
      scoutId: activeScoutId,
      name: name,
      handle: handle,
      email: email,
      phone: phone,
      primaryDomain: primaryDomain,
      isCastingLead: isCastingLead,
      activeScopes: activeScopes,
      cadenceDays: cadenceDays,
      preferredChannel: preferredChannel,
      locationTag: locationTag,
      introducedBy: introducedBy,
      connectedTo: connectedTo,
      objective: String(document.getElementById("editObjective")?.value || "").trim().slice(0, 200),
      engagementTags: Array.from(new Set(
        String(document.getElementById("editEngagementTags")?.value || "")
          .split(/[\n,;]+/)
          .map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24))
          .filter(t => t && t !== "ALL")
      )).slice(0, 3),
      mandateScope: String(document.getElementById("editMandateScope")?.value || "SHARED_NETWORK").trim().toUpperCase() === "CLIENT_RESTRICTED" ? "CLIENT_RESTRICTED" : "SHARED_NETWORK",
      secondaryEmails: secondaryEmails,
      secondaryHandles: secondaryHandles,
      secondaryPhones: secondaryPhones
     ,
      secondaryNames: secondaryNames
    };
    const prevWatchVal = String((window._currentProfileMeta && window._currentProfileMeta.watchState) || "PASSIVE").trim().toUpperCase();
    const nextWatchVal = String(document.getElementById("editWatchState")?.value || "PASSIVE").trim().toUpperCase();
    if (nextWatchVal && nextWatchVal !== prevWatchVal) {
      payload.watchState = nextWatchVal;
    }
    if (stageVal) payload.engagementStage = stageVal;
    if (stageVal === "ARCHIVED" && archiveReason) payload.archiveReason = archiveReason;

    btn.disabled = true;
    const originalText = btn.innerText;
    btn.innerText = "⏳ Saving...";

    try {
      const res = await postScoutApi(payload);
      if (!res || !res.ok) throw new Error(res?.error || "Failed to update contact details.");

      const isStillPromoted = String(res.engagementStage || "").trim().toUpperCase() === "PROMOTED";
      const nextOwnerUrl = isStillPromoted ? String(res.screenerOwnerUrl || "").trim() : "";
      if (typeof currentScreenerOwnerUrl !== "undefined") {
        currentScreenerOwnerUrl = nextOwnerUrl;
      }

      if (typeof syncCandidateCacheFromProfileRes_ === "function") {
        syncCandidateCacheFromProfileRes_(res);
      }
      window._actionsLoadedOnce = false;
      if (typeof applyPipelineFilters === "function" && Array.isArray(cachedCandidates) && cachedCandidates.length > 0) {
        applyPipelineFilters();
      }
      const backBtn = document.getElementById("btnBackToPipeline");
      const wasFromPipeline = Boolean(backBtn && backBtn.style.display !== "none");

      renderCandidateProfile(res, {
        preservePipelineCache: true,
        fromPipeline: wasFromPipeline,
        skipScroll: true
      });

      if (typeof showToast === "function") {
        showToast("Contact details & stage saved.");
      }
    } catch (err) {
      alert("⚠️ Could not save contact details: " + err.message);
    } finally {
      btn.disabled = false;
      btn.innerText = originalText;
    }
  }
  
  // Index-safe handlers
  async function copyCandidateLink(scoutId) {
    const c = findCandidateByScoutId(scoutId);
    if (!c || !c.gatewayUrl) {
      showToast("No link available for this candidate.");
      return;
    }
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(c.gatewayUrl);
      showToast("Link copied to clipboard!");
    } catch (err) {
      window.prompt("Copy candidate gateway link:", c.gatewayUrl);
    }
  }
async function copyCurrentScoutId_() {
    const sid = String(window.currentScoutId || "").trim();
    if (!sid) return;
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(sid);
      if (typeof showToast === "function") showToast(`📋 Copied ${sid}`);
    } catch (err) {
      window.prompt("Copy Scout ID:", sid);
    }
  }
  async function copyOwnerUrlToClipboard_(url, successMsg) {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      const msg = "Open Workspace or push to Audition Desk to load the Owner Screener link.";
      if (typeof showToast === "function") {
        showToast(msg);
      } else {
        alert(msg);
      }
      return;
    }
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(cleanUrl);
      if (typeof showToast === "function") showToast(successMsg || "🔗 Owner Screener Link copied! (Private ?cid=)");
    } catch (err) {
      window.prompt("Copy Private Owner Screener Link (send only to this candidate):", cleanUrl);
    }
  }

  function copyOwnerScreenerLink() {
    copyOwnerUrlToClipboard_(currentScreenerOwnerUrl, "🔗 Owner Screener Link copied! (Private ?cid=)");
  }

  function copyOwnerScreenerById(scoutId) {
    const c = findCandidateByScoutId(scoutId);
    if (!c) return;
    copyOwnerUrlToClipboard_(c.screenerOwnerUrl || "", `🔗 Owner Screener Link copied for ${c.fullName || "candidate"}!`);
  }
  async function executePromoteCandidate_(scoutId, fullName, email, btnEl, onPromoteSuccess) {
    if (btnEl && btnEl.disabled) return;

    const cleanId = String(scoutId || "").trim();
    const cleanName = String(fullName || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!cleanId || cleanId.indexOf("SCT_") !== 0) {
      alert("Missing valid candidate Scout ID.");
      return;
    }
    if (!cleanName || /^(Unknown Performer|Unknown Contact|Unknown Entity|Manual Review Required|Candidate|Contact)$/i.test(cleanName)) {
      alert("Please set the candidate's real full name via Edit Contact & Stage before promoting.");
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || /^unknown@|@(example\.(com|org|net)|test\.com)$/i.test(cleanEmail)) {
      alert(`Cannot promote ${cleanName} yet: a real, valid contact email is required (use Edit Contact & Stage).`);
      return;
    }

    const confirmed = confirm(
      `Promote ${cleanName} (${cleanEmail}) to the Core Audition Desk?\n\n` +
      `This will provision her record in PROSPECTS_CRM + Talent_Roster (appearing in review.html) and mark her PROMOTED.`
    );
    if (!confirmed) return;

    const originalText = btnEl ? btnEl.innerText : "⚡ Push to Audition Desk";
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerText = "⏳ Pushing...";
    }

    const syncLocalPromotedState = (promotedRes) => {
      const ownerUrl = String((promotedRes && promotedRes.screenerOwnerUrl) || "").trim();
      const hasValidOwnerUrl = /^https?:\/\//i.test(ownerUrl);

      const cleanDomId = safeDomId(cleanId);
      if (Array.isArray(cachedCandidates)) {
        const matchIdx = cachedCandidates.findIndex(item => item && item.scoutId === cleanId);
        if (matchIdx !== -1) {
          cachedCandidates[matchIdx].engagementStage = "PROMOTED";
          cachedCandidates[matchIdx].nurtureStatus = "PROMOTED";
          if (hasValidOwnerUrl) {
            cachedCandidates[matchIdx].screenerOwnerUrl = ownerUrl;
          }
        }
      }
      if (hasValidOwnerUrl) {
        const cardOwnerBtn = document.getElementById(`ownerLinkBtn_${cleanDomId}`);
        if (cardOwnerBtn) cardOwnerBtn.style.display = "inline-flex";
      }
      const cardBtn = document.getElementById(`promoteBtn_${cleanDomId}`);
      if (cardBtn) {
        cardBtn.disabled = true;
        cardBtn.classList.remove("push");
        cardBtn.innerText = "✅ Promoted";
      }

      const activeWsId = (typeof currentScoutId !== "undefined" && currentScoutId)
        ? currentScoutId
        : (window.currentScoutId || "");
      if (activeWsId === cleanId) {
        if (hasValidOwnerUrl && typeof currentScreenerOwnerUrl !== "undefined") {
          currentScreenerOwnerUrl = ownerUrl;
        }
        const wsOwnerBtn = document.getElementById("btnCopyOwnerScreener");
        if (wsOwnerBtn && (hasValidOwnerUrl || /^https?:\/\//i.test(currentScreenerOwnerUrl || ""))) {
          wsOwnerBtn.style.display = "inline-flex";
        }
        const wsBtn = document.getElementById("btnPromoteWorkspace");
        if (wsBtn) {
          wsBtn.disabled = true;
          wsBtn.classList.remove("push");
          wsBtn.innerText = "✅ Promoted";
        }
        const stageSelect = document.getElementById("editStage");
        if (stageSelect) stageSelect.value = "PROMOTED";

        const metaEl = document.getElementById("resMeta");
        if (metaEl) {
          const h = (document.getElementById("editHandle")?.value || "").trim();
          const e = (document.getElementById("editEmail")?.value || cleanEmail).trim();
          const p = (document.getElementById("editPhone")?.value || "").trim();
          const metaParts = [h, e, p, "PROMOTED"].filter(Boolean);
          if (metaParts.length > 0) metaEl.innerText = metaParts.join(" · ");
        }
      }

      if (typeof onPromoteSuccess === "function") onPromoteSuccess(promotedRes);
    };

    try {
      const res = await postScoutApi({
        action: "promoteScoutToCRM",
        scoutId: cleanId
      });

      if (!res || !res.ok) {
        const errMsg = (res && res.error) ? res.error : "Promotion failed.";
        if (/already been promoted/i.test(errMsg)) {
          syncLocalPromotedState(res);
        }
        throw new Error(errMsg);
      }

      syncLocalPromotedState(res);
      if (typeof showToast === "function") {
        showToast(res.screenerOwnerUrl
          ? `✅ ${res.name || cleanName} promoted! Owner Screener Link ready.`
          : `✅ ${res.name || cleanName} promoted to Audition Desk!`);
      }
    } catch (err) {
      alert("⚠️ Promotion notice: " + err.message);
      if (btnEl && btnEl.innerText === "⏳ Pushing...") {
        btnEl.disabled = false;
        btnEl.innerText = originalText;
      }
    }
  }

  function promoteCandidateById(scoutId) {
    const c = findCandidateByScoutId(scoutId);
    if (!c) return;
    const btn = document.getElementById(`promoteBtn_${safeDomId(c.scoutId)}`);
    executePromoteCandidate_(c.scoutId, c.fullName, c.contactEmail, btn);
  }

  function promoteCurrentWorkspaceCandidate() {
    const activeId = (typeof currentScoutId !== "undefined" && currentScoutId)
      ? currentScoutId
      : (window.currentScoutId || "");

    const editPanel = document.getElementById("contactEditPanel");
    if (editPanel && editPanel.style.display !== "none") {
      const savedName = (document.getElementById("resName")?.innerText || "").trim();
      const draftName = (document.getElementById("editName")?.value || "").trim();
      const savedEmail = (typeof currentEmail !== "undefined" ? currentEmail : "").trim().toLowerCase();
      const draftEmail = (document.getElementById("editEmail")?.value || "").trim().toLowerCase();
      if (draftName !== savedName || draftEmail !== savedEmail) {
        alert("Please click '💾 Save Contact & Stage' first before pushing to Audition Desk.");
        return;
      }
    }

    const fullName = (document.getElementById("resName")?.innerText || "").trim();
    const email = (
      (typeof currentEmail !== "undefined" && currentEmail) ||
      document.getElementById("editEmail")?.value ||
      ""
    ).trim();
    const btn = document.getElementById("btnPromoteWorkspace");
    executePromoteCandidate_(activeId, fullName, email, btn);
  }

  // ==========================================
// LIVING CALIBRATION DISPATCHER (Hardened)
// ==========================================
async function submitCalibration() {
  const inputEl = document.getElementById("calibrationInput");
  const btn = document.getElementById("btnCalibrate");
  if (!inputEl || !btn) return;
  if (btn.disabled) return; // 🛡️ Prevent concurrent mobile double-tap upserts

  const reflectionText = inputEl.value.trim();
  if (!reflectionText) {
    alert("Please enter a field observation, call note, or answer to the AI probes first.");
    return;
  }

  const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
  
  const activeScoutId = (typeof currentScoutId !== "undefined" && currentScoutId)
    ? currentScoutId
    : (window.currentScoutId || "");

  if (!webAppUrl || !activeScoutId) {
    alert("Missing active scout profile or Web App URL in Settings.");
    return;
  }

  btn.disabled = true;
  const originalText = btn.innerText;
  btn.innerText = "⏳ Recalibrating Entity Chronicle...";

  const profMeta = (window._currentProfileMeta && typeof window._currentProfileMeta === "object") ? window._currentProfileMeta : {};
  const profIsCasting = Boolean(profMeta.isCastingLead);
  const profDomain = String(window._currentProfileDomain || "GENERAL").trim().toUpperCase();

  const payload = {
    action: "intakeCandidate",
    scoutId: activeScoutId,
    eventType: "DIRECTORIAL_REFLECTION",
    notes: reflectionText,
    isCastingLead: profIsCasting,
    primaryDomain: profDomain,
    directedSector: profIsCasting ? "TALENT" : profDomain
  };

  try {
    const res = await postScoutApi(payload);
    if (!res || !res.ok) throw new Error(res?.error || "Failed to recalibrate profile.");

    inputEl.value = "";
    const profRes = res.candidate || res;
    if (typeof syncCandidateCacheFromProfileRes_ === "function") {
      syncCandidateCacheFromProfileRes_(profRes);
    }
    window._actionsLoadedOnce = false;
    if (typeof applyPipelineFilters === "function" && Array.isArray(cachedCandidates) && cachedCandidates.length > 0) {
      applyPipelineFilters();
    }

    const backBtn = document.getElementById("btnBackToPipeline");
    const wasFromPipeline = Boolean(backBtn && backBtn.style.display !== "none");

    if (typeof renderCandidateProfile === "function") {
      renderCandidateProfile(profRes, {
        preservePipelineCache: true,
        fromPipeline: wasFromPipeline,
        skipScroll: true
      });
    }
    
    if (typeof showToast === "function") {
      showToast("Living profile recalibrated & chronicle updated!");
    }
  } catch (err) {
    alert("⚠️ Calibration notice: " + err.message);
  } finally {
    btn.disabled = false;
    btn.innerText = originalText;
  }
}

function renderArmedI8Banner_(session) {
  const banner = document.getElementById("armedI8Banner");
  if (!banner) return;

  if (!session || !session.scoutId || (session.expiresAt && Number(session.expiresAt) <= Date.now())) {
    window._armedSessionScoutId = "";
    banner.style.display = "none";
    return;
  }

  window._armedSessionScoutId = session.scoutId;
  const nameEl = document.getElementById("armedI8Name");
  const idEl = document.getElementById("armedI8Id");
  const metaEl = document.getElementById("armedI8Meta");
  if (nameEl) nameEl.innerText = session.name || "Contact";
  if (idEl) idEl.innerText = `[${session.scoutId}]`;

  if (metaEl) {
    const parts = [];
    parts.push(session.autoDisarm === false ? "Keep Armed (4h multi-part)" : "Auto-disarms after 1st recording");
    if (session.expiresAt) {
      const expStr = new Date(Number(session.expiresAt)).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      parts.push("Expires " + expStr);
    }
    if (session.focusPrompt) parts.push("Focus: " + session.focusPrompt);
    metaEl.innerText = parts.join(" · ");
  }

  banner.style.display = "flex";
}

async function refreshArmedI8Banner() {
  const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
  if (!webAppUrl) return;
  try {
    const res = await postScoutApi({ action: "getArmedScoutSession" });
    if (res && res.ok) {
      renderArmedI8Banner_(res.armed ? res.session : null);
    }
  } catch (e) {}
}

function openArmI8Modal(explicitId, explicitName) {
  const targetId = String(explicitId || window.currentScoutId || (typeof currentScoutId !== "undefined" ? currentScoutId : "") || "").trim();
  if (!targetId || targetId.indexOf("SCT_") !== 0) {
    alert("Open or select a candidate profile first.");
    return;
  }
  const targetName = String(explicitName || document.getElementById("resName")?.innerText || "Contact").trim();
  window._armTargetScoutId = targetId;

  const nameEl = document.getElementById("armTargetName");
  const idEl = document.getElementById("armTargetId");
  const focusEl = document.getElementById("armFocusInput");
  const keepCheck = document.getElementById("armKeepArmedCheck");
  const btn = document.getElementById("btnConfirmArmI8");

  if (nameEl) nameEl.innerText = targetName;
  if (idEl) idEl.innerText = `[${targetId}]`;
  if (focusEl) focusEl.value = (document.getElementById("analysisFocus")?.value || "").trim();
  if (keepCheck) keepCheck.checked = false;
  if (btn) { btn.disabled = false; btn.innerText = "🎙️ Arm i8 Now"; }

  const modal = document.getElementById("armI8Modal");
  if (modal) modal.style.display = "flex";
}

function closeArmI8Modal() {
  const modal = document.getElementById("armI8Modal");
  if (modal) modal.style.display = "none";
  window._armTargetScoutId = "";
}

async function confirmArmI8Session() {
  const btn = document.getElementById("btnConfirmArmI8");
  if (!btn || btn.disabled) return;
  const scoutId = String(window._armTargetScoutId || "").trim();
  if (!scoutId || scoutId.indexOf("SCT_") !== 0) {
    alert("Missing valid candidate Scout ID.");
    return;
  }

  const focusPrompt = (document.getElementById("armFocusInput")?.value || "").trim();
  const keepArmed = Boolean(document.getElementById("armKeepArmedCheck")?.checked);

  btn.disabled = true;
  btn.innerText = "⏳ Arming...";
  try {
    const res = await postScoutApi({
      action: "armScoutSession",
      scoutId: scoutId,
      focusPrompt: focusPrompt,
      autoDisarm: !keepArmed
    });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to arm i8 session.");
    renderArmedI8Banner_(res.session);
    closeArmI8Modal();
    if (typeof showToast === "function") {
      showToast(`🎙️ i8 armed for ${res.session?.name || scoutId}!`);
    }
  } catch (err) {
    alert("⚠️ Arm notice: " + (err && err.message ? err.message : err));
  } finally {
    btn.disabled = false;
    btn.innerText = "🎙️ Arm i8 Now";
  }
}

async function disarmI8Session() {
  const btn = document.getElementById("btnDisarmI8");
  if (btn && btn.disabled) return;
  if (btn) { btn.disabled = true; btn.innerText = "Disarming..."; }
  try {
    const res = await postScoutApi({ action: "armScoutSession", disarm: true });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to disarm i8.");
    renderArmedI8Banner_(null);
    if (typeof showToast === "function") showToast("i8 disarmed.");
  } catch (err) {
    alert("⚠️ Disarm notice: " + (err && err.message ? err.message : err));
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = "✕ Disarm"; }
  }
}

function openArmedI8Profile() {
  if (!window._armedSessionScoutId) return;
  if (typeof openDeepLinkedScoutProfile_ === "function") {
    openDeepLinkedScoutProfile_(window._armedSessionScoutId);
  }
}

// ==========================================
// 💬 PHASE 4B: DUE DILIGENCE CHAT & PIN CONTROLLER
// ==========================================
function toggleChatWebQueryInput() {
  const cb = document.getElementById("chatRunWebCheck");
  const qEl = document.getElementById("chatWebQuery");
  if (!qEl) return;
  qEl.style.display = (cb && cb.checked) ? "block" : "none";
}

function appendChatBubble_(role, htmlContent) {
  const box = document.getElementById("chatMessages");
  if (!box) return;
  const div = document.createElement("div");
  div.className = "chat-bubble " + (role === "user" ? "user" : "assistant");
  div.innerHTML = htmlContent;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

async function sendScoutChatMessage(presetQuestion) {
  const btn = document.getElementById("btnSendChat");
  const inputEl = document.getElementById("chatQuestionInput");
  if (!btn || btn.disabled) return;

  const activeScoutId = String(window.currentScoutId || (typeof currentScoutId !== "undefined" ? currentScoutId : "") || "").trim();
  if (!activeScoutId || activeScoutId.indexOf("SCT_") !== 0) {
    alert("Open a candidate dossier first.");
    return;
  }

  const question = String(presetQuestion || (inputEl ? inputEl.value : "") || "").trim();
  if (!question) {
    alert("Please type a follow-up question first.");
    if (inputEl) inputEl.focus();
    return;
  }

  const safeEscape = (typeof escapeHtml === "function")
    ? escapeHtml
    : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const agentMode = document.getElementById("chatAgentMode")?.value || "STRATEGIST";
  const runWebCheck = Boolean(document.getElementById("chatRunWebCheck")?.checked);
  const webQuery = runWebCheck ? (document.getElementById("chatWebQuery")?.value || "").trim() : "";

  const reqScoutId = activeScoutId;
  const historySnapshot = Array.isArray(window._activeChatHistory) ? window._activeChatHistory.slice(-6) : [];

  appendChatBubble_("user", safeEscape(question));
  if (!presetQuestion && inputEl) inputEl.value = "";
  const followBox = document.getElementById("chatFollowUps");
  if (followBox) followBox.innerHTML = "";

  btn.disabled = true;
  const origLabel = btn.innerText;
  btn.innerText = runWebCheck ? "🔍 Checking web & transcripts..." : "⏳ Thinking...";

  try {
    const res = await postScoutApi({
      action: "askScoutDossier",
      scoutId: reqScoutId,
      question: question,
      agentMode: agentMode,
      runWebCheck: runWebCheck,
      webQuery: webQuery,
      chatHistory: historySnapshot
    });

    if (!res || !res.ok) {
      throw new Error((res && res.error) || "Chat failed.");
    }

    // Abort rendering if user switched to a different candidate while Gemini was responding
    if (window._activeChatScoutId !== reqScoutId) return;

    if (!Array.isArray(window._activeChatHistory)) window._activeChatHistory = [];
    window._activeChatHistory.push({ role: "user", text: question });
    window._activeChatHistory.push({ role: "assistant", text: res.answer || "" });
    if (window._activeChatHistory.length > 12) {
      window._activeChatHistory = window._activeChatHistory.slice(-12);
    }

    const metaBits = [];
    if (res.transcriptsLoaded > 0) metaBits.push(`📄 ${res.transcriptsLoaded} transcript(s)`);
    if (res.webChecked) metaBits.push(res.webResultsFound ? "🌐 Web corroborated" : "🌐 Web checked (no new hits)");

    const pinText = String(res.suggestedPin || res.answer || "").trim();
    const bubbleHtml =
      `<div>${safeEscape(res.answer || "")}</div>` +
      (metaBits.length ? `<div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 6px;">${safeEscape(metaBits.join(" · "))}</div>` : "") +
      (pinText ? `<div style="margin-top: 8px;"><button type="button" class="btn-pill push" data-pin="${safeEscape(pinText)}" onclick="pinChatInsight(this.dataset.pin, this)">📌 Pin to Chronicle</button></div>` : "");

    appendChatBubble_("assistant", bubbleHtml);

    if (followBox && Array.isArray(res.suggestedFollowUps) && res.suggestedFollowUps.length > 0) {
      followBox.innerHTML = res.suggestedFollowUps.slice(0, 3).map(q => {
        const cleanQ = String(q || "").trim();
        if (!cleanQ) return "";
        return `<button type="button" class="chat-chip" data-q="${safeEscape(cleanQ)}" onclick="sendScoutChatMessage(this.dataset.q)">${safeEscape(cleanQ)}</button>`;
      }).filter(Boolean).join("");
    }
  } catch (err) {
    if (window._activeChatScoutId === reqScoutId) {
      appendChatBubble_("assistant", `<span style="color: var(--red);">⚠️ ${safeEscape(err && err.message ? err.message : err)}</span>`);
      if (!presetQuestion && inputEl && !inputEl.value) inputEl.value = question;
    }
  } finally {
    btn.disabled = false;
    btn.innerText = origLabel;
  }
}

async function pinChatInsight(noteText, btnEl) {
  if (btnEl && btnEl.disabled) return;
  const activeScoutId = String(window.currentScoutId || (typeof currentScoutId !== "undefined" ? currentScoutId : "") || "").trim();
  const cleanNote = String(noteText || "").trim();
  if (!activeScoutId || activeScoutId.indexOf("SCT_") !== 0 || !cleanNote) return;

  const reqScoutId = activeScoutId;
  const origText = btnEl ? btnEl.innerText : "📌 Pin to Chronicle";
  if (btnEl) { btnEl.disabled = true; btnEl.innerText = "⏳ Pinning..."; }

  try {
    const res = await postScoutApi({
      action: "pinScoutNote",
      scoutId: reqScoutId,
      noteText: cleanNote,
      source: "DUE_DILIGENCE_CHAT"
    });
    if (!res || !res.ok) throw new Error((res && res.error) || "Failed to pin note.");

    if (window._activeChatScoutId === reqScoutId && Array.isArray(res.chronicle)) {
      if (typeof renderChronicleList_ === "function") renderChronicleList_(res.chronicle);
      if (typeof renderPhase4Insights_ === "function") renderPhase4Insights_({ scoutId: reqScoutId, chronicle: res.chronicle });
    }
if (window._activeChatScoutId === reqScoutId && Array.isArray(res.chronicle)) {
      if (typeof updateWorkspaceTabBadges_ === "function") {
        updateWorkspaceTabBadges_({ chronicle: res.chronicle, entityMeta: window._currentProfileMeta });
      }
    }
    const cached = (typeof findCandidateByScoutId === "function") ? findCandidateByScoutId(reqScoutId) : null;
    if (cached && Array.isArray(res.chronicle)) {
      cached.eventChronicle = res.chronicle;
    }

    if (btnEl) {
      btnEl.disabled = true;
      btnEl.classList.remove("push");
      btnEl.innerText = "✅ Pinned";
    }
    if (typeof showToast === "function") showToast("📌 Insight pinned to Chronicle!");
  } catch (err) {
    alert("⚠️ Pin notice: " + (err && err.message ? err.message : err));
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.innerText = origText;
    }
  }
}


