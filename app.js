const $ = (id) => document.getElementById(id);
const places = [
  {
    name: "Karjanlahti",
    city: "Kauhava",
    latitude: 63.1509,
    longitude: 23.15083,
  },
  { name: "Lankamaa", city: "Laukaa", latitude: 62.42364, longitude: 26.1855 },
];
let place = 0,
  step = 1,
  forecast,
  generation = 0,
  archiveRequest = 0;
const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Helsinki" });
const date = (s) => new Date(s + "T12:00:00Z");
const fmt = (s, opt) =>
  date(s).toLocaleDateString("fi-FI", { ...opt, timeZone: "Europe/Helsinki" });
const dayLabel = (s) => fmt(s, { day: "numeric", month: "numeric" });
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const num = (n, d = 1) =>
  n == null ? "–" : n.toLocaleString("fi-FI", { maximumFractionDigits: d });
const temp = (n, d = 0) =>
  n == null ? "–" : num(Math.abs(n) < 0.5 * 10 ** -d ? 0 : n, d) + "°";
const clock = (s) => s.slice(11, 16).replace(":", ".");
const rain = (v) =>
  `<span class="rain"><svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 0C4 4 0 7 0 10a6 6 0 0 0 12 0C12 7 8 4 6 0"/></svg>${v}</span>`;
const labels = {
  0: "Selkeää",
  1: "Enimmäkseen selkeää",
  2: "Puolipilvistä",
  3: "Pilvistä",
  45: "Sumua",
  48: "Jäätävää sumua",
  51: "Heikkoa tihkua",
  53: "Tihkusadetta",
  55: "Voimakasta tihkua",
  56: "Jäätävää tihkua",
  57: "Jäätävää tihkua",
  61: "Heikkoa sadetta",
  63: "Vesisadetta",
  65: "Rankkasadetta",
  66: "Jäätävää sadetta",
  67: "Jäätävää sadetta",
  71: "Heikkoa lumisadetta",
  73: "Lumisadetta",
  75: "Sakeaa lumisadetta",
  77: "Lumijyväsiä",
  80: "Sadekuuroja",
  81: "Sadekuuroja",
  82: "Voimakkaita sadekuuroja",
  85: "Lumikuuroja",
  86: "Voimakkaita lumikuuroja",
  95: "Ukkosta",
  96: "Ukkosta ja rakeita",
  99: "Ukkosta ja rakeita",
};
function icon(code, day = 1) {
  const sun = day
    ? `<circle r="11" fill="#ffbe30"/><path stroke="#ffb628" stroke-width="2.8" stroke-linecap="round" d="M0-15v-4M0 15v4M15 0h4M-15 0h-4M11 11l3 3M-11-11l-3-3M11-11l3-3M-11 11l-3 3"/>`
    : '<path fill="#fcb94e" d="M5-16A17 17 0 1 0 16 6Q-3 7 5-16"/>';
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const wet = code >= 51;
  const cloud = (color, x, y, scale) =>
    `<path transform="translate(${x} ${y}) scale(${scale})" fill="${color}" d="M10 26a9 9 0 0 1-1-18 12 12 0 0 1 23 3 7.5 7.5 0 0 1 0 15Z"/>`;
  let drawing =
    code <= 2
      ? `<g transform="translate(${code ? "17 16" : "24 23"}) scale(${code ? 0.78 : 1})">${sun}</g>`
      : cloud("#91afd1", 2, 5, 0.86);
  if (code)
    drawing += cloud(
      code <= 2 ? "#d8e6f4" : "#c3d6e9",
      code <= 2 ? 9 : 5,
      code <= 2 ? 14 : 9,
      0.95,
    );
  if (code >= 95)
    drawing += '<path fill="#ffb228" d="M23 27h9l-7 9h5L16 48l5-11h-5z"/>';
  else if (wet)
    drawing += snow
      ? '<g fill="#4a93da"><circle cx="14" cy="38" r="2.5"/><circle cx="24" cy="42" r="2.5"/><circle cx="34" cy="38" r="2.5"/></g>'
      : '<path stroke="#2586e8" stroke-linecap="round" stroke-width="3.3" d="M16 37l-2 5m12-5-3 8m13-8-2 5"/>';
  else if (code >= 45)
    drawing +=
      '<path stroke="#83a6ca" stroke-linecap="round" stroke-width="3" d="M9 37h30m-25 5h20"/>';
  return `<svg role="img" aria-label="${labels[code] || "Säätila puuttuu"}" class="weather" viewBox="0 0 48 48"><title>${labels[code] || ""}</title>${drawing}</svg>`;
}
const common = () => ({
  latitude: places[place].latitude,
  longitude: places[place].longitude,
  timezone: "Europe/Helsinki",
});
async function get(url, params) {
  const r = await fetch(
    url + "?" + new URLSearchParams({ ...common(), ...params }),
    { signal: AbortSignal.timeout(16000) },
  );
  if (!r.ok) throw Error(r.status);
  return r.json();
}
function render() {
  const { current: c, daily: d } = forecast;
  const paths = [
    "M3 8h11a3 3 0 1 0-3-3M2 12h17a3 3 0 1 1-3 3M4 16h6a3 3 0 1 1-3 3",
    "M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12ZM9 14q0 3 3 3",
    "M2 17h20M4 21h16M6 17a6 6 0 0 1 12 0M12 8V2m-3 3 3-3 3 3M3 9l2 2m16-2-2 2",
    "M2 17h20M4 21h16M6 17a6 6 0 0 1 12 0M12 8V2m-3 3 3 3 3-3M3 9l2 2m16-2-2 2",
  ];
  $("stamp").innerHTML =
    places[place].city +
    " <span>· " +
    fmt(d.time[0], { weekday: "short" }) +
    " " +
    dayLabel(d.time[0]) +
    " klo " +
    clock(c.time) +
    "</span>";
  $("nowLabel").innerHTML =
    icon(c.weather_code, c.is_day) + temp(c.temperature_2m, 1);
  $("current").innerHTML =
    `<div class="reading"><strong>${temp(c.temperature_2m, 1)}</strong>${icon(c.weather_code, c.is_day)}</div><b>${labels[c.weather_code] || ""}</b>`;
  $("dayTotals").innerHTML =
    `<div><small>Sade-ennuste</small><strong>${mm(d.precipitation_sum[0])}</strong></div><div><small>Keskilämpö tänään</small><strong>${celsius(d.temperature_2m_mean[0])}</strong></div>`;
  $("moreToday").innerHTML =
    detail("Tuntuu kuin", celsius(c.apparent_temperature)) +
    detail(
      "Alin / ylin",
      temp(d.temperature_2m_min[0], 1) +
        " / " +
        temp(d.temperature_2m_max[0], 1),
    );
  $("metrics").innerHTML = [
    ["Tuuli", num(c.wind_speed_10m) + " m/s"],
    ["Kosteus", num(c.relative_humidity_2m) + " %"],
    ["Nousu", clock(d.sunrise[0])],
    ["Lasku", clock(d.sunset[0])],
  ]
    .map(
      ([label, v], i) =>
        `<div class="stat"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[i]}"/></svg><div><small>${label}</small><strong>${v}</strong></div></div>`,
    )
    .join("");
  const openDate = $("days").querySelector("details[open]")?.dataset.date;
  $("days").innerHTML = d.time
    .map((t, i) => {
      const l = d.temperature_2m_min[i],
        h = d.temperature_2m_max[i];
      return `<details data-date="${t}" ${openDate === t ? "open" : ""}><summary class="row"><span>${i ? cap(fmt(t, { weekday: "short" })) + " " + dayLabel(t) : "Tänään"}</span>${icon(d.weather_code[i])}<span class="amount">${mm(d.precipitation_sum[i])}</span><b>${temp(d.temperature_2m_mean[i], 1)}</b><span class="ends">${temp(l)} / ${temp(h)}</span><i class="chevron"></i></summary>${dayPanel(i)}</details>`;
    })
    .join("");

  hours();
}
function hours() {
  if (!forecast) return;
  const { current: c, hourly: h } = forecast;
  const start = h.time.findIndex((t) => t.slice(0, 13) === c.time.slice(0, 13));
  const risk = h.precipitation_probability.slice(start + 1, start + 13);
  // Open-Meteo reports probability for the hour ending at each timestamp.
  const wetHour = risk.findIndex((p) => p >= 50);
  let outlook = "";
  if (wetHour >= 0) {
    const t = h.time[start + wetHour];
    const when =
      wetHour === 0
        ? "Tällä tunnilla"
        : (t.slice(0, 10) === c.time.slice(0, 10) ? "Klo " : "Huomenna klo ") +
          t.slice(11, 13) +
          "–" +
          h.time[start + wetHour + 1].slice(11, 13);
    outlook = when + " sateen mahdollisuus " + risk[wetHour] + " %";
    if (wetHour === 0) {
      const drop = risk.findIndex((p) => Number.isFinite(p) && p < 50);
      if (drop > 0)
        outlook =
          "Sateen mahdollisuus nyt " +
          risk[0] +
          " %, klo " +
          h.time[start + drop].slice(11, 13) +
          " enää " +
          risk[drop] +
          " %";
    }
  } else if (risk.length === 12 && risk.every(Number.isFinite)) {
    const max = Math.max(...risk);
    outlook =
      max <= 10
        ? "Poutaa todennäköisesti seuraavat 12 tuntia"
        : "Sateen mahdollisuus enintään " +
          max +
          " % seuraavan 12 tunnin aikana";
  }
  $("outlook").textContent = outlook;
  const ids = Array.from(
    { length: 24 / step },
    (_, i) => Math.max(0, start) + step * i,
  );
  const values = ids.map((k, i) =>
    i ? h.temperature_2m[k] : c.temperature_2m,
  );
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const y = (v) => 32 - ((v - lo + 1) * 26) / (hi - lo + 2);
  const pts = values.map((v, i) => [100 * i + 50, y(v)]);
  let line = "M50 " + pts[0][1];
  pts
    .slice(1)
    .forEach(
      ([x, v], i) =>
        (line += ` C${x - 50} ${pts[i][1]} ${x - 50} ${v} ${x} ${v}`),
    );
  $("strip").innerHTML =
    '<div class="track">' +
    ids
      .map(
        (k, i) =>
          `<div class="hour" title="${dayLabel(h.time[k].slice(0, 10))}"><span>${i ? h.time[k].slice(11, 13) : "Nyt"}</span>${icon(i ? h.weather_code[k] : c.weather_code, i ? h.is_day[k] : c.is_day)}<b>${temp(values[i])}</b><span class="hourAmount">${mm(rainSum(h.precipitation, k, step))}</span>${rain(num(h.precipitation_probability[k + 1]) + " %")}</div>`,
      )
      .join("") +
    `<svg class="chart" viewBox="0 0 ${100 * ids.length} 40" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#6fb7ff" stop-opacity=".28"/><stop offset="1" stop-color="#88c4ff" stop-opacity="0"/></linearGradient></defs><path d="${line}V40H50Z" fill="url(#area)"/><path d="${line}" stroke="#348aed" stroke-width="2.5" fill="none"/>${pts.map(([x, v]) => `<circle cx="${x}" cy="${v}" r="3.7" fill="#fff" stroke="#2883ea" stroke-width="2"/>`).join("")}</svg></div>`;
  $("rangeNote").textContent =
    step === 3
      ? "Millimetrit kolmelta tunnilta, sadeprosentti ensimmäiseltä tunnilta."
      : "Millimetrit ja sadeprosentti alkavalle tunnille.";
  $("strip").scrollLeft = 0;
}
async function load(reset = false) {
  const id = ++generation;
  if (lastDay !== today()) {
    lastDay = today();
    if (!chosenDay) {
      factIndex = 0;
      selectedYear = null;
    }
    setTitle();
    historyLoad();
  }
  $("refresh").disabled = true;
  $("error").textContent = "";
  if (reset) {
    forecast = null;
    $("outlook").textContent = "";
    $("rangeNote").textContent = "";
    $("compare").replaceChildren();
    $("archiveInfo").textContent = "";
    $("sourceLinks").replaceChildren();
    $("past").replaceChildren();
    $("stamp").textContent = places[place].city;
    $("placeName").textContent = places[place].name;
    $("nowLabel").textContent = "Sää nyt";
    $("current").textContent = "Haetaan säätä…";
    for (const k of [
      "days",
      "metrics",
      "strip",
      "dayTotals",
      "snowNow",
      "moreToday",
      "snowIssue",
      "snowLinks",
    ])
      $(k).replaceChildren();

    historyLoad();
  }
  try {
    const data = await get("https://api.open-meteo.com/v1/forecast", {
      current:
        "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,is_day",
      hourly:
        "temperature_2m,weather_code,precipitation_probability,is_day,wind_speed_10m,precipitation",
      daily:
        "weather_code,temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset,wind_speed_10m_max,wind_gusts_10m_max,daylight_duration",
      wind_speed_unit: "ms",
      // Include the next midnight to complete the last 21–24 precipitation interval.
      forecast_days: 11,
    });
    if (id !== generation) return;
    if (!data.current || data.daily?.time.length < 10 || !data.hourly)
      throw Error();
    for (const field of Object.keys(data.daily))
      data.daily[field] = data.daily[field].slice(0, 10);
    forecast = data;
    render();
    if (historyView === 0) historyLoad();
    else if (historyView === 3 && !reset) historyLoad();
  } catch {
    if (id === generation && !forecast)
      $("current").textContent = "Säätiedot eivät ole saatavilla.";
    if (id === generation)
      $("error").textContent =
        (forecast ? "Näytetään aiempia tietoja. " : "") +
        "Sään haku epäonnistui. Yritä uudelleen päivityspainikkeella.";
  } finally {
    if (id === generation) $("refresh").disabled = false;
  }
}
let lastDay = today();
const [thisYear, thisMonth, thisDay] = today().split("-").map(Number);
const pad = (n) => String(n).padStart(2, "0");
for (let y = thisYear; y >= 1940; y--) $("year").add(new Option(y, y));
for (let m = 1; m <= 12; m++)
  $("month").add(
    new Option(cap(fmt("2000-" + pad(m) + "-01", { month: "long" })), m),
  );
$("month").value = thisMonth;
if (thisDay <= 5) {
  $("month").value = thisMonth === 1 ? 12 : thisMonth - 1;
  if (thisMonth === 1) $("year").value = thisYear - 1;
}
const detail = (label, value) =>
  `<div class="detail"><span>${label}</span><strong>${value}</strong></div>`;
$("year").onchange = $("month").onchange = historyLoad;
buttons("views", (i) => {
  historyView = i;
  $("history").hidden = i === 3;
  $("forecastPage").hidden = i !== 3;
  $("monthly").hidden = i !== 1;
  $("compare").hidden = i === 1;
  $("nowButton").hidden = i === 3;
  setTitle();
  historyLoad();
  window.scrollTo(0, 0);
});
$("nowButton").onclick = () => $("views").lastElementChild.click();
function buttons(group, action) {
  const list = $(group).querySelectorAll("button");
  list.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (b.getAttribute("aria-pressed") === "true") return;
        list.forEach((t) => t.setAttribute("aria-pressed", t === b));
        action(i);
      }),
  );
}
$("places").onchange = () => {
  place = +$("places").value;
  try {
    localStorage.setItem("saa-place", String(place));
  } catch {}
  factIndex = 0;
  selectedYear = null;
  load(true);
};
for (const b of document.querySelectorAll(".forecastToggles button")) {
  b.onclick = () => {
    const expand = b.getAttribute("aria-expanded") === "false";
    for (const t of document.querySelectorAll(".forecastToggles button")) {
      const show = t === b && expand;
      t.setAttribute("aria-expanded", show);
      $(t.getAttribute("aria-controls")).hidden = !show;
    }
  };
}
buttons("interval", (i) => {
  step = i ? 3 : 1;
  hours();
});
$("refresh").onclick = () => {
  invalidateRecent(place);
  snowYears.clear();
  load();
  historyLoad();
};
try {
  if (localStorage.getItem("saa-place") === "1") place = 1;
} catch {}
$("places").value = place;
setupDates();
load(true);
setInterval(() => {
  if (!document.hidden) load();
}, 900000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !$("refresh").disabled) load();
});

function dayPanel(i) {
  const { daily: d, hourly: h } = forecast;
  const mins = Math.round(d.daylight_duration[i] / 60);
  const hours = h.time.flatMap((time, k) => {
    if (!time.startsWith(d.time[i]) || Number(time.slice(11, 13)) % 3)
      return [];
    const amount = mm(rainSum(h.precipitation, k, 3));
    return [
      `<tr><th scope="row">${time.slice(11, 13)}</th><td>${icon(h.weather_code[k], h.is_day[k])}</td><td>${temp(h.temperature_2m[k])}</td><td>${amount}</td><td>${num(h.wind_speed_10m[k])} m/s</td></tr>`,
    ];
  });
  return `<div class="panel">
  <strong>${labels[d.weather_code[i]] || "Päivän sää"}</strong>
  ${detail("Sademäärä", mm(d.precipitation_sum[i]))}
  ${detail("Keskilämpötila", celsius(d.temperature_2m_mean[i]))}
  ${detail("Alin / ylin", temp(d.temperature_2m_min[i], 1) + " / " + temp(d.temperature_2m_max[i], 1))}
  ${detail("Tuuli enintään", num(d.wind_speed_10m_max[i]) + " m/s")}
  ${detail("Puuskissa", num(d.wind_gusts_10m_max[i]) + " m/s")}
  ${detail("Aurinko", clock(d.sunrise[i]) + "–" + clock(d.sunset[i]))}
  ${detail("Päivän pituus", Math.floor(mins / 60) + " h " + (mins % 60) + " min")}
  <table><thead><tr><th>Klo</th><th>Sää</th><th>°C</th><th>Sade 3 h</th><th>Tuuli</th></tr></thead><tbody>${hours.join("")}</tbody></table>
  <small>Sade yhteensä kellonajasta kolme tuntia eteenpäin.</small>
  </div>`;
}
function rainSum(values, k, step) {
  const hours = values.slice(k + 1, k + 1 + step);
  return hours.length === step && hours.every(Number.isFinite)
    ? hours.reduce((n, v) => n + v, 0)
    : null;
}
