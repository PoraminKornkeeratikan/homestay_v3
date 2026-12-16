const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const ownerSource = fs.readFileSync(path.join(__dirname, "..", "owner.js"), "utf8");

function getPendingUploadCheck(roomTable) {
  const match = ownerSource.match(/function hasPendingRoomImageUploads\(\)\s*\{[\s\S]*?\n\}/);
  assert.ok(match, "pending-upload check should exist");
  return vm.runInNewContext(`(${match[0]})`, { roomTable });
}

test("dashboard refresh preserves a selected room image", () => {
  const roomTable = {
    querySelectorAll: () => [{ files: [{ name: "room.jpg" }] }]
  };
  const loadDashboard = ownerSource.match(/async function loadDashboard[\s\S]*?(?=\nasync function syncOwnerPlanOnPageLoad)/);

  assert.ok(loadDashboard);
  assert.match(loadDashboard[0], /if \(!hasPendingRoomImageUploads\(\)\) renderRoomTable\(\);/);
  assert.equal(getPendingUploadCheck(roomTable)(), true);
});

test("dashboard refresh can redraw rooms when no image is selected", () => {
  const roomTable = {
    querySelectorAll: () => [{ files: [] }, { files: [] }]
  };

  assert.equal(getPendingUploadCheck(roomTable)(), false);
});
