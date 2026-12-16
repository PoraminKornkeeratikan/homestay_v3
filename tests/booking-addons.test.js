const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const api = {};
for (const [file, functions] of [
  ["api.js", ["normalizeBookingAddonItems", "bookingAddonUpdate"]],
  ["owner.js", ["getBookingAddonItems", "bookingAddonChoices"]]
]) {
  const source = fs.readFileSync(require.resolve("../" + file), "utf8");
  for (const name of functions) {
    const start = source.indexOf("function " + name + "(");
    vm.runInNewContext(source.slice(start, source.indexOf("\n}", start) + 2), api);
  }
}
const booking = {
  grandTotal: 4500, roomTotal: 3990, bookingFee: 20, addonTotal: 490,
  mookataQty: 1, mookataPrice: 490, status: "ยืนยันแล้ว"
};

test("existing price is retained, new services use current rates, hidden services stay unavailable", () => {
  const items = api.bookingAddonChoices(booking, [
    {id:"mookata", price:590, active:true},
    {id:"extra_bed", name:"Bed", price:300, active:true},
    {id:"hidden", price:10, active:false}
  ]);
  assert.equal(items.length, 2);
  items[1].qty = 2;
  const next = api.bookingAddonUpdate(booking, items);
  assert.equal(next.mookataPrice, 490);
  assert.equal(next.extraBedQty, 2);
  assert.equal(next.addonTotal, 1090);
  assert.equal(next.grandTotal, 5100);
  assert.equal(next.paymentStatus, undefined);
});

test("removing the last item keeps lodging and fee and clears legacy counts", () => {
  const items = api.getBookingAddonItems(booking);
  items[0].qty = 0;
  const next = api.bookingAddonUpdate(booking, items);
  assert.equal(next.grandTotal, 4010);
  assert.equal(next.addonTotal, 0);
  assert.equal(api.getBookingAddonItems(next).length, 0);
});

test("cancelled bookings and invalid quantities are rejected", () => {
  assert.throws(() => api.bookingAddonUpdate({...booking, status:"ยกเลิก"}, []));
  for (const qty of [-1, 1.5, NaN]) {
    assert.throws(() => api.bookingAddonUpdate(booking, [{price: 1, qty}]));
  }
});
