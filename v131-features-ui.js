/* ==========================================================================
   Class Fund V1.3.1 (Minor Update) — UI Modules (Part 3 of 3)
   Formal Personal Profile (Admin-Editable), Unified Slip Approval Center,
   Fixed Email Template Bar, Admin Feature Controls, Receipts/Wallet & More
   ========================================================================== */
(function () {
  "use strict";

  let activeSmteStudentId = null;
  let activeProfileTab = "overview";
  let slipQueueFilter = "pending";

  function safeIsAdmin() {
    return typeof isAdmin !== "undefined" ? Boolean(isAdmin) : Boolean(window.isAdmin);
  }

  function safeShowToast(msg) {
    if (typeof showToast === "function") showToast(msg);
  }

  function safePlaySound(type) {
    if (typeof playSound === "function") playSound(type);
  }

  function esc(v) {
    return String(v === undefined || v === null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function core() {
    return window.V131Core;
  }

  function injectSmteGateButton() {
    const c = core();
    if (!c || typeof appState === "undefined" || !appState) return;
    c.ensureState();
    const cfg = appState.featureConfig;
    const stepMain = document.getElementById("entry-step-main");
    if (!stepMain) return;

    let btn = document.getElementById("btn-entry-smte-v131");
    if (!cfg.smteLoginEnabled) {
      if (btn) btn.style.display = "none";
      return;
    }
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btn-entry-smte-v131";
      btn.className = "btn-entry-smte";
      btn.onclick = openSmteLoginStep;
      const studentBtn = document.getElementById("btn-entry-student-main");
      if (studentBtn && studentBtn.parentNode) {
        studentBtn.insertAdjacentElement("afterend", btn);
      } else {
        stepMain.appendChild(btn);
      }
    }
    btn.style.display = "flex";
    btn.textContent = cfg.smteBtnLabel || "🎓 เข้าสู่ระบบโปรไฟล์ส่วนตัว (SMTE / สมาชิก)";

    if (!document.getElementById("entry-step-smte")) {
      const card = document.getElementById("entry-gate-card");
      if (card) {
        const div = document.createElement("div");
        div.id = "entry-step-smte";
        div.style.display = "none";
        div.innerHTML = `
          <div class="entry-logo-circle" style="background:linear-gradient(135deg,#0f4c81,#0284c7);">🎓</div>
          <h2 class="entry-title-text">เข้าสู่ระบบโปรไฟล์ส่วนตัว</h2>
          <p class="entry-subtitle-text">เข้าดูข้อมูลส่วนตัวทางการ ยอดชำระ ใบเสร็จรับเงินดิจิทัล และกล่องข้อความ</p>
          <div class="form-group" style="text-align:left;">
            <label>ชื่อผู้ใช้ (Username เช่น smte01 หรือเลขที่)</label>
            <input type="text" id="smte-login-user" placeholder="เช่น smte01">
          </div>
          <div class="form-group" style="text-align:left;">
            <label>รหัสผ่านส่วนตัว (Password)</label>
            <input type="password" id="smte-login-pass" placeholder="เช่น SMTE1001" onkeydown="if(event.key==='Enter') window.V131UI.submitSmteLogin()">
          </div>
          <button type="button" class="btn-entry-student" style="background:linear-gradient(135deg,#0f4c81,#0284c7);" onclick="window.V131UI.submitSmteLogin()">🔓 เข้าสู่โปรไฟล์ส่วนตัว</button>
          <div style="margin-top:10px;">
            <button type="button" class="btn-entry-admin-sub" onclick="window.V131UI.backFromSmte()">← กลับหน้าหลัก</button>
          </div>
        `;
        card.appendChild(div);
      }
    }
  }

  function openSmteLoginStep() {
    safePlaySound("click");
    const main = document.getElementById("entry-step-main");
    const adm = document.getElementById("entry-step-admin");
    const smte = document.getElementById("entry-step-smte");
    if (main) main.style.display = "none";
    if (adm) adm.style.display = "none";
    if (smte) smte.style.display = "block";
    setTimeout(() => document.getElementById("smte-login-user")?.focus(), 80);
  }

  function backFromSmte() {
    const main = document.getElementById("entry-step-main");
    const smte = document.getElementById("entry-step-smte");
    if (smte) smte.style.display = "none";
    if (main) main.style.display = "block";
  }

  function submitSmteLogin() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const u = (document.getElementById("smte-login-user")?.value || "").trim().toLowerCase();
    const p = (document.getElementById("smte-login-pass")?.value || "").trim();
    const acc = (appState.smteAccounts || []).find(
      (a) => a.enabled !== false && (String(a.username).toLowerCase() === u || String(a.no) === u) && String(a.password) === p
    );
    if (!acc) {
      safePlaySound("error");
      safeShowToast("❌ ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (ตัวอย่าง: smte01 / SMTE1001)");
      return;
    }
    acc.lastLoginAt = new Date().toISOString();
    activeSmteStudentId = Number(acc.studentId || acc.id);
    if (typeof enterAsStudent === "function") enterAsStudent();
    renderSmtePortalBadge();
    setTimeout(() => openPersonalProfileModal(activeSmteStudentId), 200);
  }

  function renderSmtePortalBadge() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const cluster = document.querySelector(".top-status-cluster");
    if (!cluster) return;
    const adminFlag = safeIsAdmin();

    let btn = document.getElementById("v131-top-profile-btn");
    if (!appState.featureConfig.smteLoginEnabled && !adminFlag) {
      if (btn) btn.remove();
      return;
    }
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "v131-top-profile-btn";
      btn.className = "v131-smte-portal-btn";
      cluster.prepend(btn);
    }

    if (activeSmteStudentId) {
      const st = (appState.students || []).find((s) => Number(s.id) === Number(activeSmteStudentId));
      const unread = (appState.smteInbox || []).filter((m) => Number(m.toStudentId) === Number(activeSmteStudentId) && !m.read).length;
      btn.innerHTML = `👤 ${esc(st ? (st.nickname || st.name) : "โปรไฟล์ของฉัน")}${unread ? ` <span class="badge-count">${unread}</span>` : ""}`;
      btn.onclick = () => openPersonalProfileModal(activeSmteStudentId);
    } else if (adminFlag) {
      btn.innerHTML = `🪪 ดู/แก้ไขโปรไฟล์สมาชิก`;
      btn.onclick = () => openPersonalProfileModal((appState.students[0] && appState.students[0].id) || 1);
    } else {
      btn.innerHTML = `🪪 โปรไฟล์ส่วนตัว`;
      btn.onclick = () => {
        if (typeof previewLandingGate === "function") previewLandingGate();
        setTimeout(openSmteLoginStep, 80);
      };
    }
  }

  function ensureProfileModalExists() {
    if (document.getElementById("v131-profile-modal")) return;
    const modal = document.createElement("div");
    modal.id = "v131-profile-modal";
    modal.className = "modal-backdrop";
    modal.innerHTML = `<div class="modal-box v131-profile-modal-box" id="v131-profile-modal-content"></div>`;
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
    document.body.appendChild(modal);
  }

  function openPersonalProfileModal(studentId, tabName = null) {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    ensureProfileModalExists();
    if (tabName) activeProfileTab = tabName;
    const sid = Number(studentId || activeSmteStudentId || (appState.students[0] && appState.students[0].id) || 1);
    const st = (appState.students || []).find((s) => Number(s.id) === sid);
    if (!st) {
      safeShowToast("❌ ไม่พบข้อมูลสมาชิก");
      return;
    }
    const acc = (appState.smteAccounts || []).find((a) => Number(a.studentId || a.id) === sid) || {
      studentId: sid, username: `smte${String(st.no).padStart(2, "0")}`, password: "", allowSelfEdit: true, profileBio: ""
    };
    const pCfg = appState.profileConfig;
    const fCfg = appState.featureConfig;
    const adminFlag = safeIsAdmin();

    document.documentElement.style.setProperty("--v131-profile-accent", pCfg.accentColor || "#0f4c81");

    let totalPaid = 0;
    (appState.parts || []).forEach((part) => {
      const cnt = Number(part.sessions) || 1;
      for (let i = 1; i <= cnt; i++) {
        totalPaid += typeof getPaymentPaidAmount === "function" ? getPaymentPaidAmount(part, st.id, i) : 0;
      }
    });
    const arrearsList = typeof getStudentArrearsList === "function" ? getStudentArrearsList(st.id, "all", "due") : [];
    const totalArrears = arrearsList.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const walletBal = core().getStudentWallet(st.id);
    const myReceipts = (appState.receipts || []).filter((r) => Number(r.studentId) === sid);
    const myInbox = (appState.smteInbox || []).filter((m) => Number(m.toStudentId) === sid);
    const unreadCount = myInbox.filter((m) => !m.read).length;

    const canEditSelf = adminFlag || (pCfg.allowSelfEditGlobal !== false && acc.allowSelfEdit !== false);
    const initials = String(st.no || "#").padStart(2, "0");

    const adminSwitcher = adminFlag
      ? `<div style="background:rgba(255,255,255,0.14); border-radius:10px; padding:6px 10px; margin-top:10px; display:flex; gap:8px; align-items:center; flex-wrap:wrap; font-size:0.78rem;">
          <span>👑 มุมมองแอดมิน — เลือกสมาชิก:</span>
          <select style="width:auto; padding:4px 8px; font-size:0.78rem; color:#0f172a;" onchange="window.V131UI.openPersonalProfileModal(Number(this.value))">
            ${(appState.students || []).map((s) => `<option value="${s.id}" ${Number(s.id) === sid ? "selected" : ""}>เลขที่ ${s.no} — ${esc(s.name)}</option>`).join("")}
          </select>
          <button type="button" class="btn btn-white btn-sm" style="padding:3px 10px; font-size:0.74rem;" onclick="window.V131UI.openProfileConfigShortcut()">⚙️ ปรับแต่งหน้าโปรไฟล์</button>
        </div>`
      : "";

    const tabs = [
      { id: "overview", label: "📋 ข้อมูลส่วนตัว & สถานะ", show: true },
      { id: "receipts", label: `🧾 ใบเสร็จรับเงิน (${myReceipts.length})`, show: pCfg.showReceiptsTab !== false },
      { id: "wallet", label: `💳 Wallet (${walletBal.toLocaleString()}฿)`, show: pCfg.showWalletTab !== false && fCfg.walletEnabled !== false },
      { id: "inbox", label: `📬 กล่องข้อความ${unreadCount ? ` (${unreadCount})` : ""}`, show: pCfg.showInboxTab !== false },
      { id: "edit", label: adminFlag ? "✏️ แก้ไขข้อมูล (แอดมิน)" : "⚙️ แก้ไขข้อมูลส่วนตัว", show: canEditSelf }
    ].filter((t) => t.show);

    if (!tabs.some((t) => t.id === activeProfileTab)) activeProfileTab = "overview";

    let tabBodyHtml = "";
    if (activeProfileTab === "overview") {
      tabBodyHtml = `
        ${pCfg.customNotice ? `<div class="v130-diag-box v130-diag-ok" style="margin-bottom:12px;">📢 ${esc(pCfg.customNotice)}</div>` : ""}
        <table class="v131-formal-table" style="margin-bottom:16px;">
          <tr><th>ชื่อ - นามสกุล</th><td><strong>${esc(st.name)}</strong></td></tr>
          <tr><th>เลขที่ประจำชั้นเรียน</th><td>เลขที่ ${esc(st.no)}</td></tr>
          ${pCfg.showStudentCode !== false ? `<tr><th>รหัสประจำตัวนักเรียน</th><td><code>${esc(st.studentCode || "-")}</code></td></tr>` : ""}
          ${pCfg.showNickname !== false ? `<tr><th>ชื่อเล่น</th><td>${esc(st.nickname || "-")}</td></tr>` : ""}
          ${pCfg.showRoleAndBadge !== false ? `<tr><th>ตำแหน่งหน้าที่ / ยศพิเศษ</th><td><span class="role-badge">${esc(st.role || "สมาชิก")}</span> ${st.customBadge ? `<span class="title-badge-custom">${esc(st.customBadge)}</span>` : ""}</td></tr>` : ""}
          ${pCfg.showEmail !== false ? `<tr><th>อีเมลติดต่อรับแจ้งเตือน</th><td>${esc(st.email || "ยังไม่ได้ระบุอีเมล")}</td></tr>` : ""}
          ${pCfg.showBio !== false ? `<tr><th>คำแนะนำตัว / สังกัด</th><td>${esc(acc.profileBio || "-")}</td></tr>` : ""}
          ${pCfg.showNote !== false && st.note ? `<tr><th>หมายเหตุจากผู้ดูแล</th><td>${esc(st.note)}</td></tr>` : ""}
          <tr><th>ชื่อบัญชีเข้าสู่ระบบ</th><td><code>${esc(acc.username || "-")}</code></td></tr>
        </table>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
          <strong style="font-size:0.9rem;">📌 รายการค้างชำระปัจจุบัน (${arrearsList.length} รายการ)</strong>
          ${pCfg.showQuickQrPay !== false && totalArrears > 0
            ? `<button type="button" class="btn btn-sm" onclick="document.getElementById('v131-profile-modal').classList.remove('open'); if(typeof openQrForStudentArrears==='function') openQrForStudentArrears(${sid}); else if(typeof openQrModal==='function') openQrModal();">📱 สแกนชำระยอดค้าง (${totalArrears.toLocaleString()} ฿)</button>`
            : ""}
        </div>
        ${arrearsList.length === 0
          ? `<div class="v130-diag-box v130-diag-ok">✅ ชำระเงินกองทุนห้องเรียนครบถ้วนทุกรอบปัจจุบัน ไม่มียอดค้างชำระ</div>`
          : `<div style="display:flex; flex-wrap:wrap; gap:6px;">${arrearsList.map((a) => `<span class="arrear-chip">${esc(a.partTitle.split(":")[0])} • ${esc(a.label)} (${Number(a.amount).toLocaleString()} ฿)</span>`).join("")}</div>`}
      `;
    } else if (activeProfileTab === "receipts") {
      tabBodyHtml = myReceipts.length === 0
        ? `<div class="v130-diag-box v130-diag-warn">ยังไม่มีประวัติใบเสร็จรับเงินดิจิทัล (ใบเสร็จจะถูกสร้างให้อัตโนมัติทันทีเมื่อแอดมินอนุมัติสลิป)</div>`
        : myReceipts.map((rc) => `
            <div class="v131-receipt-card">
              <div>
                <div style="font-weight:700; font-size:0.92rem;">🧾 ${esc(rc.receiptNo)} — <span style="color:#059669;">${Number(rc.amount).toLocaleString()} บาท</span></div>
                <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">
                  ${new Date(rc.date).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })} • ${esc(rc.bank || "โอนผ่านธนาคาร")}<br>
                  รายการ: ${esc(rc.settled || "ชำระเงินห้องเรียน")}
                </div>
              </div>
              <button type="button" class="btn btn-sm" onclick="window.V131Core.downloadEReceiptPng('${esc(rc.id)}')">🖼️ บันทึกใบเสร็จ (PNG)</button>
            </div>
          `).join("");
    } else if (activeProfileTab === "wallet") {
      const canP2p = pCfg.showP2pTransfer !== false && fCfg.walletP2pEnabled !== false;
      tabBodyHtml = `
        <div class="v130-diag-box v130-diag-ok" style="margin-bottom:14px;">
          💳 <strong>ยอดเครดิตคงเหลือใน Wallet ของ ${esc(st.name)}:</strong>
          <span style="font-size:1.25rem; font-weight:800; margin-left:6px;">${walletBal.toLocaleString()} บาท</span>
        </div>
        ${canP2p ? `
          <div class="surface-panel" style="background:var(--surface-soft); border:1px solid var(--border-color); border-radius:14px; padding:14px;">
            <h4 style="font-size:0.92rem; margin-bottom:10px;">🤝 โอนเครดิตช่วยชำระค่าเงินห้องให้เพื่อน</h4>
            <div class="grid-2" style="gap:10px;">
              <div class="form-group">
                <label>เลือกเพื่อนผู้รับ</label>
                <select id="v131-p2p-to">
                  ${(appState.students || []).filter((x) => Number(x.id) !== sid).map((x) => `<option value="${x.id}">เลขที่ ${x.no} — ${esc(x.name)}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label>จำนวนเงิน (บาท)</label>
                <input type="number" id="v131-p2p-amount" min="1" max="${walletBal}" placeholder="ระบุจำนวนเงิน">
              </div>
            </div>
            <div class="form-group">
              <label>บันทึกช่วยจำ</label>
              <input type="text" id="v131-p2p-note" placeholder="เช่น ช่วยจ่ายค่าเงินห้องสัปดาห์นี้">
            </div>
            <button type="button" class="btn btn-sm" onclick="window.V131UI.execProfileP2pTransfer(${sid})">💸 ยืนยันโอนเครดิต</button>
          </div>
        ` : `<p style="font-size:0.84rem; color:var(--text-muted);">ฟีเจอร์โอนเครดิตระหว่างสมาชิกถูกปิดใช้งานโดยผู้ดูแลระบบ</p>`}
      `;
    } else if (activeProfileTab === "inbox") {
      myInbox.forEach((m) => { m.read = true; });
      tabBodyHtml = myInbox.length === 0
        ? `<div class="v130-diag-box v130-diag-warn">ยังไม่มีข้อความแจ้งเตือนในกล่องข้อความ</div>`
        : myInbox.map((m) => `
            <div class="v131-inbox-item">
              <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                <strong style="font-size:0.88rem;">${esc(m.subject)}</strong>
                <span style="font-size:0.74rem; color:var(--text-muted);">${new Date(m.date).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}</span>
              </div>
              <div style="font-size:0.82rem; color:var(--text-muted); white-space:pre-line;">${esc(m.body)}</div>
            </div>
          `).join("");
    } else if (activeProfileTab === "edit") {
      tabBodyHtml = `
        <div class="grid-2" style="gap:10px;">
          ${adminFlag ? `
            <div class="form-group"><label>ชื่อ - นามสกุล (แอดมินแก้ไขได้)</label><input type="text" id="v131-prof-name" value="${esc(st.name)}"></div>
            <div class="form-group"><label>รหัสนักเรียน</label><input type="text" id="v131-prof-code" value="${esc(st.studentCode || "")}"></div>
            <div class="form-group"><label>ตำแหน่งในห้อง</label><input type="text" id="v131-prof-role" value="${esc(st.role || "สมาชิก")}"></div>
            <div class="form-group"><label>ป้ายยศพิเศษ</label><input type="text" id="v131-prof-badge" value="${esc(st.customBadge || "")}"></div>
          ` : ""}
          <div class="form-group"><label>ชื่อเล่น</label><input type="text" id="v131-prof-nick" value="${esc(st.nickname || "")}"></div>
          <div class="form-group"><label>อีเมลรับแจ้งเตือน</label><input type="email" id="v131-prof-email" value="${esc(st.email || "")}" placeholder="student@example.com"></div>
        </div>
        <div class="form-group"><label>คำแนะนำตัว / สังกัด</label><input type="text" id="v131-prof-bio" value="${esc(acc.profileBio || "")}"></div>
        ${adminFlag ? `
          <div class="grid-3" style="gap:10px;">
            <div class="form-group"><label>ชื่อผู้ใช้ (SMTE Username)</label><input type="text" id="v131-prof-user" value="${esc(acc.username || "")}"></div>
            <div class="form-group"><label>รหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)</label><input type="text" id="v131-prof-pass" placeholder="ระบุรหัสผ่านใหม่"></div>
            <div class="form-group">
              <label>สิทธิ์แก้ไขข้อมูลเอง</label>
              <select id="v131-prof-selfedit">
                <option value="true" ${acc.allowSelfEdit !== false ? "selected" : ""}>🟢 อนุญาตให้นักเรียนแก้ไขเอง</option>
                <option value="false" ${acc.allowSelfEdit === false ? "selected" : ""}>🔒 ล็อกเฉพาะแอดมินแก้ไข</option>
              </select>
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div class="form-group"><label>หมายเหตุประจำตัว</label><input type="text" id="v131-prof-note" value="${esc(st.note || "")}"></div>
            <div class="form-group"><label>ปรับยอดเครดิต Wallet (บาท)</label><input type="number" id="v131-prof-wallet" value="${walletBal}" min="0"></div>
          </div>
        ` : `
          <div class="form-group"><label>เปลี่ยนรหัสผ่านส่วนตัว (เว้นว่างถ้าไม่เปลี่ยน)</label><input type="password" id="v131-prof-pass" placeholder="กรอกรหัสผ่านใหม่"></div>
        `}
        <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:8px;">
          <button type="button" class="btn" onclick="window.V131UI.savePersonalProfile(${sid})">💾 บันทึกข้อมูลโปรไฟล์</button>
        </div>
      `;
    }

    const content = document.getElementById("v131-profile-modal-content");
    content.innerHTML = `
      <div class="v131-profile-header">
        <div class="v131-profile-org">
          <span>${esc(pCfg.orgHeader || "OFFICIAL MEMBER PROFILE")}</span>
          <button type="button" class="btn btn-white btn-sm" style="padding:3px 10px; font-size:0.76rem;" onclick="document.getElementById('v131-profile-modal').classList.remove('open')">✕ ปิด</button>
        </div>
        <div class="v131-profile-identity">
          <div class="v131-profile-avatar">${esc(initials)}</div>
          <div class="v131-profile-name-wrap">
            <h3>${esc(st.name)} ${pCfg.showNickname !== false && st.nickname ? `<span style="font-size:0.9rem; font-weight:500; opacity:0.88;">(${esc(st.nickname)})</span>` : ""}</h3>
            <div class="v131-profile-meta-line">
              <span class="v131-profile-chip">เลขที่ ${esc(st.no)}</span>
              ${pCfg.showStudentCode !== false ? `<span class="v131-profile-chip">รหัส ${esc(st.studentCode || "-")}</span>` : ""}
              ${pCfg.showRoleAndBadge !== false ? `<span class="v131-profile-chip">${esc(st.role || "สมาชิก")}</span>` : ""}
              ${pCfg.showRoleAndBadge !== false && st.customBadge ? `<span class="v131-profile-chip">⭐ ${esc(st.customBadge)}</span>` : ""}
            </div>
          </div>
        </div>
        ${adminSwitcher}
      </div>
      <div class="v131-profile-body">
        <div class="v131-profile-kpi-grid">
          <div class="v131-profile-kpi">
            <div class="v131-profile-kpi-lbl">ชำระสะสมทั้งหมด</div>
            <div class="v131-profile-kpi-num" style="color:#059669;">${totalPaid.toLocaleString()} ฿</div>
          </div>
          <div class="v131-profile-kpi">
            <div class="v131-profile-kpi-lbl">ยอดค้างชำระปัจจุบัน</div>
            <div class="v131-profile-kpi-num" style="color:${totalArrears > 0 ? "#dc2626" : "#059669"};">${totalArrears.toLocaleString()} ฿</div>
          </div>
          <div class="v131-profile-kpi">
            <div class="v131-profile-kpi-lbl">เครดิต Wallet / ใบเสร็จ</div>
            <div class="v131-profile-kpi-num" style="color:#0284c7;">${walletBal.toLocaleString()} ฿ <span style="font-size:0.78rem; color:var(--text-muted);">(${myReceipts.length} ใบ)</span></div>
          </div>
        </div>
        <div class="v131-profile-tabs">
          ${tabs.map((t) => `<button type="button" class="v131-profile-tab ${t.id === activeProfileTab ? "active" : ""}" onclick="window.V131UI.openPersonalProfileModal(${sid}, '${t.id}')">${t.label}</button>`).join("")}
        </div>
        <div>${tabBodyHtml}</div>
      </div>
    `;
    document.getElementById("v131-profile-modal").classList.add("open");
    renderSmtePortalBadge();
  }

  function savePersonalProfile(studentId) {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const sid = Number(studentId);
    const st = (appState.students || []).find((s) => Number(s.id) === sid);
    const acc = (appState.smteAccounts || []).find((a) => Number(a.studentId || a.id) === sid);
    if (!st || !acc) return;

    if (safeIsAdmin()) {
      const nameVal = document.getElementById("v131-prof-name")?.value.trim();
      if (nameVal) st.name = nameVal;
      st.studentCode = document.getElementById("v131-prof-code")?.value.trim() || "";
      st.role = document.getElementById("v131-prof-role")?.value.trim() || "สมาชิก";
      st.customBadge = document.getElementById("v131-prof-badge")?.value.trim() || "";
      st.note = document.getElementById("v131-prof-note")?.value.trim() || "";
      const uVal = document.getElementById("v131-prof-user")?.value.trim();
      if (uVal) acc.username = uVal;
      const seEl = document.getElementById("v131-prof-selfedit");
      if (seEl) acc.allowSelfEdit = seEl.value === "true";
      const wEl = document.getElementById("v131-prof-wallet");
      if (wEl) appState.wallets[String(sid)] = Math.max(0, Number(wEl.value) || 0);
    }

    st.nickname = document.getElementById("v131-prof-nick")?.value.trim() || "";
    st.email = document.getElementById("v131-prof-email")?.value.trim() || "";
    acc.profileBio = document.getElementById("v131-prof-bio")?.value.trim() || "";
    const newPass = document.getElementById("v131-prof-pass")?.value.trim();
    if (newPass) acc.password = newPass;

    core().holdAutoPull(9000);
    if (typeof saveData === "function") saveData(false);
    core().syncFullStateNow(false);
    if (typeof renderAll === "function") renderAll();
    safePlaySound("success");
    safeShowToast("✅ บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว");
    openPersonalProfileModal(sid, "overview");
  }

  function execProfileP2pTransfer(fromId) {
    const toId = Number(document.getElementById("v131-p2p-to")?.value);
    const amt = Number(document.getElementById("v131-p2p-amount")?.value) || 0;
    const note = document.getElementById("v131-p2p-note")?.value.trim() || "";
    const res = core().transferWalletToFriend(fromId, toId, amt, true, note);
    if (!res.ok) {
      safeShowToast("⚠️ " + res.message);
      return;
    }
    safePlaySound("success");
    safeShowToast("✅ โอนเครดิตและออกใบเสร็จให้เพื่อนเรียบร้อยแล้ว!");
    openPersonalProfileModal(fromId, "wallet");
  }

  function openProfileConfigShortcut() {
    document.getElementById("v131-profile-modal")?.classList.remove("open");
    if (typeof switchTab === "function") {
      switchTab("studio", document.querySelector('.nav-btn[data-tab="studio"]'));
    }
    const tabBtn = document.getElementById("v131-studio-btn-master");
    if (tabBtn && typeof switchStudioTab === "function") switchStudioTab("v131-master", tabBtn);
  }

  function renderAdminSlipQueueCard() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const panel = document.getElementById("studio-panel-slip-history");
    if (!panel) return;

    let wrap = document.getElementById("v131-unified-slip-queue-card");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "v131-unified-slip-queue-card";
      wrap.className = "card";
      wrap.style.border = "2px solid #f59e0b";
      panel.prepend(wrap);
    }

    const list = appState.pendingSlips || [];
    const pendingCnt = list.filter((x) => x.status === "pending" || x.status === "hold").length;
    const approvedCnt = list.filter((x) => x.status === "approved").length;
    const rejectedCnt = list.filter((x) => x.status === "rejected").length;

    const filtered = list.filter((x) => {
      if (slipQueueFilter === "pending") return x.status === "pending" || x.status === "hold";
      if (slipQueueFilter === "approved") return x.status === "approved";
      if (slipQueueFilter === "rejected") return x.status === "rejected";
      return true;
    });

    wrap.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
        <div>
          <h3 style="color:#b45309;">✅ ศูนย์ตรวจและอนุมัติสลิป V1.3.1 (ตัดยอด + ออกใบเสร็จ + ซิงค์อัตโนมัติ)</h3>
          <p style="font-size:0.82rem; color:var(--text-muted);">เมื่อกดอนุมัติ ระบบจะติ๊กตัดยอดในตารางเก็บเงิน ออกใบเสร็จรับเงิน PNG และซิงค์เข้าฐานข้อมูลกลางทันที</p>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V131Core.reconcileApprovedSlips()">🛠️ ซ่อมสลิปที่อนุมัติแล้วแต่ยังไม่ตัดยอด</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="window.V131Core.clearPendingSlipHistory()">🗑️ ล้างประวัติที่ตรวจแล้ว</button>
        </div>
      </div>
      <div class="cf-queue-filters">
        <button type="button" class="filter-pill ${slipQueueFilter === "pending" ? "active" : ""}" onclick="window.V131UI.setSlipFilter('pending')">⏳ รอตรวจ (${pendingCnt})</button>
        <button type="button" class="filter-pill ${slipQueueFilter === "approved" ? "active" : ""}" onclick="window.V131UI.setSlipFilter('approved')">🟢 อนุมัติแล้ว (${approvedCnt})</button>
        <button type="button" class="filter-pill ${slipQueueFilter === "rejected" ? "active" : ""}" onclick="window.V131UI.setSlipFilter('rejected')">🔴 ปฏิเสธ (${rejectedCnt})</button>
        <button type="button" class="filter-pill ${slipQueueFilter === "all" ? "active" : ""}" onclick="window.V131UI.setSlipFilter('all')">ทั้งหมด (${list.length})</button>
      </div>
      ${filtered.length === 0
        ? `<div class="v130-diag-box v130-diag-ok">ไม่มีรายการสลิปในหมวดนี้</div>`
        : filtered.map((ps) => {
            const amt = Number(ps.approvedAmount ?? ps.detectedAmount ?? ps.amount ?? ps.expectedAmount ?? 0);
            const stCls = ps.status === "approved" ? "is-approved" : (ps.status === "rejected" ? "is-rejected" : "is-pending");
            const pillCls = ps.status === "approved" ? "v131-pill-approved" : (ps.status === "rejected" ? "v131-pill-rejected" : "v131-pill-pending");
            const pillTxt = ps.status === "approved" ? "✅ อนุมัติแล้ว" : (ps.status === "rejected" ? "❌ ปฏิเสธแล้ว" : "⏳ รอแอดมินตรวจสอบ");
            const dt = ps.createdAt ? new Date(ps.createdAt).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" }) : "-";
            const rcObj = (appState.receipts || []).find((r) => r.slipId === ps.id || (ps.receiptId && r.id === ps.receiptId));
            return `
              <div class="v131-slip-card ${stCls}">
                <div>
                  ${ps.thumb
                    ? `<img src="${ps.thumb}" class="v131-slip-thumb" onclick="window.open('${ps.thumb}','_blank')" title="คลิกเพื่อดูภาพเต็ม">`
                    : `<div class="v131-slip-thumb" style="display:flex;align-items:center;justify-content:center;font-size:0.75rem;color:#64748b;">ไม่มีภาพตัวอย่าง</div>`}
                </div>
                <div>
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                    <strong style="font-size:0.96rem;">${esc(ps.studentName)}</strong>
                    <span class="v131-pill-tag ${pillCls}">${pillTxt}</span>
                  </div>
                  <div style="font-size:0.82rem; color:var(--text-muted); line-height:1.6;">
                    📅 เวลาส่ง: ${esc(dt)} • 🏦 ธนาคาร: <strong>${esc(ps.bank || "-")}</strong><br>
                    🎯 เป้าหมายชำระ: <strong>${esc(ps.targetLabel || ps.selectedTarget || "ALL_ARREARS")}</strong><br>
                    💰 ยอดเงิน: <strong style="color:#059669; font-size:0.94rem;">${amt.toLocaleString()} บาท</strong>
                    ${ps.settledText ? `<br>🧾 ผลตัดยอด: <span style="color:#0369a1;">${esc(ps.settledText)}</span>` : ""}
                    ${ps.receiptNo ? `<br>📄 เลขที่ใบเสร็จ: <strong>${esc(ps.receiptNo)}</strong>` : ""}
                    ${ps.adminNote ? `<br>📝 หมายเหตุแอดมิน: ${esc(ps.adminNote)}` : ""}
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin-top:10px;">
                    ${ps.status !== "approved" ? `
                      <input type="number" id="v131-slip-amt-${esc(ps.id)}" value="${amt}" min="0" style="width:95px; padding:5px 8px; font-size:0.82rem;" title="แก้ไขยอดก่อนอนุมัติได้">
                      <button type="button" class="btn btn-sm" onclick="window.V131UI.approveSlipWithAmount('${esc(ps.id)}')">✅ อนุมัติ + ตัดยอด + ออกใบเสร็จ</button>
                      <button type="button" class="btn btn-danger btn-sm" onclick="window.V131UI.promptRejectSlip('${esc(ps.id)}')">❌ ปฏิเสธ</button>
                    ` : (rcObj ? `<button type="button" class="btn btn-outline btn-sm" onclick="window.V131Core.downloadEReceiptPng('${esc(rcObj.id)}')">🖼️ โหลดใบเสร็จ (${esc(rcObj.receiptNo)})</button>` : "")}
                    <button type="button" class="btn btn-outline btn-sm" onclick="window.V131Core.deletePendingSlipRecord('${esc(ps.id)}')">🗑️ ลบ</button>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
    `;
  }

  function approveSlipWithAmount(slipId) {
    const inp = document.getElementById("v131-slip-amt-" + slipId);
    const amt = inp ? Number(inp.value) : null;
    core().decidePendingSlip(slipId, "approved", "", amt);
  }

  async function promptRejectSlip(slipId) {
    const reason = typeof showGlassPrompt === "function"
      ? await showGlassPrompt({ title: "เหตุผลที่ปฏิเสธสลิป", message: "ระบุเหตุผลที่จะส่งแจ้งเตือนให้นักเรียนทราบ:", placeholder: "เช่น ยอดเงินไม่ตรง หรือสลิปไม่ชัด", icon: "❌", confirmText: "ยืนยันปฏิเสธ" })
      : prompt("ระบุเหตุผลที่ปฏิเสธสลิป:");
    if (reason === null) return;
    core().decidePendingSlip(slipId, "rejected", reason || "สลิปไม่ผ่านการตรวจสอบ");
  }

  function renderEmailTemplateBar(selectedId = "") {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const panel = document.getElementById("studio-panel-email-blast");
    if (!panel) return;
    const card = panel.querySelector(".card");
    if (!card) return;

    let bar = document.getElementById("v131-email-tpl-container");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "v131-email-tpl-container";
      const grid = card.querySelector(".grid-2");
      if (grid) card.insertBefore(bar, grid);
      else card.prepend(bar);
    }

    const tpls = core().getEmailTemplates();
    const curSel = selectedId || (document.getElementById("v131-email-tpl-select")?.value) || (tpls[0] && tpls[0].id) || "";

    bar.innerHTML = `
      <div class="v131-quota-strip">
        <span id="v131-gas-email-status">📡 สถานะระบบส่งอีเมล (GAS): <strong>คลิกตรวจสอบเพื่อดูโควตา Gmail คงเหลือ</strong></span>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          <input type="email" id="v131-test-email-to" placeholder="อีเมลทดสอบ (test@gmail.com)" style="width:210px; padding:5px 8px; font-size:0.8rem;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.sendRealTestEmail()">✉️ ทดสอบส่งอีเมล</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.V131UI.checkEmailQuotaNow()">🔍 เช็กโควตา GAS</button>
        </div>
      </div>
      <div class="v131-email-tpl-bar">
        <div style="font-weight:700; font-size:0.88rem; margin-bottom:8px; color:var(--primary-dark);">
          📑 จัดการเทมเพลตอีเมล (บันทึก โหลด ลบ และซิงค์ขึ้นฐานข้อมูลกลางอัตโนมัติ)
        </div>
        <div class="v131-email-tpl-row">
          <div>
            <label style="font-size:0.78rem; font-weight:600; display:block; margin-bottom:4px;">เลือกเทมเพลตที่บันทึกไว้ (${tpls.length} รายการ)</label>
            <select id="v131-email-tpl-select" onchange="window.loadSelectedEmailTemplate()">
              <option value="">-- เลือกเทมเพลต --</option>
              ${tpls.map((t) => `<option value="${esc(t.id)}" ${t.id === curSel ? "selected" : ""}>${esc(t.name)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="font-size:0.78rem; font-weight:600; display:block; margin-bottom:4px;">ตั้งชื่อเทมเพลตเพื่อบันทึกใหม่ / บันทึกทับ</label>
            <input type="text" id="v131-email-tpl-name" placeholder="เช่น แจ้งยอดค้างประจำเดือน">
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" onclick="window.saveCurrentEmailTemplate()">💾 บันทึกเทมเพลต</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.loadSelectedEmailTemplate()">📂 โหลด</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.deleteSelectedEmailTemplate()">🗑️ ลบ</button>
          </div>
        </div>
      </div>
    `;
  }

  async function checkEmailQuotaNow() {
    const el = document.getElementById("v131-gas-email-status");
    if (el) el.innerHTML = `⏳ กำลังตรวจสอบการเชื่อมต่อ Google Apps Script...`;
    const r = await core().checkGasEmailHealth();
    if (el) {
      el.innerHTML = r.ok
        ? `🟢 <strong>เชื่อมต่อระบบอีเมลพร้อมใช้งาน (${esc(r.version)})</strong> • โควตา Gmail คงเหลือวันนี้: <strong>${esc(r.remainingQuota)} ฉบับ</strong>`
        : `🔴 <strong>ยังส่งอีเมลไม่ได้:</strong> ${esc(r.message)}`;
    }
  }

  function ensureAdminMasterStudioTab() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const subtabs = document.querySelector("#page-studio .studio-subtabs");
    const studioSec = document.getElementById("page-studio");
    if (!subtabs || !studioSec) return;

    if (!document.getElementById("v131-studio-btn-master")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "v131-studio-btn-master";
      btn.className = "studio-subbtn";
      btn.textContent = "🎛️ ศูนย์แอดมิน V1.3.1 & โปรไฟล์";
      btn.onclick = function () {
        if (typeof switchStudioTab === "function") switchStudioTab("v131-master", btn);
        renderAdminMasterPanel();
      };
      subtabs.appendChild(btn);
    }

    if (!document.getElementById("studio-panel-v131-master")) {
      const panel = document.createElement("div");
      panel.id = "studio-panel-v131-master";
      panel.className = "studio-panel";
      studioSec.appendChild(panel);
    }
  }

  function renderAdminMasterPanel() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const panel = document.getElementById("studio-panel-v131-master");
    if (!panel) return;
    const fCfg = appState.featureConfig;
    const pCfg = appState.profileConfig;
    const split = core().computeCashBankBalances();
    const pendingCount = (appState.pendingSlips || []).filter((x) => x.status === "pending").length;

    const toggleSelect = (id, val) => `
      <select id="${id}" style="width:auto; padding:4px 8px; font-size:0.78rem;">
        <option value="true" ${val !== false ? "selected" : ""}>🟢 แสดง / เปิดใช้งาน</option>
        <option value="false" ${val === false ? "selected" : ""}>🔴 ซ่อน / ปิดใช้งาน</option>
      </select>`;

    panel.innerHTML = `
      <div class="card" style="border:2px solid var(--primary);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <div>
            <h3>🛠️ เครื่องมือแอดมินด่วน & ตรวจสอบสุขภาพระบบ V1.3.1</h3>
            <p style="font-size:0.82rem; color:var(--text-muted);">เงินสด: <strong>${split.cashNet.toLocaleString()}฿</strong> • ธนาคาร: <strong>${split.bankNet.toLocaleString()}฿</strong> • สลิปรอตรวจ: <strong>${pendingCount}</strong> • ใบเสร็จทั้งหมด: <strong>${(appState.receipts || []).length}</strong></p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" onclick="window.V131Core.syncFullStateNow(true)">☁️ บังคับซิงค์ข้อมูลทุกส่วนทันที</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.V131Core.reconcileApprovedSlips()">🛠️ ซ่อมสลิปที่อนุมัติแล้วแต่ยังไม่ตัดยอด</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.V131Core.exportMultiSheetExcel()">📊 ส่งออก Excel 4 ชีต</button>
          </div>
        </div>
      </div>
      <div class="grid-2">
        <div class="card" style="border:2px solid #0f4c81;">
          <h3 style="color:#0f4c81; margin-bottom:10px;">🪪 ปรับแต่งหน้าโปรไฟล์ส่วนตัว (แอดมินกำหนดได้ทั้งหมด)</h3>
          <div class="form-group"><label>หัวข้อทางการบนบัตรโปรไฟล์</label><input type="text" id="v131-pcfg-org" value="${esc(pCfg.orgHeader || "")}"></div>
          <div class="grid-2" style="gap:8px;">
            <div class="form-group"><label>สีธีมหลักหน้าโปรไฟล์</label><input type="color" id="v131-pcfg-color" value="${esc(pCfg.accentColor || "#0f4c81")}"></div>
            <div class="form-group"><label>ข้อความปุ่มเข้าสู่โปรไฟล์ (หน้าแรก)</label><input type="text" id="v131-fcfg-smte-lbl" value="${esc(fCfg.smteBtnLabel || "")}"></div>
          </div>
          <div class="form-group"><label>ประกาศพิเศษแสดงในหน้าโปรไฟล์ทุกคน (เว้นว่างถ้าไม่แสดง)</label><input type="text" id="v131-pcfg-notice" value="${esc(pCfg.customNotice || "")}" placeholder="เช่น กรุณาตรวจสอบอีเมลของตนเองให้ถูกต้อง"></div>
          <div class="v131-admin-toggle-grid" style="margin-bottom:12px;">
            <div class="v131-toggle-item"><span>🆔 แสดงรหัสนักเรียน</span>${toggleSelect("v131-pcfg-code", pCfg.showStudentCode)}</div>
            <div class="v131-toggle-item"><span>🏷️ แสดงชื่อเล่น</span>${toggleSelect("v131-pcfg-nick", pCfg.showNickname)}</div>
            <div class="v131-toggle-item"><span>👑 แสดงตำแหน่ง & ยศพิเศษ</span>${toggleSelect("v131-pcfg-role", pCfg.showRoleAndBadge)}</div>
            <div class="v131-toggle-item"><span>📧 แสดงอีเมล</span>${toggleSelect("v131-pcfg-email", pCfg.showEmail)}</div>
            <div class="v131-toggle-item"><span>🧾 แท็บใบเสร็จรับเงิน</span>${toggleSelect("v131-pcfg-rc", pCfg.showReceiptsTab)}</div>
            <div class="v131-toggle-item"><span>💳 แท็บ Wallet</span>${toggleSelect("v131-pcfg-wallet", pCfg.showWalletTab)}</div>
            <div class="v131-toggle-item"><span>🤝 โอนเครดิตช่วยเพื่อน (P2P)</span>${toggleSelect("v131-pcfg-p2p", pCfg.showP2pTransfer)}</div>
            <div class="v131-toggle-item"><span>📬 แท็บกล่องข้อความ</span>${toggleSelect("v131-pcfg-inbox", pCfg.showInboxTab)}</div>
            <div class="v131-toggle-item"><span>✏️ อนุญาตนักเรียนแก้ข้อมูลเอง</span>${toggleSelect("v131-pcfg-selfedit", pCfg.allowSelfEditGlobal)}</div>
            <div class="v131-toggle-item"><span>📱 ปุ่มสแกนจ่ายด่วนในโปรไฟล์</span>${toggleSelect("v131-pcfg-qr", pCfg.showQuickQrPay)}</div>
          </div>
          <button type="button" class="btn" onclick="window.V131UI.saveAdminMasterConfig()">💾 บันทึกการตั้งค่าโปรไฟล์และฟีเจอร์</button>
        </div>
        <div class="card" style="border:2px solid var(--accent);">
          <h3 style="color:var(--accent); margin-bottom:10px;">🎛️ เปิด-ปิดฟีเจอร์ระบบ V1.3.1 & ตั้งค่าใบเสร็จ</h3>
          <div class="v131-admin-toggle-grid" style="margin-bottom:12px;">
            <div class="v131-toggle-item"><span>🪪 ระบบล็อกอิน & โปรไฟล์ส่วนตัว</span>${toggleSelect("v131-fcfg-smte", fCfg.smteLoginEnabled)}</div>
            <div class="v131-toggle-item"><span>💵 แถบแยกยอดเงินสด / ธนาคาร</span>${toggleSelect("v131-fcfg-cb", fCfg.cashBankSplitEnabled)}</div>
            <div class="v131-toggle-item"><span>🧾 แท็บใบเสร็จ & Wallet</span>${toggleSelect("v131-fcfg-rctab", fCfg.receiptTabEnabled)}</div>
            <div class="v131-toggle-item"><span>🛡️ ตรวจจับภาพตัดต่อสลิป</span>${toggleSelect("v131-fcfg-fraud", fCfg.slipFraudCheckEnabled)}</div>
            <div class="v131-toggle-item"><span>⚡ อนุมัติสลิปอัตโนมัติ (ถ้าข้อมูลเป๊ะ 100%)</span>${toggleSelect("v131-fcfg-autoapp", fCfg.slipAutoApproveExact)}</div>
            <div class="v131-toggle-item"><span>📊 ปุ่มส่งออก Excel 4 ชีต</span>${toggleSelect("v131-fcfg-xlsx", fCfg.excelExportEnabled)}</div>
          </div>
          <div class="grid-2" style="gap:8px;">
            <div class="form-group"><label>ชื่อผู้ลงนามบนใบเสร็จรับเงิน</label><input type="text" id="v131-fcfg-signer" value="${esc(fCfg.receiptSignerName || "")}"></div>
            <div class="form-group"><label>ข้อความตราประทับใบเสร็จ</label><input type="text" id="v131-fcfg-stamp" value="${esc(String(fCfg.receiptStampText || "").replace(/\n/g, " | "))}" placeholder="ชำระเงินแล้ว | กองทุนห้องเรียน"></div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn" onclick="window.V131UI.saveAdminMasterConfig()">💾 บันทึกทั้งหมด & ซิงค์</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.V131UI.openPersonalProfileModal((appState.students[0]&&appState.students[0].id)||1)">👁️ ดูตัวอย่างหน้าโปรไฟล์</button>
          </div>
        </div>
      </div>
    `;
  }

  function saveAdminMasterConfig() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const gBool = (id, def = true) => {
      const el = document.getElementById(id);
      return el ? el.value === "true" : def;
    };
    const pCfg = appState.profileConfig;
    const fCfg = appState.featureConfig;

    pCfg.orgHeader = document.getElementById("v131-pcfg-org")?.value.trim() || pCfg.orgHeader;
    pCfg.accentColor = document.getElementById("v131-pcfg-color")?.value || "#0f4c81";
    pCfg.customNotice = document.getElementById("v131-pcfg-notice")?.value.trim() || "";
    pCfg.showStudentCode = gBool("v131-pcfg-code", true);
    pCfg.showNickname = gBool("v131-pcfg-nick", true);
    pCfg.showRoleAndBadge = gBool("v131-pcfg-role", true);
    pCfg.showEmail = gBool("v131-pcfg-email", true);
    pCfg.showReceiptsTab = gBool("v131-pcfg-rc", true);
    pCfg.showWalletTab = gBool("v131-pcfg-wallet", true);
    pCfg.showP2pTransfer = gBool("v131-pcfg-p2p", true);
    pCfg.showInboxTab = gBool("v131-pcfg-inbox", true);
    pCfg.allowSelfEditGlobal = gBool("v131-pcfg-selfedit", true);
    pCfg.showQuickQrPay = gBool("v131-pcfg-qr", true);

    fCfg.smteLoginEnabled = gBool("v131-fcfg-smte", true);
    fCfg.smteBtnLabel = document.getElementById("v131-fcfg-smte-lbl")?.value.trim() || fCfg.smteBtnLabel;
    fCfg.cashBankSplitEnabled = gBool("v131-fcfg-cb", true);
    fCfg.receiptTabEnabled = gBool("v131-fcfg-rctab", true);
    fCfg.slipFraudCheckEnabled = gBool("v131-fcfg-fraud", true);
    fCfg.slipAutoApproveExact = gBool("v131-fcfg-autoapp", false);
    fCfg.excelExportEnabled = gBool("v131-fcfg-xlsx", true);
    fCfg.receiptSignerName = document.getElementById("v131-fcfg-signer")?.value.trim() || "เหรัญญิกประจำห้อง";
    const rawStamp = document.getElementById("v131-fcfg-stamp")?.value.trim() || "ชำระเงินแล้ว | กองทุนห้องเรียน";
    fCfg.receiptStampText = rawStamp.replace(/\s*\|\s*/g, "\n");

    // ซิงค์ค่าไปที่ receiptTemplate ด้วย เพื่อให้หน้าใบเสร็จดิจิทัลเปลี่ยนตามทันที
    if (!appState.receiptTemplate) appState.receiptTemplate = {};
    appState.receiptTemplate.treasurerName = fCfg.receiptSignerName;
    appState.receiptTemplate.stampText = fCfg.receiptStampText;

    core().holdAutoPull(9000);
    if (typeof saveData === "function") saveData(false);
    core().syncFullStateNow(true);
    refreshAll();
    safePlaySound("success");
    safeShowToast("✅ บันทึกการตั้งค่าแอดมิน & หน้าโปรไฟล์เรียบร้อยแล้ว!");
  }

  function renderCashBankStrip() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const statsBlock = document.getElementById("block-stats");
    if (!statsBlock) return;
    let strip = document.getElementById("v131-cashbank-strip");
    if (!appState.featureConfig.cashBankSplitEnabled) {
      if (strip) strip.remove();
      return;
    }
    if (!strip) {
      strip = document.createElement("div");
      strip.id = "v131-cashbank-strip";
      strip.className = "v131-cashbank-strip";
      statsBlock.insertAdjacentElement("afterend", strip);
    }
    const cb = core().computeCashBankBalances();
    strip.innerHTML = `
      <div class="v131-cb-card is-cash">
        <div class="v131-cb-label">💵 คงเหลือเงินสดในมือ (Cash)</div>
        <div class="v131-cb-val" style="color:#059669;">${cb.cashNet.toLocaleString()} ฿</div>
        <div class="v131-cb-sub">รับ ${cb.cashIn.toLocaleString()}฿ • จ่าย ${cb.cashOut.toLocaleString()}฿</div>
      </div>
      <div class="v131-cb-card is-bank">
        <div class="v131-cb-label">🏦 คงเหลือในบัญชีธนาคาร (Bank)</div>
        <div class="v131-cb-val" style="color:#0284c7;">${cb.bankNet.toLocaleString()} ฿</div>
        <div class="v131-cb-sub">รับจากสลิป/โอน ${cb.bankIn.toLocaleString()}฿ • จ่าย ${cb.bankOut.toLocaleString()}฿</div>
      </div>
      <div class="v131-cb-card is-wallet">
        <div class="v131-cb-label">💳 เครดิต Wallet คงเหลือรวม</div>
        <div class="v131-cb-val" style="color:#7c3aed;">${cb.walletTotal.toLocaleString()} ฿</div>
        <div class="v131-cb-sub">ใบเสร็จออกแล้วทั้งหมด ${(appState.receipts || []).length} ฉบับ</div>
      </div>
    `;
  }

  function ensureReceiptsNavAndPage() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const navTabs = document.querySelector(".nav-tabs");
    const mainEl = document.querySelector("main.container");
    if (!navTabs || !mainEl) return;
    const adminFlag = safeIsAdmin();

    // ซ่อน/ไม่สร้างปุ่มใบเสร็จซ้ำหากมีปุ่ม nav-tab-my-receipts จาก patch-ui อยู่แล้ว และซ่อนสำหรับนักเรียนทั่วไปที่ไม่ได้ล็อกอิน SMTE
    let navBtn = document.getElementById("nav-tab-v131-receipts");
    const hasMyReceiptsBtn = !!document.getElementById("nav-tab-my-receipts");
    const isSmteLoggedIn = document.body.classList.contains("cf-smte-logged-in") || !!activeSmteStudentId;
    if (hasMyReceiptsBtn || (!adminFlag && !isSmteLoggedIn) || (!appState.featureConfig.receiptTabEnabled && !adminFlag)) {
      if (navBtn) navBtn.style.display = "none";
      return;
    }
    if (!navBtn) {
      navBtn = document.createElement("button");
      navBtn.type = "button";
      navBtn.id = "nav-tab-v131-receipts";
      navBtn.className = "nav-btn";
      navBtn.dataset.tab = "v131-receipts";
      navBtn.onclick = function () {
        if (typeof switchTab === "function") switchTab("v131-receipts", navBtn);
        renderReceiptsPage();
      };
      const membersBtn = document.getElementById("nav-tab-members");
      if (membersBtn) membersBtn.insertAdjacentElement("afterend", navBtn);
      else navTabs.appendChild(navBtn);
    }
    navBtn.style.display = "inline-flex";
    navBtn.textContent = appState.featureConfig.receiptTabLabel || "🧾 ใบเสร็จ & Wallet";

    if (!document.getElementById("page-v131-receipts")) {
      const sec = document.createElement("section");
      sec.id = "page-v131-receipts";
      sec.className = "page-section";
      mainEl.appendChild(sec);
    }
  }

  function renderReceiptsPage() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    const sec = document.getElementById("page-v131-receipts");
    if (!sec) return;
    const receipts = appState.receipts || [];
    const filterVal = (document.getElementById("v131-rc-search")?.value || "").trim().toLowerCase();
    const list = receipts.filter((r) => !filterVal || String(r.studentName).toLowerCase().includes(filterVal) || String(r.receiptNo).toLowerCase().includes(filterVal));

    sec.innerHTML = `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <h3>🧾 ศูนย์ใบเสร็จรับเงินดิจิทัล (E-Receipt) & โปรไฟล์สมาชิก</h3>
            <p style="font-size:0.83rem; color:var(--text-muted);">ใบเสร็จรับเงินทุกฉบับที่ออกอัตโนมัติจากการอนุมัติสลิป สามารถค้นหาและดาวน์โหลดเป็นไฟล์ภาพ PNG ได้ทันที</p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <input type="text" id="v131-rc-search" value="${esc(filterVal)}" placeholder="🔍 ค้นหาชื่อหรือเลขใบเสร็จ..." style="width:220px;" oninput="window.V131UI.renderReceiptsPage()">
            ${safeIsAdmin() && appState.featureConfig.excelExportEnabled ? `<button type="button" class="btn btn-outline btn-sm" onclick="window.V131Core.exportMultiSheetExcel()">📊 ส่งออก Excel 4 ชีต</button>` : ""}
          </div>
        </div>
        ${list.length === 0
          ? `<div class="v130-diag-box v130-diag-warn">ยังไม่มีใบเสร็จรับเงินในระบบ — เมื่อแอดมินกดอนุมัติสลิป ใบเสร็จจะปรากฏที่นี่และในหน้าโปรไฟล์ส่วนตัวอัตโนมัติ</div>`
          : list.slice(0, 80).map((rc) => `
              <div class="v131-receipt-card">
                <div>
                  <div style="font-weight:700;">🧾 ${esc(rc.receiptNo)} — ${esc(rc.studentName)} <span style="color:#059669;">(${Number(rc.amount).toLocaleString()} ฿)</span></div>
                  <div style="font-size:0.78rem; color:var(--text-muted);">
                    ${new Date(rc.date).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })} • ${esc(rc.bank || "โอนผ่านธนาคาร")} • ${esc(rc.settled || "")}
                  </div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm" onclick="window.V131Core.downloadEReceiptPng('${esc(rc.id)}')">🖼️ โหลด PNG</button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="window.V131UI.openPersonalProfileModal(${Number(rc.studentId)}, 'overview')">🪪 โปรไฟล์</button>
                  ${safeIsAdmin() ? `<button type="button" class="btn btn-danger btn-sm" onclick="window.CF_V131_UI.deleteReceipt('${esc(rc.id)}')">🗑️ ลบใบเสร็จ</button>` : ""}
                </div>
              </div>
            `).join("")}
      </div>
    `;
  }

  function refreshAll() {
    if (!core() || typeof appState === "undefined") return;
    core().ensureState();
    injectSmteGateButton();
    renderSmtePortalBadge();
    renderCashBankStrip();
    ensureReceiptsNavAndPage();
    ensureAdminMasterStudioTab();
    renderAdminSlipQueueCard();
    renderEmailTemplateBar();

    // บังคับใช้ค่าการปรับแต่งข้อความ/สี/เอฟเฟกต์ทุกครั้งที่รีเฟรชหน้า
    if (window.CF_V131_PATCH) {
      if (typeof window.CF_V131_PATCH.applyFxConfig === "function") {
        window.CF_V131_PATCH.applyFxConfig();
      }
      if (typeof window.CF_V131_PATCH.applyTextOverrides === "function") {
        window.CF_V131_PATCH.applyTextOverrides();
      }
    }

    if (document.getElementById("studio-panel-v131-master")?.classList.contains("active")) {
      renderAdminMasterPanel();
    }
    if (document.getElementById("page-v131-receipts")?.classList.contains("active")) {
      renderReceiptsPage();
    }
  }

  window.V131UI = {
    refreshAll,
    openSmteLoginStep,
    backFromSmte,
    submitSmteLogin,
    openPersonalProfileModal,
    savePersonalProfile,
    execProfileP2pTransfer,
    openProfileConfigShortcut,
    setSlipFilter: function (f) { slipQueueFilter = f; renderAdminSlipQueueCard(); },
    approveSlipWithAmount,
    promptRejectSlip,
    renderEmailTemplateBar,
    checkEmailQuotaNow,
    renderAdminMasterPanel,
    saveAdminMasterConfig,
    renderReceiptsPage
  };
  window.V130UI = window.V131UI;

  function bootUI() {
    refreshAll();
    if (typeof window.renderAll === "function" && !window._v131RenderHooked) {
      window._v131RenderHooked = true;
      const origRenderAll = window.renderAll;
      window.renderAll = function () {
        origRenderAll.apply(this, arguments);
        refreshAll();
      };
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(bootUI, 120), { once: true });
  } else {
    setTimeout(bootUI, 120);
  }
})();
