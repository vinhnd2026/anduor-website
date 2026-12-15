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
  var DAYS = { he: 23.44, xuan: 0, thu: 0, dong: -23.44 };
  /* Ngày trong năm tương ứng (dùng cho hệ số khoảng cách Trái Đất – Mặt Trời trong mô hình bức xạ). */
  var DAY_N = { he: 172, xuan: 80, thu: 266, dong: 355 };
  var DAY_NAMES = {
    today: {vi:'hôm nay', en:'today'},
    he: {vi:'hạ chí', en:'June solstice'},
    xuan: {vi:'xuân phân', en:'March equinox'},
    thu: {vi:'thu phân', en:'September equinox'},
    dong: {vi:'đông chí', en:'December solstice'}
  };
  var SEASONS = [
    { key: 'xuan', label: { vi: 'Mùa xuân · Xuân phân 20/3', en: 'Spring · March equinox, 20 Mar' } },
    { key: 'he', label: { vi: 'Mùa hè · Hạ chí 21/6', en: 'Summer · June solstice, 21 Jun' } },
    { key: 'thu', label: { vi: 'Mùa thu · Thu phân 23/9', en: 'Autumn · September equinox, 23 Sep' } },
    { key: 'dong', label: { vi: 'Mùa đông · Đông chí 21/12', en: 'Winter · December solstice, 21 Dec' } }
  ];
  function seasonLabel(key) { for (var i = 0; i < SEASONS.length; i++) if (SEASONS[i].key === key) return SEASONS[i].label[lang()]; return ''; }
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
    svgEl('rect', { width: 5, height: 5, style: 'fill:#1d2f66' }, pat);
    svgEl('rect', { width: 2, height: 5, style: 'fill:var(--sun)' }, pat);
    var clip = svgEl('clipPath', { id: 'roof-clip' }, defs);
    svgEl('rect', { x: OX, y: OY, width: ROOF.w * S, height: ROOF.h * S, rx: 10 }, clip);
    /* Minh họa nghệ thuật: kính pin chuyển màu xanh sâu, nền mái ấm, bóng mềm, quầng nắng ở mép mái. */
    var pvG = svgEl('linearGradient', { id: 'pv-grad', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
    [['0', '#33549e'], ['0.45', '#1d2f66'], ['1', '#141f47']].forEach(function (st) {
      svgEl('stop', { offset: st[0], 'stop-color': st[1] }, pvG);
    });
    var rfG = svgEl('linearGradient', { id: 'roof-grad', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [['0', '#f4efe4'], ['1', '#e6ddcb']].forEach(function (st) {
      svgEl('stop', { offset: st[0], 'stop-color': st[1] }, rfG);
    });
    var glowG = svgEl('radialGradient', { id: 'sun-glow' }, defs);
    [['0', '#F4B223', '0.55'], ['0.55', '#E94E1B', '0.22'], ['1', '#E94E1B', '0']].forEach(function (st) {
      svgEl('stop', { offset: st[0], 'stop-color': st[1], 'stop-opacity': st[2] }, glowG);
    });
    var moonG = svgEl('radialGradient', { id: 'moon-glow' }, defs);
    [['0', '#F5EFD8', '0.50'], ['0.55', '#C9D4F2', '0.20'], ['1', '#C9D4F2', '0']].forEach(function (st) {
      svgEl('stop', { offset: st[0], 'stop-color': st[1], 'stop-opacity': st[2] }, moonG);
    });
    var soft = svgEl('filter', { id: 'soft-shadow', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
    svgEl('feGaussianBlur', { stdDeviation: 1.7 }, soft);
    var lift = svgEl('filter', { id: 'roof-lift', x: '-10%', y: '-10%', width: '120%', height: '130%' }, defs);
    svgEl('feDropShadow', { dx: 0, dy: 5, stdDeviation: 6, 'flood-color': '#24143A', 'flood-opacity': 0.20 }, lift);
    svgEl('rect', { x: OX, y: OY, width: ROOF.w * S, height: ROOF.h * S, rx: 10, fill: 'url(#roof-grad)', filter: 'url(#roof-lift)', 'class': 'roof-base' }, roof);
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
  var sunGlow = svgEl('circle', { r: 40, fill: 'url(#sun-glow)', 'class': 'sun-glow', opacity: 0 }, roof);
  var gPanels = svgEl('g', {}, roof);
  /* Bóng vẽ TRÊN tấm pin: phần tấm nằm trong đa giác bóng tối lại đúng phần bị che. */
  var gShadow = svgEl('g', { 'clip-path': 'url(#roof-clip)' }, roof);
  var gLight = svgEl('g', { 'class': 'pv-light', 'aria-hidden': 'true' }, roof);
  panels.forEach(function (p) {
    var xy = px(p.x0, p.y0), a = { x: xy[0].toFixed(2), y: xy[1].toFixed(2), width: (PW * S).toFixed(2), height: (PH * S).toFixed(2) };
    p.node = svgEl('rect', { x: a.x, y: a.y, width: a.width, height: a.height, rx: 2, 'class': 'pv' }, gPanels);
    /* Lớp nắng và vệt sáng trên từng tấm; tấm bị che hoặc bị bỏ thì tắt. */
    var g = svgEl('g', { 'class': 'pv-lit' }, gLight);
    svgEl('rect', { x: a.x, y: a.y, width: a.width, height: a.height, fill: 'url(#pv-sun)' }, g);
    svgEl('rect', { x: a.x, y: a.y, width: a.width, height: a.height, fill: 'url(#pv-glint)' }, g);
    p.lit = g;
  });
  var roofNight = svgEl('rect', { x: OX, y: OY, width: ROOF.w * S, height: ROOF.h * S, 'class': 'roof-night', opacity: 0 }, roof);
  (function buildObstacles() {
    var tum = OBST[0], a = px(tum.poly[0][0], tum.poly[0][1]), b = px(tum.poly[2][0], tum.poly[2][1]);
    /* Tum thang có mặt bên nhẹ cho có khối. */
    svgEl('path', { d: 'M' + a[0] + ' ' + b[1] + ' L' + (a[0] + 6) + ' ' + (b[1] + 6) + ' L' + (b[0] + 6) + ' ' + (b[1] + 6) + ' L' + b[0] + ' ' + b[1] + ' Z', 'class': 'obst-side' }, roof);
    svgEl('path', { d: 'M' + b[0] + ' ' + a[1] + ' L' + (b[0] + 6) + ' ' + (a[1] + 6) + ' L' + (b[0] + 6) + ' ' + (b[1] + 6) + ' L' + b[0] + ' ' + b[1] + ' Z', 'class': 'obst-side' }, roof);
    svgEl('rect', { x: a[0], y: a[1], width: b[0] - a[0], height: b[1] - a[1], rx: 4, 'class': 'obst obst-top' }, roof);
    var bon = OBST[1].circle, bc = px(bon.x, bon.y);
    svgEl('circle', { cx: bc[0] + 2, cy: bc[1] + 3, r: bon.r * S, 'class': 'obst-side' }, roof);
    svgEl('circle', { cx: bc[0], cy: bc[1], r: bon.r * S, 'class': 'obst obst-top' }, roof);
    svgEl('circle', { cx: bc[0] - 3.5, cy: bc[1] - 3.5, r: bon.r * S * 0.42, 'class': 'tank-hi' }, roof);
    /* Kim thu sét: nét mảnh + chấm tròn trung tính ở đầu kim. */
    var kim = OBST[2].circle, kc = px(kim.x, kim.y);
    svgEl('line', { x1: kc[0], y1: kc[1], x2: kc[0] - 7, y2: kc[1] - 16, 'class': 'rod-line' }, roof);
    svgEl('circle', { cx: kc[0] - 7, cy: kc[1] - 16, r: 2.6, 'class': 'rod-tip' }, roof);
  })();
  /* Đĩa mặt trời thường (không phải dấu logo), vẽ trên cùng; vị trí cập nhật trong renderLight
     theo quỹ đạo elip quanh mái, luôn nằm trọn trong viewBox đã mở rộng lề. */
  var sunDisc = svgEl('circle', { r: 15, 'class': 'sun-disc', opacity: 0 }, roof);
  var sunCore = svgEl('circle', { r: 9, 'class': 'sun-core', opacity: 0 }, roof);
  /* Trăng lưỡi liềm thường (không phải dấu logo): hiện dần khi mặt trời lặn, cùng vùng trời với mặt trời. */
  var moonG2 = svgEl('g', { 'class': 'moon', opacity: 0, 'aria-hidden': 'true' }, roof);
  svgEl('circle', { r: 34, fill: 'url(#moon-glow)', 'class': 'moon-glow' }, moonG2);
  svgEl('path', { d: 'M10 -14 A16 16 0 1 0 10 14 A12.5 12.5 0 1 1 10 -14 Z', 'class': 'moon-crescent' }, moonG2);
  [[-30, -20, 3.2], [28, -26, 2.6], [34, 12, 2.2]].forEach(function (st) {
    var x = st[0], y = st[1], r = st[2];
    svgEl('path', { d: 'M' + x + ' ' + (y - r) + ' L' + (x + r * 0.28) + ' ' + (y - r * 0.28) + ' L' + (x + r) + ' ' + y +
      ' L' + (x + r * 0.28) + ' ' + (y + r * 0.28) + ' L' + x + ' ' + (y + r) + ' L' + (x - r * 0.28) + ' ' + (y + r * 0.28) +
      ' L' + (x - r) + ' ' + y + ' L' + (x - r * 0.28) + ' ' + (y - r * 0.28) + ' Z', 'class': 'moon-star' }, moonG2);
  });

  /* ---------- Điều khiển ---------- */
  var state = { city: 'hcm', day: 'xuan', layout: 'full', t: 9.5 };
  var readEl = document.getElementById('sun-read');
  var tInput = document.getElementById('t');
  var statusEl = document.getElementById('sun-status');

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
    state.t = 9.5;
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
  /* Chuyển ngày -> đêm theo độ cao mặt trời: từ 4° trời bắt đầu chạng vạng, trăng hiện dần;
     dưới -1° là đêm hẳn. Smoothstep để crossfade mượt theo cả hai chiều (sáng sớm / chiều tối). */
  function nightFrac(alt) {
    var f = Math.max(0, Math.min(1, (4 - alt) / 5));
    return f * f * (3 - 2 * f);
  }
  function renderLight(pos, n, shaded, ex) {
    var lit = pos.alt > 0.5;
    var nf = nightFrac(pos.alt);
    var cs = clearSky(lit ? pos.alt : 0, n);
    var col = lightColor(pos.alt);
    var alpha = (lit ? 0.06 + 0.74 * Math.min(1, cs.g / G_REF) : 0) * (1 - nf * 0.85);
    setGrad(LG.sun, pos.az, [{ c: col, a: alpha }, { c: col, a: alpha * 0.3 }, { c: col, a: alpha * 0.08 }], true);
    setGrad(LG.roof, pos.az, [{ c: col, a: alpha * 0.6 }, { c: col, a: alpha * 0.3 }]);
    /* Vệt sáng mảnh vuông góc với hướng nắng, trượt theo giờ trong ngày. */
    var dayFrac = Math.max(0, Math.min(1, (state.t - 5.25) / 13.5));
    var p = 0.18 + 0.64 * dayFrac, w = 0.05, ga = (lit ? 0.08 + 0.5 * Math.min(1, cs.g / G_REF) : 0) * (1 - nf);
    setGrad(LG.glint, pos.az, [
      { o: 0, c: GL, a: 0 }, { o: Math.max(0, p - w), c: GL, a: 0 }, { o: p, c: GL, a: ga },
      { o: Math.min(1, p + w), c: GL, a: 0 }, { o: 1, c: GL, a: 0 }]);
    roofLight.setAttribute('opacity', (1 - nf).toFixed(2));
    if (sunGlow) {
      /* Mặt trời chạy trên quỹ đạo elip ngay ngoài mép mái; viewBox có lề 36 đơn vị
         nên đĩa (r15) và quầng (r40) luôn nằm trọn trong khung, không bị cắt. */
      var gv = sunVector(pos.az), gcx = OX + ROOF.w * S / 2, gcy = OY + ROOF.h * S / 2;
      var sx = gcx + gv[0] * 212, sy = gcy + gv[1] * 142;
      sunGlow.setAttribute('cx', sx.toFixed(1));
      sunGlow.setAttribute('cy', sy.toFixed(1));
      sunGlow.setAttribute('opacity', ((0.35 + 0.65 * Math.min(1, cs.g / G_REF)) * (1 - nf)).toFixed(2));
      sunDisc.setAttribute('cx', sx.toFixed(1));
      sunDisc.setAttribute('cy', sy.toFixed(1));
      sunDisc.setAttribute('fill', col);
      sunDisc.setAttribute('opacity', (1 - nf).toFixed(2));
      sunCore.setAttribute('cx', sx.toFixed(1));
      sunCore.setAttribute('cy', sy.toFixed(1));
      sunCore.setAttribute('opacity', (0.85 * (1 - nf)).toFixed(2));
      /* Trăng ở cùng vùng trời, hơi nhô lên khi hiện dần; mặt trời mờ đi đồng thời. */
      moonG2.setAttribute('transform', 'translate(' + sx.toFixed(1) + ' ' + (sy + (1 - nf) * 6).toFixed(1) + ')');
      moonG2.setAttribute('opacity', nf.toFixed(2));
    }
    roofNight.setAttribute('opacity', (0.42 * nf).toFixed(2));
    var nangEl = document.getElementById('nang');
    if (nangEl) {
      nangEl.style.setProperty('--night-f', nf.toFixed(3));
      nangEl.setAttribute('data-night', nf > 0.5 ? '1' : '0');
    }
    panels.forEach(function (pn, i) {
      var on = lit && nf < 0.6 && !shaded.has(i) && !ex.has(i);
      if (pn.litOn !== on) { pn.litOn = on; pn.lit.setAttribute('class', on ? 'pv-lit' : 'pv-lit off'); }
    });
    roof.setAttribute('data-irr', String(Math.round(cs.g)));
    roof.setAttribute('data-alt', pos.alt.toFixed(1));
    SUN = { alt: pos.alt, az: pos.az, g: cs.g, dni: cs.dni, am: cs.am, alpha: alpha, color: col, lit: lit, night: nf,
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

  // --- Chỗ duy nhất hiển thị giờ và số tấm bị che ---
  var stageCount = document.getElementById('stage-count');
  var chipTime = document.getElementById('chip-time');
  var chipNum = document.getElementById('chip-num');
  var chipLabel = document.getElementById('chip-label');
  function renderStage(pos, shaded, idxs) {
    if (!stageCount) return;
    if (chipTime && chipNum && chipLabel) {
      chipTime.textContent = fmtTime(state.t);
      if (pos.alt > 0.5) {
        chipNum.textContent = String(shaded.size);
        chipNum.style.display = '';
        chipLabel.textContent = pick({ vi: 'trong ' + idxs.length + ' tấm đang bị che', en: 'of ' + idxs.length + ' modules shaded' });
      } else {
        chipNum.style.display = 'none';
        chipLabel.textContent = state.t >= 12
          ? pick({ vi: 'Mặt trời đã lặn — pin lưu trữ cấp điện', en: 'Sun has set — battery storage takes over' })
          : pick({ vi: 'Mặt trời chưa lên — pin lưu trữ cấp điện', en: 'Sun not up yet — battery storage takes over' });
      }
    } else {
      stageCount.textContent = pos.alt > 0.5
        ? fmtTime(state.t) + ' · ' + shaded.size + pick({ vi: ' trong ' + idxs.length + ' tấm đang bị che', en: ' of ' + idxs.length + ' modules shaded' })
        : fmtTime(state.t) + (state.t >= 12 ? pick({ vi: ' · Mặt trời đã lặn — pin lưu trữ cấp điện', en: ' · Sun has set — battery storage takes over' }) : pick({ vi: ' · Mặt trời chưa lên — pin lưu trữ cấp điện', en: ' · Sun not up yet — battery storage takes over' }));
    }
  }
  // --- Một dòng kết luận bằng lời thường, số lấy từ mô hình ---
  function renderTakeaway(pos, shaded, idxs, exFull) {
    var el = document.getElementById('nang-takeaway');
    var lab = document.getElementById('season-label');
    if (lab) lab.textContent = seasonLabel(state.day);
    var sec = document.getElementById('nang');
    if (sec) sec.setAttribute('data-season', state.day);
    if (!el) return;
    var txt;
    if (pos.alt <= 0.5) {
      txt = state.t >= 12
        ? pick({ vi: 'Mặt trời đã lặn — ban đêm pin lưu trữ giữ điện cho nhà.', en: 'The sun has set — at night, battery storage keeps the home powered.' })
        : pick({ vi: 'Mặt trời chưa lên — bóng sẽ chạy qua mái khi nắng lên.', en: 'The sun is not up yet — shadows will cross the roof as it rises.' });
    } else if (state.layout === 'avoid') {
      txt = pick({ vi: 'Cách xếp này bỏ những chỗ hay bị che vào giờ nắng chính 9–15 giờ, nên ít tấm hơn nhưng tấm còn lại được nắng tốt hơn.', en: 'This layout drops the spots often shaded in the main sun hours, 9:00–15:00, so there are fewer modules but the rest get better sun.' });
    } else {
      txt = pick({ vi: 'Bấm “Xếp tránh bóng” để bỏ những chỗ hay bị che vào giờ nắng chính 9–15 giờ.', en: 'Tap “Avoid shade” to drop the spots often shaded in the main sun hours, 9:00–15:00.' });
    }
    el.textContent = txt;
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
          'class': 'shadow', filter: 'url(#soft-shadow)'
        }, gShadow);
      });
    }
    panels.forEach(function (p, i) {
      p.node.setAttribute('class', ex.has(i) ? 'pv removed' : (shaded.has(i) ? 'pv shaded' : 'pv'));
      p.node.style.fill = '';
    });
    renderLight(pos, getDayN(), shaded, ex);
    renderStage(pos, shaded, idxs);

    if (pos.alt <= 0.5) {
      statusEl.textContent = fmtTime(state.t) + pick({ vi: '. Mặt trời đang ở dưới đường chân trời.', en: '. The sun is below the horizon.' });
    } else {
      var ft = fmtTime(state.t), al = Math.round(pos.alt), dn = dirNameL(pos.az), ns = shaded.size, nt = idxs.length;
      statusEl.textContent = pick({
        vi: ft + '. Mặt trời cao ' + al + '°, ở hướng ' + dn + '. ' + ns + ' trong ' + nt + ' tấm đang bị che.',
        en: ft + '. The sun is ' + al + '° high, toward the ' + dn + '. ' + ns + ' of ' + nt + ' modules are shaded.'
      });
    }
    renderTakeaway(pos, shaded, idxs, excludedFor(state.city));
  }

  document.querySelectorAll('input[name="city"], input[name="day"], input[name="layout"]').forEach(function (inp) {
    inp.addEventListener('change', function () {
      if (inp.checked) { state[inp.name] = inp.value; render(); }
    });
  });
  /* v3.15: thanh kéo giờ — cập nhật bóng ngay khi kéo (gộp theo khung hình), bong bóng giờ trên nút kéo,
     kéo bằng ngón tay ở mọi điểm trên rãnh, và trên màn hẹp đặt thanh kéo ngay dưới hình mái nhà. */
  var tWrap = tInput.closest('.time');
  var tMin = parseFloat(tInput.min), tMax = parseFloat(tInput.max), tStep = parseFloat(tInput.step) || 0.25;
  var THUMB = 28;
  var rafId = 0;
  function syncThumb() {
    var frac = (parseFloat(tInput.value) - tMin) / (tMax - tMin);
    tInput.style.setProperty('--fill', (frac * 100).toFixed(2) + '%');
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
  /* v3.18: tự chạy chậm (vô vi). Một ngày 05:15 → 18:45, thanh kéo chạy theo.
     Khoảng giờ mở rộng để mặt trời lặn thật (dưới -1°) ở cả 4 mùa × 3 vùng:
     hạ chí Hà Nội mặt trời lặn muộn nhất (~18:38), nên cuối ngày mùa nào cũng chuyển sang trăng;
     đầu ngày 05:15 cũng còn tối ở mọi mùa, trăng mờ dần khi mặt trời mọc.
     Chạm, kéo, bấm phím trên thanh kéo hoặc đổi vùng / ngày / cách xếp: tạm dừng, tự chạy lại sau 8 giây không chạm.
     Nút “Tạm dừng” giữ dừng cho đến khi bấm “Tự chạy”. prefers-reduced-motion: không tự chạy (vẫn bấm “Tự chạy” được).
     Chỉ chạy khi mục Nắng & bóng đang trên màn hình và thẻ không bị ẩn. Vẽ lại tối đa khoảng 20 lần mỗi giây. */
  var playBtn = document.getElementById('t-play');
  var nangSec = document.getElementById('nang') || roofSvg;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var AUTO = { on: !reduceMotion, manualOff: reduceMotion, idle: 0, raf: 0, last: 0, lastDraw: 0, hold: 0, seen: false,
               HOURS_PER_MS: 12 / 14000, IDLE_MS: 8000, HOLD_MS: 1600, FRAME_MS: 50 };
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
    if (AUTO.hold <= 0 && state.t >= tMax) {
      var si = 0;
      SEASONS.forEach(function (sv, i) { if (sv.key === state.day) si = i; });
      state.day = SEASONS[(si + 1) % SEASONS.length].key;
      document.querySelectorAll('input[name="day"]').forEach(function (inp) { inp.checked = inp.value === state.day; });
      state.t = tMin; tInput.value = String(tMin); syncThumb(); render();
    }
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
    document.querySelectorAll('input[name="day"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        if (!inp.checked) return;
        clearTimeout(AUTO.idle); AUTO.idle = 0;
        AUTO.on = false; AUTO.manualOff = true;
        autoStop();
      });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { AUTO.seen = es[0].isIntersecting; if (AUTO.seen) autoStart(); }, { threshold: 0.15 }).observe(nangSec);
    } else { AUTO.seen = true; }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) autoStart(); });
    setPlayUi();
    if (autoRunning()) enterAuto();
    window.__ANDUOR_AUTO = { state: function () { return { on: AUTO.on, running: autoRunning() && !!AUTO.raf, idle: !!AUTO.idle, t: state.t, day: state.day, layout: state.layout, city: state.city, value: tInput.value, step: tInput.step, seen: AUTO.seen, reduce: reduceMotion }; },
      IDLE_MS: AUTO.IDLE_MS, setIdle: function (ms) { AUTO.IDLE_MS = ms; } };
  }
  render();
  syncThumb();
  /* Cho bộ thử: tính số liệu mà không đổi giao diện. */
  window.__ANDUOR_SUNMODEL = { sunPos: sunPos, clearSky: clearSky, cities: CITIES, days: DAYS, dayN: DAY_N, lightColor: lightColor };


  document.addEventListener('anduor-lang', function () {
    refreshBi();
    render();
  });
})();
