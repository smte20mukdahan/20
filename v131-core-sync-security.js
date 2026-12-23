/* ==========================================================================
   Class Fund V1.3.1 (Minor Update) — Core Sync, Unified Slip Approval,
   Auto-Receipt, Fixed Email & Template Engine, Wallet & Profile Config
   (Part 2 of 3) — 100% Non-Destructive to index.html (Hardened Build)
   ========================================================================== */
(function () {
  "use strict";

  const OFFLINE_QUEUE_KEY = "cf_v131_offline_write_queue";
  const EMAIL_TPL_BACKUP_KEY = "cf_v131_email_templates_v1";
  const DEFAULT_TEMPLATES = [
    {
      id: "tpl_arrears_formal",
      name: "แจ้งเตือนยอดค้างชำระ (ทางการ)",
      subject: "แจ้งสรุปสถานะการชำระเงินกองทุนห้องเรียน — {name} (เลขที่ {no})",
      body:
        "เรียน {name} ({nickname}) เลขที่ {no} รหัสนักเรียน {code}\n\n" +
        "ขอแจ้งสรุปสถานะการชำระเงินกองทุนห้องเรียน ณ ปัจจุบัน ดังนี้:\n" +
        "• ยอดชำระสะสมแล้ว: {paid} บาท\n" +
        "• ยอดค้างชำระคงเหลือ: {arrears} บาท\n" +
        "• รายการที่ค้างชำระ: {arrears_detail}\n\n" +
        "ท่านสามารถสแกน QR Code และอัปโหลดสลิปผ่านเว็บไซต์ระบบจัดการเงินห้องเรียนได้ตลอด 24 ชั่วโมง\n" +
        "ขอขอบคุณในความร่วมมือ"
    },
    {
      id: "tpl_thankyou_paid",
      name: "ขอบคุณผู้ชำระเงินครบถ้วน",
      subject: "ขอบคุณสำหรับการชำระเงินห้องเรียนครบถ้วน — {name}",
      body:
        "สวัสดี {name} ({nickname}) เลขที่ {no}\n\n" +
        "ขอขอบคุณที่ชำระเงินกองทุนห้องเรียนครบถ้วนเรียบร้อยแล้ว\n" +
        "• ยอดชำระสะสมทั้งหมด: {paid} บาท\n" +
        "• ยอดค้างชำระปัจจุบัน: 0 บาท\n\n" +
        "สามารถตรวจสอบใบเสร็จรับเงินดิจิทัลได้ในหน้าโปรไฟล์ส่วนตัวบนเว็บไซต์"
    }
  ];

  // Hold window to stop 4-second auto-pull from clobbering freshly saved edits
  window._v131SyncHoldUntil = 0;

  function holdAutoPull(ms = 9000) {
    window._v131SyncHoldUntil = Math.max(window._v131SyncHoldUntil || 0, Date.now() + ms);
  }

  function safeIsAdmin() {
    return typeof isAdmin !== "undefined" ? Boolean(isAdmin) : Boolean(window.isAdmin);
  }

  function safeShowToast(msg) {
    if (typeof showToast === "function") showToast(msg);
  }

  function safePlaySound(type) {
    if (typeof playSound === "function") playSound(type);
  }

  function safeAddAuditLog(tag, detail) {
    if (typeof addAuditLog === "function") addAuditLog(tag, detail);
  }

  function safeSaveData(syncNow = true) {
    if (typeof saveData === "function") {
      try { saveData(syncNow); } catch (e) {}
    }
  }

  function safeRenderAll() {
    if (typeof renderAll === "function") {
      try { renderAll(); } catch (e) {}
    }
  }

  // ==================== 1. SAFE STATE INITIALIZER ====================
  function ensureV131CoreState() {
    if (typeof appState === "undefined" || !appState) return;
    if (!appState.settings || typeof appState.settings !== "object") appState.settings = {};
    if (!appState.payments || typeof appState.payments !== "object") appState.payments = {};
    if (!appState.verifiedSlips || typeof appState.verifiedSlips !== "object") appState.verifiedSlips = {};
    if (!Array.isArray(appState.pendingSlips)) appState.pendingSlips = [];
    if (!appState.wallets || typeof appState.wallets !== "object") appState.wallets = {};
    if (!Array.isArray(appState.walletTransfers)) appState.walletTransfers = [];
    if (!Array.isArray(appState.receipts)) appState.receipts = [];
    if (!Array.isArray(appState.calendarEvents)) appState.calendarEvents = [];
    if (!Array.isArray(appState.classLogbook)) appState.classLogbook = [];
    if (!Array.isArray(appState.smteInbox)) appState.smteInbox = [];
    if (!Array.isArray(appState.budgetScenarios)) appState.budgetScenarios = [];
    if (!appState.paymentChannels || typeof appState.paymentChannels !== "object") appState.paymentChannels = {};

    // Email Templates (sync both root & settings + localStorage fallback)
    if (!Array.isArray(appState.emailTemplates) || appState.emailTemplates.length === 0) {
      if (Array.isArray(appState.settings.emailTemplates) && appState.settings.emailTemplates.length > 0) {
        appState.emailTemplates = JSON.parse(JSON.stringify(appState.settings.emailTemplates));
      } else {
        let restored = null;
        try { restored = JSON.parse(localStorage.getItem(EMAIL_TPL_BACKUP_KEY) || "null"); } catch (e) {}
        appState.emailTemplates = Array.isArray(restored) && restored.length > 0
          ? restored
          : JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
      }
    }
    appState.settings.emailTemplates = appState.emailTemplates;

    // Ensure SMTE / Member Accounts stay synced with all students
    if (!Array.isArray(appState.smteAccounts)) appState.smteAccounts = [];
    const existingIds = new Set(appState.smteAccounts.map((a) => Number(a.studentId || a.id)));
    (appState.students || []).forEach((st, idx) => {
      const sid = Number(st.id || idx + 1);
      if (!existingIds.has(sid)) {
        appState.smteAccounts.push({
          id: sid,
          no: st.no || idx + 1,
          username: `smte${String(st.no || idx + 1).padStart(2, "0")}`,
          password: `SMTE${String(1000 + (st.no || idx + 1))}`,
          enabled: true,
          allowSelfEdit: true,
          studentId: sid,
          profileBio: "สมาชิกกองทุนห้องเรียน",
          profileColor: "#0f4c81",
          notifyEmail: true,
          lastLoginAt: ""
        });
      }
    });
    appState.smteAccounts.forEach((acc) => {
      if (acc.allowSelfEdit === undefined) acc.allowSelfEdit = true;
      if (!acc.profileColor) acc.profileColor = "#0f4c81";
      if (acc.notifyEmail === undefined) acc.notifyEmail = true;
    });

    if (!appState.voucherCounters || typeof appState.voucherCounters !== "object") {
      appState.voucherCounters = { year: new Date().getFullYear() + 543, rv: 0, pv: 0 };
    }

    // Profile Page Admin Configuration (Fully editable by Admin)
    const defaultProfileCfg = {
      orgHeader: "OFFICIAL MEMBER PROFILE • ระบบจัดการเงินห้องเรียน",
      subtitle: "ข้อมูลประจำตัวสมาชิก ประวัติการชำระเงิน และใบเสร็จรับเงินดิจิทัล",
      accentColor: "#0f4c81",
      showStudentCode: true,
      showNickname: true,
      showRoleAndBadge: true,
      showEmail: true,
      showNote: true,
      showBio: true,
      showWalletTab: true,
      showP2pTransfer: true,
      showReceiptsTab: true,
      showInboxTab: true,
      allowSelfEditGlobal: true,
      showQuickQrPay: true,
      customNotice: ""
    };
    appState.profileConfig = { ...defaultProfileCfg, ...(appState.profileConfig || {}) };

    // 3-Level Student Access Permissions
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

    // Master Feature Config (Admin toggleable)
    const defaultCfg = {
      smteLoginEnabled: true,
      smteBtnLabel: "🎓 เข้าสู่ระบบโปรไฟล์ส่วนตัว (SMTE / สมาชิก)",
      smteColor: "#0f4c81",
      calendarEnabled: true,
      calendarTabLabel: "📅 ปฏิทินการเงิน",
      logbookEnabled: true,
      logbookTabLabel: "📓 สมุดบันทึกห้อง",
      simulatorEnabled: true,
      simulatorTabLabel: "🧮 จำลองงบประมาณ",
      receiptTabEnabled: true,
      receiptTabLabel: "🧾 ใบเสร็จ & Wallet",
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
      hdCrispMode: true,
      emailRateDelayMs: 650,
      emailDailyQuota: 90
    };
    appState.featureConfig = { ...defaultCfg, ...(appState.featureConfig || {}) };

    // Keep version cleanly at V1.3.1
    if (appState.settings.verBadgeText && /1\.3\.0|1\.2\./.test(appState.settings.verBadgeText)) {
      appState.settings.verBadgeText = "Class Fund V1.3.1";
    }
    if (appState.settings.heroBadge && /1\.3\.0|1\.2\./.test(appState.settings.heroBadge)) {
      appState.settings.heroBadge = "CLASS FUND V1.3.1";
    }
    document.title = `${appState.settings.siteTitle || "ระบบจัดการเงินห้องเรียน"} - Class Fund V1.3.1`;
  }

  // ==================== 2. EXTENDED CLOUD SYNC (CHUNK-SAFE & RACE-PROOF) ====================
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
      safeShowToast("⚠️ ยังออฟไลน์อยู่ ไม่สามารถซิงค์คิวได้");
      return;
    }
    saveOfflineQueue([]);
    await syncFullStateNow(true);
  }

  function mergeRemoteExtendedFields(data) {
    if (!data || typeof data !== "object" || typeof appState === "undefined") return;
    if (data.wallets && typeof data.wallets === "object") appState.wallets = data.wallets;
    if (Array.isArray(data.walletTransfers)) appState.walletTransfers = data.walletTransfers;
    if (Array.isArray(data.receipts)) appState.receipts = data.receipts;
    if (Array.isArray(data.pendingSlips)) appState.pendingSlips = data.pendingSlips;
    if (Array.isArray(data.calendarEvents)) appState.calendarEvents = data.calendarEvents;
    if (Array.isArray(data.classLogbook)) appState.classLogbook = data.classLogbook;
    if (Array.isArray(data.smteAccounts) && data.smteAccounts.length) appState.smteAccounts = data.smteAccounts;
    if (Array.isArray(data.smteInbox)) appState.smteInbox = data.smteInbox;
    if (Array.isArray(data.budgetScenarios)) appState.budgetScenarios = data.budgetScenarios;
    if (data.paymentChannels && typeof data.paymentChannels === "object") appState.paymentChannels = data.paymentChannels;
    if (data.studentPermissions && typeof data.studentPermissions === "object") {
      appState.studentPermissions = { ...appState.studentPermissions, ...data.studentPermissions };
    }
    if (data.featureConfig && typeof data.featureConfig === "object") {
      appState.featureConfig = { ...appState.featureConfig, ...data.featureConfig };
    }
    if (data.profileConfig && typeof data.profileConfig === "object") {
      appState.profileConfig = { ...appState.profileConfig, ...data.profileConfig };
    }
    if (data.receiptTemplate && typeof data.receiptTemplate === "object") {
      appState.receiptTemplate = { ...appState.receiptTemplate, ...data.receiptTemplate };
    }
    if (data.fxConfig && typeof data.fxConfig === "object") {
      appState.fxConfig = { ...appState.fxConfig, ...data.fxConfig };
    }
    if (data.textOverrides && typeof data.textOverrides === "object") {
      appState.textOverrides = { ...appState.textOverrides, ...data.textOverrides };
    }
    if (data.urgentPopup && typeof data.urgentPopup === "object") {
      appState.urgentPopup = { ...appState.urgentPopup, ...data.urgentPopup };
    }
    if (data.voucherCounters && typeof data.voucherCounters === "object") {
      appState.voucherCounters = data.voucherCounters;
    }
    if (Array.isArray(data.emailTemplates) && data.emailTemplates.length) {
      appState.emailTemplates = data.emailTemplates;
      appState.settings.emailTemplates = data.emailTemplates;
      try { localStorage.setItem(EMAIL_TPL_BACKUP_KEY, JSON.stringify(data.emailTemplates)); } catch (e) {}
    } else if (data.settings && Array.isArray(data.settings.emailTemplates) && data.settings.emailTemplates.length) {
      appState.emailTemplates = data.settings.emailTemplates;
      try { localStorage.setItem(EMAIL_TPL_BACKUP_KEY, JSON.stringify(data.settings.emailTemplates)); } catch (e) {}
    }
  }

  function buildFullSyncPayload() {
    ensureV131CoreState();
    const lightPending = (appState.pendingSlips || []).slice(0, 120).map((ps) => ({
      ...ps,
      thumb: ps.thumb && ps.thumb.length > 26000 ? "" : (ps.thumb || "")
    }));
    return {
      action: "saveState",
      version: Number(appState.version || 0) + 1,
      lastModified: appState.lastModified || Date.now(),
      updatedByDevice: (window.CF_R1 && window.CF_R1.getDeviceId && window.CF_R1.getDeviceId()) || "v131",
      forceOverwrite: true,
      students: appState.students || [],
      parts: appState.parts || [],
      payments: appState.payments || {},
      verifiedSlips: appState.verifiedSlips || {},
      pendingSlips: lightPending,
      fireStreaks: appState.fireStreaks || {},
      issueReports: appState.issueReports || [],
      auditLogs: (appState.auditLogs || []).slice(0, 60),
      poll: appState.poll || {},
      transactions: appState.transactions || [],
      patchNotes: appState.patchNotes || [],
      settings: { ...(appState.settings || {}), emailTemplates: appState.emailTemplates },
      adminPass: appState.adminPass,
      wallets: appState.wallets || {},
      walletTransfers: (appState.walletTransfers || []).slice(0, 120),
      receipts: (appState.receipts || []).slice(0, 200),
      calendarEvents: appState.calendarEvents || [],
      classLogbook: appState.classLogbook || [],
      smteAccounts: appState.smteAccounts || [],
      smteInbox: (appState.smteInbox || []).slice(0, 200),
      budgetScenarios: appState.budgetScenarios || [],
      paymentChannels: appState.paymentChannels || {},
      studentPermissions: appState.studentPermissions || {},
      featureConfig: appState.featureConfig || {},
      profileConfig: appState.profileConfig || {},
      voucherCounters: appState.voucherCounters || {},
      emailTemplates: appState.emailTemplates || [],
      receiptTemplate: appState.receiptTemplate || {},
      fxConfig: appState.fxConfig || {},
      textOverrides: appState.textOverrides || {},
      urgentPopup: appState.urgentPopup || {}
    };
  }

  async function syncFullStateNow(notify = false) {
    ensureV131CoreState();
    const gasUrl = (appState.gasUrl || (typeof EMBEDDED_GAS_URL !== "undefined" ? EMBEDDED_GAS_URL : "") || "").trim();
    if (!gasUrl) return { ok: false, message: "ยังไม่ได้ตั้งค่าลิงก์ Google Apps Script" };

    holdAutoPull(10000);
    if (typeof setSyncStatus === "function") setSyncStatus("syncing", "กำลังซิงค์ข้อมูลขึ้นฐานข้อมูลกลาง...");

    try {
      const payload = buildFullSyncPayload();
      const bodyStr = JSON.stringify(payload);
      const res = await fetch(gasUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: bodyStr
      });
      const rawText = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(rawText); } catch (e) {}

      if (!res.ok) throw new Error("HTTP " + res.status);
      if (parsed && parsed.status === "error") throw new Error(parsed.message || "GAS Error");
      if (!parsed && (rawText.includes("Exception") || rawText.includes("<!DOCTYPE html>"))) {
        throw new Error("กรุณาอัปเดตและ Deploy Google Apps Script (Code.gs) เวอร์ชัน V1.3.1");
      }

      appState.version = (parsed && Number(parsed.version)) ? Number(parsed.version) : payload.version;
      appState.lastModified = payload.lastModified;
      try {
        const storageKey = typeof STORAGE_KEY !== "undefined" ? STORAGE_KEY : "cf_v131_state";
        const ser = JSON.stringify(appState);
        sessionStorage.setItem(storageKey, ser);
        localStorage.setItem(storageKey, ser);
      } catch (e) {}

      if (typeof setSyncStatus === "function") setSyncStatus("synced", "ระบบพร้อมใช้งาน");
      if (notify) safeShowToast("✅ ซิงค์ข้อมูลขึ้นฐานข้อมูลกลางเรียบร้อยแล้ว");
      return { ok: true, response: parsed };
    } catch (err) {
      if (typeof setSyncStatus === "function") setSyncStatus("error", "ซิงค์ไม่สำเร็จ");
      const q = getOfflineQueue();
      q.push({ ts: Date.now(), reason: err.message });
      saveOfflineQueue(q.slice(-10));
      if (notify) safeShowToast("⚠️ ซิงค์ไม่สำเร็จ: " + err.message);
      return { ok: false, message: err.message };
    }
  }

  function hookExtendedSync() {
    if (window._v131SyncHooked) return;
    window._v131SyncHooked = true;

    window.pushToGoogleSheets = async function (retryCount = 0, notifyOnSuccess = false) {
      const result = await syncFullStateNow(notifyOnSuccess);
      if (!result.ok && retryCount < 1) {
        setTimeout(() => syncFullStateNow(notifyOnSuccess), 1200);
      }
      return result;
    };

    window.pullFromGoogleSheets = async function (silent = false, isInitialLoad = false) {
      ensureV131CoreState();
      const gasUrl = (appState.gasUrl || (typeof EMBEDDED_GAS_URL !== "undefined" ? EMBEDDED_GAS_URL : "") || "").trim();
      if (!gasUrl) return;
      if (!isInitialLoad && silent && Date.now() < (window._v131SyncHoldUntil || 0)) return;
      if (!isInitialLoad && typeof isUserBusyEditing === "function" && isUserBusyEditing()) {
        if (!silent) safeShowToast("ℹ️ กรุณาปิดหน้าต่างแก้ไขก่อนดึงข้อมูลล่าสุด");
        return;
      }
      if (navigator.onLine === false) {
        if (!silent && typeof setSyncStatus === "function") setSyncStatus("error", "ออฟไลน์");
        return;
      }

      if (!silent && typeof setSyncStatus === "function") setSyncStatus("syncing", "กำลังตรวจสอบข้อมูลล่าสุด...");
      try {
        const sep = gasUrl.includes("?") ? "&" : "?";
        const res = await fetch(`${gasUrl}${sep}t=${Date.now()}`, { redirect: "follow", cache: "no-store" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const rawText = await res.text();
        if (!rawText || rawText.trim().startsWith("<")) throw new Error("GAS returned HTML");
        const data = JSON.parse(rawText);

        if (data && Array.isArray(data.students) && data.students.length > 0) {
          const remoteTs = Number(data.lastModified || 0);
          const localTs = Number(appState.lastModified || 0);
          if (!isInitialLoad && localTs > 0 && remoteTs > 0 && remoteTs < localTs) {
            if (typeof setSyncStatus === "function") setSyncStatus("synced", "ระบบพร้อมใช้งาน");
            return;
          }

          appState.lastModified = Math.max(remoteTs, localTs);
          if (Number(data.version)) appState.version = Number(data.version);
          appState.students = data.students;
          if (Array.isArray(data.parts) && data.parts.length) appState.parts = data.parts;
          appState.payments = data.payments || {};
          appState.verifiedSlips = data.verifiedSlips || {};
          appState.issueReports = data.issueReports || [];
          appState.auditLogs = data.auditLogs || [];
          if (data.poll) appState.poll = data.poll;
          if (Array.isArray(data.transactions)) appState.transactions = data.transactions;
          if (Array.isArray(data.patchNotes)) appState.patchNotes = data.patchNotes;
          if (data.settings) appState.settings = { ...appState.settings, ...data.settings };
          if (data.adminPass) appState.adminPass = data.adminPass;
          mergeRemoteExtendedFields(data);

          if (typeof sanitizeAppState === "function") sanitizeAppState();
          ensureV131CoreState();
          try {
            const storageKey = typeof STORAGE_KEY !== "undefined" ? STORAGE_KEY : "cf_v131_state";
            const ser = JSON.stringify(appState);
            sessionStorage.setItem(storageKey, ser);
            localStorage.setItem(storageKey, ser);
          } catch (e) {}

          if (typeof applyAllSettings === "function") applyAllSettings();
          safeRenderAll();
          if (window.V131UI && typeof window.V131UI.refreshAll === "function") window.V131UI.refreshAll();
        }
        if (typeof setSyncStatus === "function") setSyncStatus("synced", "ระบบพร้อมใช้งาน");
        if (!silent) safeShowToast("✅ อัปเดตข้อมูลล่าสุดจากฐานข้อมูลกลางแล้ว");
      } catch (err) {
        if (!silent) {
          if (typeof setSyncStatus === "function") setSyncStatus("error", "ระบบขัดข้อง");
          safeShowToast("🚨 ดึงข้อมูลไม่สำเร็จ: " + err.message);
        }
      }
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
            if (getPaymentChannel(key) === "bank") bankIn += paid;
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

  // ==================== 4. WALLET & P2P TRANSFER ====================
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
    if (!fromId || !toId || fromId === toId) return { ok: false, message: "กรุณาเลือกผู้รับที่แตกต่างจากผู้โอน" };
    if (amt <= 0) return { ok: false, message: "กรุณาระบุจำนวนเงินมากกว่า 0 บาท" };
    const avail = getStudentWallet(fromId);
    if (amt > avail) return { ok: false, message: `ยอดเครดิตใน Wallet ไม่พอ (คงเหลือ ${avail.toLocaleString()} ฿)` };

    const fromSt = (appState.students || []).find((s) => Number(s.id) === fromId);
    const toSt = (appState.students || []).find((s) => Number(s.id) === toId);
    if (!fromSt || !toSt) return { ok: false, message: "ไม่พบข้อมูลนักเรียน" };

    addStudentWallet(fromId, -amt);
    let remaining = amt;
    const settledItems = [];

    if (autoSettleArrears && typeof getStudentArrearsList === "function") {
      const arrears = getStudentArrearsList(toId, "all", "due");
      for (const item of arrears) {
        if (remaining <= 0) break;
        const payNow = Math.min(remaining, item.amount);
        appState.payments[item.key] = item.paid + payNow;
        setPaymentChannel(item.key, "bank");
        remaining = Math.round((remaining - payNow) * 100) / 100;
        settledItems.push(`${item.partTitle.split(":")[0]} (${item.label}: +${payNow}฿)`);
      }
    }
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
    if (appState.walletTransfers.length > 150) appState.walletTransfers = appState.walletTransfers.slice(0, 150);

    issueStudentReceipt({
      studentId: toId,
      studentName: toSt.name,
      amount: amt,
      channel: "bank",
      bank: `โอนเครดิต Wallet จาก ${fromSt.name}`,
      settled: record.settled,
      refCode: record.id.toUpperCase()
    });

    safeAddAuditLog("WALLET", `${fromSt.name} โอนเครดิต ${amt}฿ ช่วยจ่ายให้ ${toSt.name}`);
    holdAutoPull(9000);
    safeSaveData(true);
    return { ok: true, record };
  }

  // ==================== 5. UNIFIED SMART SLIP SCAN, APPROVAL, DEDUCTION & AUTO-RECEIPT ====================
  function inspectSlipFileMetadataAndQuality(file, img) {
    return new Promise((resolve) => {
      const warnings = [];
      let riskScore = 0;
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      const ratio = h > 0 ? w / h : 0;

      if (w < 300 || h < 400) {
        warnings.push(`ความละเอียดภาพต่ำ (${w}×${h}px)`);
        riskScore += 25;
      }
      if (ratio > 1.1 || ratio < 0.28) {
        warnings.push(`สัดส่วนภาพไม่ใช่สลิปแนวตั้งมาตรฐาน (${ratio.toFixed(2)})`);
        riskScore += 30;
      }

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const bytes = new Uint8Array(reader.result.slice(0, 65536));
          let ascii = "";
          for (let i = 0; i < bytes.length; i++) {
            const c = bytes[i];
            if (c >= 32 && c <= 126) ascii += String.fromCharCode(c);
          }
          const editors = ["Photoshop", "Adobe", "Canva", "PicsArt", "GIMP", "Snapseed", "Meitu", "Photopea"];
          const found = editors.find((ed) => ascii.toLowerCase().includes(ed.toLowerCase()));
          if (found) {
            warnings.push(`พบข้อมูลโปรแกรมตกแต่งภาพในไฟล์ (${found})`);
            riskScore += 55;
          }
        } catch (e) {}
        resolve({
          width: w, height: h, riskScore,
          level: riskScore >= 50 ? "high" : (riskScore >= 25 ? "medium" : "low"),
          warnings
        });
      };
      reader.onerror = () => resolve({ width: w, height: h, riskScore, level: "low", warnings });
      reader.readAsArrayBuffer(file);
    });
  }

  function matchStudentNameInOcr(student, ocrText) {
    if (!student || !ocrText) return { matched: false, score: 0, matchedTokens: [] };
    const clean = (s) => String(s || "")
      .replace(/^(ด\.ช\.|ด\.ญ\.|นาย|นางสาว|น\.ส\.|นาง|เด็กชาย|เด็กหญิง)\s*/g, "")
      .replace(/[^ก-๙a-zA-Z0-9\s]/g, " ")
      .toLowerCase().trim();
    const textClean = clean(ocrText);
    const tokens = clean(student.name).split(/\s+/).filter((t) => t.length >= 2);
    if (student.nickname && student.nickname.length >= 2) tokens.push(clean(student.nickname));
    const matchedTokens = tokens.filter((tok) => textClean.includes(tok));
    return {
      matched: matchedTokens.length >= 1,
      score: tokens.length ? Math.round((matchedTokens.length / tokens.length) * 100) : 0,
      matchedTokens
    };
  }

  function checkSlipTimestampProximity(ocrText, maxMinutesDiff = 120) {
    if (!ocrText) return { found: false, withinWindow: false, label: "อ่านเวลาจากสลิปไม่ได้" };
    const m = ocrText.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (!m) return { found: false, withinWindow: false, label: "ไม่พบเวลาโอนบนสลิป" };
    const hh = Number(m[1]), mm = Number(m[2]);
    const now = new Date();
    const slipDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
    let diff = Math.abs(Math.round((now.getTime() - slipDate.getTime()) / 60000));
    if (diff > 720) diff = 1440 - diff;
    const within = diff <= Number(maxMinutesDiff || 120);
    return {
      found: true,
      withinWindow: within,
      label: `เวลาสลิป ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} น. (ห่าง ${diff} นาที)`
    };
  }

  function resolveTargetToPaymentDeduct(slip, studentId, amountToApply) {
    let remaining = Math.round((Number(amountToApply) || 0) * 100) / 100;
    const settledSummary = [];
    const appliedKeys = [];
    const rawTarget = String(slip.selectedTarget || slip.target || "ALL_ARREARS").trim();

    const applyToPartSession = (part, sIdx) => {
      if (!part || !sIdx || remaining <= 0) return;
      const req = typeof getSessionRequiredAmount === "function"
        ? Number(getSessionRequiredAmount(part, sIdx)) || Number(part.amountPerSession) || 20
        : (Number(part.amountPerSession) || 20);
      const paid = typeof getPaymentPaidAmount === "function"
        ? Number(getPaymentPaidAmount(part, studentId, sIdx)) || 0
        : (Number(appState.payments[`${part.id}_${studentId}_${sIdx}`]) || 0);
      const need = Math.max(0, req - paid);
      if (need <= 0 && rawTarget === "ALL_ARREARS") return;
      const payNow = need > 0 ? Math.min(remaining, need) : remaining;
      if (payNow <= 0) return;
      const k = `${part.id}_${studentId}_${sIdx}`;
      appState.payments[k] = Math.round((paid + payNow) * 100) / 100;
      setPaymentChannel(k, "bank");
      appliedKeys.push({ key: k, added: payNow });
      remaining = Math.round((remaining - payNow) * 100) / 100;
      const lbl = typeof getSessionLabel === "function" ? getSessionLabel(part, sIdx) : `ครั้งที่ ${sIdx}`;
      settledSummary.push(`${(part.title || "หมวด " + part.id).split(":")[0]} (${lbl}: +${payNow}฿)`);
    };

    if (rawTarget && rawTarget !== "ALL_ARREARS" && rawTarget.includes("_")) {
      const segs = rawTarget.split("_").map(Number).filter((n) => !Number.isNaN(n));
      let pId = null, sIdx = null;
      if (segs.length === 2) { pId = segs[0]; sIdx = segs[1]; }
      else if (segs.length === 3) { pId = segs[0]; sIdx = segs[2]; }
      const part = (appState.parts || []).find((p) => Number(p.id) === Number(pId));
      if (part && sIdx) applyToPartSession(part, sIdx);
    }

    if (remaining > 0 && typeof getStudentArrearsList === "function") {
      const dueList = getStudentArrearsList(studentId, "all", "due");
      for (const item of dueList) {
        if (remaining <= 0) break;
        const payNow = Math.min(remaining, Number(item.amount) || 0);
        if (payNow <= 0) continue;
        appState.payments[item.key] = Math.round(((Number(item.paid) || 0) + payNow) * 100) / 100;
        setPaymentChannel(item.key, "bank");
        appliedKeys.push({ key: item.key, added: payNow });
        remaining = Math.round((remaining - payNow) * 100) / 100;
        settledSummary.push(`${(item.partTitle || "").split(":")[0]} (${item.label}: +${payNow}฿)`);
      }
    }

    if (remaining > 0) {
      const activePart = (typeof getActivePart === "function" ? getActivePart() : (appState.parts || [])[0]);
      if (activePart) {
        const cnt = Number(activePart.sessions) || 1;
        for (let i = 1; i <= cnt && remaining > 0; i++) {
          const req = typeof getSessionRequiredAmount === "function"
            ? Number(getSessionRequiredAmount(activePart, i)) || 0
            : (Number(activePart.amountPerSession) || 20);
          const paid = typeof getPaymentPaidAmount === "function"
            ? Number(getPaymentPaidAmount(activePart, studentId, i)) || 0
            : 0;
          if (req > paid) applyToPartSession(activePart, i);
        }
      }
    }

    if (remaining > 0 && appState.featureConfig.walletEnabled) {
      addStudentWallet(studentId, remaining);
      settledSummary.push(`เงินทอนเข้า Wallet +${remaining}฿`);
      remaining = 0;
    }

    return { settledSummary, appliedKeys, remaining };
  }

  function applyApprovedSlipToPayments(slip, overrideAmount = null) {
    ensureV131CoreState();
    const studentId = Number(slip.studentId);
    const student = (appState.students || []).find((s) => Number(s.id) === studentId);
    const studentName = slip.studentName || (student ? student.name : `รหัส #${studentId}`);
    const finalAmount = Math.max(
      0,
      Number(overrideAmount !== null ? overrideAmount : (slip.approvedAmount ?? slip.detectedAmount ?? slip.amount ?? slip.expectedAmount)) || 0
    );

    let settledText = slip.settledText || "";
    if (!slip.paymentsApplied && finalAmount > 0) {
      const res = resolveTargetToPaymentDeduct(slip, studentId, finalAmount);
      settledText = res.settledSummary.join(", ") || `ชำระเงินห้อง ${finalAmount.toLocaleString()}฿`;
      slip.paymentsApplied = true;
      slip.appliedPaymentKeys = res.appliedKeys;
      slip.approvedAmount = finalAmount;
      slip.settledText = settledText;
    }

    const qrKey = slip.qrHash || slip.refCode || slip.id || ("slip_" + Date.now());
    appState.verifiedSlips[qrKey] = {
      studentId,
      studentName,
      amount: finalAmount,
      bank: slip.bank || "โอนผ่านธนาคาร",
      channel: "bank",
      settled: settledText || `ชำระเงินห้อง ${finalAmount.toLocaleString()}฿`,
      date: new Date().toISOString()
    };

    let receipt = (appState.receipts || []).find((r) => r.slipId === slip.id || (slip.receiptId && r.id === slip.receiptId));
    if (!receipt) {
      receipt = issueStudentReceipt({
        slipId: slip.id,
        studentId,
        studentName,
        amount: finalAmount,
        channel: "bank",
        bank: slip.bank || "โอนผ่านธนาคาร",
        settled: settledText || `ชำระเงินห้อง ${finalAmount.toLocaleString()}฿`,
        refCode: String(qrKey).slice(0, 16).toUpperCase()
      });
    }
    slip.receiptId = receipt.id;
    slip.receiptNo = receipt.receiptNo;

    pushInboxMessage({
      toStudentId: studentId,
      subject: `✅ อนุมัติสลิปยอด ${finalAmount.toLocaleString()} บาทเรียบร้อยแล้ว (${receipt.receiptNo})`,
      body:
        `รายการที่ตัดยอด: ${settledText}\n` +
        `ช่องทางการชำระ: โอนผ่านธนาคาร (${slip.bank || "PromptPay"})\n` +
        `เลขที่ใบเสร็จรับเงิน: ${receipt.receiptNo}\n` +
        `สามารถเปิดดูและดาวน์โหลดใบเสร็จรับเงินดิจิทัลได้ในหน้าโปรไฟล์ส่วนตัว หรือแท็บ "ใบเสร็จ & Wallet"`,
      fromAdmin: true,
      syncedEmail: false,
      category: "receipt"
    });

    safeAddAuditLog("SLIP", `อนุมัติสลิป ${studentName} ${finalAmount}฿ ตัดยอด+ออกใบเสร็จ ${receipt.receiptNo}`);
    return receipt;
  }

  function decidePendingSlip(slipId, decision, adminNote = "", overrideAmount = null) {
    ensureV131CoreState();
    if (!safeIsAdmin()) {
      safeShowToast("🔒 เฉพาะผู้ดูแลระบบเท่านั้น");
      return null;
    }
    const slip = (appState.pendingSlips || []).find((p) => String(p.id) === String(slipId));
    if (!slip) {
      safeShowToast("❌ ไม่พบรายการสลิปในคิว");
      return null;
    }

    slip.status = decision;
    slip.adminNote = adminNote || "";
    slip.decidedAt = new Date().toISOString();
    let receipt = null;

    if (decision === "approved") {
      receipt = applyApprovedSlipToPayments(slip, overrideAmount);
      safePlaySound("success");
      safeShowToast(`✅ อนุมัติสลิป ${slip.studentName} ตัดยอด + ออกใบเสร็จ ${receipt.receiptNo} และซิงค์เรียบร้อย!`);
    } else if (decision === "rejected") {
      pushInboxMessage({
        toStudentId: slip.studentId,
        subject: `❌ สลิปยอด ${Number(slip.detectedAmount || slip.amount || 0).toLocaleString()} บาท ไม่ผ่านการตรวจสอบ`,
        body: `เหตุผลจากผู้ดูแลระบบ: ${adminNote || "ข้อมูลไม่ครบถ้วน กรุณาตรวจสอบและส่งสลิปใหม่อีกครั้ง"}`,
        fromAdmin: true,
        syncedEmail: false,
        category: "alert"
      });
      safeShowToast(`❌ ปฏิเสธสลิปของ ${slip.studentName} เรียบร้อย`);
    } else if (decision === "hold") {
      safeShowToast(`⏸️ พักการตรวจสอบสลิปของ ${slip.studentName} ไว้ชั่วคราว`);
    }

    holdAutoPull(10000);
    safeSaveData(false);
    safeRenderAll();
    if (window.V131UI && typeof window.V131UI.refreshAll === "function") window.V131UI.refreshAll();
    syncFullStateNow(false);
    return receipt;
  }

  function reconcileApprovedSlips() {
    ensureV131CoreState();
    if (!safeIsAdmin()) return { fixedCount: 0 };
    let fixedCount = 0;
    (appState.pendingSlips || []).forEach((slip) => {
      if (slip.status === "approved") {
        const hasReceipt = (appState.receipts || []).some((r) => r.slipId === slip.id || (slip.receiptId && r.id === slip.receiptId));
        if (!slip.paymentsApplied || !hasReceipt) {
          applyApprovedSlipToPayments(slip);
          fixedCount++;
        }
      }
    });
    if (fixedCount > 0) {
      holdAutoPull(10000);
      safeSaveData(false);
      syncFullStateNow(true);
      safeRenderAll();
      if (window.V131UI && typeof window.V131UI.refreshAll === "function") window.V131UI.refreshAll();
      safeShowToast(`🛠️ ซ่อมแซมตัดยอดและออกใบเสร็จย้อนหลังสำเร็จ ${fixedCount} รายการ!`);
    } else {
      safeShowToast("✅ สลิปที่อนุมัติทั้งหมดถูกตัดยอดและมีใบเสร็จครบถ้วนแล้ว");
    }
    return { fixedCount };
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
      holdAutoPull(10000);
      safeSaveData(false);
      syncFullStateNow(false);
      safePlaySound("success");
      const statusEl = document.getElementById("slip-verify-status");
      if (statusEl) {
        statusEl.innerHTML = `
          <div class="v130-diag-box v130-diag-ok">
            ✅ <strong>อนุมัติ ตัดยอด และออกใบเสร็จเรียบร้อยแล้ว!</strong><br>
            เลขที่ใบเสร็จ: <strong>${rc.receiptNo}</strong>
            <div style="margin-top:8px;">
              <button type="button" class="btn btn-sm" onclick="window.V131Core.downloadEReceiptPng('${rc.id}')">🖼️ บันทึกใบเสร็จรับเงินดิจิทัล (PNG)</button>
            </div>
          </div>`;
      }
    } else {
      slip.status = "pending";
      appState.pendingSlips.unshift(slip);
      safeAddAuditLog("SLIP", `ส่งสลิปรอตรวจสอบ: ${slip.studentName} (${slip.detectedAmount}฿)`);
      holdAutoPull(10000);
      safeSaveData(false);
      syncFullStateNow(false);
      safePlaySound("success");
      const statusEl = document.getElementById("slip-verify-status");
      if (statusEl) {
        statusEl.innerHTML = `<div class="v130-diag-box v130-diag-ok">📤 <strong>ส่งสลิปเข้าคิวตรวจสอบเรียบร้อยแล้ว!</strong><br>เมื่อแอดมินกดอนุมัติ ระบบจะติ๊กตัดยอดในตาราง ออกใบเสร็จดิจิทัล และซิงค์ทุกเครื่องอัตโนมัติ</div>`;
      }
    }
    if (window.V131UI && typeof window.V131UI.refreshAll === "function") window.V131UI.refreshAll();
  }

  function hookSmartSlipVerification() {
    if (window._v131SlipHooked) return;
    window._v131SlipHooked = true;

    window.approvePendingSlip = (id) => decidePendingSlip(id, "approved");
    window.approvePendingSlipByAdmin = (id) => decidePendingSlip(id, "approved");
    window.rejectPendingSlip = (id, note) => decidePendingSlip(id, "rejected", note || "");
    window.holdPendingSlip = (id, note) => decidePendingSlip(id, "hold", note || "");

    window.processSlipFile = async function (file) {
      ensureV131CoreState();
      const statusEl = document.getElementById("slip-verify-status");
      const thumbEl = document.getElementById("slip-preview-thumb");
      const studentId = Number(document.getElementById("qr-student-select")?.value || 0);
      const selectedTarget = document.getElementById("qr-session-select")?.value || "ALL_ARREARS";
      const expectedAmount = Number(document.getElementById("qr-pay-amount")?.value) || 0;
      const student = (appState.students || []).find((s) => Number(s.id) === studentId);
      const cfg = appState.featureConfig;

      if (!student || !statusEl) return;
      statusEl.innerHTML = `<span style="color:#0284c7;">⏳ กำลังตรวจสอบสลิป V1.3.1 (QR + OCR + ตรวจความถูกต้องของไฟล์)...</span>`;

      const reader = new FileReader();
      reader.onload = async function (e) {
        const img = new Image();
        img.onload = async function () {
          let tw = img.width, th = img.height;
          if (tw > 320 || th > 320) {
            if (tw > th) { th = Math.round((th * 320) / tw); tw = 320; }
            else { tw = Math.round((tw * 320) / th); th = 320; }
          }
          const tCanvas = document.createElement("canvas");
          tCanvas.width = tw; tCanvas.height = th;
          tCanvas.getContext("2d").drawImage(img, 0, 0, tw, th);
          const crispThumbUrl = tCanvas.toDataURL("image/jpeg", 0.72);
          if (thumbEl) {
            thumbEl.style.display = "block";
            thumbEl.innerHTML = `<img src="${crispThumbUrl}" style="max-height:150px; border-radius:12px; border:2px solid #10b981;">`;
          }

          const fraudReport = cfg.slipFraudCheckEnabled
            ? await inspectSlipFileMetadataAndQuality(file, img)
            : { level: "low", riskScore: 0, warnings: [] };

          try { if (typeof loadScriptLazy === "function") await loadScriptLazy("https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js"); } catch (err) {}
          let qrData = "";
          if (typeof jsQR !== "undefined" && typeof scanQrMultiPass === "function") {
            qrData = scanQrMultiPass(img, jsQR) || "";
          }
          if (!qrData || qrData.length < 12) {
            safePlaySound("error");
            statusEl.innerHTML = `<div class="v130-diag-box v130-diag-err">❌ <strong>ไม่พบ QR Code บนสลิป</strong><br>กรุณาอัปโหลดรูปสลิปเต็มใบจากแอปธนาคารโดยไม่ครอปส่วน QR Code ออก</div>`;
            return;
          }
          if (appState.verifiedSlips && appState.verifiedSlips[qrData]) {
            const prev = appState.verifiedSlips[qrData];
            safePlaySound("error");
            statusEl.innerHTML = `<div class="v130-diag-box v130-diag-err">🚫 <strong>สลิปซ้ำ!</strong> สลิปนี้เคยถูกอนุมัติแล้วโดย ${prev.studentName} (${Number(prev.amount || 0).toLocaleString()} ฿)</div>`;
            return;
          }
          const dupPending = (appState.pendingSlips || []).find((p) => p.qrHash === qrData && p.status !== "rejected");
          if (dupPending) {
            safePlaySound("error");
            statusEl.innerHTML = `<div class="v130-diag-box v130-diag-warn">⏳ สลิปนี้อยู่ในคิวรอตรวจสอบแล้ว (${dupPending.studentName})</div>`;
            return;
          }

          let detectedAmount = expectedAmount;
          let rawOcrText = "";
          try {
            if (typeof loadScriptLazy === "function") await loadScriptLazy("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js");
            if (typeof Tesseract !== "undefined") {
              statusEl.innerHTML = `<span style="color:#0284c7;">🔍 กำลังอ่านชื่อผู้โอน ยอดเงิน และเวลาบนสลิป...</span>`;
              const oc = document.createElement("canvas");
              const ow = Math.min(img.width, 960);
              const oh = Math.round(img.height * (ow / img.width));
              oc.width = ow; oc.height = oh;
              oc.getContext("2d").drawImage(img, 0, 0, ow, oh);
              const res = await Tesseract.recognize(oc, "tha+eng");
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
          const amountOk = detectedAmount >= expectedAmount && expectedAmount > 0;

          const targetSel = document.getElementById("qr-session-select");
          const targetLabel = targetSel && targetSel.selectedOptions[0] ? targetSel.selectedOptions[0].textContent : selectedTarget;

          const userNote = (document.getElementById("cf-slip-user-note")?.value || "").trim();
          window._v131SlipDraft = {
            id: "ps_" + Date.now(),
            createdAt: new Date().toISOString(),
            studentId,
            studentName: student.name,
            selectedTarget,
            targetLabel,
            expectedAmount,
            detectedAmount,
            bank: bankName,
            qrHash: qrData,
            thumb: crispThumbUrl,
            nameCheck,
            timeCheck,
            fraudReport,
            status: "pending",
            channel: "bank",
            userNote,
            paymentsApplied: false
          };

          const canInstant = cfg.slipAutoApproveExact && amountOk && nameCheck.matched && timeCheck.withinWindow && fraudReport.level === "low";
          statusEl.innerHTML = `
            <div class="cf-ocr-confirm-card">
              <div style="font-weight:700; margin-bottom:6px;">📋 ผลตรวจสอบสลิป V1.3.1</div>
              <div style="font-size:0.82rem; margin-bottom:8px;">
                ผู้ชำระ: <strong>${student.name}</strong> • รายการ: <strong>${targetLabel}</strong><br>
                ธนาคาร: <strong>${bankName}</strong> • ยอดที่อ่านได้: <strong>${detectedAmount.toLocaleString()} ฿</strong>
              </div>
              <div style="margin-bottom:8px;">
                <span class="cf-check-pill ${amountOk ? "cf-check-ok" : "cf-check-warn"}">💰 ยอด ${detectedAmount.toLocaleString()} / ${expectedAmount.toLocaleString()} ฿</span>
                <span class="cf-check-pill ${nameCheck.matched ? "cf-check-ok" : "cf-check-warn"}">${nameCheck.matched ? "👤 ชื่อตรงผู้ชำระ" : "⚠️ ชื่อไม่ตรง/โอนจากบัญชีอื่น"}</span>
                <span class="cf-check-pill ${timeCheck.withinWindow ? "cf-check-ok" : "cf-check-warn"}">🕒 ${timeCheck.label}</span>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" onclick="window.V131Core.submitSlipDraft(${canInstant ? "true" : "false"})">
                  ${canInstant ? "✅ อนุมัติ ตัดยอด และออกใบเสร็จทันที" : "📤 ส่งเข้าคิวให้แอดมินตรวจสอบ & อนุมัติ"}
                </button>
                <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('slip-verify-status').innerHTML=''">ยกเลิก</button>
              </div>
            </div>`;
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    };
  }

  async function deletePendingSlipRecord(slipId) {
    ensureV131CoreState();
    if (!safeIsAdmin()) return;
    const ok = typeof showGlassConfirm === "function"
      ? await showGlassConfirm({ title: "ลบประวัติสลิปนี้", message: "ยืนยันลบรายการนี้ออกจากคิวตรวจสอบสลิป?", icon: "🗑️", danger: true })
      : confirm("ยืนยันลบรายการนี้?");
    if (!ok) return;
    appState.pendingSlips = (appState.pendingSlips || []).filter((p) => String(p.id) !== String(slipId));
    holdAutoPull(8000);
    safeSaveData(true);
    if (window.V131UI && typeof window.V131UI.refreshAll === "function") window.V131UI.refreshAll();
    safeShowToast("🗑️ ลบรายการเรียบร้อยแล้ว");
  }

  async function clearPendingSlipHistory() {
    ensureV131CoreState();
    if (!safeIsAdmin()) return;
    const ok = typeof showGlassConfirm === "function"
      ? await showGlassConfirm({ title: "ล้างประวัติที่ตรวจแล้ว", message: "ต้องการลบประวัติสลิปที่อนุมัติหรือปฏิเสธแล้วทั้งหมดใช่หรือไม่? (ใบเสร็จและยอดที่ตัดแล้วจะยังอยู่ครบ)", icon: "🗑️", danger: true })
      : confirm("ล้างประวัติที่ตรวจแล้วทั้งหมด?");
    if (!ok) return;
    appState.pendingSlips = (appState.pendingSlips || []).filter((p) => p.status === "pending" || p.status === "hold");
    holdAutoPull(8000);
    safeSaveData(true);
    if (window.V131UI && typeof window.V131UI.refreshAll === "function") window.V131UI.refreshAll();
    safeShowToast("🗑️ ล้างประวัติคิวที่เสร็จสิ้นแล้วเรียบร้อย");
  }

  // ==================== 6. DIGITAL E-RECEIPT GENERATOR ====================
  function issueStudentReceipt({ slipId = "", studentId, studentName, amount, channel = "bank", bank = "", settled = "", refCode = "" }) {
    ensureV131CoreState();
    const beYear = new Date().getFullYear() + 543;
    if (appState.voucherCounters.year !== beYear) appState.voucherCounters = { year: beYear, rv: 0, pv: 0 };
    appState.voucherCounters.rv = (Number(appState.voucherCounters.rv) || 0) + 1;
    const seq = String(appState.voucherCounters.rv).padStart(4, "0");
    const receiptNo = `RC-${beYear}-${seq}`;

    const rc = {
      id: "rc_" + Date.now() + "_" + seq,
      slipId: slipId || "",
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
    if (!rc) {
      safeShowToast("❌ ไม่พบข้อมูลใบเสร็จ");
      return;
    }
    const c = document.createElement("canvas");
    c.width = 900; c.height = 620;
    const ctx = c.getContext("2d");

    const bgGrad = ctx.createLinearGradient(0, 0, 900, 620);
    bgGrad.addColorStop(0, "#ffffff");
    bgGrad.addColorStop(1, "#f0f9ff");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 900, 620);

    const headGrad = ctx.createLinearGradient(0, 0, 900, 0);
    headGrad.addColorStop(0, "#0f4c81");
    headGrad.addColorStop(1, "#059669");
    ctx.fillStyle = headGrad;
    ctx.fillRect(0, 0, 900, 118);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px Prompt, Sarabun, sans-serif";
    ctx.fillText("ใบเสร็จรับเงินดิจิทัล (OFFICIAL E-RECEIPT)", 42, 54);
    ctx.font = "17px Prompt, Sarabun, sans-serif";
    ctx.fillText((appState.settings && appState.settings.siteTitle) || "ระบบจัดการเงินห้องเรียน", 42, 88);

    ctx.textAlign = "right";
    ctx.font = "bold 22px monospace";
    ctx.fillText(rc.receiptNo, 858, 54);
    ctx.font = "15px Prompt, sans-serif";
    const dtStr = new Date(rc.date).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
    ctx.fillText(`วันที่ออกใบเสร็จ: ${dtStr}`, 858, 86);
    ctx.textAlign = "left";

    ctx.strokeStyle = "#0f4c81";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 864, 584);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 22px Prompt, Sarabun, sans-serif";
    ctx.fillText(`ได้รับเงินจาก: ${rc.studentName}`, 46, 178);
    ctx.font = "17px Prompt, Sarabun, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText(`ช่องทางการชำระ: ${rc.channel === "bank" ? "โอนผ่านธนาคาร (Bank)" : "เงินสด (Cash)"} — ${rc.bank}`, 46, 216);
    ctx.fillText(`รหัสอ้างอิง: ${rc.refCode}`, 46, 248);

    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(46, 276, 808, 122);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 276, 808, 122);

    ctx.fillStyle = "#475569";
    ctx.font = "bold 16px Prompt, sans-serif";
    ctx.fillText("รายละเอียดรายการที่ชำระ:", 64, 306);
    ctx.fillStyle = "#0f172a";
    ctx.font = "17px Prompt, Sarabun, sans-serif";
    const txt = String(rc.settled || "ชำระค่าเงินกองทุนห้องเรียน");
    ctx.fillText(txt.slice(0, 68), 64, 338);
    if (txt.length > 68) ctx.fillText(txt.slice(68, 136), 64, 368);

    ctx.fillStyle = "#059669";
    ctx.font = "bold 34px Prompt, sans-serif";
    ctx.fillText(`ยอดชำระสุทธิ: ${Number(rc.amount).toLocaleString()} บาท`, 46, 460);

    ctx.strokeStyle = "#64748b";
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(46, 534); ctx.lineTo(360, 534); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#0f172a";
    ctx.font = "italic 23px Charm, Prompt, serif";
    ctx.fillText(rc.signerName || "เหรัญญิกประจำห้อง", 88, 522);
    ctx.font = "15px Prompt, sans-serif";
    ctx.fillStyle = "#475569";
    ctx.fillText(`ผู้รับเงิน / เหรัญญิก (${rc.signerName || "ผู้ดูแลระบบ"})`, 46, 560);

    ctx.save();
    ctx.translate(740, 495);
    ctx.rotate(-0.2);
    ctx.strokeStyle = "#059669";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 66, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
    ctx.fill();
    ctx.fillStyle = "#047857";
    ctx.textAlign = "center";
    ctx.font = "bold 15px Prompt, sans-serif";
    const lines = String(rc.stampText || "ชำระเงินแล้ว\nกองทุนห้องเรียน").split("\n");
    ctx.fillText(lines[0] || "ชำระเงินแล้ว", 0, -6);
    ctx.font = "bold 12px Prompt, sans-serif";
    ctx.fillText(lines[1] || "กองทุนห้องเรียน", 0, 14);
    ctx.font = "11px monospace";
    ctx.fillText("VERIFIED V1.3.1", 0, 32);
    ctx.restore();

    const a = document.createElement("a");
    a.download = `E-Receipt-${rc.receiptNo}-${rc.studentName}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    safeShowToast(`🖼️ ดาวน์โหลดใบเสร็จ ${rc.receiptNo} เรียบร้อย!`);
  }

  // ==================== 7. FIXED EMAIL ENGINE + TEMPLATE MANAGER + INBOX SYNC ====================
  function pushInboxMessage({ toStudentId, subject, body, fromAdmin = true, syncedEmail = false, category = "general" }) {
    ensureV131CoreState();
    const st = (appState.students || []).find((s) => Number(s.id) === Number(toStudentId));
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
    if (appState.smteInbox.length > 300) appState.smteInbox = appState.smteInbox.slice(0, 300);
    return msg;
  }

  function compileTemplateForStudent(templateStr, st) {
    let totalPaid = 0;
    (appState.parts || []).forEach((part) => {
      const cnt = Number(part.sessions) || 1;
      for (let i = 1; i <= cnt; i++) {
        totalPaid += typeof getPaymentPaidAmount === "function" ? getPaymentPaidAmount(part, st.id, i) : 0;
      }
    });
    const arrearsList = typeof getStudentArrearsList === "function" ? getStudentArrearsList(st.id, "all", "due") : [];
    const totalArrears = arrearsList.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const arrearsDetail = arrearsList.length
      ? arrearsList.map((x) => `${x.partTitle.split(":")[0]} ${x.label} (${x.amount}฿)`).join(", ")
      : "ไม่มีรายการค้างชำระ";

    return String(templateStr || "")
      .replace(/\{name\}/g, st.name || "")
      .replace(/\{nickname\}/g, st.nickname || "-")
      .replace(/\{no\}/g, String(st.no || ""))
      .replace(/\{code\}/g, st.studentCode || "-")
      .replace(/\{paid\}/g, totalPaid.toLocaleString())
      .replace(/\{arrears\}/g, totalArrears.toLocaleString())
      .replace(/\{arrears_detail\}/g, arrearsDetail)
      .replace(/\{wallet\}/g, getStudentWallet(st.id).toLocaleString());
  }

  function getEmailTemplates() {
    ensureV131CoreState();
    return appState.emailTemplates || [];
  }

  function saveEmailTemplate(name, subject, body, existingId = "") {
    ensureV131CoreState();
    const cleanName = String(name || "").trim();
    const cleanSubj = String(subject || "").trim();
    const cleanBody = String(body || "").trim();
    if (!cleanName) return { ok: false, message: "กรุณาระบุชื่อเทมเพลต" };
    if (!cleanSubj || !cleanBody) return { ok: false, message: "กรุณากรอกหัวข้อและเนื้อหาอีเมลก่อนบันทึกเทมเพลต" };

    let tpl = existingId
      ? appState.emailTemplates.find((t) => t.id === existingId)
      : appState.emailTemplates.find((t) => t.name === cleanName);

    if (tpl) {
      tpl.name = cleanName;
      tpl.subject = cleanSubj;
      tpl.body = cleanBody;
      tpl.updatedAt = new Date().toISOString();
    } else {
      tpl = {
        id: "tpl_" + Date.now(),
        name: cleanName,
        subject: cleanSubj,
        body: cleanBody,
        updatedAt: new Date().toISOString()
      };
      appState.emailTemplates.unshift(tpl);
    }

    appState.settings.emailTemplates = appState.emailTemplates;
    try { localStorage.setItem(EMAIL_TPL_BACKUP_KEY, JSON.stringify(appState.emailTemplates)); } catch (e) {}
    holdAutoPull(9000);
    safeSaveData(false);
    syncFullStateNow(false);
    return { ok: true, template: tpl };
  }

  function deleteEmailTemplate(tplId) {
    ensureV131CoreState();
    if (!tplId) return { ok: false, message: "กรุณาเลือกเทมเพลตที่ต้องการลบ" };
    appState.emailTemplates = (appState.emailTemplates || []).filter((t) => t.id !== tplId);
    appState.settings.emailTemplates = appState.emailTemplates;
    try { localStorage.setItem(EMAIL_TPL_BACKUP_KEY, JSON.stringify(appState.emailTemplates)); } catch (e) {}
    holdAutoPull(9000);
    safeSaveData(false);
    syncFullStateNow(false);
    return { ok: true };
  }

  async function checkGasEmailHealth() {
    const gasUrl = (appState.gasUrl || (typeof EMBEDDED_GAS_URL !== "undefined" ? EMBEDDED_GAS_URL : "") || "").trim();
    if (!gasUrl) return { ok: false, message: "ไม่พบลิงก์ Google Apps Script" };
    try {
      const res = await fetch(gasUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "checkEmailQuota" })
      });
      const txt = await res.text();
      const data = JSON.parse(txt);
      if (data && data.status === "ok") {
        return { ok: true, remainingQuota: data.remainingQuota, version: data.scriptVersion || "V1.3.1" };
      }
      return { ok: false, message: (data && data.message) || "Apps Script ยังไม่ได้อัปเดตโค้ด V1.3.1" };
    } catch (e) {
      return { ok: false, message: "เชื่อมต่อไม่ได้ หรือยังไม่ได้ Deploy Code.gs ใหม่ (" + e.message + ")" };
    }
  }

  async function dispatchEmailBatchViaGas(emailItems) {
    const gasUrl = (appState.gasUrl || (typeof EMBEDDED_GAS_URL !== "undefined" ? EMBEDDED_GAS_URL : "") || "").trim();
    if (!gasUrl) return { ok: false, message: "ยังไม่ได้ตั้งค่าลิงก์ Google Apps Script" };
    if (!Array.isArray(emailItems) || !emailItems.length) return { ok: false, message: "ไม่มีรายชื่อผู้รับที่มีอีเมล" };

    try {
      const res = await fetch(gasUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "sendBatchEmails",
          senderName: (appState.settings && appState.settings.siteTitle) || "ระบบจัดการเงินห้องเรียน",
          emails: emailItems,
          recipients: emailItems
        })
      });
      const rawText = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(rawText); } catch (e) {}
      if (!res.ok) throw new Error("HTTP " + res.status);
      if (!parsed) throw new Error("Apps Script ไม่ตอบกลับเป็น JSON — กรุณาอัปเดต Code.gs และ Deploy ใหม่");

      const sentCount = Number(parsed.sentCount || 0);
      const failedCount = Number(parsed.failedCount || 0);
      const isOk = parsed.status === "ok" && (sentCount > 0 || emailItems.length === 0);

      if (!isOk) {
        throw new Error(parsed.message || (parsed.errors && parsed.errors[0]) || "ส่งอีเมลไม่สำเร็จ");
      }

      return {
        ok: true,
        sentCount,
        failedCount,
        remainingQuota: parsed.remainingQuota,
        errors: parsed.errors || []
      };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  }

  async function sendEmailAndSyncInbox({ studentId, subject, body }) {
    ensureV131CoreState();
    const st = (appState.students || []).find((s) => Number(s.id) === Number(studentId));
    if (!st) return { ok: false, message: "ไม่พบข้อมูลนักเรียน" };
    const finalSubj = compileTemplateForStudent(subject, st);
    const finalBody = compileTemplateForStudent(body, st);

    let emailSent = false;
    let errorMsg = "";
    if (st.email && st.email.includes("@")) {
      const res = await dispatchEmailBatchViaGas([
        { to: st.email.trim(), subject: finalSubj, body: finalBody, studentId: st.id, studentName: st.name }
      ]);
      if (res.ok && res.sentCount > 0) emailSent = true;
      else errorMsg = res.message || (res.errors && res.errors[0]) || "ส่งอีเมลไม่สำเร็จ";
    } else {
      errorMsg = "นักเรียนยังไม่ได้กรอกอีเมล (ส่งเข้ากล่องข้อความในเว็บแทน)";
    }

    pushInboxMessage({
      toStudentId: st.id,
      subject: finalSubj,
      body: finalBody,
      fromAdmin: true,
      syncedEmail: emailSent,
      category: "email"
    });
    holdAutoPull(9000);
    safeSaveData(false);
    syncFullStateNow(false);
    return { ok: true, emailSent, errorMsg };
  }

  function hookEmailAndTemplateGlobals() {
    if (window._v131EmailHooked) return;
    window._v131EmailHooked = true;

    window.saveCurrentEmailTemplate = function () {
      const nameInp = document.getElementById("v131-email-tpl-name");
      const sel = document.getElementById("v131-email-tpl-select");
      const subj = document.getElementById("email-subject-tpl")?.value || "";
      const body = document.getElementById("email-body-tpl")?.value || "";
      const tplName = (nameInp && nameInp.value.trim()) || `เทมเพลต ${new Date().toLocaleDateString("th-TH")}`;
      const existingId = sel && sel.value && nameInp && !nameInp.value.trim() ? sel.value : "";
      const r = saveEmailTemplate(tplName, subj, body, existingId);
      if (!r.ok) {
        safeShowToast("⚠️ " + r.message);
        return;
      }
      if (window.V131UI && typeof window.V131UI.renderEmailTemplateBar === "function") {
        window.V131UI.renderEmailTemplateBar(r.template.id);
      }
      safePlaySound("success");
      safeShowToast(`💾 บันทึกเทมเพลต "${r.template.name}" เรียบร้อยแล้ว!`);
    };
    window.saveCurrentAsEmailTemplate = window.saveCurrentEmailTemplate;

    window.loadSelectedEmailTemplate = function () {
      const sel = document.getElementById("v131-email-tpl-select");
      const tpl = getEmailTemplates().find((t) => t.id === (sel && sel.value));
      if (!tpl) {
        safeShowToast("⚠️ กรุณาเลือกเทมเพลตก่อน");
        return;
      }
      const subjEl = document.getElementById("email-subject-tpl");
      const bodyEl = document.getElementById("email-body-tpl");
      const nameEl = document.getElementById("v131-email-tpl-name");
      if (subjEl) subjEl.value = tpl.subject;
      if (bodyEl) bodyEl.value = tpl.body;
      if (nameEl) nameEl.value = tpl.name;
      if (typeof window.previewPersonalizedEmails === "function") window.previewPersonalizedEmails();
      safeShowToast(`📂 โหลดเทมเพลต "${tpl.name}" แล้ว`);
    };
    window.loadSavedEmailTemplate = window.loadSelectedEmailTemplate;

    window.deleteSelectedEmailTemplate = async function () {
      const sel = document.getElementById("v131-email-tpl-select");
      const id = sel && sel.value;
      if (!id) {
        safeShowToast("⚠️ กรุณาเลือกเทมเพลตที่ต้องการลบ");
        return;
      }
      const ok = typeof showGlassConfirm === "function"
        ? await showGlassConfirm({ title: "ลบเทมเพลตอีเมล", message: "ยืนยันลบเทมเพลตอีเมลนี้ใช่หรือไม่?", icon: "🗑️", danger: true })
        : confirm("ยืนยันลบเทมเพลตนี้?");
      if (!ok) return;
      deleteEmailTemplate(id);
      if (window.V131UI && typeof window.V131UI.renderEmailTemplateBar === "function") {
        window.V131UI.renderEmailTemplateBar("");
      }
      safeShowToast("🗑️ ลบเทมเพลตเรียบร้อยแล้ว");
    };

    window.sendRealTestEmail = async function () {
      const testTo = document.getElementById("v131-test-email-to")?.value.trim()
        || prompt("กรอกอีเมลปลายทางสำหรับทดสอบส่ง:");
      if (!testTo || !testTo.includes("@")) {
        safeShowToast("⚠️ กรุณากรอกอีเมลปลายทางให้ถูกต้อง");
        return;
      }
      const sampleSt = (appState.students || [])[0] || { id: 1, no: 1, name: "นักเรียนทดสอบ", nickname: "ทดสอบ", studentCode: "671001" };
      const subj = compileTemplateForStudent(document.getElementById("email-subject-tpl")?.value || "ทดสอบระบบส่งอีเมล V1.3.1", sampleSt);
      const body = compileTemplateForStudent(document.getElementById("email-body-tpl")?.value || "ทดสอบการส่งอีเมลจาก Class Fund V1.3.1", sampleSt);
      safeShowToast("⏳ กำลังส่งอีเมลทดสอบไปยัง " + testTo + "...");
      const res = await dispatchEmailBatchViaGas([{ to: testTo, subject: "[ทดสอบ] " + subj, body, studentId: sampleSt.id, studentName: sampleSt.name }]);
      if (res.ok && res.sentCount > 0) {
        safePlaySound("success");
        safeShowToast(`✅ ส่งอีเมลทดสอบสำเร็จ! (โควตาคงเหลือวันนี้: ${res.remainingQuota ?? "-"} ฉบับ)`);
      } else {
        safePlaySound("error");
        safeShowToast("❌ ส่งอีเมลทดสอบไม่สำเร็จ: " + (res.message || (res.errors && res.errors[0]) || "กรุณาอัปเดต Code.gs"));
      }
    };

    window.executePersonalizedEmailBlast = async function () {
      ensureV131CoreState();
      if (!safeIsAdmin()) return;
      const group = document.getElementById("email-target-group")?.value || "arrears_only";
      const subjTpl = document.getElementById("email-subject-tpl")?.value || "";
      const bodyTpl = document.getElementById("email-body-tpl")?.value || "";

      const recipients = (appState.students || []).filter((st) => {
        if (!st.email || !st.email.includes("@")) return false;
        const arrears = typeof getStudentArrearsList === "function"
          ? getStudentArrearsList(st.id, "all", "due").reduce((s, x) => s + x.amount, 0) : 0;
        if (group === "arrears_only") return arrears > 0;
        if (group === "paid_only") return arrears === 0;
        return true;
      });

      if (!recipients.length) {
        safeShowToast("⚠️ ไม่พบนักเรียนที่มีอีเมลในกลุ่มเป้าหมายนี้ (กรุณาเพิ่มอีเมลในหน้า รายชื่อสมาชิก)");
        return;
      }

      const ok = typeof showGlassConfirm === "function"
        ? await showGlassConfirm({
            title: `ยืนยันส่งอีเมลรายบุคคล (${recipients.length} คน)`,
            message: `ระบบจะส่งอีเมลแยกตามข้อมูลรายบุคคลให้สมาชิกจำนวน ${recipients.length} คน และบันทึกเข้ากล่องข้อความในโปรไฟล์ส่วนตัวพร้อมกัน`,
            icon: "📧",
            confirmText: "ส่งอีเมลทันที"
          })
        : confirm(`ยืนยันส่งอีเมลให้สมาชิก ${recipients.length} คน?`);
      if (!ok) return;

      const btn = document.getElementById("btn-send-batch-emails");
      if (btn) { btn.disabled = true; btn.textContent = `⏳ กำลังส่งอีเมล ${recipients.length} ฉบับ...`; }

      const items = recipients.map((st) => ({
        to: st.email.trim(),
        subject: compileTemplateForStudent(subjTpl, st),
        body: compileTemplateForStudent(bodyTpl, st),
        studentId: st.id,
        studentName: st.name
      }));

      const res = await dispatchEmailBatchViaGas(items);
      if (btn) { btn.disabled = false; btn.textContent = "🚀 เริ่มส่งอีเมลรายบุคคลอัตโนมัติทันที"; }

      if (res.ok && res.sentCount > 0) {
        items.forEach((it) => {
          pushInboxMessage({
            toStudentId: it.studentId,
            subject: it.subject,
            body: it.body,
            fromAdmin: true,
            syncedEmail: true,
            category: "email"
          });
        });
        safeAddAuditLog("EMAIL", `ส่งอีเมลรายบุคคลสำเร็จ ${res.sentCount}/${items.length} ฉบับ`);
        holdAutoPull(9000);
        safeSaveData(false);
        syncFullStateNow(false);
        safePlaySound("success");
        safeShowToast(`✅ ส่งอีเมลสำเร็จ ${res.sentCount} ฉบับ` + (res.failedCount ? ` (ไม่สำเร็จ ${res.failedCount})` : "") + ` • โควตาคงเหลือ ${res.remainingQuota ?? "-"}`);
      } else {
        safePlaySound("error");
        safeShowToast("❌ ส่งอีเมลไม่สำเร็จ: " + res.message);
      }
    };
  }

  // ==================== 8. MULTI-SHEET EXCEL (.XLSX) EXPORTER ====================
  async function exportMultiSheetExcel() {
    ensureV131CoreState();
    try {
      safeShowToast("⏳ กำลังสร้างไฟล์ Excel (.xlsx) 4 ชีต...");
      if (typeof loadScriptLazy === "function") await loadScriptLazy("https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js");
      if (typeof XLSX === "undefined") throw new Error("โหลดไลบรารี XLSX ไม่สำเร็จ");

      const wb = XLSX.utils.book_new();
      const split = computeCashBankBalances();
      const todayStr = new Date().toLocaleDateString("th-TH");
      const totalArrears = (appState.students || []).reduce((sum, st) => {
        const list = typeof getStudentArrearsList === "function" ? getStudentArrearsList(st.id, "all", "due") : [];
        return sum + list.reduce((a, b) => a + b.amount, 0);
      }, 0);

      const ws1 = XLSX.utils.aoa_to_sheet([
        ["รายงานสรุปการเงินกองทุนห้องเรียน (Class Fund V1.3.1)"],
        ["ชื่อห้องเรียน", (appState.settings && appState.settings.siteTitle) || "ระบบจัดการเงินห้องเรียน"],
        ["วันที่ส่งออก", todayStr],
        [],
        ["รายการ", "จำนวนเงิน (บาท)"],
        ["คงเหลือเงินสด (Cash Net)", split.cashNet],
        ["คงเหลือบัญชีธนาคาร (Bank Net)", split.bankNet],
        ["ยอดเงินคงเหลือสุทธิรวม", split.totalNet],
        ["เครดิต Wallet คงเหลือรวม", split.walletTotal],
        ["ยอดค้างชำระรวมทั้งห้อง", totalArrears]
      ]);
      ws1["!cols"] = [{ wch: 36 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws1, "สรุปยอดภาพรวม");

      const part = typeof getCollectionViewPart === "function" ? getCollectionViewPart() : (appState.parts || [])[0];
      if (part) {
        const cnt = Number(part.sessions) || 1;
        const header = ["เลขที่", "รหัสนักเรียน", "ชื่อ - นามสกุล", "ชื่อเล่น"];
        for (let i = 1; i <= cnt; i++) header.push(getSessionLabel(part, i));
        header.push("รวมชำระแล้ว", "ค้างในหมวด", "Wallet");
        const rows = [header];
        (appState.students || []).forEach((st) => {
          const r = [st.no, st.studentCode || "", st.name, st.nickname || ""];
          let pSum = 0, rSum = 0;
          for (let i = 1; i <= cnt; i++) {
            const req = getSessionRequiredAmount(part, i);
            const paid = getPaymentPaidAmount(part, st.id, i);
            pSum += paid; rSum += Math.max(0, req - paid);
            r.push(paid);
          }
          r.push(pSum, rSum, getStudentWallet(st.id));
          rows.push(r);
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "ตารางเก็บเงินห้อง");
      }

      const ledgerRows = [["วันที่", "ประเภท", "ช่องทาง", "รายการ", "รายรับ", "รายจ่าย"]];
      (appState.transactions || []).forEach((tx) => {
        const isInc = tx.type === "income";
        ledgerRows.push([tx.date || "", isInc ? "รายรับ" : "รายจ่าย", tx.channel === "bank" ? "โอนธนาคาร" : "เงินสด", tx.title || "", isInc ? Number(tx.amount || 0) : 0, !isInc ? Number(tx.amount || 0) : 0]);
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ledgerRows), "รายรับ-รายจ่าย");

      const arrearRows = [["เลขที่", "รหัสนักเรียน", "ชื่อ - นามสกุล", "ยอดค้างรวม", "รายละเอียด"]];
      (appState.students || []).forEach((st) => {
        const list = typeof getStudentArrearsList === "function" ? getStudentArrearsList(st.id, "all", "due") : [];
        const sum = list.reduce((s, x) => s + x.amount, 0);
        if (sum > 0) arrearRows.push([st.no, st.studentCode || "", st.name, sum, list.map((x) => `${x.partTitle.split(":")[0]} ${x.label} (${x.amount}฿)`).join(" | ")]);
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(arrearRows), "รายชื่อค้างชำระ");

      const fname = `ClassFund-V131-${new Date().toISOString().split("T")[0]}.xlsx`;
      XLSX.writeFile(wb, fname);
      safeShowToast(`📊 ส่งออก ${fname} เรียบร้อย!`);
    } catch (err) {
      safeShowToast("❌ ส่งออก Excel ไม่สำเร็จ: " + err.message);
    }
  }

  // ==================== 9. EXPORT PUBLIC API ====================
  window.V131Core = {
    ensureState: ensureV131CoreState,
    holdAutoPull,
    syncFullStateNow,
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
    reconcileApprovedSlips,
    deletePendingSlipRecord,
    clearPendingSlipHistory,
    issueStudentReceipt,
    downloadEReceiptPng,
    pushInboxMessage,
    compileTemplateForStudent,
    getEmailTemplates,
    saveEmailTemplate,
    deleteEmailTemplate,
    checkGasEmailHealth,
    dispatchEmailBatchViaGas,
    sendEmailAndSyncInbox,
    exportMultiSheetExcel
  };
  window.V130Core = window.V131Core;

  function guardTailInboxHelpers() {
    const origPushInbox = window.pushInboxMessage;
    if (typeof origPushInbox === "function" && !origPushInbox._v131Guarded) {
      const wrapped = function (msg) {
        if (typeof ensureReceiptAndTextState === "function") {
          try { ensureReceiptAndTextState(); } catch (e) {}
        }
        const enriched = Object.assign({ createdAtMs: Date.now() }, msg || {});
        return origPushInbox.call(this, enriched);
      };
      wrapped._v131Guarded = true;
      window.pushInboxMessage = wrapped;
    }

    if (!window._cfInboxPurgeTimer) {
      window._cfInboxPurgeTimer = setInterval(() => {
        if (document.hidden) return;
        try {
          if (window.CF_V131_PATCH && typeof window.CF_V131_PATCH.purgeExpiredInboxMessages === "function") {
            const removed = window.CF_V131_PATCH.purgeExpiredInboxMessages(false);
            if (removed > 0) safeSaveData(false);
          }
        } catch (e) {}
      }, 60000);
    }
  }

  function bootCore() {
    ensureV131CoreState();
    hookExtendedSync();
    hookSmartSlipVerification();
    hookEmailAndTemplateGlobals();
    guardTailInboxHelpers();
    updateOfflineQueueBadge();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootCore, { once: true });
  else bootCore();
})();
