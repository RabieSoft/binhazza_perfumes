(function () {
  "use strict";
  var S = window.SHOP, P = window.PRODUCTS;
  var $ = function (s) { return document.querySelector(s); };
  var view = $("#view"), sheet = $("#sheet"), scrim = $("#scrim");

  /* ---------- storage ---------- */
  function load(k, d) { try { var v = localStorage.getItem("bh_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem("bh_" + k, JSON.stringify(v)); } catch (e) {} }
  var st = {
    tab: "home", cat: "all", q: "",
    cart: load("cart", []),        // [{id, vi, qty}]
    favs: load("favs", []),
    orders: load("orders", []),
    profile: load("profile", { name: "", phone: "", address: "" }),
    ws: load("ws", false),         // وضع الجملة
    cur: load("cur", "YER"),       // العملة المعروضة: YER | SAR
    mode: "delivery", coupon: "", gift: false, note: "", pay: "cod"
  };

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  /* ---------- currency (يمني / سعودي) ---------- */
  var RATE = 0; // كم ريال يمني = 1 ريال سعودي
  function calcRate() {
    if (S.rate > 0) { RATE = +S.rate; return; }
    var r = [];
    P.forEach(function (p) { (p.variants || []).forEach(function (v) { if (v.price > 0 && v.sar > 0) r.push(v.price / v.sar); }); });
    r.sort(function (a, b) { return a - b; });
    RATE = r.length ? r[Math.floor(r.length / 2)] : 0;
  }
  function CUR() { return st.cur === "SAR" && RATE > 0 ? "SAR" : "YER"; }
  function other(c) { return c === "SAR" ? "YER" : "SAR"; }
  function dec(n) { var x = Math.round(n * 100) / 100; return (x === Math.round(x) ? Math.round(x) : x).toLocaleString("en-US", { maximumFractionDigits: 2 }); }
  function money(n, c) { c = c || CUR(); return c === "SAR" ? dec(n) + " ر.س" : Math.round(n).toLocaleString("en-US") + " ر.ي"; }
  function conv(yer, c) { return c === "SAR" ? (RATE ? yer / RATE : yer) : yer; }
  /* ---------- payments ---------- */
  function copyText(t) {
    function fb() { var a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); toast("تم نسخ رقم الحساب"); } catch (e) { toast("تعذّر النسخ"); } document.body.removeChild(a); }
    try { navigator.clipboard.writeText(t).then(function () { toast("تم نسخ رقم الحساب"); }, fb); } catch (e) { fb(); }
  }
  function pays() { return (S.payments || []).filter(function (a) { return a && a.number; }); }
  function payLabel(a) { return a.bank + (a.cur === "SAR" ? " — ريال سعودي" : a.cur === "YER" ? " — ريال يمني" : ""); }
  function acct(a, amountHTML) {
    return '<div class="acct"><div class="acct-h"><b>' + esc(a.bank) + "</b>" + (a.cur ? '<span class="cb">' + (a.cur === "SAR" ? "ريال سعودي" : "ريال يمني") + "</span>" : "") + "</div>" +
      '<div class="acct-n" dir="ltr">' + esc(a.number) + "</div>" + (a.holder ? '<div class="acct-o">باسم: ' + esc(a.holder) + "</div>" : "") +
      (amountHTML || "") + '<button class="btn dark" data-copy="' + esc(a.number) + '">نسخ رقم الحساب</button></div>';
  }
  function vis() { return P.filter(function (p) { return !p.hidden; }); }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  function catName(id) { for (var i = 0; i < S.categories.length; i++) if (S.categories[i].id === id) return S.categories[i].name; return ""; }
  function unitIn(p, vi, c) {
    var v = p.variants[vi] || p.variants[0], w = st.ws && v.wholesale;
    var yer = w ? v.wholesale : v.price, sar = w ? v.wsar : v.sar;
    if (c === "SAR") return sar > 0 ? sar : (RATE ? yer / RATE : yer);
    return yer > 0 ? yer : (sar > 0 && RATE ? sar * RATE : 0);
  }
  function unit(p, vi) { return unitIn(p, vi, CUR()); }
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 2000); }
  function go(url) { window.location.href = url; }
  function cartCount() { return st.cart.reduce(function (a, l) { return a + l.qty; }, 0); }

  /* ---------- catalog (remote / draft) ---------- */
  var SKEYS = ["whatsapp", "phones", "address", "tagline", "deliveryFee", "freeDeliveryOver", "giftWrapFee", "coupons", "announce", "rate", "payments"];
  function applyCatalog(c) {
    if (!c) return;
    if (c.products && c.products.length) P = c.products;
    if (c.settings) SKEYS.forEach(function (k) { if (c.settings[k] !== undefined) S[k] = c.settings[k]; });
    calcRate();
  }
  function getCatalog() {
    var set = {}; SKEYS.forEach(function (k) { set[k] = S[k]; });
    return { updated: Date.now(), settings: set, products: P };
  }
  function fetchRemote() {
    var r = S.remote;
    if (!r || !r.repo || r.repo.indexOf("__") === 0 || load("draft", null)) return;
    var url = "https://raw.githubusercontent.com/" + r.repo + "/" + r.branch + "/" + r.file + "?t=" + Date.now();
    fetch(url, { cache: "no-store" }).then(function (x) { return x.ok ? x.json() : null; }).then(function (c) {
      if (c && c.products) { save("remote", c); applyCatalog(c); render(); }
    }).catch(function () {});
  }

  /* ---------- product art (inline SVG) ---------- */
  function art(p, size) {
    if (p.img) return '<img class="photo" src="' + esc(p.img) + '" alt="' + esc(p.name) + '">';
    var h = p.hue || 40, a = "hsl(" + h + ",55%,38%)", b = "hsl(" + h + ",60%,62%)", g = "g" + p.id + (size || "");
    var defs = '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + b + '"/><stop offset="1" stop-color="' + a + '"/></linearGradient></defs>';
    var gold = "#c39a45", ink = "#16120e", body = "url(#" + g + ")", s = p.shape;
    var inner;
    if (s === "bag") inner = '<path d="M30 40h60l8 62H22z" fill="' + body + '"/><path d="M44 40v-8a16 16 0 0132 0v8" fill="none" stroke="' + ink + '" stroke-width="5"/><rect x="52" y="62" width="16" height="10" rx="2" fill="' + gold + '"/>';
    else if (s === "dryer") inner = '<rect x="18" y="26" width="70" height="36" rx="16" fill="' + body + '"/><rect x="82" y="32" width="14" height="24" rx="4" fill="' + ink + '"/><path d="M44 62l-8 40h18l6-40z" fill="' + ink + '"/><circle cx="40" cy="44" r="6" fill="' + gold + '"/>';
    else if (s === "gift") inner = '<rect x="22" y="48" width="76" height="56" rx="6" fill="' + body + '"/><rect x="18" y="36" width="84" height="18" rx="5" fill="' + ink + '"/><rect x="54" y="36" width="12" height="68" fill="' + gold + '"/><path d="M60 36c-6-16-22-14-18-6s18 6 18 6zm0 0c6-16 22-14 18-6s-18 6-18 6z" fill="none" stroke="' + gold + '" stroke-width="4"/>';
    else if (s === "ring") inner = '<circle cx="60" cy="72" r="26" fill="none" stroke="' + gold + '" stroke-width="9"/><path d="M60 38l9 10-9 10-9-10z" fill="' + body + '"/>';
    else if (s === "oud") inner = '<path d="M34 70h52c0 20-12 32-26 32S34 90 34 70z" fill="' + body + '"/><rect x="28" y="64" width="64" height="8" rx="4" fill="' + ink + '"/><path d="M52 52c-8-8 8-12 0-22M68 52c-8-8 8-12 0-22" fill="none" stroke="' + gold + '" stroke-width="4" stroke-linecap="round"/>';
    else inner = '<rect x="48" y="14" width="24" height="16" rx="3" fill="' + ink + '"/><rect x="54" y="30" width="12" height="10" fill="' + gold + '"/><rect x="30" y="40" width="60" height="70" rx="14" fill="' + body + '"/><rect x="40" y="58" width="40" height="26" rx="4" fill="#ffffff55"/><path d="M42 50c6-4 30-4 36 0" stroke="#fff6" stroke-width="3" fill="none"/>';
    return '<svg viewBox="0 0 120 120" aria-hidden="true">' + defs + inner + "</svg>";
  }

  /* ---------- cards ---------- */
  function priceHTML(p) {
    var v = p.variants[0], pr = unit(p, 0), multi = p.variants.length > 1;
    var c = CUR(), h = (multi ? "<small>من</small>" : "") + money(pr);
    if (p.oldPrice && !st.ws) h += "<s>" + money(conv(p.oldPrice, c)) + "</s>";
    if (st.ws && v.wholesale) h += '<span class="ws">جملة</span>';
    if (RATE > 0) h += '<span class="alt">≈ ' + money(unitIn(p, 0, other(c)), other(c)) + "</span>";
    return h;
  }
  function card(p) {
    var isFav = st.favs.indexOf(p.id) > -1;
    var tag = p.soldOut ? '<span class="tag sold">نفد</span>' : p.badge ? '<span class="tag">' + esc(p.badge) + "</span>" : (p.isNew ? '<span class="tag new">جديد</span>' : "");
    return '<div class="card" data-open="' + p.id + '" role="button" tabindex="0"><div class="art">' + art(p, "c") + tag +
      '<button class="fav' + (isFav ? " on" : "") + '" data-fav="' + p.id + '" aria-label="مفضلة"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg></button></div>' +
      '<div class="info"><span class="nm">' + esc(p.name) + '</span><span class="cat">' + esc(catName(p.cat)) + '</span><div class="price">' + priceHTML(p) + "</div></div></div>";
  }
  function filtered() {
    var q = st.q.trim().toLowerCase();
    return vis().filter(function (p) {
      if (st.cat !== "all" && p.cat !== st.cat) return false;
      if (!q) return true;
      return (p.name + " " + p.desc + " " + catName(p.cat) + " " + (p.brand || "")).toLowerCase().indexOf(q) > -1;
    });
  }

  /* ---------- views ---------- */
  function chipsHTML() {
    var h = '<div class="chips"><button class="chip' + (st.cat === "all" ? " on" : "") + '" data-cat="all">الكل</button>';
    S.categories.forEach(function (c) { h += '<button class="chip' + (st.cat === c.id ? " on" : "") + '" data-cat="' + c.id + '">' + esc(c.name) + "</button>"; });
    return h + "</div>";
  }
  function gridHTML(list) {
    if (!list.length) return '<div class="empty"><b>لا توجد نتائج</b>جرّب كلمة أخرى أو اختر قسمًا مختلفًا.</div>';
    return '<div class="grid">' + list.map(card).join("") + "</div>";
  }
  function viewHome() {
    var list = filtered(), searching = st.q.trim().length > 0;
    var h = "";
    if (S.announce) h += '<div class="ann">' + esc(S.announce) + "</div>";
    if (!searching && st.cat === "all") {
      h += '<div class="hero"><h1>' + esc(S.name) + "</h1><p>" + esc(S.tagline) + '</p><button class="btn" data-go="shop">تسوّق الآن</button></div>';
      var nw = vis().filter(function (p) { return p.isNew || p.badge; }).slice(0, 6);
      h += '<div class="sec"><div class="sec-h"><h2>وصل حديثًا وعروض</h2></div><div class="grid">' + nw.map(card).join("") + "</div></div>";
      h += '<div class="sec"><div class="sec-h"><h2>كل المنتجات</h2></div>' + chipsHTML() + gridHTML(list) + "</div>";
    } else {
      h += '<div class="sec">' + chipsHTML() + gridHTML(list) + "</div>";
    }
    return h;
  }
  var catColors = ["linear-gradient(135deg,#2b2118,#4a3828)", "linear-gradient(135deg,#7a2236,#a23049)", "linear-gradient(135deg,#5a3d1a,#9a6b25)", "linear-gradient(135deg,#1f3b4d,#2f6078)", "linear-gradient(135deg,#3f3d1c,#6b6a2c)", "linear-gradient(135deg,#3d2a5a,#5f428e)", "linear-gradient(135deg,#5a2d2d,#8a4545)", "linear-gradient(135deg,#1f4a3c,#2f7a60)"];
  function viewCats() {
    var h = '<div class="catgrid">';
    S.categories.forEach(function (c, i) {
      var n = vis().filter(function (p) { return p.cat === c.id; }).length;
      h += '<button class="catbox" data-cat-go="' + c.id + '" style="background:' + catColors[i % catColors.length] + '">' + esc(c.name) + "<small>" + n + " منتج</small></button>";
    });
    return h + "</div>";
  }
  function viewFavs() {
    var list = vis().filter(function (p) { return st.favs.indexOf(p.id) > -1; });
    if (!list.length) return '<div class="empty"><b>المفضلة فارغة</b>اضغط على القلب في أي منتج لحفظه هنا.</div>';
    return '<div class="page"><h2>المفضلة</h2></div>' + gridHTML(list);
  }

  function totals(c) {
    c = c || CUR();
    var sub = 0, i, l, p, r2 = function (x) { return Math.round(x * 100) / 100; };
    for (i = 0; i < st.cart.length; i++) { l = st.cart[i]; p = byId(l.id); if (p) sub += unitIn(p, l.vi, c) * l.qty; }
    sub = r2(sub);
    var pct = S.coupons[st.coupon] || 0, disc = r2(sub * pct / 100);
    var after = sub - disc;
    var ship = st.mode === "delivery" && sub > 0 ? (after >= conv(S.freeDeliveryOver, c) ? 0 : r2(conv(S.deliveryFee, c))) : 0;
    var gift = st.gift && sub > 0 ? r2(conv(S.giftWrapFee, c)) : 0;
    return { sub: sub, pct: pct, disc: disc, ship: ship, gift: gift, total: r2(after + ship + gift) };
  }
  function viewCart() {
    if (!st.cart.length) return '<div class="empty"><b>سلتك فارغة</b>أضف عطرك المفضل وسنجهّز لك الطلب.<br><br><button class="btn" data-tab-go="home">تصفّح المنتجات</button></div>';
    var h = '<div class="page"><h2>سلة المشتريات</h2>';
    st.cart.forEach(function (l, i) {
      var p = byId(l.id); if (!p) return;
      var v = p.variants[l.vi] || p.variants[0];
      h += '<div class="line"><div class="art">' + art(p, "l" + i) + '</div><div class="mid"><b>' + esc(p.name) + "</b><small>" + esc(v.label) + (st.ws && v.wholesale ? " — سعر الجملة" : "") + "</small>" +
        '<div class="row"><div class="qty"><button data-q="' + i + ':-1" aria-label="إنقاص">−</button><b>' + l.qty + '</b><button data-q="' + i + ':1" aria-label="زيادة">+</button></div><b>' + money(unit(p, l.vi) * l.qty) + '</b></div>' +
        '<button class="rm" data-rm="' + i + '">حذف</button></div></div>';
    });
    var t = totals();
    h += '<div class="box"><h4>كود الخصم</h4><div class="coupon"><input id="cpn" placeholder="مثال: JUMAA" value="' + esc(st.coupon) + '"><button class="btn dark" data-act="coupon">تطبيق</button></div></div>';
    h += '<div class="box"><h4>طريقة الاستلام</h4><div class="seg"><button data-mode="delivery" class="' + (st.mode === "delivery" ? "on" : "") + '">توصيل</button><button data-mode="pickup" class="' + (st.mode === "pickup" ? "on" : "") + '">استلام من المحل</button></div>' +
      '<label class="check"><input type="checkbox" id="gift"' + (st.gift ? " checked" : "") + '> تغليف هدية (+' + money(conv(S.giftWrapFee, CUR())) + ")</label></div>";
    var pl = pays(), cur = CUR();
    if (pl.length) {
      var sel2 = st.pay !== "cod" && pl[+st.pay] ? +st.pay : -1;
      if (sel2 < 0) st.pay = "cod";
      h += '<div class="box"><h4>طريقة الدفع</h4><div class="pays"><button data-pay="cod" class="' + (st.pay === "cod" ? "on" : "") + '">الدفع عند الاستلام</button>' +
        pl.map(function (a, i) { return '<button data-pay="' + i + '" class="' + (st.pay === String(i) ? "on" : "") + '">' + esc(payLabel(a)) + "</button>"; }).join("") + "</div>";
      if (sel2 > -1) {
        var a = pl[sel2], ac = a.cur || cur, tt = totals(ac).total;
        h += acct(a, '<div class="acct-amt">المبلغ المطلوب تحويله: <b>' + money(tt, ac) + "</b></div>") + '<p class="hint">بعد التحويل أرسل الطلب ثم صورة الإيصال على واتساب لتأكيده.</p>';
      }
      h += "</div>";
    }
    h += '<div class="box"><h4>بيانات الطلب</h4>' +
      '<label class="field"><span>الاسم</span><input id="fName" value="' + esc(st.profile.name) + '" autocomplete="name"></label>' +
      '<label class="field"><span>رقم الجوال</span><input id="fPhone" type="tel" inputmode="tel" value="' + esc(st.profile.phone) + '" autocomplete="tel"></label>' +
      (st.mode === "delivery" ? '<label class="field"><span>العنوان</span><textarea id="fAddr" rows="2">' + esc(st.profile.address) + "</textarea></label>" : "") +
      '<label class="field"><span>ملاحظات (اختياري)</span><textarea id="fNote" rows="2">' + esc(st.note) + "</textarea></label></div>";
    h += '<div class="box"><div class="sumrow"><span>المجموع</span><span>' + money(t.sub) + "</span></div>" +
      (t.disc ? '<div class="sumrow"><span>خصم ' + t.pct + '%</span><span class="neg">-' + money(t.disc) + "</span></div>" : "") +
      (st.mode === "delivery" ? '<div class="sumrow"><span>التوصيل</span><span>' + (t.ship ? money(t.ship) : "مجاني") + "</span></div>" : "") +
      (t.gift ? '<div class="sumrow"><span>تغليف هدية</span><span>' + money(t.gift) + "</span></div>" : "") +
      '<div class="sumrow t"><span>الإجمالي</span><span>' + money(t.total) + "</span></div></div>";
    h += '<button class="btn wa block" data-act="order">إرسال الطلب عبر واتساب</button><p style="text-align:center;color:var(--mute);font-size:12.5px">سيتواصل معك المحل لتأكيد الطلب والدفع عند الاستلام.</p></div>';
    return h;
  }

  function viewMore() {
    var h = '<div class="page"><h2>خدماتنا</h2>';
    h += '<div class="box toggle"><div><b>وضع تاجر الجملة</b><small>عرض أسعار الجملة في كل المنتجات</small></div><button class="sw' + (st.ws ? " on" : "") + '" data-act="ws" role="switch" aria-checked="' + st.ws + '" aria-label="وضع الجملة"></button></div>';
    h += '<div class="svc">' +
      svc("wa", "اطلب عبر واتساب", "استفسار أو طلب خاص", '<path d="M4 20l1.4-4.2A8 8 0 118 18.7z"/>') +
      svc("call", "اتصل بنا", "أرقام المحل", '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>') +
      svc("map", "موقع المحل", S.address, '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>') +
      svc("wedding", "تجهيز الأعراس", "اطلب عرض سعر", '<circle cx="9" cy="14" r="5"/><circle cx="15.500" cy="14" r="5"/><path d="M8 5l1.500 3M16 5l-1.500 3"/>') +
      svc("gift", "تغليف الهدايا", "نغلّف هديتك بأناقة", '<rect x="4" y="9" width="16" height="11" rx="1.500"/><path d="M3 6h18v3H3zM12 6v14M12 6c-3-4-7-2-5 0M12 6c3-4 7-2 5 0"/>') +
      svc("orders", "طلباتي السابقة", st.orders.length + " طلب", '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>') +
      svc("pay", "طرق الدفع", pays().length + " حسابات بنكية", '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>') +
      svc("about", "عن التطبيق", "الإصدار " + S.version, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>') +
      "</div>";
    h += '<div class="box" style="margin-top:14px"><h4>معلومات المحل</h4><div style="font-size:13.5px;color:var(--mute);line-height:1.9">' + esc(S.tagline) + "<br>" + esc(S.address) + "<br>" + S.phones.map(function (n) { return '<span dir="ltr">' + esc(n) + "</span>"; }).join(" — ") + "</div></div>" +
      '<p class="copy">جميع الحقوق محفوظة لدى ' + esc(S.dev.name) + "</p></div>";
    return h;
  }
  function svc(id, title, sub, path) {
    return '<button data-svc="' + id + '"><svg viewBox="0 0 24 24">' + path + "</svg><b>" + esc(title) + "</b><small>" + esc(sub) + "</small></button>";
  }

  function render() {
    var v = st.tab === "home" ? viewHome() : st.tab === "cats" ? viewCats() : st.tab === "favs" ? viewFavs() : st.tab === "cart" ? viewCart() : viewMore();
    view.innerHTML = v;
    document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === st.tab); });
    var n = cartCount(), c = $("#cartCount"); c.textContent = n; c.hidden = n === 0;
    var cp = $("#btnCur"); cp.hidden = !(RATE > 0); cp.textContent = CUR() === "SAR" ? "ر.س" : "ر.ي";
  }
  function setTab(t) { st.tab = t; if (t !== "home") { st.q = ""; $("#q").value = ""; $("#searchbar").hidden = true; } render(); window.scrollTo(0, 0); }

  /* ---------- sheet: product ---------- */
  var sel = { id: 0, vi: 0, qty: 1 };
  function openProduct(id) {
    var p = byId(id); if (!p) return;
    sel = { id: id, vi: 0, qty: 1 };
    drawProduct();
    scrim.hidden = false; sheet.hidden = false; sheet.scrollTop = 0;
    try { history.pushState({ sheet: 1 }, ""); } catch (e) {}
  }
  function drawProduct() {
    var p = byId(sel.id), isFav = st.favs.indexOf(p.id) > -1;
    var h = '<div class="grab"></div><div class="art">' + art(p, "s") + (p.badge ? '<span class="tag">' + esc(p.badge) + "</span>" : "") +
      '<button class="fav' + (isFav ? " on" : "") + '" data-fav="' + p.id + '" aria-label="مفضلة"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg></button></div>';
    h += '<div class="pd"><h3>' + esc(p.name) + '</h3><div class="sub">' + esc(p.brand || "") + " · " + esc(catName(p.cat)) + "</div><p>" + esc(p.desc) + "</p>";
    if (p.variants.length > 1 || p.variants[0].label !== "قطعة") {
      h += '<div class="lbl">اختر الحجم / الخيار</div><div class="opts">';
      p.variants.forEach(function (v, i) { h += '<button class="opt' + (i === sel.vi ? " on" : "") + '" data-vi="' + i + '"><b>' + esc(v.label) + "</b><span>" + money(unit(p, i)) + "</span>" + (RATE > 0 ? "<span class=\"alt\">≈ " + money(unitIn(p, i, other(CUR())), other(CUR())) + "</span>" : "") + "</button>"; });
      h += "</div>";
    }
    if (p.notes) h += '<div class="lbl">مكوّنات العطر</div><div class="notes"><div><b>القمة</b>' + esc(p.notes.top) + "</div><div><b>القلب</b>" + esc(p.notes.heart) + "</div><div><b>القاعدة</b>" + esc(p.notes.base) + "</div></div>";
    if (p.specs && p.specs.length) { h += '<div class="lbl">المواصفات</div><div class="specs">'; p.specs.forEach(function (s) { h += "<div><span>" + esc(s[0]) + "</span><b>" + esc(s[1]) + "</b></div>"; }); h += "</div>"; }
    h += "</div>";
    var total = unit(p, sel.vi) * sel.qty;
    h += '<div class="buy"><div class="qty"><button data-sq="-1" aria-label="إنقاص">−</button><b>' + sel.qty + '</b><button data-sq="1" aria-label="زيادة">+</button></div><button class="btn" data-act="add"' + (p.soldOut ? " disabled" : "") + ">" + (p.soldOut ? "غير متوفر حاليًا" : "أضف للسلة · " + money(total)) + "</button></div>";
    sheet.innerHTML = h;
  }
  function closeSheet(fromPop) {
    if (sheet.hidden) return;
    sheet.hidden = true; scrim.hidden = true;
    if (!fromPop) { try { if (history.state && history.state.sheet) history.back(); } catch (e) {} }
  }
  window.addEventListener("popstate", function () { closeSheet(true); });

  /* ---------- sheet: simple panels ---------- */
  function openPanel(html) {
    sheet.innerHTML = '<div class="grab"></div><div class="pd">' + html + "</div>";
    scrim.hidden = false; sheet.hidden = false; sheet.scrollTop = 0;
    try { history.pushState({ sheet: 1 }, ""); } catch (e) {}
  }
  function panelOrders() {
    var h = "<h3>طلباتي السابقة</h3>";
    if (!st.orders.length) h += '<p class="sub">لا توجد طلبات بعد.</p>';
    st.orders.slice().reverse().forEach(function (o) {
      h += '<div class="box"><b>طلب رقم ' + esc(o.no) + '</b><div class="sub">' + esc(o.date) + "</div>" +
        o.items.map(function (i) { return '<div class="orderline"><span>' + esc(i.name) + " (" + esc(i.label) + ") × " + i.qty + "</span><span>" + money(i.sum, o.cur || "YER") + "</span></div>"; }).join("") +
        '<div class="sumrow t"><span>الإجمالي</span><span>' + money(o.total, o.cur || "YER") + "</span></div></div>";
    });
    openPanel(h);
  }
  function panelAbout() {
    openPanel('<div class="about"><img src="img/logo.png" alt=""><h3>' + esc(S.name) + "</h3><p class=\"sub\">الإصدار " + esc(S.version) + "</p>" +
      "<p>تطبيق متجر بن هزاع للعطور: تصفّح المنتجات بالريال اليمني أو السعودي، واطلب مباشرة عبر واتساب.</p>" +
      '<div class="box"><b>جميع الحقوق محفوظة</b><br>لدى ' + esc(S.dev.name) + '<br><span class="sub">للتواصل واتساب: <span dir="ltr">' + esc(S.dev.display) + "</span></span></div>" +
      '<button class="btn wa block" data-act="devwa">تواصل مع ' + esc(S.dev.name) + " عبر واتساب</button></div>");
  }
  function panelPay() {
    var pl = pays(), h = "<h3>طرق الدفع</h3><p class=\"sub\">الدفع عند الاستلام أو التحويل لأحد الحسابات التالية، ثم أرسل صورة الإيصال على واتساب.</p>";
    if (!pl.length) h += '<p class="sub">لا توجد حسابات مضافة.</p>';
    pl.forEach(function (a) { h += acct(a); });
    openPanel(h);
  }
  function panelCall() {
    var h = "<h3>اتصل بنا</h3>";
    S.phones.forEach(function (n) { h += '<a class="btn ghost block" style="margin-bottom:8px;text-decoration:none" href="tel:' + esc(n) + '"><span dir="ltr">' + esc(n) + "</span></a>"; });
    openPanel(h);
  }
  function panelWedding() {
    openPanel('<h3>تجهيز الأعراس</h3><p class="sub">اكتب تفاصيل مناسبتك وسنرسل لك عرض سعر على واتساب.</p>' +
      '<label class="field"><span>الاسم</span><input id="wName" value="' + esc(st.profile.name) + '"></label>' +
      '<label class="field"><span>تاريخ المناسبة</span><input id="wDate" placeholder="مثال: 15 رجب"></label>' +
      '<label class="field"><span>ما تحتاجه (توزيعات، بخور، عطور…)</span><textarea id="wNeed" rows="3"></textarea></label>' +
      '<button class="btn wa block" data-act="wedding">إرسال الطلب عبر واتساب</button>');
  }

  /* ---------- order ---------- */
  function sendWA(text) { go("https://wa.me/" + S.whatsapp + "?text=" + encodeURIComponent(text)); }
  function payText(c) {
    var pl = pays(), a = st.pay !== "cod" ? pl[+st.pay] : null;
    return a ? "تحويل بنكي — " + payLabel(a) + " (حساب " + a.number + ")" + (a.cur && a.cur !== c ? " — المبلغ " + money(totals(a.cur).total, a.cur) : "") : "عند الاستلام";
  }
  function sendOrder() {
    var name = ($("#fName").value || "").trim(), phone = ($("#fPhone").value || "").trim();
    var addr = st.mode === "delivery" ? (($("#fAddr").value || "").trim()) : "";
    st.note = ($("#fNote").value || "").trim();
    if (!name) { toast("اكتب اسمك"); $("#fName").focus(); return; }
    if (phone.replace(/\D/g, "").length < 7) { toast("اكتب رقم جوال صحيح"); $("#fPhone").focus(); return; }
    if (st.mode === "delivery" && !addr) { toast("اكتب عنوان التوصيل"); $("#fAddr").focus(); return; }
    st.profile = { name: name, phone: phone, address: addr || st.profile.address }; save("profile", st.profile);
    var c = CUR(), t = totals(c), no = String(Date.now()).slice(-6), items = [], lines = [];
    st.cart.forEach(function (l) {
      var p = byId(l.id); if (!p) return;
      var v = p.variants[l.vi] || p.variants[0], sum = unit(p, l.vi) * l.qty;
      items.push({ name: p.name, label: v.label, qty: l.qty, sum: sum, cur: c });
      lines.push("• " + p.name + " (" + v.label + ") × " + l.qty + " = " + money(sum));
    });
    var msg = "طلب جديد من تطبيق " + S.name + "\nرقم الطلب: " + no + (st.ws ? "\nنوع الزبون: جملة" : "") + "\n\n" + lines.join("\n") + "\n\n" +
      "المجموع: " + money(t.sub) + (t.disc ? "\nخصم " + t.pct + "% (" + st.coupon + "): -" + money(t.disc) : "") +
      "\nالدفع: " + payText(c) + "\nالاستلام: " + (st.mode === "delivery" ? "توصيل — " + (t.ship ? money(t.ship) : "مجاني") : "من المحل") +
      (t.gift ? "\nتغليف هدية: " + money(t.gift) : "") + "\nالإجمالي: " + money(t.total, c) + (RATE > 0 ? " (" + money(totals(other(c)).total, other(c)) + ")" : "") +
      "\n\nالاسم: " + name + "\nالجوال: " + phone + (addr ? "\nالعنوان: " + addr : "") + (st.note ? "\nملاحظات: " + st.note : "");
    st.orders.push({ no: no, date: new Date().toLocaleDateString("ar"), items: items, total: t.total, cur: c }); save("orders", st.orders);
    st.cart = []; st.coupon = ""; st.gift = false; st.note = ""; save("cart", st.cart);
    render(); sendWA(msg);
  }

  /* ---------- events ---------- */
  function cartAdd() {
    var found = null;
    st.cart.forEach(function (l) { if (l.id === sel.id && l.vi === sel.vi) found = l; });
    if (found) found.qty += sel.qty; else st.cart.push({ id: sel.id, vi: sel.vi, qty: sel.qty });
    save("cart", st.cart); closeSheet(); render(); toast("تمت الإضافة إلى السلة");
  }
  function toggleFav(id) {
    var i = st.favs.indexOf(id);
    if (i > -1) st.favs.splice(i, 1); else st.favs.push(id);
    save("favs", st.favs);
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-fav],[data-open],[data-cat],[data-cat-go],[data-go],[data-tab-go],[data-q],[data-rm],[data-mode],[data-pay],[data-copy],[data-act],[data-svc],[data-vi],[data-sq]");
    if (!t) return;
    var d = t.dataset;
    if (d.fav) { e.stopPropagation(); toggleFav(+d.fav); render(); if (!sheet.hidden) drawProduct(); return; }
    if (d.open) { openProduct(+d.open); return; }
    if (d.cat) { st.cat = d.cat; render(); return; }
    if (d.catGo) { st.cat = d.catGo; st.tab = "home"; render(); window.scrollTo(0, 0); return; }
    if (d.go) { var el = view.querySelector(".chips"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (d.tabGo) { setTab(d.tabGo); return; }
    if (d.q) { capture(); var a = d.q.split(":"), l = st.cart[+a[0]]; if (l) { l.qty += +a[1]; if (l.qty < 1) st.cart.splice(+a[0], 1); save("cart", st.cart); render(); } return; }
    if (d.rm) { st.cart.splice(+d.rm, 1); save("cart", st.cart); render(); return; }
    if (d.mode) { capture(); st.mode = d.mode; render(); return; }
    if (d.pay) { capture(); st.pay = d.pay; render(); return; }
    if (d.copy) { copyText(d.copy); return; }
    if (d.vi) { sel.vi = +d.vi; drawProduct(); return; }
    if (d.sq) { sel.qty = Math.max(1, sel.qty + +d.sq); drawProduct(); return; }
    if (d.svc) {
      if (d.svc === "wa") sendWA("السلام عليكم، أريد الاستفسار عن منتجات " + S.name);
      else if (d.svc === "call") panelCall();
      else if (d.svc === "map") go("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(S.mapsQuery));
      else if (d.svc === "wedding") panelWedding();
      else if (d.svc === "gift") { st.gift = true; setTab("cart"); toast("فعّلنا تغليف الهدية في سلتك"); }
      else if (d.svc === "orders") panelOrders();
      else if (d.svc === "about") panelAbout();
      else if (d.svc === "pay") panelPay();
      return;
    }
    if (d.act === "add") cartAdd();
    else if (d.act === "devwa") go("https://wa.me/" + S.dev.whatsapp + "?text=" + encodeURIComponent("السلام عليكم، أتواصل بخصوص تطبيق " + S.name));
    else if (d.act === "ws") { st.ws = !st.ws; save("ws", st.ws); render(); toast(st.ws ? "تم تفعيل أسعار الجملة" : "تم الرجوع لأسعار التجزئة"); }
    else if (d.act === "coupon") {
      capture();
      var code = ($("#cpn").value || "").trim().toUpperCase();
      if (S.coupons[code]) { st.coupon = code; render(); toast("تم تطبيق خصم " + S.coupons[code] + "%"); }
      else { st.coupon = ""; render(); toast("كود الخصم غير صحيح"); }
    }
    else if (d.act === "order") sendOrder();
    else if (d.act === "wedding") {
      var n = ($("#wName").value || "").trim(), dt = ($("#wDate").value || "").trim(), nd = ($("#wNeed").value || "").trim();
      if (!nd) { toast("اكتب ما تحتاجه"); return; }
      sendWA("طلب عرض سعر لمناسبة — " + S.name + "\nالاسم: " + n + "\nالتاريخ: " + dt + "\nالطلب: " + nd);
    }
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "gift") { st.gift = e.target.checked; keepForm(); }
  });
  function capture() {
    var n = $("#fName"), p = $("#fPhone"), a = $("#fAddr"), o = $("#fNote");
    if (n) st.profile.name = n.value;
    if (p) st.profile.phone = p.value;
    if (a) st.profile.address = a.value;
    if (o) st.note = o.value;
  }
  function keepForm() { capture(); render(); }
  scrim.addEventListener("click", function () { closeSheet(); });
  $("#tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); });
  $("#btnCur").addEventListener("click", function () {
    st.cur = CUR() === "SAR" ? "YER" : "SAR"; save("cur", st.cur); render();
    if (!sheet.hidden && sel.id && byId(sel.id) && sheet.querySelector(".buy")) drawProduct();
    toast(CUR() === "SAR" ? "الأسعار بالريال السعودي" : "الأسعار بالريال اليمني");
  });
  $("#btnCartTop").addEventListener("click", function () { setTab("cart"); });
  $("#btnSearch").addEventListener("click", function () {
    var bar = $("#searchbar"); bar.hidden = !bar.hidden;
    if (!bar.hidden) { if (st.tab !== "home") { st.tab = "home"; render(); } $("#q").focus(); } else { st.q = ""; $("#q").value = ""; render(); }
  });
  $("#q").addEventListener("input", function (e) { st.q = e.target.value; if (st.tab !== "home") st.tab = "home"; render(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.classList && e.target.classList.contains("card")) openProduct(+e.target.dataset.open); });

  window.BH = { S: S, st: st, esc: esc, money: money, rate: function () { return RATE; }, toast: toast, render: render, art: art, catName: catName,
    getP: function () { return P; }, apply: applyCatalog, getCatalog: getCatalog, load: load, save: save, SKEYS: SKEYS };
  var tapN = 0, tapT = 0;
  document.querySelector(".brand").addEventListener("click", function () {
    var now = Date.now(); tapN = now - tapT < 1500 ? tapN + 1 : 1; tapT = now;
    if (tapN >= 7) { tapN = 0; if (window.BHAdmin) window.BHAdmin.open(); }
  });
  applyCatalog(load("draft", null) || load("remote", null));
  calcRate();
  render();
  fetchRemote();
})();
