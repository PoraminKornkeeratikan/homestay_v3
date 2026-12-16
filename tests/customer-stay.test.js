const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require.resolve("../customer.js"), "utf8");
const api = fs.readFileSync(require.resolve("../api.js"), "utf8");

function picker() {
  const elements = {};
  const field = id => elements[id] ||= { value: "", setAttribute() {}, addEventListener() {} };
  const ctx = {
    document: {getElementById: field}, rooms: [{id: "a", active: true}], selectedRoomId: "a",
    bookings: [{roomId: "a", checkIn: "2099-01-03", checkOut: "2099-01-05"}],
    checkIn: field("start"), checkOut: field("end"), calendarDate: new Date(2098, 11, 1),
    calendarGrid: {}, calendarMonthText: {}, selectedNightsText: {},
    selectedCheckInText: {}, selectedCheckOutText: {}, showToast() {}, updateSummary() {}
  };
  vm.runInNewContext([
    api.match(/function dateDiffNights[^]*?\n}/)[0],
    source.match(/function isRoomOpenOnDate[^]*?\n}/)[0],
    source.slice(source.indexOf("function toDateKey"), source.indexOf("function getActiveAddonSettings"))
  ].join("\n"), ctx);
  return {ctx, elements};
}

test("calendar and night stepper agree across year boundary and stop at next arrival", () => {
  const {ctx, elements} = picker();
  ctx.selectCalendarDate("2098-12-31");
  assert.equal(ctx.checkOut.value, "2099-01-01");
  assert.equal(elements.nightMinus.disabled, true);
  elements.nightPlus.onclick();
  assert.equal(ctx.checkOut.value, "2099-01-02");
  ctx.selectCalendarDate("2099-01-03");
  assert.equal(ctx.selectedNightsText.textContent, "3 คืน");
  assert.equal(elements.nightPlus.disabled, true);
  ctx.selectCalendarDate("2099-01-05");
  assert.equal(ctx.checkOut.value, "2099-01-03");
  elements.nightMinus.onclick();
  assert.equal(ctx.selectedNightsText.textContent, "2 คืน");
  elements.pickArrival.onclick();
  ctx.selectCalendarDate("2099-01-05");
  assert.equal(ctx.checkOut.value, "2099-01-06");
});

test("reset clears dates and disables night controls", () => {
  const {ctx, elements} = picker();
  ctx.selectCalendarDate("2098-12-31");
  ctx.resetSelectedDates();
  assert.equal(elements.nightPlus.disabled, true);
  assert.equal(elements.nightMinus.disabled, true);
  assert.equal(elements.pickDeparture.disabled, true);
  assert.equal(ctx.selectedNightsText.textContent, "0 คืน");
});
