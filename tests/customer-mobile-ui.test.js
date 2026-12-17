const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const customerHtml = fs.readFileSync(path.join(root, "homestay_booking.html"), "utf8");
const customerJs = fs.readFileSync(path.join(root, "customer.js"), "utf8");
const ownerJs = fs.readFileSync(path.join(root, "owner.js"), "utf8");

test("booking success popup has a close control and close behavior", () => {
  assert.match(customerHtml, /id="closeBookingSuccessBtn"/);
  assert.match(customerJs, /function closeBookingSuccess\(\)/);
  assert.match(customerJs, /closeBookingSuccessBtn\?\.addEventListener\("click", closeBookingSuccess\)/);
});

test("both booking entry pages can display the conflict dialog and LINE QR", () => {
  for (const page of ["index.html", "homestay_booking.html"]) {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    assert.match(html, /<dialog id="bookingConflictDialog"/, page);
    assert.match(html, /id="bookingConflictContact"/, page);
    assert.match(html, /<img id="bookingConflictLineQr"/, page);
    assert.match(html, /id="bookingSubmissionError" role="alert" hidden/, page);
  }
});

test("a rejected duplicate closes loading before opening the conflict notice", async () => {
  const events = [];
  const elements = {
    bookingSubmissionError: {},
    bookingConflictContact: {},
    bookingConflictLineQr: {},
    bookingConflictDialog: { showModal: () => events.push("notice") }
  };
  const context = {
    document: { getElementById: id => elements[id] },
    pendingBooking: {},
    settings: { lineQr: { value: "https://example.com/line.png" } },
    confirmSendBookingBtn: {},
    bookingConfirmModal: { classList: { add() {} } },
    showLoadingPopup: () => events.push("loading"),
    hideLoadingPopup: () => events.push("loaded"),
    apiRequest: async ({ action }) => {
      if (action === "create") throw Object.assign(new Error("duplicate"), { code: "BOOKING_CONFLICT" });
      return { ok: true, data: [] };
    },
    stay: { token: "hold-token", finish() {}, resume() {} },
    resetSelectedDates() {},
    updateSummary() {},
    renderCalendar() {},
    console: { error() {} }
  };
  const source = customerSection(customerJs, "async function confirmSendBooking()", "function normalizeHistoryText");
  await vm.runInNewContext(source + "\nconfirmSendBooking()", context);
  assert.deepEqual(events, ["loading", "loaded", "notice"]);
  assert.match(elements.bookingSubmissionError.textContent, /มีผู้จองห้องนี้ไปแล้ว/);
  assert.equal(elements.bookingConflictLineQr.src, "https://example.com/line.png");
  assert.equal(context.pendingBooking, null);
});

test("an expired hold returns to the hold panel instead of the conflict notice", async () => {
  const events = [];
  const elements = { bookingSubmissionError: {}, bookingConflictDialog: { showModal: () => events.push("notice") } };
  const context = {
    document: { getElementById: id => elements[id] },
    pendingBooking: { bookingCode: "GS1" },
    settings: {},
    confirmSendBookingBtn: {},
    bookingConfirmModal: { classList: { add: () => events.push("modal-closed") } },
    showLoadingPopup() {}, hideLoadingPopup() {}, showToast() {},
    apiRequest: async ({ holdToken }) => {
      events.push("token:" + holdToken);
      throw Object.assign(new Error("หมดเวลาล็อกห้องแล้ว"), { code: "HOLD_EXPIRED" });
    },
    stay: { token: "tok", finish: () => events.push("finished"), resume: () => events.push("resume") },
    console: { error() {} }
  };
  const source = customerSection(customerJs, "async function confirmSendBooking()", "function normalizeHistoryText");
  await vm.runInNewContext(source + "\nconfirmSendBooking()", context);
  assert.deepEqual(events, ["token:tok", "modal-closed", "resume"]);
  assert.equal(context.pendingBooking, null);
});

test("mobile form dismisses the keyboard when tapping outside an editable field", () => {
  assert.match(customerJs, /document\.addEventListener\("pointerdown", dismissKeyboardOutsideField, true\)/);
  assert.match(customerJs, /activeElement\.blur\(\)/);
  assert.match(customerJs, /visualViewport\.addEventListener\("resize", updateKeyboardState\)/);
});

test("owner booking rows do not render automatic slip verification status", () => {
  const renderBookingTable = customerSection(ownerJs, "function renderBookingTable()", "async function updateStatus");
  assert.doesNotMatch(renderBookingTable, /renderSlipVerifyStatus/);
  assert.doesNotMatch(renderBookingTable, /slipVerifyHtml/);
});

test("owner monthly sales counts paid bookings by check-in and excludes cancellations", () => {
  const source = customerSection(ownerJs, "function isCancelledBooking", "function renderSalesOverview");
  const sum = vm.runInNewContext(source + "\ngetMonthlySales", {});
  const booking = { checkIn: "2026-12-08", paymentStatus: "ชำระแล้ว", grandTotal: 1200.25 };
  const totals = Array.from(sum([
    booking,
    { ...booking, checkIn: "2026-01-03", grandTotal: 800 },
    { ...booking, status: "ยกเลิก" },
    { ...booking, paymentStatus: "รอตรวจสอบสลิป" },
    { ...booking, checkIn: "2025-12-08" }
  ], 2026));
  assert.equal(totals.length, 12);
  assert.equal(totals[0], 80000);
  assert.equal(totals[11], 120025);
  assert.equal(totals.reduce((total, month) => total + month, 0), 200025);
});

function customerSection(source, start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);
  assert.notEqual(startIndex, -1);
  assert.notEqual(endIndex, -1);
  return source.slice(startIndex, endIndex);
}
