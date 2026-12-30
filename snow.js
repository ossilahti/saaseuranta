// FMI's daily snow parameter is the station snow depth in cm, not snowfall.
const snowStations = {
  101503: { name: "Kauhava lentokenttä", km: 6, from: 1990 },
  101558: { name: "Laukaa Äijälä Hyyppäänmäki", km: 15, from: 1990, to: 2004 },
  137208: { name: "Jyväskylä lentoasema", km: 26, from: 2005 },
};
const snowId = (area, year) =>
  area === 0 ? 101503 : year < 2005 ? 101558 : 137208;
const snowSeason = (m) => m >= 10 || m <= 5;
const snowArchives = new Map(),
  snowYears = new Map();
const validDepth = (v) => Number.isSafeInteger(v) && v >= -1;
const depthLabel = (v) =>
  !validDepth(v) ? "–" : v === -1 ? "Lumeton" : v + " cm";
const rawDepth = (data, s) => {
  const y = +s.slice(0, 4);
  return data?.years[y]?.cm[dayCount(y + "-01-01", s) - 1] ?? null;
};
function snowUrl(id, year, end) {
  const at = id === 101558 ? "bbox=26.01,62.53,26.02,62.54" : "fmisid=" + id;
  return (
    "https://opendata.fmi.fi/wfs?request=getFeature&storedquery_id=fmi::observations::weather::daily::multipointcoverage&" +
    at +
    "&starttime=" +
    year +
    "-01-01T00:00:00Z&endtime=" +
    end +
    "T23:59:00Z&parameters=snow"
  );
}
async function snowFile(area) {
  return cached(snowArchives, area, async () => {
    const r = await fetch(
      area ? "data/lankamaa-snow.json" : "data/karjanlahti-snow.json",
      { signal: AbortSignal.timeout(15000) },
    );
    if (!r.ok) throw Error();
    const archive = await r.json();
    if (archive.unit !== "cm" || archive.parameter !== "snow") throw Error();
    for (let y = 1990; y <= 2025; y++) {
      const record = archive.years[y];
      if (
        record.station !== snowId(area, y) ||
        record.cm.length !== dayCount(y + "-01-01", y + "-12-31") ||
        record.cm.some((v) => v !== null && !validDepth(v))
      )
        throw Error("Invalid snow archive");
    }
    return archive.years;
  });
}
async function fetchSnowYear(id, y, end) {
  const res = await fetch(snowUrl(id, y, end), {
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error("FMI");
  const doc = new DOMParser().parseFromString(
    await res.text(),
    "application/xml",
  );
  const nodes = (tag) => Array.from(doc.getElementsByTagNameNS("*", tag));
  const ids = nodes("identifier").filter((n) =>
    n.getAttribute("codeSpace")?.endsWith("/fmisid"),
  );
  const fields = nodes("field");
  if (
    ids.length !== 1 ||
    Number(ids[0].textContent) !== id ||
    fields.length !== 1 ||
    fields[0].getAttribute("name") !== "snow"
  )
    throw Error("Unexpected station or parameter");
  const positions = nodes("positions")[0].textContent.trim().split(/\s+/);
  const values = nodes("doubleOrNilReasonTupleList")[0]
    .textContent.trim()
    .split(/\s+/);
  if (positions.length !== 3 * values.length)
    throw Error("Misaligned snow data");
  const cm = Array(dayCount(y + "-01-01", end)).fill(null);
  let prev = -1;
  for (const [i, raw] of values.entries()) {
    const k =
      (Number(positions[3 * i + 2]) * 1000 - Date.UTC(y, 0, 1)) / 86400000;
    if (!Number.isInteger(k) || k <= prev || k >= cm.length)
      throw Error("Invalid observation date");
    prev = k;
    if (raw === "NaN") continue;
    if (!validDepth(Number(raw))) throw Error("Invalid snow depth");
    cm[k] = Number(raw);
  }
  return { station: id, cm };
}
async function snowSeries(area, now) {
  const archive = snowFile(area);
  const years = {};
  const failed = [];
  const year = +now.slice(0, 4);
  const id = snowId(area, year);
  const live = [];
  for (let y = 2026; y <= year; y++) {
    const end = y === year ? now : y + "-12-31";
    const key =
      id +
      ":" +
      end +
      (y === year ? ":" + Math.floor(Date.now() / 3600000) : "");
    live.push(
      cached(snowYears, key, () => fetchSnowYear(id, y, end))
        .then((result) => (years[y] = result))
        .catch(() => failed.push(y)),
    );
  }
  const base = await archive.catch(() => null);
  await Promise.all(live);
  return { years: { ...base, ...years }, failed: !base || failed.length > 0 };
}
function snowBanner(data, area, now) {
  const box = $("snowNow");
  box.replaceChildren();
  if (!snowSeason(+now.slice(5, 7))) return;
  const station = snowStations[snowId(area, +now.slice(0, 4))];
  for (let k = 0; k < 4; k++) {
    const s = offsetDay(now, -k);
    const v = rawDepth(data, s);
    if (v === null) continue;
    box.innerHTML = `<span>Lumensyvyys ${dayLabel(s)}<small>${station.name} · ${station.km} km</small></span><b>${depthLabel(v)}</b>`;
    break;
  }
}
function snowRecords(data, area, now, suffix = "") {
  const groups = new Map();
  for (const [y, { station, cm }] of Object.entries(data.years)) {
    if (!groups.has(station))
      groups.set(station, { peak: 0, dates: [], count: 0 });
    const group = groups.get(station);
    cm.forEach((v, i) => {
      if (v === null) return;
      const s = offsetDay(y + "-01-01", i);
      if (s >= now || !s.endsWith(suffix)) return;
      group.count++;
      if (v > group.peak) {
        group.peak = v;
        group.dates = [];
      }
      if (v > 0 && v === group.peak) group.dates.push(s);
      group.end = s;
    });
  }
  if (!Array.from(groups.values()).some((g) => g.dates.length)) return "";
  return (
    "<h3>Syvin lumihanki</h3>" +
    Array.from(groups, ([id, g]) => {
      if (!g.dates.length) return "";
      const st = snowStations[id];
      const start = st.from + "-01-01";
      const end = st.to ? st.to + "-12-31" : g.end;
      return `<div class="snowRecord"><strong>${st.name} · ${st.km} km</strong>${detail(g.dates.map(fullDate).join(" ja "), depthLabel(g.peak))}<small>${suffix ? g.count + " havaintovuotta" : fullDate(start) + " – " + fullDate(end) + "<br>" + num(g.count) + " / " + num(dayCount(start, end)) + " havaintopäivää"}</small></div>`;
    }).join("") +
    '<p class="note">Ilmatieteen laitoksen asemahavaintojen suurimmat arvot valituilla jaksoilla. Puuttuvat päivät eivät ole mukana.</p>'
  );
}
function snowSource(area, now) {
  const source = $("snowLinks");
  const year = +now.slice(0, 4);
  source.innerHTML = `<label>Tarkista lumihavainnot <select aria-label="Lumihavaintojen vuosi">${Array.from({ length: year - 1989 }, (_, i) => `<option>${year - i}</option>`).join("")}</select></label><a target="_blank" rel="noopener"></a>`;
  const select = source.querySelector("select"),
    link = source.querySelector("a");
  select.onchange = () => {
    const y = +select.value,
      id = snowId(area, y);
    link.href = snowUrl(id, y, y === year ? now : y + "-12-31");
    link.textContent = snowStations[id].name + " · " + y + " (XML)";
  };
  select.onchange();
}
