/* ==========================================================================
   Class Fund V1.3.1 — Features UI, Student 3-Level Permissions, SMTE Portal
   + Profile/Inbox, Editable Calendar, What-If Simulator, Class Logbook,
   P2P Wallet Transfer, Cash/Bank Split, Effects & Ultra Admin Customizer
   (Part 3 of 3)
   ========================================================================== */
(function () {
  "use strict";

  let currentSmteAccount = null;
  let currentCalDate = new Date();
  let slipQueueFilter = "pending";
  let simItems = [
    { id: 1, label: "จัดงานเลี้ยงขนม/เครื่องดื่มในห้อง", unitCost: 150, qty: 30 }
  ];

  function esc(v) {
    return String(v === undefined || v === null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function core() { return window.V131Core; }

  // ==================== 1. VISUAL EFFECTS ENGINE & IMAGE CLARITY APPLIER ====================
  function applyVisualEffectsAndClarity() {
    if (!core()) return;
    core().ensureState();
    const cfg = appState.featureConfig;
    const root = document.documentElement;

    // Update Theme & Feature Colors
    root.style.setProperty("--v131-smte-color", cfg.smteColor || "#6366f1");
    root.style.setProperty("--v131-calendar-color", cfg.calendarColor || "#0ea5e9");
    root.style.setProperty("--v131-logbook-color", cfg.logbookColor || "#8b5cf6");
    root.style.setProperty("--v131-receipt-color", cfg.receiptColor || "#14b8a6");

    // Per-page Image Clarity Controls (แก้ภาพเบลอทุกจุด)
    root.style.setProperty("--v131-gate-blur", `${Number(cfg.gateBlurPx || 0)}px`);
    root.style.setProperty("--v131-maint-blur", `${Number(cfg.maintBlurPx || 0)}px`);
    root.style.setProperty("--v131-bg-crisp-blur", `${Number(cfg.bgCrispBlurPx || 0)}px`);
    root.style.setProperty("--v131-hero-crisp-blur", `${Number(cfg.heroCrispBlurPx || 0)}px`);
    root.style.setProperty("--v131-img-sharpen", `${Number(cfg.imgSharpenPct || 104)}%`);

    document.body.classList.toggle("v131-hd-crisp", !!cfg.hdCrispMode);
    document.body.classList.toggle("v131-clear-bg", true);
    document.body.classList.toggle("v131-clear-hero", true);

    // Visual Effects Toggles
    const lowSpec = document.body.classList.contains("low-spec-mode");
    document.body.classList.toggle("v131-fx-orbs", !lowSpec && !!cfg.fxFloatingOrbs);
    document.body.classList.toggle("v131-fx-neon-cards", !lowSpec && !!cfg.fxNeonCards);
    document.body.classList.toggle("v131-fx-btn-pulse", !lowSpec && !!cfg.fxBtnPulse);
    document.body.classList.toggle("v131-fx-page-zoom", !lowSpec && !!cfg.fxPageZoom);

    // Inject Floating Glass Orbs container once
    if (!document.getElementById("v131-floating-orbs")) {
      const orbs = document.createElement("div");
      orbs.id = "v131-floating-orbs";
      orbs.innerHTML = `
        <div class="v131-orb" style="width:280px;height:280px;top:8%;left:6%;background:var(--primary);"></div>
        <div class="v131-orb" style="width:320px;height:320px;bottom:10%;right:8%;background:var(--accent);animation-delay:-5s;"></div>
        <div class="v131-orb" style="width:220px;height:220px;top:45%;left:55%;background:#8b5cf6;animation-delay:-9s;"></div>
      `;
      document.body.appendChild(orbs);
    }

    // Update Version Display
    const verPill = document.getElementById("ui-top-version-text");
    if (verPill && appState.settings.verBadgeText) verPill.textContent = appState.settings.verBadgeText;
  }

  function bindInteractiveEffectsOnce() {
    if (window._v131FxBound) return;
    window._v131FxBound = true;

    let lastSparkle = 0;
    document.addEventListener("pointermove", (e) => {
      if (document.body.classList.contains("low-spec-mode")) return;
      const cfg = appState.featureConfig || {};
      if (cfg.fxCursorSparkle && Date.now() - lastSparkle > 65) {
        lastSparkle = Date.now();
        const sp = document.createElement("span");
        sp.className = "v131-cursor-sparkle";
        sp.textContent = cfg.fxSparkleEmoji || "✨";
        sp.style.left = e.clientX + "px";
        sp.style.top = e.clientY + "px";
        document.body.appendChild(sp);
        setTimeout(() => sp.remove(), 650);
      }
    }, { passive: true });

    document.addEventListener("click", (e) => {
      if (document.body.classList.contains("low-spec-mode")) return;
      const cfg = appState.featureConfig || {};
      if (cfg.fxClickBurst) {
        const b = document.createElement("div");
        b.className = "v131-click-burst";
        b.style.left = e.clientX + "px";
        b.style.top = e.clientY + "px";
        document.body.appendChild(b);
        setTimeout(() => b.remove(), 560);
      }
    });
  }

  // ==================== 2. STUDENT 3-LEVEL PERMISSIONS (FULL / VIEW-ONLY / HIDDEN) ====================
  function applyStudentPermissions() {
    if (!core()) return;
    core().ensureState();
    const perms = appState.studentPermissions || {};
    const cfg = appState.featureConfig || {};
    const adminMode = !!window.isAdmin;

    const mapTab = [
      { id: "nav-tab-collect", key: "collect", enabled: true },
      { id: "nav-tab-arrears", key: "arrears", enabled: true },
      { id: "nav-tab-ledger", key: "ledger", enabled: true },
      { id: "nav-tab-members", key: "members", enabled: true },
      { id: "v131-nav-calendar", key: "calendar", enabled: cfg.calendarEnabled },
      { id: "v131-nav-logbook", key: "logbook", enabled: cfg.logbookEnabled },
      { id: "v131-nav-receipts", key: "receipts", enabled: cfg.receiptTabEnabled },
      { id: "v131-nav-simulator", key: "simulator", enabled: cfg.simulatorEnabled && adminMode }
    ];

    mapTab.forEach(({ id, key, enabled }) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      if (adminMode) {
        btn.style.display = enabled ? "" : "none";
      } else {
        const level = perms[key] || "full";
        btn.style.display = (enabled && level !== "hidden") ? "" : "none";
      }
    });

    // View-only enforcement on public action buttons
    const qrBtn = document.getElementById("btn-hero-qr");
    if (qrBtn) qrBtn.style.display = (adminMode || perms.qrPay === "full") ? "" : "none";

    const repBtn = document.getElementById("btn-public-report");
    if (repBtn) repBtn.style.display = (adminMode || perms.reportIssue === "full") ? "" : "none";

    const pollBlock = document.getElementById("block-poll");
    if (pollBlock) {
      pollBlock.style.display = (adminMode || perms.poll !== "hidden") ? "" : "none";
      pollBlock.querySelectorAll(".poll-option-btn").forEach((b) => {
        b.disabled = !adminMode && perms.poll === "view_only";
      });
    }

    // Update Custom Tab Labels
    const lblMap = {
      "v131-nav-calendar": cfg.calendarTabLabel,
      "v131-nav-logbook": cfg.logbookTabLabel,
      "v131-nav-receipts": cfg.receiptTabLabel,
      "v131-nav-simulator": cfg.simulatorTabLabel
    };
    Object.entries(lblMap).forEach(([id, txt]) => {
      const el = document.getElementById(id);
      if (el && txt) el.textContent = txt;
    });
  }

  // ==================== 3. SMTE PORTAL (LOGIN + SELF PROFILE + PASSWORD + SYNCED INBOX) ====================
  function injectSmteGateButton() {
    const mainStep = document.getElementById("entry-step-main");
    if (!mainStep) return;
    const cfg = appState.featureConfig || {};
    let btn = document.getElementById("btn-entry-smte-portal");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btn-entry-smte-portal";
      btn.className = "btn-entry-smte";
      btn.onclick = openSmteLoginStep;
      const stuBtn = document.getElementById("btn-entry-student-main");
      if (stuBtn && stuBtn.nextSibling) mainStep.insertBefore(btn, stuBtn.nextSibling);
      else mainStep.appendChild(btn);
    }
    btn.textContent = cfg.smteBtnLabel || "🔬 เข้าสู่ระบบสำหรับนักเรียน SMTE";
    btn.style.display = cfg.smteLoginEnabled ? "flex" : "none";

    // Inject SMTE login form step in gate card
    if (!document.getElementById("entry-step-smte")) {
      const card = document.getElementById("entry-gate-card");
      if (card) {
        const div = document.createElement("div");
        div.id = "entry-step-smte";
        div.style.display = "none";
        div.innerHTML = `
          <div class="entry-logo-circle" style="background:linear-gradient(135deg,var(--v131-smte-color),#4f46e5);">🔬</div>
          <h2 class="entry-title-text">เข้าสู่ระบบนักเรียน SMTE</h2>
          <p class="entry-subtitle-text">เข้าถึงโปรไฟล์ส่วนตัว กล่องจดหมายซิงค์อีเมล ใบเสร็จดิจิทัล และโอน Wallet</p>
          <div class="form-group" style="text-align:left;">
            <label>ชื่อผู้ใช้ (Username)</label>
            <input type="text" id="smte-login-user" placeholder="เช่น smte01">
          </div>
          <div class="form-group" style="text-align:left;">
            <label>รหัสผ่าน (Password)</label>
            <input type="password" id="smte-login-pass" placeholder="กรอกรหัสผ่านส่วนตัว" onkeydown="if(event.key==='Enter') window.V131UI.submitSmteLogin()">
          </div>
          <button type="button" class="btn-entry-smte" onclick="window.V131UI.submitSmteLogin()">🔓 เข้าสู่ระบบ SMTE</button>
          <button type="button" class="btn-entry-admin-sub" onclick="window.V131UI.backFromSmte()">← กลับหน้าหลัก</button>
        `;
        card.appendChild(div);
      }
    }
  }

  function openSmteLoginStep() {
    if (typeof playSound === "function") playSound("click");
    document.getElementById("entry-step-main").style.display = "none";
    document.getElementById("entry-step-admin").style.display = "none";
    document.getElementById("entry-step-smte").style.display = "block";
    const u = document.getElementById("smte-login-user");
    if (u) setTimeout(() => u.focus(), 80);
  }

  function backFromSmte() {
    document.getElementById("entry-step-smte").style.display = "none";
    document.getElementById("entry-step-main").style.display = "block";
  }

  function submitSmteLogin() {
    core().ensureState();
    const u = (document.getElementById("smte-login-user").value || "").trim().toLowerCase();
    const p = (document.getElementById("smte-login-pass").value || "").trim();
    const acc = (appState.smteAccounts || []).find((a) => String(a.username).toLowerCase() === u && String(a.password) === p);
    if (!acc) {
      if (typeof playSound === "function") playSound("error");
      showToast("❌ ชื่อผู้ใช้หรือรหัสผ่าน SMTE ไม่ถูกต้อง");
      return;
    }
    if (acc.enabled === false) {
      showToast("🔒 บัญชีนี้ถูกปิดการใช้งานชั่วคราวโดยผู้ดูแลระบบ");
      return;
    }
    currentSmteAccount = acc;
    acc.lastLoginAt = new Date().toISOString();
    if (typeof enterAsStudent === "function") enterAsStudent();
    backFromSmte();
    const roleEl = document.getElementById("ui-bottom-role-text");
    if (roleEl) roleEl.textContent = `🔬 SMTE: ${acc.username}`;
    renderSmtePortalBadge();
    openSmtePortalModal();
    saveData(true);
  }

  function renderSmtePortalBadge() {
    const unreadCount = currentSmteAccount
      ? (appState.smteInbox || []).filter((m) => m.toStudentId === currentSmteAccount.studentId && !m.read).length
      : 0;
    let btn = document.getElementById("v131-smte-topbar-btn");
    if (!btn) {
      const actions = document.querySelector(".category-right-actions");
      if (actions) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.id = "v131-smte-topbar-btn";
        btn.className = "btn btn-sm";
        btn.style.background = "var(--v131-smte-color)";
        btn.onclick = openSmtePortalModal;
        actions.prepend(btn);
      }
    }
    if (btn) {
      if (currentSmteAccount) {
        btn.style.display = "inline-flex";
        btn.innerHTML = `🔬 โปรไฟล์ SMTE ${unreadCount > 0 ? `<span class="badge-count">${unreadCount}</span>` : ""}`;
      } else {
        btn.style.display = "none";
      }
    }
  }

  function openSmtePortalModal(activeSub = "inbox") {
    if (!currentSmteAccount) return;
    core().ensureState();
    const acc = (appState.smteAccounts || []).find((a) => a.id === currentSmteAccount.id) || currentSmteAccount;
    const st = (appState.students || []).find((s) => s.id === acc.studentId) || {};
    const wallet = core().getStudentWallet(acc.studentId);
    const inbox = (appState.smteInbox || []).filter((m) => m.toStudentId === acc.studentId);
    const receipts = (appState.receipts || []).filter((r) => r.studentId === acc.studentId);
    const canSelfEdit = acc.allowSelfEdit !== false;

    let modal = document.getElementById("v131-smte-portal-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "v131-smte-portal-modal";
      modal.className = "modal-backdrop";
      document.body.appendChild(modal);
    }

    const inboxHtml = inbox.length === 0
      ? `<div style="text-align:center; padding:24px; color:var(--text-muted);">📭 ยังไม่มีข้อความในกล่องจดหมายของคุณ</div>`
      : inbox.map((m) => `
          <div class="v131-inbox-item ${m.read ? "" : "unread"}" onclick="window.V131UI.markInboxRead('${esc(m.id)}')">
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
              <strong>${m.read ? "📩" : "🆕"} ${esc(m.subject)}</strong>
              <div>
                ${m.syncedEmail ? `<span class="v131-pill-tag v131-pill-email">📧 ซิงค์อีเมลแล้ว</span>` : ""}
                <span style="font-size:0.74rem; color:var(--text-muted);">${new Date(m.date).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</span>
              </div>
            </div>
            <div style="font-size:0.84rem; white-space:pre-line; color:var(--text-main);">${esc(m.body)}</div>
          </div>`).join("");

    const rcHtml = receipts.length === 0
      ? `<div style="text-align:center; padding:20px; color:var(--text-muted);">ยังไม่มีใบเสร็จรับเงินดิจิทัล</div>`
      : receipts.map((r) => `
          <div class="v131-ereceipt-card" style="margin-bottom:10px; padding:14px;">
            <div class="v131-stamp-seal">${esc(r.stampText).replace(/\n/g, "<br>")}</div>
            <div style="font-weight:800; color:var(--primary);">${esc(r.receiptNo)} • ${Number(r.amount).toLocaleString()} ฿</div>
            <div style="font-size:0.8rem; color:var(--text-muted);">${esc(r.settled)}</div>
            <div style="font-size:0.75rem; margin-top:4px;">ช่องทาง: ${r.channel === "bank" ? "🏦 ธนาคาร" : "💵 เงินสด"} (${esc(r.bank)})</div>
            <button type="button" class="btn btn-sm" style="margin-top:8px;" onclick="window.V131Core.downloadEReceiptPng('${esc(r.id)}')">🖼️ เซฟรูปใบเสร็จ (PNG)</button>
          </div>`).join("");

    const friendOptions = (appState.students || [])
      .filter((s) => s.id !== acc.studentId)
      .map((s) => `<option value="${s.id}">เลขที่ ${s.no} - ${esc(s.name)}</option>`).join("");

    modal.innerHTML = `
      <div class="modal-box" style="max-width:740px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px;">
          <div>
            <h3 style="margin:0;">🔬 บัญชีนักเรียน SMTE — ${esc(st.name || acc.username)}</h3>
            <div style="font-size:0.8rem; color:var(--text-muted);">@${esc(acc.username)} • เลขที่ ${st.no || "-"} • Wallet คงเหลือ <strong style="color:var(--primary);">${wallet.toLocaleString()} ฿</strong></div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="closeModal('v131-smte-portal-modal')">✕ ปิด</button>
        </div>

        <div class="studio-subtabs" style="margin-bottom:14px;">
          <button type="button" class="studio-subbtn ${activeSub === "inbox" ? "active" : ""}" onclick="window.V131UI.openSmtePortal('inbox')">📬 กล่องจดหมาย (${inbox.filter(x => !x.read).length})</button>
          <button type="button" class="studio-subbtn ${activeSub === "profile" ? "active" : ""}" onclick="window.V131UI.openSmtePortal('profile')">⚙️ ตั้งค่าโปรไฟล์ &amp; รหัสผ่าน</button>
          <button type="button" class="studio-subbtn ${activeSub === "wallet" ? "active" : ""}" onclick="window.V131UI.openSmtePortal('wallet')">💸 โอน Wallet ให้เพื่อน</button>
          <button type="button" class="studio-subbtn ${activeSub === "receipts" ? "active" : ""}" onclick="window.V131UI.openSmtePortal('receipts')">🧾 ใบเสร็จของฉัน (${receipts.length})</button>
        </div>

        ${activeSub === "inbox" ? `
          <div>
            <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:10px;">ข้อความตอบกลับและประกาศจากแอดมินจะแสดงที่นี่และซิงค์กับอีเมล <strong>${esc(st.email || "ยังไม่ได้ผูกอีเมล")}</strong></p>
            ${inboxHtml}
          </div>` : ""}

        ${activeSub === "profile" ? `
          <div>
            ${!canSelfEdit ? `<div class="v130-diag-box v130-diag-warn" style="margin-bottom:10px;">🔒 แอดมินล็อกการแก้ไขโปรไฟล์ของบัญชีนี้ชั่วคราว</div>` : ""}
            <div class="grid-2">
              <div class="form-group">
                <label>ชื่อเล่น</label>
                <input type="text" id="smte-self-nick" value="${esc(st.nickname || "")}" ${canSelfEdit ? "" : "disabled"}>
              </div>
              <div class="form-group">
                <label>อีเมลส่วนตัว (ใช้ซิงค์กล่องจดหมาย)</label>
                <input type="email" id="smte-self-email" value="${esc(st.email || "")}" ${canSelfEdit ? "" : "disabled"}>
              </div>
            </div>
            <div class="form-group">
              <label>คำแนะนำตัว (Profile Bio)</label>
              <input type="text" id="smte-self-bio" value="${esc(acc.profileBio || "")}" ${canSelfEdit ? "" : "disabled"}>
            </div>
            <div class="grid-2">
              <div class="form-group">
                <label>🔑 เปลี่ยนรหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)</label>
                <input type="password" id="smte-self-pass" placeholder="รหัสผ่านใหม่..." ${canSelfEdit ? "" : "disabled"}>
              </div>
              <div class="form-group">
                <label>🎨 สีประจำโปรไฟล์</label>
                <input type="color" id="smte-self-color" value="${esc(acc.profileColor || "#6366f1")}" ${canSelfEdit ? "" : "disabled"}>
              </div>
            </div>
            ${canSelfEdit ? `<button type="button" class="btn" onclick="window.V131UI.saveSmteSelfProfile()">💾 บันทึกโปรไฟล์ส่วนตัว</button>` : ""}
          </div>` : ""}

        ${activeSub === "wallet" ? `
          <div>
            <div class="v130-wallet-card" style="margin-bottom:12px;">
              <div>💳 ยอดเครดิตคงเหลือใน Wallet ของคุณ: <strong style="font-size:1.25rem; color:var(--primary);">${wallet.toLocaleString()} ฿</strong></div>
              <p style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">เมื่อโอนให้เพื่อน ระบบจะนำไปตัดยอดค้างในตารางเก็บเงินห้องของเพื่อนให้อัตโนมัติทันที</p>
            </div>
            <div class="grid-2">
              <div class="form-group">
                <label>เลือกเพื่อนที่ต้องการโอนช่วยจ่าย</label>
                <select id="smte-p2p-to">${friendOptions}</select>
              </div>
              <div class="form-group">
                <label>จำนวนเงินที่จะโอน (บาท)</label>
                <input type="number" id="smte-p2p-amt" min="1" max="${wallet}" placeholder="เช่น 20">
              </div>
            </div>
            <div class="form-group">
              <label>ข้อความถึงเพื่อน (ไม่บังคับ)</label>
              <input type="text" id="smte-p2p-note" placeholder="เช่น ช่วยจ่ายค่าห้องสัปดาห์นี้ให้แล้วนะ">
            </div>
            <button type="button" class="btn" onclick="window.V131UI.execSmteWalletTransfer()">💸 ยืนยันโอนเครดิต &amp; ตัดยอดให้เพื่อน</button>
          </div>` : ""}

        ${activeSub === "receipts" ? `<div>${rcHtml}</div>` : ""}
      </div>
    `;
    modal.classList.add("open");
  }

  function markInboxRead(msgId) {
    const m = (appState.smteInbox || []).find((x) => x.id === msgId);
    if (m && !m.read) {
      m.read = true;
      saveData(true);
      renderSmtePortalBadge();
      openSmtePortalModal("inbox");
    }
  }

  function saveSmteSelfProfile() {
    if (!currentSmteAccount) return;
    const acc = (appState.smteAccounts || []).find((a) => a.id === currentSmteAccount.id);
    if (!acc || acc.allowSelfEdit === false) return showToast("🔒 แอดมินปิดสิทธิ์การแก้ไขโปรไฟล์ของบัญชีนี้ไว้");
    const st = (appState.students || []).find((s) => s.id === acc.studentId);
    if (st) {
      st.nickname = document.getElementById("smte-self-nick").value.trim();
      st.email = document.getElementById("smte-self-email").value.trim();
    }
    acc.profileBio = document.getElementById("smte-self-bio").value.trim();
    acc.profileColor = document.getElementById("smte-self-color").value;
    const newPass = document.getElementById("smte-self-pass").value.trim();
    if (newPass) {
      if (newPass.length < 4) return showToast("⚠️ รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร");
      acc.password = newPass;
    }
    saveData(true);
    playSound("success");
    showToast("✅ บันทึกการตั้งค่าโปรไฟล์ส่วนตัวเรียบร้อยแล้ว!");
    openSmtePortalModal("profile");
  }

  function execSmteWalletTransfer() {
    if (!currentSmteAccount) return;
    const toId = Number(document.getElementById("smte-p2p-to").value);
    const amt = Number(document.getElementById("smte-p2p-amt").value);
    const note = document.getElementById("smte-p2p-note").value.trim();
    const res = core().transferWalletToFriend(currentSmteAccount.studentId, toId, amt, true, note);
    if (!res.ok) return showToast("❌ " + res.message);
    playSound("success");
    showToast(`✅ โอนเครดิต ${amt}฿ ให้เพื่อนและตัดยอดในตารางเก็บเงินเรียบร้อย!`);
    openSmtePortalModal("wallet");
  }

  // ==================== 4. INJECT NEW NAVIGATION TABS & SECTIONS ====================
  function ensureNewPagesInjected() {
    const navTabs = document.querySelector(".nav-tabs");
    const mainEl = document.querySelector("main.container");
    if (!navTabs || !mainEl) return;

    const tabsToAdd = [
      { btnId: "v131-nav-calendar", tab: "v131-calendar", label: "📅 ปฏิทินการเงิน", adminOnly: false },
      { btnId: "v131-nav-logbook", tab: "v131-logbook", label: "📓 สมุดบันทึกห้อง", adminOnly: false },
      { btnId: "v131-nav-receipts", tab: "v131-receipts", label: "🧾 ใบเสร็จ & Wallet", adminOnly: false },
      { btnId: "v131-nav-simulator", tab: "v131-simulator", label: "🧮 จำลองงบประมาณ", adminOnly: true }
    ];

    tabsToAdd.forEach((t) => {
      if (!document.getElementById(t.btnId)) {
        const b = document.createElement("button");
        b.type = "button";
        b.id = t.btnId;
        b.className = "nav-btn" + (t.adminOnly ? " admin-only" : "");
        b.setAttribute("data-tab", t.tab);
        b.textContent = t.label;
        b.onclick = () => {
          switchTab(t.tab, b);
          renderAllV131Pages();
        };
        navTabs.appendChild(b);
      }
      if (!document.getElementById("page-" + t.tab)) {
        const sec = document.createElement("section");
        sec.id = "page-" + t.tab;
        sec.className = "page-section" + (t.adminOnly ? " admin-only" : "");
        mainEl.appendChild(sec);
      }
    });

    // Inject Excel Export Button into Collection & Ledger toolbars
    const colBtnBar = document.querySelector("#page-collect .no-print > div:last-child");
    if (colBtnBar && !document.getElementById("v131-btn-xlsx-collect")) {
      const xBtn = document.createElement("button");
      xBtn.type = "button";
      xBtn.id = "v131-btn-xlsx-collect";
      xBtn.className = "btn btn-sm admin-only";
      xBtn.style.background = "#15803d";
      xBtn.textContent = "📊 ส่งออก Excel (.xlsx) 4 ชีต";
      xBtn.onclick = () => core().exportMultiSheetExcel();
      colBtnBar.appendChild(xBtn);
    }

    // Inject Cash/Bank Channel Selector in Ledger Add Form & Cash/Bank Split Summary
    const ledgerCard = document.querySelector("#page-ledger .card");
    if (ledgerCard && !document.getElementById("v131-cash-bank-strip")) {
      const strip = document.createElement("div");
      strip.id = "v131-cash-bank-strip";
      strip.className = "v130-wallet-grid";
      ledgerCard.insertBefore(strip, ledgerCard.children[1]);
    }
    const txTypeEl = document.getElementById("tx-type");
    if (txTypeEl && !document.getElementById("v131-tx-channel")) {
      const wrap = document.createElement("div");
      wrap.innerHTML = `
        <label style="font-size:0.8rem;">ช่องทางเงิน (สด/โอน)</label>
        <select id="v131-tx-channel">
          <option value="cash">💵 เงินสด (Cash)</option>
          <option value="bank">🏦 โอนธนาคาร (Bank)</option>
        </select>
      `;
      txTypeEl.parentElement.parentElement.insertBefore(wrap, txTypeEl.parentElement.nextSibling);
    }
  }

  // Hook addTransaction so newly added transactions save cash/bank channel!
  function hookLedgerChannelAndControls() {
    if (window._v131LedgerHooked) return;
    window._v131LedgerHooked = true;
    const origAddTx = window.addTransaction;
    if (typeof origAddTx === "function") {
      window.addTransaction = function () {
        const ch = (document.getElementById("v131-tx-channel") && document.getElementById("v131-tx-channel").value) || "cash";
        const beforeLen = (appState.transactions || []).length;
        origAddTx.apply(this, arguments);
        if ((appState.transactions || []).length > beforeLen) {
          // Attach channel to the newest transaction
          const newest = appState.transactions[appState.transactions.length - 1];
          if (newest) newest.channel = ch;
          saveData(true);
        }
      };
    }
  }

  function renderCashBankSplitStrip() {
    const strip = document.getElementById("v131-cash-bank-strip");
    if (!strip || !core()) return;
    const cfg = appState.featureConfig || {};
    strip.style.display = cfg.cashBankSplitEnabled ? "grid" : "none";
    const s = core().computeCashBankBalances();
    strip.innerHTML = `
      <div class="v130-wallet-card" style="border-left:5px solid #16a34a;">
        <div style="font-size:0.78rem; color:var(--text-muted);">💵 ยอดเงินสดในมือ (Cash)</div>
        <div style="font-size:1.35rem; font-weight:800; color:#16a34a;">${s.cashNet.toLocaleString()} ฿</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">รับ ${s.cashIn.toLocaleString()} • จ่าย ${s.cashOut.toLocaleString()}</div>
      </div>
      <div class="v130-wallet-card" style="border-left:5px solid #2563eb;">
        <div style="font-size:0.78rem; color:var(--text-muted);">🏦 ยอดเงินในบัญชีธนาคาร (Bank)</div>
        <div style="font-size:1.35rem; font-weight:800; color:#2563eb;">${s.bankNet.toLocaleString()} ฿</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">รับ ${s.bankIn.toLocaleString()} • จ่าย ${s.bankOut.toLocaleString()} (รวมสลิปอนุมัติ)</div>
      </div>
      <div class="v130-wallet-card" style="border-left:5px solid #10b981;">
        <div style="font-size:0.78rem; color:var(--text-muted);">💳 เครดิต Wallet นักเรียนสะสม</div>
        <div style="font-size:1.35rem; font-weight:800; color:#059669;">${s.walletTotal.toLocaleString()} ฿</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">ใช้โอนช่วยเพื่อน/ตัดยอดรอบถัดไปได้</div>
      </div>
      ${isAdmin ? `
      <div class="v130-wallet-card" style="display:flex; flex-direction:column; justify-content:center; gap:6px;">
        <button type="button" class="btn btn-sm" style="background:#15803d; justify-content:center;" onclick="window.V131Core.exportMultiSheetExcel()">📊 ส่งออก Excel (.xlsx) 4 ชีต</button>
        <button type="button" class="btn btn-outline btn-sm" style="justify-content:center;" onclick="window.V131UI.openCashBankBatchModal()">⚙️ ตั้งค่าแยกเงินสด/โอนรายรายการ</button>
      </div>` : ""}
    `;
  }

  function openCashBankBatchModal() {
    if (!isAdmin) return;
    let modal = document.getElementById("v131-cashbank-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "v131-cashbank-modal";
      modal.className = "modal-backdrop";
      document.body.appendChild(modal);
    }
    const rows = (appState.transactions || []).map((tx) => `
      <tr>
        <td>${esc(tx.date || "-")}</td>
        <td>${esc(tx.title || "")}</td>
        <td style="text-align:right;">${Number(tx.amount || 0).toLocaleString()} ฿</td>
        <td>
          <select onchange="window.V131UI.setTxChannel(${tx.id}, this.value)" style="padding:4px 8px; font-size:0.8rem;">
            <option value="cash" ${tx.channel !== "bank" ? "selected" : ""}>💵 เงินสด</option>
            <option value="bank" ${tx.channel === "bank" ? "selected" : ""}>🏦 โอนธนาคาร</option>
          </select>
        </td>
      </tr>`).join("");

    modal.innerHTML = `
      <div class="modal-box" style="max-width:650px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3>🏦 ตั้งค่าแยกประเภทเงินสด (Cash) หรือ โอนธนาคาร (Bank)</h3>
          <button type="button" class="btn btn-outline btn-sm" onclick="closeModal('v131-cashbank-modal')">✕ ปิด</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead><tr><th>วันที่</th><th>รายการ</th><th style="text-align:right;">ยอดเงิน</th><th>ช่องทางเงิน</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="4" style="text-align:center;">ยังไม่มีรายการ</td></tr>`}</tbody>
          </table>
        </div>
      </div>
    `;
    modal.classList.add("open");
  }

  function setTxChannel(txId, ch) {
    if (!isAdmin) return;
    const tx = (appState.transactions || []).find((t) => t.id === txId);
    if (tx) {
      tx.channel = ch === "bank" ? "bank" : "cash";
      saveData(true);
      renderCashBankSplitStrip();
      showToast("✅ อัปเดตช่องทางเงินเรียบร้อย");
    }
  }

  // ==================== 5. EDITABLE FINANCIAL CALENDAR (ADMIN ADD / EDIT / DELETE) ====================
  function renderCalendarPage() {
    const sec = document.getElementById("page-v131-calendar");
    if (!sec) return;
    const y = currentCalDate.getFullYear();
    const m = currentCalDate.getMonth();
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const monthName = currentCalDate.toLocaleDateString("th-TH", { month: "long", year: "numeric" });
    const todayIso = new Date().toISOString().split("T")[0];

    // Collect automatic due dates from parts + custom admin calendar events
    const eventMap = {};
    (appState.parts || []).forEach((part) => {
      const cnt = Number(part.sessions) || 1;
      for (let i = 1; i <= cnt; i++) {
        const d = getSessionDate(part, i);
        if (d) {
          if (!eventMap[d]) eventMap[d] = [];
          eventMap[d].push({ id: null, title: `เก็บเงิน ${getSessionLabel(part, i)} (${getSessionRequiredAmount(part, i)}฿)`, type: "collect", auto: true });
        }
      }
    });
    (appState.calendarEvents || []).forEach((ev) => {
      if (!eventMap[ev.date]) eventMap[ev.date] = [];
      eventMap[ev.date].push(ev);
    });

    const daysHead = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."].map((d) => `<div class="v130-cal-head">${d}</div>`).join("");
    let cellsHtml = "";
    for (let i = 0; i < firstDay; i++) cellsHtml += `<div class="v130-cal-cell" style="opacity:0.35;"></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const evs = eventMap[iso] || [];
      const tags = evs.map((ev) => `
        <div class="v130-cal-tag ${esc(ev.type || "activity")}" title="${esc(ev.title)}" ${!ev.auto && isAdmin ? `onclick="window.V131UI.editCalendarEvent('${esc(ev.id)}')"` : ""}>
          ${esc(ev.title)}
        </div>`).join("");
      cellsHtml += `
        <div class="v130-cal-cell ${iso === todayIso ? "today" : ""}">
          <div style="font-weight:700; display:flex; justify-content:space-between;">
            <span>${d}</span>
            ${isAdmin ? `<span style="cursor:pointer; opacity:0.55;" title="เพิ่มกิจกรรมวันนี้" onclick="window.V131UI.openCalEditor('${iso}')">＋</span>` : ""}
          </div>
          ${tags}
        </div>`;
    }

    const customList = (appState.calendarEvents || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));

    sec.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <h3>📅 ปฏิทินการเงินและกิจกรรมห้องเรียน — ${monthName}</h3>
            <p style="font-size:0.83rem; color:var(--text-muted);">แสดงวันเก็บเงินอัตโนมัติจากทุกหมวดหมู่ พร้อมกิจกรรมที่แอดมินเพิ่มและปรับแต่งเองได้</p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.V131UI.shiftCal(-1)">◀ เดือนก่อน</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.V131UI.shiftCal(0)">วันนี้</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.V131UI.shiftCal(1)">เดือนถัดไป ▶</button>
            ${isAdmin ? `<button type="button" class="btn btn-sm" onclick="window.V131UI.openCalEditor('${todayIso}')">➕ เพิ่มกิจกรรมในปฏิทิน</button>` : ""}
          </div>
        </div>
        <div class="v130-cal-grid">${daysHead}${cellsHtml}</div>
        ${isAdmin && customList.length > 0 ? `
          <div style="margin-top:16px; padding-top:12px; border-top:1px solid var(--border-color);">
            <h4 style="font-size:0.9rem; margin-bottom:8px;">🗓️ รายการกิจกรรมที่แอดมินกำหนดเอง (คลิกแก้ไขหรือลบได้)</h4>
            ${customList.map((ev) => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:7px 10px; border:1px solid var(--border-color); border-radius:10px; margin-bottom:6px; font-size:0.84rem;">
                <div><span class="v130-cal-tag ${esc(ev.type)}">${esc(ev.date)}</span> <strong>${esc(ev.title)}</strong></div>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="window.V131UI.editCalendarEvent('${esc(ev.id)}')">✏️</button>
                  <button type="button" class="btn btn-danger btn-sm" onclick="window.V131UI.deleteCalendarEvent('${esc(ev.id)}')">🗑️</button>
                </div>
              </div>`).join("")}
          </div>` : ""}
      </div>
    `;
  }

  function openCalEditor(dateIso, existingEv = null) {
    if (!isAdmin) return;
    let modal = document.getElementById("v131-cal-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "v131-cal-modal";
      modal.className = "modal-backdrop";
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div class="modal-box" style="max-width:460px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3>📅 ${existingEv ? "แก้ไขกิจกรรมปฏิทิน" : "เพิ่มกิจกรรมใหม่ในปฏิทิน"}</h3>
          <button type="button" class="btn btn-outline btn-sm" onclick="closeModal('v131-cal-modal')">✕</button>
        </div>
        <input type="hidden" id="v131-cal-id" value="${esc(existingEv ? existingEv.id : "")}">
        <div class="form-group"><label>วันที่</label><input type="date" id="v131-cal-date" value="${esc(existingEv ? existingEv.date : dateIso)}"></div>
        <div class="form-group"><label>ชื่อกิจกรรม / กำหนดการ</label><input type="text" id="v131-cal-title" value="${esc(existingEv ? existingEv.title : "")}" placeholder="เช่น กำหนดจ่ายค่าเสื้อกีฬาสี"></div>
        <div class="form-group">
          <label>ประเภทสีป้าย</label>
          <select id="v131-cal-type">
            <option value="collect" ${existingEv && existingEv.type === "collect" ? "selected" : ""}>🟢 วันเก็บเงินห้อง</option>
            <option value="deadline" ${existingEv && existingEv.type === "deadline" ? "selected" : ""}>🔴 วันครบกำหนดชำระ (Deadline)</option>
            <option value="activity" ${existingEv && existingEv.type === "activity" ? "selected" : ""}>🔵 กิจกรรมห้องเรียน / งานโรงเรียน</option>
            <option value="holiday" ${existingEv && existingEv.type === "holiday" ? "selected" : ""}>🟡 วันหยุด / แจ้งเตือนสำคัญ</option>
            <option value="exam" ${existingEv && existingEv.type === "exam" ? "selected" : ""}>🟣 วันสอบ / ส่งงานสำคัญ</option>
          </select>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:8px;">
          ${existingEv ? `<button type="button" class="btn btn-danger btn-sm" onclick="window.V131UI.deleteCalendarEvent('${esc(existingEv.id)}'); closeModal('v131-cal-modal');">🗑️ ลบ</button>` : ""}
          <button type="button" class="btn" onclick="window.V131UI.saveCalEvent()">💾 บันทึกปฏิทิน</button>
        </div>
      </div>
    `;
    modal.classList.add("open");
  }

  function saveCalEvent() {
    if (!isAdmin) return;
    const id = document.getElementById("v131-cal-id").value;
    const date = document.getElementById("v131-cal-date").value;
    const title = document.getElementById("v131-cal-title").value.trim();
    const type = document.getElementById("v131-cal-type").value;
    if (!date || !title) return showToast("⚠️ กรุณากรอกวันที่และชื่อกิจกรรม");
    if (id) {
      const target = (appState.calendarEvents || []).find((e) => e.id === id);
      if (target) { target.date = date; target.title = title; target.type = type; }
    } else {
      appState.calendarEvents.push({ id: "cal_" + Date.now(), date, title, type });
    }
    closeModal("v131-cal-modal");
    saveData(true);
    renderCalendarPage();
    showToast("✅ บันทึกปฏิทินเรียบร้อยแล้ว");
  }

  function deleteCalendarEvent(id) {
    if (!isAdmin) return;
    appState.calendarEvents = (appState.calendarEvents || []).filter((e) => e.id !== id);
    saveData(true);
    renderCalendarPage();
    showToast("🗑️ ลบกิจกรรมออกจากปฏิทินแล้ว");
  }

  // ==================== 6. CLASS LOGBOOK (สมุดบันทึกเหตุการณ์ประจำวัน) ====================
  function renderLogbookPage() {
    const sec = document.getElementById("page-v131-logbook");
    if (!sec) return;
    const logs = (appState.classLogbook || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const todayIso = new Date().toISOString().split("T")[0];

    sec.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <h3>📓 สมุดบันทึกเหตุการณ์ประจำวัน (Class Logbook)</h3>
            <p style="font-size:0.84rem; color:var(--text-muted);">บันทึกกิจกรรมพิเศษประจำวัน รายชื่อผู้ได้รับรางวัล ประกาศและเรื่องแจ้งเตือนสำคัญในห้องเรียน</p>
          </div>
        </div>

        ${isAdmin ? `
          <div class="surface-panel" style="background:var(--surface-soft); border:1.5px solid var(--border-color); border-radius:14px; padding:14px; margin-bottom:16px;">
            <h4 style="font-size:0.92rem; margin-bottom:8px;">✍️ เพิ่มบันทึกเหตุการณ์ใหม่</h4>
            <div class="grid-3">
              <div class="form-group"><label>วันที่</label><input type="date" id="v131-log-date" value="${todayIso}"></div>
              <div class="form-group">
                <label>หมวดหมู่บันทึก</label>
                <select id="v131-log-cat">
                  <option value="🏆 รางวัลและความภาคภูมิใจ">🏆 รางวัลและความภาคภูมิใจ</option>
                  <option value="🎉 กิจกรรมพิเศษของห้อง">🎉 กิจกรรมพิเศษของห้อง</option>
                  <option value="📢 แจ้งเตือน / นัดหมายสำคัญ">📢 แจ้งเตือน / นัดหมายสำคัญ</option>
                  <option value="📝 บันทึกทั่วไปประจำวัน">📝 บันทึกทั่วไปประจำวัน</option>
                </select>
              </div>
              <div class="form-group"><label>หัวข้อเหตุการณ์</label><input type="text" id="v131-log-title" placeholder="เช่น ทีมโครงงานห้องเราได้รับรางวัลชนะเลิศ"></div>
            </div>
            <div class="form-group"><label>รายละเอียด</label><textarea id="v131-log-detail" rows="2" placeholder="บันทึกรายละเอียด ชื่อเพื่อน หรือข้อควรจำ..."></textarea></div>
            <button type="button" class="btn btn-sm" onclick="window.V131UI.addLogbookEntry()">💾 บันทึกลงสมุดห้อง</button>
          </div>` : ""}

        ${logs.length === 0
          ? `<div style="text-align:center; padding:30px; color:var(--text-muted);">ยังไม่มีบันทึกเหตุการณ์ในสมุดห้อง</div>`
          : logs.map((item) => `
            <div class="v131-logbook-card">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                <div>
                  <span class="v131-pill-tag v131-pill-email">${esc(item.category)}</span>
                  <span style="font-size:0.78rem; color:var(--text-muted); margin-left:6px;">📅 ${esc(item.date)}</span>
                  <h4 style="margin:6px 0 4px; font-size:1rem;">${esc(item.title)}</h4>
                  <p style="font-size:0.86rem; color:var(--text-muted); white-space:pre-line;">${esc(item.detail)}</p>
                </div>
                ${isAdmin ? `<button type="button" class="btn btn-danger btn-sm" onclick="window.V131UI.deleteLogbookEntry('${esc(item.id)}')">🗑️</button>` : ""}
              </div>
            </div>`).join("")}
      </div>
    `;
  }

  function addLogbookEntry() {
    if (!isAdmin) return;
    const date = document.getElementById("v131-log-date").value;
    const category = document.getElementById("v131-log-cat").value;
    const title = document.getElementById("v131-log-title").value.trim();
    const detail = document.getElementById("v131-log-detail").value.trim();
    if (!title) return showToast("⚠️ กรุณากรอกหัวข้อบันทึก");
    appState.classLogbook.unshift({ id: "log_" + Date.now(), date, category, title, detail });
    saveData(true);
    renderLogbookPage();
    playSound("success");
    showToast("📓 บันทึกเหตุการณ์ลงสมุดห้องแล้ว!");
  }

  function deleteLogbookEntry(id) {
    if (!isAdmin) return;
    appState.classLogbook = (appState.classLogbook || []).filter((x) => x.id !== id);
    saveData(true);
    renderLogbookPage();
  }

  // ==================== 7. WHAT-IF BUDGET SIMULATOR (โหมดจำลองงบประมาณ) ====================
  function renderSimulatorPage() {
    const sec = document.getElementById("page-v131-simulator");
    if (!sec) return;
    const split = core().computeCashBankBalances();
    const totalSimSpend = simItems.reduce((s, x) => s + ((Number(x.unitCost) || 0) * (Number(x.qty) || 0)), 0);
    const projectedRemain = split.totalNet - totalSimSpend;
    const totalArrears = (appState.students || []).reduce((s, st) => s + getStudentArrearsList(st.id, "all", "due").reduce((a, b) => a + b.amount, 0), 0);
    const projectedWithArrears = projectedRemain + totalArrears;

    sec.innerHTML = `
      <div class="card">
        <h3>🧮 โหมดจำลองงบประมาณ (What-If Budget Simulator)</h3>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;">
          ทดลองคำนวณการใช้เงินล่วงหน้า เช่น "ถ้าจัดงานเลี้ยงคนละ 150 บาท เงินห้องจะเหลือเท่าไหร่" โดยไม่กระทบยอดบัญชีจริง
        </p>

        <div class="v131-sim-summary">
          <div class="v130-wallet-card">
            <div style="font-size:0.78rem; color:var(--text-muted);">💰 เงินคงเหลือจริงปัจจุบัน</div>
            <div style="font-size:1.35rem; font-weight:800; color:var(--primary);">${split.totalNet.toLocaleString()} ฿</div>
          </div>
          <div class="v130-wallet-card">
            <div style="font-size:0.78rem; color:var(--text-muted);">🧪 ยอดค่าใช้จ่ายจำลองรวม</div>
            <div style="font-size:1.35rem; font-weight:800; color:#dc2626;">- ${totalSimSpend.toLocaleString()} ฿</div>
          </div>
          <div class="v130-wallet-card" style="border:2px solid ${projectedRemain >= 0 ? "#10b981" : "#ef4444"};">
            <div style="font-size:0.78rem; color:var(--text-muted);">📊 คงเหลือหลังหักงบจำลอง</div>
            <div style="font-size:1.35rem; font-weight:800; color:${projectedRemain >= 0 ? "#059669" : "#dc2626"};">${projectedRemain.toLocaleString()} ฿</div>
            <div style="font-size:0.72rem; color:var(--text-muted);">${projectedRemain < 0 ? `⚠️ งบติดลบ! ต้องเก็บเพิ่มคนละ ~${Math.ceil(Math.abs(projectedRemain) / Math.max(1, appState.students.length))} ฿` : "✅ งบประมาณเพียงพอ"}</div>
          </div>
          <div class="v130-wallet-card">
            <div style="font-size:0.78rem; color:var(--text-muted);">✨ หากเก็บยอดค้างได้ครบด้วย</div>
            <div style="font-size:1.35rem; font-weight:800; color:#0284c7;">${projectedWithArrears.toLocaleString()} ฿</div>
          </div>
        </div>

        <div class="table-responsive" style="margin-bottom:12px;">
          <table>
            <thead><tr><th>รายการจำลองการใช้เงิน</th><th style="width:130px;">ราคา/หน่วย (฿)</th><th style="width:110px;">จำนวนคน/ชิ้น</th><th style="width:130px; text-align:right;">รวมเป็นเงิน</th><th style="width:65px;">ลบ</th></tr></thead>
            <tbody>
              ${simItems.map((it) => `
                <tr>
                  <td><input type="text" value="${esc(it.label)}" oninput="window.V131UI.updateSim(${it.id},'label',this.value)"></td>
                  <td><input type="number" value="${it.unitCost}" min="0" oninput="window.V131UI.updateSim(${it.id},'unitCost',this.value)"></td>
                  <td><input type="number" value="${it.qty}" min="1" oninput="window.V131UI.updateSim(${it.id},'qty',this.value)"></td>
                  <td style="text-align:right; font-weight:700;">${((Number(it.unitCost) || 0) * (Number(it.qty) || 0)).toLocaleString()} ฿</td>
                  <td><button type="button" class="btn btn-danger btn-sm" onclick="window.V131UI.removeSim(${it.id})">✕</button></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
        <button type="button" class="btn btn-sm" onclick="window.V131UI.addSimRow()">➕ เพิ่มรายการจำลอง</button>
      </div>
    `;
  }

  // ==================== 8. RECEIPTS & P2P WALLET PAGE ====================
  function renderReceiptsAndWalletPage() {
    const sec = document.getElementById("page-v131-receipts");
    if (!sec) return;
    const perms = appState.studentPermissions || {};
    const allowTransfer = isAdmin || (appState.featureConfig.walletP2pEnabled && perms.walletTransfer === "full");
    const studentOpts = (appState.students || []).map((s) => `<option value="${s.id}">เลขที่ ${s.no} - ${esc(s.name)} (Wallet: ${core().getStudentWallet(s.id)}฿)</option>`).join("");
    const selStudentId = Number(document.getElementById("v131-rc-filter-st")?.value || (currentSmteAccount && currentSmteAccount.studentId) || 0);
    const receipts = (appState.receipts || []).filter((r) => !selStudentId || r.studentId === selStudentId);

    sec.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>🧾 ใบเสร็จรับเงินดิจิทัลพร้อมลายเซ็น (E-Receipt)</h3>
          <p style="font-size:0.83rem; color:var(--text-muted); margin-bottom:10px;">ออกให้อัตโนมัติเมื่อสลิปผ่านการอนุมัติ กดเซฟเป็นรูป PNG เก็บไว้เป็นหลักฐานได้ทันที</p>
          <div class="form-group">
            <label>กรองตามชื่อนักเรียน</label>
            <select id="v131-rc-filter-st" onchange="window.V131UI.renderReceiptsPage()">
              <option value="0">-- แสดงใบเสร็จทั้งหมด (${(appState.receipts || []).length} ใบ) --</option>
              ${studentOpts}
            </select>
          </div>
          <div style="max-height:460px; overflow-y:auto;">
            ${receipts.length === 0
              ? `<div style="text-align:center; padding:24px; color:var(--text-muted);">ยังไม่มีใบเสร็จในรายการนี้</div>`
              : receipts.map((r) => `
                <div class="v131-ereceipt-card" style="margin-bottom:12px;">
                  <div class="v131-stamp-seal">${esc(r.stampText).replace(/\n/g, "<br>")}</div>
                  <div style="font-size:0.75rem; font-family:monospace; color:var(--text-muted);">${esc(r.receiptNo)} • ${new Date(r.date).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</div>
                  <div style="font-weight:800; font-size:1.05rem; margin:3px 0;">${esc(r.studentName)} — <span style="color:#059669;">${Number(r.amount).toLocaleString()} ฿</span></div>
                  <div style="font-size:0.8rem; color:var(--text-muted);">${esc(r.settled)}</div>
                  <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm" onclick="window.V131Core.downloadEReceiptPng('${esc(r.id)}')">🖼️ เซฟรูปใบเสร็จ (PNG)</button>
                  </div>
                </div>`).join("")}
          </div>
        </div>

        <div class="card">
          <h3>💸 โอนเครดิต Wallet ให้เพื่อน (Peer-to-Peer Transfer)</h3>
          <p style="font-size:0.83rem; color:var(--text-muted); margin-bottom:12px;">โอนเงินส่วนเกินใน Wallet ไปช่วยชำระค่าเงินห้องให้เพื่อน ระบบตัดยอดค้างในหน้าเก็บเงินห้องให้อัตโนมัติ</p>
          ${allowTransfer ? `
            <div class="form-group"><label>ผู้โอนเครดิต (ต้องมียอดใน Wallet)</label><select id="v131-p2p-from">${studentOpts}</select></div>
            <div class="form-group"><label>เพื่อนผู้รับ (ระบบตัดยอดค้างให้ทันที)</label><select id="v131-p2p-to">${studentOpts}</select></div>
            <div class="grid-2">
              <div class="form-group"><label>จำนวนเงิน (บาท)</label><input type="number" id="v131-p2p-amount" min="1" placeholder="20"></div>
              <div class="form-group"><label>หมายเหตุ</label><input type="text" id="v131-p2p-note" placeholder="ช่วยจ่ายค่าห้อง"></div>
            </div>
            <button type="button" class="btn" style="width:100%; justify-content:center;" onclick="window.V131UI.execPublicWalletTransfer()">💸 โอนเครดิตและตัดยอดให้เพื่อน</button>
          ` : `<div class="v131-viewonly-banner">👁️ โหมดดูอย่างเดียว: แอดมินปิดปุ่มโอน Wallet ชั่วคราวสำหรับนักเรียนทั่วไป</div>`}

          <h4 style="font-size:0.88rem; margin:16px 0 8px;">📜 ประวัติการโอนเครดิต Wallet ล่าสุด</h4>
          <div style="max-height:220px; overflow-y:auto;">
            ${(appState.walletTransfers || []).length === 0
              ? `<div style="font-size:0.8rem; color:var(--text-muted);">ยังไม่มีประวัติการโอนเครดิต</div>`
              : appState.walletTransfers.slice(0, 15).map((t) => `
                <div style="padding:8px 10px; border:1px solid var(--border-color); border-radius:10px; margin-bottom:6px; font-size:0.8rem;">
                  <strong>${esc(t.fromName)}</strong> ➔ <strong>${esc(t.toName)}</strong> (<strong style="color:var(--primary);">${Number(t.amount).toLocaleString()} ฿</strong>)<br>
                  <span style="color:var(--text-muted);">${esc(t.settled)}</span>
                </div>`).join("")}
          </div>
        </div>
      </div>
    `;
    if (selStudentId) {
      const sel = document.getElementById("v131-rc-filter-st");
      if (sel) sel.value = String(selStudentId);
    }
  }

  function execPublicWalletTransfer() {
    const fromId = Number(document.getElementById("v131-p2p-from").value);
    const toId = Number(document.getElementById("v131-p2p-to").value);
    const amt = Number(document.getElementById("v131-p2p-amount").value);
    const note = document.getElementById("v131-p2p-note").value.trim();
    const res = core().transferWalletToFriend(fromId, toId, amt, true, note);
    if (!res.ok) return showToast("❌ " + res.message);
    playSound("success");
    showToast(`✅ โอนเครดิต ${amt}฿ สำเร็จและตัดยอดในตารางเก็บเงินห้องแล้ว!`);
    renderReceiptsAndWalletPage();
  }

  // ==================== 9. ADMIN STUDIO: SLIP QUEUE (WITH DELETE) + ULTRA CUSTOMIZER V1.3.1 ====================
  function ensureAdminStudioPanelsInjected() {
    const subtabs = document.querySelector("#page-studio .studio-subtabs");
    const studioSec = document.getElementById("page-studio");
    if (!subtabs || !studioSec) return;

    if (!document.getElementById("v131-subbtn-customizer")) {
      const b1 = document.createElement("button");
      b1.type = "button";
      b1.id = "v131-subbtn-customizer";
      b1.className = "studio-subbtn";
      b1.textContent = "🎛️ ปรับแต่ง V1.3.1 & สิทธิ์/เอฟเฟกต์/ภาพชัด";
      b1.onclick = () => {
        switchStudioTab("v131-customizer", b1);
        renderAdminUltraCustomizerPanel();
      };
      subtabs.appendChild(b1);

      const p1 = document.createElement("div");
      p1.id = "studio-panel-v131-customizer";
      p1.className = "studio-panel";
      studioSec.appendChild(p1);
    }

    if (!document.getElementById("v131-subbtn-smte-mgr")) {
      const b2 = document.createElement("button");
      b2.type = "button";
      b2.id = "v131-subbtn-smte-mgr";
      b2.className = "studio-subbtn";
      b2.textContent = "🔬 จัดการบัญชี SMTE & ส่งกล่องจดหมาย";
      b2.onclick = () => {
        switchStudioTab("v131-smte-mgr", b2);
        renderAdminSmteManagerPanel();
      };
      subtabs.appendChild(b2);

      const p2 = document.createElement("div");
      p2.id = "studio-panel-v131-smte-mgr";
      p2.className = "studio-panel";
      studioSec.appendChild(p2);
    }

    // Inject Pending Slip Queue + Delete Controls directly into existing Slip History Panel
    const slipPanel = document.getElementById("studio-panel-slip-history");
    if (slipPanel && !document.getElementById("v131-pending-queue-card")) {
      const qCard = document.createElement("div");
      qCard.id = "v131-pending-queue-card";
      qCard.className = "card";
      qCard.style.border = "2px solid #f59e0b";
      slipPanel.prepend(qCard);
    }
    renderAdminSlipQueueCard();
  }

  function renderAdminSlipQueueCard() {
    const card = document.getElementById("v131-pending-queue-card");
    if (!card || !core()) return;
    const all = appState.pendingSlips || [];
    const list = all.filter((p) => slipQueueFilter === "all" || p.status === slipQueueFilter);

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
        <div>
          <h3>🛡️ คิวตรวจสอบสลิปอัจฉริยะ V1.3.1 (อนุมัติเข้าบัญชีธนาคาร + เช็กสลิปปลอม + ลบประวัติได้)</h3>
          <p style="font-size:0.82rem; color:var(--text-muted);">อนุมัติแล้วนับเป็นเงินธนาคารทันทีและออกใบเสร็จดิจิทัลให้เพื่อนอัตโนมัติ</p>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn ${slipQueueFilter === "pending" ? "btn-warning" : "btn-outline"} btn-sm" onclick="window.V131UI.setSlipFilter('pending')">⏳ รอตรวจ (${all.filter(x => x.status === "pending").length})</button>
          <button type="button" class="btn ${slipQueueFilter === "approved" ? "" : "btn-outline"} btn-sm" onclick="window.V131UI.setSlipFilter('approved')">✅ อนุมัติแล้ว (${all.filter(x => x.status === "approved").length})</button>
          <button type="button" class="btn ${slipQueueFilter === "rejected" ? "btn-danger" : "btn-outline"} btn-sm" onclick="window.V131UI.setSlipFilter('rejected')">❌ ปฏิเสธ (${all.filter(x => x.status === "rejected").length})</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="window.V131Core.clearPendingSlipHistory()">🗑️ ล้างประวัติที่ตรวจแล้ว</button>
        </div>
      </div>

      ${list.length === 0
        ? `<div style="text-align:center; padding:20px; color:var(--text-muted);">ไม่มีรายการในสถานะนี้</div>`
        : list.map((p) => {
          const risk = p.fraudReport && p.fraudReport.warnings && p.fraudReport.warnings.length > 0;
          return `
            <div class="v130-slip-card">
              <img src="${esc(p.thumb || "")}" class="v130-slip-thumb" alt="Slip" onclick="window.open(this.src,'_blank')">
              <div>
                <div style="font-weight:800; font-size:0.98rem;">${esc(p.studentName)} — <span style="color:var(--primary);">${Number(p.detectedAmount || 0).toLocaleString()} ฿</span></div>
                <div style="font-size:0.78rem; color:var(--text-muted); margin:3px 0;">ธนาคาร: ${esc(p.bank)} • ส่งเมื่อ: ${new Date(p.createdAt).toLocaleString("th-TH")}</div>
                <div style="margin:6px 0;">
                  <span class="v131-pill-tag v131-pill-bank">🏦 เข้าบัญชีธนาคาร</span>
                  ${p.nameCheck && p.nameCheck.matched ? `<span class="v131-pill-tag v131-pill-cash">👤 ชื่อตรง</span>` : `<span class="v131-pill-tag v131-pill-warn">⚠️ ชื่อไม่ตรง/โอนแทน</span>`}
                  ${p.timeCheck && p.timeCheck.withinWindow ? `<span class="v131-pill-tag v131-pill-cash">🕒 เวลาใกล้เคียง</span>` : `<span class="v131-pill-tag v131-pill-warn">⏰ เวลาห่างจากตอนส่ง</span>`}
                  ${risk ? `<span class="v131-pill-tag v131-pill-danger">🚨 ตรวจพบความผิดปกติไฟล์ภาพ!</span>` : ""}
                </div>
                ${risk ? `<div style="font-size:0.76rem; color:#b91c1c; background:#fef2f2; padding:6px 8px; border-radius:8px;">${p.fraudReport.warnings.map(esc).join(" • ")}</div>` : ""}
              </div>
              <div style="display:flex; flex-direction:column; gap:6px;">
                ${p.status === "pending" ? `
                  <button type="button" class="btn btn-sm" onclick="window.V131Core.decidePendingSlip('${esc(p.id)}','approved')">✅ อนุมัติ (Bank)</button>
                  <button type="button" class="btn btn-warning btn-sm" onclick="window.V131Core.decidePendingSlip('${esc(p.id)}','rejected', prompt('ระบุเหตุผลที่ปฏิเสธ:','ยอดหรือข้อมูลสลิปไม่ตรง') || '')">❌ ปฏิเสธ</button>
                ` : `<span class="v131-pill-tag ${p.status === "approved" ? "v131-pill-cash" : "v131-pill-danger"}">${p.status.toUpperCase()}</span>`}
                <button type="button" class="btn btn-danger btn-sm" onclick="window.V131Core.deletePendingSlipRecord('${esc(p.id)}')">🗑️ ลบประวัติ</button>
              </div>
            </div>`;
        }).join("")}
    `;
  }

  function renderAdminUltraCustomizerPanel() {
    const panel = document.getElementById("studio-panel-v131-customizer");
    if (!panel || !core()) return;
    core().ensureState();
    const cfg = appState.featureConfig;
    const perms = appState.studentPermissions;

    const permSelect = (key, label) => `
      <div class="perm-row">
        <span>${label}</span>
        <select id="v131-perm-${key}" style="width:auto; padding:4px 8px; font-size:0.8rem;">
          <option value="full" ${perms[key] === "full" ? "selected" : ""}>🟢 ดูและใช้งานได้เต็มรูปแบบ</option>
          <option value="view_only" ${perms[key] === "view_only" ? "selected" : ""}>👁️ ดูได้อย่างเดียว (View-Only)</option>
          <option value="hidden" ${perms[key] === "hidden" ? "selected" : ""}>🔴 ซ่อนจากนักเรียน</option>
        </select>
      </div>`;

    panel.innerHTML = `
      <div class="grid-2">
        <div class="card" style="border:2px solid var(--primary);">
          <h3>🛡️ กำหนดสิทธิ์นักเรียนทั่วไป 3 ระดับ (ดูอย่างเดียว / ใช้งานได้ / ซ่อน)</h3>
          <div class="surface-panel" style="background:var(--surface-soft); border-radius:12px; padding:6px 12px; margin:10px 0;">
            ${permSelect("collect", "📋 ตารางบันทึกเก็บเงินห้อง")}
            ${permSelect("arrears", "⚠️ หน้ายอดค้างชำระ")}
            ${permSelect("ledger", "📒 บัญชีรายรับ-จ่าย")}
            ${permSelect("members", "👥 ทำเนียบรายชื่อสมาชิก")}
            ${permSelect("calendar", "📅 ปฏิทินการเงิน")}
            ${permSelect("logbook", "📓 สมุดบันทึกเหตุการณ์ประจำวัน")}
            ${permSelect("receipts", "🧾 หน้าใบเสร็จดิจิทัล & Wallet")}
            ${permSelect("walletTransfer", "💸 ปุ่มโอนเครดิต Wallet ให้เพื่อน")}
            ${permSelect("qrPay", "📱 ปุ่มสแกนจ่าย & ส่งสลิป")}
            ${permSelect("poll", "🗳️ โพลสำรวจความคิดเห็น")}
            ${permSelect("reportIssue", "📩 ปุ่มแจ้งปัญหาถึงแอดมิน")}
          </div>
          <button type="button" class="btn" onclick="window.V131UI.saveUltraCustomizer()">💾 บันทึกการตั้งค่าทั้งหมด V1.3.1</button>
        </div>

        <div class="card" style="border:2px solid var(--accent);">
          <h3>✨ คลังเอฟเฟกต์ลูกเล่น &amp; ปรับความคมชัดรูปภาพทุกหน้า (แก้ภาพเบลอ)</h3>
          <div class="grid-2">
            <div class="form-group"><label>✨ ประกายตามเมาส์ (Cursor Sparkle)</label><select id="v131-fx-sparkle"><option value="false" ${!cfg.fxCursorSparkle ? "selected" : ""}>ปิด</option><option value="true" ${cfg.fxCursorSparkle ? "selected" : ""}>เปิดใช้งาน</option></select></div>
            <div class="form-group"><label>💥 คลื่นระเบิดตอนคลิก (Click Burst)</label><select id="v131-fx-burst"><option value="true" ${cfg.fxClickBurst ? "selected" : ""}>เปิดใช้งาน</option><option value="false" ${!cfg.fxClickBurst ? "selected" : ""}>ปิด</option></select></div>
            <div class="form-group"><label>🫧 ลูกแก้วแสงลอยพื้นหลัง (Floating Orbs)</label><select id="v131-fx-orbs"><option value="false" ${!cfg.fxFloatingOrbs ? "selected" : ""}>ปิด</option><option value="true" ${cfg.fxFloatingOrbs ? "selected" : ""}>เปิดใช้งาน</option></select></div>
            <div class="form-group"><label>💡 ขอบการ์ดเรืองแสงนีออน (Neon Cards)</label><select id="v131-fx-neon"><option value="false" ${!cfg.fxNeonCards ? "selected" : ""}>ปิด</option><option value="true" ${cfg.fxNeonCards ? "selected" : ""}>เปิดใช้งาน</option></select></div>
            <div class="form-group"><label>💓 ปุ่มกดเต้นเป็นจังหวะ (Button Pulse)</label><select id="v131-fx-pulse"><option value="false" ${!cfg.fxBtnPulse ? "selected" : ""}>ปิด</option><option value="true" ${cfg.fxBtnPulse ? "selected" : ""}>เปิดใช้งาน</option></select></div>
            <div class="form-group"><label>อิโมจิประกายตามเมาส์</label><input type="text" id="v131-fx-emoji" value="${esc(cfg.fxSparkleEmoji || "✨")}"></div>
          </div>

          <hr style="border:none; border-top:1px dashed var(--border-color); margin:10px 0;">
          <h4 style="font-size:0.88rem; margin-bottom:8px;">📸 ปรับความคมชัดและลดความเบลอรูปภาพแยกรายหน้า</h4>
          <div class="grid-2">
            <div class="form-group"><label>โหมดภาพคมชัดพิเศษ (HD Crisp)</label><select id="v131-img-hd"><option value="true" ${cfg.hdCrispMode ? "selected" : ""}>🟢 เปิดภาพคมชัดสูงสุด</option><option value="false" ${!cfg.hdCrispMode ? "selected" : ""}>ปกติ</option></select></div>
            <div class="form-group"><label>ความคมชัดภาพ (${cfg.imgSharpenPct || 104}%)</label><input type="range" id="v131-img-sharp" min="90" max="130" value="${cfg.imgSharpenPct || 104}"></div>
            <div class="form-group"><label>ความเบลอหน้าต้อนรับ Gate (${cfg.gateBlurPx || 0}px)</label><input type="range" id="v131-blur-gate" min="0" max="20" value="${cfg.gateBlurPx || 0}"></div>
            <div class="form-group"><label>ความเบลอหน้าปิดปรับปรุง (${cfg.maintBlurPx || 0}px)</label><input type="range" id="v131-blur-maint" min="0" max="20" value="${cfg.maintBlurPx || 0}"></div>
            <div class="form-group"><label>ความเบลอพื้นหลังเว็บ (${cfg.bgCrispBlurPx || 0}px)</label><input type="range" id="v131-blur-bg" min="0" max="16" value="${cfg.bgCrispBlurPx || 0}"></div>
            <div class="form-group"><label>ความเบลอแบนเนอร์หัวเว็บ (${cfg.heroCrispBlurPx || 0}px)</label><input type="range" id="v131-blur-hero" min="0" max="16" value="${cfg.heroCrispBlurPx || 0}"></div>
          </div>
        </div>
      </div>

      <div class="card" style="border:2px solid #8b5cf6;">
        <h3>🎨 ปรับแต่งชื่อแท็บ สีฟีเจอร์ ใบเสร็จดิจิทัล และเกณฑ์ตรวจสลิป</h3>
        <div class="grid-3">
          <div class="form-group"><label>เปิด/ปิด ปุ่ม SMTE หน้าแรก</label><select id="v131-cfg-smte-on"><option value="true" ${cfg.smteLoginEnabled ? "selected" : ""}>เปิดแสดง</option><option value="false" ${!cfg.smteLoginEnabled ? "selected" : ""}>ปิดซ่อน</option></select></div>
          <div class="form-group"><label>ชื่อปุ่ม SMTE</label><input type="text" id="v131-cfg-smte-lbl" value="${esc(cfg.smteBtnLabel)}"></div>
          <div class="form-group"><label>สีปุ่ม SMTE</label><input type="color" id="v131-cfg-smte-col" value="${esc(cfg.smteColor)}"></div>

          <div class="form-group"><label>ชื่อแท็บปฏิทิน</label><input type="text" id="v131-cfg-cal-lbl" value="${esc(cfg.calendarTabLabel)}"></div>
          <div class="form-group"><label>ชื่อแท็บสมุดบันทึกห้อง</label><input type="text" id="v131-cfg-log-lbl" value="${esc(cfg.logbookTabLabel)}"></div>
          <div class="form-group"><label>ชื่อแท็บใบเสร็จ &amp; Wallet</label><input type="text" id="v131-cfg-rc-lbl" value="${esc(cfg.receiptTabLabel)}"></div>

          <div class="form-group"><label>ชื่อผู้ลงนามบน E-Receipt</label><input type="text" id="v131-cfg-rc-sign" value="${esc(cfg.receiptSignerName)}"></div>
          <div class="form-group"><label>ข้อความตราประทับห้อง (ขึ้นบรรทัดใหม่ด้วย \n)</label><input type="text" id="v131-cfg-rc-stamp" value="${esc(String(cfg.receiptStampText || "").replace(/\n/g, "\\n"))}"></div>
          <div class="form-group"><label>เกณฑ์เวลาสลิปใกล้ตอนส่ง (นาที)</label><input type="number" id="v131-cfg-slip-min" min="5" max="4320" value="${cfg.slipMaxMinutesDiff || 120}"></div>
        </div>
        <button type="button" class="btn" onclick="window.V131UI.saveUltraCustomizer()">💾 บันทึก &amp; ซิงค์การปรับแต่งทั้งหมด</button>
      </div>
    `;
  }

  function saveUltraCustomizer() {
    if (!isAdmin) return;
    const cfg = appState.featureConfig;
    const perms = appState.studentPermissions;
    ["collect", "arrears", "ledger", "members", "calendar", "logbook", "receipts", "walletTransfer", "qrPay", "poll", "reportIssue"].forEach((k) => {
      const el = document.getElementById("v131-perm-" + k);
      if (el) perms[k] = el.value;
    });

    cfg.fxCursorSparkle = document.getElementById("v131-fx-sparkle").value === "true";
    cfg.fxClickBurst = document.getElementById("v131-fx-burst").value === "true";
    cfg.fxFloatingOrbs = document.getElementById("v131-fx-orbs").value === "true";
    cfg.fxNeonCards = document.getElementById("v131-fx-neon").value === "true";
    cfg.fxBtnPulse = document.getElementById("v131-fx-pulse").value === "true";
    cfg.fxSparkleEmoji = document.getElementById("v131-fx-emoji").value || "✨";

    cfg.hdCrispMode = document.getElementById("v131-img-hd").value === "true";
    cfg.imgSharpenPct = Number(document.getElementById("v131-img-sharp").value) || 104;
    cfg.gateBlurPx = Number(document.getElementById("v131-blur-gate").value) || 0;
    cfg.maintBlurPx = Number(document.getElementById("v131-blur-maint").value) || 0;
    cfg.bgCrispBlurPx = Number(document.getElementById("v131-blur-bg").value) || 0;
    cfg.heroCrispBlurPx = Number(document.getElementById("v131-blur-hero").value) || 0;

    cfg.smteLoginEnabled = document.getElementById("v131-cfg-smte-on").value === "true";
    cfg.smteBtnLabel = document.getElementById("v131-cfg-smte-lbl").value.trim() || cfg.smteBtnLabel;
    cfg.smteColor = document.getElementById("v131-cfg-smte-col").value;
    cfg.calendarTabLabel = document.getElementById("v131-cfg-cal-lbl").value.trim() || cfg.calendarTabLabel;
    cfg.logbookTabLabel = document.getElementById("v131-cfg-log-lbl").value.trim() || cfg.logbookTabLabel;
    cfg.receiptTabLabel = document.getElementById("v131-cfg-rc-lbl").value.trim() || cfg.receiptTabLabel;
    cfg.receiptSignerName = document.getElementById("v131-cfg-rc-sign").value.trim() || cfg.receiptSignerName;
    cfg.receiptStampText = (document.getElementById("v131-cfg-rc-stamp").value || "ชำระเงินแล้ว\\nกองทุนห้องเรียน").replace(/\\n/g, "\n");
    cfg.slipMaxMinutesDiff = Math.max(5, Number(document.getElementById("v131-cfg-slip-min").value) || 120);

    saveData(true);
    refreshAllV131();
    playSound("success");
    showToast("✅ บันทึกการตั้งค่า V1.3.1 ครบทุกส่วนและซิงค์แล้ว!");
  }

  // ==================== 10. ADMIN SMTE ACCOUNT MANAGER + SEND EMAIL TO INBOX ====================
  function renderAdminSmteManagerPanel() {
    const panel = document.getElementById("studio-panel-v131-smte-mgr");
    if (!panel || !core()) return;
    core().ensureState();
    const stuOpts = (appState.students || []).map((s) => `<option value="${s.id}">เลขที่ ${s.no} - ${esc(s.name)} (${esc(s.email || "ไม่มีอีเมล")})</option>`).join("");

    panel.innerHTML = `
      <div class="card" style="border:2px solid var(--v131-smte-color); margin-bottom:16px;">
        <h3>📧 ส่งข้อความถึงนักเรียน (ซิงค์เข้าทั้งอีเมลจริง + กล่องจดหมาย SMTE พร้อมกัน)</h3>
        <div class="grid-2">
          <div class="form-group"><label>เลือกนักเรียนผู้รับ</label><select id="v131-adm-msg-to">${stuOpts}</select></div>
          <div class="form-group"><label>หัวข้อข้อความ / อีเมล</label><input type="text" id="v131-adm-msg-sub" placeholder="เช่น ตอบกลับเรื่องยอดชำระเงินห้องเรียน"></div>
        </div>
        <div class="form-group"><label>เนื้อหาข้อความ</label><textarea id="v131-adm-msg-body" rows="3" placeholder="พิมพ์รายละเอียดที่จะส่งเข้าทั้งอีเมลและกล่องจดหมาย SMTE..."></textarea></div>
        <button type="button" class="btn" onclick="window.V131UI.adminSendEmailAndInbox()">📤 ส่งเข้าอีเมล + กล่องจดหมาย SMTE ทันที</button>
      </div>

      <div class="card">
        <h3>🔬 จัดการบัญชีนักเรียน SMTE ทั้งหมด (แอดมินแก้รหัส/เปิด-ปิดสิทธิ์แก้ไขเองได้ทุกบัญชี)</h3>
        <div class="table-responsive" style="max-height:420px; overflow-y:auto;">
          <table>
            <thead><tr><th>เลขที่</th><th>ชื่อนักเรียน</th><th>Username</th><th>Password</th><th>สถานะบัญชี</th><th>ให้แก้โปรไฟล์เอง</th></tr></thead>
            <tbody>
              ${(appState.smteAccounts || []).map((acc, idx) => {
                const st = (appState.students || []).find((s) => s.id === acc.studentId) || {};
                return `
                  <tr>
                    <td>${acc.no}</td>
                    <td><strong>${esc(st.name || "-")}</strong></td>
                    <td><input type="text" value="${esc(acc.username)}" onchange="appState.smteAccounts[${idx}].username=this.value.trim(); saveData(true);" style="min-width:95px;"></td>
                    <td><input type="text" value="${esc(acc.password)}" onchange="appState.smteAccounts[${idx}].password=this.value.trim(); saveData(true);" style="min-width:105px;"></td>
                    <td>
                      <select onchange="appState.smteAccounts[${idx}].enabled=(this.value==='true'); saveData(true);">
                        <option value="true" ${acc.enabled !== false ? "selected" : ""}>🟢 เปิดใช้</option>
                        <option value="false" ${acc.enabled === false ? "selected" : ""}>🔴 ระงับ</option>
                      </select>
                    </td>
                    <td>
                      <select onchange="appState.smteAccounts[${idx}].allowSelfEdit=(this.value==='true'); saveData(true);">
                        <option value="true" ${acc.allowSelfEdit !== false ? "selected" : ""}>✅ อนุญาต</option>
                        <option value="false" ${acc.allowSelfEdit === false ? "selected" : ""}>🔒 ล็อก</option>
                      </select>
                    </td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function adminSendEmailAndInbox() {
    if (!isAdmin) return;
    const studentId = Number(document.getElementById("v131-adm-msg-to").value);
    const subject = document.getElementById("v131-adm-msg-sub").value.trim();
    const body = document.getElementById("v131-adm-msg-body").value.trim();
    if (!subject || !body) return showToast("⚠️ กรุณากรอกหัวข้อและเนื้อหาข้อความ");
    const res = await core().sendEmailAndSyncInbox({ studentId, subject, body });
    if (res.ok) {
      document.getElementById("v131-adm-msg-sub").value = "";
      document.getElementById("v131-adm-msg-body").value = "";
      playSound("success");
      showToast(res.emailSent
        ? "✅ ส่งเข้าทั้งอีเมลและกล่องจดหมาย SMTE เรียบร้อย!"
        : "✅ ส่งเข้ากล่องจดหมาย SMTE แล้ว (นักเรียนยังไม่ได้ผูกอีเมล)");
    }
  }

  // ==================== 11. MASTER REFRESH & SAFE BOOTSTRAP ====================
  function renderAllV131Pages() {
    renderCashBankSplitStrip();
    renderCalendarPage();
    renderLogbookPage();
    renderSimulatorPage();
    renderReceiptsAndWalletPage();
    if (window.isAdmin) renderAdminSlipQueueCard();
  }

  function refreshAllV131() {
    if (!core()) return;
    core().ensureState();
    injectSmteGateButton();
    ensureNewPagesInjected();
    ensureAdminStudioPanelsInjected();
    applyVisualEffectsAndClarity();
    applyStudentPermissions();
    renderSmtePortalBadge();
    renderAllV131Pages();
  }

  function bootUI() {
    bindInteractiveEffectsOnce();
    hookLedgerChannelAndControls();
    refreshAllV131();

    // Safely wrap renderAll & applyAllSettings without breaking existing code
    if (typeof window.renderAll === "function" && !window._v131RenderWrapped) {
      window._v131RenderWrapped = true;
      const origRender = window.renderAll;
      window.renderAll = function () {
        origRender.apply(this, arguments);
        refreshAllV131();
      };
    }
    if (typeof window.applyAllSettings === "function" && !window._v131SettingsWrapped) {
      window._v131SettingsWrapped = true;
      const origApply = window.applyAllSettings;
      window.applyAllSettings = function () {
        origApply.apply(this, arguments);
        applyVisualEffectsAndClarity();
        applyStudentPermissions();
      };
    }
  }

  window.V131UI = {
    refreshAll: refreshAllV131,
    submitSmteLogin,
    backFromSmte,
    openSmtePortal: openSmtePortalModal,
    markInboxRead,
    saveSmteSelfProfile,
    execSmteWalletTransfer,
    execPublicWalletTransfer,
    openCashBankBatchModal,
    setTxChannel,
    shiftCal: (delta) => {
      if (delta === 0) currentCalDate = new Date();
      else currentCalDate = new Date(currentCalDate.getFullYear(), currentCalDate.getMonth() + delta, 1);
      renderCalendarPage();
    },
    openCalEditor,
    editCalendarEvent: (id) => {
      const ev = (appState.calendarEvents || []).find((x) => x.id === id);
      if (ev) openCalEditor(ev.date, ev);
    },
    saveCalEvent,
    deleteCalendarEvent,
    addLogbookEntry,
    deleteLogbookEntry,
    updateSim: (id, field, val) => {
      const it = simItems.find((x) => x.id === id);
      if (it) { it[field] = field === "label" ? val : Number(val); renderSimulatorPage(); }
    },
    addSimRow: () => { simItems.push({ id: Date.now(), label: "รายการใหม่", unitCost: 50, qty: 30 }); renderSimulatorPage(); },
    removeSim: (id) => { simItems = simItems.filter((x) => x.id !== id); renderSimulatorPage(); },
    renderReceiptsPage: renderReceiptsAndWalletPage,
    setSlipFilter: (f) => { slipQueueFilter = f; renderAdminSlipQueueCard(); },
    saveUltraCustomizer,
    adminSendEmailAndInbox
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(bootUI, 120));
  else setTimeout(bootUI, 120);
})();