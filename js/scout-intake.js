function formatMmSs_(ms) {
    const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return m + ":" + s;
  }

  function getStep1Attachments_() {
    const list = [];
    if (photoAssetBase64) {
      list.push({ kind: "photo", label: window._photoFileName || "Card Photo", base64Asset: photoAssetBase64, mimeType: photoMimeType });
    }
    if (audioAssetBase64) {
      list.push({ kind: "audio", label: "Voice Memo", base64Asset: audioAssetBase64, mimeType: audioMimeType });
    }
    if (Array.isArray(window._step1ExtraFiles)) {
      window._step1ExtraFiles.forEach(item => {
        if (item && item.base64Asset && list.length < 3) {
          list.push({ kind: "file", label: item.label || "File", base64Asset: item.base64Asset, mimeType: item.mimeType || "application/octet-stream" });
        }
      });
    }
    return list;
  }

  function getTotalAttachedBytes_() {
    let total = getApproxAssetBytes_(photoAssetBase64) + getApproxAssetBytes_(audioAssetBase64);
    if (Array.isArray(window._step1ExtraFiles)) {
      window._step1ExtraFiles.forEach(item => { total += getApproxAssetBytes_(item && item.base64Asset); });
    }
    return total;
  }

  function renderAttachmentChips_() {
    const box = document.getElementById("attachmentChips");
    const clearBtn = document.getElementById("btnClearMedia");
    if (!box) return;
    const items = getStep1Attachments_();
    if (clearBtn) clearBtn.style.display = items.length > 0 ? "inline-block" : "none";
const genBtn = document.getElementById("genericFileBtn");
    if (genBtn) genBtn.classList.toggle("active", Array.isArray(window._step1ExtraFiles) && window._step1ExtraFiles.length > 0);
    if (!items.length) {
      box.innerHTML = "";
      box.style.display = "none";
      return;
    }
    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    box.innerHTML = items.map((it, idx) => {
      const icon = it.kind === "photo" ? "📷" : (it.kind === "audio" ? "🎙️" : "📎");
      const kb = Math.max(1, Math.round(getApproxAssetBytes_(it.base64Asset) / 1024));
      return `<span class="media-chip">${icon} ${safeEscape(String(it.label || "").slice(0, 22))} (${kb} KB) <button type="button" data-kind="${safeEscape(it.kind)}" data-idx="${idx}" onclick="removeAttachmentChip(this.dataset.kind, Number(this.dataset.idx))" aria-label="Remove attachment">✕</button></span>`;
    }).join("");
    box.style.display = "flex";
  }

  function removeAttachmentChip(kind, idx) {
    if (kind === "photo") {
      clearPhotoAttachmentUI();
    } else if (kind === "audio") {
      clearAudioAttachmentUI();
    } else if (Array.isArray(window._step1ExtraFiles)) {
      const offset = (photoAssetBase64 ? 1 : 0) + (audioAssetBase64 ? 1 : 0);
      const extraIdx = idx - offset;
      if (extraIdx >= 0 && extraIdx < window._step1ExtraFiles.length) {
        window._step1ExtraFiles.splice(extraIdx, 1);
      }
      updateCaptureStatusUI_();
    }
  }

  function updateAnalysisFocusBadge_() {
    const btn = document.getElementById("btnToggleFocus");
    const wrap = document.getElementById("analysisFocusWrap");
    const val = (document.getElementById("analysisFocus")?.value || "").trim();
    if (!btn) return;
    const isOpen = Boolean(wrap && wrap.style.display !== "none");
    if (isOpen) {
      btn.innerText = "🎯 Hide Focus";
      btn.classList.add("active");
    } else if (val) {
      btn.innerText = "🎯 Focus (Active)";
      btn.classList.add("active");
    } else {
      btn.innerText = "🎯 + Focus";
      btn.classList.remove("active");
    }
  }

  function toggleAnalysisFocusInput(forceOpen) {
    const wrap = document.getElementById("analysisFocusWrap");
    const input = document.getElementById("analysisFocus");
    if (!wrap) return;
    const nextShow = (typeof forceOpen === "boolean") ? forceOpen : (wrap.style.display === "none" || !wrap.style.display);
    wrap.style.display = nextShow ? "block" : "none";
    if (nextShow && input) input.focus();
    updateAnalysisFocusBadge_();
  }

  function setIntakeMode(mode) {
    intakeMode = mode;
    const btnNew = document.getElementById("btnModeNew");
    const btnAppend = document.getElementById("btnModeAppend");
    const appendBox = document.getElementById("appendProfileBox");

    if (mode === "NEW") {
      if (btnNew) btnNew.classList.add("active");
      if (btnAppend) btnAppend.classList.remove("active");
      if (appendBox) appendBox.style.display = "none";
      clearSelectedProfile();
    } else {
      if (btnNew) btnNew.classList.remove("active");
      if (btnAppend) btnAppend.classList.add("active");
      if (appendBox) appendBox.style.display = "block";
      const input = document.getElementById("profileSearchInput");
      if (input) input.focus();
    }
  }

  function handleProfileSearch(rawQuery) {
    const query = String(rawQuery || "").trim().toLowerCase();
    const dropdown = document.getElementById("autocompleteDropdown");
    if (!dropdown) return;

    clearTimeout(searchDebounceTimer);
    const myToken = ++activeSearchToken;

    if (query.length < 2) {
      lastAutocompleteMatches = [];
      dropdown.style.display = "none";
      return;
    }

    // 1. Instant Local RAM Search (0ms response)
    let localMatches = [];
    if (typeof cachedCandidates !== "undefined" && Array.isArray(cachedCandidates)) {
      localMatches = cachedCandidates.filter(c => {
        if (!c) return false;
        const st = String(c.engagementStage || c.nurtureStatus || "").trim().toUpperCase();
        if (st === "ARCHIVED") return false;
        return (c.fullName && c.fullName.toLowerCase().includes(query)) ||
               (c.primaryHandle && c.primaryHandle.toLowerCase().includes(query)) ||
               (c.contactEmail && c.contactEmail.toLowerCase().includes(query)) ||
               (c.scoutId && c.scoutId.toLowerCase().includes(query));
      }).slice(0, 5);
    }

    if (localMatches.length > 0) {
      renderAutocompleteMatches(localMatches);
    } else {
      dropdown.innerHTML = `<div style="padding: 10px 14px; font-size: 0.8rem; color: var(--text-muted);">Searching cloud profiles...</div>`;
      dropdown.style.display = "block";
    }

    // 2. Debounced Cloud Search
    searchDebounceTimer = setTimeout(async () => {
      const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
      if (!webAppUrl || myToken !== activeSearchToken) return;

      try {
        const data = await postScoutApi({ action: "searchScoutProfiles", query: query });
        if (myToken !== activeSearchToken) return;

        if (data && data.ok && Array.isArray(data.matches)) {
          const existingIds = new Set(localMatches.map(m => m.scoutId));
          const newCloudMatches = data.matches.filter(m => !existingIds.has(m.scoutId));
          const combined = localMatches.concat(newCloudMatches).slice(0, 8);
          renderAutocompleteMatches(combined);
        } else if (localMatches.length === 0) {
          renderAutocompleteMatches([]);
        }
      } catch (err) {
        if (myToken === activeSearchToken && localMatches.length === 0) {
          renderAutocompleteMatches([]);
        }
      }
    }, 280);
  }

  function renderAutocompleteMatches(matches) {
    const dropdown = document.getElementById("autocompleteDropdown");
    if (!dropdown) return;

    lastAutocompleteMatches = Array.isArray(matches) ? matches : [];

    if (lastAutocompleteMatches.length === 0) {
      dropdown.innerHTML = `<div style="padding: 10px 14px; font-size: 0.8rem; color: var(--text-muted);">No matching profiles found.</div>`;
      dropdown.style.display = "block";
      return;
    }

    dropdown.innerHTML = lastAutocompleteMatches.map((m, idx) => `
      <div class="autocomplete-item" onclick="selectProfileByIndex(${idx})">
        <div>
          <div class="ac-name">${escapeHtml(m.fullName || "Unknown Contact")}</div>
          <div class="ac-meta">${escapeHtml(m.primaryHandle || m.contactEmail || m.scoutId)}</div>
        </div>
        <span class="badge badge-promising" style="font-size: 0.7rem; padding: 2px 6px;">Select ➔</span>
      </div>
    `).join("");

    dropdown.style.display = "block";
  }

  function selectProfileByIndex(idx) {
    const match = lastAutocompleteMatches[idx];
    if (!match) return;
    selectProfileForAppend(match.scoutId, match.fullName || "Unknown Contact");
  }

  function selectProfileForAppend(scoutId, fullName) {
    activeSearchToken++; // Cancel any in-flight search responses
    clearTimeout(searchDebounceTimer);

    selectedAppendScoutId = scoutId;
    selectedAppendName = fullName;

    const nameEl = document.getElementById("selectedProfileName");
    const idEl = document.getElementById("selectedProfileId");
    const badgeEl = document.getElementById("selectedProfileBadge");
    const dropdown = document.getElementById("autocompleteDropdown");
    const input = document.getElementById("profileSearchInput");
    const statusEl = document.getElementById("captureStatus");

    if (nameEl) nameEl.innerText = fullName;
    if (idEl) idEl.innerText = `[${scoutId}]`;
    if (badgeEl) badgeEl.style.display = "flex";
    if (dropdown) dropdown.style.display = "none";
    if (input) input.value = "";
    if (statusEl) statusEl.innerText = `Appending to ${fullName}`;
  }

  function clearSelectedProfile() {
    activeSearchToken++;
    clearTimeout(searchDebounceTimer);

    selectedAppendScoutId = "";
    selectedAppendName = "";
    lastAutocompleteMatches = [];

    const badge = document.getElementById("selectedProfileBadge");
    if (badge) badge.style.display = "none";
    const dropdown = document.getElementById("autocompleteDropdown");
    if (dropdown) dropdown.style.display = "none";
    const statusEl = document.getElementById("captureStatus");
    if (statusEl) statusEl.innerText = "Ready";
    if (intakeMode === "APPEND") {
      const input = document.getElementById("profileSearchInput");
      if (input) input.focus();
    }
  }

  // Close autocomplete if user taps outside
  document.addEventListener("click", (e) => {
    const appendBox = document.getElementById("appendProfileBox");
    if (appendBox && !appendBox.contains(e.target)) {
      activeSearchToken++;
      const dropdown = document.getElementById("autocompleteDropdown");
      if (dropdown) dropdown.style.display = "none";
    }
  });

// File Upload Ingestion with Automatic Mobile Downsampling (Prevents 10MB GAS Overflows)
  function handleFileSelected(event) {
    if ((typeof mediaRecorder !== "undefined" && mediaRecorder && mediaRecorder.state === "recording")
        || (typeof isAudioBusy !== "undefined" && isAudioBusy)) {
      alert("Please stop or finish your voice recording before attaching a photo.");
      event.target.value = "";
      return;
    }

    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onerror = function() {
      clearPhotoAttachmentUI();
      const statusEl = document.getElementById("captureStatus");
      if (statusEl) statusEl.innerText = "Photo read failed — please retry";
      alert("Could not read the selected image file.");
    };

    reader.onload = function(e) {
      const img = new Image();
      img.onerror = function() {
        clearPhotoAttachmentUI();
        const statusEl = document.getElementById("captureStatus");
        if (statusEl) statusEl.innerText = "Unsupported image format";
        alert("Could not decode image. Please select a JPEG, PNG, or WebP photo.");
      };
      img.onload = function() {
        // Downscale to max 1280px maintaining aspect ratio
        const maxDim = 1280;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);

        // Compress to efficient JPEG (~150-250KB) & check combined 10 MB payload ceiling
        const nextPhotoData = canvas.toDataURL("image/jpeg", 0.75);
        const extraExisting = getTotalAttachedBytes_() - getApproxAssetBytes_(photoAssetBase64);
        if (getApproxAssetBytes_(nextPhotoData) + extraExisting > MAX_RAW_MEDIA_BYTES) {
          clearPhotoAttachmentUI();
          alert("Combined attachments exceed the 7.5 MB limit. Clear or shorten another attachment first.");
          return;
        }
        if (!photoAssetBase64 && getStep1Attachments_().length >= 3) {
          clearPhotoAttachmentUI();
          alert("Maximum 3 attachments per capture.");
          return;
        }
        photoMimeType = "image/jpeg";
        photoAssetBase64 = nextPhotoData;
        window._photoFileName = file.name || "Card Photo";
        const photoBtn = document.getElementById("photoBtn");
        if (photoBtn) photoBtn.classList.add("active");
        updateCaptureStatusUI_();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }


  function teardownWavNodes_() {
    if (!activeWavRecorder) return;
    const w = activeWavRecorder;
    w.stopped = true;
    try { if (w.processor) { w.processor.onaudioprocess = null; w.processor.disconnect(); } } catch (eP) {}
    try { if (w.source) w.source.disconnect(); } catch (eS) {}
    try { if (w.zeroGain) w.zeroGain.disconnect(); } catch (eG) {}
    try { if (w.ctx && w.ctx.state !== "closed") w.ctx.close(); } catch (eC) {}
    activeWavRecorder = null;
    if (mediaRecorder && typeof mediaRecorder.stop !== "function") mediaRecorder = null;
  }

  function encodeWav16kBlob_(chunks, inputSampleRate) {
    let totalLen = 0;
    for (let i = 0; i < chunks.length; i++) totalLen += chunks[i].length;
    if (totalLen === 0) return { blob: new Blob([], { type: "audio/wav" }), durationSec: 0 };

    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      merged.set(chunks[i], offset);
      offset += chunks[i].length;
    }

    const inRate = Number(inputSampleRate) || 44100;
    const outRate = 8000;
    const ratio = inRate / outRate;
    const outLen = Math.max(1, Math.floor(totalLen / ratio));
    const dataBytes = outLen * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    const writeStr = function(pos, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, outRate, true);
    view.setUint32(28, outRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, dataBytes, true);

    let writePos = 44;
    for (let i = 0; i < outLen; i++) {
      const srcStart = Math.floor(i * ratio);
      const srcEnd = Math.min(totalLen, Math.max(srcStart + 1, Math.floor((i + 1) * ratio)));
      let sum = 0;
      for (let j = srcStart; j < srcEnd; j++) sum += merged[j];
      const sample = sum / (srcEnd - srcStart);
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(writePos, clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF, true);
      writePos += 2;
    }

    return {
      blob: new Blob([buffer], { type: "audio/wav" }),
      durationSec: Math.max(1, Math.round(outLen / outRate))
    };
  }

  function getApproxAssetBytes_(dataUri) {
    if (!dataUri) return 0;
    const str = String(dataUri);
    const idx = str.indexOf("base64,");
    const b64Len = idx >= 0 ? (str.length - idx - 7) : str.length;
    return Math.max(0, Math.ceil((b64Len * 3) / 4));
  }

  function updateCaptureStatusUI_(audioKb, durationLabel) {
    const statusEl = document.getElementById("captureStatus");
    if (typeof renderAttachmentChips_ === "function") renderAttachmentChips_();
    if (!statusEl) return;

    const items = getStep1Attachments_();
    const hasPhoto = Boolean(photoAssetBase64);
    const hasAudio = Boolean(audioAssetBase64);
    if (hasPhoto && hasAudio) {
      statusEl.innerText = "📷 Photo + 🎙️ Voice memo ready" + (durationLabel ? " (" + durationLabel + "s)" : "");
    } else if (hasPhoto) {
      statusEl.innerText = "📷 Card photo compressed & ready";
    } else if (hasAudio) {
      const kb = audioKb || Math.round(getApproxAssetBytes_(audioAssetBase64) / 1024);
      statusEl.innerText = "🎙️ Voice memo ready (" + kb + " KB" + (durationLabel ? " · " + durationLabel + "s" : "") + ")";
    } else if (items.length > 0) {
      statusEl.innerText = `📎 ${items.length} file(s) attached`;
    } else if (intakeMode === "APPEND" && selectedAppendName) {
      statusEl.innerText = "Appending to " + selectedAppendName;
    } else {
      statusEl.innerText = "Ready";
    }
  }

  function clearAllMediaAttachments() {
    window._step1ExtraFiles = [];
    const genIn = document.getElementById("genericFileInput");
    if (genIn) genIn.value = "";
    clearPhotoAttachmentUI();
    clearAudioAttachmentUI();
    updateCaptureStatusUI_();
  }

  function clearAudioAttachmentUI() {
    if (audioMaxTimer) {
      clearTimeout(audioMaxTimer);
      audioMaxTimer = null;
    }
    if (audioElapsedTimer) {
      clearInterval(audioElapsedTimer);
      audioElapsedTimer = null;
    }
    teardownWavNodes_();
    if (activeMediaStream) {
      activeMediaStream.getTracks().forEach(t => t.stop());
      activeMediaStream = null;
    }
    audioAssetBase64 = null;
    audioMimeType = "audio/wav";
    const micBtn = document.getElementById("micBtn");
    const timerSpan = document.getElementById("micBtnTimer");
    if (micBtn) {
      micBtn.disabled = false;
      micBtn.classList.remove("recording", "active");
    }
    if (timerSpan) {
      timerSpan.innerText = "00:00";
      timerSpan.style.display = "none";
    }
    const preview = document.getElementById("audioPreview");
    if (preview) {
      preview.pause();
      if (preview.readyState > 0) preview.currentTime = 0;
      preview.removeAttribute("src");
      preview.load();
      preview.style.display = "none";
    }
    if (activeAudioObjectUrl) {
      URL.revokeObjectURL(activeAudioObjectUrl);
      activeAudioObjectUrl = null;
    }
    updateCaptureStatusUI_();
  }

  function clearPhotoAttachmentUI() {
    photoAssetBase64 = null;
    photoMimeType = "image/jpeg";
    window._photoFileName = "";
    const fileIn = document.getElementById("fileInput");
    if (fileIn) fileIn.value = "";
    const photoBtn = document.getElementById("photoBtn");
    if (photoBtn) {
      photoBtn.classList.remove("active");
    }
    updateCaptureStatusUI_();
  }

  async function finalizeRecordedBlob_(recordedBlob, resolvedMime, durationLabel) {
    const micBtn = document.getElementById("micBtn");
    const analyzeBtn = document.getElementById("btnAnalyze");
    const preview = document.getElementById("audioPreview");
    const statusEl = document.getElementById("captureStatus");

    if (!recordedBlob || recordedBlob.size === 0) {
      isAudioBusy = false;
      clearAudioAttachmentUI();
      if (analyzeBtn) analyzeBtn.disabled = false;
      if (statusEl) statusEl.innerText = "Recording too short — try again";
      return;
    }
    const otherBytes = getTotalAttachedBytes_() - getApproxAssetBytes_(audioAssetBase64);
    if (recordedBlob.size + otherBytes > MAX_RAW_MEDIA_BYTES) {
      isAudioBusy = false;
      clearAudioAttachmentUI();
      if (analyzeBtn) analyzeBtn.disabled = false;
      if (statusEl) statusEl.innerText = "Recording too large — keep under 5m";
      alert("Combined attachments exceed the 7.5 MB limit. Please record a shorter voice note.");
      return;
    }
    if (!audioAssetBase64 && getStep1Attachments_().length >= 3) {
      isAudioBusy = false;
      clearAudioAttachmentUI();
      if (analyzeBtn) analyzeBtn.disabled = false;
      alert("Maximum 3 attachments per capture.");
      return;
    }

    audioMimeType = String(resolvedMime || "audio/wav").split(";")[0].trim();

    if (preview) {
      if (activeAudioObjectUrl) URL.revokeObjectURL(activeAudioObjectUrl);
      activeAudioObjectUrl = URL.createObjectURL(recordedBlob);
      preview.src = activeAudioObjectUrl;
      preview.style.display = "block";
      preview.load();
    }

    try {
      audioAssetBase64 = await new Promise(function(resolve, reject) {
        const reader = new FileReader();
        reader.onloadend = function() { resolve(reader.result); };
        reader.onerror = function() { reject(reader.error || new Error("FileReader failed.")); };
        reader.readAsDataURL(recordedBlob);
      });

      if (micBtn) {
        micBtn.disabled = false;
        micBtn.classList.add("active");
        const timerSpan = document.getElementById("micBtnTimer");
        if (timerSpan) timerSpan.style.display = "none";
      }
      updateCaptureStatusUI_(Math.round(recordedBlob.size / 1024), durationLabel);
    } catch (eConv) {
      clearAudioAttachmentUI();
      alert("Audio encoding error: " + eConv.message);
    } finally {
      isAudioBusy = false;
      if (analyzeBtn) analyzeBtn.disabled = false;
    }
  }

  async function toggleAudioRecording() {
    const micBtn = document.getElementById("micBtn");
    const analyzeBtn = document.getElementById("btnAnalyze");
    const statusEl = document.getElementById("captureStatus");
    if (!micBtn) return;

    // 1A. Stop active PCM/WAV recording
    if (activeWavRecorder && !activeWavRecorder.stopped) {
      if (audioMaxTimer) { clearTimeout(audioMaxTimer); audioMaxTimer = null; }
      isAudioBusy = true;
      micBtn.classList.remove("recording");
      if (audioElapsedTimer) { clearInterval(audioElapsedTimer); audioElapsedTimer = null; }
      const tSpanA = document.getElementById("micBtnTimer");
      if (tSpanA) { tSpanA.innerText = "⏳"; tSpanA.style.display = "inline"; }
      micBtn.disabled = true;
      if (analyzeBtn) analyzeBtn.disabled = true;

      const capturedChunks = activeWavRecorder.pcmChunks;
      const capturedRate = activeWavRecorder.sampleRate;
      teardownWavNodes_();
      if (activeMediaStream) {
        activeMediaStream.getTracks().forEach(t => t.stop());
        activeMediaStream = null;
      }

      const wavOut = encodeWav16kBlob_(capturedChunks, capturedRate);
      if (!capturedChunks.length || wavOut.blob.size <= 44) {
        await finalizeRecordedBlob_(new Blob([]), "audio/wav", 0);
        return;
      }
      await finalizeRecordedBlob_(wavOut.blob, "audio/wav", wavOut.durationSec);
      return;
    }

    // 1B. Stop fallback MediaRecorder if active
    if (mediaRecorder && mediaRecorder.state === "recording" && typeof mediaRecorder.stop === "function") {
      if (audioMaxTimer) { clearTimeout(audioMaxTimer); audioMaxTimer = null; }
      isAudioBusy = true;
      micBtn.classList.remove("recording");
      if (audioElapsedTimer) { clearInterval(audioElapsedTimer); audioElapsedTimer = null; }
      const tSpanB = document.getElementById("micBtnTimer");
      if (tSpanB) { tSpanB.innerText = "⏳"; tSpanB.style.display = "inline"; }
      micBtn.disabled = true;
      if (analyzeBtn) analyzeBtn.disabled = true;
      mediaRecorder.stop();
      return;
    }

    // Prevent double-tap while permission prompt or encoding is in progress
    if (isAudioBusy) return;

    const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || (!AudioCtxClass && typeof MediaRecorder === "undefined")) {
      alert("Audio recording is not supported in this browser/context (HTTPS required).");
      return;
    }

    // 2. Start fresh recording session
    isAudioBusy = true;
    micBtn.disabled = true;

    try {
      // Reset only prior audio; keep any snapped photo attached for simultaneous submit
      clearAudioAttachmentUI();
      micBtn.disabled = true;

      activeMediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

      if (AudioCtxClass) {
        const ctx = new AudioCtxClass();
        if (ctx.state === "suspended") await ctx.resume();
        const source = ctx.createMediaStreamSource(activeMediaStream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        const zeroGain = ctx.createGain();
        zeroGain.gain.value = 0;

        const pcmChunks = [];
        activeWavRecorder = {
          ctx: ctx,
          source: source,
          processor: processor,
          zeroGain: zeroGain,
          pcmChunks: pcmChunks,
          sampleRate: ctx.sampleRate || 44100,
          stopped: false
        };
        mediaRecorder = { state: "recording" };

        processor.onaudioprocess = function(ev) {
          if (!activeWavRecorder || activeWavRecorder.stopped) return;
          const ch = ev.inputBuffer.getChannelData(0);
          pcmChunks.push(new Float32Array(ch));
        };

        source.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(ctx.destination);
      } else {
        audioChunks = [];
        const candidateTypes = ["audio/mp4", "audio/aac", "audio/webm;codecs=opus", "audio/webm"];
        let selectedMime = "";
        if (typeof MediaRecorder.isTypeSupported === "function") {
          selectedMime = candidateTypes.find(t => MediaRecorder.isTypeSupported(t)) || "";
        }
        mediaRecorder = selectedMime
          ? new MediaRecorder(activeMediaStream, { mimeType: selectedMime })
          : new MediaRecorder(activeMediaStream);

        mediaRecorder.ondataavailable = function(e) {
          if (e.data && e.data.size > 0) audioChunks.push(e.data);
        };
        mediaRecorder.onerror = function(e) {
          if (activeMediaStream) {
            activeMediaStream.getTracks().forEach(t => t.stop());
            activeMediaStream = null;
          }
          isAudioBusy = false;
          clearAudioAttachmentUI();
          if (analyzeBtn) analyzeBtn.disabled = false;
          if (statusEl) statusEl.innerText = "Recording failed";
          alert("Audio recording error: " + (e?.error?.message || "Hardware stream interrupted."));
        };
        mediaRecorder.onstop = async function() {
          if (activeMediaStream) {
            activeMediaStream.getTracks().forEach(t => t.stop());
            activeMediaStream = null;
          }
          const resolvedMime = mediaRecorder.mimeType || (audioChunks[0] && audioChunks[0].type) || selectedMime || "audio/mp4";
          const recordedBlob = new Blob(audioChunks, { type: resolvedMime });
          await finalizeRecordedBlob_(recordedBlob, resolvedMime, "");
        };
        mediaRecorder.start();
      }

      if (audioMaxTimer) clearTimeout(audioMaxTimer);
      audioMaxTimer = setTimeout(() => {
        if ((activeWavRecorder && !activeWavRecorder.stopped) || (mediaRecorder && mediaRecorder.state === "recording")) {
          if (typeof showToast === "function") showToast("⏱️ 5-minute browser limit reached — use i8 for longer sessions.");
          toggleAudioRecording();
        }
      }, MAX_AUDIO_RECORD_MS);

      audioRecordStartedAt = Date.now();
      const timerSpan = document.getElementById("micBtnTimer");
      if (timerSpan) {
        timerSpan.innerText = "00:00";
        timerSpan.style.display = "inline";
      }
      if (audioElapsedTimer) clearInterval(audioElapsedTimer);
      audioElapsedTimer = setInterval(() => {
        const el = document.getElementById("micBtnTimer");
        if (el) el.innerText = formatMmSs_(Date.now() - audioRecordStartedAt);
      }, 500);

      isAudioBusy = false;
      micBtn.disabled = false;
      micBtn.classList.add("recording");
      if (statusEl) statusEl.innerText = "Recording voice memo (max 5m)...";
    } catch (err) {
      clearAudioAttachmentUI();
      isAudioBusy = false;
      if (analyzeBtn) analyzeBtn.disabled = false;
      alert("Microphone access notice: " + err.message);
    }
  }
  function renderIntakeLensPicker_() {
    const row = document.getElementById("intakeLensRow");
    if (!row) return;
    const customList = (Array.isArray(window._scopeRegistryList) ? window._scopeRegistryList : [])
      .filter(sc => sc && sc.id && sc.id !== "GENERAL" && sc.id !== "WOV_CASTING" && !sc.isBuiltIn);
    if (customList.length === 0) {
      row.innerHTML = "";
      row.style.display = "none";
      return;
    }
    const selected = Array.isArray(window._intakeSelectedScopes) ? window._intakeSelectedScopes : [];
    const safeEscape = (typeof escapeHtml === "function")
      ? escapeHtml
      : s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    row.innerHTML = `<span class="pf-label">Lens:</span>` + customList.map(sc => {
      const isAct = selected.includes(sc.id);
      return `<button type="button" class="pf-pill${isAct ? " active" : ""}" data-scope-id="${safeEscape(sc.id)}" onclick="toggleIntakeLensPill(this.dataset.scopeId)">🏭 ${safeEscape(sc.label || sc.id)}</button>`;
    }).join("");
    row.style.display = "flex";
  }

  function toggleIntakeLensPill(scopeId) {
    const cleanId = String(scopeId || "").trim().toUpperCase();
    if (!cleanId) return;
    if (!Array.isArray(window._intakeSelectedScopes)) window._intakeSelectedScopes = [];
    const idx = window._intakeSelectedScopes.indexOf(cleanId);
    if (idx === -1) {
      if (window._intakeSelectedScopes.length >= 5) window._intakeSelectedScopes.shift();
      window._intakeSelectedScopes.push(cleanId);
    } else {
      window._intakeSelectedScopes.splice(idx, 1);
    }
    renderIntakeLensPicker_();
  }

  // Execute Real-Time Intake
  async function executeIntake() {
    const webAppUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!webAppUrl) {
      alert("Please configure your deployed Apps Script URL in Settings first.");
      openSettings();
      return;
    }

    const btn = document.getElementById("btnAnalyze");
    let notes = document.getElementById("fieldNotes").value.trim();
    // 🛡️ Guard against submitting while recording or encoding audio
    if (mediaRecorder && mediaRecorder.state === "recording") {
      alert("Please stop the voice recording before running due diligence.");
      return;
    }
    if (isAudioBusy) {
      alert("Audio is still finalizing. Please wait a moment.");
      return;
    }
    const hasAnyMedia = getStep1Attachments_().length > 0;
    let analysisFocus = (document.getElementById("analysisFocus")?.value || "").trim();
    if (!notes && !hasAnyMedia && /^https?:\/\/\S+$/i.test(analysisFocus)) {
      if (confirm("You pasted a URL into 🎯 Focus instead of 📝 Field Notes.\n\nMove it into Field Notes above and continue?")) {
        const notesEl = document.getElementById("fieldNotes");
        const focusEl = document.getElementById("analysisFocus");
        if (notesEl) notesEl.value = analysisFocus;
        if (focusEl) focusEl.value = "";
        notes = analysisFocus;
        analysisFocus = "";
        if (typeof updateAnalysisFocusBadge_ === "function") updateAnalysisFocusBadge_();
      } else {
        document.getElementById("fieldNotes")?.focus();
        return;
      }
    }
    if (!notes && !hasAnyMedia) {
      alert("Please provide an encounter note, business card photo, or voice memo.");
      return;
    }
      
    // 🛡️ Append Mode Validation (before locking button)
    if (intakeMode === "APPEND" && !selectedAppendScoutId) {
      alert("Please search and select a profile to append to, or switch to '✨ New Contact'.");
      return;
    }

    btn.disabled = true;
    btn.innerText = "🧠 Analyzing Craft & Synthesizing Dossier...";

    const allAtts = getStep1Attachments_();
    const primaryAsset = allAtts.length > 0 ? allAtts[0].base64Asset : null;
    const primaryMime = allAtts.length > 0 ? allAtts[0].mimeType : "image/jpeg";
    const extraAssets = allAtts.slice(1, 3).map(a => ({ base64Asset: a.base64Asset, mimeType: a.mimeType }));

    const castingChecked = Boolean(document.getElementById("intakeCastingToggle")?.checked);
    const persistObjective = Boolean(document.getElementById("intakePersistObjective")?.checked && analysisFocus);
    const rawEngTags = String(document.getElementById("intakeEngagementTags")?.value || "");
    const mandateTags = Array.from(new Set(
      rawEngTags.split(/[\n,;]+/).map(s => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 24)).filter(t => t && t !== "ALL")
    )).slice(0, 3);
    const restrictedChecked = Boolean(document.getElementById("intakeMandateScope")?.checked);

    const payload = {
      action: "intakeCandidate",
      scoutId: (intakeMode === "APPEND") ? selectedAppendScoutId : "",
      targetName: (intakeMode === "APPEND") ? selectedAppendName : "",
      notes: notes,
      analysisFocus: analysisFocus,
      persistObjective: persistObjective,
      directedSector: castingChecked ? "TALENT" : "AUTO_DETECT",
      eventType: (intakeMode === "APPEND")
        ? (allAtts.length > 0 ? "MULTIMODAL_APPEND" : "FIELD_OBSERVATION")
        : (allAtts.length > 0 ? "MULTIMODAL_CAPTURE" : "INITIAL_INTAKE"),
      base64Asset: primaryAsset,
      mimeType: primaryMime,
      extraAssets: extraAssets
    };
    // In NEW mode send explicit boolean; in APPEND mode send only if checked so existing isCastingLead isn't stripped
    if (intakeMode !== "APPEND" || castingChecked) {
      payload.isCastingLead = castingChecked;
    }
      const rawPickedLenses = Array.isArray(window._intakeSelectedScopes) ? window._intakeSelectedScopes.slice() : [];
    if (intakeMode !== "APPEND") {
      const newLenses = rawPickedLenses.slice();
      if (castingChecked && !newLenses.includes("WOV_CASTING")) newLenses.push("WOV_CASTING");
      if (newLenses.length > 0) payload.activeScopes = newLenses;
    } else if (rawPickedLenses.length > 0) {
      let existingScopes = (window.currentScoutId === selectedAppendScoutId && Array.isArray(window._currentProfileMeta?.activeScopes))
        ? window._currentProfileMeta.activeScopes.slice()
        : (typeof findCandidateByScoutId === "function" && Array.isArray(findCandidateByScoutId(selectedAppendScoutId)?.entityMeta?.activeScopes)
            ? findCandidateByScoutId(selectedAppendScoutId).entityMeta.activeScopes.slice()
            : null);
      if (!existingScopes) {
        try {
          const profLook = await postScoutApi({ action: "getScoutProfile", scoutId: selectedAppendScoutId });
          if (profLook && profLook.ok && Array.isArray(profLook.entityMeta?.activeScopes)) {
            existingScopes = profLook.entityMeta.activeScopes.slice();
          }
        } catch (eScLook) {}
      }
      let mergedScopes = Array.from(new Set((existingScopes || []).concat(rawPickedLenses)));
      if (castingChecked && !mergedScopes.includes("WOV_CASTING")) mergedScopes.push("WOV_CASTING");
      mergedScopes = mergedScopes.filter(s => s && s !== "GENERAL");
      if (mergedScopes.length === 0) mergedScopes = ["GENERAL"];
      payload.activeScopes = mergedScopes.slice(0, 6);
    }
      if (mandateTags.length > 0) {
      payload.engagementTags = mandateTags;
    }
    if (intakeMode !== "APPEND" || restrictedChecked) {
      payload.mandateScope = restrictedChecked ? "CLIENT_RESTRICTED" : "SHARED_NETWORK";
    }
    const resetComposerAfterSuccess_ = () => {
      const notesEl = document.getElementById("fieldNotes");
      if (notesEl) notesEl.value = "";
      const focusEl = document.getElementById("analysisFocus");
      if (focusEl) focusEl.value = "";
      const persistCb = document.getElementById("intakePersistObjective");
      if (persistCb) persistCb.checked = false;
      const focusWrap = document.getElementById("analysisFocusWrap");
      if (focusWrap) focusWrap.style.display = "none";
      if (typeof updateAnalysisFocusBadge_ === "function") updateAnalysisFocusBadge_();
      const castCb = document.getElementById("intakeCastingToggle");
      if (castCb) castCb.checked = false;
      const engIn = document.getElementById("intakeEngagementTags");
      if (engIn) engIn.value = "";
      const scopeCb = document.getElementById("intakeMandateScope");
      if (scopeCb) scopeCb.checked = false;
      window._intakeSelectedScopes = [];
      if (typeof renderIntakeLensPicker_ === "function") renderIntakeLensPicker_();
      if (intakeMode === "APPEND") setIntakeMode("NEW");
    };

    try {
      const res = await postScoutApi(payload);
      if (!res || !res.ok) throw new Error((res && res.error) || "Failed to process candidate.");

      resetComposerAfterSuccess_();
      renderCandidateProfile(res);
      window._actionsLoadedOnce = false;
    } catch (err) {
      if (typeof isOfflineTransportError_ === "function" && isOfflineTransportError_(err)) {
        const queuedOk = await savePendingCaptureToIdb_(payload, selectedAppendName || notes.slice(0, 40) || "Media Capture");
        if (queuedOk) {
          resetComposerAfterSuccess_();
          clearAllMediaAttachments();
          const statusEl = document.getElementById("captureStatus");
          if (statusEl) statusEl.innerText = "Saved offline — tap Retry when back on 4G";
          await refreshOfflineQueueBanner();
          if (typeof showToast === "function") showToast("📡 Offline — capture saved locally for retry.");
          return;
        }
      }
      alert("Submission notice: " + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.innerText = "⚡ Initiate Directorial Due Diligence";
    }
  }


  function compressImageFileToDataUrl_(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error("Unsupported image format."));
        img.onload = () => {
          const maxDim = 1280;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function readRawFileAsDataUrl_(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read attached file."));
      reader.onload = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(file);
    });
  }

  function resolveGenericMime_(file) {
    let mime = String((file && file.type) || "").toLowerCase().split(";")[0].trim();
    const lower = String((file && file.name) || "").toLowerCase();
    if (!mime || mime === "application/octet-stream") {
      if (lower.endsWith(".pdf")) mime = "application/pdf";
      else if (lower.endsWith(".txt") || lower.endsWith(".csv") || lower.endsWith(".md")) mime = "text/plain";
      else if (lower.endsWith(".m4a")) mime = "audio/mp4";
      else if (lower.endsWith(".mp3")) mime = "audio/mpeg";
      else if (lower.endsWith(".wav")) mime = "audio/wav";
      else if (lower.endsWith(".ogg")) mime = "audio/ogg";
      else if (lower.endsWith(".webm")) mime = "audio/webm";
      else if (lower.endsWith(".aac")) mime = "audio/aac";
      else if (lower.endsWith(".png")) mime = "image/png";
      else if (lower.endsWith(".webp")) mime = "image/webp";
      else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) mime = "image/jpeg";
    }
    return mime || "application/octet-stream";
  }

  async function ingestStep1FileObject_(file) {
    if (!file) return false;
    if (getStep1Attachments_().length >= 3) {
      alert("Maximum 3 attachments per capture.");
      return false;
    }

    const lower = String(file.name || "").toLowerCase();
    const rawMime = resolveGenericMime_(file);
    const isImage = rawMime.indexOf("image/") === 0 || /\.(jpg|jpeg|png|webp|heic)$/i.test(lower);

    if (isImage) {
      const dataUrl = await compressImageFileToDataUrl_(file);
      if (getTotalAttachedBytes_() + getApproxAssetBytes_(dataUrl) > MAX_RAW_MEDIA_BYTES) {
        alert("Combined attachments exceed the 7.5 MB limit.");
        return false;
      }
      if (!photoAssetBase64) {
        photoMimeType = "image/jpeg";
        photoAssetBase64 = dataUrl;
        window._photoFileName = file.name || "Shared Image";
        const pBtn = document.getElementById("photoBtn");
        if (pBtn) pBtn.classList.add("active");
      } else {
        if (!Array.isArray(window._step1ExtraFiles)) window._step1ExtraFiles = [];
        window._step1ExtraFiles.push({ label: file.name || "Image", base64Asset: dataUrl, mimeType: "image/jpeg" });
      }
      updateCaptureStatusUI_();
      return true;
    }

    // Non-image files (PDF / .txt / audio) bypass new Image()
    if (Number(file.size || 0) + getTotalAttachedBytes_() > MAX_RAW_MEDIA_BYTES) {
      alert(`"${file.name}" exceeds the 7.5 MB inline limit. Drop larger PDFs/audio directly into Google Drive's WOV_SCOUT_AUDIO_QUEUE folder for background processing.`);
      return false;
    }
    const allowedNonImg = rawMime === "application/pdf" || rawMime.indexOf("text/") === 0 || rawMime.indexOf("audio/") === 0;
    if (!allowedNonImg) {
      alert(`Unsupported file type (${rawMime}). Supported inline: Images, PDF, .txt, and Audio.`);
      return false;
    }

    const fileDataUrl = await readRawFileAsDataUrl_(file);
    if (getTotalAttachedBytes_() + getApproxAssetBytes_(fileDataUrl) > MAX_RAW_MEDIA_BYTES) {
      alert("Combined attachments exceed the 7.5 MB inline limit.");
      return false;
    }
    if (!Array.isArray(window._step1ExtraFiles)) window._step1ExtraFiles = [];
    window._step1ExtraFiles.push({
      label: file.name || "Attachment",
      base64Asset: fileDataUrl,
      mimeType: rawMime
    });
    updateCaptureStatusUI_();
    return true;
  }

  async function handleGenericFilesSelected(event) {
    const files = Array.from((event && event.target && event.target.files) || []);
    if (!files.length) return;
    try {
      for (let i = 0; i < files.length; i++) {
        const ok = await ingestStep1FileObject_(files[i]);
        if (!ok) break;
      }
    } catch (err) {
      alert("⚠️ Attachment notice: " + (err && err.message ? err.message : err));
    } finally {
      if (event && event.target) event.target.value = "";
    }
  }

  async function consumePendingSharedTarget_() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("shared") !== "1" || typeof caches === "undefined") return;

    const savedUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!validateScoutWebAppUrl(savedUrl).ok) return;

    try {
      const cache = await caches.open("wov-scout-share-v1");
      const metaResp = await cache.match("./__wov_share_meta.json");
      if (!metaResp) return;

      const meta = await metaResp.json();
      const textParts = [];
      if (meta.title) textParts.push(meta.title);
      if (meta.text) textParts.push(meta.text);
      if (meta.url && (!meta.text || meta.text.indexOf(meta.url) === -1)) textParts.push(meta.url);

      if (textParts.length > 0) {
        if (typeof switchView === "function") switchView("intake");
        const notesEl = document.getElementById("fieldNotes");
        if (notesEl) {
          const existing = String(notesEl.value || "").trim();
          const incoming = textParts.join("\n").trim();
          notesEl.value = existing ? (existing + "\n\n" + incoming) : incoming;
        }
      }

      const keys = Array.isArray(meta.fileKeys) ? meta.fileKeys : [];
      for (let i = 0; i < keys.length; i++) {
        const fResp = await cache.match(keys[i]);
        if (!fResp) continue;
        const blob = await fResp.blob();
        const fName = decodeURIComponent(fResp.headers.get("X-Share-Name") || ("shared_" + i));
        const fType = fResp.headers.get("Content-Type") || blob.type || "application/octet-stream";
        const fileObj = new File([blob], fName, { type: fType });
        await ingestStep1FileObject_(fileObj);
      }

      const allKeys = await cache.keys();
      await Promise.all(allKeys.map(k => cache.delete(k)));
      try {
        params.delete("shared");
        const cleanQs = params.toString();
        const cleanUrl = window.location.pathname + (cleanQs ? ("?" + cleanQs) : "");
        window.history.replaceState({}, "", cleanUrl);
      } catch (eHist) {}

      if (typeof showToast === "function") showToast("📲 Shared content loaded into Field Intake!");
    } catch (eSh) {
      if (typeof showToast === "function") showToast("⚠️ Could not read shared item: " + (eSh && eSh.message ? eSh.message : eSh));
    }
  }
async function consumePendingHashClip_() {
    const rawHash = String(window.location.hash || "");
    const params = new URLSearchParams(window.location.search);
    const hasHashClip = rawHash.indexOf("#clip=") === 0 && rawHash.length > 6;
    const hasQueryClip = params.get("clip") === "1";
    if (!hasHashClip && !hasQueryClip) return;

    const savedUrl = (localStorage.getItem("wov_scout_url") || "").trim();
    if (!validateScoutWebAppUrl(savedUrl).ok) return;

    let clipRaw = "";
    if (hasHashClip) {
      clipRaw = rawHash.slice(6);
      try {
        window.history.replaceState({}, "", window.location.pathname + window.location.search);
      } catch (eH1) {}
    } else if (hasQueryClip) {
      try {
        params.delete("clip");
        const cleanQs = params.toString();
        window.history.replaceState({}, "", window.location.pathname + (cleanQs ? ("?" + cleanQs) : ""));
      } catch (eH2) {}
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          clipRaw = String(await navigator.clipboard.readText() || "").trim();
        }
      } catch (eCb) {
        clipRaw = "";
      }
      if (!clipRaw) {
        if (typeof switchView === "function") switchView("intake");
        const nEl = document.getElementById("fieldNotes");
        if (nEl) nEl.focus();
        if (typeof showToast === "function") showToast("📋 Press Ctrl+V inside Field Notes to paste clipped listing.");
        return;
      }
    }

    let clipObj = null;
    try {
      const decoded = hasHashClip ? decodeURIComponent(clipRaw) : clipRaw;
      clipObj = JSON.parse(decoded);
    } catch (eParseClip) {
      clipObj = null;
    }
    if (!clipObj || typeof clipObj !== "object") return;

    const clipUrl = String(clipObj.u || "").trim();
    const safeClipUrl = /^https?:\/\//i.test(clipUrl) ? clipUrl : "";
    const clipTitle = String(clipObj.t || "").trim().slice(0, 200);
    const clipBody = String(clipObj.b || "").trim().slice(0, 4500);
    const blocks = [];
    if (clipTitle) blocks.push(clipTitle);
    if (safeClipUrl) blocks.push(safeClipUrl);
    if (clipBody) blocks.push(clipBody);
    if (blocks.length === 0) return;

    if (typeof switchView === "function") switchView("intake");
    const notesEl = document.getElementById("fieldNotes");
    if (notesEl) {
      const existing = String(notesEl.value || "").trim();
      const incoming = blocks.join("\n\n").trim();
      notesEl.value = existing ? (existing + "\n\n" + incoming) : incoming;
      notesEl.focus();
    }
    if (typeof showToast === "function") showToast("📎 Clipped listing loaded into Field Intake!");
  }

