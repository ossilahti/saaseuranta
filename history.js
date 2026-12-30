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
let showExtremes = false,
  historyView = 0,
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
function thisDayView(rows, now, snow) {
  const suffix = suffixToday();
  const winter = snowSeason(+suffix.slice(1, 3));
  const past = rows
    .filter((r) => r.day.endsWith(suffix) && r.day < now)
    .reverse();
  const dates = [];
  for (let y = +now.slice(0, 4); y >= 1990; y--) {
    const t = y + suffix;
    if (t < now && date(t).toISOString().startsWith(t)) dates.push(t);
  }
  const years = dates.slice().reverse();
  const todayRow =
    forecast?.daily.time[0] === now && now.endsWith(suffix)
      ? parseDaily(forecast.daily, 0)
      : null;
  const byDay = new Map(past.map((r) => [r.day, r]));
  const maxRain = Math.max(0, ...past.map((r) => r.rain));
  const row = (t, r, isToday = false) => {
    const depth = isToday ? null : rawDepth(snow, t);
    const last = winter
      ? `<td class="snowCell">${showExtremes ? (r ? temp(r.low, 1) + " / " + temp(r.high, 1) : "–") : depthLabel(depth)}</td>`
      : `<td>${r ? temp(r.low, 1) : "–"}</td><td>${r ? temp(r.high, 1) : "–"}</td>`;
    return `<tr class="${isToday ? "predicted" : ""}"><th scope="row">${t.slice(0, 4)}${isToday ? "<small>Ennuste</small>" : ""}</th><td class="amount"><span style="--pct:${maxRain && r ? Math.min(100, (r.rain / maxRain) * 100) : 0}%">${r ? mm(r.rain) : "–"}</span></td><td class="avg">${r ? temp(r.mean, 1) : "–"}</td>${last}</tr>`;
  };
  if (!winter && sortBy === "snow") sortBy = "year";
  const tableRows = () => {
    if (sortBy !== "year")
      dates.sort((a, b) => {
        const key = sortBy === "cold" ? "mean" : sortBy;
        const val = (t) =>
          key === "snow" ? rawDepth(snow, t) : byDay.get(t)?.[key];
        const x = val(a),
          y = val(b);
        if (x == null || y == null)
          return Number(y != null) - Number(x != null);
        return (sortBy === "cold" ? -1 : 1) * (y - x) || b.localeCompare(a);
      });
    else dates.sort().reverse();
    return (
      (todayRow ? row(now, todayRow, true) : "") +
      dates.map((t) => row(t, byDay.get(t))).join("")
    );
  };
  const stationNote = place
    ? "Lumi 1990–2004 Laukaan Äijälästä, vuodesta 2005 Jyväskylän lentoasemalta."
    : "Lumi Kauhavan lentokentältä.";
  const open = $("compare").querySelector(".moreRecords")?.open;
  $("compare").innerHTML = `<div class="dailyLayout">
   <div class="leftPane">
    <article id="insight">
      <div class="factHead"><span id="factIcon"></span><strong id="factLabel"></strong><button id="factAction" type="button"></button></div>
      <div id="factNumber"></div>
      <p id="factText"></p>
      <div id="annualChart"></div>
      <p id="chartCaption"></p>
    </article>
    <details class="moreRecords" ${open ? "open" : ""}>
      <summary>Päivän ennätykset<i class="chevron"></i></summary>
      <p class="note">${past.length} / ${dates.length} vertailuvuotta vuodesta 1990</p>
      ${past.length ? recordList(past, true) + recordList(past, true, true) : ""}
      ${winter ? snowRecords(snow, place, now, suffix) : ""}
    </details>
   </div>
   <div class="yearList">
    <div class="yearHeading"><h2>Vuosivertailu</h2><select id="sort" aria-label="Vuosien järjestys"><option value="year">Uusin ensin</option><option value="rain">Sateisin ensin</option><option value="mean">Lämpimin ensin</option><option value="cold">Kylmin ensin</option>${winter ? '<option value="snow">Eniten lunta</option>' : ""}</select></div>
    <div class="sheet"><table class="annual ${winter ? "withSnow" : ""}"><thead><tr><th>Vuosi</th><th>Sade</th><th>Keskilämpö</th>${winter ? '<th><select aria-label="Viimeinen sarake" id="column"><option value="depth">Lumi</option><option value="limits">Alin / ylin</option></select></th>' : "<th>Alin</th><th>Ylin</th>"}</tr></thead><tbody>${tableRows()}</tbody></table></div>
    <p class="note">${winter ? stationNote + " " : ""}Viiva tarkoittaa puuttuvaa tietoa.</p>
   </div>
  </div>`;
  renderFacts(past, years, byDay);
  if (winter) {
    $("column").value = showExtremes ? "limits" : "depth";
    $("column").onchange = () => {
      showExtremes = $("column").value === "limits";
      $("compare").querySelector("tbody").innerHTML = tableRows();
    };
  }
  $("sort").value = sortBy;
  $("sort").onchange = () => {
    sortBy = $("sort").value;
    $("compare").querySelector("tbody").innerHTML = tableRows();
  };
}
function allRecords(rows, snow, now) {
  const start = rows[0].day,
    end = rows.at(-1).day;
  $("compare").innerHTML =
    `<div class="recordLayout"><div><h2>Sade ja lämpötila</h2>
    <p class="note">${fullDate(start)} – ${fullDate(end)} · ${num(rows.length)} / ${num(dayCount(start, end))} päivää</p>
    ${recordList(rows, false)}
    <p class="note">Alueellisen sääaineiston ääriarvot. Nämä eivät ole virallisia sääasemaennätyksiä.</p></div><div>${snowRecords(snow, place, now)}</div></div>`;
}
function monthly(rows, monthLength, snow, start, now) {
  const winter = +start.slice(0, 4) >= 1990 && snowSeason(+start.slice(5, 7));
  const daily = new Map(rows.map((r) => [r.day, r]));
  const days = Array.from({ length: monthLength }, (_, i) =>
    offsetDay(start, i),
  ).filter((t) => t <= now);
  const union = days.map((day) => ({
    day,
    ...daily.get(day),
    snow: winter ? rawDepth(snow, day) : null,
  }));
  while (union.length && union.at(-1).rain == null && union.at(-1).snow == null)
    union.pop();
  if (!winter && graphField === "snow") graphField = "rain";
  if (!union.length) {
    $("past").textContent =
      "Kuukaudelta ei ole vielä tietoja. Valitse aiempi kuukausi.";
    return;
  }
  const sum = rows.reduce((n, r) => n + r.rain, 0);
  $("past").innerHTML =
    `<div class="pair"><div>Sademäärä<b>${rows.length ? mm(sum) : "–"}</b></div><div>Keskilämpötila<b>${celsius(meanValue(rows, "mean"))}</b></div></div>
    <p class="note">Sade ja lämpötila · ${rows.length} / ${monthLength} päivää</p>
    ${winter ? `<p class="note">Lumi · ${snowStations[snowId(place, +start.slice(0, 4))].name} · ${union.filter((r) => r.snow !== null).length} / ${monthLength} päivää</p>` : ""}
    <div class="switch" id="graphMode" role="group" aria-label="Kuvaajan tiedot"><button aria-pressed="${graphField === "rain"}">Sade</button><button aria-pressed="${graphField === "mean"}">Keskilämpö</button>${winter ? `<button aria-pressed="${graphField === "snow"}">Lumi</button>` : ""}</div>
    <div id="plot"></div>
    <select id="day" aria-label="Päivä">${union.map((r, i) => `<option value="${i}">${cap(fmt(r.day, { weekday: "long", day: "numeric", month: "numeric", year: "numeric" }))}</option>`).join("")}</select><div id="picked"></div>`;
  function pick(i) {
    const r = union[i];
    $("day").value = i;
    $("plot")
      .querySelectorAll("button")
      .forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    $("picked").innerHTML =
      detail("Sademäärä", mm(r.rain)) +
      detail("Keskilämpötila", celsius(r.mean)) +
      (winter ? detail("Lumensyvyys", depthLabel(r.snow)) : "") +
      detail("Alin / ylin", temp(r.low, 1) + " / " + temp(r.high, 1));
  }
  function plot() {
    const wet = graphField === "rain";
    const snowGraph = graphField === "snow";
    const values = union.map((r) => r[graphField]);
    const valid = values.filter(Number.isFinite);
    const min = snowGraph ? 0 : Math.min(0, ...valid),
      max = Math.max(0, ...valid);
    const pct = (v) => (100 * v) / (max - min || 1);
    const format = snowGraph ? depthLabel : wet ? mm : celsius;
    $("plot").innerHTML =
      `<div class="detail">Päivien vaihteluväli <strong>${valid.length ? format(Math.min(...valid)) + " – " + format(Math.max(...valid)) : "Ei tietoja"}</strong></div>
      <div class="graph" role="group" aria-label="${snowGraph ? "Lumensyvyys" : wet ? "Sademäärä" : "Keskilämpötila"}"><div class="zero" style="bottom:${pct(-min)}%"></div>${values
        .map((v, i) => {
          const h = snowGraph ? Math.max(0, v) : v;
          return `<button aria-label="${dayLabel(union[i].day)} ${format(v)}">${Number.isFinite(v) ? `<i class="${wet || snowGraph ? "" : v > 0 ? "positive" : "negative"}" style="bottom:${pct(Math.min(0, h) - min)}%;height:${pct(Math.abs(h))}%"></i>` : '<span class="missing">–</span>'}</button>`;
        })
        .join("")}</div>
      <div class="dates" aria-hidden="true">${union.map((r, i) => `<span>${!i || i === union.length - 1 || (i % 5 === 0 && union.length - i > 3) ? +r.day.slice(-2) : ""}</span>`).join("")}</div>`;
    const chart = $("plot").querySelector(".graph");
    chart
      .querySelectorAll("button")
      .forEach((b, i) => (b.onclick = () => pick(i)));
    chart.onpointermove = (e) => {
      if (e.buttons !== 1) return;
      const box = chart.getBoundingClientRect();
      const i = Math.floor(((e.clientX - box.left) * union.length) / box.width);
      if (union[i] && i !== +$("day").value) pick(i);
    };
    pick(+$("day").value);
  }
  const available = union
    .map((r) => Number.isFinite(r[graphField]))
    .lastIndexOf(true);
  $("day").value = available === -1 ? union.length - 1 : available;
  $("day").onchange = () => pick(+$("day").value);
  buttons("graphMode", (i) => {
    graphField = ["rain", "mean", "snow"][i];
    plot();
  });
  plot();
}
async function historyLoad() {
  const req = ++archiveRequest,
    area = place,
    now = today();
  $("stationInfo").textContent = area
    ? "Lankamaan vertailuasema on vuosina 1990–2004 Laukaa Äijälä Hyyppäänmäki (noin 15 km) ja vuodesta 2005 Jyväskylä lentoasema (noin 26 km). Asemien talviolosuhteet voivat poiketa toisistaan."
    : "Karjanlahden vertailuasema on Kauhava lentokenttä (noin 6 km).";
  if (historyView === 3) {
    const snow = await snowSeries(area, now);
    if (req === archiveRequest) {
      snowBanner(snow, area, now);
      snowSource(area, now);
    }
    return;
  }
  const monthView = historyView === 1;
  const target = monthView ? $("past") : $("compare");
  const key = [
    area,
    now,
    historyView,
    historyView === 0 ? suffixToday() : "",
  ].join("/");
  if (target.dataset.key !== key || monthView) {
    target.dataset.key = key;
    $("sourceLinks").replaceChildren();
    $("snowIssue").textContent = "";
    target.replaceChildren();
  }
  if (!target.children.length) target.textContent = "Haetaan historiaa…";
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
    const snowTask = snowSeries(area, now).then((data) => {
      if (req === archiveRequest) {
        snowBanner(data, area, now);
        snowSource(area, now);
      }
      return data;
    });
    // Most comparisons can be read from the bundled years before any live request finishes.
    if (historyView === 0 && !$("insight")) {
      Promise.all([snapshot(area), snowFile(area)])
        .then(([base, years]) => {
          if (req === archiveRequest && !target.children.length)
            thisDayView(base.rows, now, { years });
        })
        .catch(() => {});
    }
    const [data, snow] = await Promise.all([
      old ? fetchPeriod(area, start, end) : series(area, now),
      snowTask,
    ]);
    if (req !== archiveRequest) return;
    $("snowIssue").textContent =
      snow.failed &&
      !old &&
      (!monthView || (snowSeason(month) && !snow.years[year]))
        ? "Kaikkia lumitietoja ei saatu. Päivitä sivu ja yritä uudelleen."
        : "";
    const { rows } = data;
    $("archiveInfo").textContent =
      places[area].name + " · Sade ja lämpötila ovat alueellisia arvioita.";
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
        snow,
        start,
        now,
      );
    else if (historyView === 0) thisDayView(rows, now, snow);
    else allRecords(rows, snow, now);
    if (data.failed && (!monthView || year >= 2026)) {
      const message = document.createElement("p");
      message.className = "note";
      message.textContent =
        "Vuodesta 2026 alkavien tietojen haku epäonnistui. ";
      const retry = document.createElement("button");
      retry.textContent = "Yritä uudelleen";
      retry.onclick = historyLoad;
      message.append(retry);
      target.prepend(message);
    }
  } catch (e) {
    if (req !== archiveRequest) return;
    $("sourceLinks").replaceChildren();
    target.innerHTML =
      "Historiaa ei saatu tarkistettua.<button>Yritä uudelleen</button>";
    target.querySelector("button").onclick = historyLoad;
  }
}
