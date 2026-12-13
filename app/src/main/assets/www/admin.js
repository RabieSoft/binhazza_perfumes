(function () {
  "use strict";
  var B = window.BH, esc = B.esc, S = B.S;
  var root = null, cat = null, tab = "products", ed = null, edNew = false, q = "", delArm = 0, busy = false, msg = "";

  function cfg() { return B.load("admin", {}); }
  function setCfg(o) { var c = cfg(); for (var k in o) c[k] = o[k]; B.save("admin", c); }
  function $(s) { return root.querySelector(s); }
  function val(id) { var e = $("#" + id); return e ? e.value : ""; }
  function num(id) { var n = parseFloat(String(val(id)).replace(/[^\d.]/g, "")); return isNaN(n) ? 0 : n; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function ensure() {
    if (root) return;
    root = document.createElement("div"); root.id = "admin"; document.body.appendChild(root);
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
  }
  function open() {
    ensure(); root.hidden = false; document.body.style.overflow = "hidden";
    drawPin(cfg().pinHash || S.adminPinHash ? "enter" : "new");
  }
  function close() { root.hidden = true; document.body.style.overflow = ""; B.render(); }

  /* ---------- PIN ---------- */
  function drawPin(mode) {
    root.innerHTML = '<div class="ad-pin"><h2>لوحة الإدارة</h2><p>' + (mode === "new" ? "أنشئ رمز دخول من 4 أرقام أو أكثر" : "أدخل رمز الدخول") + '</p>' +
      '<input id="pin" type="password" maxlength="40" autocomplete="off" placeholder="رمز الدخول">' +
      (mode === "new" ? '<input id="pin2" type="password" maxlength="40" placeholder="أعد كتابة الرمز">' : "") +
      '<p class="ad-err" id="perr"></p><button class="btn block" data-a="pin-' + mode + '">دخول</button><button class="btn ghost block" data-a="close" style="margin-top:8px;color:#fff;border-color:#fff6">إغلاق</button></div>';
    var p = $("#pin"); if (p) p.focus();
  }
  function sha(s) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  function pinCheck(mode) {
    var a = val("pin"), e = $("#perr");
    if (mode === "new") {
      if (a.length < 4) { e.textContent = "الرمز قصير (4 خانات على الأقل)"; return; }
      if (a !== val("pin2")) { e.textContent = "الرمزان غير متطابقين"; return; }
      sha(a).then(function (h) { setCfg({ pinHash: h }); start(); });
    } else {
      sha(a).then(function (h) {
        if (h !== (cfg().pinHash || S.adminPinHash)) { e.textContent = "الرمز غير صحيح"; return; }
        start();
      });
    }
  }
  function start() {
    cat = clone(B.getCatalog()); tab = "products"; ed = null; msg = ""; draw();
  }

  /* ---------- persistence of draft ---------- */
  function commit() { cat.updated = Date.now(); B.save("draft", cat); B.apply(cat); }

  /* ---------- drawing ---------- */
  function shell(body) {
    root.innerHTML = '<div class="ad-top"><button data-a="close" aria-label="إغلاق">✕</button><b>لوحة الإدارة</b><span></span></div>' +
      '<div class="ad-tabs">' + [["products", "المنتجات"], ["settings", "الإعدادات"], ["publish", "النشر"]].map(function (t) {
        return '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? "on" : "") + '">' + t[1] + "</button>";
      }).join("") + '</div><div class="ad-body">' + body + "</div>";
  }
  function draw() {
    if (ed) return drawForm();
    if (tab === "products") drawProducts(); else if (tab === "settings") drawSettings(); else drawPublish();
  }
  function drawProducts() {
    var list = cat.products.filter(function (p) { return !q || (p.name + " " + B.catName(p.cat)).indexOf(q) > -1; });
    var h = '<div class="ad-bar"><input id="aq" type="search" placeholder="بحث في المنتجات" value="' + esc(q) + '"><button class="btn" data-a="new">+ منتج</button></div>';
    h += '<p class="ad-note">' + cat.products.length + " منتج — التعديلات تُحفظ هنا على جوالك، ثم اذهب إلى «النشر» لتظهر للزبائن.</p>";
    list.forEach(function (p) {
      var v = p.variants && p.variants[0] ? p.variants[0].price : 0;
      h += '<div class="ad-row"><div class="ad-th">' + B.art(p, "a" + p.id) + '</div><div class="ad-mid"><b>' + esc(p.name) + "</b><small>" + esc(B.catName(p.cat)) + " · " + B.money(v, "YER") + "</small>" +
        (p.hidden ? '<em class="ad-b">مخفي</em>' : "") + (p.soldOut ? '<em class="ad-b">نفد</em>' : "") + '</div>' +
        '<div class="ad-act"><button data-a="edit" data-id="' + p.id + '">تعديل</button><button data-a="del" data-id="' + p.id + '" class="' + (delArm === p.id ? "arm" : "") + '">' + (delArm === p.id ? "تأكيد الحذف" : "حذف") + "</button></div></div>";
    });
    if (!list.length) h += '<div class="empty">لا توجد منتجات</div>';
    shell(h);
    var i = $("#aq"); if (i && q) { i.focus(); i.setSelectionRange(q.length, q.length); }
  }

  function catOptions(sel) {
    return S.categories.map(function (c) { return '<option value="' + c.id + '"' + (c.id === sel ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("");
  }
  function drawForm() {
    var p = ed, h = '<h3 class="ad-h">' + (edNew ? "منتج جديد" : "تعديل المنتج") + "</h3>";
    h += '<div class="ad-img">' + B.art(p, "ed") + '</div><label class="btn ghost block" style="margin-bottom:10px">اختيار صورة من الجوال<input id="pimg" type="file" accept="image/*" hidden></label>' +
      (p.img ? '<button class="rm" data-a="noimg" style="margin-bottom:10px">إزالة الصورة</button>' : "");
    h += f("الاسم", '<input id="f_name" value="' + esc(p.name) + '">') +
      f("القسم", '<select id="f_cat">' + catOptions(p.cat) + "</select>") +
      f("الماركة", '<input id="f_brand" value="' + esc(p.brand || "") + '">') +
      f("الوصف", '<textarea id="f_desc" rows="3">' + esc(p.desc || "") + "</textarea>");
    h += '<div class="lbl">الأحجام / الخيارات والأسعار</div>';
    p.variants.forEach(function (v, i) {
      h += '<div class="ad-var"><input id="v_l' + i + '" class="vl" placeholder="الحجم (50 مل)" value="' + esc(v.label) + '">' +
        (p.variants.length > 1 ? '<button data-a="rmvar" data-i="' + i + '" aria-label="حذف">✕</button>' : "") +
        '<input id="v_p' + i + '" inputmode="decimal" placeholder="تجزئة ر.ي" value="' + (v.price || "") + '">' +
        '<input id="v_s' + i + '" inputmode="decimal" placeholder="تجزئة ر.س" value="' + (v.sar || "") + '">' +
        '<input id="v_w' + i + '" inputmode="decimal" placeholder="جملة ر.ي" value="' + (v.wholesale || "") + '"></div>';
    });
    h += '<button class="chip" data-a="addvar" style="margin:4px 0 8px">+ خيار آخر</button>';
    h += f("السعر قبل الخصم (اختياري)", '<input id="f_old" inputmode="numeric" value="' + (p.oldPrice || "") + '">') +
      f("شارة (مثل: عرض، فاخر)", '<input id="f_badge" value="' + esc(p.badge || "") + '">');
    var n = p.notes || {};
    h += '<div class="lbl">مكوّنات العطر (اختياري)</div>' + f("القمة", '<input id="n_top" value="' + esc(n.top || "") + '">') + f("القلب", '<input id="n_heart" value="' + esc(n.heart || "") + '">') + f("القاعدة", '<input id="n_base" value="' + esc(n.base || "") + '">');
    var sp = (p.specs || []).map(function (s) { return s[0] + ": " + s[1]; }).join("\n");
    h += f("المواصفات (سطر لكل مواصفة: الاسم: القيمة)", '<textarea id="f_specs" rows="4">' + esc(sp) + "</textarea>");
    h += '<label class="check"><input type="checkbox" id="f_new"' + (p.isNew ? " checked" : "") + '> يظهر بشارة «جديد»</label>' +
      '<label class="check"><input type="checkbox" id="f_sold"' + (p.soldOut ? " checked" : "") + '> نفد من المخزون</label>' +
      '<label class="check"><input type="checkbox" id="f_hidden"' + (p.hidden ? " checked" : "") + '> إخفاء عن الزبائن</label>';
    h += '<div class="ad-save"><button class="btn" data-a="saveprod">حفظ</button><button class="btn ghost" data-a="cancel">إلغاء</button></div>';
    shell(h);
  }
  function f(l, inner) { return '<label class="field"><span>' + l + "</span>" + inner + "</label>"; }

  function readForm() {
    var p = ed; if (!$("#f_name")) return;
    p.name = val("f_name").trim(); p.cat = val("f_cat"); p.brand = val("f_brand").trim(); p.desc = val("f_desc").trim();
    p.variants = p.variants.map(function (v, i) {
      var o = { label: val("v_l" + i).trim(), price: num("v_p" + i), sar: num("v_s" + i) || undefined, wholesale: num("v_w" + i) || undefined };
      if (v.wsar) o.wsar = v.wsar;
      var r = B.rate();
      if (r > 0) {
        if (o.price && !o.sar) o.sar = Math.round(o.price / r * 100) / 100;
        else if (o.sar && !o.price) o.price = Math.round(o.sar * r / 100) * 100;
        if (o.wholesale) o.wsar = Math.round(o.wholesale / r * 100) / 100; else delete o.wsar;
      }
      return o;
    });
    p.oldPrice = num("f_old") || undefined; p.badge = val("f_badge").trim() || undefined;
    var n = { top: val("n_top").trim(), heart: val("n_heart").trim(), base: val("n_base").trim() };
    p.notes = (n.top || n.heart || n.base) ? n : undefined;
    p.specs = val("f_specs").split("\n").map(function (l) { var i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null; }).filter(Boolean);
    p.isNew = $("#f_new").checked || undefined; p.soldOut = $("#f_sold").checked || undefined; p.hidden = $("#f_hidden").checked || undefined;
  }
  function saveProd() {
    readForm(); var p = ed;
    if (!p.name) return B.toast("اكتب اسم المنتج");
    if (!p.variants.length || !p.variants[0].price) return B.toast("اكتب السعر (يمني أو سعودي مع ضبط سعر الصرف)");
    p.variants = p.variants.map(function (v) { v.label = v.label || "قطعة"; return v; });
    if (edNew) { p.id = cat.products.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1; cat.products.unshift(p); }
    else cat.products = cat.products.map(function (x) { return x.id === p.id ? p : x; });
    commit(); ed = null; draw(); B.toast("تم حفظ المنتج");
  }

  function drawSettings() {
    var payTxt = (S.payments || []).map(function (p) { return [p.bank, p.cur || "", p.number, p.holder || ""].join(" | "); }).join("\n");
    var coup = Object.keys(S.coupons || {}).map(function (k) { return k + "=" + S.coupons[k]; }).join("\n");
    var h = '<h3 class="ad-h">إعدادات المحل</h3>' +
      f("رقم واتساب (دولي بدون +)", '<input id="s_wa" inputmode="numeric" value="' + esc(S.whatsapp) + '">') +
      f("أرقام الهاتف (افصل بفاصلة)", '<input id="s_ph" value="' + esc((S.phones || []).join(", ")) + '">') +
      f("العنوان", '<input id="s_ad" value="' + esc(S.address) + '">') +
      f("الشعار النصي", '<input id="s_tg" value="' + esc(S.tagline) + '">') +
      f("إعلان أعلى الصفحة الرئيسية (اتركه فارغًا لإخفائه)", '<input id="s_an" value="' + esc(S.announce || "") + '">') +
      f("سعر الصرف: 1 ريال سعودي = كم ريال يمني (اتركه فارغًا للحساب التلقائي)", '<input id="s_rate" inputmode="decimal" value="' + (S.rate || "") + '">') +
      f("رسوم التوصيل (ر.ي)", '<input id="s_df" inputmode="numeric" value="' + S.deliveryFee + '">') +
      f("توصيل مجاني فوق مبلغ (ر.ي)", '<input id="s_fo" inputmode="numeric" value="' + S.freeDeliveryOver + '">') +
      f("رسوم تغليف الهدية (ر.ي)", '<input id="s_gf" inputmode="numeric" value="' + S.giftWrapFee + '">') +
      f("حسابات الدفع (سطر لكل حساب: البنك | YER أو SAR أو فارغ | رقم الحساب | اسم صاحب الحساب)", '<textarea id="s_pay" rows="5" dir="rtl">' + esc(payTxt) + "</textarea>") +
      f("أكواد الخصم (سطر لكل كود: CODE=10)", '<textarea id="s_cp" rows="3">' + esc(coup) + "</textarea>") +
      '<button class="btn block" data-a="savesettings">حفظ الإعدادات</button>' +
      '<h3 class="ad-h" style="margin-top:22px">تغيير رمز الدخول</h3>' + f("الرمز الجديد", '<input id="s_pin" type="password" maxlength="40">') +
      '<button class="btn ghost block" data-a="savepin">تغيير الرمز</button>';
    shell(h);
  }
  function saveSettings() {
    var cp = {};
    val("s_cp").split("\n").forEach(function (l) { var a = l.split("="); var k = (a[0] || "").trim().toUpperCase(), n = parseFloat(a[1]); if (k && !isNaN(n)) cp[k] = n; });
    cat.settings.whatsapp = val("s_wa").replace(/\D/g, ""); cat.settings.phones = val("s_ph").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    cat.settings.address = val("s_ad").trim(); cat.settings.tagline = val("s_tg").trim(); cat.settings.announce = val("s_an").trim();
    cat.settings.payments = val("s_pay").split("\n").map(function (l) {
      var x = l.split("|").map(function (t) { return t.trim(); });
      var cu = (x[1] || "").toUpperCase(); if (cu !== "YER" && cu !== "SAR") cu = "";
      return x[0] && x[2] ? { bank: x[0], cur: cu, number: x[2].replace(/\s/g, ""), holder: x[3] || "" } : null;
    }).filter(Boolean);
    cat.settings.rate = num("s_rate"); cat.settings.deliveryFee = num("s_df"); cat.settings.freeDeliveryOver = num("s_fo"); cat.settings.giftWrapFee = num("s_gf"); cat.settings.coupons = cp;
    commit(); B.toast("تم حفظ الإعدادات");
  }

  function drawPublish() {
    var c = cfg(), r = c.repo || (S.remote && S.remote.repo.indexOf("__") !== 0 ? S.remote.repo : ""), br = c.branch || (S.remote && S.remote.branch.indexOf("__") !== 0 ? S.remote.branch : "main");
    var h = '<h3 class="ad-h">نشر التحديث للزبائن</h3><p class="ad-note">يرفع المنتجات والإعدادات والصور إلى مستودع GitHub، فتظهر لجميع الزبائن عند فتح التطبيق دون بناء جديد.</p>' +
      f("المستودع (اسم-المستخدم/اسم-المستودع)", '<input id="p_repo" dir="ltr" value="' + esc(r) + '" placeholder="username/bin-hazza">') +
      f("الفرع", '<input id="p_br" dir="ltr" value="' + esc(br) + '">') +
      f("رمز GitHub (Token)", '<input id="p_tok" dir="ltr" type="password" value="' + esc(c.token || "") + '" placeholder="github_pat_…">') +
      '<p class="ad-note">الرمز يُحفظ على هذا الجوال فقط. شرح إنشائه في ملف README.</p>' +
      '<button class="btn block" data-a="publish"' + (busy ? " disabled" : "") + ">" + (busy ? "جارٍ النشر…" : "نشر الآن") + "</button>" +
      (msg ? '<div class="ad-msg">' + esc(msg) + "</div>" : "") +
      '<h3 class="ad-h" style="margin-top:22px">نسخة احتياطية</h3><button class="btn ghost block" data-a="export">نسخ بيانات المنتجات</button>' +
      '<label class="field" style="margin-top:10px"><span>استرجاع: الصق البيانات هنا</span><textarea id="p_imp" rows="3" dir="ltr"></textarea></label><button class="btn ghost block" data-a="import">استرجاع</button>' +
      '<button class="rm" data-a="reset" style="margin-top:18px">تجاهل تعديلاتي المحلية والرجوع للنسخة المنشورة</button>';
    shell(h);
  }

  /* ---------- images ---------- */
  function resize(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var m = 720, k = Math.min(1, m / Math.max(im.width, im.height)), cv = document.createElement("canvas");
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
        cb(cv.toDataURL("image/jpeg", 0.78));
      };
      im.onerror = function () { B.toast("تعذّر قراءة الصورة"); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function onChange(e) {
    if (e.target.id === "pimg" && e.target.files[0]) {
      readForm();
      resize(e.target.files[0], function (d) { ed.img = d; drawForm(); });
    }
  }

  /* ---------- GitHub publish ---------- */
  function b64(str) { return btoa(unescape(encodeURIComponent(str))); }
  function gh(method, repo, path, token, body) {
    return fetch("https://api.github.com/repos/" + repo + "/contents/" + path + (method === "GET" ? "?ref=" + encodeURIComponent(body) : ""), {
      method: method,
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: method === "PUT" ? JSON.stringify(body) : undefined
    });
  }
  function status(t) { msg = t; if (tab === "publish" && !ed) { var m = $(".ad-msg"); if (m) m.textContent = t; else drawPublish(); } }
  function publish() {
    var repo = val("p_repo").trim(), br = val("p_br").trim() || "main", tok = val("p_tok").trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return B.toast("اكتب المستودع بصيغة username/repo");
    if (!tok) return B.toast("الصق رمز GitHub");
    setCfg({ repo: repo, branch: br, token: tok });
    busy = true; msg = "جارٍ رفع الصور…"; drawPublish();
    var work = clone(cat), pending = work.products.filter(function (p) { return p.img && p.img.indexOf("data:") === 0; });
    function failed(e) { busy = false; msg = typeof e === "string" ? e : "تعذّر الاتصال. تحقق من الإنترنت."; drawPublish(); }
    function up(i) {
      if (i >= pending.length) return pushCatalog();
      var p = pending[i], path = "catalog-img/p" + p.id + "-" + Date.now() + ".jpg";
      status("رفع صورة " + (i + 1) + " من " + pending.length + "…");
      gh("PUT", repo, path, tok, { message: "image " + p.id, branch: br, content: p.img.split(",")[1] }).then(function (r) {
        if (!r.ok) return explain(r);
        p.img = "https://raw.githubusercontent.com/" + repo + "/" + br + "/" + path; up(i + 1);
      }).catch(function () { failed(); });
    }
    function explain(r) {
      failed(r.status === 401 ? "الرمز غير صحيح أو منتهٍ." : r.status === 403 || r.status === 404 ? "لا صلاحية أو المستودع غير موجود. تأكد من الاسم وأن الرمز يملك صلاحية Contents: Read and write." : "فشل النشر (رمز " + r.status + ").");
    }
    function pushCatalog() {
      status("نشر الكتالوج…");
      work.updated = Date.now();
      gh("GET", repo, "catalog.json", tok, br).then(function (r) { return r.ok ? r.json() : r.status === 404 ? {} : Promise.reject(r); }).then(function (cur) {
        var body = { message: "update catalog", branch: br, content: b64(JSON.stringify(work)) };
        if (cur && cur.sha) body.sha = cur.sha;
        return gh("PUT", repo, "catalog.json", tok, body);
      }).then(function (r) {
        if (!r.ok) return explain(r);
        cat = work; commit(); busy = false; msg = "تم النشر ✓ سيظهر للزبائن خلال دقائق عند فتح التطبيق."; drawPublish();
      }).catch(function (r) { if (r && r.status) explain(r); else failed(); });
    }
    up(0);
  }

  /* ---------- clicks ---------- */
  function onClick(e) {
    var t = e.target.closest("[data-a],[data-tab]"); if (!t) return;
    if (t.dataset.tab) { if (ed) readForm(); ed = null; tab = t.dataset.tab; delArm = 0; draw(); return; }
    var a = t.dataset.a, id = +t.dataset.id;
    if (a === "close") return close();
    if (a === "pin-new" || a === "pin-enter") return pinCheck(a.slice(4));
    if (a === "new") { ed = { id: 0, name: "", cat: S.categories[0].id, shape: "bottle", hue: 40, desc: "", variants: [{ label: "50 مل", price: 0 }], specs: [] }; edNew = true; return drawForm(); }
    if (a === "edit") { ed = clone(cat.products.filter(function (p) { return p.id === id; })[0]); edNew = false; return drawForm(); }
    if (a === "del") {
      if (delArm === id) { cat.products = cat.products.filter(function (p) { return p.id !== id; }); delArm = 0; commit(); } else delArm = id;
      return drawProducts();
    }
    if (a === "cancel") { ed = null; return draw(); }
    if (a === "saveprod") return saveProd();
    if (a === "addvar") { readForm(); ed.variants.push({ label: "", price: 0 }); return drawForm(); }
    if (a === "rmvar") { readForm(); ed.variants.splice(+t.dataset.i, 1); return drawForm(); }
    if (a === "noimg") { readForm(); delete ed.img; return drawForm(); }
    if (a === "savesettings") return saveSettings();
    if (a === "savepin") { var n = val("s_pin"); if (n.length < 4) return B.toast("الرمز قصير"); sha(n).then(function (h) { setCfg({ pinHash: h }); $("#s_pin").value = ""; B.toast("تم تغيير الرمز"); }); return; }
    if (a === "publish") return publish();
    if (a === "export") {
      var txt = JSON.stringify(cat);
      try { navigator.clipboard.writeText(txt).then(function () { B.toast("تم النسخ — الصقه في ملاحظات أو واتساب"); }, function () { B.toast("تعذّر النسخ"); }); } catch (x) { B.toast("تعذّر النسخ"); }
      return;
    }
    if (a === "import") {
      try { var c = JSON.parse(val("p_imp")); if (!c.products || !c.settings) throw 0; cat = c; commit(); B.toast("تم الاسترجاع"); drawPublish(); } catch (x) { B.toast("البيانات غير صالحة"); }
      return;
    }
    if (a === "reset") { try { localStorage.removeItem("bh_draft"); } catch (x) {} location.reload(); }
  }
  root = null;
  document.addEventListener("input", function (e) {
    if (e.target.id === "aq") { q = e.target.value.trim(); drawProducts(); }
  });
  window.BHAdmin = { open: open };
})();
