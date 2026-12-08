const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("the owner logo points to its own rooms before shared scripts load", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "owner.html"), "utf8");
  const anchor = html.match(/<a\b[^>]*\bid="ownerBookingLogo"[^>]*>/);
  assert.ok(anchor);
  assert.doesNotMatch(anchor[0], /\bhref=/);
  const init = html.match(/<script id="ownerBookingLogoInit">([\s\S]*?)<\/script>/);
  assert.ok(init);
  assert.ok(init.index < html.indexOf('<script src="api.js'));

  for (const [search, slug] of [["?homestay=wadee-la-hill", "wadee-la-hill"], ["?h=wiwahrin", "wiwahrin"]]) {
    const logo = {};
    vm.runInNewContext(init[1], {
      URLSearchParams,
      window: { location: { search } },
      document: { getElementById: id => id === "ownerBookingLogo" ? logo : null }
    });
    assert.equal(logo.href, `homestay_booking.html?homestay=${slug}#rooms`);
  }
});
