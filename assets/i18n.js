/* Chi hai ngon ngu (vi, en) - ban lam viec cho repo Khao-Sat-Site-Survey.
   Tu dien JA/ZH/KO da luoc bo; muon lam lai cac tieng do thi lay lai
   tu repo goc ANDUOR-Energy/anduor-website (assets/i18n.js, v3.21). */
(function () {
  'use strict';
  var LANGS = ['vi', 'en'];
  function cur() { var l = document.documentElement.getAttribute('data-lang'); return LANGS.indexOf(l) >= 0 ? l : 'vi'; }
  function tr(en, l) { return null; }
  function t(en, vi, l) {
    l = l || cur();
    if (l === 'en') return en;
    return vi;
  }
  /* Chon theo doi tuong {vi, en}. */
  function pick(o, l) { l = l || cur(); return o[l] != null ? o[l] : (o.en != null ? o.en : o.vi); }
  function htmlLang(l) { return l; }
  window.ANDUOR_I18N = { LANGS: LANGS, cur: cur, t: t, tr: tr, pick: pick, htmlLang: htmlLang };
})();
