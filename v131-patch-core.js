/* ==========================================================================
   Class Fund V1.3.1 (Minor Update Patch) — Part 2 of 3: Core Logic & Fixes
   Updated: Full Admin Digital Receipt Customization (colors, labels, table,
   stamp, signature, font, footer note, layout & visibility toggles)
   ========================================================================== */
(function () {
  "use strict";

  const INBOX_EXPIRE_MS = 3 * 24 * 60 * 60 * 1000; // 3 วัน

  function isAdminNow() {
    return typeof isAdmin !== "undefined" ? Boolean(isAdmin) : Boolean(window.isAdmin);
  }

  function getSmteSession() {
    try {
      return window.currentSmteUser || JSON.parse(sessionStorage.getItem("cf_smte_session") || "null");
    } catch (e) { return null; }
  }

  function getDefaultReceiptTemplate() {
    const settings = (typeof appState !== "undefined" && appState && appState.settings) ? appState.settings : {};
    return {
      // 1. Header & Paper
      title: "ใบเสร็จรับเงินดิจิทัล",
      subtitle: "กองทุนห้องเรียน (Digital Payment Receipt)",
      receiptNoLabel: "เลขที่ใบเสร็จ:",
      dateLabel: "วันที่:",
      accentColor: "#0f4c81",
      paperBg: "#ffffff",
      paperTextColor: "#0f172a",
      mutedColor: "#475569",
      borderWidth: 2,
      borderRadius: 16,
      fontFamily: "'Sarabun', 'Prompt', sans-serif",
      showHeaderDivider: true,

      // 2. Sender & Receiver Boxes
      showSenderBox: true,
      senderLabel: "ผู้ส่ง / ผู้จ่ายเงิน",
      showReceiverBox: true,
      receiverLabel: "ผู้รับเงิน",
      receiverName: settings.orgName || "เหรัญญิกกองทุนห้องเรียน",
      boxBg: "#f8fafc",
      boxBorderColor: "#cbd5e1",

      // 3. Detail Table
      detailLabel: "รายละเอียดการชำระเงิน",
      amountColLabel: "จำนวนเงิน (บาท)",
      channelPrefix: "ช่องทาง:",
      tableHeadBg: "#0f4c81",
      tableHeadColor: "#ffffff",
      tableRowBg: "#ffffff",
      tableRowTextColor: "#0f172a",
      tableBorderColor: "#cbd5e1",

      // 4. Official Stamp
      stampEnabled: true,
      stampText: "ชำระเงินเรียบร้อย",
      stampColor: "#dc2626",
      stampBg: "rgba(254, 242, 242, 0.55)",
      stampSize: 118,
      stampRotate: -12,
      showLogoInStamp: true,
      stampLogoUrl: "",

      // 5. Signature Block
      showSignBlock: true,
      showSignLine: true,
      treasurerLabel: "ลงชื่อเหรัญญิก / ผู้รับเงิน",
      treasurerName: settings.signName1 || "เหรัญญิกประจำห้องเรียน",
      signPrefix: "( ",
      signSuffix: " )",
      signatureColor: "#0f172a",

      // 6. Footer & Layout
      footerNote: "",
      stampPosition: "left" // "left" | "right"
    };
  }

  function ensurePatchState() {
    if (typeof appState === "undefined" || !appState) return;
    if (!appState.settings) appState.settings = {};
    if (!appState.featureConfig) appState.featureConfig = {};

    // #2 Receipt Template Config (merged with defaults so old saved data still works)
    const defaults = getDefaultReceiptTemplate();
    if (!appState.receiptTemplate || typeof appState.receiptTemplate !== "object") {
      appState.receiptTemplate = defaults;
    } else {
      appState.receiptTemplate = Object.assign({}, defaults, appState.receiptTemplate);
    }

    // #4 Visual FX Config
    if (!appState.fxConfig) {
      appState.fxConfig = {
        crystalGlow: false,
        floatingCards: false,
        shimmerBorder: false,
        laserEdge: false,
        neonHd: false,
        sparkleTrail: false
      };
    }

    // #5 Dynamic Text & Color Overrides
    if (!appState.textOverrides || typeof appState.textOverrides !== "object") {
      appState.textOverrides = {};
    }

    // #6 Strict Complete-Match Auto-Approve
    if (appState.featureConfig.strictAutoApproveEnabled === undefined) {
      appState.featureConfig.strictAutoApproveEnabled = false;
    }

    // #9 Classroom Calendar
    if (!Array.isArray(appState.calendarEvents)) appState.calendarEvents = [];

    // #12 Urgent Announcement Acknowledgements
    if (!appState.urgentPopup) {
      appState.urgentPopup = {
        enabled: false,
        id: "urg_1",
        title: "ประกาศด่วนจากผู้ดูแลห้องเรียน",
        message: "กรุณาอ่านและกดรับทราบข้อความสำคัญนี้",
        requireAck: true,
        pinned: true,
        acks: {}
      };
    }

    // #13 Inbox Auto-Delete (3 days)
    if (!Array.isArray(appState.smteInbox)) appState.smteInbox = [];

    // #14 Admin Note & Member Note on Slip Scan
    if (appState.settings.slipAdminNote === undefined) {
      appState.settings.slipAdminNote = "กรุณาตรวจสอบยอดเงินและชื่อบัญชีให้ตรงก่อนโอนทุกครั้ง หากโอนขาดหรือเกินสามารถพิมพ์หมายเหตุถึงแอดมินได้ด้านล่าง";
    }
    if (appState.settings.slipAdminNoteEnabled === undefined) {
      appState.settings.slipAdminNoteEnabled = true;
    }

    cleanFireStreakData();
    purgeExpiredInboxMessages(false);
  }

  function escHtml(v) {
    return String(v === undefined || v === null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== #1. RECEIPT PRIVACY GATE ====================
  function syncReceiptAccessClass() {
    const smte = getSmteSession();
    const isSmte = Boolean(smte && smte.studentId);
    document.body.classList.toggle("cf-smte-logged-in", isSmte);
    return isAdminNow() || isSmte;
  }

  function getAccessibleReceipts() {
    ensurePatchState();
    const all = Array.isArray(appState.receipts) ? appState.receipts : [];
    if (isAdminNow()) return all;
    const smte = getSmteSession();
    if (!smte || !smte.studentId) return [];
    return all.filter((r) => Number(r.studentId) === Number(smte.studentId));
  }

  // ==================== #2. DIGITAL RECEIPT GENERATOR (FULLY CUSTOMIZABLE) ====================
  function renderDigitalReceiptHtml(receipt, overrideTpl) {
    ensurePatchState();
    const tpl = Object.assign({}, getDefaultReceiptTemplate(), appState.receiptTemplate || {}, overrideTpl || {});
    const logo = tpl.stampLogoUrl || ((appState.settings && appState.settings.logoImage) ? appState.settings.logoImage : "");
    const dt = receipt.date ? new Date(receipt.date).toLocaleString("th-TH") : new Date().toLocaleString("th-TH");
    const stampSize = Math.max(70, Math.min(180, Number(tpl.stampSize) || 118));
    const stampRotate = Number.isFinite(Number(tpl.stampRotate)) ? Number(tpl.stampRotate) : -12;
    const borderWidth = Math.max(0, Math.min(8, Number(tpl.borderWidth) || 2));
    const borderRadius = Math.max(0, Math.min(32, Number(tpl.borderRadius) || 16));

    const stampImg = (tpl.showLogoInStamp && logo)
      ? `<img src="${escHtml(logo)}" alt="logo" style="width:${Math.round(stampSize * 0.34)}px; height:${Math.round(stampSize * 0.34)}px; object-fit:cover; border-radius:50%; margin-bottom:3px;">`
      : `<span style="font-size:${Math.round(stampSize * 0.2)}px; line-height:1;">✓</span>`;

    const stampHtml = tpl.stampEnabled !== false ? `
      <div class="cf-official-stamp" style="
        width:${stampSize}px;
        height:${stampSize}px;
        border:3.5px double ${escHtml(tpl.stampColor)};
        color:${escHtml(tpl.stampColor)};
        background:${escHtml(tpl.stampBg)};
        transform:rotate(${stampRotate}deg);
        box-shadow:0 0 0 2px rgba(0,0,0,0.06) inset;
      ">
        ${stampImg}
        <div class="cf-official-stamp-text">${escHtml(tpl.stampText || "ชำระเงินเรียบร้อย").replace(/\n/g, "<br>")}</div>
      </div>` : "";

    const signHtml = tpl.showSignBlock !== false ? `
      <div class="cf-receipt-sign-block" style="color:${escHtml(tpl.signatureColor)};">
        ${tpl.showSignLine !== false ? `<div class="cf-receipt-sign-line" style="border-bottom-color:${escHtml(tpl.signatureColor)};"></div>` : `<div style="height:18px;"></div>`}
        <div style="font-weight:700;">${escHtml(tpl.signPrefix)}${escHtml(tpl.treasurerName || "เหรัญญิก")}${escHtml(tpl.signSuffix)}</div>
        <div style="font-size:0.78rem; color:${escHtml(tpl.mutedColor)};">${escHtml(tpl.treasurerLabel || "ลงชื่อเหรัญญิก")}</div>
      </div>` : "";

    const footerContent = tpl.stampPosition === "right"
      ? `${signHtml}${stampHtml}`
      : `${stampHtml}${signHtml}`;

    const showAnyMeta = tpl.showSenderBox !== false || tpl.showReceiverBox !== false;
    const metaCols = (tpl.showSenderBox !== false && tpl.showReceiverBox !== false) ? "1fr 1fr" : "1fr";

    return `
      <div class="cf-digital-receipt-paper" style="
        --cf-receipt-accent:${escHtml(tpl.accentColor)};
        --cf-receipt-stamp-color:${escHtml(tpl.stampColor)};
        background:${escHtml(tpl.paperBg)};
        color:${escHtml(tpl.paperTextColor)};
        border:${borderWidth}px solid ${escHtml(tpl.accentColor)};
        border-radius:${borderRadius}px;
        font-family:${escHtml(tpl.fontFamily)};
      ">
        <div class="cf-receipt-header" style="${tpl.showHeaderDivider === false ? "border-bottom:none; padding-bottom:4px;" : `border-bottom:2px solid ${escHtml(tpl.accentColor)};`}">
          <div>
            <h3 class="cf-receipt-title" style="color:${escHtml(tpl.accentColor)};">${escHtml(tpl.title || "ใบเสร็จรับเงินดิจิทัล")}</h3>
            ${tpl.subtitle ? `<div style="font-size:0.84rem; color:${escHtml(tpl.mutedColor)};">${escHtml(tpl.subtitle)}</div>` : ""}
          </div>
          <div style="text-align:right; font-size:0.82rem; color:${escHtml(tpl.paperTextColor)};">
            <div><strong>${escHtml(tpl.receiptNoLabel)}</strong> ${escHtml(receipt.refCode || receipt.receiptNo || receipt.id || "-")}</div>
            <div><strong>${escHtml(tpl.dateLabel)}</strong> ${escHtml(dt)}</div>
          </div>
        </div>

        ${showAnyMeta ? `
        <div class="cf-receipt-meta-grid" style="grid-template-columns:${metaCols};">
          ${tpl.showSenderBox !== false ? `
          <div class="cf-receipt-box" style="background:${escHtml(tpl.boxBg)}; border-color:${escHtml(tpl.boxBorderColor)};">
            <div style="font-size:0.76rem; color:${escHtml(tpl.mutedColor)}; font-weight:700;">${escHtml(tpl.senderLabel || "ผู้ส่ง / ผู้จ่ายเงิน")}</div>
            <div style="font-weight:700; font-size:0.98rem; color:${escHtml(tpl.paperTextColor)};">${escHtml(receipt.studentName || "-")}</div>
          </div>` : ""}
          ${tpl.showReceiverBox !== false ? `
          <div class="cf-receipt-box" style="background:${escHtml(tpl.boxBg)}; border-color:${escHtml(tpl.boxBorderColor)};">
            <div style="font-size:0.76rem; color:${escHtml(tpl.mutedColor)}; font-weight:700;">${escHtml(tpl.receiverLabel || "ผู้รับเงิน")}</div>
            <div style="font-weight:700; font-size:0.98rem; color:${escHtml(tpl.paperTextColor)};">${escHtml(tpl.receiverName || "-")}</div>
          </div>` : ""}
        </div>` : ""}

        <table class="cf-receipt-detail-table">
          <thead>
            <tr>
              <th style="background:${escHtml(tpl.tableHeadBg)}; color:${escHtml(tpl.tableHeadColor)};">${escHtml(tpl.detailLabel || "รายละเอียดการชำระเงิน")}</th>
              <th style="width:145px; text-align:right; background:${escHtml(tpl.tableHeadBg)}; color:${escHtml(tpl.tableHeadColor)};">${escHtml(tpl.amountColLabel || "จำนวนเงิน (บาท)")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="background:${escHtml(tpl.tableRowBg)}; color:${escHtml(tpl.tableRowTextColor)}; border-color:${escHtml(tpl.tableBorderColor)};">
                <div style="font-weight:600;">${escHtml(receipt.settled || "ชำระเงินกองทุนห้องเรียน")}</div>
                <div style="font-size:0.78rem; color:${escHtml(tpl.mutedColor)}; margin-top:2px;">${escHtml(tpl.channelPrefix)} ${escHtml(receipt.bank || receipt.channel || "PromptPay")}</div>
              </td>
              <td style="text-align:right; font-weight:800; font-size:1.08rem; background:${escHtml(tpl.tableRowBg)}; color:${escHtml(tpl.tableRowTextColor)}; border-color:${escHtml(tpl.tableBorderColor)};">
                ${Number(receipt.amount || 0).toLocaleString("th-TH", { minimumFractionDigits: 2 })}
              </td>
            </tr>
          </tbody>
        </table>

        <div class="cf-receipt-footer">
          ${footerContent}
        </div>

        ${tpl.footerNote ? `<div style="margin-top:14px; padding-top:8px; border-top:1px dashed ${escHtml(tpl.boxBorderColor)}; font-size:0.76rem; color:${escHtml(tpl.mutedColor)}; text-align:center;">${escHtml(tpl.footerNote)}</div>` : ""}
      </div>`;
  }

  // ==================== #4. ADMIN VISUAL FX APPLIER ====================
  let sparkleListenerBound = false;
  function applyFxConfig() {
    ensurePatchState();
    const fx = appState.fxConfig;
    document.body.classList.toggle("cf-fx-crystal-glow", !!fx.crystalGlow);
    document.body.classList.toggle("cf-fx-floating-cards", !!fx.floatingCards);
    document.body.classList.toggle("cf-fx-shimmer-border", !!fx.shimmerBorder);
    document.body.classList.toggle("cf-fx-laser-edge", !!fx.laserEdge);
    document.body.classList.toggle("cf-fx-neon-hd", !!fx.neonHd);

    if (fx.sparkleTrail && !sparkleListenerBound) {
      sparkleListenerBound = true;
      let layer = document.getElementById("cf-sparkle-trail-layer");
      if (!layer) {
        layer = document.createElement("div");
        layer.id = "cf-sparkle-trail-layer";
        document.body.appendChild(layer);
      }
      let lastT = 0;
      document.addEventListener("pointermove", (e) => {
        if (!appState.fxConfig || !appState.fxConfig.sparkleTrail) return;
        const now = Date.now();
        if (now - lastT < 45) return;
        lastT = now;
        const dot = document.createElement("div");
        dot.className = "cf-sparkle-dot";
        dot.style.left = e.clientX + "px";
        dot.style.top = e.clientY + "px";
        const colors = ["#10b981", "#06b6d4", "#8b5cf6", "#f59e0b", "#ec4899"];
        dot.style.background = colors[Math.floor(Math.random() * colors.length)];
        layer.appendChild(dot);
        setTimeout(() => dot.remove(), 660);
      }, { passive: true });
    }
  }

  // ==================== #5. UNIVERSAL TEXT & COLOR OVERRIDES ====================
  const EDITABLE_SELECTORS = [
    { id: "ui-site-title", label: "ชื่อเว็บไซต์ (Navbar)" },
    { id: "ui-site-subtitle", label: "คำโปรยใต้ชื่อเว็บ" },
    { id: "ui-hero-badge", label: "ป้าย Badge แบนเนอร์" },
    { id: "ui-hero-title", label: "หัวข้อใหญ่แบนเนอร์" },
    { id: "ui-hero-desc", label: "คำอธิบายแบนเนอร์" },
    { id: "home-poll-question", label: "คำถามโพลห้องเรียน" },
    { id: "btn-hero-qr", label: "ปุ่มสแกนจ่ายหน้าแรก" },
    { id: "ui-marquee-text", label: "ข้อความประกาศวิ่ง" }
  ];

  function applyTextOverrides() {
    ensurePatchState();
    const map = appState.textOverrides || {};
    Object.entries(map).forEach(([elId, cfg]) => {
      const el = document.getElementById(elId);
      if (!el || !cfg) return;

      // เก็บข้อความเดิมไว้ใช้ตอนรีเซ็ต
      if (el.dataset.cfOrigText === undefined) {
        el.dataset.cfOrigText = el.textContent;
      }

      if (cfg.text !== undefined && cfg.text.trim() !== "") {
        el.textContent = cfg.text;
      } else if (cfg.text === "" && el.dataset.cfOrigText !== undefined) {
        el.textContent = el.dataset.cfOrigText;
      }

      // ใช้สีเฉพาะเมื่อผู้ใช้ติ๊กเปลี่ยนสี (useColor === true และมีค่า color)
      if (cfg.useColor && cfg.color) {
        el.style.setProperty("color", cfg.color, "important");
      } else {
        el.style.removeProperty("color");
      }

      if (cfg.hidden === true) el.style.setProperty("display", "none", "important");
      else if (cfg.hidden === false) el.style.removeProperty("display");
    });
  }

  // ==================== #6. STRICT STANDARD COMPLETE-MATCH AUTO-APPROVE ====================
  function evaluateStrictSlipCompliance(checks) {
    ensurePatchState();
    if (!appState.featureConfig.strictAutoApproveEnabled) {
      return { autoApprove: false, reason: "โหมดตรวจอัตโนมัติปิดอยู่ (ส่งให้แอดมินตรวจ)" };
    }
    const failures = [];
    if (!checks.hasValidQr) failures.push("ไม่พบ QR Code อ้างอิง");
    if (!checks.notDuplicate) failures.push("พบสลิปซ้ำ");
    if (!checks.amountExact) failures.push("ยอดเงินไม่ตรงเกณฑ์ 100%");
    if (!checks.receiverMatched) failures.push("ชื่อ/บัญชีผู้รับไม่ตรง");
    if (!checks.senderNameMatched) failures.push("ชื่อผู้โอนไม่ตรงกับนักเรียน");
    if (!checks.dateWithinLimit) failures.push("วันที่/เวลาโอนเกินกำหนด");
    if (checks.fraudRiskHigh) failures.push("พบความเสี่ยงไฟล์ถูกตกแต่ง");

    if (failures.length === 0) {
      return { autoApprove: true, reason: "ข้อมูลครบถ้วนถูกต้องตามมาตรฐานทุกข้อ (อนุมัติอัตโนมัติ)" };
    }
    return { autoApprove: false, reason: "ไม่ผ่านเกณฑ์ครบถ้วน (" + failures.join(", ") + ") — ส่งให้แอดมินตรวจ" };
  }

  // ==================== #7. FIXED PERSONALIZED BATCH EMAIL ====================
  function buildEmailPreviewList() {
    ensurePatchState();
    const group = (document.getElementById("email-target-group") || {}).value || "arrears_only";
    const subjectTpl = (document.getElementById("email-subject-tpl") || {}).value || "";
    const bodyTpl = (document.getElementById("email-body-tpl") || {}).value || "";
    const list = [];

    (appState.students || []).forEach((st) => {
      const email = String(st.email || "").trim();
      if (!email || !email.includes("@")) return;
      const arrearsList = typeof getStudentArrearsList === "function" ? getStudentArrearsList(st.id, "all", "due") : [];
      const arrearsSum = arrearsList.reduce((s, a) => s + Number(a.amount || 0), 0);
      let totalPaid = 0;
      (appState.parts || []).forEach((part) => {
        const cnt = Number(part.sessions) || 1;
        for (let i = 1; i <= cnt; i++) {
          totalPaid += typeof getPaymentPaidAmount === "function" ? getPaymentPaidAmount(part, st.id, i) : 0;
        }
      });

      if (group === "arrears_only" && arrearsSum <= 0) return;
      if (group === "paid_only" && arrearsSum > 0) return;

      const detailText = arrearsList.length > 0
        ? arrearsList.map((a) => `${a.partTitle.split(":")[0]} (${a.label}: ${a.amount}฿)`).join(", ")
        : "ไม่มีรายการค้างชำระ";

      const replaceVars = (str) => String(str || "")
        .replace(/\{name\}/g, st.name || "")
        .replace(/\{nickname\}/g, st.nickname || "-")
        .replace(/\{no\}/g, st.no || "")
        .replace(/\{code\}/g, st.studentCode || "-")
        .replace(/\{paid\}/g, totalPaid.toLocaleString())
        .replace(/\{arrears\}/g, arrearsSum.toLocaleString())
        .replace(/\{arrears_detail\}/g, detailText);

      list.push({
        studentId: st.id,
        name: st.name,
        email,
        subject: replaceVars(subjectTpl),
        body: replaceVars(bodyTpl),
        arrears: arrearsSum
      });
    });
    return list;
  }

  async function sendBatchEmailsFixed() {
    if (!isAdminNow()) return;
    const targets = buildEmailPreviewList();
    if (!targets.length) {
      if (typeof showToast === "function") showToast("⚠️ ไม่พบรายชื่อที่มีอีเมลตรงตามกลุ่มเป้าหมาย");
      return;
    }
    const gasUrl = (appState.gasUrl || (typeof EMBEDDED_GAS_URL !== "undefined" ? EMBEDDED_GAS_URL : "") || "").trim();
    if (!gasUrl) {
      if (typeof showToast === "function") showToast("❌ ยังไม่ได้ตั้งค่าลิงก์ Google Apps Script");
      return;
    }
    const btn = document.getElementById("btn-send-batch-emails");
    if (btn) { btn.disabled = true; btn.textContent = `⏳ กำลังส่งอีเมล ${targets.length} ฉบับ...`; }
    try {
      const res = await fetch(gasUrl, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "sendBatchEmails", emails: targets })
      });
      const text = await res.text();
      let data = {};
      try { data = JSON.parse(text); } catch (e) {}
      if (data.status === "ok" || data.sent >= 0) {
        if (typeof showToast === "function") showToast(`✅ ส่งอีเมลสำเร็จ ${data.sent || targets.length} ฉบับ`);
        if (typeof addAuditLog === "function") addAuditLog("EMAIL", `ส่งอีเมลรายบุคคล ${data.sent || targets.length} ฉบับ`);
      } else {
        throw new Error(data.message || "กรุณาตรวจสอบ Code.gs ฟังก์ชัน sendBatchEmails");
      }
    } catch (err) {
      if (typeof showToast === "function") showToast("🚨 ส่งอีเมลไม่สำเร็จ: " + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = "🚀 เริ่มส่งอีเมลรายบุคคลอัตโนมัติทันที"; }
    }
  }

  // ==================== #8. FIX ADMIN SLIP IMAGE VIEWER ====================
  function resolveSlipImageSrc(slip) {
    if (!slip) return "";
    const raw = slip.fullImage || slip.image || slip.thumb || slip.imageUrl || "";
    if (!raw) return "";
    if (raw.startsWith("data:") || raw.startsWith("blob:")) return raw;
    if (typeof normalizeImageUrl === "function") return normalizeImageUrl(raw);
    return raw;
  }

  // ==================== #10. CLEAN BUGGY FIRE STREAKS ====================
  function cleanFireStreakData() {
    if (!appState.fireStreaks || typeof appState.fireStreaks !== "object") {
      appState.fireStreaks = {};
      return;
    }
    const validIds = new Set((appState.students || []).map((s) => String(s.id)));
    Object.keys(appState.fireStreaks).forEach((k) => {
      const v = appState.fireStreaks[k];
      if (!validIds.has(String(k)) || !v || typeof v !== "object" || isNaN(Number(v.count)) || Number(v.count) < 0) {
        delete appState.fireStreaks[k];
      } else {
        v.count = Math.floor(Number(v.count));
      }
    });
  }

  // ==================== #11. DELETE PENDING SLIP ====================
  function deletePendingSlipById(slipId) {
    if (!isAdminNow()) return;
    if (!Array.isArray(appState.pendingSlips)) return;
    const before = appState.pendingSlips.length;
    appState.pendingSlips = appState.pendingSlips.filter((p) => String(p.id) !== String(slipId));
    if (appState.pendingSlips.length < before) {
      if (typeof addAuditLog === "function") addAuditLog("SLIP", `ลบข้อมูลสลิปที่กรอกไว้ (${slipId})`);
      if (typeof saveData === "function") saveData(true);
      if (typeof showToast === "function") showToast("🗑️ ลบข้อมูลสลิปรออนุมัติเรียบร้อยแล้ว");
    }
  }

  // ==================== #12. URGENT ACK POPUP ====================
  function acknowledgeUrgentPopup(studentId) {
    ensurePatchState();
    if (!appState.urgentPopup.acks) appState.urgentPopup.acks = {};
    const key = studentId ? String(studentId) : "guest";
    appState.urgentPopup.acks[key] = new Date().toISOString();
    if (typeof saveData === "function") saveData(true);
    const modal = document.getElementById("cf-urgent-ack-modal");
    if (modal) modal.classList.remove("open");
    if (typeof showToast === "function") showToast("✅ บันทึกการรับทราบประกาศด่วนเรียบร้อยแล้ว");
  }

  // ==================== #13. INBOX DELETE & 3-DAY AUTO-PURGE ====================
  function purgeExpiredInboxMessages(saveAfter = false) {
    if (!Array.isArray(appState.smteInbox)) return 0;
    const cutoff = Date.now() - INBOX_EXPIRE_MS;
    const before = appState.smteInbox.length;
    appState.smteInbox = appState.smteInbox.filter((m) => {
      const ts = new Date(m.date || m.createdAt || Date.now()).getTime();
      return isNaN(ts) ? true : ts >= cutoff;
    });
    const removed = before - appState.smteInbox.length;
    if (removed > 0 && saveAfter && typeof saveData === "function") saveData(true);
    return removed;
  }

  function deleteInboxMessage(msgId) {
    if (!Array.isArray(appState.smteInbox)) return;
    appState.smteInbox = appState.smteInbox.filter((m) => String(m.id) !== String(msgId));
    if (typeof saveData === "function") saveData(true);
    if (typeof showToast === "function") showToast("🗑️ ลบข้อความออกจากกล่องแล้ว");
  }

  window.CF_V131_PATCH = {
    getDefaultReceiptTemplate,
    ensurePatchState,
    syncReceiptAccessClass,
    getAccessibleReceipts,
    renderDigitalReceiptHtml,
    applyFxConfig,
    EDITABLE_SELECTORS,
    applyTextOverrides,
    evaluateStrictSlipCompliance,
    buildEmailPreviewList,
    sendBatchEmailsFixed,
    resolveSlipImageSrc,
    cleanFireStreakData,
    deletePendingSlipById,
    acknowledgeUrgentPopup,
    purgeExpiredInboxMessages,
    deleteInboxMessage
  };
})();
