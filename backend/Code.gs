/**
 * Team Empire Portal – shared storage backend (Google Apps Script Web App)
 * ------------------------------------------------------------------------
 * This is the canonical Code.gs that forms.js talks to.
 *
 * Setup (one time):
 *   1. Open the Apps Script project that owns the Web App you use.
 *   2. Replace everything in Code.gs with this file and save.
 *   3. Project Settings (⚙) → Script properties → add:
 *        ADMIN_KEY  = your admin key (any secret string)
 *        SHEET_ID   = (optional) id of the "Team Empire Portal" spreadsheet.
 *                     When omitted the script uses the active spreadsheet, or
 *                     creates/uses a spreadsheet named "Team Empire Portal".
 *   4. Deploy → Manage deployments → Edit (✏) → Version: New version → Deploy.
 *      (Or Deploy → New deployment → Web app.)
 *        Execute as: Me
 *        Who has access: Anyone
 *   5. Copy the /exec link into config.json → backendUrl (or Requests → Setup).
 *
 * Protocol (POST, JSON body):
 *   {action:"ping"}                                  -> {ok, service, time, adminKeySet}
 *   {action:"list", kind, eid?, adminKey?}           -> {ok, rows:[...]}
 *   {action:"add",  kind, row}                       -> {ok, id, updated}
 *   {action:"del",  kind, id, adminKey}              -> {ok}
 *   kinds: ro (roster requirements), adj (adjustments), ob (observations), cb (callbacks)
 *
 * The older protocol ({a:"list"|"add"|"del", kind, agent, key, rec, id}) is also
 * accepted and answered in its own field names, so phones that still have an
 * old cached page keep working.
 */

var SERVICE = "team-empire-portal";
var TABS = { cb: "callbacks", ob: "observations", ro: "roster_requirements", adj: "adjustments" };

/* canonical field -> sheet header names accepted for it (first = preferred) */
var COLS = {
  ro: [
    { k: "id", a: ["id"] },
    { k: "createdAt", a: ["createdAt", "created"] },
    { k: "forDate", a: ["forDate"] },
    { k: "eid", a: ["eid", "agentEid"] },
    { k: "agentName", a: ["agentName"] },
    { k: "tl", a: ["tl"] },
    { k: "shift", a: ["shift"] }
  ],
  adj: [
    { k: "id", a: ["id"] },
    { k: "createdAt", a: ["createdAt", "created"] },
    { k: "forDate", a: ["forDate", "date"] },
    { k: "eid", a: ["eid", "agentEid"] },
    { k: "agentName", a: ["agentName"] },
    { k: "tl", a: ["tl"] },
    { k: "shiftDone", a: ["shiftDone", "shift"] },
    { k: "adjType", a: ["adjType", "kind"] },
    { k: "punchIn", a: ["punchIn"] },
    { k: "login", a: ["login"] },
    { k: "punchOut", a: ["punchOut"] },
    { k: "logout", a: ["logout"] },
    { k: "minutes", a: ["minutes", "duration"] },
    { k: "fromTime", a: ["fromTime"] },
    { k: "toTime", a: ["toTime"] },
    { k: "supervisor", a: ["supervisor"] }
  ],
  ob: [
    { k: "id", a: ["id"] },
    { k: "createdAt", a: ["createdAt", "created"] },
    { k: "month", a: ["month"] },
    { k: "eid", a: ["eid", "agentEid"] },
    { k: "agentName", a: ["agentName"] },
    { k: "tl", a: ["tl"] },
    { k: "option", a: ["option"] },
    { k: "itemKey", a: ["itemKey"] },
    { k: "itemLabel", a: ["itemLabel", "itemTitle"] },
    { k: "itemSummary", a: ["itemSummary"] },
    { k: "observation", a: ["observation", "text"] }
  ],
  cb: [
    { k: "id", a: ["id"] },
    { k: "createdAt", a: ["createdAt", "created"] },
    { k: "eid", a: ["eid", "agentEid"] },
    { k: "agentName", a: ["agentName"] },
    { k: "tl", a: ["tl"] },
    { k: "ctype", a: ["ctype", "type"] },
    { k: "customerNumber", a: ["customerNumber", "number"] },
    { k: "customerName", a: ["customerName", "name"] },
    { k: "issue", a: ["issue"] },
    { k: "due", a: ["due"] },
    { k: "supervisor", a: ["supervisor"] },
    { k: "notes", a: ["notes"] }
  ]
};

/* fields that the old page reads with old names */
var LEGACY_OUT = {
  ro: [],
  adj: { forDate: "date", shiftDone: "shift", adjType: "kind", minutes: "duration" },
  ob: { itemLabel: "itemTitle", observation: "text" },
  cb: { ctype: "type", customerNumber: "number", customerName: "name" }
};

/* ------------------------------------------------------------------ web entry points */

function doGet() {
  return json_({ ok: true, service: SERVICE, time: new Date().toISOString() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = {};
    try { body = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (x) { return json_({ ok: false, error: "Body is not JSON" }); }
    lock.waitLock(20000);
    var legacy = body.action === undefined && typeof body.a === "string";
    var out = handle_(body, legacy);
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function handle_(body, legacy) {
  var action = legacy ? body.a : body.action;
  var kind = String(body.kind || "");
  if (action === "ping") {
    return { ok: true, service: SERVICE, time: new Date().toISOString(), adminKeySet: !!adminKey_() };
  }
  if (!TABS.hasOwnProperty(kind)) return { ok: false, error: "Unknown kind" };
  var props = PropertiesService.getScriptProperties();
  var key = legacy ? (body.key || "") : (body.adminKey || "");
  var isAdmin = false;
  if (key) {
    if (!adminKey_()) return { ok: false, error: "ADMIN_KEY is not set in Script properties" };
    isAdmin = String(key) === String(adminKey_());
    if (!isAdmin) return { ok: false, error: "Admin key required" };
  }
  if (action === "list") {
    var eid = legacy ? String(body.agent || "") : String(body.eid || "");
    if (eid && eid !== "00000" && !isAdmin) {
      if (kind === "cb") return { ok: false, error: "Admin only" };
      var mine = readRows_(kind).filter(function (r) { return String(r.eid) === eid; });
      return { ok: true, rows: legacy ? legacyRows_(kind, mine) : mine };
    }
    if (!isAdmin) return { ok: false, error: "Admin key required" };
    var all = readRows_(kind);
    return { ok: true, rows: legacy ? legacyRows_(kind, all) : all };
  }
  if (action === "add") {
    var src = legacy ? (body.rec || {}) : (body.row || {});
    if (!src || typeof src !== "object") return { ok: false, error: "Missing row" };
    var row = normalize_(kind, src);
    if (!row.eid && !row.forDate && !row.observation && !row.customerNumber) return { ok: false, error: "Empty row" };
    var res = upsert_(kind, row);
    return { ok: true, id: res.id, updated: res.updated };
  }
  if (action === "del") {
    if (!isAdmin) return { ok: false, error: "Admin key required" };
    var id = String(body.id || "");
    if (!id) return { ok: false, error: "Missing id" };
    var rows = readRowsWithIndex_(kind);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].data.id) === id) {
        sheet_(kind).deleteRow(rows[i].rowIndex);
        return { ok: true };
      }
    }
    return { ok: false, error: "Row not found" };
  }
  return { ok: false, error: legacy ? "Unknown action" : "Unknown action" };
}

/* ------------------------------------------------------------------ spreadsheet helpers */

function adminKey_() {
  try { return PropertiesService.getScriptProperties().getProperty("ADMIN_KEY") || ""; } catch (e) { return ""; }
}

function ss_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("SHEET_ID");
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) {}
  }
  var active = null;
  try { active = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (active) return active;
  var it = DriveApp.getFilesByName("Team Empire Portal");
  if (it.hasNext()) {
    try { return SpreadsheetApp.open(it.next()); } catch (e) {}
  }
  var created = SpreadsheetApp.create("Team Empire Portal");
  props.setProperty("SHEET_ID", created.getId());
  return created;
}

function sheet_(kind) {
  var ss = ss_();
  var name = TABS[kind];
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    var hdr = COLS[kind].map(function (c) { return c.a[0]; });
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]);
    sh.getRange("A:Z").setNumberFormat("@");
  }
  return sh;
}

/* header row -> for each canonical field, the 0-based column index (or -1) */
function layout_(sh, kind) {
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var header = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (x) { return String(x || "").trim(); });
  var map = {};
  COLS[kind].forEach(function (c) {
    map[c.k] = -1;
    for (var i = 0; i < c.a.length && map[c.k] < 0; i++) {
      for (var j = 0; j < header.length; j++) {
        if (header[j].toLowerCase() === c.a[i].toLowerCase()) { map[c.k] = j; break; }
      }
    }
  });
  return { header: header, map: map };
}

function ensureColumns_(sh, kind, layout) {
  var header = layout.header;
  COLS[kind].forEach(function (c) {
    if (layout.map[c.k] >= 0) return;
    header.push(c.a[0]);
    layout.map[c.k] = header.length - 1;
    var r = sh.getRange(1, header.length);
    r.setNumberFormat("@");
    r.setValue(c.a[0]);
  });
  return layout;
}

function cellToStr_(v, field) {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    if (field === "forDate" || field === "date") return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd");
    return v.toISOString();
  }
  return String(v);
}

function readRowsWithIndex_(kind) {
  var sh = sheet_(kind);
  var layout = layout_(sh, kind);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, layout.header.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var data = {};
    var any = false;
    COLS[kind].forEach(function (c) {
      var idx = layout.map[c.k];
      var v = idx >= 0 ? cellToStr_(values[i][idx], c.k) : "";
      data[c.k] = v;
      if (v !== "") any = true;
    });
    if (!any) continue;
    out.push({ rowIndex: i + 2, data: data });
  }
  return out;
}

function readRows_(kind) {
  return readRowsWithIndex_(kind).map(function (r) { return r.data; });
}

function normalize_(kind, src) {
  var row = {};
  COLS[kind].forEach(function (c) {
    var v = src[c.k];
    if (v === undefined || v === null || v === "") {
      for (var i = 0; i < c.a.length; i++) {
        if (src[c.a[i]] !== undefined && src[c.a[i]] !== null && src[c.a[i]] !== "") { v = src[c.a[i]]; break; }
      }
    }
    row[c.k] = v === undefined || v === null ? "" : String(v);
  });
  return row;
}

function upsert_(kind, row) {
  var sh = sheet_(kind);
  var layout = ensureColumns_(sh, kind, layout_(sh, kind));
  var existing = readRowsWithIndex_(kind);
  var now = new Date().toISOString();
  var matchKey = null;
  if (kind === "ro") matchKey = function (r) { return r.eid === row.eid && r.forDate === row.forDate; };
  if (kind === "ob") matchKey = function (r) { return r.eid === row.eid && r.month === row.month && r.option === row.option && r.itemKey === row.itemKey; };

  var found = null;
  if (matchKey) {
    for (var i = 0; i < existing.length; i++) {
      if (matchKey(existing[i].data)) { found = existing[i]; break; }
    }
  }
  if (!row.id) row.id = found ? found.data.id : Utilities.getUuid();
  if (!row.createdAt) row.createdAt = found ? found.data.createdAt : now;

  var width = layout.header.length;
  var out = [];
  for (var c = 0; c < width; c++) out.push("");
  COLS[kind].forEach(function (col) {
    var idx = layout.map[col.k];
    if (idx >= 0) out[idx] = row[col.k] === undefined ? "" : row[col.k];
  });

  if (found) {
    sh.getRange(found.rowIndex, 1, 1, width).setValues([out]);
    return { id: row.id, updated: true };
  }
  sh.appendRow(out);
  try {
    var newRow = sh.getRange(sh.getLastRow(), 1, 1, width);
    newRow.setNumberFormat("@");
    newRow.setValues([out]);
  } catch (e) {}
  return { id: row.id, updated: false };
}

function legacyRows_(kind, rows) {
  var m = LEGACY_OUT[kind] || {};
  return rows.map(function (r) {
    var o = {};
    Object.keys(r).forEach(function (k) { o[k] = r[k]; });
    Object.keys(m).forEach(function (k) { if (r[k] !== undefined) o[m[k]] = r[k]; });
    o.agentEid = r.eid;
    return o;
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ optional one-time repair
 * Some earlier builds appended roster rows one column to the left
 * (EID in the forDate column, date in the agentName column, shift in tl).
 * Run this once from the Apps Script editor if "roster_requirements" shows
 * such rows; it only touches rows that match that exact broken pattern.
 */
function repairShiftedRosterRows() {
  var sh = sheet_("ro");
  var layout = layout_(sh, "ro");
  var rows = readRowsWithIndex_("ro");
  var fixed = 0;
  rows.forEach(function (r) {
    var d = r.data;
    var isDate = /^\d{4}-\d{2}-\d{2}$/.test(d.agentName || "");
    var isEid = /^\d{5,}$/.test(d.forDate || "");
    if (!isDate || !isEid) return;
    var oldForDate = d.forDate;   // actually the EID
    var oldAgentName = d.agentName; // actually the date
    var oldEid = d.eid;           // actually the name
    var oldTl = d.tl;             // actually the shift
    var newRow = {
      id: d.id, createdAt: d.createdAt,
      eid: oldForDate, forDate: oldAgentName, agentName: oldEid,
      tl: "", shift: oldTl
    };
    var width = layout.header.length;
    var out = [];
    for (var c = 0; c < width; c++) out.push("");
    COLS.ro.forEach(function (col) {
      var idx = layout.map[col.k];
      if (idx >= 0) out[idx] = newRow[col.k] === undefined ? "" : newRow[col.k];
    });
    sh.getRange(r.rowIndex, 1, 1, width).setValues([out]);
    fixed++;
  });
  Logger.log("Repaired " + fixed + " shifted roster row(s).");
  return fixed;
}
