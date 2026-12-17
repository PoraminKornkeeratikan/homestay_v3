const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require.resolve("../api.js"), "utf8");
const code = ["mergeRoomPhotos", "normalizeGalleryImages", "roomRowFromObject", "roomObjectFromRow",
  "uploadRoomImagesToStorage"].map(name => {
  const start = source.indexOf("function " + name + "(");
  return (name === "uploadRoomImagesToStorage" ? "async " : "") + source.slice(start, source.indexOf("\n}", start) + 2);
}).join("\n");
const api = { safeStorageName: String, uploadPublicAsset: async upload => upload.fileName };
vm.runInNewContext(source.match(/const ROOM_PHOTO_LIMIT = \d+;/)[0] + code, api);

for (const n of [1, 5, 7, 10]) {
  test("room gallery round trip with " + n + " photos", async () => {
    const names = Array.from({length: n}, (_, i) => i + ".jpg");
    const galleryImageUploads = names.map(fileName => ({ fileName, base64: "YQ==", mimeType: "image/jpeg" }));
    const urls = await api.uploadRoomImagesToStorage({galleryImageUploads}, "home", "room");
    const row = api.roomRowFromObject(api.mergeRoomPhotos({}, urls));
    assert.deepEqual(Array.from(api.normalizeGalleryImages(api.roomObjectFromRow(row))), names);
  });
}

test("append preserves cover and rejects overflow", () => {
  const room = { galleryImages: ["a","b","c","d","e"], appendPhotos: true };
  const seven = api.mergeRoomPhotos(room, ["f","g"]);
  assert.equal(seven.image, "a");
  assert.equal(seven.galleryImages.length, 7);
  const ten = api.mergeRoomPhotos({...seven, appendPhotos: true}, ["h","i","j"]);
  assert.throws(() => api.mergeRoomPhotos({...ten, appendPhotos: true}, ["k"]), /10/);
  const changed = api.mergeRoomPhotos({galleryImages: ten.galleryImages.slice(1)}, ["new"]);
  assert.equal(changed.image, "new");
  assert.equal(changed.galleryImages[9], "j");
});
