// A random per-property capability is the only hold data persisted in this browser.
const stay = (() => {
  const el = id => document.getElementById(id);
  const panel = el("stayStatus"), payment = el("stayPayment"), timer = el("stayTimer");
  const cancel = el("cancelStay"), report = el("reportStay"), retry = el("retryStay");
<<<<<<< HEAD
  const modal = el("stayModal"), modalSubmit = el("staySubmit"), rows = el("stayRows"), photo = el("stayRoomPhoto");
=======
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
  const key = "aod:stay:" + getCurrentHomestaySlug();
  let home, token, draft, deadline, wallDeadline, state = "idle", busy = false;
  let slots = [], refreshId = 0;
  const visible = (node, yes) => node.classList.toggle("hidden", !yes);
  const rpc = (action, data = {}) => stayRpc("stay_hold", home, {
    p_action: action, p_token: token, p_data: data
  });

<<<<<<< HEAD
  function line(label, value, className) {
    const term = document.createElement("dt"), desc = document.createElement("dd");
    term.textContent = label;
    desc.textContent = value;
    if (className) term.className = desc.className = className;
    rows.append(term, desc);
  }

  // Booking summary shown at the top of the payment pop-up: photo, room, dates, every detail.
  function renderDetails() {
    rows.replaceChildren();
    if (!draft) {
      photo.classList.add("hidden");
      el("stayRoomName").textContent = el("stayStayDates").textContent = "";
      return;
    }
    const room = (typeof rooms !== "undefined" ? rooms : []).find(item => String(item.id) === String(draft.roomId));
    if (room?.image) {
      if (photo.getAttribute("src") !== room.image) photo.src = room.image;
      photo.alt = draft.roomName;
      photo.classList.remove("hidden");
    } else photo.classList.add("hidden");
    el("stayRoomName").textContent = draft.roomName;
    el("stayStayDates").textContent = formatThaiDate(draft.checkIn) + " – " + formatThaiDate(draft.checkOut) + " · " + draft.nights + " คืน";
    line("เลขรายการจอง", draft.bookingCode);
    line("ห้องพัก", draft.roomName);
    line("วันที่เข้าพัก", formatThaiDate(draft.checkIn));
    line("วันที่ออก", formatThaiDate(draft.checkOut));
    line("จำนวนคืน", draft.nights + " คืน");
    line("ผู้เข้าพัก", draft.guestCount + " คน");
    line("ชื่อผู้จอง", draft.name || "-");
    line("เบอร์โทร", draft.phone || "-");
    if (draft.email) line("อีเมล", draft.email);
    line("บริการเสริม", formatAddonItems(draft.addonItems));
    line("ค่าห้อง", formatMoney(draft.roomTotal));
    line("ค่าบริการเสริม", formatMoney(draft.addonTotal));
    line("ค่าจอง", formatMoney(draft.bookingFee));
    line("ยอดที่ต้องชำระ", formatMoney(draft.grandTotal), "stay-total");
  }

  // Themed replacement for window.confirm(). Resolves true only when the red button is pressed.
  function ask(title, message, okText) {
    const box = document.createElement("dialog");
    box.className = "stay-confirm";
    box.innerHTML = '<div class="stay-confirm-icon" aria-hidden="true">!</div><h3></h3><p></p>' +
      '<form method="dialog"><button value="no" autofocus>กลับไปก่อน</button><button value="yes"></button></form>';
    box.querySelector("h3").textContent = title;
    box.querySelector("p").textContent = message;
    box.querySelector('[value="yes"]').textContent = okText;
    document.body.append(box);
    box.showModal();
    return new Promise(done => box.addEventListener("close", () => {
      box.remove();
      done(box.returnValue === "yes");
    }, { once: true }));
  }

  function display(mode, message = "") {
    if (mode !== state) document.querySelector(".stay-confirm")?.close("no");
=======
  function display(mode, message = "") {
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
    state = mode;
    const locked = mode !== "idle";
    const paying = mode === "held";
    bookingForm.classList.toggle("stay-locked", locked);
    for (const node of bookingForm.querySelectorAll(":scope > .field,:scope > .calendar-section,:scope > .addon-section")) {
      for (const field of node.querySelectorAll("input,textarea,select")) field.disabled = locked;
    }
    changeRoomBtn.disabled = locked;
    visible(panel, locked);
    visible(payment, paying);
    visible(cancel, ["held","expired","review","resolved"].includes(mode));
    visible(report, mode === "expired");
    visible(retry, mode === "unknown");
<<<<<<< HEAD
    visible(modal, locked);
    document.documentElement.classList.toggle("stay-open", locked);
    visible(modalSubmit, paying);
    visible(submitBookingBtn, !locked);
=======
    visible(submitBookingBtn, !locked || paying);
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
    visible(timer, paying);
    transferSlip.disabled = !paying;
    transferSlip.required = paying;
    submitBookingBtn.textContent = paying ? "ตรวจสอบและส่งสลิป" : "ดำเนินการชำระเงิน";
    cancel.textContent = paying ? "ยกเลิกการล็อกห้อง" : "กลับไปเลือกห้อง";
    el("stayTitle").textContent = ({
      held:"ล็อกห้องแล้ว • เวลาที่เหลือ", expired:"หมดเวลาล็อกห้องแล้ว",
      review:"แจ้งเจ้าของให้ตรวจสอบยอดแล้ว", resolved:"เจ้าของดำเนินการแล้ว",
      unknown:"กำลังตรวจสอบสถานะการล็อกห้อง"
    })[mode] || "";
    el("stayMessage").textContent = message;
<<<<<<< HEAD
    el("stayDetails").textContent = draft ? "เลขรายการจอง " + draft.bookingCode : "";
    renderDetails();
=======
    el("stayDetails").textContent = draft ?
      draft.bookingCode + " · " + draft.roomName + " · " + formatThaiDate(draft.checkIn) + " – " +
      formatThaiDate(draft.checkOut) + " · " + draft.nights + " คืน · " + draft.guestCount + " คน · " + formatMoney(draft.grandTotal) : "";
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
    if (!paying) {
      bankNameText.textContent = bankAccountNameText.textContent = bankAccountNumberText.textContent = "";
      qrCodeImage?.removeAttribute("src");
      visible(qrPaymentBox, false);
      bookingConfirmModal.classList.add("hidden");
      pendingBooking = null;
    }
  }

  async function refresh() {
    if (!home || document.hidden) return;
    const id = ++refreshId;
    try {
      const rows = await stayRpc("stay_availability", home);
      if (id !== refreshId) return;
      slots = rows;
      if (selectedRoomId && !token) renderCalendar();
    } catch (error) { console.warn("Availability refresh failed", error.message); }
  }

  function finish() {
    if (localStorage.getItem(key) === token) localStorage.removeItem(key);
    token = null;
    draft = null;
    display("idle");
    transferSlip.value = "";
    updateSlipPreview();
    refresh();
  }

  function tick() {
    if (state !== "held") return;
    const seconds = Math.ceil(Math.min(deadline - performance.now(), wallDeadline - Date.now()) / 1000);
    if (seconds <= 0) {
      display("expired","อย่าโอนเพิ่ม หากโอนแล้วให้กดแจ้งด้านล่างและเก็บสลิปไว้ ห้องยังไม่ได้รับการยืนยัน");
      return;
    }
    timer.textContent = String(Math.floor(seconds / 60)).padStart(2,"0") + ":" + String(seconds % 60).padStart(2,"0");
  }

  function apply(result, started) {
    if (["missing","submitted","cancelled"].includes(result.state)) {
      finish();
      if (result.state === "submitted") {
        bookingPanel.classList.add("hidden");
        showBookingSuccess(result.draft.booking_code);
      }
      return;
    }
    if (result.draft) draft = bookingObjectFromRow(result.draft);
    if (!draft) throw new Error("ไม่พบข้อมูลห้อง");
    selectedRoomId = roomType.value = draft.roomId;
    selectedRoomNameText.textContent = draft.roomName;
    bookingPanel.classList.remove("hidden");
    roomTotalText.textContent = formatMoney(draft.roomTotal);
    addonTotalText.textContent = formatMoney(draft.addonTotal);
    bookingFeeText.textContent = formatMoney(draft.bookingFee);
    grandTotalText.textContent = formatMoney(draft.grandTotal);
    if (result.state === "held") {
      deadline = started + Number(result.remaining);
      wallDeadline = Date.now() + deadline - performance.now();
      display("held","กรุณาแนบสลิปและกดยืนยันให้เสร็จก่อนหมดเวลา");
      tick();
      if (state !== "held") return;
      bankNameText.textContent = draft.bankName;
      bankAccountNameText.textContent = draft.bankAccountName;
      bankAccountNumberText.textContent = draft.bankAccountNumber;
      setupPaymentQr(draft.grandTotal, result.draft);
    } else if (result.state === "expired") {
      display("expired","อย่าโอนเพิ่ม หากโอนแล้วให้แจ้งเจ้าของและเก็บสลิปไว้ ห้องยังไม่ได้รับการยืนยัน");
    } else {
      display(result.state,"โปรดติดต่อที่พักพร้อมเลขอ้างอิงและสลิป อย่าโอนซ้ำ การแจ้งนี้ไม่ใช่การยืนยันการจอง");
    }
  }

  async function request(action, data) {
    if (busy) return;
    busy = true;
<<<<<<< HEAD
    cancel.disabled = report.disabled = retry.disabled = submitBookingBtn.disabled = modalSubmit.disabled = true;
=======
    cancel.disabled = report.disabled = retry.disabled = submitBookingBtn.disabled = true;
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
    const started = performance.now();
    try {
      const result = await rpc(action,data);
      apply(result,started);
      if (token && action !== "sync") panel.scrollIntoView({block:"center"});
    } catch (error) {
      if (action === "start" && error.code === "BOOKING_CONFLICT") {
        finish();
<<<<<<< HEAD
        showRoomTaken({ roomName: data?.room_name, checkIn: data?.check_in, checkOut: data?.check_out });
=======
        resetSelectedDates();
        updateSummary();
        showToast("ห้องนี้มีผู้จองหรือกำลังชำระเงิน กรุณาเลือกวันอื่น");
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
      } else {
        display("unknown","ยังไม่ยืนยันสถานะ กรุณาอย่าโอนเงิน • " + error.message);
        bookingPanel.classList.remove("hidden");
        panel.scrollIntoView({block:"center"});
      }
    } finally {
      busy = false;
<<<<<<< HEAD
      cancel.disabled = report.disabled = retry.disabled = submitBookingBtn.disabled = modalSubmit.disabled = false;
=======
      cancel.disabled = report.disabled = retry.disabled = submitBookingBtn.disabled = false;
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
    }
  }

  async function init(id) {
    home = id;
    if (!home || !isSupabaseReady) return;
    await refresh();
    token = localStorage.getItem(key);
    if (token) {
      display("unknown");
      await request("resume");
    }
    setInterval(refresh, 5000);
    setInterval(tick, 500);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      tick();
      refresh();
      if (token && !busy && !pendingBooking) request("resume");
    });
  }

  async function start(booking) {
    if (!home || !isSupabaseReady) throw new Error("ยังเชื่อมต่อระบบล็อกห้องไม่ได้ กรุณาลองใหม่");
    const previous = localStorage.getItem(key);
    const next = previous || crypto.randomUUID();
    localStorage.setItem(key,next);
    token = next;
    display("unknown");
    await request(previous ? "resume" : "start", bookingRowFromObject(booking,home));
  }

  cancel.onclick = async () => {
    if (state === "held") {
<<<<<<< HEAD
      if (!await ask("ยกเลิกการล็อกห้อง?", "ห้องจะถูกปล่อยให้ผู้อื่นจองได้ หากโอนเงินแล้วอย่ายกเลิก", "ยืนยันยกเลิก") || state !== "held") return;
      await request("cancel");
    } else {
      if (state === "expired" && !await ask("ออกจากรายการนี้?", "หากโอนเงินแล้ว ให้กดแจ้งยอดก่อนออก", "ยืนยันออก")) return;
=======
      if (!confirm("ยกเลิกและปล่อยห้องให้ผู้อื่นจองหรือไม่? หากโอนแล้วอย่ายกเลิก")) return;
      await request("cancel");
    } else {
      if (state === "expired" && !confirm("หากโอนแล้ว ให้กดแจ้งยอดก่อนออก ยืนยันว่าต้องการออกจากรายการนี้หรือไม่?")) return;
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
      finish();
    }
    if (!token) { resetSelectedDates(); updateSummary(); renderCalendar(); }
  };
<<<<<<< HEAD
  modalSubmit.onclick = () => bookingForm.requestSubmit();
=======
>>>>>>> 2c82e3641a82686b8eb84dd099e2e35978f67dbf
  report.onclick = () => request("report");
  retry.onclick = () => request("resume");

  return {
    init, start, finish, tick, refresh,
    get token() { return token; },
    get draft() { return state === "held" ? draft : null; },
    get slots() { return home ? slots : null; },
    resume: () => request("resume")
  };
})();
