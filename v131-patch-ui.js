/* ==========================================================================
   Class Fund V1.3.1 (Minor Update Patch) — Part 3 of 3: UI Integration
   Updated: Full Admin Digital Receipt Customizer with Live Preview & Reset
   ========================================================================== */
(function () {
  "use strict";

  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();

  function P() { return window.CF_V131_PATCH; }

  function injectNavButtonsAndPages() {
    const navTabs = document.querySelector(".nav-tabs");
    const main = document.querySelector("main.container");
    if (!navTabs || !main) return;

    // #1 My Receipts (ONLY Admin or SMTE Login)
    if (!document.getElementById("nav-tab-my-receipts")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "nav-tab-my-receipts";
      btn.className = "nav-btn cf-receipt-private-only";
      btn.setAttribute("data-tab", "my-receipts");
      btn.textContent = "🧾 ใบเสร็จของฉัน";
      btn.onclick = function () {
        if (typeof switchTab === "function") switchTab("my-receipts", btn);
        renderMyReceiptsPage();
      };
      navTabs.appendChild(btn);
    }

    if (!document.getElementById("page-my-receipts")) {
      const sec = document.createElement("section");
      sec.id = "page-my-receipts";
      sec.className = "page-section cf-receipt-private-only";
      sec.innerHTML = `<div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <h3>🧾 ใบเสร็จรับเงินดิจิทัลของฉัน</h3>
            <p style="font-size:0.84rem; color:var(--text-muted);">แสดงเฉพาะข้อมูลส่วนบุคคลของผู้ที่เข้าสู่ระบบเท่านั้น (แอดมินดูและปรับแต่งเทมเพลตได้)</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.CF_V131_UI.renderMyReceiptsPage()">🔄 รีเฟรช</button>
        </div>
        <div id="cf-my-receipts-list"></div>
      </div>`;
      main.appendChild(sec);
    }

    // #9 Classroom Calendar
    if (!document.getElementById("nav-tab-calendar")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "nav-tab-calendar";
      btn.className = "nav-btn";
      btn.setAttribute("data-tab", "calendar");
      btn.textContent = "📅 ปฏิทินห้อง";
      btn.onclick = function () {
        if (typeof switchTab === "function") switchTab("calendar", btn);
        renderCalendarPage();
      };
      navTabs.appendChild(btn);
    }

    if (!document.getElementById("page-calendar")) {
      const sec = document.createElement("section");
      sec.id = "page-calendar";
      sec.className = "page-section";
      sec.innerHTML = `<div class="card">
        <div class="cf-cal-header">
          <div>
            <h3>📅 ปฏิทินห้องเรียน &amp; กำหนดการสำคัญ</h3>
            <p style="font-size:0.84rem; color:var(--text-muted);">ติดตามวันเก็บเงิน วันส่งงาน กิจกรรมห้อง และกำหนดการทั้งหมด</p>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.CF_V131_UI.changeMonth(-1)">◀</button>
            <strong id="cf-cal-month-title" style="min-width:130px; text-align:center;"></strong>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.CF_V131_UI.changeMonth(1)">▶</button>
            <button type="button" class="btn btn-sm admin-only" onclick="window.CF_V131_UI.openAddCalendarEvent()">➕ เพิ่มกิจกรรม</button>
          </div>
        </div>
        <div class="cf-cal-grid" id="cf-cal-grid"></div>
      </div>`;
      main.appendChild(sec);
    }
  }

  // #14 Inject Admin Note & User Note inside QR Slip Modal
  function injectSlipModalExtras() {
    const dropZone = document.getElementById("slip-drop-zone");
    if (!dropZone || document.getElementById("cf-admin-slip-note-box")) return;

    const noteBox = document.createElement("div");
    noteBox.id = "cf-admin-slip-note-box";
    noteBox.className = "cf-admin-slip-note-box";
    noteBox.innerHTML = `<strong>📌 หมายเหตุจากแอดมิน:</strong> <span id="cf-admin-slip-note-text"></span>`;
    dropZone.parentNode.insertBefore(noteBox, dropZone);

    const userNoteWrap = document.createElement("div");
    userNoteWrap.className = "form-group";
    userNoteWrap.style.textAlign = "left";
    userNoteWrap.style.marginTop = "10px";
    userNoteWrap.innerHTML = `
      <label style="font-size:0.82rem;">💬 หมายเหตุถึงแอดมิน (ผู้ส่งสามารถระบุข้อความเพิ่มเติมได้):</label>
      <input type="text" id="cf-slip-user-note" placeholder="เช่น โอนรวมกับของเพื่อน / ขอชำระบางส่วนก่อน">`;
    dropZone.parentNode.insertBefore(userNoteWrap, dropZone.nextSibling);

    updateAdminSlipNoteDisplay();
  }

  function updateAdminSlipNoteDisplay() {
    const box = document.getElementById("cf-admin-slip-note-box");
    const txt = document.getElementById("cf-admin-slip-note-text");
    if (!box || !txt || typeof appState === "undefined") return;
    const enabled = appState.settings && appState.settings.slipAdminNoteEnabled !== false;
    box.style.display = enabled ? "block" : "none";
    txt.textContent = (appState.settings && appState.settings.slipAdminNote) || "";
  }

  // ==================== FULL RECEIPT CUSTOMIZER STUDIO ====================
  function injectAdminStudioPanels() {
    const subtabs = document.querySelector(".studio-subtabs");
    const studioPage = document.getElementById("page-studio");
    if (!subtabs || !studioPage || document.getElementById("studio-panel-v131-hub")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "studio-subbtn";
    btn.textContent = "✨ ตั้งค่า V1.3.1 (ใบเสร็จ/FX/ข้อความ/ป๊อปอัป)";
    btn.onclick = function () {
      if (typeof switchStudioTab === "function") switchStudioTab("v131-hub", btn);
      populateV131Hub();
    };
    subtabs.appendChild(btn);

    const panel = document.createElement("div");
    panel.id = "studio-panel-v131-hub";
    panel.className = "studio-panel";
    panel.innerHTML = `
      <!-- Full-Width Digital Receipt Customizer + Live Preview -->
      <div class="card" style="margin-bottom:16px; border:2px solid var(--primary, #0f4c81);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <div>
            <h3 style="margin:0;">🧾 ปรับแต่งใบเสร็จรับเงินดิจิทัลทั้งหน้า (Live Preview)</h3>
            <p style="font-size:0.82rem; color:var(--text-muted); margin:2px 0 0;">แก้ไขข้อความ สี พื้นหลัง ตาราง ตราปั๊ม ลายเซ็น ฟอนต์ และหมายเหตุท้ายใบเสร็จได้ทั้งหมด</p>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.CF_V131_UI.resetReceiptTpl()">↺ คืนค่าเริ่มต้น</button>
            <button type="button" class="btn btn-sm" onclick="window.CF_V131_UI.saveReceiptTpl()">💾 บันทึกเทมเพลตใบเสร็จ</button>
          </div>
        </div>

        <div class="grid-2" style="gap:16px; align-items:start;">
          <!-- Controls -->
          <div id="v131-rc-controls" style="max-height:600px; overflow-y:auto; padding-right:6px;">
            <h4 style="font-size:0.86rem; color:var(--primary, #0f4c81); margin:0 0 8px;">1. ส่วนหัว &amp; กระดาษใบเสร็จ</h4>
            <div class="grid-2" style="gap:8px;">
              <div class="form-group"><label>หัวข้อใบเสร็จ</label><input id="v131-rc-title"></div>
              <div class="form-group"><label>คำโปรยรอง</label><input id="v131-rc-subtitle"></div>
              <div class="form-group"><label>คำว่า "เลขที่ใบเสร็จ:"</label><input id="v131-rc-no-lbl"></div>
              <div class="form-group"><label>คำว่า "วันที่:"</label><input id="v131-rc-date-lbl"></div>
            </div>
            <div class="grid-3" style="gap:8px;">
              <div class="form-group"><label>สีหลัก/ขอบ</label><input type="color" id="v131-rc-accent" value="#0f4c81"></div>
              <div class="form-group"><label>พื้นหลังกระดาษ</label><input type="color" id="v131-rc-paper-bg" value="#ffffff"></div>
              <div class="form-group"><label>สีตัวอักษรหลัก</label><input type="color" id="v131-rc-text-col" value="#0f172a"></div>
            </div>
            <div class="grid-3" style="gap:8px;">
              <div class="form-group"><label>สีข้อความรอง</label><input type="color" id="v131-rc-muted-col" value="#475569"></div>
              <div class="form-group"><label>ความหนาขอบ (px)</label><input type="number" id="v131-rc-border-w" min="0" max="8" value="2"></div>
              <div class="form-group"><label>ความโค้งมุม (px)</label><input type="number" id="v131-rc-radius" min="0" max="32" value="16"></div>
            </div>
            <div class="grid-2" style="gap:8px; align-items:center;">
              <div class="form-group">
                <label>ฟอนต์ใบเสร็จ</label>
                <select id="v131-rc-font">
                  <option value="'Sarabun', 'Prompt', sans-serif">Sarabun (ทางการ)</option>
                  <option value="'Prompt', 'Sarabun', sans-serif">Prompt (ทันสมัย)</option>
                  <option value="'Kanit', sans-serif">Kanit (โค้งมน)</option>
                  <option value="sans-serif">System Sans-Serif</option>
                </select>
              </div>
              <label style="font-size:0.82rem; margin-top:14px;"><input type="checkbox" id="v131-rc-header-div" style="width:auto;" checked> แสดงเส้นคั่นใต้หัวข้อ</label>
            </div>

            <hr style="margin:12px 0;">
            <h4 style="font-size:0.86rem; color:var(--primary, #0f4c81); margin:0 0 8px;">2. กล่องผู้ส่ง &amp; ผู้รับเงิน</h4>
            <div class="grid-2" style="gap:8px;">
              <label style="font-size:0.82rem;"><input type="checkbox" id="v131-rc-show-sender" style="width:auto;" checked> แสดงกล่องผู้ส่ง</label>
              <label style="font-size:0.82rem;"><input type="checkbox" id="v131-rc-show-receiver" style="width:auto;" checked> แสดงกล่องผู้รับเงิน</label>
              <div class="form-group"><label>ป้ายผู้ส่ง/ผู้จ่าย</label><input id="v131-rc-sender"></div>
              <div class="form-group"><label>ป้ายผู้รับเงิน</label><input id="v131-rc-receiver"></div>
            </div>
            <div class="form-group"><label>ชื่อผู้รับเงิน</label><input id="v131-rc-receiver-name"></div>
            <div class="grid-2" style="gap:8px;">
              <div class="form-group"><label>สีพื้นหลังกล่อง</label><input type="color" id="v131-rc-box-bg" value="#f8fafc"></div>
              <div class="form-group"><label>สีขอบกล่อง</label><input type="color" id="v131-rc-box-border" value="#cbd5e1"></div>
            </div>

            <hr style="margin:12px 0;">
            <h4 style="font-size:0.86rem; color:var(--primary, #0f4c81); margin:0 0 8px;">3. ตารางรายละเอียดการชำระเงิน</h4>
            <div class="grid-3" style="gap:8px;">
              <div class="form-group"><label>หัวคอลัมน์รายการ</label><input id="v131-rc-detail-lbl"></div>
              <div class="form-group"><label>หัวคอลัมน์จำนวนเงิน</label><input id="v131-rc-amount-lbl"></div>
              <div class="form-group"><label>คำนำหน้าช่องทาง</label><input id="v131-rc-ch-prefix"></div>
            </div>
            <div class="grid-3" style="gap:8px;">
              <div class="form-group"><label>พื้นหัวตาราง</label><input type="color" id="v131-rc-th-bg" value="#0f4c81"></div>
              <div class="form-group"><label>ตัวอักษรหัวตาราง</label><input type="color" id="v131-rc-th-col" value="#ffffff"></div>
              <div class="form-group"><label>เส้นขอบตาราง</label><input type="color" id="v131-rc-td-border" value="#cbd5e1"></div>
            </div>
            <div class="grid-2" style="gap:8px;">
              <div class="form-group"><label>พื้นหลังแถวรายการ</label><input type="color" id="v131-rc-td-bg" value="#ffffff"></div>
              <div class="form-group"><label>สีตัวอักษรแถวรายการ</label><input type="color" id="v131-rc-td-col" value="#0f172a"></div>
            </div>

            <hr style="margin:12px 0;">
            <h4 style="font-size:0.86rem; color:var(--primary, #0f4c81); margin:0 0 8px;">4. ตราปั๊ม &amp; โลโก้</h4>
            <div class="grid-2" style="gap:8px; margin-bottom:6px;">
              <label style="font-size:0.82rem;"><input type="checkbox" id="v131-rc-stamp-on" style="width:auto;" checked> แสดงตราปั๊ม</label>
              <label style="font-size:0.82rem;"><input type="checkbox" id="v131-rc-stamp-logo-on" style="width:auto;" checked> แสดงโลโก้ในตราปั๊ม</label>
            </div>
            <div class="grid-2" style="gap:8px;">
              <div class="form-group"><label>ข้อความตราปั๊ม</label><input id="v131-rc-stamp-text"></div>
              <div class="form-group"><label>สีตราปั๊ม</label><input type="color" id="v131-rc-stamp-color" value="#dc2626"></div>
              <div class="form-group"><label>ขนาดตราปั๊ม (px)</label><input type="number" id="v131-rc-stamp-size" min="70" max="180" value="118"></div>
              <div class="form-group"><label>องศาการเอียง</label><input type="number" id="v131-rc-stamp-rot" min="-45" max="45" value="-12"></div>
            </div>
            <div class="grid-2" style="gap:8px;">
              <div class="form-group">
                <label>ตำแหน่งตราปั๊ม</label>
                <select id="v131-rc-stamp-pos">
                  <option value="left">ซ้าย (ลายเซ็นขวา)</option>
                  <option value="right">ขวา (ลายเซ็นซ้าย)</option>
                </select>
              </div>
              <div class="form-group"><label>URL โลโก้เฉพาะตราปั๊ม (เว้นว่าง=ใช้โลโก้เว็บ)</label><input id="v131-rc-stamp-logo-url" placeholder="https://..."></div>
            </div>

            <hr style="margin:12px 0;">
            <h4 style="font-size:0.86rem; color:var(--primary, #0f4c81); margin:0 0 8px;">5. ลายเซ็น &amp; หมายเหตุท้ายใบเสร็จ</h4>
            <div class="grid-2" style="gap:8px; margin-bottom:6px;">
              <label style="font-size:0.82rem;"><input type="checkbox" id="v131-rc-sign-on" style="width:auto;" checked> แสดงบล็อกลายเซ็น</label>
              <label style="font-size:0.82rem;"><input type="checkbox" id="v131-rc-sign-line-on" style="width:auto;" checked> แสดงเส้นประลงชื่อ</label>
            </div>
            <div class="grid-2" style="gap:8px;">
              <div class="form-group"><label>ชื่อผู้ลงนาม</label><input id="v131-rc-treasurer"></div>
              <div class="form-group"><label>คำอธิบายใต้ชื่อ</label><input id="v131-rc-treasurer-lbl"></div>
              <div class="form-group"><label>วงเล็บ/คำนำหน้าชื่อ</label><input id="v131-rc-sign-pre"></div>
              <div class="form-group"><label>วงเล็บ/คำต่อท้ายชื่อ</label><input id="v131-rc-sign-suf"></div>
            </div>
            <div class="grid-2" style="gap:8px;">
              <div class="form-group"><label>สีเส้น/ชื่อผู้ลงนาม</label><input type="color" id="v131-rc-sign-col" value="#0f172a"></div>
              <div class="form-group"><label>หมายเหตุท้ายใบเสร็จ (ถ้ามี)</label><input id="v131-rc-footer-note" placeholder="เช่น เอกสารนี้ออกโดยระบบอัตโนมัติ"></div>
            </div>
          </div>

          <!-- Live Preview -->
          <div>
            <div style="font-size:0.82rem; font-weight:700; color:var(--text-muted); margin-bottom:8px;">👁️ ตัวอย่างใบเสร็จจริง (อัปเดตอัตโนมัติเมื่อแก้ไข)</div>
            <div id="v131-rc-live-preview" style="background:#e2e8f0; padding:14px; border-radius:14px; overflow-x:auto;"></div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>✨ ลูกเล่นเอฟเฟกต์คมชัดสำหรับแอดมิน (#4) &amp; สแกนสลิป (#6, #14)</h3>
          <div class="form-group" style="display:flex; flex-direction:column; gap:6px;">
            <label><input type="checkbox" id="v131-fx-crystal" style="width:auto;"> ขอบกระจกเรืองแสง Crystal Glow</label>
            <label><input type="checkbox" id="v131-fx-float" style="width:auto;"> การ์ดลอยนุ่มนวล Floating Cards</label>
            <label><input type="checkbox" id="v131-fx-shimmer" style="width:auto;"> แสงเงาพาดผ่าน Shimmer Border</label>
            <label><input type="checkbox" id="v131-fx-laser" style="width:auto;"> แถบเมนูเส้นแสง Laser Edge</label>
            <label><input type="checkbox" id="v131-fx-neon" style="width:auto;"> ตัวเลขเรืองแสง Neon HD</label>
            <label><input type="checkbox" id="v131-fx-sparkle" style="width:auto;"> ประกายดาวตามเมาส์/นิ้ว Sparkle Trail</label>
          </div>
          <hr style="margin:10px 0;">
          <label><input type="checkbox" id="v131-strict-auto" style="width:auto;"> ✅ อนุมัติสลิปอัตโนมัติเฉพาะเมื่อข้อมูลครบถ้วน 100% ทุกจุด (#6)</label>
          <div class="form-group" style="margin-top:8px;">
            <label>📌 หมายเหตุจากแอดมินหน้าสแกนสลิป (#14)</label>
            <textarea id="v131-slip-admin-note" rows="2"></textarea>
          </div>
          <button type="button" class="btn btn-sm" onclick="window.CF_V131_UI.saveFxAndSlipSettings()">💾 บันทึกเอฟเฟกต์ &amp; กฎสลิป</button>
        </div>

        <div class="card">
          <h3>📣 ป๊อปอัปประกาศด่วนบังคับอ่าน (#12)</h3>
          <label><input type="checkbox" id="v131-urg-enabled" style="width:auto;"> เปิดแสดงป๊อปอัปด่วนบังคับอ่านเมื่อเข้าเว็บ</label>
          <div class="form-group" style="margin-top:6px;"><label>หัวข้อประกาศด่วน</label><input id="v131-urg-title"></div>
          <div class="form-group"><label>ข้อความสำคัญ</label><textarea id="v131-urg-msg" rows="3"></textarea></div>
          <button type="button" class="btn btn-danger btn-sm" onclick="window.CF_V131_UI.saveUrgentPopup()">💾 บันทึก &amp; รีเซ็ตการอ่าน</button>
          <div id="v131-ack-report" style="margin-top:10px;"></div>
        </div>

        <div class="card">
          <h3>🎨 ปรับแต่งข้อความ &amp; สีทั้งระบบ (#5)</h3>
          <div id="v131-text-overrides-box" style="max-height:260px; overflow-y:auto;"></div>
          <button type="button" class="btn btn-sm" style="margin-top:8px;" onclick="window.CF_V131_UI.saveTextOverrides()">💾 บันทึกข้อความ &amp; สี</button>
        </div>
      </div>`;
    studioPage.appendChild(panel);

    // Bind live preview updates to all receipt inputs
    const ctrlWrap = document.getElementById("v131-rc-controls");
    if (ctrlWrap) {
      ctrlWrap.addEventListener("input", updateReceiptLivePreview);
      ctrlWrap.addEventListener("change", updateReceiptLivePreview);
    }
  }

  function readReceiptFormValues() {
    const val = (id, fb = "") => { const el = document.getElementById(id); return el ? el.value : fb; };
    const chk = (id, fb = true) => { const el = document.getElementById(id); return el ? el.checked : fb; };
    const num = (id, fb = 0) => { const n = Number(val(id, fb)); return Number.isFinite(n) ? n : fb; };
    return {
      title: val("v131-rc-title").trim() || "ใบเสร็จรับเงินดิจิทัล",
      subtitle: val("v131-rc-subtitle").trim(),
      receiptNoLabel: val("v131-rc-no-lbl").trim() || "เลขที่ใบเสร็จ:",
      dateLabel: val("v131-rc-date-lbl").trim() || "วันที่:",
      accentColor: val("v131-rc-accent", "#0f4c81"),
      paperBg: val("v131-rc-paper-bg", "#ffffff"),
      paperTextColor: val("v131-rc-text-col", "#0f172a"),
      mutedColor: val("v131-rc-muted-col", "#475569"),
      borderWidth: num("v131-rc-border-w", 2),
      borderRadius: num("v131-rc-radius", 16),
      fontFamily: val("v131-rc-font", "'Sarabun', 'Prompt', sans-serif"),
      showHeaderDivider: chk("v131-rc-header-div", true),

      showSenderBox: chk("v131-rc-show-sender", true),
      senderLabel: val("v131-rc-sender").trim() || "ผู้ส่ง / ผู้จ่ายเงิน",
      showReceiverBox: chk("v131-rc-show-receiver", true),
      receiverLabel: val("v131-rc-receiver").trim() || "ผู้รับเงิน",
      receiverName: val("v131-rc-receiver-name").trim() || "บัญชีห้องเรียน",
      boxBg: val("v131-rc-box-bg", "#f8fafc"),
      boxBorderColor: val("v131-rc-box-border", "#cbd5e1"),

      detailLabel: val("v131-rc-detail-lbl").trim() || "รายละเอียดการชำระเงิน",
      amountColLabel: val("v131-rc-amount-lbl").trim() || "จำนวนเงิน (บาท)",
      channelPrefix: val("v131-rc-ch-prefix").trim() || "ช่องทาง:",
      tableHeadBg: val("v131-rc-th-bg", "#0f4c81"),
      tableHeadColor: val("v131-rc-th-col", "#ffffff"),
      tableBorderColor: val("v131-rc-td-border", "#cbd5e1"),
      tableRowBg: val("v131-rc-td-bg", "#ffffff"),
      tableRowTextColor: val("v131-rc-td-col", "#0f172a"),

      stampEnabled: chk("v131-rc-stamp-on", true),
      showLogoInStamp: chk("v131-rc-stamp-logo-on", true),
      stampText: val("v131-rc-stamp-text").trim() || "ชำระเงินเรียบร้อย",
      stampColor: val("v131-rc-stamp-color", "#dc2626"),
      stampSize: num("v131-rc-stamp-size", 118),
      stampRotate: num("v131-rc-stamp-rot", -12),
      stampPosition: val("v131-rc-stamp-pos", "left"),
      stampLogoUrl: val("v131-rc-stamp-logo-url").trim(),

      showSignBlock: chk("v131-rc-sign-on", true),
      showSignLine: chk("v131-rc-sign-line-on", true),
      treasurerName: val("v131-rc-treasurer").trim() || "เหรัญญิก",
      treasurerLabel: val("v131-rc-treasurer-lbl").trim() || "ลงชื่อเหรัญญิก / ผู้รับเงิน",
      signPrefix: val("v131-rc-sign-pre"),
      signSuffix: val("v131-rc-sign-suf"),
      signatureColor: val("v131-rc-sign-col", "#0f172a"),
      footerNote: val("v131-rc-footer-note").trim()
    };
  }

  function updateReceiptLivePreview() {
    const box = document.getElementById("v131-rc-live-preview");
    if (!box || !P()) return;
    const sample = {
      refCode: "0041000600000101",
      date: new Date().toISOString(),
      studentName: "นางสาว กุลกัญญา บุญมาทานัง",
      settled: "PART 2 (สัปดาห์ 7: +5฿), PART 2 (สัปดาห์ 9: +5฿)",
      bank: "ธนาคารกสิกรไทย (KBank)",
      amount: 10
    };
    box.innerHTML = P().renderDigitalReceiptHtml(sample, readReceiptFormValues());
  }

  function populateV131Hub() {
    P().ensurePatchState();
    const t = appState.receiptTemplate;
    const fx = appState.fxConfig;
    const u = appState.urgentPopup;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = (v === undefined || v === null) ? "" : v; };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };

    setVal("v131-rc-title", t.title);
    setVal("v131-rc-subtitle", t.subtitle);
    setVal("v131-rc-no-lbl", t.receiptNoLabel);
    setVal("v131-rc-date-lbl", t.dateLabel);
    setVal("v131-rc-accent", t.accentColor);
    setVal("v131-rc-paper-bg", t.paperBg);
    setVal("v131-rc-text-col", t.paperTextColor);
    setVal("v131-rc-muted-col", t.mutedColor);
    setVal("v131-rc-border-w", t.borderWidth);
    setVal("v131-rc-radius", t.borderRadius);
    setVal("v131-rc-font", t.fontFamily);
    setChk("v131-rc-header-div", t.showHeaderDivider !== false);

    setChk("v131-rc-show-sender", t.showSenderBox !== false);
    setChk("v131-rc-show-receiver", t.showReceiverBox !== false);
    setVal("v131-rc-sender", t.senderLabel);
    setVal("v131-rc-receiver", t.receiverLabel);
    setVal("v131-rc-receiver-name", t.receiverName);
    setVal("v131-rc-box-bg", t.boxBg);
    setVal("v131-rc-box-border", t.boxBorderColor);

    setVal("v131-rc-detail-lbl", t.detailLabel);
    setVal("v131-rc-amount-lbl", t.amountColLabel);
    setVal("v131-rc-ch-prefix", t.channelPrefix);
    setVal("v131-rc-th-bg", t.tableHeadBg);
    setVal("v131-rc-th-col", t.tableHeadColor);
    setVal("v131-rc-td-border", t.tableBorderColor);
    setVal("v131-rc-td-bg", t.tableRowBg);
    setVal("v131-rc-td-col", t.tableRowTextColor);

    setChk("v131-rc-stamp-on", t.stampEnabled !== false);
    setChk("v131-rc-stamp-logo-on", t.showLogoInStamp !== false);
    setVal("v131-rc-stamp-text", t.stampText);
    setVal("v131-rc-stamp-color", t.stampColor);
    setVal("v131-rc-stamp-size", t.stampSize);
    setVal("v131-rc-stamp-rot", t.stampRotate);
    setVal("v131-rc-stamp-pos", t.stampPosition);
    setVal("v131-rc-stamp-logo-url", t.stampLogoUrl);

    setChk("v131-rc-sign-on", t.showSignBlock !== false);
    setChk("v131-rc-sign-line-on", t.showSignLine !== false);
    setVal("v131-rc-treasurer", t.treasurerName);
    setVal("v131-rc-treasurer-lbl", t.treasurerLabel);
    setVal("v131-rc-sign-pre", t.signPrefix);
    setVal("v131-rc-sign-suf", t.signSuffix);
    setVal("v131-rc-sign-col", t.signatureColor);
    setVal("v131-rc-footer-note", t.footerNote);

    setChk("v131-fx-crystal", fx.crystalGlow);
    setChk("v131-fx-float", fx.floatingCards);
    setChk("v131-fx-shimmer", fx.shimmerBorder);
    setChk("v131-fx-laser", fx.laserEdge);
    setChk("v131-fx-neon", fx.neonHd);
    setChk("v131-fx-sparkle", fx.sparkleTrail);

    setChk("v131-strict-auto", appState.featureConfig.strictAutoApproveEnabled);
    setVal("v131-slip-admin-note", appState.settings.slipAdminNote);

    setChk("v131-urg-enabled", u.enabled);
    setVal("v131-urg-title", u.title);
    setVal("v131-urg-msg", u.message);

    updateReceiptLivePreview();
    renderAckReport();
    renderTextOverridesEditor();
  }

  function renderAckReport() {
    const box = document.getElementById("v131-ack-report");
    if (!box) return;
    const acks = (appState.urgentPopup && appState.urgentPopup.acks) || {};
    const students = appState.students || [];
    const readCnt = students.filter((s) => !!acks[String(s.id)]).length;
    box.innerHTML = `<div style="font-size:0.82rem; font-weight:700;">อ่านรับทราบแล้ว ${readCnt} / ${students.length} คน</div>
      <div class="cf-ack-member-grid">${students.map((s) => {
        const isRead = !!acks[String(s.id)];
        return `<div class="cf-ack-chip ${isRead ? "read" : "unread"}">${isRead ? "✅" : "⏳"} ${s.no}. ${s.name}</div>`;
      }).join("")}</div>`;
  }

  function renderTextOverridesEditor() {
    const box = document.getElementById("v131-text-overrides-box");
    if (!box) return;
    box.innerHTML = P().EDITABLE_SELECTORS.map((item) => {
      const cfg = (appState.textOverrides && appState.textOverrides[item.id]) || {};
      const el = document.getElementById(item.id);
      const curText = cfg.text !== undefined ? cfg.text : (el ? el.textContent.trim() : "");
      const hasColor = Boolean(cfg.useColor && cfg.color);
      return `<div style="display:grid; grid-template-columns:1.3fr auto 46px 58px; gap:6px; align-items:center; margin-bottom:8px; padding-bottom:6px; border-bottom:1px dashed var(--border-color);">
        <div>
          <div style="font-size:0.72rem; color:var(--text-muted); margin-bottom:2px;">${item.label}</div>
          <input id="tov-txt-${item.id}" placeholder="${item.label}" value="${String(curText).replace(/"/g, "&quot;")}" style="font-size:0.8rem; width:100%;">
        </div>
        <label style="font-size:0.72rem; white-space:nowrap;" title="ติ๊กเพื่อบังคับใช้สีที่เลือก">
          <input type="checkbox" id="tov-usecol-${item.id}" ${hasColor ? "checked" : ""} style="width:auto;"> สี
        </label>
        <input type="color" id="tov-col-${item.id}" value="${cfg.color || "#0f172a"}" style="padding:2px; height:32px; width:44px;" oninput="const cb=document.getElementById('tov-usecol-${item.id}'); if(cb) cb.checked=true;">
        <label style="font-size:0.72rem; white-space:nowrap;">
          <input type="checkbox" id="tov-hid-${item.id}" ${cfg.hidden ? "checked" : ""} style="width:auto;"> ซ่อน
        </label>
      </div>`;
    }).join("");
  }

  async function deleteReceipt(receiptId) {
    const isAdm = (typeof isAdmin !== "undefined" && isAdmin) || Boolean(window.isAdmin);
    if (!isAdm) {
      if (typeof showToast === "function") showToast("🔒 เฉพาะผู้ดูแลระบบเท่านั้นที่ลบใบเสร็จได้");
      return;
    }
    const ok = typeof showGlassConfirm === "function"
      ? await showGlassConfirm({ title: "ลบใบเสร็จรับเงิน", message: "ต้องการลบใบเสร็จนี้ใช่หรือไม่?", icon: "🗑️", danger: true })
      : confirm("ต้องการลบใบเสร็จนี้ใช่หรือไม่?");
    if (!ok) return;
    if (Array.isArray(appState.receipts)) {
      appState.receipts = appState.receipts.filter((r) => String(r.id) !== String(receiptId));
    }
    if (window.V131Core && typeof window.V131Core.holdAutoPull === "function") {
      window.V131Core.holdAutoPull(9000);
    }
    if (typeof saveData === "function") saveData(true);
    if (typeof showToast === "function") showToast("🗑️ ลบใบเสร็จเรียบร้อยแล้ว");
    renderMyReceiptsPage();
    if (window.V131UI && typeof window.V131UI.renderReceiptsPage === "function") {
      window.V131UI.renderReceiptsPage();
    }
  }

  function renderMyReceiptsPage() {
    const box = document.getElementById("cf-my-receipts-list");
    if (!box) return;
    if (P() && typeof P().syncReceiptAccessClass === "function") P().syncReceiptAccessClass();
    const list = P().getAccessibleReceipts();
    if (!list.length) {
      box.innerHTML = `<div style="text-align:center; padding:26px; color:var(--text-muted);">ยังไม่มีใบเสร็จรับเงินดิจิทัลสำหรับบัญชีนี้</div>`;
      return;
    }
    const isAdm = (typeof isAdmin !== "undefined" && isAdmin) || Boolean(window.isAdmin);
    box.innerHTML = list.map((r) => {
      const delBar = isAdm
        ? `<div style="max-width:680px; margin:8px auto 0; display:flex; justify-content:flex-end; gap:8px;">
             <button type="button" class="btn btn-outline btn-sm" onclick="window.V131Core && window.V131Core.downloadEReceiptPng('${String(r.id || "").replace(/'/g, "\'")}')">🖼️ บันทึก PNG</button>
             <button type="button" class="btn btn-danger btn-sm" onclick="window.CF_V131_UI.deleteReceipt('${String(r.id || "").replace(/'/g, "\'")}')">🗑️ ลบใบเสร็จนี้</button>
           </div>`
        : "";
      return P().renderDigitalReceiptHtml(r) + delBar;
    }).join("<hr style='margin:20px 0; border:none; border-top:1px dashed var(--border-color);'>");
  }

  function renderCalendarPage() {
    const titleEl = document.getElementById("cf-cal-month-title");
    const gridEl = document.getElementById("cf-cal-grid");
    if (!gridEl) return;
    const thMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
    if (titleEl) titleEl.textContent = `${thMonths[calMonth]} ${calYear + 543}`;
    const days = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
    let html = days.map((d) => `<div class="cf-cal-day-head">${d}</div>`).join("");
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const todayStr = new Date().toISOString().split("T")[0];
    const events = Array.isArray(appState.calendarEvents) ? appState.calendarEvents : [];

    for (let i = 0; i < firstDay; i++) html += `<div class="cf-cal-cell is-other-month"></div>`;
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayEvs = events.filter((e) => e.date === iso);
      html += `<div class="cf-cal-cell ${iso === todayStr ? "is-today" : ""}" onclick="window.CF_V131_UI.openAddCalendarEvent('${iso}')">
        <div style="font-weight:700;">${d}</div>
        ${dayEvs.map((e) => `<div class="cf-cal-ev-pill" style="background:${e.color || "#059669"};">${e.title}</div>`).join("")}
      </div>`;
    }
    gridEl.innerHTML = html;
  }

  function changeMonth(delta) {
    calMonth += delta;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendarPage();
  }

  function openAddCalendarEvent(defaultDate = "") {
    if (typeof isAdmin === "undefined" || !isAdmin) return;
    const title = prompt("ชื่อกิจกรรมในปฏิทิน:");
    if (!title) return;
    const date = prompt("วันที่ (YYYY-MM-DD):", defaultDate || new Date().toISOString().split("T")[0]);
    if (!date) return;
    appState.calendarEvents.push({ id: "ev_" + Date.now(), title, date, color: "#059669" });
    if (typeof saveData === "function") saveData(true);
    renderCalendarPage();
  }

  function maybeShowUrgentPopup() {
    P().ensurePatchState();
    const u = appState.urgentPopup;
    if (!u || !u.enabled) return;
    if (document.getElementById("cf-urgent-ack-modal")) return;

    let smte = null;
    try { smte = window.currentSmteUser || JSON.parse(sessionStorage.getItem("cf_smte_session") || "null"); } catch (e) {}
    const key = (smte && smte.studentId) ? String(smte.studentId) : "guest";
    if (u.acks && u.acks[key]) return;
    const modal = document.createElement("div");
    modal.id = "cf-urgent-ack-modal";
    modal.className = "modal-backdrop open";
    modal.innerHTML = `<div class="modal-box" style="padding:0; overflow:hidden; max-width:520px;">
      <div class="cf-urgent-banner"><span style="font-size:1.5rem;">🚨</span><h3 style="margin:0; color:#fff;">${u.title}</h3></div>
      <div style="padding:20px;">
        <p style="white-space:pre-line; line-height:1.6;">${u.message}</p>
        <div style="text-align:right; margin-top:16px;">
          <button type="button" class="btn btn-danger" onclick="window.CF_V131_PATCH.acknowledgeUrgentPopup()">✅ ฉันอ่านและรับทราบประกาศนี้แล้ว</button>
        </div>
      </div>
    </div>`;
    document.body.appendChild(modal);
  }

  function saveReceiptTpl() {
    const next = readReceiptFormValues();
    appState.receiptTemplate = Object.assign({}, P().getDefaultReceiptTemplate(), next);
    if (appState.featureConfig) {
      appState.featureConfig.receiptSignerName = next.treasurerName;
      appState.featureConfig.receiptStampText = next.stampText;
    }
    if (window.V131Core && typeof window.V131Core.holdAutoPull === "function") {
      window.V131Core.holdAutoPull(9000);
    }
    if (typeof saveData === "function") saveData(true);
    updateReceiptLivePreview();
    if (document.getElementById("page-my-receipts")?.classList.contains("active")) {
      renderMyReceiptsPage();
    }
    if (typeof showToast === "function") showToast("✅ บันทึกเทมเพลตใบเสร็จดิจิทัลเรียบร้อย");
  }

  function resetReceiptTpl() {
    if (!confirm("ต้องการคืนค่าการออกแบบใบเสร็จกลับเป็นค่าเริ่มต้นใช่หรือไม่?")) return;
    appState.receiptTemplate = P().getDefaultReceiptTemplate();
    populateV131Hub();
    if (typeof saveData === "function") saveData(true);
    if (typeof showToast === "function") showToast("↺ คืนค่าเริ่มต้นใบเสร็จเรียบร้อย");
  }

  function saveFxAndSlipSettings() {
    const fx = appState.fxConfig;
    fx.crystalGlow = document.getElementById("v131-fx-crystal").checked;
    fx.floatingCards = document.getElementById("v131-fx-float").checked;
    fx.shimmerBorder = document.getElementById("v131-fx-shimmer").checked;
    fx.laserEdge = document.getElementById("v131-fx-laser").checked;
    fx.neonHd = document.getElementById("v131-fx-neon").checked;
    fx.sparkleTrail = document.getElementById("v131-fx-sparkle").checked;
    appState.featureConfig.strictAutoApproveEnabled = document.getElementById("v131-strict-auto").checked;
    appState.settings.slipAdminNote = document.getElementById("v131-slip-admin-note").value;
    P().applyFxConfig();
    updateAdminSlipNoteDisplay();
    if (window.V131Core && typeof window.V131Core.holdAutoPull === "function") {
      window.V131Core.holdAutoPull(9000);
    }
    if (typeof saveData === "function") saveData(true);
    if (typeof showToast === "function") showToast("✅ บันทึกเอฟเฟกต์และกฎสแกนสลิปเรียบร้อย");
  }

  function saveUrgentPopup() {
    appState.urgentPopup.enabled = document.getElementById("v131-urg-enabled").checked;
    appState.urgentPopup.title = document.getElementById("v131-urg-title").value.trim();
    appState.urgentPopup.message = document.getElementById("v131-urg-msg").value.trim();
    appState.urgentPopup.acks = {};
    if (typeof saveData === "function") saveData(true);
    renderAckReport();
    if (typeof showToast === "function") showToast("✅ บันทึกป๊อปอัปประกาศด่วนเรียบร้อย");
  }

  function saveTextOverrides() {
    appState.textOverrides = appState.textOverrides || {};
    P().EDITABLE_SELECTORS.forEach((item) => {
      const txt = document.getElementById("tov-txt-" + item.id);
      const useCol = document.getElementById("tov-usecol-" + item.id);
      const col = document.getElementById("tov-col-" + item.id);
      const hid = document.getElementById("tov-hid-" + item.id);
      appState.textOverrides[item.id] = {
        text: txt ? txt.value : "",
        useColor: useCol ? useCol.checked : false,
        color: col ? col.value : "",
        hidden: hid ? hid.checked : false
      };
    });
    P().applyTextOverrides();
    if (window.V131Core && typeof window.V131Core.holdAutoPull === "function") {
      window.V131Core.holdAutoPull(9000);
    }
    if (typeof saveData === "function") saveData(true);
    if (typeof showToast === "function") showToast("✅ บันทึกการปรับแต่งข้อความและสีแล้ว");
  }

  function boot() {
    if (!P()) return;
    P().ensurePatchState();
    P().syncReceiptAccessClass();
    P().applyFxConfig();
    P().applyTextOverrides();
    injectNavButtonsAndPages();
    const dupBtn = document.getElementById("nav-tab-v131-receipts");
    if (dupBtn) dupBtn.style.display = "none";
    injectSlipModalExtras();
    injectAdminStudioPanels();
    maybeShowUrgentPopup();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 350));
  else setTimeout(boot, 350);

  window.CF_V131_UI = {
    boot,
    deleteReceipt,
    renderMyReceiptsPage,
    renderCalendarPage,
    changeMonth,
    openAddCalendarEvent,
    populateV131Hub,
    updateReceiptLivePreview,
    saveReceiptTpl,
    resetReceiptTpl,
    saveFxAndSlipSettings,
    saveUrgentPopup,
    saveTextOverrides
  };
})();
