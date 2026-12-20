const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("content.js", "utf8");
const init = "  enhanceExchange();";
assert.ok(source.includes(init), "extension initialization marker exists");
const context = {};
vm.runInNewContext(source.replace(init,
  "  globalThis.helpers = { normalizeId, normalizeChecklistType, checklistKey, selectionKey, getRating, displayRating, selected, buildMessage };"
), context);
const h = context.helpers;

test("card IDs and types are normalized", () => {
  assert.equal(h.normalizeId(" avg-bw-008 "), "AVG-BW-008");
  assert.equal(h.normalizeChecklistType(" Gold   foil "), "Gold foil");
  assert.equal(h.normalizeChecklistType("-"), "");
});
test("different types have distinct keys", () => {
  assert.notEqual(h.checklistKey("55", "Gold foil"), h.checklistKey("55", "Foil"));
  assert.notEqual(h.selectionKey("collection", "55", ""), h.selectionKey("collection", "55", "Gold foil"));
});
test("ratings use typed keys when present", () => {
  const ratings = new Map([[h.checklistKey("55", "Gold foil"), { value: "4.53" }]]);
  assert.equal(h.getRating(ratings, "55", "Gold foil").value, "4.53");
});
test("message includes card type and excludes rating", () => {
  h.selected.fromMe.set("one", { collection: "test", collectionName: "PANINI", id: "55", cardType: "Gold foil", rating: "4.53" });
  h.selected.fromMe.set("two", { collection: "test", collectionName: "PANINI", id: "79", cardType: "" });
  const message = h.buildMessage();
  assert.match(message, /PANINI:\n- 79\n- Gold foil: 55/);
  assert.doesNotMatch(message, /4\.53/);
  assert.match(message, /https:\/\/github\.com\/das1204\/LS-PRO-exchanger/);
  h.selected.fromMe.clear();
});
test("manifest has valid version and referenced files", () => {
  const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  for (const script of manifest.content_scripts) {
    for (const file of [...(script.js || []), ...(script.css || [])]) assert.ok(fs.existsSync(file), file);
  }
});

test("typed lookup uses exact matches and supports unique translated labels", () => {
  const ratings = new Map([
    ["55", { value: "1.20", cardType: "Foil" }],
    [h.checklistKey("55", "Foil"), { value: "1.20", cardType: "Foil" }],
    [h.checklistKey("55", "Gold foil"), { value: "4.53", cardType: "Gold foil" }]
  ]);
  assert.equal(h.getRating(ratings, "55", "Gold foil").value, "4.53");
  assert.equal(h.getRating(ratings, "55", "Metal").value, "1.20");
  ratings.delete("55");
  assert.equal(h.getRating(ratings, "55", "Metal"), undefined);
});