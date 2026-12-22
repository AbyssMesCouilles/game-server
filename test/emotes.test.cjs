const { test } = require("node:test");
const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { join } = require("node:path");
const shop = require("../src/shop");
const prog = require("../src/progression");

test("les cinq emotes sont essayables, mais utilisables en partie seulement après achat", async () => {
  const { specialTracks } = await import("../public/js/specialTracks.js");
  const debut = new Set();
  const ids = specialTracks.map(e => e.id);
  assert.equal(new Set(ids).size, 5);
  for (const {id, label, rar} of specialTracks) {
    assert.equal(rar, "super");
    assert(existsSync(join(__dirname, "../public/audio/emotes", id + ".webm")));
    assert.equal(shop.BY_ID.get(id).rar, rar);
    assert.equal(prog.PROG.emotes.find(e => e.id === id)?.name, label);
    assert.equal(prog.canEmote({ unlocked: { emotes: [] } }, id), false);
  }
  const seen = new Set();
  for (let w = 0; w < 12; w++) {
    const time = Date.UTC(2026, 11, 17 + w * 7, 12);
    const items = shop.rotation(time).filter(i => i.weekly);
    assert.equal(new Set(items.map(it => it.id)).size, 3);
    for (const it of items.filter(i => ids.includes(i.id))) {
      assert.equal(it.debut, !seen.has(it.id));
      if (it.debut) debut.add(it.id);
      seen.add(it.id);
      const acc = { coins: 2500, unlocked: { emotes: [] } };
      assert.equal(shop.buy(acc, it.id, time), null);
      assert.equal(acc.coins, 0);
      assert(prog.canEmote(acc, it.id));
    }
  }
  assert.deepEqual(debut, new Set(ids));
});
