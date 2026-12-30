const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");
// Use the browser's actual fact calculations with both bundled archives.
const root = require("node:path").resolve(__dirname, "..");
const ctx = vm.createContext({
  num: (n, d = 1) => n.toLocaleString("fi-FI", { maximumFractionDigits: d }),
});
for (const f of ["day.js", "history.js"])
  vm.runInContext(readFileSync(root + "/" + f, "utf8"), ctx);
for (const name of ["karjanlahti", "lankamaa"]) {
  const d = JSON.parse(readFileSync(root + "/data/" + name + ".json")).daily,
    days = {};
  for (const [index, day] of d.time.entries()) {
    const data = {
      day,
      mean: d.temperature_2m_mean[index],
      rain: d.precipitation_sum[index],
    };
    (days[day.slice(4)] ??= []).unshift(data);
  }
  assert.equal(Object.keys(days).length, 366);
  let ties = 0;
  for (const [suffix, rows] of Object.entries(days)) {
    assert.equal(rows.length, suffix === "-02-29" ? 9 : 36);
    const [a, r, b, dry] = ctx.factsFor(rows);
    const means = rows.map((e) => e.mean),
      rain = rows.map((e) => e.rain);
    const max = Math.max(...means),
      min = Math.min(...means);
    const avg = means.reduce((s, n) => s + n, 0) / means.length;
    assert.deepEqual(
      [a.value, b.value].sort((a, b) => a - b),
      [min, max],
    );
    assert(Math.abs(a.value - avg) >= Math.abs(b.value - avg));
    assert.equal(r.value, Math.max(...rain));
    assert.equal(dry.value, rain.filter((n) => n === 0).length);
    assert.equal(dry.count, rain.length);
    for (const f of [a, r, b, dry]) {
      assert.deepEqual(
        Array.from(f.dates),
        rows
          .filter((x) => x[f.key] === (f === dry ? 0 : f.value))
          .map((x) => x.day),
      );
      if (f !== dry && f.dates.length > 1) ties++;
      assert(!/NaN|undefined|Infinity/.test(f.description));
    }
  }
  console.log(name, "1464 facts, tied records", ties);
}
