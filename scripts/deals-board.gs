/* Dealmaker Orlando: runs the deals board (bottom half) and receives signed contracts from the Post a deal form.
   Saves each one in a private Google Drive folder and emails you a link.
   Files are never made public; only this Google account can open them unless you share the folder. */
var FOLDER_NAME = "Deal contracts (private)";
var MAX_BYTES = 10 * 1024 * 1024;
var MAX_PER_DAY = 60;

// Run this once from the editor: it asks for permission and creates the folder.
function setup() {
  Logger.log("Ready. Contracts will be saved in: " + folder_().getUrl());
  Logger.log("Notices go to: " + Session.getEffectiveUser().getEmail());
}

function doGet(e) {
  var q = (e && e.parameter) || {};
  if (q.deals) return reply_({ ok: true, deals: liveDeals_() });
  if (q.remove) return removePage_(q.remove, q.t);
  return reply_({ ok: true, service: "contract upload and deals board" });
}

function doPost(e) {
  if (e.parameter && e.parameter.remove) return removeDeal_(e.parameter.remove, e.parameter.t);
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.kind === "deal") return reply_(postDeal_(d));
    var bytes = Utilities.base64Decode(String(d.data || ""));
    if (!bytes.length || bytes.length > MAX_BYTES) return reply_({ ok: false, error: "size" });
    var kind = kind_(bytes);
    if (!kind) return reply_({ ok: false, error: "type" });
    if (!underLimit_()) return reply_({ ok: false, error: "busy" });

    var address = clean_(d.address, 120), name = clean_(d.name, 80);
    var stamp = Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd HHmm");
    var title = (stamp + " " + address + " - " + name).replace(/[\\\/:*?"<>|]/g, " ") + "." + kind.ext;
    var file = folder_().createFile(Utilities.newBlob(bytes, kind.mime, title));

    try {
      MailApp.sendEmail({
        to: Session.getEffectiveUser().getEmail(),
        subject: "Contract received: " + address,
        body: "A signed contract came in from the Post a deal form.\n\n" +
          "Property: " + address + "\nFrom: " + name + "\nEmail: " + clean_(d.email, 120) +
          "\nPhone: " + clean_(d.phone, 40) + "\n\nOpen it (only you can): " + file.getUrl()
      });
    } catch (mailError) { console.error(mailError); } // the file is saved either way
    return reply_({ ok: true });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: "failed" });
  }
}

// Checks what the file really is, not what its name says.
function kind_(b) {
  function at(list) { return list.every(function (v, i) { return (b[i] & 255) === v; }); }
  if (at([0x25, 0x50, 0x44, 0x46])) return { ext: "pdf", mime: "application/pdf" };
  if (at([0xFF, 0xD8, 0xFF])) return { ext: "jpg", mime: "image/jpeg" };
  if (at([0x89, 0x50, 0x4E, 0x47])) return { ext: "png", mime: "image/png" };
  return null;
}

function underLimit_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var p = PropertiesService.getScriptProperties();
    var day = Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd");
    var used = p.getProperty("day") === day ? Number(p.getProperty("count")) : 0;
    if (used >= MAX_PER_DAY) return false;
    p.setProperties({ day: day, count: String(used + 1) });
    return true;
  } finally { lock.releaseLock(); }
}

function folder_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty("folder");
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var made = DriveApp.createFolder(FOLDER_NAME);
  p.setProperty("folder", made.getId());
  return made;
}

function clean_(v, max) { return String(v || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max); }
function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Deals board ----------
   Post a deal sends each deal here and it goes live at once, with no review.
   The address and the poster's contact details stay in a private Drive file; the site only gets PUBLIC fields.
   You get an email for each deal with a link that takes it down. */
var DEALS_FILE = "Deals board data (private).json";
var DEAL_DAYS = 10;
var MAX_DEALS_PER_DAY = 40;
var FIRST_ID = 147;
var COUNTIES = ["Seminole", "Orange", "Osceola", "Polk", "Lake", "Brevard", "Volusia"];
var PUBLIC = ["id", "status", "county", "area", "title", "ask", "arvLow", "arvHigh", "repairs", "beds", "sqft", "year",
  "occupancy", "closeBy", "note", "posted", "contractOnFile"];

function postDeal_(d) {
  if (clean_(d.website, 50)) return { ok: false, error: "failed" }; // filled in only by spam bots
  var r = readDeal_(d);
  if (r.error) return { ok: false, error: r.error };
  var deal = r.deal, lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var all = loadDeals_();
    var today = all.filter(function (x) { return x.posted === deal.posted; }).length;
    if (today >= MAX_DEALS_PER_DAY) return { ok: false, error: "busy" };
    // The same person posting the same address again replaces the old card.
    all.forEach(function (x) {
      if (x.status === "live" && x.email === deal.email && key_(x.address) === key_(deal.address)) x.status = "replaced";
    });
    var top = all.reduce(function (m, x) { return Math.max(m, Number(String(x.id).replace(/\D/g, "")) || 0); }, FIRST_ID - 1);
    deal.id = "DMO-" + ("000" + (top + 1)).slice(-4);
    deal.token = Utilities.getUuid();
    all.push(deal);
    saveDeals_(all);
  } finally { lock.releaseLock(); }

  try {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: "New deal is live: " + deal.title + ", " + deal.area,
      body: "This deal went up on the board by itself: https://dealmakerorlando.com/deals.html\n\n" +
        "Deal: " + deal.id + "\nAddress (private): " + deal.address + "\nAsking: $" + deal.ask +
        "\nARV: $" + deal.arvLow + " to $" + deal.arvHigh + "\nRepairs: " + deal.repairs +
        "\nOccupancy: " + deal.occupancy + "\n\nPosted by: " + deal.name + "\nEmail: " + deal.email +
        "\nPhone: " + deal.phone + "\nCompany: " + deal.company + "\n\n" + deal.note +
        "\n\nTake it down: " + ScriptApp.getService().getUrl() + "?remove=" + deal.id + "&t=" + deal.token
    });
  } catch (mailError) { console.error(mailError); }
  return { ok: true, id: deal.id };
}

function readDeal_(d) {
  var deal = {
    status: "live", posted: Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd"),
    county: clean_(d.county, 20), area: clean_(d.area, 60), beds: clean_(d.beds, 20), sqft: clean_(d.sqft, 20),
    year: clean_(d.year, 10), occupancy: clean_(d.occupancy, 40), closeBy: clean_(d.closeBy, 60),
    note: clean_(d.note, 1500), contractOnFile: d.contract === true,
    address: clean_(d.address, 160), name: clean_(d.name, 80), email: clean_(d.email, 120).toLowerCase(),
    phone: clean_(d.phone, 40), company: clean_(d.company, 80)
  };
  if (COUNTIES.indexOf(deal.county) < 0 || !deal.area || !deal.beds || !deal.note || !deal.address || !deal.name || !deal.phone ||
      !/^\S+@\S+\.\S+$/.test(deal.email)) return { error: "missing" };
  if (!deal.contractOnFile) return { error: "contract" };
  var ask = amounts_(d.ask), arv = amounts_(d.arv), rep = amounts_(d.repairs);
  if (!ask.length || ask[0] < 1000) return { error: "ask" };
  if (!arv.length || arv[0] < 1000) return { error: "arv" };
  deal.ask = ask[0];
  deal.arvLow = Math.min(arv[0], arv[1] || arv[0]);
  deal.arvHigh = Math.max(arv[0], arv[1] || arv[0]);
  // A dollar figure counts toward the spread (top of a range); words such as "Moderate" show as written.
  deal.repairs = rep.length && !/[a-z]{3,}/i.test(String(d.repairs)) ? Math.max.apply(null, rep) : clean_(d.repairs, 40);
  if (/^[\d,]+$/.test(deal.sqft)) deal.sqft = Number(deal.sqft.replace(/,/g, "")).toLocaleString("en-US") + " sf";
  deal.title = deal.beds + (deal.sqft ? ", " + deal.sqft : "");
  if (showsPrivate_([deal.area, deal.note, deal.beds, deal.sqft, deal.year, deal.closeBy, deal.repairs].join(" \n "), deal.address)) return { error: "private" };
  return { deal: deal };
}

// "$310,000 - $325,000", "310k-325k" and "310-325k" all give [310000, 325000].
function amounts_(v) {
  var out = [], re = /(\d[\d,]*(?:\.\d+)?)\s*([km])?(?![a-z])/gi, m;
  while ((m = re.exec(String(v || "")))) out.push({ n: Number(m[1].replace(/,/g, "")), u: (m[2] || "").toLowerCase() });
  var last = out.length ? out[out.length - 1].u : "";
  return out.slice(0, 2).map(function (x) {
    var u = x.u || (x.n < 1000 ? last : "");
    return Math.round(x.n * (u === "m" ? 1e6 : u === "k" ? 1e3 : 1));
  });
}

function showsPrivate_(text, address) {
  if (/\S+@\S+\.\w/.test(text) || /(https?:|www\.)/i.test(text)) return true;
  if (/(^|\D)(1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/.test(text)) return true;
  var street = key_(address.split(",")[0]), words = street.split(" ");
  var t = " " + key_(text) + " ";
  if (street && t.indexOf(" " + street + " ") > -1) return true;
  return /^\d/.test(words[0]) && words.length > 1 && t.indexOf(" " + words[0] + " " + words[1] + " ") > -1;
}
function key_(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

function liveDeals_() {
  var cache = CacheService.getScriptCache(), hit = cache.get("deals");
  if (hit) return JSON.parse(hit);
  var now = Date.now();
  var list = loadDeals_().filter(function (x) {
    return x.status === "live" && now - new Date(x.posted + "T12:00:00-05:00").getTime() < DEAL_DAYS * 86400000;
  }).map(function (x) {
    var o = {};
    PUBLIC.forEach(function (k) { if (x[k] !== undefined && x[k] !== "") o[k] = x[k]; });
    return o;
  });
  try { cache.put("deals", JSON.stringify(list), 300); } catch (e) {}
  return list;
}

function removePage_(id, token) {
  var x = findDeal_(loadDeals_(), id, token);
  if (!x) return page_("<p>That link does not match a deal.</p>");
  if (x.status !== "live") return page_("<p>That deal is already off the board.</p>");
  return page_("<p>Take <b>" + html_(x.title + ", " + x.area) + "</b> off the deals board?</p>" +
    '<form method="post" target="_top" action="' + ScriptApp.getService().getUrl() + '">' +
    '<input type="hidden" name="remove" value="' + html_(x.id) + '"><input type="hidden" name="t" value="' + html_(x.token) + '">' +
    '<button style="font:600 18px sans-serif;padding:14px 24px;background:#F13E00;color:#fff;border:0;border-radius:99px">Take it down</button></form>');
}

function removeDeal_(id, token) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var all = loadDeals_(), x = findDeal_(all, id, token);
    if (!x) return page_("<p>That link does not match a deal.</p>");
    x.status = "removed";
    saveDeals_(all);
    return page_("<p>Done. The deal is off the board.</p>");
  } finally { lock.releaseLock(); }
}

function findDeal_(all, id, token) {
  return all.filter(function (x) { return token && x.id === id && x.token === token; })[0];
}
function page_(inner) {
  return HtmlService.createHtmlOutput('<div style="font:18px/1.5 sans-serif;padding:24px">' + inner + "</div>").setTitle("Deals board");
}
function html_(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

function dealsFile_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty("dealsFile");
  if (id) return DriveApp.getFileById(id); // an error here must stop the post, not start an empty board
  var f = folder_().createFile(DEALS_FILE, "[]", "application/json");
  p.setProperty("dealsFile", f.getId());
  return f;
}
function loadDeals_() { return JSON.parse(dealsFile_().getBlob().getDataAsString() || "[]"); }
function saveDeals_(all) {
  dealsFile_().setContent(JSON.stringify(all, null, 1));
  CacheService.getScriptCache().remove("deals");
}
