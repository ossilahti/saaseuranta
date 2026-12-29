// The bundled archive and live continuation use the same Open-Meteo variables.
const archiveUrl = "https://archive-api.open-meteo.com/v1/archive";
const fields = [
  "precipitation_sum",
  "temperature_2m_mean",
  "temperature_2m_min",
  "temperature_2m_max",
];
const snapshots = new Map(),
  recent = new Map();
let historyView = 0,
  sortBy = "year",
  graphField = "rain";
const mm = (n) => (Number.isFinite(n) ? num(n, 2) + " mm" : "–");
const celsius = (n) =>
  Number.isFinite(n) ? temp(n, 1).replace("°", " °C") : "–";
const fullDate = (s) =>
  fmt(s, { day: "numeric", month: "numeric", year: "numeric" });
const offsetDay = (s, n) =>
  new Date(date(s).valueOf() + n * 86400000).toISOString().slice(0, 10);
const dayCount = (a, b) => Math.round((date(b) - date(a)) / 86400000) + 1;
function parseDaily(d, i) {
  const [rain, mean, low, high] = fields.map((k) => d[k][i]);
  if (
    ![rain, mean, low, high].every(Number.isFinite) ||
    rain < 0 ||
    low > mean ||
    mean > high
  )
    return null;
  return { day: d.time[i], rain, mean, low, high };
}
function recordsFrom(data, start, end) {
  const d = data.daily;
  if (
    data.timezone !== "Europe/Helsinki" ||
    d.time.length !== dayCount(start, end) ||
    fields.some(
      (k, i) =>
        data.daily_units[k] !== (i ? "°C" : "mm") ||
        d[k].length !== d.time.length,
    )
  )
    throw Error("Invalid daily series");
  const rows = [];
  const origin = date(start).valueOf();
  d.time.forEach((s, i) => {
    if (s !== new Date(origin + i * 86400000).toISOString().slice(0, 10))
      throw Error("Invalid date");
    const row = parseDaily(d, i);
    if (row) rows.push(row);
  });
  return rows;
}
function cached(map, key, fetcher) {
  if (!map.has(key)) {
    const task = fetcher().catch((e) => {
      if (map.get(key) === task) map.delete(key);
      throw e;
    });
    map.set(key, task);
  }
  return map.get(key);
}
function snapshot(area) {
  return cached(snapshots, area, async () => {
    const file = area === 0 ? "data/karjanlahti.json" : "data/lankamaa.json";
    const reply = await fetch(file, { signal: AbortSignal.timeout(20000) });
    if (!reply.ok) throw Error();
    const data = await reply.json();
    const url = new URL(data.source);
    if (
      url.origin + url.pathname !== archiveUrl ||
      url.searchParams.get("models") !== "era5_seamless" ||
      +url.searchParams.get("latitude") !== places[area].latitude ||
      +url.searchParams.get("longitude") !== places[area].longitude
    )
      throw Error();
    const rows = recordsFrom(data, "1990-01-01", "2025-12-31");
    if (rows.length !== dayCount("1990-01-01", "2025-12-31")) throw Error();
    return { rows, source: url.href };
  });
}
function archiveQuery(area, start, end) {
  const { latitude, longitude } = places[area];
  return (
    archiveUrl +
    "?" +
    new URLSearchParams({
      latitude,
      longitude,
      timezone: "Europe/Helsinki",
      models: start < "1950" ? "era5" : "era5_seamless",
      daily: fields.join(","),
      start_date: start,
      end_date: end,
    })
  );
}
async function fetchPeriod(area, start, end) {
  const source = archiveQuery(area, start, end);
  const reply = await fetch(source, { signal: AbortSignal.timeout(20000) });
  if (!reply.ok) throw Error();
  return { rows: recordsFrom(await reply.json(), start, end), source };
}
function invalidateRecent(area) {
  recent.delete(area);
}
function continuation(area, now) {
  if (recent.get(area)?.day !== now) recent.delete(area);
  const task = cached(recent, area, () =>
    fetchPeriod(area, "2026-01-01", offsetDay(now, -1)),
  );
  task.day = now;
  return task;
}
async function series(area, now) {
  const [base, tail] = await Promise.all([
    snapshot(area),
    now > "2026-01-01" ? continuation(area, now).catch(() => null) : null,
  ]);
  return {
    rows: base.rows.concat(tail?.rows || []).filter((r) => r.day < now),
    base: base.source,
    tail: tail?.source,
    failed: now > "2026-01-01" && !tail,
  };
}
const meanValue = (rows, key) =>
  rows.reduce((n, r) => n + r[key], 0) / rows.length;
const recordDefs = [
  ["rain", "Sateisin vuorokausi", 1],
  ["mean", "Ylin keskilämpötila", 1],
  ["mean", "Alin keskilämpötila", -1],
  ["high", "Ylin lämpötila", 1],
  ["low", "Alin lämpötila", -1],
];
function extreme(rows, key, direction) {
  const value = rows.reduce(
    (best, row) => (direction * row[key] > direction * best ? row[key] : best),
    rows[0][key],
  );
  return {
    value,
    dates: rows.filter((r) => r[key] === value).map((r) => r.day),
  };
}
function recordList(rows, annual, limits = false) {
  return (
    '<div class="recordList">' +
    recordDefs
      .slice(limits ? 3 : 0, annual && !limits ? 3 : 5)
      .map(([key, title, sign]) => {
        const { value, dates } = extreme(rows, key, sign);
        const stamps = dates.map((t) => (annual ? t.slice(0, 4) : fullDate(t)));
        const entries =
          stamps.length <= 4
            ? stamps.join(", ")
            : `<details><summary>${stamps.length} tasatulosta</summary>${stamps.join(", ")}</details>`;
        return `<div class="record ${key === "rain" ? "wet" : sign > 0 ? "warm" : "cold"}"><div>${title}<div class="stamp">${entries}</div></div><b>${key === "rain" ? mm(value) : celsius(value)}</b></div>`;
      })
      .join("") +
    "</div>"
  );
}
function thisDayView(rows, now) {
  const past = rows.filter((r) => r.day.slice(4) === now.slice(4)).reverse();
  const dates = [];
  for (let y = +now.slice(0, 4) - 1; y >= 1990; y--) {
    const t = y + now.slice(4);
    if (date(t).toISOString().startsWith(t)) dates.push(t);
  }
  const todayRow =
    forecast?.daily.time[0] === now ? parseDaily(forecast.daily, 0) : null;
  const byDay = new Map(past.map((r) => [r.day, r]));
  const maxRain = Math.max(0, ...past.map((r) => r.rain));
  const row = (t, r, isToday = false) =>
    `<tr class="${isToday ? "predicted" : ""}"><th scope="row">${t.slice(0, 4)}${isToday ? "<small>Ennuste</small>" : ""}</th>${r ? `<td class="amount"><span style="--pct:${maxRain ? Math.min(100, (r.rain / maxRain) * 100) : 0}%">${num(r.rain, 2)}</span></td><td class="avg">${temp(r.mean, 1)}</td><td>${temp(r.low, 1)}</td><td>${temp(r.high, 1)}</td>` : '<td colspan="4">Tieto puuttuu</td>'}</tr>`;
  const tableRows = () => {
    if (sortBy !== "year")
      dates.sort((a, b) => {
        const x = byDay.get(a),
          y = byDay.get(b);
        if (!x || !y) return Number(!!y) - Number(!!x);
        const key = sortBy === "cold" ? "mean" : sortBy;
        return (
          (sortBy === "cold" ? -1 : 1) * (y[key] - x[key]) || b.localeCompare(a)
        );
      });
    else dates.sort().reverse();
    return (
      (todayRow ? row(now, todayRow, true) : "") +
      dates.map((t) => row(t, byDay.get(t))).join("")
    );
  };
  $("compare").innerHTML = `<h3>${dayLabel(now)} eri vuosina</h3>
    <p class="note">${past.length} / ${dates.length} aiempaa vuotta${todayRow ? " · Ennuste erikseen" : ""}</p>
    ${past.length ? recordList(past, true) + '<details class="moreRecords"><summary>Ylin ja alin lämpötila</summary>' + recordList(past, true, true) + "</details>" : ""}
    <label class="sorting">Järjestä<select id="sort"><option value="year">Uusin ensin</option><option value="rain">Sateisin ensin</option><option value="mean">Lämpimin ensin</option><option value="cold">Kylmin ensin</option></select></label>
    <table class="annual"><thead><tr><th>Vuosi</th><th>Sade<br>mm</th><th>Keski-<br>lämpö</th><th>Alin</th><th>Ylin</th></tr></thead>
    <tbody>${tableRows()}</tbody></table>`;
  $("sort").value = sortBy;
  $("sort").onchange = () => {
    sortBy = $("sort").value;
    $("compare").querySelector("tbody").innerHTML = tableRows();
  };
}
function allRecords(rows) {
  const start = rows[0].day,
    end = rows.at(-1).day;
  $("compare").innerHTML = `<h3>Ennätykset vuodesta 1990</h3>
    <p class="note">${fullDate(start)} – ${fullDate(end)}<br>${num(rows.length)} / ${num(dayCount(start, end))} vuorokautta</p>
    ${recordList(rows, false)}
    <p class="note">Alueellisen aineiston ääriarvot. Nämä eivät ole virallisia sääasemaennätyksiä.</p>`;
}
function monthly(rows, monthLength) {
  if (!rows.length) {
    $("past").textContent =
      "Kuukaudelta ei ole vielä tietoja. Valitse aiempi kuukausi.";
    return;
  }
  const sum = rows.reduce((n, r) => n + r.rain, 0);
  $("past").innerHTML =
    `<div class="pair"><div>Sademäärä<b>${mm(sum)}</b></div><div>Keskilämpötila<b>${celsius(meanValue(rows, "mean"))}</b></div></div>
    <p class="note">${rows.length === monthLength ? "Koko kuukausi" : "Osakuukausi"} · ${rows.length} / ${monthLength} päivää</p>
    <div class="switch" id="graphMode" role="group" aria-label="Kuvaajan tiedot"><button aria-pressed="${graphField === "rain"}">Sade</button><button aria-pressed="${graphField === "mean"}">Keskilämpötila</button></div>
    <div id="plot"></div>
    <select id="day" aria-label="Päivä">${rows.map((r, i) => `<option value="${i}">${cap(fmt(r.day, { weekday: "long", day: "numeric", month: "numeric", year: "numeric" }))}</option>`).join("")}</select><div id="picked"></div>`;
  function pick(i) {
    const r = rows[i];
    $("day").value = i;
    $("plot")
      .querySelectorAll("button")
      .forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    $("picked").innerHTML =
      detail("Sademäärä", mm(r.rain)) +
      detail("Keskilämpötila", celsius(r.mean)) +
      detail("Alin / ylin", temp(r.low, 1) + " / " + temp(r.high, 1));
  }
  function plot() {
    const wet = graphField === "rain";
    const values = rows.map((r) => r[graphField]);
    const min = Math.min(0, ...values),
      max = Math.max(0, ...values);
    const pct = (v) => (100 * v) / (max - min || 1);
    const format = wet ? mm : celsius;
    $("plot").innerHTML =
      `<div class="detail">Päivien vaihteluväli <strong>${format(Math.min(...values))} – ${format(Math.max(...values))}</strong></div>
      <div class="graph" role="group" aria-label="${wet ? "Sademäärä" : "Keskilämpötila"}"><div class="zero" style="bottom:${pct(-min)}%"></div>${values.map((v, i) => `<button aria-label="${dayLabel(rows[i].day)} ${format(v)}"><i class="${wet ? "" : v > 0 ? "positive" : "negative"}" style="bottom:${pct(Math.min(0, v) - min)}%;height:${pct(Math.abs(v))}%"></i></button>`).join("")}</div>
      <div class="dates" aria-hidden="true">${rows.map((r, i) => `<span>${!i || i === rows.length - 1 || (i % 5 === 0 && rows.length - i > 3) ? +r.day.slice(-2) : ""}</span>`).join("")}</div>`;
    const chart = $("plot").querySelector(".graph");
    chart
      .querySelectorAll("button")
      .forEach((b, i) => (b.onclick = () => pick(i)));
    chart.onpointermove = (e) => {
      if (e.buttons !== 1) return;
      const box = chart.getBoundingClientRect();
      const i = Math.floor(((e.clientX - box.left) * rows.length) / box.width);
      if (rows[i] && i !== +$("day").value) pick(i);
    };
    pick(+$("day").value);
  }
  $("day").value = rows.length - 1;
  $("day").onchange = () => pick(+$("day").value);
  buttons("graphMode", (i) => {
    graphField = i ? "mean" : "rain";
    plot();
  });
  plot();
}
async function historyLoad() {
  const req = ++archiveRequest,
    area = place,
    now = today();
  const monthView = historyView === 1;
  const target = monthView ? $("past") : $("compare");
  if (!target.children.length || monthView)
    target.textContent = "Haetaan historiaa…";
  if (+now.slice(0, 4) > +$("year").options[0].value)
    $("year").add(new Option(now.slice(0, 4), now.slice(0, 4)), 0);
  const year = +$("year").value;
  for (const opt of $("month").options)
    opt.disabled = year === +now.slice(0, 4) && +opt.value > +now.slice(5, 7);
  if ($("month").selectedOptions[0].disabled)
    $("month").value = +now.slice(5, 7);
  const month = +$("month").value;
  const start = year + "-" + pad(month) + "-01";
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  const old = monthView && year < 1990;
  try {
    const data = old
      ? await fetchPeriod(area, start, end)
      : await series(area, now);
    if (req !== archiveRequest) return;
    const { rows } = data;
    $("archiveInfo").textContent =
      places[area].name +
      " · Alueellinen sääarvio · " +
      (old && year < 1950 ? "ERA5" : "ERA5-Seamless");
    const link = (url, label) =>
      `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
    $("sourceLinks").innerHTML = old
      ? link(data.source, "Valitun kuukauden lähdetiedot")
      : link(data.base, "Lähdetiedot 1990–2025") +
        (data.tail ? link(data.tail, "Lähdetiedot vuodesta 2026") : "");
    if (monthView)
      monthly(
        rows.filter((r) => r.day >= start && r.day <= end),
        dayCount(start, end),
      );
    else if (historyView === 0) thisDayView(rows, now);
    else allRecords(rows);
    if (data.failed && (!monthView || year >= 2026)) {
      const message = document.createElement("p");
      message.className = "note";
      message.textContent =
        "Vuodesta 2026 alkavien tietojen haku epäonnistui. ";
      const retry = document.createElement("button");
      retry.textContent = "Yritä uudelleen";
      retry.onclick = historyLoad;
      message.append(retry);
      if (monthView) target.replaceChildren(message);
      else target.prepend(message);
    }
  } catch (e) {
    if (req !== archiveRequest) return;
    $("sourceLinks").replaceChildren();
    target.innerHTML =
      "Historiaa ei saatu tarkistettua.<button>Yritä uudelleen</button>";
    target.querySelector("button").onclick = historyLoad;
  }
}
