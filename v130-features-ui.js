/* ==========================================================================
   Class Fund V1.3.0 — Features, SMTE Portal, Receipts, Calendar, Ledger+,
   Anomaly Check, Email Blast Pro & Admin Feature Customizer (Part 3 of 3)
   ========================================================================== */
(function () {
  "use strict";

  let currentSmteAccount = null;
  let currentCalDate = new Date();
  let slipQueueFilter = "pending";

  function esc(v) {
    return String(v === undefined || v === null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function cfg() {
    window.V130Core.ensureState();
    return appState.featureConfig;
  }

  // ==================== 1. APPLY ADMIN CUSTOMIZATIONS (NAMES, COLORS, EFFECTS, VISIBILITY) ====================
  function applyFeatureCustomizations() {
    const c = cfg();
    document.documentElement.style.setProperty("--v130-smte-color", c.smteColor || "#6366f1");
    document.documentElement.style.setProperty("--v130-calendar-color", c.calendarColor || "#0ea5e9");
    document.documentElement.style.setProperty("--v130-anim-speed", c.uiEffectSpeed || "0.24s");

    const smteBtn = document.getElementById("btn-entry-smte-main");
    if (smteBtn) {
      smteBtn.style.display = c.smteLoginEnabled ? "flex" : "none";
      smteBtn.textContent = c.smteBtnLabel || "🔬 เข้าสู่ระบบสำหรับนักเรียน SMTE";
    }
    const calTab = document.getElementById("nav-tab-v130-calendar");
    if (calTab) {
      calTab.style.display = c.calendarEnabled ? "inline-flex" : "none";
      calTab.textContent = c.calendarTabLabel || "📅 ปฏิทินการเงิน";
    }
    const recTab = document.getElementById("nav-tab-v130-myaccount");
    if (recTab) {
      recTab.style.display = (c.receiptTabEnabled || currentSmteAccount) ? "inline-flex" : "none";
      recTab.textContent = currentSmteAccount
        ? `🔬 โปรไฟล์ SMTE (${currentSmteAccount.username})`
        : (c.receiptTabLabel || "🧾 ใบเสร็จของฉัน");
    }
    const consCard = document.getElementById("v130-consistency-card");
    if (consCard) consCard.style.display = c.consistencyEnabled ? "block" : "none";
  }

  // ==================== 2. SMTE 30-ACCOUNT LOGIN ON GATE PAGE ====================
  function mountSmteGateUI() {
    const mainStep = document.getElementById("entry-step-main");
    const gateCard = document.getElementById("entry-gate-card");
    if (!mainStep || !gateCard || document.getElementById("btn-entry-smte-main")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btn-entry-smte-main";
    btn.className = "btn-entry-smte";
    btn.textContent = cfg().smteBtnLabel || "🔬 เข้าสู่ระบบสำหรับนักเรียน SMTE";
    btn.onclick = () => {
      document.getElementById("entry-step-main").style.display = "none";
      document.getElementById("entry-step-smte").style.display = "block";
      setTimeout(() => document.getElementById("v130-smte-user")?.focus(), 60);
    };
    const studentBtn = document.getElementById("btn-entry-student-main");
    if (studentBtn) studentBtn.insertAdjacentElement("afterend", btn);

    const smteStep = document.createElement("div");
    smteStep.id = "entry-step-smte";
    smteStep.style.display = "none";
    smteStep.innerHTML = `
      <div class="entry-logo-circle" style="background:linear-gradient(135deg,var(--v130-smte-color),#312e81);">🔬</div>
      <h2 class="entry-title-text">เข้าสู่ระบบนักเรียน SMTE</h2>
      <p class="entry-subtitle-text">เข้าถึงหน้าโปรไฟล์ส่วนตัว ข้อมูลระบบที่บันทึกไว้ เครดิต Wallet และใบเสร็จรับเงิน</p>
      <div class="form-group" style="text-align:left;">
        <label>ชื่อบัญชี / เลขที่ SMTE (เช่น smte01 - smte30)</label>
        <input type="text" id="v130-smte-user" placeholder="smte01">
      </div>
      <div class="form-group" style="text-align:left;">
        <label>รหัสผ่านบัญชี SMTE</label>
        <input type="password" id="v130-smte-pass" placeholder="กรอกรหัสผ่าน..." onkeydown="if(event.key==='Enter') window.V130UI.submitSmteLogin()">
      </div>
      <button type="button" class="btn-entry-smte" onclick="window.V130UI.submitSmteLogin()">🔓 เข้าสู่ระบบ SMTE</button>
      <button type="button" class="btn-entry-admin-sub" style="margin-top:10px;" onclick="window.V130UI.backFromSmte()">← กลับหน้าแรก</button>
    `;
    gateCard.appendChild(smteStep);
  }

  function submitSmteLogin() {
    window.V130Core.ensureState();
    const u = (document.getElementById("v130-smte-user")?.value || "").trim().toLowerCase();
    const p = (document.getElementById("v130-smte-pass")?.value || "").trim();
    const acc = (appState.smteAccounts || []).find(a =>
      a.enabled !== false &&
      (a.username.toLowerCase() === u || String(a.no) === u) &&
      String(a.password) === p
    );
    if (!acc) {
      if (typeof playSound === "function") playSound("error");
      if (typeof showToast === "function") showToast("❌ ชื่อบัญชีหรือรหัสผ่าน SMTE ไม่ถูกต้อง หรือบัญชีถูกปิดใช้งาน");
      return;
    }
    acc.lastLoginAt = new Date().toISOString();
    currentSmteAccount = acc;
    if (typeof enterAsStudent === "function") enterAsStudent();
    document.getElementById("entry-step-smte").style.display = "none";
    document.getElementById("entry-step-main").style.display = "block";

    const roleEl = document.getElementById("ui-bottom-role-text");
    if (roleEl) roleEl.textContent = `🔬 SMTE: ${acc.username} (เลขที่ ${acc.no})`;
    applyFeatureCustomizations();
    renderMyAccountAndReceipts();
    if (typeof showToast === "function") showToast(`🔬 ยินดีต้อนรับบัญชี SMTE เลขที่ ${acc.no}`);
  }

  function backFromSmte() {
    document.getElementById("entry-step-smte").style.display = "none";
    document.getElementById("entry-step-main").style.display = "block";
  }

  // ==================== 3. NEW NAVIGATION TABS & SECTIONS ====================
  function mountNewTabsAndSections() {
    const navTabs = document.querySelector(".nav-tabs");
    const main = document.querySelector("main.container");
    if (!navTabs || !main) return;

    if (!document.getElementById("nav-tab-v130-calendar")) {
      const b1 = document.createElement("button");
      b1.type = "button";
      b1.id = "nav-tab-v130-calendar";
      b1.className = "nav-btn";
      b1.dataset.tab = "v130-calendar";
      b1.textContent = cfg().calendarTabLabel || "📅 ปฏิทินการเงิน";
      b1.onclick = () => switchTab("v130-calendar", b1);
      navTabs.appendChild(b1);

      const sec1 = document.createElement("section");
      sec1.id = "page-v130-calendar";
      sec1.className = "page-section";
      sec1.innerHTML = `<div class="card" id="v130-calendar-root"></div>`;
      main.appendChild(sec1);
    }

    if (!document.getElementById("nav-tab-v130-myaccount")) {
      const b2 = document.createElement("button");
      b2.type = "button";
      b2.id = "nav-tab-v130-myaccount";
      b2.className = "nav-btn";
      b2.dataset.tab = "v130-myaccount";
      b2.textContent = cfg().receiptTabLabel || "🧾 ใบเสร็จของฉัน";
      b2.onclick = () => switchTab("v130-myaccount", b2);
      navTabs.appendChild(b2);

      const sec2 = document.createElement("section");
      sec2.id = "page-v130-myaccount";
      sec2.className = "page-section";
      sec2.innerHTML = `<div id="v130-myaccount-root"></div>`;
      main.appendChild(sec2);
    }
  }

  // ==================== 4. MY ACCOUNT (SMTE PROFILE) + PERSONAL RECEIPTS TAB ====================
  function renderMyAccountAndReceipts() {
    const root = document.getElementById("v130-myaccount-root");
    if (!root) return;
    window.V130Core.ensureState();

    const selectedId = currentSmteAccount
      ? currentSmteAccount.studentId
      : (Number(document.getElementById("v130-receipt-student-picker")?.value) || (appState.students[0]?.id || 1));

    const st = (appState.students || []).find(s => s.id === Number(selectedId)) || appState.students[0];
    if (!st) return;

    const walletBal = window.V130Core.getStudentWallet(st.id);
    const arrearsList = getStudentArrearsList(st.id, "all", "due");
    const totalArrears = arrearsList.reduce((s, a) => s + a.amount, 0);
    let totalPaid = 0;
    (appState.parts || []).forEach(p => {
      for (let i = 1; i <= (Number(p.sessions) || 1); i++) totalPaid += getPaymentPaidAmount(p, st.id, i);
    });

    const myReceipts = (appState.receipts || []).filter(r => Number(r.studentId) === Number(st.id));
    const myPending = (appState.pendingSlips || []).filter(p => Number(p.studentId) === Number(st.id));

    const smteProfileBlock = currentSmteAccount ? `
      <div class="card" style="border:2px solid var(--v130-smte-color);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <div>
            <span class="role-badge" style="background:var(--v130-smte-color); color:#fff;">🔬 SMTE VERIFIED PROFILE</span>
            <h3 style="margin-top:6px;">${esc(st.name)} ${st.nickname ? `(${esc(st.nickname)})` : ""}</h3>
            <div style="font-size:0.84rem; color:var(--text-muted);">
              เลขที่ ${st.no} • รหัสนักเรียน ${esc(st.studentCode || "-")} • บัญชี: <strong>${esc(currentSmteAccount.username)}</strong>
            </div>
          </div>
          <div style="text-align:right; font-size:0.8rem; color:var(--text-muted);">
            <div>ตำแหน่ง: <strong>${esc(st.role || "สมาชิก")}</strong></div>
            <div>ป้ายยศ: <strong>${esc(st.customBadge || "—")}</strong></div>
            <div>อีเมลในระบบ: <strong>${esc(st.email || "ยังไม่ระบุ")}</strong></div>
          </div>
        </div>
        <div class="v130-wallet-grid">
          <div class="v130-wallet-card">
            <div style="font-size:0.76rem; color:var(--text-muted);">💰 ชำระสะสมทั้งหมด</div>
            <div style="font-size:1.3rem; font-weight:800; color:var(--primary);">${totalPaid.toLocaleString()} ฿</div>
          </div>
          <div class="v130-wallet-card">
            <div style="font-size:0.76rem; color:var(--text-muted);">⚠️ ยอดค้างชำระปัจจุบัน</div>
            <div style="font-size:1.3rem; font-weight:800; color:${totalArrears > 0 ? "#dc2626" : "#16a34a"};">${totalArrears.toLocaleString()} ฿</div>
          </div>
          <div class="v130-wallet-card" style="border-color:var(--v130-wallet-color);">
            <div style="font-size:0.76rem; color:var(--text-muted);">${esc(cfg().walletLabel || "💳 เครดิตล่วงหน้า (Wallet)")}</div>
            <div style="font-size:1.3rem; font-weight:800; color:var(--v130-wallet-color);">${walletBal.toLocaleString()} ฿</div>
          </div>
        </div>
        <div style="font-size:0.84rem; background:var(--surface-soft); padding:10px 12px; border-radius:10px; border:1px solid var(--border-color);">
          <strong>📋 ข้อมูลบันทึกส่วนตัวจากระบบ:</strong> ${esc(currentSmteAccount.profileBio || "-")}
          ${currentSmteAccount.academicNote ? `<br><strong>📝 บันทึกเพิ่มเติมจากแอดมิน:</strong> ${esc(currentSmteAccount.academicNote)}` : ""}
          ${st.note ? `<br><strong>📌 หมายเหตุประจำตัว:</strong> ${esc(st.note)}` : ""}
        </div>
      </div>` : `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div>
            <h3>🧾 ตรวจสอบใบเสร็จรับเงิน & เครดิตล่วงหน้าของตนเอง</h3>
            <p style="font-size:0.83rem; color:var(--text-muted);">เลือกชื่อของคุณเพื่อดูใบเสร็จที่ตัดยอดสำเร็จและสถานะสลิปในคิว</p>
          </div>
          <select id="v130-receipt-student-picker" style="width:auto; min-width:240px;" onchange="window.V130UI.renderMyAccountAndReceipts()">
            ${(appState.students || []).map(s => `<option value="${s.id}" ${s.id === st.id ? "selected" : ""}>เลขที่ ${s.no} - ${esc(s.name)}</option>`).join("")}
          </select>
        </div>
        <div style="margin-top:10px; font-size:0.86rem;">
          💳 เครดิตล่วงหน้า (Wallet): <strong style="color:var(--primary);">${walletBal.toLocaleString()} ฿</strong> |
          ⚠️ ค้างชำระ: <strong style="color:${totalArrears > 0 ? "#dc2626" : "#16a34a"};">${totalArrears.toLocaleString()} ฿</strong>
        </div>
      </div>`;

    const receiptsHtml = myReceipts.length === 0
      ? `<p style="color:var(--text-muted); text-align:center; padding:16px;">ยังไม่มีใบเสร็จที่ออกจากการสแกนสลิป</p>`
      : `<div class="grid-2">${myReceipts.map(r => `
          <div class="v130-receipt-paper">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <strong style="color:var(--v130-receipt-color);">🧾 ${esc(r.receiptNo)}</strong>
              <span style="font-size:0.74rem; color:var(--text-muted);">${new Date(r.issuedAt).toLocaleString("th-TH")}</span>
            </div>
            <div style="font-size:0.86rem; line-height:1.55;">
              <div><strong>ผู้ชำระ:</strong> ${esc(r.studentName)} (เลขที่ ${esc(r.studentNo)})</div>
              <div><strong>ยอดชำระ:</strong> <strong style="color:var(--primary);">${Number(r.amount).toLocaleString()} ฿</strong> (${esc(r.bank)})</div>
              <div><strong>รายการ:</strong> ${esc(r.settledText)}</div>
              <div style="font-size:0.75rem; color:var(--text-muted);">อนุมัติโดย: ${esc(r.approvedBy)}</div>
            </div>
          </div>`).join("")}</div>`;

    const pendingHtml = myPending.length === 0 ? "" : `
      <div class="card" style="margin-top:14px;">
        <h4 style="margin-bottom:8px;">⏳ สถานะสลิปที่ส่งตรวจล่าสุด</h4>
        ${myPending.slice(0, 6).map(p => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--border-color); font-size:0.84rem;">
            <div>
              <strong>${Number(p.detectedAmount).toLocaleString()} ฿</strong> (${esc(p.bank)})
              ${p.adminNote ? `<div style="font-size:0.76rem; color:var(--text-muted);">หมายเหตุ: ${esc(p.adminNote)}</div>` : ""}
            </div>
            <span class="cf-queue-status-badge cf-st-${esc(p.status)}">${p.status === "approved" ? "อนุมัติแล้ว" : (p.status === "hold" ? "พักรอตรวจ" : (p.status === "rejected" ? "ปฏิเสธ" : "รอแอดมินอนุมัติ"))}</span>
          </div>`).join("")}
      </div>`;

    root.innerHTML = `${smteProfileBlock}<div class="card"><h3 style="margin-bottom:12px;">🧾 ใบเสร็จรับเงินอิเล็กทรอนิกส์ของฉัน (${myReceipts.length})</h3>${receiptsHtml}</div>${pendingHtml}`;
  }

  // ==================== 5. CONSISTENCY BADGE (ON-TIME LEADERBOARD ON HOME) ====================
  function renderConsistencyWidget() {
    const lbCard = document.getElementById("block-leaderboard");
    if (!lbCard) return;
    let card = document.getElementById("v130-consistency-card");
    if (!card) {
      card = document.createElement("div");
      card.id = "v130-consistency-card";
      card.className = "card";
      card.style.marginBottom = "20px";
      lbCard.insertAdjacentElement("afterend", card);
    }
    if (!cfg().consistencyEnabled) { card.style.display = "none"; return; }
    card.style.display = "block";

    const scored = (appState.students || []).map(st => {
      let dueRounds = 0, paidOnTimeRounds = 0;
      const cutoff = getEffectiveCutoffDate();
      (appState.parts || []).forEach(part => {
        for (let i = 1; i <= (Number(part.sessions) || 1); i++) {
          const req = getSessionRequiredAmount(part, i);
          if (req <= 0) continue;
          const d = getSessionDate(part, i);
          if (!d || d <= cutoff) {
            dueRounds++;
            if (getPaymentPaidAmount(part, st.id, i) >= req) paidOnTimeRounds++;
          }
        }
      });
      const rate = dueRounds > 0 ? Math.round((paidOnTimeRounds / dueRounds) * 100) : 100;
      return { st, paidOnTimeRounds, dueRounds, rate };
    }).sort((a, b) => (b.rate - a.rate) || (b.paidOnTimeRounds - a.paidOnTimeRounds)).slice(0, 5);

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
        <h3 style="font-size:1.06rem;">🏅 อันดับความสม่ำเสมอ (${esc(cfg().consistencyLabel || "จ่ายตรงเวลาทุกครั้ง")})</h3>
        <span class="v130-badge-consistency">✨ วัดจากอัตราการจ่ายครบตามรอบ (ไม่เทียบยอดเงินรวม)</span>
      </div>
      ${scored.map((x, idx) => `
        <div class="leaderboard-item">
          <div><strong>#${idx + 1} ${esc(x.st.name)}</strong> ${x.st.nickname ? `<span style="color:var(--accent);">(${esc(x.st.nickname)})</span>` : ""}</div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:0.8rem; color:var(--text-muted);">${x.paidOnTimeRounds}/${x.dueRounds} รอบ</span>
            <span class="v130-badge-consistency">${x.rate === 100 ? "🌟 100% ตรงเวลา" : `${x.rate}%`}</span>
          </div>
        </div>`).join("")}`;
  }

  // ==================== 6. FINANCIAL CALENDAR TAB ====================
  function renderFinancialCalendar() {
    const root = document.getElementById("v130-calendar-root");
    if (!root) return;
    window.V130Core.ensureState();
    const yr = currentCalDate.getFullYear();
    const mo = currentCalDate.getMonth();
    const monthName = currentCalDate.toLocaleDateString("th-TH", { month: "long", year: "numeric" });
    const firstDay = new Date(yr, mo, 1).getDay();
    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
    const todayIso = getTodayIso();

    // Collect events from part session dates + custom calendar events
    const eventsByDate = {};
    const pushEv = (dateStr, ev) => {
      if (!dateStr) return;
      if (!eventsByDate[dateStr]) eventsByDate[dateStr] = [];
      eventsByDate[dateStr].push(ev);
    };
    (appState.parts || []).forEach(p => {
      for (let i = 1; i <= (Number(p.sessions) || 1); i++) {
        const d = getSessionDate(p, i);
        if (d) pushEv(d, { type: "collect", title: `${p.title.split(":")[0]} ${getSessionLabel(p, i)} (${getSessionRequiredAmount(p, i)}฿)` });
      }
    });
    if (appState.settings.arrearsCutoffDate) {
      pushEv(appState.settings.arrearsCutoffDate, { type: "deadline", title: "ปิดรับชำระรอบตัดยอด" });
    }
    (appState.calendarEvents || []).forEach(ev => pushEv(ev.date, ev));

    const heads = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map(d => `<div class="v130-cal-head">${d}</div>`).join("");
    let cells = Array(firstDay).fill(`<div class="v130-cal-cell" style="opacity:0.35;"></div>`).join("");
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${yr}-${String(mo + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const evs = eventsByDate[iso] || [];
      cells += `
        <div class="v130-cal-cell ${iso === todayIso ? "today" : ""}">
          <div style="font-weight:700;">${day}</div>
          ${evs.map(e => `<div class="v130-cal-tag ${esc(e.type)}" title="${esc(e.title)}">${esc(e.title)}</div>`).join("")}
        </div>`;
    }

    root.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
        <div>
          <h3>📅 ปฏิทินการเงินประจำห้องเรียน — ${monthName}</h3>
          <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">
            <span class="v130-cal-tag collect">วันเก็บเงินรอบใหม่</span>
            <span class="v130-cal-tag deadline">วันปิดรับชำระ</span>
            <span class="v130-cal-tag activity">วันกิจกรรมใช้เงินกองกลาง</span>
          </div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V130UI.shiftCalendar(-1)">◀ เดือนก่อน</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V130UI.shiftCalendar(0)">วันนี้</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V130UI.shiftCalendar(1)">เดือนถัดไป ▶</button>
        </div>
      </div>
      ${isAdmin ? `
      <div class="surface-panel" style="background:var(--surface-soft); padding:10px 12px; border-radius:12px; margin-bottom:12px; border:1px solid var(--border-color); display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <input type="date" id="v130-cal-new-date" value="${todayIso}" style="width:auto;">
        <select id="v130-cal-new-type" style="width:auto;">
          <option value="activity">🎉 กิจกรรมใช้เงินกองกลาง</option>
          <option value="deadline">⏰ วันปิดรับชำระ</option>
          <option value="collect">💰 วันเก็บเงินรอบใหม่</option>
        </select>
        <input type="text" id="v130-cal-new-title" placeholder="ชื่อกิจกรรม/กำหนดการ..." style="flex:1; min-width:180px;">
        <button type="button" class="btn btn-sm" onclick="window.V130UI.addCalendarEvent()">➕ เพิ่มลงปฏิทิน</button>
      </div>` : ""}
      <div class="v130-cal-grid">${heads}${cells}</div>`;
  }

  function shiftCalendar(delta) {
    if (delta === 0) currentCalDate = new Date();
    else currentCalDate = new Date(currentCalDate.getFullYear(), currentCalDate.getMonth() + delta, 1);
    renderFinancialCalendar();
  }

  function addCalendarEvent() {
    if (!isAdmin) return;
    const date = document.getElementById("v130-cal-new-date")?.value;
    const type = document.getElementById("v130-cal-new-type")?.value || "activity";
    const title = (document.getElementById("v130-cal-new-title")?.value || "").trim();
    if (!date || !title) return showToast("⚠️ กรุณาระบุวันที่และชื่อกำหนดการ");
    appState.calendarEvents.push({ id: "cal_" + Date.now(), date, type, title });
    saveData(true);
    renderFinancialCalendar();
    showToast("✅ เพิ่มกำหนดการลงปฏิทินแล้ว");
  }

  // ==================== 7. UPGRADED COLLECTION TOOLBAR & PRIVACY EXPORT MASKING ====================
  function enhanceCollectionPageUI() {
    const collectCard = document.querySelector("#page-collect .card");
    const infoBar = document.getElementById("part-info-bar");
    if (!collectCard || !infoBar) return;

    if (!document.getElementById("v130-collect-modern-bar")) {
      const bar = document.createElement("div");
      bar.id = "v130-collect-modern-bar";
      bar.className = "v130-collect-modern-bar no-print";
      bar.innerHTML = `
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; flex:1;">
          <input type="text" id="v130-collect-search" placeholder="🔍 ค้นหาชื่อ/เลขที่ในตาราง..." style="max-width:220px;" oninput="window.V130UI.filterCollectRows()">
          <select id="v130-collect-status-filter" style="width:auto;" onchange="window.V130UI.filterCollectRows()">
            <option value="all">แสดงทุกคน</option>
            <option value="owe">เฉพาะคนที่ยังค้างในหมวดนี้</option>
            <option value="clear">เฉพาะคนที่จ่ายครบแล้ว</option>
          </select>
        </div>
        <div class="admin-only" style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; font-size:0.78rem;">
          <label style="display:inline-flex; gap:4px; align-items:center; cursor:pointer;">
            <input type="checkbox" id="v130-mask-totals" style="width:auto;" onchange="window.V130UI.applyExportPrivacyMask()"> ซ่อนยอดรวมตอนส่งออกภาพ
          </label>
          <label style="display:inline-flex; gap:4px; align-items:center; cursor:pointer;">
            <input type="checkbox" id="v130-mask-account" style="width:auto;" onchange="window.V130UI.applyExportPrivacyMask()"> ซ่อนเลขบัญชีบางส่วน
          </label>
          <label style="display:inline-flex; gap:4px; align-items:center; cursor:pointer;">
            <input type="checkbox" id="v130-mask-emails" style="width:auto;" onchange="window.V130UI.applyExportPrivacyMask()"> ซ่อนอีเมลนักเรียน
          </label>
        </div>`;
      infoBar.parentNode.insertBefore(bar, infoBar);
    }
  }

  function filterCollectRows() {
    const kw = (document.getElementById("v130-collect-search")?.value || "").toLowerCase();
    const mode = document.getElementById("v130-collect-status-filter")?.value || "all";
    document.querySelectorAll("#collect-table-body tr").forEach(tr => {
      const txt = tr.textContent.toLowerCase();
      const cells = tr.querySelectorAll("td");
      const lastTxt = cells.length ? cells[cells.length - 1].textContent : "0";
      const oweNum = parseFloat(lastTxt.replace(/[^0-9.]/g, "")) || 0;
      const okKw = !kw || txt.includes(kw);
      const okMode = mode === "all" || (mode === "owe" && oweNum > 0) || (mode === "clear" && oweNum === 0);
      tr.style.display = (okKw && okMode) ? "" : "none";
    });
  }

  function applyExportPrivacyMask() {
    const area = document.getElementById("collect-export-area");
    if (!area) return;
    area.classList.toggle("v130-mask-totals", !!document.getElementById("v130-mask-totals")?.checked);
    area.classList.toggle("v130-mask-emails", !!document.getElementById("v130-mask-emails")?.checked);
    area.classList.toggle("v130-mask-account", !!document.getElementById("v130-mask-account")?.checked);
  }

  // ==================== 8. LEDGER PRO: RV/PV RUNNING NO + RECEIPT PHOTO + CASH VS BANK + PART BREAKDOWN ====================
  function enhanceLedgerPageUI() {
    const ledgerCard = document.querySelector("#page-ledger .card");
    const exportArea = document.getElementById("ledger-export-area");
    if (!ledgerCard || !exportArea) return;

    if (!document.getElementById("v130-ledger-wallet-summary")) {
      const box = document.createElement("div");
      box.id = "v130-ledger-wallet-summary";
      box.className = "no-print";
      exportArea.parentNode.insertBefore(box, exportArea);
    }

    // Add Channel (Cash/Bank), Linked Part & Receipt Image inputs to Add Transaction panel
    const txDate = document.getElementById("tx-date");
    if (txDate && !document.getElementById("v130-tx-channel")) {
      const parentGrid = txDate.closest(".grid-3");
      if (parentGrid) {
        const extra = document.createElement("div");
        extra.innerHTML = `
          <label style="font-size:0.8rem;">ช่องทางเงิน (สด / ธนาคาร)</label>
          <select id="v130-tx-channel">
            <option value="bank">🏦 เงินโอน / บัญชีธนาคารพร้อมเพย์</option>
            <option value="cash">💵 เงินสดในมือเหรัญญิก</option>
          </select>`;
        const partLink = document.createElement("div");
        partLink.innerHTML = `
          <label style="font-size:0.8rem;">ผูกกับหมวดหมู่กิจกรรม</label>
          <select id="v130-tx-part-link"></select>`;
        const receiptWrap = document.createElement("div");
        receiptWrap.innerHTML = `
          <label style="font-size:0.8rem;">แนบรูปใบเสร็จร้านค้า (ออกเลข RV/PV อัตโนมัติ)</label>
          <input type="file" id="v130-tx-receipt-file" accept="image/*">`;
        parentGrid.appendChild(extra);
        parentGrid.appendChild(partLink);
        parentGrid.appendChild(receiptWrap);
      }
    }

    const partSel = document.getElementById("v130-tx-part-link");
    if (partSel) {
      partSel.innerHTML = `<option value="general">กองกลางทั่วไป</option>` +
        (appState.parts || []).map(p => `<option value="${p.id}">${esc(p.title)}</option>`).join("");
    }

    renderCashVsBankAndCategoryLedger();
  }

  function renderCashVsBankAndCategoryLedger() {
    const box = document.getElementById("v130-ledger-wallet-summary");
    if (!box) return;
    window.V130Core.ensureState();

    // Calculate Bank vs Cash
    let bankIn = 0, cashIn = 0, bankOut = 0, cashOut = 0;
    const slipTotal = Object.values(appState.verifiedSlips || {}).reduce((s, x) => s + (Number(x.amount) || 0), 0);
    let totalCollected = 0;
    const partBreakdown = (appState.parts || []).map(p => {
      let sum = 0;
      (appState.students || []).forEach(st => {
        for (let i = 1; i <= (Number(p.sessions) || 1); i++) sum += getPaymentPaidAmount(p, st.id, i);
      });
      totalCollected += sum;
      const linkedExpense = (appState.transactions || [])
        .filter(t => t.type === "expense" && String(t.partId) === String(p.id))
        .reduce((a, t) => a + (Number(t.amount) || 0), 0);
      return { id: p.id, title: p.title, collected: sum, expense: linkedExpense, net: sum - linkedExpense };
    });

    bankIn += Math.min(slipTotal, totalCollected);
    cashIn += Math.max(0, totalCollected - bankIn);

    (appState.transactions || []).forEach(t => {
      const amt = Number(t.amount) || 0;
      const ch = t.channel || "cash";
      if (t.type === "income") { if (ch === "bank") bankIn += amt; else cashIn += amt; }
      else { if (ch === "bank") bankOut += amt; else cashOut += amt; }
    });

    const cashBal = cashIn - cashOut;
    const bankBal = bankIn - bankOut;
    const totalWalletCredit = Object.values(appState.wallets || {}).reduce((a, b) => a + (Number(b) || 0), 0);

    box.innerHTML = `
      <div class="v130-wallet-grid">
        <div class="v130-wallet-card" style="border-left:5px solid #16a34a;">
          <div style="font-size:0.78rem; color:var(--text-muted);">💵 เงินสดในมือเหรัญญิก (Cash)</div>
          <div style="font-size:1.35rem; font-weight:800; color:#16a34a;">${cashBal.toLocaleString()} ฿</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">รับ ${cashIn.toLocaleString()} ฿ • จ่าย ${cashOut.toLocaleString()} ฿</div>
        </div>
        <div class="v130-wallet-card" style="border-left:5px solid #0284c7;">
          <div style="font-size:0.78rem; color:var(--text-muted);">🏦 เงินในบัญชีพร้อมเพย์/ธนาคาร (Bank)</div>
          <div style="font-size:1.35rem; font-weight:800; color:#0284c7;">${bankBal.toLocaleString()} ฿</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">รับ ${bankIn.toLocaleString()} ฿ • จ่าย ${bankOut.toLocaleString()} ฿</div>
        </div>
        <div class="v130-wallet-card" style="border-left:5px solid #8b5cf6;">
          <div style="font-size:0.78rem; color:var(--text-muted);">💳 เงินฝากล่วงหน้า (Student Wallets)</div>
          <div style="font-size:1.35rem; font-weight:800; color:#7c3aed;">${totalWalletCredit.toLocaleString()} ฿</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">รอหักอัตโนมัติเมื่อเปิดรอบใหม่</div>
        </div>
      </div>
      <details style="margin-bottom:14px; background:var(--surface-soft); border:1px solid var(--border-color); border-radius:12px; padding:10px 14px;">
        <summary style="cursor:pointer; font-weight:700; font-size:0.88rem;">📂 แยกดูรายรับ–รายจ่ายคงเหลือตามแต่ละหมวดหมู่กิจกรรม (แทนรวมก้อนเดียว SYS-COL-01)</summary>
        <div class="table-responsive" style="margin-top:10px;">
          <table>
            <thead><tr><th>หมวดหมู่</th><th style="text-align:right;">เก็บได้จริง</th><th style="text-align:right;">รายจ่ายในหมวด</th><th style="text-align:right;">คงเหลือหมวดนี้</th></tr></thead>
            <tbody>
              ${partBreakdown.map(b => `<tr><td>${esc(b.title)}</td><td style="text-align:right; color:#16a34a; font-weight:700;">+${b.collected.toLocaleString()} ฿</td><td style="text-align:right; color:#dc2626;">-${b.expense.toLocaleString()} ฿</td><td style="text-align:right; font-weight:800;">${b.net.toLocaleString()} ฿</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </details>`;
  }

  // Wrap addTransaction to attach RV/PV running number, Cash/Bank channel, Part link & Receipt image
  const origAddTx = window.addTransaction;
  if (typeof origAddTx === "function") {
    window.addTransaction = function () {
      window.V130Core.ensureState();
      const beforeLen = (appState.transactions || []).length;
      const type = document.getElementById("tx-type")?.value || "expense";
      const channel = document.getElementById("v130-tx-channel")?.value || "cash";
      const partId = document.getElementById("v130-tx-part-link")?.value || "general";
      const fileInput = document.getElementById("v130-tx-receipt-file");
      const file = fileInput && fileInput.files && fileInput.files[0];

      origAddTx.apply(this, arguments);
      if ((appState.transactions || []).length > beforeLen) {
        const newest = appState.transactions[appState.transactions.length - 1] || appState.transactions[0];
        const beYear = new Date().getFullYear() + 543;
        if (appState.voucherCounters.year !== beYear) {
          appState.voucherCounters = { year: beYear, rv: 0, pv: 0 };
        }
        const prefix = type === "income" ? "RV" : "PV";
        const key = type === "income" ? "rv" : "pv";
        appState.voucherCounters[key] = (Number(appState.voucherCounters[key]) || 0) + 1;
        newest.voucherNo = `${prefix}-${beYear}-${String(appState.voucherCounters[key]).padStart(3, "0")}`;
        newest.channel = channel;
        newest.partId = partId;
        newest.title = `[${newest.voucherNo}] ${newest.title}`;

        if (file) {
          const rd = new FileReader();
          rd.onload = ev => {
            newest.receiptImage = ev.target.result;
            saveData(true);
            showToast(`🧾 บันทึกใบสำคัญ ${newest.voucherNo} พร้อมรูปใบเสร็จร้านค้าแล้ว`);
          };
          rd.readAsDataURL(file);
          fileInput.value = "";
        } else {
          saveData(true);
          showToast(`🧾 ออกเลขที่เอกสาร ${newest.voucherNo} เรียบร้อย`);
        }
      }
    };
  }

  // ==================== 9. STUDIO EXTENSIONS: SLIP QUEUE + ANOMALY + BROKEN MEDIA + SMTE MANAGER + CUSTOMIZER ====================
  function mountStudioProPanels() {
    const subtabs = document.querySelector(".studio-subtabs");
    const studioSec = document.getElementById("page-studio");
    if (!subtabs || !studioSec || document.getElementById("studio-panel-v130-hub")) return;

    const addTab = (id, label, renderFn) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "studio-subbtn";
      btn.textContent = label;
      btn.onclick = () => {
        switchStudioTab(id, btn);
        renderFn();
      };
      subtabs.appendChild(btn);

      const panel = document.createElement("div");
      panel.id = "studio-panel-" + id;
      panel.className = "studio-panel";
      studioSec.appendChild(panel);
    };

    addTab("v130-slip-queue", "🛡️ คิวตรวจสลิป (Approve/Hold/Reject)", renderSlipQueuePanel);
    addTab("v130-smte-admin", "🔬 จัดการ 30 บัญชี SMTE", renderSmteAdminPanel);
    addTab("v130-health-tools", "🩺 Anomaly / Broken Media / Cache", renderHealthToolsPanel);
    addTab("v130-hub", "🎛️ ปรับแต่งทุกฟีเจอร์ (ชื่อ/สี/ซ่อน-แสดง)", renderAdminCustomizerPanel);
  }

  function renderSlipQueuePanel() {
    const panel = document.getElementById("studio-panel-v130-slip-queue");
    if (!panel) return;
    window.V130Core.ensureState();
    const list = (appState.pendingSlips || []).filter(p => slipQueueFilter === "all" || p.status === slipQueueFilter);
    const counts = {
      pending: (appState.pendingSlips || []).filter(p => p.status === "pending").length,
      hold: (appState.pendingSlips || []).filter(p => p.status === "hold").length,
      approved: (appState.pendingSlips || []).filter(p => p.status === "approved").length,
      rejected: (appState.pendingSlips || []).filter(p => p.status === "rejected").length
    };

    panel.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <h3>🛡️ คิวตรวจสอบสลิปกึ่งอัตโนมัติ (Semi-Automatic Approval Queue)</h3>
          <div class="cf-queue-filters">
            <button type="button" class="filter-pill ${slipQueueFilter === "pending" ? "active" : ""}" onclick="window.V130UI.setSlipFilter('pending')">รอตรวจ (${counts.pending})</button>
            <button type="button" class="filter-pill ${slipQueueFilter === "hold" ? "active" : ""}" onclick="window.V130UI.setSlipFilter('hold')">พักไว้ Hold (${counts.hold})</button>
            <button type="button" class="filter-pill ${slipQueueFilter === "approved" ? "active" : ""}" onclick="window.V130UI.setSlipFilter('approved')">อนุมัติแล้ว (${counts.approved})</button>
            <button type="button" class="filter-pill ${slipQueueFilter === "rejected" ? "active" : ""}" onclick="window.V130UI.setSlipFilter('rejected')">ปฏิเสธ (${counts.rejected})</button>
            <button type="button" class="filter-pill ${slipQueueFilter === "all" ? "active" : ""}" onclick="window.V130UI.setSlipFilter('all')">ทั้งหมด</button>
          </div>
        </div>
        ${list.length === 0 ? `<p style="text-align:center; padding:24px; color:var(--text-muted);">ไม่มีรายการสลิปในหมวดนี้</p>` : list.map(p => `
          <div class="v130-slip-card">
            <img src="${esc(p.thumb || "")}" class="v130-slip-thumb" alt="slip" onclick="window.open(this.src,'_blank')">
            <div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                <strong>เลขที่ ${esc(p.studentNo)} ${esc(p.studentName)}</strong>
                <span class="cf-queue-status-badge cf-st-${esc(p.status)}">${esc(p.status.toUpperCase())}</span>
              </div>
              <div style="font-size:0.86rem; margin:6px 0;">
                ยอดที่ระบุ: <strong style="color:var(--primary);">${Number(p.detectedAmount).toLocaleString()} ฿</strong>
                (เกณฑ์: ${Number(p.expectedAmount || 0).toLocaleString()} ฿) • ธนาคาร: ${esc(p.bank)}
              </div>
              <div style="margin:6px 0;">
                ${(p.checks || []).map(c => `<span class="cf-check-pill ${c.level === "ok" ? "cf-check-ok" : (c.level === "warn" ? "cf-check-warn" : "cf-check-err")}">${esc(c.text)}</span>`).join("")}
              </div>
              <input type="text" id="v130-reason-${esc(p.id)}" value="${esc(p.adminNote || "")}" placeholder="ระบุเหตุผล (เช่น ยอดไม่ตรง, ชื่อผู้รับไม่ตรง, สลิปเก่าเกินกำหนด)" style="margin-top:6px; font-size:0.8rem;">
            </div>
            <div style="display:flex; flex-direction:column; gap:6px; min-width:130px;">
              ${p.status !== "approved" ? `<button type="button" class="btn btn-sm" onclick="window.V130Core.decidePendingSlip('${esc(p.id)}','approved',document.getElementById('v130-reason-${esc(p.id)}').value)">✅ อนุมัติตัดยอด</button>` : ""}
              ${p.status !== "hold" && p.status !== "approved" ? `<button type="button" class="btn btn-warning btn-sm" onclick="window.V130Core.decidePendingSlip('${esc(p.id)}','hold',document.getElementById('v130-reason-${esc(p.id)}').value)">⏸️ พักไว้ (Hold)</button>` : ""}
              ${p.status !== "rejected" && p.status !== "approved" ? `<button type="button" class="btn btn-danger btn-sm" onclick="window.V130Core.decidePendingSlip('${esc(p.id)}','rejected',document.getElementById('v130-reason-${esc(p.id)}').value)">❌ ปฏิเสธ</button>` : ""}
            </div>
          </div>`).join("")}
      </div>`;
  }

  function renderSmteAdminPanel() {
    const panel = document.getElementById("studio-panel-v130-smte-admin");
    if (!panel) return;
    window.V130Core.ensureState();
    panel.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <div>
            <h3>🔬 จัดการบัญชีนักเรียน SMTE (30 บัญชี)</h3>
            <p style="font-size:0.82rem; color:var(--text-muted);">แก้ไขรหัสผ่าน เปิด/ปิดสิทธิ์รายบัญชี และบันทึกข้อมูลโปรไฟล์ส่วนตัวให้เชื่อมกับข้อมูลหลัก</p>
          </div>
          <button type="button" class="btn btn-sm" onclick="window.V130UI.saveAllSmteAccounts()">💾 บันทึกบัญชี SMTE ทั้งหมด</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead><tr><th>เลขที่</th><th>Username</th><th>รหัสผ่าน</th><th>ผูกนักเรียน</th><th>บันทึกโปรไฟล์</th><th>เปิดใช้งาน</th></tr></thead>
            <tbody>
              ${(appState.smteAccounts || []).map((a, idx) => `
                <tr>
                  <td><strong>${a.no}</strong></td>
                  <td><input type="text" data-smte-idx="${idx}" data-field="username" value="${esc(a.username)}" style="min-width:95px;"></td>
                  <td><input type="text" data-smte-idx="${idx}" data-field="password" value="${esc(a.password)}" style="min-width:110px;"></td>
                  <td>
                    <select data-smte-idx="${idx}" data-field="studentId" style="min-width:150px;">
                      ${(appState.students || []).map(st => `<option value="${st.id}" ${Number(a.studentId) === Number(st.id) ? "selected" : ""}>${st.no}. ${esc(st.name)}</option>`).join("")}
                    </select>
                  </td>
                  <td><input type="text" data-smte-idx="${idx}" data-field="academicNote" value="${esc(a.academicNote || "")}" placeholder="บันทึกเพิ่มเติม..."></td>
                  <td style="text-align:center;"><input type="checkbox" data-smte-idx="${idx}" data-field="enabled" ${a.enabled !== false ? "checked" : ""} style="width:auto;"></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function saveAllSmteAccounts() {
    document.querySelectorAll("[data-smte-idx]").forEach(el => {
      const idx = Number(el.dataset.smteIdx);
      const field = el.dataset.field;
      const acc = appState.smteAccounts[idx];
      if (!acc) return;
      if (field === "enabled") acc.enabled = el.checked;
      else if (field === "studentId") acc.studentId = Number(el.value);
      else acc[field] = el.value.trim();
    });
    saveData(true);
    showToast("✅ บันทึกข้อมูลบัญชี SMTE ทั้ง 30 บัญชีเรียบร้อย");
  }

  // ==================== 10. ANOMALY CHECK + BROKEN MEDIA CHECKER + SELECTIVE CACHE RESET ====================
  function renderHealthToolsPanel() {
    const panel = document.getElementById("studio-panel-v130-health-tools");
    if (!panel) return;
    panel.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3>🩺 โหมดตรวจสอบความผิดปกติอัตโนมัติ (Anomaly Check)</h3>
          <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:10px;">สแกนเลขที่ซ้ำ, รหัสผ่านสั้นเกินไป, ยอดจ่ายเกินเกณฑ์ไม่มีหมายเหตุ และสลิปวันที่เก่าผิดปกติ</p>
          <button type="button" class="btn btn-sm" onclick="window.V130UI.runAnomalyScan()">🔍 เริ่มสแกนความผิดปกติทันที</button>
          <div id="v130-anomaly-result" style="margin-top:12px;"></div>
        </div>
        <div class="card">
          <h3>🔗 ตัวตรวจจับลิงก์สื่อที่เสีย (Broken Media Checker)</h3>
          <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:10px;">ตรวจสอบรูปพื้นหลัง แบนเนอร์ โลโก้ วิดีโอ และเพลง BGM จาก Cloud ว่ายังโหลดได้หรือไม่</p>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V130UI.runBrokenMediaScan()">🧪 ตรวจสอบลิงก์สื่อทั้งหมด</button>
          <div id="v130-media-result" style="margin-top:12px;"></div>
        </div>
      </div>
      <div class="card">
        <h3>🧹 ล้างแคชเฉพาะส่วนในเครื่อง (Selective Cache Reset)</h3>
        <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:10px;">ปลอดภัย 100% — ไม่ลบข้อมูลการเงินหรือคิวออฟไลน์ที่รอซิงค์</p>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V130Core.resetSelectiveCache('media')">🖼️ ล้างแคชรูปภาพ</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V130Core.resetSelectiveCache('font')">🔤 รีเซ็ตฟอนต์</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V130Core.resetSelectiveCache('theme')">🎨 รีเซ็ตธีมเฉพาะเครื่อง</button>
        </div>
      </div>`;
  }

  function runAnomalyScan() {
    const out = document.getElementById("v130-anomaly-result");
    if (!out) return;
    const issues = [];

    // 1. Duplicate student numbers
    const seenNo = {};
    (appState.students || []).forEach(st => {
      if (seenNo[st.no]) issues.push(`⚠️ เลขที่ซ้ำกัน: เลขที่ ${st.no} (${seenNo[st.no]} กับ ${st.name})`);
      else seenNo[st.no] = st.name;
    });

    // 2. Weak passwords
    if ((appState.adminPass || "").length < 8) issues.push("🔐 รหัสผ่านแอดมินสั้นกว่า 8 ตัวอักษร");
    (appState.smteAccounts || []).forEach(a => {
      if (a.enabled !== false && (a.password || "").length < 6) {
        issues.push(`🔐 บัญชี SMTE ${a.username} มีรหัสผ่านสั้นเกินไป (< 6 ตัวอักษร)`);
      }
    });

    // 3. Overpayment cells without note
    (appState.parts || []).forEach(p => {
      (appState.students || []).forEach(st => {
        for (let i = 1; i <= (Number(p.sessions) || 1); i++) {
          const req = getSessionRequiredAmount(p, i);
          const paid = getPaymentPaidAmount(p, st.id, i);
          if (req > 0 && paid > req && !st.note) {
            issues.push(`💸 ยอดจ่ายเกินเกณฑ์ไม่มีหมายเหตุ: ${st.name} (${p.title} รอบ ${i}: จ่าย ${paid}/${req} ฿)`);
          }
        }
      });
    });

    // 4. Old slips (> 30 days mismatch)
    Object.values(appState.verifiedSlips || {}).forEach(s => {
      if (s.date && (Date.now() - new Date(s.date).getTime()) / 86400000 > 180) {
        issues.push(`🧾 สลิปเก่ากว่า 180 วัน: ${s.studentName} (${s.amount} ฿)`);
      }
    });

    out.innerHTML = issues.length === 0
      ? `<div class="v130-diag-box v130-diag-ok">✅ ไม่พบความผิดปกติในฐานข้อมูล</div>`
      : `<div class="v130-diag-box v130-diag-warn"><strong>พบ ${issues.length} รายการควรตรวจสอบ:</strong><br>${issues.map(x => `<div>• ${esc(x)}</div>`).join("")}</div>`;
  }

  async function runBrokenMediaScan() {
    const out = document.getElementById("v130-media-result");
    if (!out) return;
    out.innerHTML = `<div class="v130-diag-box v130-diag-warn">⏳ กำลังทดสอบการโหลดลิงก์สื่อทั้งหมด...</div>`;
    const s = appState.settings || {};
    const urls = [
      ["พื้นหลังเว็บ", s.bgImage],
      ["แบนเนอร์ภาพ", s.heroBgImage],
      ["แบนเนอร์วิดีโอ", s.heroVideoUrl],
      ["โลโก้ห้อง", s.logoImage],
      ["พื้นหลังหน้าต้อนรับ", s.gateBgImage],
      ["วิดีโอหน้าต้อนรับ", s.gateBgVideo],
      ["ไฟล์เสียง BGM", s.bgmUrl]
    ].filter(([, u]) => u && /^https?:\/\//i.test(u));

    if (urls.length === 0) {
      out.innerHTML = `<div class="v130-diag-box v130-diag-ok">ℹ️ ไม่มีลิงก์สื่อภายนอก (URL) ที่ต้องตรวจสอบ</div>`;
      return;
    }

    const results = await Promise.all(urls.map(([label, url]) => new Promise(resolve => {
      if (/\.(mp4|webm|ogg|mp3)(\?|$)/i.test(url)) {
        fetch(url, { mode: "no-cors" }).then(() => resolve({ label, ok: true, url })).catch(() => resolve({ label, ok: false, url }));
      } else {
        const im = new Image();
        im.onload = () => resolve({ label, ok: true, url });
        im.onerror = () => resolve({ label, ok: false, url });
        im.src = typeof normalizeImageUrl === "function" ? normalizeImageUrl(url) : url;
      }
    })));

    out.innerHTML = results.map(r => `
      <div class="v130-diag-box ${r.ok ? "v130-diag-ok" : "v130-diag-err"}" style="margin-top:6px; padding:8px 10px;">
        ${r.ok ? "✅ โหลดได้ปกติ" : "❌ ลิงก์เสียหรือติดสิทธิ์เข้าถึง"} — <strong>${esc(r.label)}</strong>
      </div>`).join("");
  }

  // ==================== 11. UPGRADED EMAIL-BLAST PRO (QUOTA, DELAY, ADMIN TEST, MIN ARREARS, PART FILTER, PER-USER STATUS) ====================
  function enhanceEmailBlastPro() {
    const panel = document.getElementById("studio-panel-email-blast");
    if (!panel || document.getElementById("v130-email-pro-controls")) return;
    const btn = document.getElementById("btn-send-batch-emails");
    if (!btn) return;

    const wrap = document.createElement("div");
    wrap.id = "v130-email-pro-controls";
    wrap.className = "surface-panel";
    wrap.style.cssText = "background:var(--surface-soft); padding:12px; border-radius:12px; border:1.5px solid var(--primary); margin:10px 0;";
    wrap.innerHTML = `
      <h4 style="font-size:0.88rem; margin-bottom:8px;">🎛️ ตัวกรองขั้นสูง & การจำกัดโควตาการส่งอีเมล</h4>
      <div class="grid-2" style="gap:8px;">
        <div class="form-group" style="margin-bottom:6px;">
          <label style="font-size:0.78rem;">ค้างชำระขั้นต่ำ (บาท)</label>
          <input type="number" id="v130-email-min-arrears" value="0" min="0">
        </div>
        <div class="form-group" style="margin-bottom:6px;">
          <label style="font-size:0.78rem;">เฉพาะหมวดหมู่</label>
          <select id="v130-email-part-filter"><option value="all">ทุกหมวดหมู่</option></select>
        </div>
        <div class="form-group" style="margin-bottom:6px;">
          <label style="font-size:0.78rem;">หน่วงเวลาต่อฉบับ (ms)</label>
          <input type="number" id="v130-email-delay" value="${cfg().emailRateDelayMs || 900}" min="300" max="5000">
        </div>
        <div class="form-group" style="margin-bottom:6px;">
          <label style="font-size:0.78rem;">อีเมลแอดมินสำหรับทดสอบส่ง 1 ฉบับ</label>
          <input type="email" id="v130-email-admin-test" placeholder="admin@example.com">
        </div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="window.V130UI.sendAdminTestEmail()">🧪 ทดสอบส่งเข้าอีเมลแอดมิน 1 ฉบับ</button>
        <button type="button" class="btn btn-sm" onclick="window.V130UI.runControlledEmailBlast()">🚀 ส่งอีเมลแบบจำกัดโควตา & รายงานสถานะรายคน</button>
      </div>
      <div id="v130-email-status-log" style="margin-top:10px; max-height:190px; overflow-y:auto; font-size:0.8rem;"></div>`;
    btn.parentNode.insertBefore(wrap, btn);
    refreshEmailPartFilter();
  }

  function refreshEmailPartFilter() {
    const sel = document.getElementById("v130-email-part-filter");
    if (!sel) return;
    sel.innerHTML = `<option value="all">ทุกหมวดหมู่</option>` +
      (appState.parts || []).map(p => `<option value="${p.id}">${esc(p.title)}</option>`).join("");
  }

  async function sendOneEmailViaGas(to, subject, body) {
    const gasUrl = (appState.gasUrl || EMBEDDED_GAS_URL || "").trim();
    const res = await fetch(gasUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "sendSingleEmail", to, subject, body })
    });
    const txt = await res.text();
    const json = JSON.parse(txt);
    if (!res.ok || json.status !== "ok") throw new Error(json.message || "ส่งไม่สำเร็จ");
    return json;
  }

  async function sendAdminTestEmail() {
    const adminEmail = (document.getElementById("v130-email-admin-test")?.value || "").trim();
    if (!adminEmail) return showToast("⚠️ กรุณากรอกอีเมลแอดมินก่อนทดสอบ");
    const log = document.getElementById("v130-email-status-log");
    log.innerHTML = `⏳ กำลังทดสอบส่งเข้า ${esc(adminEmail)}...`;
    try {
      const subj = "[TEST] " + (document.getElementById("email-subject-tpl")?.value || "ทดสอบระบบส่งอีเมล");
      const body = document.getElementById("email-body-tpl")?.value || "ทดสอบการส่งอีเมลจาก Class Fund V1.3.0";
      await sendOneEmailViaGas(adminEmail, subj, body);
      log.innerHTML = `<div class="v130-diag-box v130-diag-ok">✅ ทดสอบส่งเข้าอีเมลแอดมิน (${esc(adminEmail)}) สำเร็จ!</div>`;
    } catch (e) {
      log.innerHTML = `<div class="v130-diag-box v130-diag-err">❌ ส่งทดสอบไม่สำเร็จ: ${esc(e.message)}</div>`;
    }
  }

  async function runControlledEmailBlast() {
    const minArrears = Number(document.getElementById("v130-email-min-arrears")?.value) || 0;
    const partFilter = document.getElementById("v130-email-part-filter")?.value || "all";
    const delayMs = Math.max(300, Number(document.getElementById("v130-email-delay")?.value) || 900);
    const quota = Number(cfg().emailDailyQuota || 80);
    const subjTpl = document.getElementById("email-subject-tpl")?.value || "";
    const bodyTpl = document.getElementById("email-body-tpl")?.value || "";
    const log = document.getElementById("v130-email-status-log");

    const targets = (appState.students || []).map(st => {
      const arList = getStudentArrearsList(st.id, partFilter, "due");
      const arSum = arList.reduce((s, a) => s + a.amount, 0);
      return { st, arSum, arDetail: arList.map(a => `${a.partTitle.split(":")[0]} ${a.label} (${a.amount}฿)`).join(", ") || "ไม่มี" };
    }).filter(x => x.st.email && x.st.email.includes("@") && x.arSum >= minArrears).slice(0, quota);

    if (targets.length === 0) {
      log.innerHTML = `<div class="v130-diag-box v130-diag-warn">ℹ️ ไม่พบนักเรียนที่มีอีเมลและตรงเงื่อนไขค้างเกิน ${minArrears} ฿</div>`;
      return;
    }

    log.innerHTML = `<strong>กำลังส่งทั้งหมด ${targets.length} ฉบับ (หน่วง ${delayMs}ms/ฉบับ)...</strong>`;
    let okCount = 0, failCount = 0;

    for (const item of targets) {
      const replaceVars = str => str
        .replace(/\{name\}/g, item.st.name || "")
        .replace(/\{nickname\}/g, item.st.nickname || "")
        .replace(/\{no\}/g, String(item.st.no || ""))
        .replace(/\{code\}/g, item.st.studentCode || "")
        .replace(/\{arrears\}/g, item.arSum.toLocaleString())
        .replace(/\{arrears_detail\}/g, item.arDetail);

      try {
        await sendOneEmailViaGas(item.st.email, replaceVars(subjTpl), replaceVars(bodyTpl));
        okCount++;
        log.innerHTML += `<div style="color:#16a34a;">✅ [สำเร็จ] เลขที่ ${item.st.no} ${esc(item.st.name)} (${esc(item.st.email)})</div>`;
      } catch (err) {
        failCount++;
        log.innerHTML += `<div style="color:#dc2626;">❌ [ล้มเหลว] เลขที่ ${item.st.no} ${esc(item.st.name)}: ${esc(err.message)}</div>`;
      }
      await new Promise(r => setTimeout(r, delayMs));
    }
    log.innerHTML += `<div style="margin-top:6px; font-weight:700;">สรุปผล: สำเร็จ ${okCount} / ล้มเหลว ${failCount} ฉบับ</div>`;
  }

  // ==================== 12. ADMIN MASTER FEATURE CUSTOMIZER (CUSTOMIZE ALL NEW FEATURES) ====================
  function renderAdminCustomizerPanel() {
    const panel = document.getElementById("studio-panel-v130-hub");
    if (!panel) return;
    const c = cfg();
    panel.innerHTML = `
      <div class="card" style="border:2px solid var(--primary);">
        <h3 style="margin-bottom:8px;">🎛️ ศูนย์ปรับแต่งฟีเจอร์ V1.3.0 ทั้งหมด (ชื่อ / สี / เอฟเฟกต์ / แสดงหรือซ่อน)</h3>
        <div class="grid-2">
          <div class="form-group"><label>ปุ่มล็อกอินนักเรียน SMTE</label><select id="cust-smte-en"><option value="true" ${c.smteLoginEnabled ? "selected" : ""}>🟢 แสดง</option><option value="false" ${!c.smteLoginEnabled ? "selected" : ""}>🔴 ซ่อน</option></select></div>
          <div class="form-group"><label>ชื่อปุ่ม SMTE</label><input type="text" id="cust-smte-lbl" value="${esc(c.smteBtnLabel)}"></div>
          <div class="form-group"><label>สีธีม SMTE</label><input type="color" id="cust-smte-col" value="${esc(c.smteColor || "#6366f1")}"></div>
          <div class="form-group"><label>แท็บปฏิทินการเงิน</label><select id="cust-cal-en"><option value="true" ${c.calendarEnabled ? "selected" : ""}>🟢 แสดง</option><option value="false" ${!c.calendarEnabled ? "selected" : ""}>🔴 ซ่อน</option></select></div>
          <div class="form-group"><label>ชื่อแท็บปฏิทิน</label><input type="text" id="cust-cal-lbl" value="${esc(c.calendarTabLabel)}"></div>
          <div class="form-group"><label>สีธีมปฏิทิน</label><input type="color" id="cust-cal-col" value="${esc(c.calendarColor || "#0ea5e9")}"></div>
          <div class="form-group"><label>แท็บใบเสร็จส่วนตัวนักเรียน</label><select id="cust-rec-en"><option value="true" ${c.receiptTabEnabled ? "selected" : ""}>🟢 แสดง</option><option value="false" ${!c.receiptTabEnabled ? "selected" : ""}>🔴 ซ่อน</option></select></div>
          <div class="form-group"><label>ชื่อแท็บใบเสร็จ</label><input type="text" id="cust-rec-lbl" value="${esc(c.receiptTabLabel)}"></div>
          <div class="form-group"><label>ระบบเครดิตล่วงหน้า (Wallet)</label><select id="cust-wal-en"><option value="true" ${c.walletEnabled ? "selected" : ""}>🟢 เปิดใช้งาน</option><option value="false" ${!c.walletEnabled ? "selected" : ""}>🔴 ปิด</option></select></div>
          <div class="form-group"><label>อันดับความสม่ำเสมอ (Consistency)</label><select id="cust-con-en"><option value="true" ${c.consistencyEnabled ? "selected" : ""}>🟢 แสดง</option><option value="false" ${!c.consistencyEnabled ? "selected" : ""}>🔴 ซ่อน</option></select></div>
          <div class="form-group"><label>ตรวจสลิปเคร่งครัดเข้าคิวแอดมินเสมอ</label><select id="cust-slip-strict"><option value="true" ${c.strictSlipMode ? "selected" : ""}>🛡️ บังคับเข้าคิวแอดมินทุกใบ (ปลอดภัยสูงสุด)</option><option value="false" ${!c.strictSlipMode ? "selected" : ""}>⚡ ตัดยอดอัตโนมัติเฉพาะใบที่ผ่านทุกข้อ 100%</option></select></div>
          <div class="form-group"><label>อายุสลิปสูงสุดที่ยอมรับ (ชั่วโมง)</label><input type="number" id="cust-slip-hrs" value="${Number(c.slipMaxAgeHours || 72)}" min="1" max="720"></div>
        </div>
        <button type="button" class="btn" onclick="window.V130UI.saveAdminCustomizations()">💾 บันทึกและซิงค์การปรับแต่งทุกเครื่อง</button>
      </div>`;
  }

  function saveAdminCustomizations() {
    const c = cfg();
    c.smteLoginEnabled = document.getElementById("cust-smte-en").value === "true";
    c.smteBtnLabel = document.getElementById("cust-smte-lbl").value.trim() || c.smteBtnLabel;
    c.smteColor = document.getElementById("cust-smte-col").value;
    c.calendarEnabled = document.getElementById("cust-cal-en").value === "true";
    c.calendarTabLabel = document.getElementById("cust-cal-lbl").value.trim() || c.calendarTabLabel;
    c.calendarColor = document.getElementById("cust-cal-col").value;
    c.receiptTabEnabled = document.getElementById("cust-rec-en").value === "true";
    c.receiptTabLabel = document.getElementById("cust-rec-lbl").value.trim() || c.receiptTabLabel;
    c.walletEnabled = document.getElementById("cust-wal-en").value === "true";
    c.consistencyEnabled = document.getElementById("cust-con-en").value === "true";
    c.strictSlipMode = document.getElementById("cust-slip-strict").value === "true";
    c.slipAutoApproveExact = !c.strictSlipMode;
    c.slipMaxAgeHours = Number(document.getElementById("cust-slip-hrs").value) || 72;

    applyFeatureCustomizations();
    refreshAll();
    saveData(true);
    showToast("✅ บันทึกและซิงค์การปรับแต่งฟีเจอร์เรียบร้อย");
  }

  // ==================== 13. BOOTSTRAP & HOOK INTO renderAll ====================
  function refreshAll() {
    applyFeatureCustomizations();
    renderConsistencyWidget();
    renderFinancialCalendar();
    renderMyAccountAndReceipts();
    enhanceCollectionPageUI();
    enhanceLedgerPageUI();
    enhanceEmailBlastPro();
    refreshEmailPartFilter();
    if (isAdmin) renderSlipQueuePanel();
  }

  function bootV130UI() {
    window.V130Core.ensureState();
    mountSmteGateUI();
    mountNewTabsAndSections();
    mountStudioProPanels();
    refreshAll();

    const origRenderAll = window.renderAll;
    if (typeof origRenderAll === "function" && !origRenderAll.__v130Wrapped) {
      window.renderAll = function () {
        origRenderAll.apply(this, arguments);
        refreshAll();
      };
      window.renderAll.__v130Wrapped = true;
    }

    const origLogout = window.logoutToLanding;
    if (typeof origLogout === "function") {
      window.logoutToLanding = function () {
        currentSmteAccount = null;
        origLogout.apply(this, arguments);
        applyFeatureCustomizations();
      };
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(bootV130UI, 200));
  } else {
    setTimeout(bootV130UI, 200);
  }

  window.V130UI = {
    refreshAll,
    submitSmteLogin,
    backFromSmte,
    renderMyAccountAndReceipts,
    shiftCalendar,
    addCalendarEvent,
    filterCollectRows,
    applyExportPrivacyMask,
    setSlipFilter: (f) => { slipQueueFilter = f; renderSlipQueuePanel(); },
    renderSlipQueuePanel,
    saveAllSmteAccounts,
    runAnomalyScan,
    runBrokenMediaScan,
    sendAdminTestEmail,
    runControlledEmailBlast,
    saveAdminCustomizations
  };
})();