/* Biểu đồ nắng và bóng — chuyển từ bản nháp cũ, mặc định TP.HCM (vùng Nam), không vẽ Bát quái.
   v3.16: ánh nắng trên tấm pin theo độ cao và hướng mặt trời (mô hình trời quang), chọn vùng Bắc / Trung / Nam. */
(function () {
  'use strict';
  if (!document.getElementById('roof')) return;
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  /* Nhãn song ngữ trong hình SVG: cập nhật khi đổi ngôn ngữ. */
  var BI = [];
  /* Chi hai ngon ngu; o = {vi, en}. */
  function biText(node, o) { BI.push([node, o]); node.textContent = pick(o); }
  function refreshBi() { BI.forEach(function (b) { b[0].textContent = pick(b[1]); }); }
  function pick(o) { var l = lang(); return o[l] != null ? o[l] : o.en; }
  /* Tieng Viet va tieng Anh dung dau phay thap phan. */
  function vnNum(x, d) { return x.toFixed(d).replace('.', ','); }

  /* ---------- Thiên văn: vị trí mặt trời ---------- */
  var RAD = Math.PI / 180;
  /* Ba vùng, mỗi vùng một điểm đại diện. Múi giờ UTC+7. lon chỉ dùng để đổi giờ đồng hồ sang giờ mặt trời
     (giờ mặc định của “Hôm nay”); hình học bóng đổ tính theo giờ mặt trời nên chỉ phụ thuộc vĩ độ. */
  var TZ = 7;
  var CITIES = {
    hn: { name: {vi:'Hà Nội', en:'Hanoi'}, region: {vi:'Bắc', en:'North'}, lat: 21.03, lon: 105.85 },
    dn: { name: {vi:'Đà Nẵng', en:'Da Nang'}, region: {vi:'Trung', en:'Central'}, lat: 16.05, lon: 108.20 },
    hcm: { name: {vi:'TP.HCM', en:'Ho Chi Minh City'}, region: {vi:'Nam', en:'South'}, lat: 10.78, lon: 106.70 }
  };
  var DAYS = { he: 23.44, xuan: 0, dong: -23.44 };
  /* Ngày trong năm tương ứng (dùng cho hệ số khoảng cách Trái Đất – Mặt Trời trong mô hình bức xạ). */
  var DAY_N = { he: 172, xuan: 80, dong: 355 };
  var DAY_NAMES = {
    today: {vi:'hôm nay', en:'today'},
    he: {vi:'hạ chí', en:'June solstice'},
    xuan: {vi:'xuân phân', en:'March equinox'},
    dong: {vi:'đông chí', en:'December solstice'}
  };
  function lang(){ var l = document.documentElement.dataset.lang; return l === 'en' ? 'en' : 'vi'; }
  function cityName(key){ return CITIES[key].name[lang()]; }
  function vnNow() { return new Date(Date.now() + 7 * 3600 * 1000); }
  function dayOfYearVN() {
    var d = vnNow();
    return Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1;
  }
  function declOfDay(n) { return 23.44 * Math.sin(RAD * (360 / 365) * (284 + n)); }
  function sunPos(lat, decl, hour) {
    var phi = lat * RAD, d = decl * RAD, H = (hour - 12) * 15 * RAD;
    var sinAlt = Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(H);
    var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / RAD;
    var y = -Math.cos(d) * Math.sin(H);
    var x = Math.sin(d) * Math.cos(phi) - Math.cos(d) * Math.cos(H) * Math.sin(phi);
    var az = Math.atan2(y, x) / RAD;
    if (az < 0) az += 360;
    return { alt: alt, az: az };
  }
  /* ---------- Bức xạ trời quang (ước tính, đơn giản) ----------
     Mục đích: độ sáng của lớp nắng trên tấm pin theo đúng hình học, không phóng đại.
     - Khối khí AM theo Kasten & Young (1989): AM = 1 / (sin h + 0.50572 · (h + 6.07995)^-1.6364), h tính bằng độ.
     - Trực xạ pháp tuyến DNI theo Meinel (1976): DNI = I0 · 0.7^(AM^0.678), ngang mực nước biển, trời quang.
       I0 = 1353 W/m² · (1 + 0.033 · cos(2π·n/365)) (hệ số khoảng cách theo ngày n trong năm).
     - Tán xạ trên mặt phẳng: DHI ≈ 0,1 · DNI (tỉ lệ gần đúng cho trời quang).
     - Mặt phẳng tấm pin: trong hình, tấm nằm phẳng trên mái bằng (nghiêng 0°), nên
       cos(góc tới) = sin(độ cao) và nắng trên tấm G = DNI · sin h + DHI.
     Không tính mây, bụi, nhiệt độ hay độ cao địa hình; con số chỉ để minh họa, ghi “ước tính”. */
  function clearSky(alt, n) {
    if (alt <= 0) return { am: Infinity, dni: 0, dhi: 0, g: 0 };
    var am = 1 / (Math.sin(alt * RAD) + 0.50572 * Math.pow(alt + 6.07995, -1.6364));
    var i0 = 1353 * (1 + 0.033 * Math.cos(2 * Math.PI * n / 365));
    var dni = i0 * Math.pow(0.7, Math.pow(am, 0.678));
    var dhi = 0.1 * dni;
    return { am: am, dni: dni, dhi: dhi, g: dni * Math.sin(alt * RAD) + dhi };
  }
  /* Phương trình thời gian (phút), công thức gần đúng: dùng đổi giờ đồng hồ UTC+7 sang giờ mặt trời. */
  function eotMin(n) { var B = 2 * Math.PI * (n - 81) / 364; return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); }
  function solarFromClock(clockH, lon, n) { return clockH + (lon - 15 * TZ) / 15 + eotMin(n) / 60; }
  /* Màu nắng theo độ cao, chỉ pha từ bảng màu thương hiệu: thấp = cam vàng (trộn --sun và --gold),
     cao = vàng trắng ấm (--gold pha --moonlight). */
  var LOW = [236, 110, 36], HIGH = [250, 216, 128];
  function lightColor(alt) {
    var f = Math.max(0, Math.min(1, Math.sin(Math.max(0, alt) * RAD) / Math.sin(60 * RAD)));
    f = Math.pow(f, 0.8);
    var c = LOW.map(function (v, i) { return Math.round(v + (HIGH[i] - v) * f); });
    return 'rgb(' + c.join(',') + ')';
  }

  function dirName(az) {
    var names = ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'];
    return names[Math.round(az / 45) % 8];
  }
  function dirNameEn(az) {
    var names = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
    return names[Math.round(az / 45) % 8];
  }
  function dirNameL(az) {
    var l = lang(), i = Math.round(az / 45) % 8;
    return l === 'en' ? dirNameEn(az) : dirName(az);
  }
  function fmtTime(h) {
    var m = Math.round(h * 60), hh = Math.floor(m / 60), mm = m % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }

  /* ---------- Mái nhà và bóng đổ ---------- */
  var roof = document.getElementById('roof');
  var S = 16, OX = 28, OY = 44;
  var LG = {};
  var ROOF = { w: 24, h: 15 };
  function px(x, y) { return [OX + x * S, OY + y * S]; }
  function circlePoly(cx, cy, r, n) {
    var pts = [];
    for (var i = 0; i < n; i++) { var a = i / n * 2 * Math.PI; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return pts;
  }
  // Tọa độ tính bằng mét: x về phía Đông, y về phía Nam, gốc ở góc Tây Bắc của mái
  var OBST = [
    { id: 'tum', name: 'Tum thang', h: 3.0, poly: [[9, 0.6], [12.5, 0.6], [12.5, 3.6], [9, 3.6]] },
    { id: 'bon', name: 'Bồn nước', h: 2.6, circle: { x: 15, y: 2.2, r: 0.7 } },
    { id: 'kim', name: 'Kim thu sét', h: 7.0, circle: { x: 10.75, y: 2.1, r: 0.08 } }
  ];
  OBST.forEach(function (o) { if (o.circle) o.poly = circlePoly(o.circle.x, o.circle.y, o.circle.r, 16); });
  function bbox(poly) {
    var b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    poly.forEach(function (p) { b.x0 = Math.min(b.x0, p[0]); b.y0 = Math.min(b.y0, p[1]); b.x1 = Math.max(b.x1, p[0]); b.y1 = Math.max(b.y1, p[1]); });
    return b;
  }
  var PW = 1.134, PH = 2.278, GX = 0.04, GY = 0.5, SB = 0.6, CLR = 0.4, KWP = 0.58;
  var panels = [];
  for (var r = 0; ; r++) {
    var y0 = SB + r * (PH + GY);
    if (y0 + PH > ROOF.h - SB + 1e-9) break;
    for (var c = 0; ; c++) {
      var x0 = SB + c * (PW + GX);
      if (x0 + PW > ROOF.w - SB + 1e-9) break;
      var blocked = OBST.some(function (o) {
        var b = bbox(o.poly);
        return x0 < b.x1 + CLR && x0 + PW > b.x0 - CLR && y0 < b.y1 + CLR && y0 + PH > b.y0 - CLR;
      });
      if (!blocked) panels.push({ x0: x0, y0: y0, rect: [[x0, y0], [x0 + PW, y0], [x0 + PW, y0 + PH], [x0, y0 + PH]] });
    }
  }

  function hull(points) {
    var p = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lower = [], upper = [], i;
    for (i = 0; i < p.length; i++) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p[i]) <= 0) lower.pop();
      lower.push(p[i]);
    }
    for (i = p.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p[i]) <= 0) upper.pop();
      upper.push(p[i]);
    }
    upper.pop(); lower.pop();
    return lower.concat(upper);
  }
  function project(poly, ax) {
    var min = Infinity, max = -Infinity;
    for (var i = 0; i < poly.length; i++) {
      var v = poly[i][0] * ax[0] + poly[i][1] * ax[1];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return [min, max];
  }
  function intersects(A, B) {
    var polys = [A, B];
    for (var k = 0; k < 2; k++) {
      var poly = polys[k];
      for (var i = 0; i < poly.length; i++) {
        var p1 = poly[i], p2 = poly[(i + 1) % poly.length];
        var ax = [-(p2[1] - p1[1]), p2[0] - p1[0]];
        var a = project(A, ax), b = project(B, ax);
        if (a[1] <= b[0] + 1e-9 || b[1] <= a[0] + 1e-9) return false;
      }
    }
    return true;
  }
  // Bóng của vật cao h: dịch đáy theo hướng ngược mặt trời một đoạn h / tan(độ cao)
  function shadowPolys(alt, az) {
    if (alt <= 0.5) return null;
    var k = Math.min(1 / Math.tan(alt * RAD), 60);
    var dx = -Math.sin(az * RAD) * k, dy = Math.cos(az * RAD) * k;
    return OBST.map(function (o) {
      return hull(o.poly.concat(o.poly.map(function (p) { return [p[0] + dx * o.h, p[1] + dy * o.h]; })));
    });
  }
  function shadedIn(polys, idxs) {
    var set = new Set();
    if (!polys) return set;
    idxs.forEach(function (i) {
      if (polys.some(function (h) { return intersects(h, panels[i].rect); })) set.add(i);
    });
    return set;
  }
  function shadedHours(lat, decl, idxs, t0, t1) {
    var sum = 0;
    for (var t = t0 + 0.125; t < t1; t += 0.25) {
      var p = sunPos(lat, decl, t);
      sum += shadedIn(shadowPolys(p.alt, p.az), idxs).size * 0.25;
    }
    return sum;
  }
  var allIdx = panels.map(function (_, i) { return i; });
  var excludedCache = {};
  function excludedFor(cityKey) {
    if (excludedCache[cityKey]) return excludedCache[cityKey];
    var lat = CITIES[cityKey].lat, ex = new Set();
    [23.44, 0, -23.44].forEach(function (d) {
      for (var t = 9; t <= 15.0001; t += 0.25) {
        var p = sunPos(lat, d, t);
        shadedIn(shadowPolys(p.alt, p.az), allIdx).forEach(function (i) { ex.add(i); });
      }
    });
    excludedCache[cityKey] = ex;
    return ex;
  }

  (function buildRoof() {
    var defs = svgEl('defs', {}, roof);
    var pat = svgEl('pattern', { id: 'hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    svgEl('rect', { width: 5, height: 5, style: 'fill:var(--panel)' }, pat);
    svgEl('rect', { width: 2, height: 5, style: 'fill:var(--sun)' }, pat);
    var clip = svgEl('clipPath', { id: 'roof-clip' }, defs);
    svgEl('rect', { x: OX, y: OY, width: ROOF.w * S, height: ROOF.h * S }, clip);
    svgEl('rect', { x: OX, y: OY, width: ROOF.w * S, height: ROOF.h * S, 'class': 'roof-base' }, roof);
    /* v3.16: hai dải chuyển màu theo hướng mặt trời (tọa độ của hình), cập nhật mỗi lần vẽ. */
    function grad(id, n, bbox) {
      var g = svgEl('linearGradient', bbox ? { id: id, x1: 0, y1: 0, x2: 1, y2: 0 } : { id: id, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 440, y2: 0 }, defs);
      var st = [], off = n === 3 ? [0, 0.55, 1] : null;
      for (var i = 0; i < n; i++) st.push(svgEl('stop', { offset: off ? off[i] : i / (n - 1), 'stop-color': '#fff', 'stop-opacity': 0 }, g));
      return { g: g, st: st };
    }
    LG.sun = grad('pv-sun', 3, true);   /* trên từng tấm: sáng ở cạnh hướng về mặt trời, nhạt dần như mặt kính */
    LG.roof = grad('roof-sun', 2);      /* trên nền mái */
    LG.glint = grad('pv-glint', 5);     /* vệt sáng chung cả dàn */
  })();
  var roofLight = svgEl('rect', { x: OX, y: OY, width: ROOF.w * S, height: ROOF.h * S, fill: 'url(#roof-sun)', 'class': 'roof-sun' }, roof);
  var gShadow = svgEl('g', { 'clip-path': 'url(#roof-clip)' }, roof);
  var gPanels = svgEl('g', {}, roof);
  var gLight = svgEl('g', { 'class': 'pv-light', 'aria-hidden': 'true' }, roof);
  panels.forEach(function (p) {
    var xy = px(p.x0, p.y0), a = { x: xy[0].toFixed(2), y: xy[1].toFixed(2), width: (PW * S).toFixed(2), height: (PH * S).toFixed(2) };
    p.node = svgEl('rect', { x: a.x, y: a.y, width: a.width, height: a.height, 'class': 'pv' }, gPanels);
    /* Lớp nắng và vệt sáng trên từng tấm; tấm bị che hoặc bị bỏ thì tắt. */
    var g = svgEl('g', { 'class': 'pv-lit' }, gLight);
    svgEl('rect', { x: a.x, y: a.y, width: a.width, height: a.height, fill: 'url(#pv-sun)' }, g);
    svgEl('rect', { x: a.x, y: a.y, width: a.width, height: a.height, fill: 'url(#pv-glint)' }, g);
    p.lit = g;
  });
  var roofNight = svgEl('rect', { x: OX, y: OY, width: ROOF.w * S, height: ROOF.h * S, 'class': 'roof-night', opacity: 0 }, roof);
  (function buildObstacles() {
    var tum = OBST[0], a = px(tum.poly[0][0], tum.poly[0][1]), b = px(tum.poly[2][0], tum.poly[2][1]);
    svgEl('rect', { x: a[0], y: a[1], width: b[0] - a[0], height: b[1] - a[1], rx: 2, 'class': 'obst' }, roof);
    var tl = svgEl('text', { x: (a[0] + b[0]) / 2, y: b[1] - 7, 'text-anchor': 'middle', 'class': 'obst-label' }, roof);
    biText(tl, { vi: 'Tum thang', en: 'Stair well' });
    var bon = OBST[1].circle, bc = px(bon.x, bon.y);
    svgEl('circle', { cx: bc[0], cy: bc[1], r: bon.r * S, 'class': 'obst' }, roof);
    var kim = OBST[2].circle, kc = px(kim.x, kim.y);
    svgEl('circle', { cx: kc[0], cy: kc[1], r: 3.5, 'class': 'rod' }, roof);
    svgEl('line', { x1: kc[0] - 6, y1: 34, x2: kc[0] - 1, y2: kc[1] - 5, 'class': 'leader' }, roof);
    var kl = svgEl('text', { x: kc[0] - 8, y: 30, 'text-anchor': 'end', 'class': 'obst-label' }, roof);
    biText(kl, { vi: 'Kim thu sét', en: 'Lightning rod' });
    svgEl('line', { x1: bc[0] + 4, y1: 34, x2: bc[0], y2: bc[1] - bon.r * S - 2, 'class': 'leader' }, roof);
    var bl = svgEl('text', { x: bc[0] + 6, y: 30, 'class': 'obst-label' }, roof);
    biText(bl, { vi: 'Bồn nước', en: 'Water tank' });
    svgEl('path', { d: 'M412 36 L412 12 M406 18 L412 12 L418 18', 'class': 'north' }, roof);
    var nl = svgEl('text', { x: 402, y: 30, 'text-anchor': 'end', 'class': 'obst-label' }, roof);
    biText(nl, { vi: 'Bắc', en: 'North' });
  })();

  /* ---------- Điều khiển ---------- */
  var state = { city: 'hcm', day: 'dong', layout: 'full', t: 9.5 };
  var readEl = document.getElementById('sun-read');
  var tInput = document.getElementById('t');
  var tOut = document.getElementById('t-out');
  var statusEl = document.getElementById('sun-status');
  var tblBody = document.getElementById('tbl-body');
  var tblCap = document.getElementById('tbl-cap');

  (function initDefaults() {
    var d = vnNow();
    // Lựa chọn 'Hôm nay' đã bỏ khỏi giao diện — chỉ dùng khi phần tử còn tồn tại.
    var todayLab = document.getElementById('today-label');
    if (todayLab) {
      var dd = d.getUTCDate() + '/' + (d.getUTCMonth() + 1);
      todayLab.dataset.vi = 'Hôm nay, ' + dd;
      todayLab.dataset.en = 'Today, ' + dd;
      todayLab.textContent = todayLab.dataset[lang()] || todayLab.dataset.vi;
    }
    /* Giờ đồng hồ UTC+7 đổi sang giờ mặt trời của vùng mặc định (kinh độ + phương trình thời gian). */
    var h = solarFromClock(d.getUTCHours() + d.getUTCMinutes() / 60, CITIES[state.city].lon, dayOfYearVN());
    state.t = (h >= 6.5 && h <= 17.5) ? Math.round(h * 4) / 4 : 9.5;
    tInput.value = String(state.t);
  })();

  function getDecl() { return state.day === 'today' ? declOfDay(dayOfYearVN()) : DAYS[state.day]; }
  function getDayN() { return state.day === 'today' ? dayOfYearVN() : DAY_N[state.day]; }

  /* Ánh nắng trên mái và tấm pin. Độ đậm của lớp nắng tỉ lệ tuyến tính với G (W/m²) của mô hình
     (0,06 + 0,74 · G/1050: mức sàn rất nhỏ để nắng sớm vẫn thấy màu), màu theo độ cao. */
  var G_REF = 1050;
  var GL = '#F5DFB9'; /* vệt sáng: 70% --moonlight + 30% --gold */
  function sunVector(az) { return [Math.sin(az * RAD), -Math.cos(az * RAD)]; } /* trên hình: x sang Đông, y xuống Nam */
  function setGrad(G, az, stops, bbox) {
    var cx = OX + ROOF.w * S / 2, cy = OY + ROOF.h * S / 2, L = Math.sqrt(ROOF.w * ROOF.w + ROOF.h * ROOF.h) * S / 2;
    var v = sunVector(az);
    if (bbox) { cx = 0.5; cy = 0.5; L = 0.5; }
    G.g.setAttribute('x1', (cx + v[0] * L).toFixed(1)); G.g.setAttribute('y1', (cy + v[1] * L).toFixed(1));
    G.g.setAttribute('x2', (cx - v[0] * L).toFixed(1)); G.g.setAttribute('y2', (cy - v[1] * L).toFixed(1));
    stops.forEach(function (s, i) {
      var st = G.st[i];
      if (s.o != null) st.setAttribute('offset', s.o.toFixed(3));
      st.setAttribute('stop-color', s.c);
      st.setAttribute('stop-opacity', s.a.toFixed(3));
    });
  }
  var SUN = { alt: 0, az: 0, g: 0, dni: 0, alpha: 0, color: '' };
  function renderLight(pos, n, shaded, ex) {
    var lit = pos.alt > 0.5;
    var cs = clearSky(lit ? pos.alt : 0, n);
    var col = lightColor(pos.alt);
    var alpha = lit ? 0.06 + 0.74 * Math.min(1, cs.g / G_REF) : 0;
    setGrad(LG.sun, pos.az, [{ c: col, a: alpha }, { c: col, a: alpha * 0.3 }, { c: col, a: alpha * 0.08 }], true);
    setGrad(LG.roof, pos.az, [{ c: col, a: alpha * 0.6 }, { c: col, a: alpha * 0.3 }]);
    /* Vệt sáng mảnh vuông góc với hướng nắng, trượt theo giờ trong ngày. */
    var dayFrac = Math.max(0, Math.min(1, (state.t - 6) / 12));
    var p = 0.18 + 0.64 * dayFrac, w = 0.05, ga = lit ? 0.08 + 0.5 * Math.min(1, cs.g / G_REF) : 0;
    setGrad(LG.glint, pos.az, [
      { o: 0, c: GL, a: 0 }, { o: Math.max(0, p - w), c: GL, a: 0 }, { o: p, c: GL, a: ga },
      { o: Math.min(1, p + w), c: GL, a: 0 }, { o: 1, c: GL, a: 0 }]);
    roofLight.setAttribute('opacity', lit ? '1' : '0');
    roofNight.setAttribute('opacity', lit ? '0' : '0.38');
    panels.forEach(function (pn, i) {
      var on = lit && !shaded.has(i) && !ex.has(i);
      if (pn.litOn !== on) { pn.litOn = on; pn.lit.setAttribute('class', on ? 'pv-lit' : 'pv-lit off'); }
    });
    roof.setAttribute('data-irr', String(Math.round(cs.g)));
    roof.setAttribute('data-alt', pos.alt.toFixed(1));
    SUN = { alt: pos.alt, az: pos.az, g: cs.g, dni: cs.dni, am: cs.am, alpha: alpha, color: col, lit: lit,
            litPanels: panels.filter(function (pn) { return pn.litOn; }).length };
    window.__ANDUOR_SUN = SUN;
    if (readEl) {
      var L = lang(), reg = CITIES[state.city].region[L] + ' · ' + cityName(state.city);
      var gR = Math.round(cs.g / 10) * 10, aR = Math.round(pos.alt);
      var RD = {
        vi: [reg + ': Mặt Trời cao ' + aR + '° · nắng ~' + gR + ' W/m² (ước tính, trời quang)', reg + ': Mặt Trời dưới đường chân trời · không có nắng'],
        en: [reg + ': sun ' + aR + '° high · sunlight ~' + gR + ' W/m² (approx., clear sky)', reg + ': sun below the horizon · no sunlight']
      };
      readEl.textContent = RD[L][lit ? 0 : 1];
    }
  }

  // --- Hiệu ứng ánh sáng trên ảnh mái thật + vòng cung mặt trời ---
  var arcSun = document.getElementById('arc-sun');
  var arcLabel = document.getElementById('arc-label');
  var stageCount = document.getElementById('stage-count');
  var bandRod = document.getElementById('band-rod');
  var bandTank = document.getElementById('band-tank');
  var gradRod = document.getElementById('shade-grad-rod');
  var gradTank = document.getElementById('shade-grad-tank');
  // Tỉ lệ ảnh 1200 px ~ 28 m mái chụp từ trên cao (ước tính, chỉ để vẽ vệt bóng).
  var PX_PER_M = 42;
  function setBand(el, grad, ax, ay, dx, dy, len, halfW) {
    var px = -dy, py = dx;
    var ex = ax + dx * len, ey = ay + dy * len;
    el.setAttribute('points', [[ax + px * halfW, ay + py * halfW], [ex + px * halfW, ey + py * halfW],
      [ex - px * halfW, ey - py * halfW], [ax - px * halfW, ay - py * halfW]]
      .map(function (p) { return p[0].toFixed(0) + ',' + p[1].toFixed(0); }).join(' '));
    if (grad) {
      grad.setAttribute('x1', ax); grad.setAttribute('y1', ay);
      grad.setAttribute('x2', ex.toFixed(0)); grad.setAttribute('y2', ey.toFixed(0));
    }
  }
  function renderStage(pos, shaded, idxs) {
    var frac = Math.max(0, Math.min(1, (state.t - 6) / 12));
    var ax = 40 + 520 * frac, ay = 92 - 64 * Math.sin(Math.PI * frac);
    if (arcSun) {
      if (pos.alt > 0) {
        arcSun.setAttribute('cx', ax.toFixed(0)); arcSun.setAttribute('cy', ay.toFixed(0));
        arcSun.style.display = '';
      } else arcSun.style.display = 'none';
    }
    if (arcLabel) {
      arcLabel.textContent = fmtTime(state.t) + (pos.alt > 0 ? ' · cao ' + Math.round(pos.alt) + '°' : ' · dưới chân trời');
      arcLabel.setAttribute('x', Math.max(64, Math.min(536, ax)).toFixed(0));
      arcLabel.setAttribute('y', Math.max(16, ay - 20).toFixed(0));
    }
    if (stageCount) {
      stageCount.textContent = pos.alt > 0
        ? fmtTime(state.t) + ' · ' + shaded.size + ' trong ' + idxs.length + ' tấm đang bị che'
        : fmtTime(state.t) + ' · Mặt trời dưới đường chân trời';
    }
    var show = pos.alt > 0.5 && bandRod && bandTank;
    if (bandRod) bandRod.style.display = show ? '' : 'none';
    if (bandTank) bandTank.style.display = show ? '' : 'none';
    if (show) {
      var k = Math.min(1 / Math.tan(pos.alt * RAD), 60);
      var dx = -Math.sin(pos.az * RAD), dy = Math.cos(pos.az * RAD);
      var n = Math.sqrt(dx * dx + dy * dy) || 1; dx /= n; dy /= n;
      // Kim thu sét cao 7 m, bồn nước cao 2,6 m — vệt bóng dài theo 1/tan(góc cao).
      setBand(bandRod, gradRod, 690, 130, dx, dy, Math.min(k * 7 * PX_PER_M, 720), 55);
      setBand(bandTank, gradTank, 250, 110, dx, dy, Math.min(k * 2.6 * PX_PER_M, 300), 34);
    }
  }
  // --- 3 thẻ kết luận: mọi con số đều tính lại từ mô hình trên cùng mái mẫu ---
  var conclCache = '';
  function renderConcl(lat, decl, shaded, idxs) {
    var geoEl = document.getElementById('concl-geo');
    if (!geoEl) return;
    var key = state.city + '|' + state.day;
    var ex = excludedFor(state.city);
    var avoidIdx = allIdx.filter(function (i) { return !ex.has(i); });
    if (key !== conclCache) {
      conclCache = key;
      var dayVi = DAY_NAMES[state.day].vi;
      var geoVals = ['hn', 'dn', 'hcm'].map(function (ck) { return shadedHours(CITIES[ck].lat, decl, allIdx, 9, 15); });
      var geoParts = ['hn', 'dn', 'hcm'].map(function (ck, i) {
        var v = vnNum(geoVals[i], 1);
        var lab = CITIES[ck].name.vi;
        return ck === state.city ? '<strong>' + lab + ' ' + v + '</strong>' : lab + ' ' + v;
      });
      // Kết luận theo đúng con số vừa tính: có ngày ba vùng cho cùng một con số.
      var geoSame = geoVals.every(function (v) { return vnNum(v, 1) === vnNum(geoVals[0], 1); });
      geoEl.innerHTML = 'Cùng ngày ' + dayVi + ', xếp kín mái, khung 09:00–15:00: ' + geoParts.join(' · ') + ' giờ·tấm bị che. ' +
        (geoSame ? 'Cùng một mái, cùng một ngày, ba vùng cho cùng một con số — ngày này, vĩ độ hầu như không đổi số tấm bị che.'
                 : 'Cùng một mái, ba vùng cho ba con số khác nhau — vị trí địa lý đổi cả hướng lẫn độ dài bóng.');
      var seasonNames = { he: 'Hạ chí', xuan: 'Xuân phân', dong: 'Đông chí' };
      var seasonVals = ['he', 'xuan', 'dong'].map(function (dk) { return { k: dk, v: shadedHours(lat, DAYS[dk], allIdx, 9, 15) }; });
      var seasonParts = seasonVals.map(function (sv) {
        var v = vnNum(sv.v, 1);
        return sv.k === state.day ? '<strong>' + seasonNames[sv.k] + ' ' + v + '</strong>' : seasonNames[sv.k] + ' ' + v;
      });
      // Bóng dài nhất vào đông chí nhưng số tấm bị che lại phụ thuộc hướng bóng:
      // hạ chí mặt trời qua phía Bắc đỉnh đầu nên bóng đổ về phía Nam, qua dàn pin.
      var sMax = seasonVals[0], sMin = seasonVals[0];
      seasonVals.forEach(function (sv) { if (sv.v > sMax.v) sMax = sv; if (sv.v < sMin.v) sMin = sv; });
      var seasonTail = (sMax.k === 'he' && sMin.k === 'dong')
        ? ' Bóng dài nhất vào đông chí, ngắn nhất vào hạ chí — nhưng số tấm bị che lại ngược lại: hạ chí che nhiều nhất, đông chí che ít nhất, vì hướng bóng mới quyết định tấm nào bị che.'
        : ' ' + seasonNames[sMax.k] + ' che nhiều nhất, ' + seasonNames[sMin.k] + ' che ít nhất — bóng dài hay ngắn chưa đủ, hướng bóng mới quyết định tấm nào bị che.';
      document.getElementById('concl-season').innerHTML = 'Tại ' + cityName(state.city) + ', xếp kín mái, khung 09:00–15:00: ' + seasonParts.join(' · ') + ' giờ·tấm.' + seasonTail;
      var gain = shadedHours(lat, decl, allIdx, 9, 15) - shadedHours(lat, decl, avoidIdx, 9, 15);
      document.getElementById('concl-close').innerHTML = 'Cùng một mái, xếp tránh bóng trong khung 09:00–15:00 giảm <strong>' + vnNum(gain, 1) + ' giờ·tấm bị che</strong> mỗi ngày ' + dayVi + ' so với xếp kín mái. Con số này chỉ tính đúng khi khảo sát mái thật của anh/chị.';
    }
    var roofEl = document.getElementById('concl-roof');
    if (roofEl) {
      roofEl.innerHTML = 'Bồn nước, kim thu sét và tum thang làm mất <strong>' + ex.size + ' vị trí</strong> trên mái mẫu — xếp tránh bóng chỉ còn <strong>' + avoidIdx.length + ' trong tổng số ' + allIdx.length + ' tấm</strong>. Lúc ' + fmtTime(state.t) + ', <strong>' + shaded.size + ' trong ' + idxs.length + ' tấm</strong> đang bị che.';
    }
  }

  var tableKey = '';
  function renderTable(lat, decl) {
    var key = state.city + '|' + state.day;
    if (key === tableKey) return;
    tableKey = key;
    var ex = excludedFor(state.city);
    var avoidIdx = allIdx.filter(function (i) { return !ex.has(i); });
    var rows = [[pick({ vi: 'Xếp kín mái', en: 'Fill the roof' }), allIdx],
                [pick({ vi: 'Xếp tránh bóng', en: 'Layout that avoids shade' }), avoidIdx]];
    var PH = pick({ vi: ' giờ·tấm', en: ' panel·hours' });
    tblBody.replaceChildren();
    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = row[0];
      tr.appendChild(th);
      var n = row[1].length;
      [String(n), vnNum(n * KWP, 1) + ' kWp',
       vnNum(shadedHours(lat, decl, row[1], 9, 15), 1) + PH,
       vnNum(shadedHours(lat, decl, row[1], 7, 17), 1) + PH].forEach(function (v) {
        var td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      });
      tblBody.appendChild(tr);
    });
    tblCap.textContent = pick({
      vi: 'Cùng mái nhà ở ' + cityName(state.city) + ', ngày ' + DAY_NAMES[state.day].vi + ': hai cách xếp',
      en: 'The same roof in ' + cityName(state.city) + ', ' + DAY_NAMES[state.day].en + ': two layouts'
    });
  }

  function render() {
    var lat = CITIES[state.city].lat, decl = getDecl();
    var pos = sunPos(lat, decl, state.t);
    document.querySelectorAll('[data-city]').forEach(function (n) { n.textContent = cityName(state.city); });

    var ex = state.layout === 'avoid' ? excludedFor(state.city) : new Set();
    var idxs = allIdx.filter(function (i) { return !ex.has(i); });
    var polys = shadowPolys(pos.alt, pos.az);
    var shaded = shadedIn(polys, idxs);

    gShadow.replaceChildren();
    if (polys) {
      polys.forEach(function (h) {
        svgEl('polygon', {
          points: h.map(function (p) { var q = px(p[0], p[1]); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '),
          'class': 'shadow'
        }, gShadow);
      });
    }
    panels.forEach(function (p, i) {
      p.node.setAttribute('class', ex.has(i) ? 'pv removed' : (shaded.has(i) ? 'pv shaded' : 'pv'));
    });
    renderLight(pos, getDayN(), shaded, ex);
    renderStage(pos, shaded, idxs);

    tOut.textContent = fmtTime(state.t);
    if (pos.alt <= 0.5) {
      statusEl.textContent = fmtTime(state.t) + pick({ vi: '. Mặt trời đang ở dưới đường chân trời.', en: '. The sun is below the horizon.' });
    } else {
      var ft = fmtTime(state.t), al = Math.round(pos.alt), dn = dirNameL(pos.az), ns = shaded.size, nt = idxs.length;
      statusEl.textContent = pick({
        vi: ft + '. Mặt trời cao ' + al + '°, ở hướng ' + dn + '. ' + ns + ' trong ' + nt + ' tấm đang bị che.',
        en: ft + '. The sun is ' + al + '° high, toward the ' + dn + '. ' + ns + ' of ' + nt + ' modules are shaded.'
      });
    }
    renderTable(lat, decl);
    renderConcl(lat, decl, shaded, idxs);
  }

  document.querySelectorAll('input[name="city"], input[name="day"], input[name="layout"]').forEach(function (inp) {
    inp.addEventListener('change', function () {
      if (inp.checked) { state[inp.name] = inp.value; render(); }
    });
  });
  /* v3.15: thanh kéo giờ — cập nhật bóng ngay khi kéo (gộp theo khung hình), bong bóng giờ trên nút kéo,
     kéo bằng ngón tay ở mọi điểm trên rãnh, và trên màn hẹp đặt thanh kéo ngay dưới hình mái nhà. */
  var tWrap = tInput.closest('.time');
  var tBubble = document.getElementById('t-bubble');
  var tMin = parseFloat(tInput.min), tMax = parseFloat(tInput.max), tStep = parseFloat(tInput.step) || 0.25;
  var THUMB = 28;
  var rafId = 0;
  function syncThumb() {
    var frac = (parseFloat(tInput.value) - tMin) / (tMax - tMin);
    tInput.style.setProperty('--fill', (frac * 100).toFixed(2) + '%');
    if (tBubble) {
      tBubble.textContent = fmtTime(parseFloat(tInput.value));
      tBubble.style.left = 'calc(' + (THUMB / 2) + 'px + (100% - ' + THUMB + 'px) * ' + frac.toFixed(4) + ')';
    }
  }
  function scheduleRender() {
    syncThumb();
    if (rafId) return;
    rafId = (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () {
      rafId = 0;
      state.t = parseFloat(tInput.value);
      render();
    });
  }
  tInput.addEventListener('input', scheduleRender);
  tInput.addEventListener('change', scheduleRender);
  var hideTimer = 0;
  function dragOn() { clearTimeout(hideTimer); if (tWrap) tWrap.classList.add('dragging'); syncThumb(); }
  function dragOff() { clearTimeout(hideTimer); hideTimer = setTimeout(function () { if (tWrap) tWrap.classList.remove('dragging'); }, 700); }
  /* Chạm: đặt giá trị theo vị trí ngón tay (iOS mặc định chỉ kéo được khi chạm trúng nút). */
  var touchId = null;
  function valueAt(clientX) {
    var r = tInput.getBoundingClientRect();
    var frac = (clientX - r.left - THUMB / 2) / Math.max(1, r.width - THUMB);
    frac = Math.min(1, Math.max(0, frac));
    var v = tMin + frac * (tMax - tMin);
    return Math.round(v / tStep) * tStep;
  }
  function setFromX(clientX) {
    var v = valueAt(clientX);
    if (String(v) !== tInput.value) { tInput.value = String(v); scheduleRender(); }
  }
  tInput.addEventListener('pointerdown', function (e) {
    dragOn();
    if (e.pointerType !== 'touch') return;
    touchId = e.pointerId;
    try { tInput.setPointerCapture(e.pointerId); } catch (err) {}
    setFromX(e.clientX);
  });
  tInput.addEventListener('pointermove', function (e) {
    if (touchId === null || e.pointerId !== touchId) return;
    setFromX(e.clientX);
  });
  function endTouch(e) { if (touchId !== null && (!e || e.pointerId === touchId)) touchId = null; dragOff(); }
  tInput.addEventListener('pointerup', endTouch);
  tInput.addEventListener('pointercancel', endTouch);
  tInput.addEventListener('lostpointercapture', endTouch);
  tInput.addEventListener('keydown', function () { dragOn(); dragOff(); });
  tInput.addEventListener('blur', function () { if (tWrap) tWrap.classList.remove('dragging'); });

  var roofSvg = document.getElementById('roof');
  /* v3.18: tự chạy chậm (vô vi). Một ngày 06:00 → 18:00 trong khoảng 48 giây, thanh kéo chạy theo.
     Chạm, kéo, bấm phím trên thanh kéo hoặc đổi vùng / ngày / cách xếp: tạm dừng, tự chạy lại sau 8 giây không chạm.
     Nút “Tạm dừng” giữ dừng cho đến khi bấm “Tự chạy”. prefers-reduced-motion: không tự chạy (vẫn bấm “Tự chạy” được).
     Chỉ chạy khi mục Nắng & bóng đang trên màn hình và thẻ không bị ẩn. Vẽ lại tối đa khoảng 20 lần mỗi giây. */
  var playBtn = document.getElementById('t-play');
  var nangSec = document.getElementById('nang') || roofSvg;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var AUTO = { on: !reduceMotion, manualOff: reduceMotion, idle: 0, raf: 0, last: 0, lastDraw: 0, hold: 0, seen: false,
               HOURS_PER_MS: 12 / 48000, IDLE_MS: 8000, HOLD_MS: 1600, FRAME_MS: 50 };
  function autoRunning() { return AUTO.on && !AUTO.idle; }
  function setPlayUi() {
    if (!playBtn) return;
    playBtn.hidden = false;
    playBtn.setAttribute('data-state', autoRunning() ? 'on' : 'off');
  }
  function enterAuto() {
    tInput.step = 'any';
    if (tWrap) tWrap.classList.add('auto');
    if (statusEl) statusEl.setAttribute('aria-live', 'off'); /* không đọc liên tục cho trình đọc màn hình */
  }
  function leaveAuto() {
    tInput.step = String(tStep);
    var v = Math.round(state.t / tStep) * tStep;
    v = Math.min(tMax, Math.max(tMin, v));
    tInput.value = String(v);
    if (tWrap) tWrap.classList.remove('auto');
    if (statusEl) statusEl.setAttribute('aria-live', 'polite');
    if (state.t !== v) { state.t = v; syncThumb(); render(); }
  }
  function autoFrame(ts) {
    AUTO.raf = 0;
    if (!autoRunning() || document.hidden || !AUTO.seen || !tInput.isConnected) { AUTO.last = 0; return; }
    if (!AUTO.last) AUTO.last = ts;
    var dt = Math.min(100, ts - AUTO.last); AUTO.last = ts;
    if (AUTO.hold > 0) { AUTO.hold -= dt; }
    else {
      var t = state.t + dt * AUTO.HOURS_PER_MS;
      if (t >= tMax) { t = tMax; AUTO.hold = AUTO.HOLD_MS; AUTO.wrap = true; }
      else if (AUTO.wrap) { AUTO.wrap = false; }
      state.t = t;
      if (ts - AUTO.lastDraw >= AUTO.FRAME_MS || t === tMax) {
        AUTO.lastDraw = ts;
        tInput.value = String(t);
        syncThumb(); render();
      }
    }
    if (AUTO.hold <= 0 && state.t >= tMax) { state.t = tMin; tInput.value = String(tMin); syncThumb(); render(); }
    AUTO.raf = requestAnimationFrame(autoFrame);
  }
  function autoStart() {
    setPlayUi();
    if (!autoRunning()) return;
    enterAuto();
    if (!AUTO.raf && AUTO.seen && !document.hidden) { AUTO.last = 0; AUTO.raf = requestAnimationFrame(autoFrame); }
  }
  function autoStop() {
    if (AUTO.raf) { cancelAnimationFrame(AUTO.raf); AUTO.raf = 0; }
    leaveAuto();
    setPlayUi();
  }
  /* Người dùng chạm: tạm dừng, chờ 8 giây rồi chạy lại (nếu chưa bấm Tạm dừng). */
  function userTouched(ev) {
    if (!AUTO.on) return;
    /* Giá trị người dùng vừa đặt (bằng phím hoặc mã) được giữ, không bị làm tròn về vị trí tự chạy. */
    if (ev && ev.type === 'input') { var uv = parseFloat(tInput.value); if (!isNaN(uv)) state.t = uv; }
    var wasRunning = autoRunning();
    clearTimeout(AUTO.idle);
    AUTO.idle = setTimeout(function () { AUTO.idle = 0; autoStart(); }, AUTO.IDLE_MS);
    if (wasRunning) autoStop(); else setPlayUi();
  }
  if (window.requestAnimationFrame) {
    ['pointerdown', 'keydown', 'focus'].forEach(function (ev) { tInput.addEventListener(ev, userTouched, true); });
    tInput.addEventListener('input', function (e) { if (autoRunning()) userTouched(e); });
    document.querySelectorAll('input[name="city"], input[name="day"], input[name="layout"]').forEach(function (inp) {
      inp.addEventListener('change', userTouched);
    });
    if (playBtn) playBtn.addEventListener('click', function () {
      clearTimeout(AUTO.idle); AUTO.idle = 0;
      if (autoRunning()) { AUTO.on = false; AUTO.manualOff = true; autoStop(); }
      else { AUTO.on = true; AUTO.manualOff = false; autoStart(); }
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { AUTO.seen = es[0].isIntersecting; if (AUTO.seen) autoStart(); }, { threshold: 0.15 }).observe(nangSec);
    } else { AUTO.seen = true; }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) autoStart(); });
    setPlayUi();
    if (autoRunning()) enterAuto();
    window.__ANDUOR_AUTO = { state: function () { return { on: AUTO.on, running: autoRunning() && !!AUTO.raf, idle: !!AUTO.idle, t: state.t, value: tInput.value, step: tInput.step, seen: AUTO.seen, reduce: reduceMotion }; },
      IDLE_MS: AUTO.IDLE_MS, setIdle: function (ms) { AUTO.IDLE_MS = ms; } };
  }
  render();
  syncThumb();
  /* Cho bộ thử: tính số liệu mà không đổi giao diện. */
  window.__ANDUOR_SUNMODEL = { sunPos: sunPos, clearSky: clearSky, cities: CITIES, days: DAYS, dayN: DAY_N, lightColor: lightColor };


  document.addEventListener('anduor-lang', function () {
    tableKey = '';
    refreshBi();
    render();
  });
})();
