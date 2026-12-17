const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

for (const page of ["index.html", "homestay_booking.html"]) {
  test(`${page}: lock, summary and payment live in one pop-up; taken-room dialog has a way forward`, () => {
    const html = fs.readFileSync(path.join(root, page), "utf8");
    const modal = html.slice(html.indexOf('id="stayModal"'), html.indexOf('id="lineContactDialog"'));
    for (const id of ["stayRoomPhoto", "stayRows", "stayStatus", "stayPayment", "qrCodeImage", "transferSlip", "staySubmit"]) {
      assert.ok(modal.includes(`id="${id}"`), `${id} must be inside the pop-up`);
    }
    // summary comes first, QR/slip after it, send button last
    assert.ok(modal.indexOf("stayRows") < modal.indexOf("qrCodeImage"));
    assert.ok(modal.indexOf("qrCodeImage") < modal.indexOf('id="staySubmit"'));
    const form = html.slice(html.indexOf('id="bookingForm"'), html.indexOf("</form>", html.indexOf('id="bookingForm"')));
    assert.ok(!form.includes("qrCodeImage") && !form.includes("bankAccountNumberText"), "no payment info inside the form");
    assert.match(html, /<dialog id="roomTakenDialog"[^]*ห้องนี้มีคนจองไปแล้ว[^]*เลือกห้องใหม่/);
  });
}
