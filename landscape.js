// A lake panorama drawn to the aspect ratio of the forecast panel.
function panorama(el, night, winter) {
  const w = Math.round((300 * el.clientWidth) / el.clientHeight);
  if (!w) return;
  const compact = w < 650;
  let seed = 812;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pinetree = (x, y, h, color) =>
    `<use href="#pine" fill="${color}" transform="translate(${x} ${y}) scale(${h / 100})"/>`;
  const bank = compact ? 0.57 : 0.48;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 300" preserveAspectRatio="none">
  <defs>
  <linearGradient id="skyline" x2="0.16" y2="1"><stop stop-color="${night ? "#172e60" : "#96cefa"}"/><stop offset="1" stop-color="${night ? "#938fcd" : "#f0f8ff"}"/></linearGradient>
  <linearGradient id="lake" x2="0" y2="1"><stop stop-color="${night ? "#778ac1" : "#dfedf8"}"/><stop offset="1" stop-color="${night ? "#1e436f" : "#68acdb"}"/></linearGradient>
  <linearGradient id="mist"><stop stop-color="${night ? "#172f5b" : "#e1f3ff"}" stop-opacity=".85"/><stop offset="1" stop-color="${night ? "#243570" : "#effaff"}" stop-opacity="0"/></linearGradient>
  <path id="pine" d="M0-100l4 19-2-1 6 13-4-1 7 15-5-2 8 15-5-2 9 15-6-2 8 14-7-2 10 12-20-4L2 1h-4l-1-12-19 4 9-13-7 3 10-16-7 3 9-15-6 3 8-16-6 3 8-16-4 2 6-14-2 1z"/>
  <path id="cloud" d="M0 0q7-14 31-13 12-17 33-14C87-68 141-58 150-23q25-2 34 12 27-1 41 11z"/>
  </defs>
  <rect width="100%" height="250" fill="url(#skyline)"/>
  <g fill="#fff" opacity="${night ? 0.11 : 0.53}"><use href="#cloud" transform="translate(${w * 0.71} ${compact ? 130 : 96}) scale(.97 .72)"/><use href="#cloud" transform="translate(${w * 0.4} 67) scale(.52 .32)" opacity=".7"/><use href="#cloud" transform="translate(${w * 0.27} 174) scale(1.7 .64)"/></g>`;
  if (night) {
    for (let i = 0; i < w / 9; i++) {
      s += `<circle cx="${((i * 0.618) % 1) * w}" cy="${(i * 47) % 138}" r="${(i % 3) * 0.38 + 0.45}" fill="#fff" opacity="${0.28 + (i % 5) * 0.13}"/>`;
    }
    s += `<path fill="#fff5c3" d="M${w * (compact ? 0.81 : 0.74)} 55a18 18 0 1 0 17 26a19 19 0 0 1-17-26"/>`;
  }
  const horizon = compact ? 238 : 224;
  for (let i = 0; i < 3; i++) {
    const color = night
      ? ["#596da3", "#395688", "#254471"][i]
      : ["#a0c9df", "#77acc9", "#508bb0"][i];
    let line = "";
    for (let x = 0; x < w + 4; x += 3) {
      const f = x / w;
      const y =
        horizon -
        (3 - i) *
          (7 +
            (compact ? 10 : 17) * f +
            6 * Math.cos(10 * f + i * 2) +
            3 * Math.sin(20 * f + i));
      line += `L${x} ${y} `;
      if (i) s += pinetree(x, y + 3, 4 + rand() * i * 6, color);
    }
    s += `<path fill="${color}" d="M0 ${horizon} ${line}V${horizon}H0Z"/>`;
  }
  s += `<rect y="${horizon}" width="${w}" height="95" fill="url(#lake)"/>`;
  for (let i = 0; i < w / 3; i++) {
    const y = horizon + rand() * (300 - horizon);
    s += `<rect x="${rand() * w}" y="${y}" width="${rand() * 42 + 3}" height="${rand() * 1.7}" rx="1" fill="${rand() > 0.42 ? "#edfaff" : "#3e86b9"}" opacity="${night ? 0.17 : 0.48}"/>`;
  }
  s += `<rect width="${w * 0.73}" height="300" fill="url(#mist)"/>`;
  for (let i = 0; i < 2; i++) {
    const start = i ? 0.69 : bank,
      y = horizon + 9 + i * 19,
      color = night ? (i ? "#10274b" : "#183663") : i ? "#174962" : "#326f8b";
    s += `<path fill="${color}" opacity=".28" d="M${w * start} ${y}l${w * (1 - start)} 30v-34Z"/>`;
    for (let j = 0; j < 90; j++) {
      const f = rand();
      s += pinetree(
        w * (start + (1 - start) * f),
        y - 2,
        (4 + f * (compact ? 77 : 126)) * (0.45 + rand() * 0.83),
        color,
      );
    }
    s += `<path fill="${color}" d="M${w * start} ${y}q${w * 0.1} -17 ${w * (1 - start)} -18v19Z"/>`;
  }
  s += `<g transform="translate(${w * 0.81} ${horizon + 19}) scale(${compact ? 0.62 : 1})">
  <path fill="#913e32" d="M-50 0v-29l20-20 21 20V0Z"/><path fill="#ba5940" d="M-9 0v-29h54V0Z"/>
  <path fill="#234457" d="M14-43v-21h9v21M-57-28l27-26h56l25 26h-61l-20-20-22 20Z"/>
  <path fill="none" stroke="#fff1d2" stroke-width="3" d="M-52-28l22-22 22 22h58M-48-28V0m39-28V0m53-28V0"/>
  <path fill="#ffd385" stroke="#fff7db" stroke-width="2" d="M-36-25h12v13h-12zM1-21h10v11H1zM26-21h10v11H26z"/>
  <path fill="${winter ? "#dfedf7" : "#407c6e"}" d="M-98 9Q-53-4-31-1L22-3Q37-16 82-6l45 15Z"/>
  <path stroke="#173d52" stroke-width="3" d="M-95 15h59M-88 15v7m41-7v6"/>
  </g>`;
  for (let x = w; x > w * 0.89; x -= 9)
    s += pinetree(
      x,
      horizon + 31,
      (compact ? 110 : 176) * (0.4 + rand() * 0.68),
      night ? "#091f40" : "#103d53",
    );
  s += `<path fill="#123d54" d="M${w * 0.78} 300Q${w * 0.93} 270 ${w} 270v30Z"/>`;
  el.innerHTML = s + "</svg>";
}
