/* ==========================================================================
   Class Fund V1.3.0 — Core Sync, Security, Offline Queue & Slip Engine (Part 2 of 3)
   ========================================================================== */
(function () {
  "use strict";

  const OFFLINE_QUEUE_KEY = "cf_v130_offline_write_queue";
  const CACHE_KEYS = {
    media: "cf_v130_media_cache",
    font: "cf_v130_font_cache",
    theme: "class_fund_v14_0_device_prefs"
  };

  // ==================== 1. EXTENDED STATE SCHEMA (SAFE INITIALIZER) ====================
  function ensureV130CoreState() {
    if (typeof appState === "undefined") return;
    if (!appState.settings) appState.settings = {};
    if (!Array.isArray(appState.pendingSlips)) appState.pendingSlips = [];
    if (!appState.wallets || typeof appState.wallets !== "object") appState.wallets = {};
    if (!Array.isArray(appState.receipts)) appState.receipts = [];
    if (!Array.isArray(appState.calendarEvents)) appState.calendarEvents = [];
    if (!Array.isArray(appState.smteAccounts) || appState.smteAccounts.length === 0) {
      appState.smteAccounts = Array.from({ length: 30 }, (_, idx) => {
        const st = (appState.students || [])[idx];
        const no = st ? st.no : idx + 1;
        return {
          id: st ? st.id : idx + 1,
          no,
          username: `smte${String(no).padStart(2, "0")}`,
          password: `SMTE${String(1000 + no)}`,
          enabled: true,
          studentId: st ? st.id : idx + 1,
          profileBio: "นักเรียนห้องเรียนพิเศษ SMTE",
          academicNote: "",
          lastLoginAt: ""
        };
      });
    }
    if (!appState.voucherCounters || typeof appState.voucherCounters !== "object") {
      const beYear = new Date().getFullYear() + 543;
      appState.voucherCounters = { year: beYear, rv: 0, pv: 0 };
    }
    if (!appState.featureConfig || typeof appState.featureConfig !== "object") {
      appState.featureConfig = {
        smteLoginEnabled: true,
        smteBtnLabel: "🔬 เข้าสู่ระบบสำหรับนักเรียน SMTE",
        smteColor: "#6366f1",
        calendarEnabled: true,
        calendarTabLabel: "📅 ปฏิทินการเงิน",
        calendarColor: "#0ea5e9",
        walletEnabled: true,
        walletLabel: "💳 เครดิตล่วงหน้า (Wallet)",
        consistencyEnabled: true,
        consistencyLabel: "🏅 จ่ายตรงเวลาทุกครั้ง",
        receiptTabEnabled: true,
        receiptTabLabel: "🧾 ใบเสร็จของฉัน",
        voucherRunningEnabled: true,
        cashBankSplitEnabled: true,
        anomalyCheckEnabled: true,
        strictSlipMode: true,
        slipMaxAgeHours: 72,
        slipAutoApproveExact: false,
        emailRateDelayMs: 900,
        emailDailyQuota: 80,
        uiEffectSpeed: "0.24s"
      };
    }
    if (typeof appState.etag !== "string") {
      appState.etag = `v${Number(appState.version || 1)}-${Number(appState.lastModified || Date.now())}`;
    }
  }

  // ==================== 2. OFFLINE WRITE QUEUE FOR ADMIN ====================
  function getOfflineQueue() {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveOfflineQueue(list) {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(list));
    } catch (e) {}
    updateOfflineQueueBadge();
  }

  function enqueueOfflineWrite(actionLabel, patchFn) {
    const q = getOfflineQueue();
    q.push({
      id: "oq_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
      actionLabel,
      snapshotPayments: { ...(appState.payments || {}) },
      snapshotWallets: { ...(appState.wallets || {}) },
      lastModified: Date.now()
    });
    saveOfflineQueue(q);
    if (typeof showToast === "function") {
      showToast(`📦 ออฟไลน์: บันทึกคิว "${actionLabel}" ไว้ในเครื่องแล้ว (${q.length} รายการ)`);
    }
  }

  async function flushOfflineQueue() {
    const q = getOfflineQueue();
    if (!q.length || !navigator.onLine) return;
    if (typeof setSyncStatus === "function") setSyncStatus("syncing", `กำลังอัปโหลดคิวออฟไลน์ (${q.length})...`);
    try {
      await window.pushToGoogleSheets(0, false, false);
      saveOfflineQueue([]);
      if (typeof showToast === "function") {
        showToast(`☁️ ซิงค์รายการค้างส่งออฟไลน์สำเร็จครบ ${q.length} รายการ`);
      }
    } catch (err) {
      if (typeof showToast === "function") {
        showToast("⚠️ ยังอัปโหลดคิวออฟไลน์ไม่สำเร็จ ระบบจะลองใหม่เมื่อสัญญาณเสถียร");
      }
    }
  }

  function updateOfflineQueueBadge() {
    let pill = document.getElementById("v130-offline-queue-pill");
    const cluster = document.querySelector(".top-status-cluster");
    if (!pill && cluster) {
      pill = document.createElement("button");
      pill.type = "button";
      pill.id = "v130-offline-queue-pill";
      pill.onclick = () => flushOfflineQueue();
      cluster.prepend(pill);
    }
    if (!pill) return;
    const q = getOfflineQueue();
    if (q.length > 0) {
      pill.classList.add("visible");
      pill.textContent = `📦 คิวรอซิงค์ (${q.length}) • แตะเพื่อส่ง`;
    } else {
      pill.classList.remove("visible");
    }
  }

  // ==================== 3. EXTERNAL MEDIA UPLOAD TO GOOGLE DRIVE (FIXES SILENT IMAGE STRIPPING) ====================
  async function uploadImageToDriveViaGas(dataUrl, fileName, folderType = "general") {
    const gasUrl = (appState.gasUrl || EMBEDDED_GAS_URL || "").trim();
    if (!gasUrl || !dataUrl || !dataUrl.startsWith("data:image")) return null;
    try {
      const res = await fetch(gasUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "uploadMedia",
          fileName: fileName || `cf_${folderType}_${Date.now()}.webp`,
          folderType,
          dataUrl
        })
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json && json.status === "ok" && json.url) return json.url;
      return null;
    } catch (e) {
      return null;
    }
  }

  // Wrap fitPayloadUnderLimit: offload base64 images to Drive URL first, NEVER silently drop images
  const origFitPayload = window.fitPayloadUnderLimit;
  window.fitPayloadUnderLimit = async function (payload) {
    ensureV130CoreState();
    const imgKeys = ["bgImage", "heroBgImage", "gateBgImage", "qrImage", "logoImage", "maintLogoImage", "maintBgImage"];
    const offloaded = [];
    const failedOffload = [];

    if (payload && payload.settings) {
      for (const k of imgKeys) {
        const val = payload.settings[k];
        if (typeof val === "string" && val.startsWith("data:image") && val.length > 4000) {
          const uploadedUrl = await uploadImageToDriveViaGas(val, `setting_${k}.webp`, "settings");
          if (uploadedUrl) {
            payload.settings[k] = uploadedUrl;
            appState.settings[k] = uploadedUrl;
            offloaded.push(`settings.${k}`);
          } else {
            failedOffload.push(`settings.${k}`);
          }
        }
      }
    }

    if (Array.isArray(payload.pendingSlips)) {
      for (const ps of payload.pendingSlips) {
        if (ps.thumb && ps.thumb.startsWith("data:image") && ps.thumb.length > 5000) {
          const url = await uploadImageToDriveViaGas(ps.thumb, `slip_${ps.id}.webp`, "slips");
          if (url) ps.thumb = url;
        }
      }
    }

    if (Array.isArray(payload.transactions)) {
      for (const tx of payload.transactions) {
        if (tx.receiptImage && tx.receiptImage.startsWith("data:image") && tx.receiptImage.length > 5000) {
          const url = await uploadImageToDriveViaGas(tx.receiptImage, `voucher_${tx.voucherNo || tx.id}.webp`, "vouchers");
          if (url) tx.receiptImage = url;
        }
      }
    }

    // With Sharded GAS V1.3.0, payload limit is expanded to 450,000 chars across multiple cells!
    const SHARD_SAFE_LIMIT = 420000;
    const body = JSON.stringify(payload);
    if (body.length <= SHARD_SAFE_LIMIT) {
      return {
        body,
        report: {
          compressed: offloaded,
          omitted: [],
          truncatedLogs: 0,
          overLimit: false,
          charLength: body.length
        }
      };
    }

    // If still huge even with sharding, alert admin directly — NEVER delete silently
    if (typeof origFitPayload === "function") {
      const res = await origFitPayload(payload);
      if (res && res.report && res.report.omitted && res.report.omitted.length > 0 && typeof showToast === "function") {
        showToast(`⚠️ แจ้งเตือนแอดมิน: รูปภาพ ${res.report.omitted.join(", ")} มีขนาดใหญ่เกินเพดาน กรุณาอัปเดต Google Apps Script V1.3.0 เพื่อเก็บรูปลง Drive อัตโนมัติ`, 6000);
      }
      return res;
    }
    return { body, report: { compressed: offloaded, omitted: failedOffload, truncatedLogs: 0, overLimit: true, charLength: body.length } };
  };

  // ==================== 4. ENHANCED MULTI-DEVICE SYNC (ETAG + SHARDING + NO STALE CACHE) ====================
  const origPush = window.pushToGoogleSheets;
  window.pushToGoogleSheets = async function (retryCount = 0, notifyOnSuccess = false, forceOverwrite = false) {
    ensureV130CoreState();
    if (!navigator.onLine) {
      enqueueOfflineWrite("อัปเดตข้อมูลระหว่างออฟไลน์");
      if (typeof setSyncStatus === "function") setSyncStatus("error", "ออฟไลน์ (เก็บในคิวแล้ว)");
      return;
    }

    const targetUrl = (appState.gasUrl || EMBEDDED_GAS_URL || "").trim();
    if (!targetUrl) return;
    isPushing = true;
    pendingPushAgain = false;
    if (typeof setSyncStatus === "function") setSyncStatus("syncing", "กำลังซิงค์ทุกอุปกรณ์...");

    const expectedEtag = forceOverwrite ? "" : (appState.etag || "");
    const nextVersion = Number(appState.version || 0) + 1;
    const nextLastMod = Date.now();
    const nextEtag = `v${nextVersion}-${nextLastMod}`;

    try {
      const payload = {
        action: "saveStateV130",
        expectedVersion: forceOverwrite ? undefined : Number(appState.version || 0),
        expectedEtag,
        version: nextVersion,
        etag: nextEtag,
        updatedByDevice: window.CF_R1 ? window.CF_R1.getDeviceId() : "web",
        forceOverwrite: !!forceOverwrite,
        lastModified: nextLastMod,
        students: appState.students,
        parts: appState.parts,
        payments: appState.payments,
        verifiedSlips: appState.verifiedSlips,
        pendingSlips: appState.pendingSlips || [],
        wallets: appState.wallets || {},
        receipts: appState.receipts || [],
        calendarEvents: appState.calendarEvents || [],
        smteAccounts: appState.smteAccounts || [],
        voucherCounters: appState.voucherCounters || {},
        featureConfig: appState.featureConfig || {},
        fireStreaks: appState.fireStreaks || {},
        issueReports: appState.issueReports || [],
        auditLogs: (appState.auditLogs || []).slice(0, 80),
        poll: appState.poll,
        transactions: appState.transactions || [],
        patchNotes: appState.patchNotes || [],
        settings: { ...appState.settings },
        adminPass: appState.adminPass
      };

      const { body: safeBody, report } = await window.fitPayloadUnderLimit(payload);
      if (report && (report.omitted.length > 0 || report.overLimit) && window.CF_R1) {
        window.CF_R1.showPayloadReportModal(report);
      }

      const res = await fetch(targetUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: safeBody
      });
      const respText = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(respText); } catch (e) {}

      if (res.status === 409 || (parsed && parsed.status === "conflict")) {
        if (typeof setSyncStatus === "function") setSyncStatus("error", "ข้อมูลชนกันระหว่างแอดมิน");
        if (parsed && parsed.serverData && window.CF_R1) {
          window.CF_R1.showConflictModal(parsed.serverData);
        } else if (typeof showToast === "function") {
          showToast("⚡ พบแอดมินอีกเครื่องแก้ไขข้อมูลพร้อมกัน กรุณากดดึงข้อมูลล่าสุด", 5000);
        }
        return;
      }

      if (!res.ok || (parsed && parsed.status === "error")) {
        throw new Error((parsed && parsed.message) || ("HTTP " + res.status));
      }

      appState.version = (parsed && Number(parsed.version)) || nextVersion;
      appState.etag = (parsed && parsed.etag) || nextEtag;
      appState.lastModified = nextLastMod;
      try {
        const ser = JSON.stringify(appState);
        sessionStorage.setItem(STORAGE_KEY, ser);
        localStorage.setItem(STORAGE_KEY, ser);
      } catch (e) {}

      if (typeof setSyncStatus === "function") setSyncStatus("synced", `ซิงค์ล่าสุด v${appState.version}`);
      if (notifyOnSuccess && typeof showToast === "function") showToast("✅ บันทึกและซิงค์ทุกอุปกรณ์เรียบร้อย");
    } catch (err) {
      if (retryCount < 2) {
        setTimeout(() => window.pushToGoogleSheets(retryCount + 1, notifyOnSuccess, forceOverwrite), 1000 * (retryCount + 1));
        return;
      }
      enqueueOfflineWrite("บันทึกค้างส่งเนื่องจากเซิร์ฟเวอร์ไม่ตอบสนอง");
      if (typeof setSyncStatus === "function") setSyncStatus("error", "ซิงค์ไม่สำเร็จ (เก็บในคิว)");
    } finally {
      setTimeout(() => {
        isPushing = false;
        if (pendingPushAgain) {
          pendingPushAgain = false;
          window.pushToGoogleSheets(0, notifyOnSuccess, false);
        }
      }, 400);
    }
  };

  // Override applyRemoteState so every new V1.3.0 field syncs cleanly across ALL devices
  if (window.CF_R1) {
    const origApplyRemote = window.CF_R1.applyRemoteState;
    window.CF_R1.applyRemoteState = function (data) {
      if (data) {
        if (data.etag) appState.etag = data.etag;
        if (data.wallets && typeof data.wallets === "object") appState.wallets = data.wallets;
        if (Array.isArray(data.receipts)) appState.receipts = data.receipts;
        if (Array.isArray(data.calendarEvents)) appState.calendarEvents = data.calendarEvents;
        if (Array.isArray(data.smteAccounts) && data.smteAccounts.length > 0) appState.smteAccounts = data.smteAccounts;
        if (data.voucherCounters && typeof data.voucherCounters === "object") appState.voucherCounters = data.voucherCounters;
        if (data.featureConfig && typeof data.featureConfig === "object") {
          appState.featureConfig = { ...(appState.featureConfig || {}), ...data.featureConfig };
        }
      }
      origApplyRemote(data);
      if (window.V130UI && typeof window.V130UI.refreshAll === "function") {
        window.V130UI.refreshAll();
      }
    };
  }

  // Force fresh pull on startup with cache-busting so other devices NEVER stay stuck in the past
  window.addEventListener("load", () => {
    ensureV130CoreState();
    updateOfflineQueueBadge();
    setTimeout(() => {
      if (navigator.onLine && typeof window.forcePullFromServer === "function") {
        window.forcePullFromServer();
      }
    }, 600);
  });
  window.addEventListener("online", () => {
    flushOfflineQueue();
    if (typeof window.pullFromGoogleSheets === "function") window.pullFromGoogleSheets(true, false);
  });

  // ==================== 5. ADVANCE PAYMENT & WALLET AUTO-DEDUCT ====================
  function getStudentWallet(studentId) {
    ensureV130CoreState();
    return Math.max(0, Number(appState.wallets[studentId] || 0));
  }

  function addStudentWallet(studentId, amount, reason = "ยอดโอนเกิน") {
    ensureV130CoreState();
    const val = Math.round((Number(amount) || 0) * 100) / 100;
    if (val <= 0) return;
    appState.wallets[studentId] = Math.round((getStudentWallet(studentId) + val) * 100) / 100;
    if (typeof addAuditLog === "function") {
      const st = (appState.students || []).find(s => s.id === Number(studentId));
      addAuditLog("WALLET", `เพิ่มเครดิตล่วงหน้า +${val} ฿ ให้ ${st ? st.name : studentId} (${reason})`);
    }
  }

  function autoApplyWalletToNewSessions(partId) {
    ensureV130CoreState();
    if (!appState.featureConfig.walletEnabled) return 0;
    const part = (appState.parts || []).find(p => p.id === Number(partId));
    if (!part) return 0;
    const count = Number(part.sessions) || 1;
    let totalAutoDeducted = 0;

    (appState.students || []).forEach(st => {
      let credit = getStudentWallet(st.id);
      if (credit <= 0) return;
      for (let i = 1; i <= count && credit > 0; i++) {
        const req = getSessionRequiredAmount(part, i);
        const paid = getPaymentPaidAmount(part, st.id, i);
        const rem = Math.max(0, req - paid);
        if (rem > 0) {
          const useAmt = Math.min(credit, rem);
          appState.payments[`${part.id}_${st.id}_${i}`] = Math.round((paid + useAmt) * 100) / 100;
          credit = Math.round((credit - useAmt) * 100) / 100;
          totalAutoDeducted += useAmt;
        }
      }
      appState.wallets[st.id] = credit;
    });

    if (totalAutoDeducted > 0 && typeof addAuditLog === "function") {
      addAuditLog("WALLET", `หักเงินฝากล่วงหน้าอัตโนมัติใน "${part.title}" รวม ${totalAutoDeducted.toLocaleString()} ฿`);
    }
    return totalAutoDeducted;
  }

  // ==================== 6. STRICT SLIP VERIFICATION + LAZY TESSERACT + SEMI-AUTO QUEUE ====================
  let lastDraftSlip = null;

  function analyzeImageQualityForQr(canvas) {
    const ctx = canvas.getContext("2d");
    const w = Math.min(canvas.width, 320);
    const h = Math.min(canvas.height, 320);
    const data = ctx.getImageData(0, 0, w, h).data;
    let brightPixels = 0;
    let edgeSum = 0;
    const total = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum > 242) brightPixels++;
      if (i >= 4) {
        const prevLum = 0.299 * data[i - 4] + 0.587 * data[i - 3] + 0.114 * data[i - 2];
        edgeSum += Math.abs(lum - prevLum);
      }
    }
    const glareRatio = brightPixels / total;
    const sharpness = edgeSum / total;
    if (glareRatio > 0.35) {
      return {
        cause: "แสงสะท้อนหรือภาพสว่างจ้าเกินไป",
        tip: "แนะนำให้บันทึกภาพสลิปจากแอปธนาคารโดยตรง แทนการถ่ายจากหน้าจอมือถืออีกเครื่อง"
      };
    }
    if (sharpness < 6.5) {
      return {
        cause: "ภาพเบลอหรือความละเอียดต่ำเกินไป",
        tip: "กรุณาส่งไฟล์ภาพต้นฉบับจากคลังภาพ (ไม่บีบอัดหรือแคปซ้ำหลายรอบ)"
      };
    }
    return {
      cause: "ไม่พบ QR Code หรือส่วน QR ด้านล่างสลิปถูกตัดออก",
      tip: "ตรวจสอบว่าไม่ได้ครอปขอบล่าง/ขวาล่างของสลิปออก แล้วอัปโหลดสลิปเต็มใบอีกครั้ง"
    };
  }

  function verifySlipStrictRules({ qrData, ocrText, detectedAmount, expectedAmount }) {
    ensureV130CoreState();
    const s = appState.settings || {};
    const checks = [];
    let hardFail = false;
    let needsReview = false;

    // 1. Check Duplicate QR
    if (appState.verifiedSlips && appState.verifiedSlips[qrData]) {
      checks.push({ ok: false, level: "err", text: "สลิปซ้ำ: เคยถูกใช้ชำระเงินในระบบแล้ว" });
      hardFail = true;
    } else if ((appState.pendingSlips || []).some(p => p.qrData === qrData && p.status !== "rejected")) {
      checks.push({ ok: false, level: "err", text: "สลิปนี้อยู่ในคิวรอแอดมินตรวจสอบแล้ว" });
      hardFail = true;
    } else {
      checks.push({ ok: true, level: "ok", text: "QR อ้างอิงไม่ซ้ำในระบบ" });
    }

    // 2. Check Thai Bank / PromptPay Mini-QR Signature
    const looksLikeBankQr = /(004|014|006|002|025|030|011|000001|A000000677|TH)/i.test(qrData || "");
    if (!looksLikeBankQr || (qrData || "").length < 25) {
      checks.push({ ok: false, level: "warn", text: "รูปแบบ QR ไม่ตรงมาตรฐานสลิปธนาคารไทย (ต้องรอแอดมินตรวจ)" });
      needsReview = true;
    } else {
      checks.push({ ok: true, level: "ok", text: "รูปแบบ QR สลิปธนาคารถูกต้อง" });
    }

    // 3. Strict Receiver Name & Account Matching
    const cleanText = (ocrText || "").replace(/\s+/g, " ").toLowerCase();
    const expectedName = (s.qrName || "").trim().toLowerCase();
    const expectedAccDigits = (s.qrAccount || "").replace(/[^0-9]/g, "");
    const last4 = expectedAccDigits.slice(-4);
    const nameTokens = expectedName.split(/\s+/).filter(t => t.length >= 2);

    const nameMatched = nameTokens.length > 0 && nameTokens.some(tok => cleanText.includes(tok));
    const accMatched = last4.length === 4 && cleanText.replace(/[^0-9]/g, "").includes(last4);

    if (nameMatched || accMatched) {
      checks.push({ ok: true, level: "ok", text: `ผู้รับตรงกับบัญชีห้องเรียน (${s.qrName || last4})` });
    } else {
      checks.push({ ok: false, level: "err", text: `ไม่พบชื่อผู้รับ "${s.qrName || "-"}" หรือเลขท้ายบัญชี "${last4 || "-"}" บนสลิป — ห้ามตัดยอดอัตโนมัติ` });
      needsReview = true;
    }

    // 4. Slip Date/Time Recency Check
    const maxHours = Number(appState.featureConfig.slipMaxAgeHours || 72);
    const dateMatch = (ocrText || "").match(/(\d{1,2})\s*(?:\/|-|\.)\s*(\d{1,2})\s*(?:\/|-|\.)\s*(\d{2,4})/);
    let slipDateWarning = false;
    if (dateMatch) {
      let day = parseInt(dateMatch[1], 10);
      let mon = parseInt(dateMatch[2], 10) - 1;
      let yr = parseInt(dateMatch[3], 10);
      if (yr > 2500) yr -= 543;
      else if (yr < 100) yr = yr > 50 ? (2500 + yr - 543) : (2000 + yr);
      const parsedDt = new Date(yr, mon, day);
      if (!isNaN(parsedDt.getTime())) {
        const diffHours = Math.abs(Date.now() - parsedDt.getTime()) / 36e5;
        if (diffHours > maxHours) {
          slipDateWarning = true;
          needsReview = true;
          checks.push({ ok: false, level: "warn", text: `วันที่บนสลิปห่างจากเวลาปัจจุบันเกิน ${maxHours} ชม.` });
        } else {
          checks.push({ ok: true, level: "ok", text: "วัน-เวลาสลิปอยู่ในช่วงเวลาที่เหมาะสม" });
        }
      }
    } else {
      needsReview = true;
      checks.push({ ok: false, level: "warn", text: "ไม่พบวัน-เวลาชัดเจนจาก OCR (ส่งเข้าคิวตรวจ)" });
    }

    // 5. Amount Sanity Check
    if (!detectedAmount || detectedAmount <= 0) {
      needsReview = true;
      checks.push({ ok: false, level: "warn", text: "OCR อ่านยอดเงินไม่ได้ — กรุณากรอกและยืนยันยอดจริง" });
    } else if (expectedAmount > 0 && Math.abs(detectedAmount - expectedAmount) > 0.01) {
      needsReview = true;
      checks.push({
        ok: false,
        level: "warn",
        text: `ยอดสลิป (${detectedAmount.toFixed(2)} ฿) ต่างจากเกณฑ์ (${expectedAmount.toFixed(2)} ฿) — ส่วนเกินจะเข้า Wallet หากอนุมัติ`
      });
    } else {
      checks.push({ ok: true, level: "ok", text: `ยอดเงินตรงกับเกณฑ์ (${detectedAmount.toFixed(2)} ฿)` });
    }

    return { checks, hardFail, needsReview, nameMatched, accMatched, slipDateWarning };
  }

  function issueStudentReceipt({ studentId, amount, bank, settledText, qrData, approvedBy }) {
    ensureV130CoreState();
    const st = (appState.students || []).find(s => s.id === Number(studentId));
    const beYear = new Date().getFullYear() + 543;
    const seq = String((appState.receipts || []).length + 1).padStart(4, "0");
    const rec = {
      receiptNo: `RC-${beYear}-${seq}`,
      studentId: Number(studentId),
      studentName: st ? st.name : "-",
      studentNo: st ? st.no : "-",
      amount: Math.round((Number(amount) || 0) * 100) / 100,
      bank: bank || "PromptPay",
      settledText: settledText || "-",
      qrRef: (qrData || "").slice(0, 24),
      approvedBy: approvedBy || "ระบบอัตโนมัติ",
      issuedAt: new Date().toISOString()
    };
    appState.receipts.unshift(rec);
    return rec;
  }

  function settleSlipAmountWithWallet(studentId, targetKey, paidAmount, meta = {}) {
    ensureV130CoreState();
    let remaining = Math.round((Number(paidAmount) || 0) * 100) / 100;
    const settledSummary = [];

    if (targetKey === "ALL_ARREARS") {
      const arrears = getStudentArrearsList(studentId, "all", "due");
      for (const item of arrears) {
        if (remaining <= 0) break;
        const payNow = Math.min(remaining, item.amount);
        appState.payments[item.key] = Math.round((item.paid + payNow) * 100) / 100;
        remaining = Math.round((remaining - payNow) * 100) / 100;
        settledSummary.push(`${item.partTitle.split(":")[0]} (${item.label}: +${payNow}฿)`);
      }
    } else if (targetKey && targetKey.includes("_")) {
      const [pIdStr, sIdxStr] = targetKey.split("_");
      const part = (appState.parts || []).find(p => p.id === Number(pIdStr));
      const sIdx = Number(sIdxStr);
      if (part) {
        const req = getSessionRequiredAmount(part, sIdx);
        const curPaid = getPaymentPaidAmount(part, studentId, sIdx);
        const rem = Math.max(0, req - curPaid);
        const payNow = rem > 0 ? Math.min(remaining, rem) : 0;
        if (payNow > 0) {
          appState.payments[`${part.id}_${studentId}_${sIdx}`] = Math.round((curPaid + payNow) * 100) / 100;
          remaining = Math.round((remaining - payNow) * 100) / 100;
          settledSummary.push(`${part.title.split(":")[0]} (${getSessionLabel(part, sIdx)}: +${payNow}฿)`);
        }
      }
    }

    // Any overpayment goes safely to Advance Payment Wallet (no accidental overpayment on a single cell!)
    if (remaining > 0 && appState.featureConfig.walletEnabled) {
      addStudentWallet(studentId, remaining, "เงินโอนเกินยอดจากสลิป");
      settledSummary.push(`เก็บเครดิตล่วงหน้า Wallet +${remaining}฿`);
    }

    const settledText = settledSummary.join(", ") || `บันทึกยอด ${paidAmount}฿`;
    if (meta.qrData) {
      appState.verifiedSlips[meta.qrData] = {
        studentId,
        studentName: meta.studentName || "-",
        amount: paidAmount,
        bank: meta.bank || "PromptPay",
        settled: settledText,
        date: new Date().toISOString(),
        channel: "bank"
      };
    }

    const receipt = issueStudentReceipt({
      studentId,
      amount: paidAmount,
      bank: meta.bank,
      settledText,
      qrData: meta.qrData,
      approvedBy: meta.approvedBy || "ผู้ดูแลระบบ"
    });
    return { settledText, receipt, walletAdded: remaining };
  }

  // Override processSlipFile: Lazy-load Tesseract ONLY here + OCR Decimal Confirm + Strict Queue Routing
  window.processSlipFile = async function (file) {
    ensureV130CoreState();
    const statusEl = document.getElementById("slip-verify-status");
    const thumbEl = document.getElementById("slip-preview-thumb");
    const studentId = Number(document.getElementById("qr-student-select").value);
    const selectedTarget = document.getElementById("qr-session-select").value;
    const expectedAmount = Number(document.getElementById("qr-pay-amount").value) || 0;
    const student = (appState.students || []).find(s => s.id === studentId);

    statusEl.innerHTML = `<div class="v130-diag-box v130-diag-warn">⏳ กำลังวิเคราะห์ภาพสลิปและสแกน QR Code ความแม่นยำสูง...</div>`;

    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = async function () {
        const tCanvas = document.createElement("canvas");
        const scale = Math.min(1, 420 / Math.max(img.width, img.height));
        tCanvas.width = Math.round(img.width * scale);
        tCanvas.height = Math.round(img.height * scale);
        tCanvas.getContext("2d").drawImage(img, 0, 0, tCanvas.width, tCanvas.height);
        const thumbUrl = typeof encodeHighQualityImage === "function"
          ? encodeHighQualityImage(tCanvas, 0.84)
          : tCanvas.toDataURL("image/jpeg", 0.84);

        if (thumbEl) {
          thumbEl.style.display = "block";
          thumbEl.innerHTML = `<img src="${thumbUrl}" style="max-height:145px; border-radius:12px; border:2px solid var(--primary);">`;
        }

        try {
          await loadScriptLazy("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js");
        } catch (e) {}

        const qrData = (typeof jsQR !== "undefined" && typeof scanQrMultiPass === "function")
          ? (scanQrMultiPass(img, jsQR) || "")
          : "";

        if (!qrData || qrData.length < 12) {
          const diag = analyzeImageQualityForQr(tCanvas);
          if (typeof playSound === "function") playSound("error");
          statusEl.innerHTML = `
            <div class="v130-diag-box v130-diag-err">
              <strong>❌ สแกน QR สลิปไม่สำเร็จ: ${diag.cause}</strong><br>
              <span>💡 วิธีแก้ไข: ${diag.tip}</span>
            </div>`;
          return;
        }

        // Lazy-load Tesseract ONLY when user actually uploads a valid QR slip
        statusEl.innerHTML = `<div class="v130-diag-box v130-diag-warn">🔍 พบ QR แล้ว! กำลังโหลด OCR อ่านชื่อผู้รับ วัน-เวลา และยอดเงินทศนิยม...</div>`;
        let rawOcrText = "";
        let detectedAmount = expectedAmount;
        try {
          await loadScriptLazy("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js");
          if (typeof Tesseract !== "undefined") {
            const oCanvas = document.createElement("canvas");
            const ow = Math.min(img.width, 1000);
            const oh = Math.round(img.height * (ow / img.width));
            oCanvas.width = ow;
            oCanvas.height = oh;
            oCanvas.getContext("2d").drawImage(img, 0, 0, ow, oh);
            const res = await Tesseract.recognize(oCanvas, "tha+eng");
            rawOcrText = (res && res.data && res.data.text) ? res.data.text : "";
            const matches = rawOcrText.match(/\b\d{1,3}(?:,\d{3})*\.\d{2}\b/g);
            if (matches && matches.length > 0) {
              const nums = matches.map(m => parseFloat(m.replace(/,/g, ""))).filter(n => !isNaN(n) && n > 0 && n < 100000);
              if (nums.length > 0) {
                const exact = nums.find(n => Math.abs(n - expectedAmount) < 0.01);
                detectedAmount = exact !== undefined ? exact : nums[0];
              }
            }
          }
        } catch (ocrErr) {}

        const bankName = typeof detectThaiBankFromSlip === "function"
          ? detectThaiBankFromSlip(qrData, rawOcrText)
          : "PromptPay";
        const audit = verifySlipStrictRules({ qrData, ocrText: rawOcrText, detectedAmount, expectedAmount });

        if (audit.hardFail) {
          if (typeof playSound === "function") playSound("error");
          statusEl.innerHTML = `
            <div class="v130-diag-box v130-diag-err">
              <strong>🚫 ปฏิเสธสลิปทันที</strong><br>
              ${audit.checks.map(c => `<div>• ${c.text}</div>`).join("")}
            </div>`;
          return;
        }

        lastDraftSlip = {
          id: "slip_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          studentId,
          studentName: student ? student.name : "-",
          studentNo: student ? student.no : "-",
          targetKey: selectedTarget,
          expectedAmount,
          detectedAmount,
          bank: bankName,
          qrData,
          thumb: thumbUrl,
          ocrSnippet: rawOcrText.slice(0, 260),
          checks: audit.checks,
          needsReview: audit.needsReview || appState.featureConfig.strictSlipMode || !appState.featureConfig.slipAutoApproveExact,
          createdAt: new Date().toISOString()
        };

        // Always show OCR Decimal Confirmation Card before recording/queuing!
        const pillsHtml = audit.checks.map(c => {
          const cls = c.level === "ok" ? "cf-check-ok" : (c.level === "warn" ? "cf-check-warn" : "cf-check-err");
          return `<span class="cf-check-pill ${cls}">${c.level === "ok" ? "✓" : "!"} ${c.text}</span>`;
        }).join("");

        statusEl.innerHTML = `
          <div class="cf-ocr-confirm-card">
            <div style="font-weight:700; margin-bottom:6px;">🔎 ยืนยันข้อมูลจากสลิปก่อนบันทึก (${bankName})</div>
            <div style="margin-bottom:10px;">${pillsHtml}</div>
            <div class="form-group" style="margin-bottom:10px;">
              <label style="font-size:0.8rem;">ยอดโอนจริงบนสลิป (รองรับทศนิยม 2 ตำแหน่ง เช่น 20.50):</label>
              <input type="number" id="v130-confirm-slip-amount" step="0.01" min="0.01" value="${Number(detectedAmount || expectedAmount || 0).toFixed(2)}">
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:10px;">
              ${lastDraftSlip.needsReview
                ? "🛡️ สลิปนี้จะถูกส่งเข้า <strong>คิวรอแอดมินตรวจสอบ (Semi-Auto Queue)</strong> เพื่อความปลอดภัยก่อนตัดยอด"
                : "✅ ผ่านเกณฑ์ความปลอดภัยครบทุกข้อ สามารถยืนยันตัดยอดและออกใบเสร็จได้ทันที"}
            </div>
            <button type="button" class="btn" style="width:100%; justify-content:center;" onclick="window.V130Core.confirmAndSubmitSlip()">
              ${lastDraftSlip.needsReview ? "📤 ยืนยันยอด & ส่งเข้าคิวให้แอดมินอนุมัติ" : "✅ ยืนยันยอด & ตัดยอดออกใบเสร็จทันที"}
            </button>
          </div>`;
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  function confirmAndSubmitSlip() {
    if (!lastDraftSlip) return;
    ensureV130CoreState();
    const inp = document.getElementById("v130-confirm-slip-amount");
    const confirmedAmt = Math.round((parseFloat(inp ? inp.value : lastDraftSlip.detectedAmount) || 0) * 100) / 100;
    if (confirmedAmt <= 0) {
      if (typeof showToast === "function") showToast("❌ กรุณาระบุยอดเงินมากกว่า 0 บาท");
      return;
    }
    lastDraftSlip.detectedAmount = confirmedAmt;

    const statusEl = document.getElementById("slip-verify-status");
    if (lastDraftSlip.needsReview) {
      const queueItem = {
        ...lastDraftSlip,
        status: "pending",
        adminNote: "",
        decidedAt: ""
      };
      appState.pendingSlips.unshift(queueItem);
      if (typeof addAuditLog === "function") {
        addAuditLog("SLIP_QUEUE", `ส่งสลิปของ ${queueItem.studentName} (${confirmedAmt} ฿) เข้าคิวรอแอดมินอนุมัติ`);
      }
      saveData(true);
      if (typeof playSound === "function") playSound("success");
      statusEl.innerHTML = `<div class="v130-diag-box v130-diag-ok">📩 ส่งสลิปยอด <strong>${confirmedAmt.toLocaleString()} ฿</strong> เข้าคิวตรวจสอบของเหรัญญิกแล้ว! เมื่ออนุมัติ ยอดและใบเสร็จจะขึ้นอัตโนมัติ</div>`;
    } else {
      const res = settleSlipAmountWithWallet(lastDraftSlip.studentId, lastDraftSlip.targetKey, confirmedAmt, {
        qrData: lastDraftSlip.qrData,
        studentName: lastDraftSlip.studentName,
        bank: lastDraftSlip.bank,
        approvedBy: "ตรวจอัตโนมัติ (Strict Pass)"
      });
      saveData(true);
      if (typeof playSound === "function") playSound("success");
      statusEl.innerHTML = `<div class="v130-diag-box v130-diag-ok">✅ ตัดยอดสำเร็จ! เลขที่ใบเสร็จ <strong>${res.receipt.receiptNo}</strong><br>${res.settledText}<br><small>ดูใบเสร็จได้ทันทีที่แท็บ "🧾 ใบเสร็จของฉัน"</small></div>`;
    }
    lastDraftSlip = null;
  }

  function decidePendingSlip(slipId, decision, reason = "") {
    if (!isAdmin) return;
    ensureV130CoreState();
    const item = appState.pendingSlips.find(p => p.id === slipId);
    if (!item) return;

    if (decision === "approved") {
      if (item.status === "approved") return;
      const res = settleSlipAmountWithWallet(item.studentId, item.targetKey, item.detectedAmount, {
        qrData: item.qrData,
        studentName: item.studentName,
        bank: item.bank,
        approvedBy: "ผู้ดูแลระบบ (Admin)"
      });
      item.status = "approved";
      item.adminNote = reason || `อนุมัติตัดยอดแล้ว (${res.receipt.receiptNo})`;
      item.receiptNo = res.receipt.receiptNo;
      item.decidedAt = new Date().toISOString();
      if (typeof addAuditLog === "function") {
        addAuditLog("SLIP_APPROVE", `อนุมัติสลิป ${item.studentName} ยอด ${item.detectedAmount} ฿ (${res.receipt.receiptNo})`);
      }
      if (typeof showToast === "function") showToast(`✅ อนุมัติและออกใบเสร็จ ${res.receipt.receiptNo} เรียบร้อย`);
    } else if (decision === "hold") {
      item.status = "hold";
      item.adminNote = reason || "พักไว้ตรวจสอบเพิ่มเติม";
      item.decidedAt = new Date().toISOString();
      if (typeof showToast === "function") showToast("⏸️ พักรายการสลิปไว้ตรวจสอบภายหลังแล้ว");
    } else if (decision === "rejected") {
      item.status = "rejected";
      item.adminNote = reason || "ข้อมูลสลิปไม่ถูกต้อง";
      item.decidedAt = new Date().toISOString();
      if (typeof addAuditLog === "function") {
        addAuditLog("SLIP_REJECT", `ปฏิเสธสลิป ${item.studentName}: ${item.adminNote}`);
      }
      if (typeof showToast === "function") showToast(`❌ ปฏิเสธสลิปแล้ว (${item.adminNote})`);
    }
    saveData(true);
    if (window.V130UI && typeof window.V130UI.renderSlipQueuePanel === "function") {
      window.V130UI.renderSlipQueuePanel();
    }
  }

  // ==================== 7. NON-DESTRUCTIVE PART EDITOR SHRINK WARNING ====================
  let originalPartSessionCount = 1;
  const origOpenPartModal = window.openPartEditorModal;
  if (typeof origOpenPartModal === "function") {
    window.openPartEditorModal = function () {
      const part = typeof getCollectionViewPart === "function" ? getCollectionViewPart() : null;
      originalPartSessionCount = part ? (Number(part.sessions) || 1) : 1;
      origOpenPartModal.apply(this, arguments);
      ensurePartShrinkWarningEl();
      checkPartShrinkWarning();
    };
  }

  const origRenderSessionEditor = window.renderSessionDetailsEditor;
  if (typeof origRenderSessionEditor === "function") {
    window.renderSessionDetailsEditor = function () {
      origRenderSessionEditor.apply(this, arguments);
      ensurePartShrinkWarningEl();
      checkPartShrinkWarning();
    };
  }

  function ensurePartShrinkWarningEl() {
    const container = document.getElementById("session-details-container");
    if (!container || document.getElementById("part-shrink-warning")) return;
    const warn = document.createElement("div");
    warn.id = "part-shrink-warning";
    container.parentNode.insertBefore(warn, container);
  }

  function checkPartShrinkWarning() {
    const inp = document.getElementById("edit-part-sessions");
    const warn = document.getElementById("part-shrink-warning");
    if (!inp || !warn) return;
    const newCount = Number(inp.value) || 1;
    if (newCount < originalPartSessionCount) {
      warn.style.display = "block";
      warn.innerHTML = `
        <strong>⚠️ คำเตือนการลดจำนวนรอบ (${originalPartSessionCount} → ${newCount} รอบ):</strong><br>
        ข้อมูลการชำระเงินในรอบที่ <strong>${newCount + 1} ถึง ${originalPartSessionCount}</strong> จะถูก<strong>ซ่อนไว้แบบปลอดภัย (ไม่ถูกลบถาวร)</strong> หากเพิ่มจำนวนรอบกลับมา ข้อมูลเดิมจะกลับมาแสดงครบเหมือนเดิม
        <div style="margin-top:6px;">
          <label style="display:inline-flex; align-items:center; gap:6px; font-weight:700; cursor:pointer;">
            <input type="checkbox" id="v130-purge-shrunk-sessions" style="width:auto;">
            ต้องการลบข้อมูลการชำระของรอบที่เกิน (${newCount + 1}-${originalPartSessionCount}) ออกถาวรด้วย
          </label>
        </div>`;
    } else {
      warn.style.display = "none";
    }
  }

  const origSavePartConfig = window.savePartConfig;
  if (typeof origSavePartConfig === "function") {
    window.savePartConfig = function () {
      const part = typeof getCollectionViewPart === "function" ? getCollectionViewPart() : null;
      const newCount = Number(document.getElementById("edit-part-sessions")?.value) || 1;
      const purgeFlag = document.getElementById("v130-purge-shrunk-sessions")?.checked;
      origSavePartConfig.apply(this, arguments);
      if (part) {
        if (purgeFlag && newCount < originalPartSessionCount) {
          (appState.students || []).forEach(st => {
            for (let i = newCount + 1; i <= originalPartSessionCount; i++) {
              delete appState.payments[`${part.id}_${st.id}_${i}`];
            }
          });
        }
        if (newCount > originalPartSessionCount) {
          const autoDeducted = autoApplyWalletToNewSessions(part.id);
          if (autoDeducted > 0 && typeof showToast === "function") {
            showToast(`💳 หักเครดิตล่วงหน้า (Wallet) ให้รอบใหม่อัตโนมัติรวม ${autoDeducted.toLocaleString()} ฿`);
          }
        }
        saveData(true);
      }
    };
  }

  // ==================== 8. SELECTIVE CACHE RESET (SAFE — NEVER DELETES PENDING FINANCIAL SYNC) ====================
  function resetSelectiveCache(type) {
    if (type === "media") {
      try { localStorage.removeItem(CACHE_KEYS.media); } catch (e) {}
      if ("caches" in window) caches.keys().then(keys => keys.forEach(k => caches.delete(k)));
      if (typeof showToast === "function") showToast("🖼️ ล้างแคชรูปภาพเรียบร้อย (ข้อมูลการเงินยังคงอยู่ครบ)");
    } else if (type === "theme") {
      try { localStorage.removeItem(CACHE_KEYS.theme); } catch (e) {}
      if (typeof showToast === "function") showToast("🎨 รีเซ็ตการตั้งค่าธีม/ฟอนต์เฉพาะเครื่องนี้แล้ว");
      location.reload();
    } else if (type === "font") {
      document.documentElement.style.setProperty("--font-family", "'Prompt', sans-serif");
      if (typeof showToast === "function") showToast("🔤 รีเซ็ตฟอนต์กลับเป็นค่าเริ่มต้นแล้ว");
    }
  }

  window.V130Core = {
    ensureState: ensureV130CoreState,
    getOfflineQueue,
    flushOfflineQueue,
    getStudentWallet,
    addStudentWallet,
    autoApplyWalletToNewSessions,
    confirmAndSubmitSlip,
    decidePendingSlip,
    issueStudentReceipt,
    resetSelectiveCache
  };
})();