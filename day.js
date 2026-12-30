// Browse a month and day independently of the year. Use a leap year for the picker.
let chosenDay = null,
  factIndex = 0,
  selectedYear = null;
const suffixToday = () => chosenDay || today().slice(4);
const dayName = () =>
  fmt("2000" + suffixToday(), { day: "numeric", month: "long" });
const outline = (path) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
function setTitle() {
  $("browse").hidden = historyView !== 0;
  $("backToday").hidden = suffixToday() === today().slice(4);
  if (historyView) {
    $("pageTitle").textContent = ["", "Kuukausi", "Ennätykset", "Ennuste"][
      historyView
    ];
    return;
  }
  $("pageTitle").innerHTML =
    `<button id="chooseDate" aria-haspopup="dialog">${dayName()}${outline("M6 9l6 6 6-6")}</button>`;
  $("chooseDate").onclick = () => {
    $("pickMonth").value = Number(suffixToday().slice(1, 3));
    pickerGrid();
    $("calendar").showModal();
  };
}
function selectDay(s) {
  chosenDay = s === today().slice(4) ? null : s;
  factIndex = 0;
  selectedYear = null;
  $("calendar").close();
  setTitle();
  historyLoad();
}
function pickerGrid() {
  const m = +$("pickMonth").value;
  const days = new Date(Date.UTC(2000, m, 0)).getUTCDate();
  $("pickDays").replaceChildren();
  for (let i = 1; i <= days; i++) {
    const s = "-" + pad(m) + "-" + pad(i);
    const b = document.createElement("button");
    b.textContent = i;
    b.setAttribute("aria-pressed", suffixToday() === s);
    b.onclick = () => selectDay(s);
    $("pickDays").append(b);
  }
}
function setupDates() {
  $("pickMonth").innerHTML = $("month").innerHTML;
  $("pickMonth").onchange = pickerGrid;
  $("prev").onclick = () =>
    selectDay(offsetDay("2000" + suffixToday(), -1).slice(4));
  $("next").onclick = () =>
    selectDay(offsetDay("2000" + suffixToday(), 1).slice(4));
  $("backToday").onclick = $("resetDay").onclick = () =>
    selectDay(today().slice(4));
  $("cancelDay").onclick = () => $("calendar").close();
  $("calendar").onclick = (e) => {
    if (e.target === $("calendar")) $("calendar").close();
  };
  setTitle();
}
function factsFor(rows) {
  if (!rows.length) return [];
  const avg = meanValue(rows, "mean");
  const heat = (sign) => {
    const { value, dates } = extreme(rows, "mean", sign);
    const year = dates[0].slice(0, 4);
    const diff = Math.abs(value - avg);
    const word = sign < 0 ? "alempi" : "korkeampi";
    const description =
      diff < 0.05
        ? `Vuonna ${year} päivän keskilämpötila vastasi vertailuvuosien keskiarvoa.`
        : `Vuonna ${year} keskilämpötila oli <b>${num(diff)} astetta</b> tavallista ${word}.`;
    return {
      key: "mean",
      value,
      dates,
      description,
      label: sign < 0 ? "Kylmin päivä" : "Lämpimin päivä",
      diff,
    };
  };
  const cold = heat(-1),
    warm = heat(1);
  const { value, dates } = extreme(rows, "rain", 1);
  const wet = {
    key: "rain",
    value,
    dates,
    label: "Sateisin päivä",
    description:
      value > 0
        ? `Eniten satoi <b>vuonna ${dates[0].slice(0, 4)}</b>. Tämän päivän keskimääräinen sademäärä on ${mm(meanValue(rows, "rain"))}.`
        : "Yhtenäkään vertailuvuonna ei satanut tänä päivänä.",
  };
  const facts = cold.diff >= warm.diff ? [cold, wet, warm] : [warm, wet, cold];
  const dry = rows.filter((r) => r.rain === 0);
  facts.push({
    key: "rain",
    dates: dry.map((r) => r.day),
    label: "Sateettomat päivät",
    value: dry.length,
    count: rows.length,
    description: `Sademäärä oli nolla <b>${num((100 * dry.length) / rows.length, 0)} prosentissa</b> vertailuvuosista.`,
  });
  return facts;
}
function annualPlot(dates, byDay, fact) {
  const values = dates.map((t) => byDay.get(t)?.[fact.key]);
  const valid = values.filter(Number.isFinite);
  const isRain = fact.key === "rain";
  const fmtValue = (v) => (isRain ? mm(v) : celsius(v));
  const lo = Math.min(...valid, 0),
    hi = Math.max(...valid, 0);
  const size = (hi - lo) / 4;
  const step =
    [0.1, 0.2, 0.5, 1, 2, 2.5, 5, 10, 15, 20, 25, 50, 100].find(
      (v) => v >= size,
    ) || size;
  const min = Math.floor(lo / step) * step,
    max = Math.ceil(hi / step) * step || (!lo ? step : 0);
  const percent = (v) => (100 * (v - min)) / (max - min);
  const axis = [];
  for (let n = 0; n <= Math.round((max - min) / step); n++) {
    const tick = min + n * step;
    axis.push(
      `<div class="gridLine ${Math.abs(tick) < 0.001 ? "zero" : ""}" style="bottom:${percent(tick)}%"><span>${isRain ? num(tick) : temp(tick, 1)}</span></div>`,
    );
  }
  const markerCount = dates.length < 15 ? 3 : 4;
  const markers =
    dates.length >= 35
      ? [0, 10, 20, dates.length - 1]
      : Array.from({ length: markerCount }, (_, i) =>
          Math.round((i * (dates.length - 1)) / (markerCount - 1)),
        );
  const ticks = markers
    .map(
      (i) =>
        `<span style="left:${(100 * (i + 0.5)) / dates.length}%">${dates[i].slice(0, 4)}</span>`,
    )
    .join("");
  const bars = dates
    .map((t, i) => {
      const value = values[i];
      const absent = !Number.isFinite(value);
      const bottom = percent(Math.min(value || 0, 0));
      const height = (100 * Math.abs(value || 0)) / (max - min);
      return `<button data-index="${i}" aria-label="${t.slice(0, 4)}, ${absent ? "ei tietoa" : fmtValue(value)}" ${absent ? "disabled" : ""} class="${!isRain && value > 0 ? "warmBar" : ""}"><i style="bottom:${bottom}%;height:${height}%"></i></button>`;
    })
    .join("");
  $("annualChart").innerHTML =
    `<div class="plotFrame">${axis.join("")}<div class="bars">${bars}</div><div class="years">${ticks}</div></div>`;
  const group = $("annualChart").querySelector(".bars");
  function highlight(i) {
    const showFact = i === -1;
    selectedYear = showFact ? null : dates[i];
    const value = showFact ? fact.value : values[i];
    const unit =
      showFact && fact.count ? " / " + fact.count : isRain ? " mm" : " °C";
    const title = showFact ? fact.label : fullDate(dates[i]);
    const copy = showFact
      ? fact.description
      : `Keskilämpötila <b>${celsius(byDay.get(dates[i]).mean)}</b> ja sademäärä <b>${mm(byDay.get(dates[i]).rain)}</b>.`;
    $("factNumber").innerHTML = `${num(value, 2)}<span>${unit}</span>`;
    $("factText").innerHTML = copy;
    $("factLabel").textContent = title;
    $("factAction").setAttribute(
      "aria-label",
      showFact ? "Vaihda poimintaa" : "Takaisin poimintaan",
    );
    $("factAction").innerHTML = showFact
      ? "Vaihda" + outline("M9 5l7 7-7 7")
      : outline("M6 6l12 12M18 6 6 18");
    group
      .querySelectorAll("button")
      .forEach((b, k) =>
        b.setAttribute(
          "aria-pressed",
          showFact ? fact.dates.includes(dates[k]) : k === i,
        ),
      );
  }
  group.onclick = (e) => {
    const b = e.target.closest("button");
    if (b && !b.disabled) highlight(+b.dataset.index);
  };
  group.onpointermove = (e) => {
    if (e.buttons !== 1) return;
    const box = group.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) * dates.length) / box.width);
    if (Number.isFinite(values[i]) && selectedYear !== dates[i]) highlight(i);
  };
  group.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const step = e.key === "ArrowLeft" ? -1 : 1;
    let next = e.target;
    do {
      next = step === 1 ? next.nextElementSibling : next.previousElementSibling;
    } while (next?.disabled);
    if (next) {
      next.focus();
      highlight(+next.dataset.index);
    }
  };
  const active = dates.indexOf(selectedYear);
  highlight(Number.isFinite(values[active]) ? active : -1);
  const available = dates.filter((t) => byDay.has(t));
  $("chartCaption").textContent =
    (isRain ? "Sade (mm)" : "Keskilämpötila") +
    " · " +
    available[0].slice(0, 4) +
    "–" +
    available.at(-1).slice(0, 4);
}
function renderFacts(past, dates, byDay) {
  const facts = factsFor(past);
  if (!facts.length) {
    $("insight").textContent = "Vertailutietoja ei ole.";
    return;
  }
  function cycle() {
    const fact = facts[factIndex];
    $("factIcon").innerHTML =
      fact.key === "mean"
        ? outline(
            "M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0ZM12 9v9m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
          )
        : outline("M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z");
    $("insight").classList.toggle("warmFact", fact.label === "Lämpimin päivä");
    annualPlot(dates, byDay, fact);
  }
  $("factAction").onclick = () => {
    if (selectedYear === null) factIndex = (factIndex + 1) % facts.length;
    selectedYear = null;
    cycle();
  };
  cycle();
}
