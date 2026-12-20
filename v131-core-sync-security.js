/* ==========================================================================
   Class Fund V1.3.1 — Core Sync, Security, Fraud Guard, Bank/Cash Split,
   P2P Wallet Transfer, E-Receipt PNG, Multi-Sheet Excel & Inbox (Part 2 of 3)
   ========================================================================== */
(function () {
  "use strict";

  const OFFLINE_QUEUE_KEY = "cf_v131_offline_write_queue";

  // ==================== 1. SAFE STATE INITIALIZER (NON-DESTRUCTIVE) ====================
  function ensureV131CoreState() {
    if (typeof appState === "undefined") return;
    if (!appState.settings) appState.settings = {};
    if (!Array.isArray(appState.pendingSlips)) appState.pendingSlips = [];
    if (!appState.wallets || typeof appState.wallets !== "object") appState.wallets = {};
    if (!Array.isArray(appState.walletTransfers)) appState.walletTransfers = [];
    if (!Array.isArray(appState.receipts)) appState.receipts = [];
    if (!Array.isArray(appState.calendarEvents)) appState.calendarEvents = [];
    if (!Array.isArray(appState.classLogbook)) appState.classLogbook = [];
    if (!Array.isArray(appState.smteInbox)) appState.smteInbox = [];
    if (!Array.isArray(appState.budgetScenarios)) appState.budgetScenarios = [];
    if (!appState.paymentChannels || typeof appState.paymentChannels !== "object") appState.paymentChannels = {};

    // Ensure SMTE accounts exist for all students
    if (!Array.isArray(appState.smteAccounts) || appState.smteAccounts.length === 0) {
      appState.smteAccounts = (appState.students || []).map((st, idx) => ({
        id: st.id || idx + 1,
        no: st.no || idx + 1,
        username: `smte${String(st.no || idx + 1).padStart(2, "0")}`,
        password: `SMTE${String(1000 + (st.no || idx + 1))}`,
        enabled: true,
        allowSelfEdit: true,
        studentId: st.id || idx + 1,
        profileBio: "นักเรียนห้องเรียนพิเศษ SMTE",
        profileColor: "#6366f1",
        notifyEmail: true,
        lastLoginAt: ""
      }));
    } else {
      appState.smteAccounts.forEach((acc) => {
        if (acc.allowSelfEdit === undefined) acc.allowSelfEdit = true;
        if (!acc.profileColor) acc.profileColor = "#6366f1";
        if (acc.notifyEmail === undefined) acc.notifyEmail = true;
      });
    }

    if (!appState.voucherCounters || typeof appState.voucherCounters !== "object") {
      appState.voucherCounters = { year: new Date().getFullYear() + 543, rv: 0, pv: 0 };
    }

    // 3-Level Student Access Permissions (full | view_only | hidden)
    const defaultPerms = {
      collect: "view_only",
      arrears: "full",
      ledger: "view_only",
      members: "view_only",
      calendar: "view_only",
      logbook: "view_only",
      receipts: "full",
      walletTransfer: "full",
      qrPay: "full",
      poll: "full",
      miniTools: "full",
      reportIssue: "full"
    };
    appState.studentPermissions = { ...defaultPerms, ...(appState.studentPermissions || {}) };

    // Master Feature & Visual Customizer Config
    const defaultCfg = {
      smteLoginEnabled: true,
      smteBtnLabel: "🔬 เข้าสู่ระบบสำหรับนักเรียน SMTE",
      smteColor: "#6366f1",
      calendarEnabled: true,
      calendarTabLabel: "📅 ปฏิทินการเงิน",
      calendarColor: "#0ea5e9",
      logbookEnabled: true,
      logbookTabLabel: "📓 สมุดบันทึกห้อง",
      logbookColor: "#8b5cf6",
      simulatorEnabled: true,
      simulatorTabLabel: "🧮 จำลองงบประมาณ",
      receiptTabEnabled: true,
      receiptTabLabel: "🧾 ใบเสร็จ & Wallet",
      receiptColor: "#14b8a6",
      receiptStampText: "ชำระเงินแล้ว\nกองทุนห้องเรียน",
      receiptSignerName: "เหรัญญิกประจำห้อง",
      walletEnabled: true,
      walletP2pEnabled: true,
      cashBankSplitEnabled: true,
      strictSlipMode: true,
      slipNameMatchRequired: true,
      slipMaxMinutesDiff: 120,
      slipFraudCheckEnabled: true,
      slipAutoApproveExact: false,
      excelExportEnabled: true,
      // Image clarity & Effects V1.3.1
      hdCrispMode: true,
      gateBlurPx: 0,
      maintBlurPx: 0,
      bgCrispBlurPx: 0,
      heroCrispBlurPx: 0,
      imgSharpenPct: 104,
      fxCursorSparkle: false,
      fxClickBurst: true,
      fxFloatingOrbs: false,
      fxNeonCards: false,
      fxBtnPulse: false,
      fxCard3dTilt: false,
      fxPageZoom: true,
      fxSparkleEmoji: "✨",
      emailRateDelayMs: 900,
      emailDailyQuota: 80
    };
    appState.featureConfig = { ...defaultCfg, ...(appState.featureConfig || {}) };

    // Upgrade version badges gently to V1.3.1
    if (appState.settings.verBadgeText && appState.settings.verBadgeText.includes("1.3.0")) {
      appState.settings.verBadgeText = "Class Fund V1.3.1";
    }
    if (appState.settings.heroBadge && appState.settings.heroBadge.includes("1.3.0")) {
      appState.settings.heroBadge = "CLASS FUND V1.3.1";
    }
  }

  // ==================== 2. OFFLINE QUEUE & EXTENDED CLOUD SYNC ====================
  function getOfflineQueue() {
    try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]"); } catch (e) { return []; }
  }
  function saveOfflineQueue(list) {
    try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(list)); } catch (e) {}
    updateOfflineQueueBadge();
  }
  function updateOfflineQueueBadge() {
    const q = getOfflineQueue();
    let pill = document.getElementById("v130-offline-queue-pill");
    if (!pill) {
      const cluster = document.querySelector(".top-status-cluster");
      if (cluster) {
        pill = document.createElement("button");
        pill.type = "button";
        pill.id = "v130-offline-queue-pill";
        pill.onclick = flushOfflineQueue;
        cluster.prepend(pill);
      }
    }
    if (pill) {
      pill.textContent = `📦 รอซิงค์ออฟไลน์ (${q.length})`;
      pill.classList.toggle("visible", q.length > 0);
    }
  }
  async function flushOfflineQueue() {
    const q = getOfflineQueue();
    if (!q.length) return;
    if (navigator.onLine === false) {
      if (typeof showToast === "function") showToast("⚠️ ยังออฟไลน์อยู่ ไม่สามารถซิงค์คิวได้");
      return;
    }
    saveOfflineQueue([]);
    if (typeof pushToGoogleSheets === "function") await pushToGoogleSheets(0, true, false);
  }

  // Wrap pushToGoogleSheets & applyRemoteState so ALL V1.3.1 fields sync cleanly!
  function hookExtendedSync() {
    if (window._v131SyncHooked) return;
    window._v131SyncHooked = true;

    const origApply = window.CF_R1 && window.CF_R1.applyRemoteState;
    if (origApply) {
      window.CF_R1.applyRemoteState = function (data) {
        if (data) {
          if (data.wallets) appState.wallets = data.wallets;
          if (Array.isArray(data.walletTransfers)) appState.walletTransfers = data.walletTransfers;
          if (Array.isArray(data.receipts)) appState.receipts = data.receipts;
          if (Array.isArray(data.calendarEvents)) appState.calendarEvents = data.calendarEvents;
          if (Array.isArray(data.classLogbook)) appState.classLogbook = data.classLogbook;
          if (Array.isArray(data.smteAccounts)) appState.smteAccounts = data.smteAccounts;
          if (Array.isArray(data.smteInbox)) appState.smteInbox = data.smteInbox;
          if (Array.isArray(data.budgetScenarios)) appState.budgetScenarios = data.budgetScenarios;
          if (data.paymentChannels) appState.paymentChannels = data.paymentChannels;
          if (data.studentPermissions) appState.studentPermissions = { ...appState.studentPermissions, ...data.studentPermissions };
          if (data.featureConfig) appState.featureConfig = { ...appState.featureConfig, ...data.featureConfig };
          if (data.voucherCounters) appState.voucherCounters = data.voucherCounters;
        }
        origApply.call(window.CF_R1, data);
        ensureV131CoreState();
        if (window.V131UI && typeof window.V131UI.refreshAll === "function") {
          window.V131UI.refreshAll();
        }
      };
    }

    // Patch fetch body on GAS POST to always include V1.3.1 extended fields
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      try {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        const gasUrl = (typeof appState !== "undefined" && appState.gasUrl) || "";
        if (init && init.method === "POST" && gasUrl && url.includes("script.google.com") && typeof init.body === "string") {
          const parsed = JSON.parse(init.body);
          if (parsed && parsed.students && !parsed.action) {
            ensureV131CoreState();
            parsed.wallets = appState.wallets;
            parsed.walletTransfers = appState.walletTransfers;
            parsed.receipts = appState.receipts;
            parsed.calendarEvents = appState.calendarEvents;
            parsed.classLogbook = appState.classLogbook;
            parsed.smteAccounts = appState.smteAccounts;
            parsed.smteInbox = appState.smteInbox;
            parsed.budgetScenarios = appState.budgetScenarios;
            parsed.paymentChannels = appState.paymentChannels;
            parsed.studentPermissions = appState.studentPermissions;
            parsed.featureConfig = appState.featureConfig;
            parsed.voucherCounters = appState.voucherCounters;
            init = { ...init, body: JSON.stringify(parsed) };
          }
        }
      } catch (e) {}
      return origFetch.call(this, input, init);
    };
  }

  // ==================== 3. CASH VS BANK SPLIT ENGINE ====================
  function getPaymentChannel(payKey) {
    ensureV131CoreState();
    return (appState.paymentChannels && appState.paymentChannels[payKey]) || "cash";
  }

  function setPaymentChannel(payKey, channel) {
    ensureV131CoreState();
    appState.paymentChannels[payKey] = channel === "bank" ? "bank" : "cash";
  }

  function computeCashBankBalances() {
    ensureV131CoreState();
    let cashIn = 0, bankIn = 0, cashOut = 0, bankOut = 0;

    (appState.parts || []).forEach((part) => {
      const count = Number(part.sessions) || 1;
      (appState.students || []).forEach((st) => {
        for (let i = 1; i <= count; i++) {
          const paid = typeof getPaymentPaidAmount === "function" ? getPaymentPaidAmount(part, st.id, i) : 0;
          if (paid > 0) {
            const key = `${part.id}_${st.id}_${i}`;
            const ch = getPaymentChannel(key);
            if (ch === "bank") bankIn += paid;
            else cashIn += paid;
          }
        }
      });
    });

    (appState.transactions || []).forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      const ch = tx.channel === "bank" ? "bank" : "cash";
      if (tx.type === "income") {
        if (ch === "bank") bankIn += amt; else cashIn += amt;
      } else {
        if (ch === "bank") bankOut += amt; else cashOut += amt;
      }
    });

    const walletTotal = Object.values(appState.wallets || {}).reduce((s, v) => s + (Number(v) || 0), 0);
    return {
      cashIn, bankIn, cashOut, bankOut,
      cashNet: cashIn - cashOut,
      bankNet: bankIn - bankOut,
      totalNet: (cashIn + bankIn) - (cashOut + bankOut),
      walletTotal
    };
  }

  // ==================== 4. WALLET & PEER-TO-PEER WALLET TRANSFER ====================
  function getStudentWallet(studentId) {
    ensureV131CoreState();
    return Math.max(0, Number(appState.wallets[String(studentId)] || 0));
  }

  function addStudentWallet(studentId, delta) {
    ensureV131CoreState();
    const cur = getStudentWallet(studentId);
    const next = Math.max(0, Math.round((cur + Number(delta || 0)) * 100) / 100);
    appState.wallets[String(studentId)] = next;
    return next;
  }

  function transferWalletToFriend(fromStudentId, toStudentId, amount, autoSettleArrears = true, note = "") {
    ensureV131CoreState();
    const fromId = Number(fromStudentId);
    const toId = Number(toStudentId);
    const amt = Math.round((Number(amount) || 0) * 100) / 100;
    if (!fromId || !toId || fromId === toId) {
      return { ok: false, message: "กรุณาเลือกผู้รับที่แตกต่างจากผู้โอน" };
    }
    if (amt <= 0) return { ok: false, message: "กรุณาระบุจำนวนเงินมากกว่า 0 บาท" };
    const avail = getStudentWallet(fromId);
    if (amt > avail) {
      return { ok: false, message: `ยอดเครดิตใน Wallet ไม่พอ (คงเหลือ ${avail.toLocaleString()} ฿)` };
    }

    const fromSt = (appState.students || []).find((s) => s.id === fromId);
    const toSt = (appState.students || []).find((s) => s.id === toId);
    if (!fromSt || !toSt) return { ok: false, message: "ไม่พบข้อมูลนักเรียน" };

    // Deduct sender wallet
    addStudentWallet(fromId, -amt);

    // Auto-settle recipient arrears in collection table (appState.payments)
    let remaining = amt;
    const settledItems = [];
    if (autoSettleArrears && typeof getStudentArrearsList === "function") {
      const arrears = getStudentArrearsList(toId, "all", "due");
      for (const item of arrears) {
        if (remaining <= 0) break;
        const payNow = Math.min(remaining, item.amount);
        appState.payments[item.key] = item.paid + payNow;
        setPaymentChannel(item.key, "bank"); // Wallet credit came from verified transfer
        remaining = Math.round((remaining - payNow) * 100) / 100;
        settledItems.push(`${item.partTitle.split(":")[0]} (${item.label}: +${payNow}฿)`);
      }
      // If still has remaining, also pay upcoming sessions in active part
      if (remaining > 0 && typeof getActivePart === "function") {
        const part = getActivePart();
        const cnt = Number(part.sessions) || 1;
        for (let i = 1; i <= cnt && remaining > 0; i++) {
          const req = getSessionRequiredAmount(part, i);
          const paid = getPaymentPaidAmount(part, toId, i);
          const need = Math.max(0, req - paid);
          if (need > 0) {
            const payNow = Math.min(remaining, need);
            const k = `${part.id}_${toId}_${i}`;
            appState.payments[k] = paid + payNow;
            setPaymentChannel(k, "bank");
            remaining = Math.round((remaining - payNow) * 100) / 100;
            settledItems.push(`${part.title.split(":")[0]} (${getSessionLabel(part, i)}: +${payNow}฿)`);
          }
        }
      }
    }

    // Leftover goes into recipient's wallet
    if (remaining > 0) addStudentWallet(toId, remaining);

    const record = {
      id: "wt_" + Date.now(),
      date: new Date().toISOString(),
      fromStudentId: fromId,
      fromName: fromSt.name,
      toStudentId: toId,
      toName: toSt.name,
      amount: amt,
      settled: settledItems.join(", ") || `เติมเข้า Wallet ของ ${toSt.name}`,
      leftoverToWallet: remaining,
      note: note || "โอนเครดิตช่วยชำระค่าเงินห้อง"
    };
    appState.walletTransfers.unshift(record);
    if (appState.walletTransfers.length > 200) appState.walletTransfers = appState.walletTransfers.slice(0, 200);

    // Issue E-Receipt for recipient
    issueStudentReceipt({
      studentId: toId,
      studentName: toSt.name,
      amount: amt,
      channel: "bank",
      bank: `โอนเครดิต Wallet จาก ${fromSt.name}`,
      settled: record.settled,
      refCode: record.id.toUpperCase()
    });

    if (typeof addAuditLog === "function") {
      addAuditLog("WALLET", `${fromSt.name} โอนเครดิต ${amt}฿ ช่วยจ่ายให้ ${toSt.name} (${record.settled})`);
    }
    if (typeof saveData === "function") saveData(true);
    return { ok: true, record };
  }

  // ==================== 5. SMART SLIP GUARD (NAME + TIME + FRAUD CHECK + BANK AUTO) ====================
  function inspectSlipFileMetadataAndQuality(file, img) {
    return new Promise((resolve) => {
      const warnings = [];
      let riskScore = 0;
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      const ratio = h > 0 ? w / h : 0;

      // 1. Resolution & Aspect Ratio check (Thai bank slips are usually vertical 0.40 - 0.85)
      if (w < 300 || h < 400) {
        warnings.push(`ความละเอียดภาพต่ำผิดปกติ (${w}×${h}px) อาจถูกแคปซ้ำหรือย่อจนอ่านยาก`);
        riskScore += 30;
      }
      if (ratio > 1.05 || ratio < 0.30) {
        warnings.push(`สัดส่วนภาพผิดปกติ (${ratio.toFixed(2)}) ไม่ใช่สัดส่วนสลิปแนวตั้งมาตรฐานของแอปธนาคาร`);
        riskScore += 35;
      }
      if (file.size < 18000) {
        warnings.push(`ขนาดไฟล์เล็กผิดปกติ (${Math.round(file.size / 1024)} KB)`);
        riskScore += 20;
      }

      // 2. Check binary header for Editing Software Signatures (Photoshop, Canva, PicsArt, GIMP, Snapseed)
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const bytes = new Uint8Array(reader.result.slice(0, 65536));
          let ascii = "";
          for (let i = 0; i < bytes.length; i++) {
            const c = bytes[i];
            if (c >= 32 && c <= 126) ascii += String.fromCharCode(c);
          }
          const editors = ["Photoshop", "Adobe", "Canva", "PicsArt", "GIMP", "Snapseed", "Meitu", "Lightroom", "Pixlr", "Photopea"];
          const foundEditor = editors.find((ed) => ascii.toLowerCase().includes(ed.toLowerCase()));
          if (foundEditor) {
            warnings.push(`ตรวจพบลายเซ็นซอฟต์แวร์ตกแต่งภาพในไฟล์ (${foundEditor}) — แอดมินต้องตรวจซ้ำเป็นพิเศษ!`);
            riskScore += 60;
          }
        } catch (e) {}

        // 3. Font/Region Sharpness & Background Noise Consistency Check via Canvas
        try {
          const c = document.createElement("canvas");
          const cw = Math.min(360, w);
          const ch = Math.max(1, Math.round(h * (cw / Math.max(1, w))));
          c.width = cw; c.height = ch;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, cw, ch);
          const topBand = ctx.getImageData(0, Math.round(ch * 0.15), cw, Math.max(1, Math.round(ch * 0.2))).data;
          const midBand = ctx.getImageData(0, Math.round(ch * 0.45), cw, Math.max(1, Math.round(ch * 0.2))).data;
          const calcVariance = (arr) => {
            let sum = 0, sumSq = 0, n = arr.length / 4;
            for (let i = 0; i < arr.length; i += 4) {
              const g = 0.299 * arr[i] + 0.587 * arr[i + 1] + 0.114 * arr[i + 2];
              sum += g; sumSq += g * g;
            }
            const mean = sum / Math.max(1, n);
            return Math.sqrt(Math.max(0, sumSq / Math.max(1, n) - mean * mean));
          };
          const v1 = calcVariance(topBand);
          const v2 = calcVariance(midBand);
          if (Math.abs(v1 - v2) > 68) {
            warnings.push("ความสม่ำเสมอของพื้นหลัง/ฟอนต์แต่ละช่วงภาพแตกต่างกันสูง (อาจมีการแปะทับข้อความ)");
            riskScore += 25;
          }
        } catch (e) {}

        resolve({
          width: w,
          height: h,
          ratio: Number(ratio.toFixed(2)),
          sizeKb: Math.round(file.size / 1024),
          riskScore,
          level: riskScore >= 50 ? "high" : (riskScore >= 25 ? "medium" : "low"),
          warnings
        });
      };
      reader.onerror = () => resolve({ width: w, height: h, ratio, sizeKb: Math.round(file.size / 1024), riskScore, level: "low", warnings });
      reader.readAsArrayBuffer(file);
    });
  }

  function matchStudentNameInOcr(student, ocrText) {
    if (!student || !ocrText) return { matched: false, score: 0, matchedTokens: [] };
    const clean = (s) => String(s || "")
      .replace(/^(ด\.ช\.|ด\.ญ\.|นาย|นางสาว|น\.ส\.|นาง|เด็กชาย|เด็กหญิง)\s*/g, "")
      .replace(/[^ก-๙a-zA-Z0-9\s]/g, " ")
      .toLowerCase()
      .trim();

    const textClean = clean(ocrText);
    const fullTokens = clean(student.name).split(/\s+/).filter((t) => t.length >= 2);
    if (student.nickname && student.nickname.length >= 2) fullTokens.push(clean(student.nickname));

    const matchedTokens = fullTokens.filter((tok) => textClean.includes(tok));
    const ratio = fullTokens.length > 0 ? matchedTokens.length / fullTokens.length : 0;
    return {
      matched: matchedTokens.length >= 1,
      score: Math.round(ratio * 100),
      matchedTokens
    };
  }

  function checkSlipTimestampProximity(ocrText, maxMinutesDiff = 120) {
    if (!ocrText) return { found: false, withinWindow: false, label: "อ่านเวลาจากสลิปไม่ได้", diffMinutes: null };
    // Match HH:MM (e.g. 14:35, 20:15)
    const timeMatch = ocrText.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (!timeMatch) return { found: false, withinWindow: false, label: "ไม่พบเวลาโอนในข้อความสลิป", diffMinutes: null };

    const hh = Number(timeMatch[1]);
    const mm = Number(timeMatch[2]);
    const now = new Date();
    const slipDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
    let diffMin = Math.abs(Math.round((now.getTime() - slipDate.getTime()) / 60000));
    if (diffMin > 720) diffMin = 1440 - diffMin; // handle midnight wrap

    return {
      found: true,
      timeStr: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
      diffMinutes: diffMin,
      withinWindow: diffMin <= Number(maxMinutesDiff || 120),
      label: diffMin <= Number(maxMinutesDiff || 120)
        ? `เวลาในสลิป ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} น. (ห่าง ${diffMin} นาที — ปกติ)`
        : `เวลาในสลิป ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} น. (ห่าง ${diffMin} นาที — เกินเกณฑ์ ${maxMinutesDiff} นาที)`
    };
  }

  // Override processSlipFile cleanly to add Name Check + Time Proximity + Fraud Warning + Queue / Bank Channel
  function hookSmartSlipVerification() {
    if (window._v131SlipHooked) return;
    window._v131SlipHooked = true;

    window.processSlipFile = async function (file) {
      ensureV131CoreState();
      const statusEl = document.getElementById("slip-verify-status");
      const thumbEl = document.getElementById("slip-preview-thumb");
      const studentId = Number(document.getElementById("qr-student-select").value);
      const selectedTarget = document.getElementById("qr-session-select").value;
      const expectedAmount = Number(document.getElementById("qr-pay-amount").value) || 0;
      const student = (appState.students || []).find((s) => s.id === studentId);
      const cfg = appState.featureConfig;

      if (!student) return;
      statusEl.innerHTML = `<span style="color:#0284c7;">⏳ กำลังตรวจสลิปขั้นสูง V1.3.1 (QR + ชื่อผู้โอน + เวลาโอน + ตรวจความผิดปกติของไฟล์)...</span>`;

      const reader = new FileReader();
      reader.onload = async function (e) {
        const img = new Image();
        img.onload = async function () {
          // Preview Thumbnail
          let tw = img.width, th = img.height;
          if (tw > 340 || th > 340) {
            if (tw > th) { th = Math.round((th * 340) / tw); tw = 340; }
            else { tw = Math.round((tw * 340) / th); th = 340; }
          }
          const tCanvas = document.createElement("canvas");
          tCanvas.width = tw; tCanvas.height = th;
          const tCtx = tCanvas.getContext("2d");
          tCtx.drawImage(img, 0, 0, tw, th);
          const crispThumbUrl = tCanvas.toDataURL("image/jpeg", 0.78);
          if (thumbEl) {
            thumbEl.style.display = "block";
            thumbEl.innerHTML = `<img src="${crispThumbUrl}" style="max-height:150px; border-radius:12px; border:2px solid #10b981;">`;
          }

          // 1. Metadata & Fraud Check
          const fraudReport = cfg.slipFraudCheckEnabled
            ? await inspectSlipFileMetadataAndQuality(file, img)
            : { level: "low", riskScore: 0, warnings: [], width: img.width, height: img.height };

          // 2. QR Scan
          try { await loadScriptLazy("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js"); } catch (err) {}
          let qrData = "";
          if (typeof jsQR !== "undefined" && typeof scanQrMultiPass === "function") {
            qrData = scanQrMultiPass(img, jsQR) || "";
          }
          if (!qrData || qrData.length < 12) {
            if (typeof playSound === "function") playSound("error");
            statusEl.innerHTML = `<div class="v130-diag-box v130-diag-err">❌ <strong>ไม่พบ QR Code บนสลิป</strong><br>กรุณาอัปโหลดรูปสลิปฉบับเต็มจากแอปธนาคารโดยไม่ครอปส่วน QR Code ออก</div>`;
            return;
          }
          if (appState.verifiedSlips && appState.verifiedSlips[qrData]) {
            const prev = appState.verifiedSlips[qrData];
            if (typeof playSound === "function") playSound("error");
            statusEl.innerHTML = `<div class="v130-diag-box v130-diag-err">🚫 <strong>สลิปซ้ำ!</strong> สลิปนี้ถูกใช้แล้วโดย ${prev.studentName} (${Number(prev.amount || 0).toLocaleString()} ฿)</div>`;
            return;
          }
          const dupPending = (appState.pendingSlips || []).find((p) => p.qrHash === qrData && p.status !== "rejected");
          if (dupPending) {
            if (typeof playSound === "function") playSound("error");
            statusEl.innerHTML = `<div class="v130-diag-box v130-diag-warn">⏳ สลิปนี้อยู่ในคิวรอแอดมินตรวจสอบแล้ว (${dupPending.studentName})</div>`;
            return;
          }

          // 3. OCR (Thai + English for Name, Amount, Time)
          let detectedAmount = expectedAmount;
          let rawOcrText = "";
          try {
            await loadScriptLazy("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js");
            if (typeof Tesseract !== "undefined") {
              statusEl.innerHTML = `<span style="color:#0284c7;">🔍 กำลังอ่านชื่อผู้โอน ยอดเงิน และเวลาบนสลิป (ไทย/อังกฤษ)...</span>`;
              const ocrCanvas = document.createElement("canvas");
              const ow = Math.min(img.width, 1000);
              const oh = Math.round(img.height * (ow / img.width));
              ocrCanvas.width = ow; ocrCanvas.height = oh;
              ocrCanvas.getContext("2d").drawImage(img, 0, 0, ow, oh);
              const res = await Tesseract.recognize(ocrCanvas, "tha+eng");
              rawOcrText = (res && res.data && res.data.text) ? res.data.text : "";
              const numMatches = rawOcrText.match(/\b\d{1,3}(?:,\d{3})*\.\d{2}\b/g);
              if (numMatches && numMatches.length) {
                const nums = numMatches.map((x) => parseFloat(x.replace(/,/g, ""))).filter((n) => n > 0 && n < 100000);
                if (nums.length) {
                  const exact = nums.find((n) => Math.abs(n - expectedAmount) < 0.01);
                  detectedAmount = exact !== undefined ? exact : Math.max(...nums);
                }
              }
            }
          } catch (ocrErr) {}

          const bankName = typeof detectThaiBankFromSlip === "function"
            ? detectThaiBankFromSlip(qrData, rawOcrText)
            : "PromptPay / ธนาคารในไทย";
          const nameCheck = matchStudentNameInOcr(student, rawOcrText);
          const timeCheck = checkSlipTimestampProximity(rawOcrText, cfg.slipMaxMinutesDiff || 120);
          const amountOk = Math.abs(detectedAmount - expectedAmount) < 0.01 || detectedAmount >= expectedAmount;

          // Build Confirmation Card
          const draftId = "ps_" + Date.now();
          window._v131SlipDraft = {
            id: draftId,
            createdAt: new Date().toISOString(),
            studentId,
            studentName: student.name,
            selectedTarget,
            expectedAmount,
            detectedAmount,
            bank: bankName,
            qrHash: qrData,
            thumb: crispThumbUrl,
            nameCheck,
            timeCheck,
            fraudReport,
            status: "pending",
            channel: "bank"
          };

          const fraudHtml = fraudReport.warnings.length > 0
            ? `<div class="v130-diag-box v130-diag-err" style="margin-top:8px;">
                <strong>🚨 แจ้งเตือนตรวจสอบพิเศษ (Metadata/Font Check — ความเสี่ยง: ${fraudReport.level.toUpperCase()}):</strong>
                <ul style="margin:4px 0 0 18px;">${fraudReport.warnings.map((w) => `<li>${w}</li>`).join("")}</ul>
              </div>`
            : `<span class="cf-check-pill cf-check-ok">🛡️ ผ่านการเช็กความผิดปกติของไฟล์ภาพ</span>`;

          const namePill = nameCheck.matched
            ? `<span class="cf-check-pill cf-check-ok">👤 ชื่อตรงกับผู้ชำระ (${nameCheck.matchedTokens.join(", ")})</span>`
            : `<span class="cf-check-pill cf-check-warn">⚠️ ไม่พบชื่อ "${student.name}" ชัดเจนบนสลิป (อาจโอนจากบัญชีผู้ปกครอง)</span>`;

          const timePill = timeCheck.withinWindow
            ? `<span class="cf-check-pill cf-check-ok">🕒 ${timeCheck.label}</span>`
            : `<span class="cf-check-pill cf-check-warn">⏰ ${timeCheck.label}</span>`;

          const amtPill = amountOk
            ? `<span class="cf-check-pill cf-check-ok">💰 ยอดโอน ${detectedAmount.toLocaleString()} ฿ (เกณฑ์ ${expectedAmount.toLocaleString()} ฿)</span>`
            : `<span class="cf-check-pill cf-check-err">⚠️ ยอดโอน ${detectedAmount.toLocaleString()} ฿ ต่ำกว่าเกณฑ์ ${expectedAmount.toLocaleString()} ฿</span>`;

          const canInstantApprove = cfg.slipAutoApproveExact && amountOk && nameCheck.matched && timeCheck.withinWindow && fraudReport.level === "low";

          statusEl.innerHTML = `
            <div class="cf-ocr-confirm-card">
              <div style="font-weight:700; margin-bottom:6px;">📋 ผลการตรวจสอบสลิปอัจฉริยะ V1.3.1</div>
              <div style="font-size:0.82rem; margin-bottom:6px;">
                ผู้ชำระ: <strong>${student.name}</strong> • ธนาคาร: <strong>${bankName}</strong><br>
                ช่องทางเงินเมื่ออนุมัติ: <span class="v131-pill-tag v131-pill-bank">🏦 เงินธนาคาร (Bank) อัตโนมัติ</span>
              </div>
              <div style="margin-bottom:6px;">${amtPill} ${namePill} ${timePill}</div>
              ${fraudHtml}
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
                <button type="button" class="btn btn-sm" onclick="window.V131Core.submitSlipDraft(${canInstantApprove ? "true" : "false"})">
                  ${canInstantApprove ? "✅ ยืนยันและอนุมัติตัดยอดทันที (เงินธนาคาร)" : "📤 ส่งเข้าคิวให้แอดมินตรวจสอบ & อนุมัติ"}
                </button>
                <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('slip-verify-status').innerHTML=''">ยกเลิก</button>
              </div>
            </div>
          `;
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    };
  }

  function applyApprovedSlipToPayments(slip) {
    ensureV131CoreState();
    let remainingMoney = Number(slip.detectedAmount) || 0;
    const settledSummary = [];
    const studentId = Number(slip.studentId);

    if (slip.selectedTarget === "ALL_ARREARS" && typeof getStudentArrearsList === "function") {
      const arrearsList = getStudentArrearsList(studentId, "all", "due");
      for (const item of arrearsList) {
        if (remainingMoney <= 0) break;
        const payNow = Math.min(remainingMoney, item.amount);
        appState.payments[item.key] = item.paid + payNow;
        setPaymentChannel(item.key, "bank"); // อนุมัติสลิปนับเป็นเงินธนาคารทันที!
        remainingMoney = Math.round((remainingMoney - payNow) * 100) / 100;
        settledSummary.push(`${item.partTitle.split(":")[0]} (${item.label}: +${payNow}฿)`);
      }
    } else if (slip.selectedTarget && slip.selectedTarget.includes("_")) {
      const [pIdStr, sIdxStr] = slip.selectedTarget.split("_");
      const part = (appState.parts || []).find((p) => p.id === Number(pIdStr));
      const sIdx = Number(sIdxStr);
      if (part) {
        const req = getSessionRequiredAmount(part, sIdx);
        const paid = getPaymentPaidAmount(part, studentId, sIdx);
        const need = Math.max(0, req - paid);
        const payNow = Math.min(remainingMoney, need > 0 ? need : remainingMoney);
        const k = `${part.id}_${studentId}_${sIdx}`;
        appState.payments[k] = paid + payNow;
        setPaymentChannel(k, "bank"); // เงินธนาคารทันที!
        remainingMoney = Math.round((remainingMoney - payNow) * 100) / 100;
        settledSummary.push(`${part.title.split(":")[0]} (${getSessionLabel(part, sIdx)}: +${payNow}฿)`);
      }
    }

    // Overpayment goes into Wallet automatically
    if (remainingMoney > 0 && appState.featureConfig.walletEnabled) {
      addStudentWallet(studentId, remainingMoney);
      settledSummary.push(`เงินทอนเข้า Wallet +${remainingMoney}฿`);
    }

    const settledText = settledSummary.join(", ") || `ชำระเงินห้อง ${slip.detectedAmount}฿`;
    appState.verifiedSlips[slip.qrHash] = {
      studentId,
      studentName: slip.studentName,
      amount: slip.detectedAmount,
      bank: slip.bank,
      channel: "bank",
      settled: settledText,
      date: new Date().toISOString()
    };

    // Auto-Generate E-Receipt
    const receipt = issueStudentReceipt({
      studentId,
      studentName: slip.studentName,
      amount: slip.detectedAmount,
      channel: "bank",
      bank: slip.bank,
      settled: settledText,
      refCode: slip.qrHash.slice(0, 14).toUpperCase()
    });

    // Notify student in SMTE Inbox
    pushInboxMessage({
      toStudentId: studentId,
      subject: `✅ อนุมัติสลิปยอด ${Number(slip.detectedAmount).toLocaleString()} บาทเรียบร้อยแล้ว`,
      body: `รายการ: ${settledText}\nช่องทาง: โอนผ่านธนาคาร (${slip.bank})\nเลขที่ใบเสร็จ: ${receipt.receiptNo}\nสามารถกดบันทึกการ์ดใบเสร็จเก็บเป็นหลักฐานได้ในแท็บใบเสร็จทันที`,
      fromAdmin: true,
      syncedEmail: false,
      category: "receipt"
    });

    if (typeof addAuditLog === "function") {
      addAuditLog("SLIP", `อนุมัติสลิป ${slip.studentName} ${slip.detectedAmount}฿ (เข้าบัญชีธนาคาร) — ${settledText}`);
    }
    return receipt;
  }

  function submitSlipDraft(autoApprove = false) {
    ensureV131CoreState();
    const slip = window._v131SlipDraft;
    if (!slip) return;
    window._v131SlipDraft = null;

    if (autoApprove) {
      slip.status = "approved";
      slip.decidedAt = new Date().toISOString();
      const rc = applyApprovedSlipToPayments(slip);
      appState.pendingSlips.unshift(slip);
      if (typeof saveData === "function") saveData(true);
      if (typeof playSound === "function") playSound("success");
      const statusEl = document.getElementById("slip-verify-status");
      if (statusEl) {
        statusEl.innerHTML = `
          <div class="v130-diag-box v130-diag-ok">
            ✅ <strong>อนุมัติและตัดยอดเข้าบัญชีธนาคารเรียบร้อยแล้ว!</strong><br>
            เลขที่ใบเสร็จ: <strong>${rc.receiptNo}</strong>
            <div style="margin-top:8px;">
              <button type="button" class="btn btn-sm" onclick="window.V131Core.downloadEReceiptPng('${rc.id}')">🖼️ บันทึกใบเสร็จรับเงินดิจิทัล (PNG)</button>
            </div>
          </div>`;
      }
    } else {
      appState.pendingSlips.unshift(slip);
      if (typeof addAuditLog === "function") {
        addAuditLog("SLIP", `ส่งสลิปรอตรวจสอบ: ${slip.studentName} (${slip.detectedAmount}฿)`);
      }
      if (typeof saveData === "function") saveData(true);
      if (typeof playSound === "function") playSound("success");
      const statusEl = document.getElementById("slip-verify-status");
      if (statusEl) {
        statusEl.innerHTML = `<div class="v130-diag-box v130-diag-ok">📤 <strong>ส่งสลิปเข้าคิวตรวจสอบเรียบร้อยแล้ว!</strong><br>เมื่อแอดมินกดอนุมัติ ยอดจะถูกบันทึกเป็นเงินธนาคารและสร้างใบเสร็จดิจิทัลให้อัตโนมัติ</div>`;
      }
    }
  }

  function decidePendingSlip(slipId, decision, adminNote = "") {
    ensureV131CoreState();
    if (!isAdmin) return;
    const slip = (appState.pendingSlips || []).find((p) => p.id === slipId);
    if (!slip) return;
    slip.status = decision;
    slip.adminNote = adminNote || "";
    slip.decidedAt = new Date().toISOString();

    if (decision === "approved") {
      applyApprovedSlipToPayments(slip);
      if (typeof showToast === "function") showToast(`✅ อนุมัติสลิป ${slip.studentName} เข้าบัญชีธนาคาร + ออกใบเสร็จแล้ว`);
    } else if (decision === "rejected") {
      pushInboxMessage({
        toStudentId: slip.studentId,
        subject: `❌ สลิปยอด ${Number(slip.detectedAmount).toLocaleString()} บาท ไม่ผ่านการตรวจสอบ`,
        body: `เหตุผลจากแอดมิน: ${adminNote || "ข้อมูลไม่ครบถ้วน กรุณาตรวจสอบและส่งใหม่อีกครั้ง"}`,
        fromAdmin: true,
        syncedEmail: false,
        category: "alert"
      });
      if (typeof showToast === "function") showToast(`❌ ปฏิเสธสลิปของ ${slip.studentName} และแจ้งกล่องจดหมายแล้ว`);
    }
    if (typeof saveData === "function") saveData(true);
  }

  async function deletePendingSlipRecord(slipId) {
    ensureV131CoreState();
    if (!isAdmin) return;
    const ok = typeof showGlassConfirm === "function"
      ? await showGlassConfirm({ title: "ลบประวัติสลิปนี้", message: "ยืนยันลบรายการนี้ออกจากประวัติการตรวจสอบสลิปใช่หรือไม่?", icon: "🗑️", danger: true })
      : confirm("ยืนยันลบประวัติการตรวจสอบสลิปนี้?");
    if (!ok) return;
    appState.pendingSlips = (appState.pendingSlips || []).filter((p) => p.id !== slipId);
    if (typeof addAuditLog === "function") addAuditLog("SLIP", `แอดมินลบประวัติคิวตรวจสอบสลิป (${slipId})`);
    if (typeof saveData === "function") saveData(true);
    if (typeof showToast === "function") showToast("🗑️ ลบประวัติการตรวจสอบสลิปเรียบร้อยแล้ว");
  }

  async function clearPendingSlipHistory() {
    ensureV131CoreState();
    if (!isAdmin) return;
    const ok = typeof showGlassConfirm === "function"
      ? await showGlassConfirm({ title: "ล้างประวัติการตรวจสอบสลิปทั้งหมด", message: "ต้องการลบประวัติสลิปในคิวที่อนุมัติ/ปฏิเสธแล้วทั้งหมดใช่หรือไม่?", icon: "🗑️", danger: true })
      : confirm("ต้องการล้างประวัติการตรวจสอบสลิปทั้งหมดใช่หรือไม่?");
    if (!ok) return;
    appState.pendingSlips = (appState.pendingSlips || []).filter((p) => p.status === "pending");
    if (typeof saveData === "function") saveData(true);
    if (typeof showToast === "function") showToast("🗑️ ล้างประวัติการตรวจสอบสลิปที่เสร็จสิ้นแล้วเรียบร้อย");
  }

  // ==================== 6. DIGITAL E-RECEIPT GENERATOR (WITH STAMP & SIGNATURE PNG) ====================
  function issueStudentReceipt({ studentId, studentName, amount, channel = "bank", bank = "", settled = "", refCode = "" }) {
    ensureV131CoreState();
    const beYear = new Date().getFullYear() + 543;
    if (appState.voucherCounters.year !== beYear) {
      appState.voucherCounters = { year: beYear, rv: 0, pv: 0 };
    }
    appState.voucherCounters.rv = (Number(appState.voucherCounters.rv) || 0) + 1;
    const seq = String(appState.voucherCounters.rv).padStart(4, "0");
    const receiptNo = `RC-${beYear}-${seq}`;

    const rc = {
      id: "rc_" + Date.now() + "_" + seq,
      receiptNo,
      date: new Date().toISOString(),
      studentId: Number(studentId),
      studentName,
      amount: Number(amount) || 0,
      channel,
      bank: bank || (channel === "bank" ? "โอนผ่านธนาคาร" : "เงินสด"),
      settled,
      refCode: refCode || receiptNo,
      signerName: appState.featureConfig.receiptSignerName || (appState.settings && appState.settings.signName1) || "เหรัญญิกประจำห้อง",
      stampText: appState.featureConfig.receiptStampText || "ชำระเงินแล้ว\nกองทุนห้องเรียน"
    };
    appState.receipts.unshift(rc);
    if (appState.receipts.length > 300) appState.receipts = appState.receipts.slice(0, 300);
    return rc;
  }

  function downloadEReceiptPng(receiptId) {
    ensureV131CoreState();
    const rc = (appState.receipts || []).find((r) => r.id === receiptId);
    if (!rc) return;

    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 620;
    const ctx = c.getContext("2d");

    // Clean Gradient Card Background
    const bgGrad = ctx.createLinearGradient(0, 0, 900, 620);
    bgGrad.addColorStop(0, "#ffffff");
    bgGrad.addColorStop(1, "#ecfdf5");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 900, 620);

    // Top Accent Header Bar
    const headGrad = ctx.createLinearGradient(0, 0, 900, 0);
    headGrad.addColorStop(0, "#059669");
    headGrad.addColorStop(1, "#0284c7");
    ctx.fillStyle = headGrad;
    ctx.fillRect(0, 0, 900, 118);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px Prompt, Sarabun, sans-serif";
    ctx.fillText("ใบเสร็จรับเงินดิจิทัล (E-RECEIPT)", 42, 54);
    ctx.font = "18px Prompt, Sarabun, sans-serif";
    ctx.fillText((appState.settings && appState.settings.siteTitle) || "ระบบจัดการเงินห้องเรียน", 42, 88);

    ctx.textAlign = "right";
    ctx.font = "bold 22px monospace";
    ctx.fillText(rc.receiptNo, 858, 54);
    ctx.font = "16px Prompt, sans-serif";
    const dtStr = new Date(rc.date).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
    ctx.fillText(`วันที่ออกใบเสร็จ: ${dtStr}`, 858, 86);
    ctx.textAlign = "left";

    // Outer Border
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 864, 584);

    // Body Info
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 22px Prompt, Sarabun, sans-serif";
    ctx.fillText(`ได้รับเงินจาก: ${rc.studentName}`, 46, 178);

    ctx.font = "18px Prompt, Sarabun, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText(`ช่องทางการชำระ: ${rc.channel === "bank" ? "โอนผ่านธนาคาร (Bank)" : "เงินสด (Cash)"} — ${rc.bank}`, 46, 218);
    ctx.fillText(`รหัสอ้างอิง: ${rc.refCode}`, 46, 252);

    // Item Box
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(46, 282, 808, 118);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 282, 808, 118);

    ctx.fillStyle = "#475569";
    ctx.font = "bold 16px Prompt, sans-serif";
    ctx.fillText("รายละเอียดรายการที่ชำระ:", 64, 312);
    ctx.fillStyle = "#0f172a";
    ctx.font = "18px Prompt, Sarabun, sans-serif";
    const settledText = String(rc.settled || "ชำระค่าเงินห้องเรียน");
    ctx.fillText(settledText.slice(0, 68), 64, 344);
    if (settledText.length > 68) ctx.fillText(settledText.slice(68, 136), 64, 374);

    // Total Highlight
    ctx.fillStyle = "#059669";
    ctx.font = "bold 36px Prompt, sans-serif";
    ctx.fillText(`ยอดชำระสุทธิ: ${Number(rc.amount).toLocaleString()} บาท`, 46, 464);

    // Signature Line
    ctx.strokeStyle = "#64748b";
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(46, 534);
    ctx.lineTo(360, 534);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#0f172a";
    ctx.font = "italic 24px Charm, Prompt, serif";
    ctx.fillText(rc.signerName || "เหรัญญิกประจำห้อง", 90, 524);
    ctx.font = "15px Prompt, sans-serif";
    ctx.fillStyle = "#475569";
    ctx.fillText(`ผู้รับเงิน / เหรัญญิก (${rc.signerName || "ผู้ดูแลระบบ"})`, 46, 560);

    // Official Circular Classroom Stamp
    ctx.save();
    ctx.translate(740, 495);
    ctx.rotate(-0.22);
    ctx.strokeStyle = "#059669";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
    ctx.fill();
    ctx.fillStyle = "#047857";
    ctx.textAlign = "center";
    ctx.font = "bold 16px Prompt, sans-serif";
    const lines = String(rc.stampText || "ชำระเงินแล้ว\nกองทุนห้องเรียน").split("\n");
    ctx.fillText(lines[0] || "ชำระเงินแล้ว", 0, -6);
    ctx.font = "bold 13px Prompt, sans-serif";
    ctx.fillText(lines[1] || "กองทุนห้องเรียน", 0, 16);
    ctx.font = "11px monospace";
    ctx.fillText("VERIFIED V1.3.1", 0, 34);
    ctx.restore();

    const a = document.createElement("a");
    a.download = `E-Receipt-${rc.receiptNo}-${rc.studentName}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    if (typeof showToast === "function") showToast(`🖼️ บันทึกใบเสร็จ ${rc.receiptNo} ลงเครื่องแล้ว!`);
  }

  // ==================== 7. SMTE INBOX + EMAIL SYNC ====================
  function pushInboxMessage({ toStudentId, subject, body, fromAdmin = true, syncedEmail = false, category = "general" }) {
    ensureV131CoreState();
    const st = (appState.students || []).find((s) => s.id === Number(toStudentId));
    const msg = {
      id: "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      date: new Date().toISOString(),
      toStudentId: Number(toStudentId),
      toStudentName: st ? st.name : "",
      toEmail: st ? (st.email || "") : "",
      subject: subject || "ข้อความจากผู้ดูแลระบบ",
      body: body || "",
      fromAdmin: !!fromAdmin,
      syncedEmail: !!syncedEmail,
      category,
      read: false
    };
    appState.smteInbox.unshift(msg);
    if (appState.smteInbox.length > 400) appState.smteInbox = appState.smteInbox.slice(0, 400);
    return msg;
  }

  async function sendEmailAndSyncInbox({ studentId, subject, body }) {
    ensureV131CoreState();
    const st = (appState.students || []).find((s) => s.id === Number(studentId));
    if (!st) return { ok: false, message: "ไม่พบนักเรียน" };

    let emailSent = false;
    if (st.email && appState.gasUrl) {
      try {
        const res = await fetch(appState.gasUrl, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "sendEmailAndInbox",
            to: st.email,
            subject,
            body,
            studentId: st.id,
            studentName: st.name
          })
        });
        if (res.ok) emailSent = true;
      } catch (e) {}
    }

    pushInboxMessage({
      toStudentId: st.id,
      subject,
      body,
      fromAdmin: true,
      syncedEmail: emailSent,
      category: "email"
    });
    if (typeof saveData === "function") saveData(true);
    return { ok: true, emailSent };
  }

  // ==================== 8. MULTI-SHEET EXCEL (.XLSX) EXPORTER ====================
  async function exportMultiSheetExcel() {
    ensureV131CoreState();
    try {
      if (typeof showToast === "function") showToast("⏳ กำลังสร้างไฟล์ Excel (.xlsx) 4 ชีต...");
      await loadScriptLazy("https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js");
      if (typeof XLSX === "undefined") throw new Error("โหลดไลบรารี XLSX ไม่สำเร็จ");

      const wb = XLSX.utils.book_new();
      const split = computeCashBankBalances();
      const todayStr = new Date().toLocaleDateString("th-TH");

      // Sheet 1: สรุปยอดภาพรวม
      const totalArrears = (appState.students || []).reduce((sum, st) => {
        const list = typeof getStudentArrearsList === "function" ? getStudentArrearsList(st.id, "all", "due") : [];
        return sum + list.reduce((a, b) => a + b.amount, 0);
      }, 0);

      const summaryRows = [
        ["รายงานสรุปการเงินกองทุนห้องเรียน (Class Fund V1.3.1)"],
        ["ชื่อห้องเรียน/หน่วยงาน", (appState.settings && appState.settings.siteTitle) || "ระบบจัดการเงินห้องเรียน"],
        ["วันที่ส่งออกรายงาน", todayStr],
        [],
        ["รายการสรุป", "จำนวนเงิน (บาท)"],
        ["รายรับเงินสด (Cash In)", split.cashIn],
        ["รายจ่ายเงินสด (Cash Out)", split.cashOut],
        ["คงเหลือเงินสดในมือ (Cash Net)", split.cashNet],
        ["รายรับเงินโอนธนาคาร (Bank In)", split.bankIn],
        ["รายจ่ายเงินโอนธนาคาร (Bank Out)", split.bankOut],
        ["คงเหลือในบัญชีธนาคาร (Bank Net)", split.bankNet],
        ["ยอดเงินคงเหลือสุทธิรวมทั้งสิ้น", split.totalNet],
        ["ยอดเครดิตคงเหลือใน Wallet นักเรียนรวม", split.walletTotal],
        ["ยอดค้างชำระรวมทั้งห้อง (ถึงรอบปัจจุบัน)", totalArrears]
      ];
      const ws1 = XLSX.utils.aoa_to_sheet(summaryRows);
      ws1["!cols"] = [{ wch: 42 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, ws1, "สรุปยอดภาพรวม");

      // Sheet 2: ตารางเก็บเงินห้อง (หมวดปัจจุบัน)
      const part = typeof getCollectionViewPart === "function" ? getCollectionViewPart() : (appState.parts || [])[0];
      if (part) {
        const cnt = Number(part.sessions) || 1;
        const header = ["เลขที่", "รหัสนักเรียน", "ชื่อ - นามสกุล", "ชื่อเล่น"];
        for (let i = 1; i <= cnt; i++) header.push(getSessionLabel(part, i));
        header.push("รวมชำระแล้ว (บาท)", "ค้างในหมวด (บาท)", "Wallet คงเหลือ (บาท)");

        const rows = [header];
        (appState.students || []).forEach((st) => {
          const r = [st.no, st.studentCode || "", st.name, st.nickname || ""];
          let paidSum = 0, remSum = 0;
          for (let i = 1; i <= cnt; i++) {
            const req = getSessionRequiredAmount(part, i);
            const paid = getPaymentPaidAmount(part, st.id, i);
            paidSum += paid;
            remSum += Math.max(0, req - paid);
            r.push(paid);
          }
          r.push(paidSum, remSum, getStudentWallet(st.id));
          rows.push(r);
        });
        const ws2 = XLSX.utils.aoa_to_sheet(rows);
        ws2["!cols"] = [{ wch: 8 }, { wch: 14 }, { wch: 28 }, { wch: 14 }];
        XLSX.utils.book_append_sheet(wb, ws2, "ตารางเก็บเงินห้อง");
      }

      // Sheet 3: รายรับ-รายจ่าย
      const ledgerRows = [["วันที่", "ประเภท", "ช่องทางเงิน", "รายการ / รายละเอียด", "รายรับ (บาท)", "รายจ่าย (บาท)"]];
      (appState.transactions || []).forEach((tx) => {
        const isInc = tx.type === "income";
        ledgerRows.push([
          tx.date || "",
          isInc ? "รายรับ" : "รายจ่าย",
          tx.channel === "bank" ? "โอนธนาคาร" : "เงินสด",
          tx.title || "",
          isInc ? Number(tx.amount || 0) : 0,
          !isInc ? Number(tx.amount || 0) : 0
        ]);
      });
      const ws3 = XLSX.utils.aoa_to_sheet(ledgerRows);
      ws3["!cols"] = [{ wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 40 }, { wch: 15 }, { wch: 15 }];
      XLSX.utils.book_append_sheet(wb, ws3, "รายรับ-รายจ่าย");

      // Sheet 4: รายชื่อค้างชำระ
      const arrearRows = [["เลขที่", "รหัสนักเรียน", "ชื่อ - นามสกุล", "จำนวนรายการที่ค้าง", "ยอดค้างรวม (บาท)", "รายละเอียดรายการค้าง"]];
      (appState.students || []).forEach((st) => {
        const list = typeof getStudentArrearsList === "function" ? getStudentArrearsList(st.id, "all", "due") : [];
        const sum = list.reduce((s, x) => s + x.amount, 0);
        if (sum > 0) {
          arrearRows.push([
            st.no,
            st.studentCode || "",
            st.name,
            list.length,
            sum,
            list.map((x) => `${x.partTitle.split(":")[0]} ${x.label} (${x.amount}฿)`).join(" | ")
          ]);
        }
      });
      const ws4 = XLSX.utils.aoa_to_sheet(arrearRows);
      ws4["!cols"] = [{ wch: 8 }, { wch: 14 }, { wch: 28 }, { wch: 18 }, { wch: 18 }, { wch: 55 }];
      XLSX.utils.book_append_sheet(wb, ws4, "รายชื่อค้างชำระ");

      const fname = `ClassFund-Report-V131-${new Date().toISOString().split("T")[0]}.xlsx`;
      XLSX.writeFile(wb, fname);
      if (typeof playSound === "function") playSound("success");
      if (typeof showToast === "function") showToast(`📊 ส่งออกไฟล์ Excel 4 ชีต (${fname}) สำเร็จ!`);
    } catch (err) {
      if (typeof showToast === "function") showToast("❌ ส่งออก Excel ไม่สำเร็จ: " + err.message);
    }
  }

  // ==================== 9. EXPORT PUBLIC API ====================
  window.V131Core = {
    ensureState: ensureV131CoreState,
    getOfflineQueue,
    flushOfflineQueue,
    updateOfflineQueueBadge,
    getPaymentChannel,
    setPaymentChannel,
    computeCashBankBalances,
    getStudentWallet,
    addStudentWallet,
    transferWalletToFriend,
    submitSlipDraft,
    decidePendingSlip,
    deletePendingSlipRecord,
    clearPendingSlipHistory,
    issueStudentReceipt,
    downloadEReceiptPng,
    pushInboxMessage,
    sendEmailAndSyncInbox,
    exportMultiSheetExcel
  };
  // Backward compatibility alias for V1.3.0 callers
  window.V130Core = window.V131Core;

  function bootCore() {
    ensureV131CoreState();
    hookExtendedSync();
    hookSmartSlipVerification();
    updateOfflineQueueBadge();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootCore);
  else bootCore();
})();