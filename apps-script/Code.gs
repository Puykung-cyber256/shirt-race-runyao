/**
 * Google Apps Script — หลังบ้านของเว็บสั่งเสื้อ RUNยาว
 * หน้าที่: รับออเดอร์จาก Next.js → บันทึกลง Google Sheet + อัปสลิปขึ้น Google Drive
 *          และส่งรายการออเดอร์กลับให้หน้า Admin
 *
 * ตั้งค่าใน Project Settings → Script Properties (ดู README.md):
 *   SHEET_ID   = ไอดีของ Google Sheet
 *   FOLDER_ID  = ไอดีโฟลเดอร์ Drive สำหรับเก็บสลิป
 *   SECRET     = สตริงลับ (ต้องตรงกับ APPS_SCRIPT_SECRET ฝั่ง Next.js)
 */

var HEADERS = [
  "Timestamp",
  "OrderID",
  "Name",
  "Phone",
  "ItemsText",
  "ItemsJSON",
  "TotalQty",
  "PaymentMethod",
  "TotalAmount",
  "SlipURL",
  "Status",
];

function doGet() {
  return jsonOut({ status: "ok", message: "Runyao order backend is running" });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var props = PropertiesService.getScriptProperties();

    if (body.secret !== props.getProperty("SECRET")) {
      return jsonOut({ status: "error", message: "unauthorized" });
    }

    if (body.action === "create") return createOrder(body, props);
    if (body.action === "list") return listOrders(props);
    if (body.action === "listPrices") return listPrices(props);
    if (body.action === "savePrices") return savePrices(body, props);
    if (body.action === "getSettings") return getSettings(props);
    if (body.action === "saveSettings") return saveSettings(body, props);
    if (body.action === "listStock") return listStock(props);
    if (body.action === "saveStock") return saveStock(body, props);
    if (body.action === "getAvailability") return getAvailability(props);
    if (body.action === "listModels") return listModels(props);
    if (body.action === "saveModels") return saveModels(body, props);
    return jsonOut({ status: "error", message: "unknown action" });
  } catch (err) {
    return jsonOut({ status: "error", message: String(err) });
  }
}

function getSheet(props) {
  var ss = SpreadsheetApp.openById(props.getProperty("SHEET_ID"));
  var sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function createOrder(data, props) {
  // ล็อกทั้งการเช็กสต็อก + บันทึก เพื่อกันสองคนแย่งตัวสุดท้ายพร้อมกัน
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (e) {
    return jsonOut({ status: "error", message: "ระบบกำลังไม่ว่าง กรุณาลองใหม่อีกครั้ง" });
  }
  try {
    // ----- เช็กจำนวนคงเหลือ (เฉพาะไซส์ที่จำกัด) -----
    var incoming = {};
    var nameOf = {};
    try {
      var arr = JSON.parse(data.itemsJson || "[]");
      for (var j = 0; j < arr.length; j++) {
        var key = String(arr[j].modelId) + "|" + String(arr[j].size);
        incoming[key] = (incoming[key] || 0) + 1;
        nameOf[String(arr[j].modelId)] = arr[j].modelName || arr[j].modelId;
      }
    } catch (e) {}

    var stock = readStock(props);
    var hasLimit = false;
    for (var sk in stock) {
      hasLimit = true;
      break;
    }
    if (hasLimit) {
      var sold = computeSold(props);
      var over = [];
      for (var k in incoming) {
        if (stock[k] !== undefined) {
          var remain = stock[k] - (sold[k] || 0);
          if (remain < 0) remain = 0;
          if (incoming[k] > remain) {
            var parts = k.split("|");
            over.push((nameOf[parts[0]] || parts[0]) + " ไซส์ " + parts[1] + " (เหลือ " + remain + ")");
          }
        }
      }
      if (over.length > 0) {
        return jsonOut({
          status: "error",
          soldOut: true,
          message: "ขออภัย สินค้าบางรายการไม่พอ: " + over.join(", ") + " กรุณาปรับจำนวน/ไซส์แล้วลองใหม่",
        });
      }
    }

    // ----- ผ่านแล้ว บันทึกออเดอร์ -----
    var sheet = getSheet(props);
    var now = new Date();
    var orderId = "RY" + Utilities.formatDate(now, "GMT+7", "yyMMdd-HHmmss");

    var slipUrl = "-";
    if (data.paymentMethod === "โอนเงิน" && data.slipBase64) {
      slipUrl = saveSlip(data.slipBase64, orderId, data.customerName, props);
    }

    sheet.appendRow([
      now, // Timestamp
      orderId, // OrderID
      data.customerName, // Name
      "'" + data.phone, // Phone (นำหน้าด้วย ' กันเลข 0 หาย)
      data.itemsText, // ItemsText
      data.itemsJson, // ItemsJSON
      data.totalQty, // TotalQty
      data.paymentMethod, // PaymentMethod
      data.totalAmount, // TotalAmount
      slipUrl, // SlipURL
      "ใหม่", // Status
    ]);

    return jsonOut({
      status: "success",
      orderId: orderId,
      slipUrl: slipUrl,
      timestamp: now.toISOString(),
    });
  } finally {
    lock.releaseLock();
  }
}

function saveSlip(dataUrl, orderId, name, props) {
  var folder = DriveApp.getFolderById(props.getProperty("FOLDER_ID"));
  var parts = String(dataUrl).split(",");
  var meta = parts[0]; // เช่น data:image/png;base64
  var contentType = meta.substring(meta.indexOf(":") + 1, meta.indexOf(";"));
  var ext = (contentType.split("/")[1] || "png").split("+")[0];
  var bytes = Utilities.base64Decode(parts[1]);
  var safeName = String(name).replace(/[\\/:*?"<>|]/g, "_");
  var blob = Utilities.newBlob(
    bytes,
    contentType,
    "slip_" + orderId + "_" + safeName + "." + ext
  );
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function listOrders(props) {
  var sheet = getSheet(props);
  var values = sheet.getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var v = values[i];
    if (!v[1]) continue; // ข้ามแถวที่ไม่มี OrderID
    rows.push({
      timestamp: v[0] instanceof Date ? v[0].toISOString() : String(v[0]),
      orderId: v[1],
      customerName: v[2],
      phone: String(v[3]).replace(/^'/, ""),
      itemsText: v[4],
      itemsJson: v[5],
      totalQty: v[6],
      paymentMethod: v[7],
      totalAmount: v[8],
      slipUrl: v[9],
      status: v[10],
    });
  }
  rows.reverse(); // ใหม่สุดขึ้นก่อน
  return jsonOut({ status: "success", rows: rows });
}

// ===================================================================
//  ราคาเสื้อแยกตามแบบ — เก็บในชีต "Prices" (คอลัมน์: ModelID | Price)
// ===================================================================

var PRICES_SHEET = "Prices";
var PRICES_HEADERS = ["ModelID", "Price"];

function getPricesSheet(props) {
  var ss = SpreadsheetApp.openById(props.getProperty("SHEET_ID"));
  var sheet = ss.getSheetByName(PRICES_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(PRICES_SHEET);
    sheet.appendRow(PRICES_HEADERS);
    sheet.getRange(1, 1, 1, PRICES_HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function listPrices(props) {
  var sheet = getPricesSheet(props);
  var values = sheet.getDataRange().getValues();
  var prices = {};
  for (var i = 1; i < values.length; i++) {
    var id = String(values[i][0]).trim();
    if (!id) continue;
    var price = Number(values[i][1]);
    if (!isNaN(price)) prices[id] = price;
  }
  return jsonOut({ status: "success", prices: prices });
}

function savePrices(data, props) {
  var list = data.prices;
  if (!Array.isArray(list)) {
    return jsonOut({ status: "error", message: "prices ต้องเป็น array" });
  }
  var sheet = getPricesSheet(props);

  // ล้างข้อมูลเดิมทั้งหมด (คงหัวตารางไว้) แล้วเขียนใหม่ทั้งชีต
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, PRICES_HEADERS.length).clearContent();
  }

  var rows = [];
  for (var i = 0; i < list.length; i++) {
    var id = String(list[i].modelId || "").trim();
    var price = Number(list[i].price);
    if (!id || isNaN(price)) continue;
    rows.push([id, price]);
  }
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, PRICES_HEADERS.length).setValues(rows);
  }

  return jsonOut({ status: "success", saved: rows.length });
}

// ===================================================================
//  ตั้งค่าร้าน — เก็บในชีต "Settings" (คอลัมน์: Key | Value)
//  ใช้คุมสถานะเปิด/ปิดรับออเดอร์ + ข้อความแจ้งเหตุผล
// ===================================================================

var SETTINGS_SHEET = "Settings";
var SETTINGS_HEADERS = ["Key", "Value"];

function getSettingsSheet(props) {
  var ss = SpreadsheetApp.openById(props.getProperty("SHEET_ID"));
  var sheet = ss.getSheetByName(SETTINGS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SETTINGS_SHEET);
    sheet.appendRow(SETTINGS_HEADERS);
    sheet.getRange(1, 1, 1, SETTINGS_HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getSettings(props) {
  var sheet = getSettingsSheet(props);
  var values = sheet.getDataRange().getValues();
  var map = {};
  for (var i = 1; i < values.length; i++) {
    var k = String(values[i][0]).trim();
    if (!k) continue;
    map[k] = values[i][1];
  }
  // ค่าตั้งต้น: เปิดรับออเดอร์ (ยังไม่เคยตั้งค่า = เปิด)
  var ordersOpen =
    map.ordersOpen === undefined ? true : String(map.ordersOpen) === "true";
  var closedMessage =
    map.closedMessage === undefined ? "" : String(map.closedMessage);
  var mode = String(map.mode || "manual") === "schedule" ? "schedule" : "manual";
  // openAt/closeAt เก็บเป็น epoch milliseconds (ตัวเลข) เพื่อเลี่ยง Sheet แปลงเป็น Date
  var openAt = toMs(map.openAt);
  var closeAt = toMs(map.closeAt);
  return jsonOut({
    status: "success",
    ordersOpen: ordersOpen,
    closedMessage: closedMessage,
    mode: mode,
    openAt: openAt,
    closeAt: closeAt,
  });
}

function toMs(v) {
  if (v === "" || v === null || v === undefined) return "";
  var n = Number(v);
  return isNaN(n) ? "" : n;
}

function saveSettings(data, props) {
  var sheet = getSettingsSheet(props);
  // เขียนทับทั้งชีต (คงหัวตาราง)
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, SETTINGS_HEADERS.length).clearContent();
  }
  var rows = [
    ["ordersOpen", data.ordersOpen ? "true" : "false"],
    ["closedMessage", String(data.closedMessage || "")],
    ["mode", String(data.mode) === "schedule" ? "schedule" : "manual"],
    ["openAt", toMs(data.openAt)],
    ["closeAt", toMs(data.closeAt)],
  ];
  sheet.getRange(2, 1, rows.length, SETTINGS_HEADERS.length).setValues(rows);
  return jsonOut({ status: "success" });
}

// ===================================================================
//  จำนวนคงเหลือต่อสี-ไซส์ — เก็บในชีต "Stock" (ModelID | Size | Qty)
//  Qty ว่าง = ไม่จำกัด (ไม่เก็บแถว), 0 = ปิดไซส์นั้น
// ===================================================================

var STOCK_SHEET = "Stock";
var STOCK_HEADERS = ["ModelID", "Size", "Qty"];

function getStockSheet(props) {
  var ss = SpreadsheetApp.openById(props.getProperty("SHEET_ID"));
  var sheet = ss.getSheetByName(STOCK_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(STOCK_SHEET);
    sheet.appendRow(STOCK_HEADERS);
    sheet.getRange(1, 1, 1, STOCK_HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// อ่านลิมิตสต็อก → { "modelId|size": qty } (เฉพาะไซส์ที่จำกัด)
function readStock(props) {
  var sheet = getStockSheet(props);
  var values = sheet.getDataRange().getValues();
  var stock = {};
  for (var i = 1; i < values.length; i++) {
    var id = String(values[i][0]).trim();
    var size = String(values[i][1]).trim();
    if (!id || !size) continue;
    var q = values[i][2];
    if (q === "" || q === null || q === undefined) continue;
    var n = Number(q);
    if (isNaN(n)) continue;
    stock[id + "|" + size] = n;
  }
  return stock;
}

function listStock(props) {
  return jsonOut({ status: "success", stock: readStock(props) });
}

function saveStock(data, props) {
  var list = data.stock;
  if (!Array.isArray(list)) {
    return jsonOut({ status: "error", message: "stock ต้องเป็น array" });
  }
  var sheet = getStockSheet(props);
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, STOCK_HEADERS.length).clearContent();
  }
  var rows = [];
  for (var i = 0; i < list.length; i++) {
    var id = String(list[i].modelId || "").trim();
    var size = String(list[i].size || "").trim();
    if (!id || !size) continue;
    var q = list[i].qty;
    if (q === "" || q === null || q === undefined) continue; // ไม่จำกัด → ไม่บันทึก
    var n = Number(q);
    if (isNaN(n) || n < 0) continue;
    rows.push([id, size, n]);
  }
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, STOCK_HEADERS.length).setValues(rows);
  }
  return jsonOut({ status: "success", saved: rows.length });
}

// นับยอดที่สั่งไปแล้วต่อ "modelId|size" จาก ItemsJSON ของทุกออเดอร์
function computeSold(props) {
  var sheet = getSheet(props);
  var values = sheet.getDataRange().getValues();
  var sold = {};
  for (var i = 1; i < values.length; i++) {
    var json = values[i][5]; // คอลัมน์ ItemsJSON
    if (!json) continue;
    try {
      var arr = JSON.parse(json);
      for (var j = 0; j < arr.length; j++) {
        var k = String(arr[j].modelId) + "|" + String(arr[j].size);
        sold[k] = (sold[k] || 0) + 1;
      }
    } catch (e) {}
  }
  return sold;
}

// คงเหลือ = ลิมิต − ยอดที่สั่งแล้ว (เฉพาะไซส์ที่จำกัด)
function getAvailability(props) {
  var stock = readStock(props);
  var sold = computeSold(props);
  var remaining = {};
  for (var k in stock) {
    var rem = stock[k] - (sold[k] || 0);
    remaining[k] = rem < 0 ? 0 : rem;
  }
  return jsonOut({ status: "success", remaining: remaining });
}

// ===================================================================
//  ปรับแต่งแบบเสื้อ (Lite) — ชื่อ / เปิด-ปิด / ลำดับ
//  เก็บในชีต "Models" (ModelID | Name | Active | SortOrder)
//  เป็นค่า "ทับ" ของที่ hardcode ไว้ในเว็บ (รูป/ไอดี ยังมาจากโค้ด)
// ===================================================================

var MODELS_SHEET = "Models";
var MODELS_HEADERS = ["ModelID", "Name", "Active", "SortOrder"];

function getModelsSheet(props) {
  var ss = SpreadsheetApp.openById(props.getProperty("SHEET_ID"));
  var sheet = ss.getSheetByName(MODELS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(MODELS_SHEET);
    sheet.appendRow(MODELS_HEADERS);
    sheet.getRange(1, 1, 1, MODELS_HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// อ่านค่าทับ → { modelId: {name, active, sortOrder} }
function readModels(props) {
  var sheet = getModelsSheet(props);
  var values = sheet.getDataRange().getValues();
  var map = {};
  for (var i = 1; i < values.length; i++) {
    var id = String(values[i][0]).trim();
    if (!id) continue;
    var name = String(values[i][1] == null ? "" : values[i][1]).trim();
    var activeRaw = values[i][2];
    var active = !(String(activeRaw) === "false" || activeRaw === false);
    var order = Number(values[i][3]);
    map[id] = {
      name: name,
      active: active,
      sortOrder: isNaN(order) ? 0 : order,
    };
  }
  return map;
}

function listModels(props) {
  return jsonOut({ status: "success", models: readModels(props) });
}

function saveModels(data, props) {
  var list = data.models;
  if (!Array.isArray(list)) {
    return jsonOut({ status: "error", message: "models ต้องเป็น array" });
  }
  var sheet = getModelsSheet(props);
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, MODELS_HEADERS.length).clearContent();
  }
  var rows = [];
  for (var i = 0; i < list.length; i++) {
    var id = String(list[i].modelId || "").trim();
    if (!id) continue;
    var name = String(list[i].name || "").trim();
    var active = list[i].active === false ? "false" : "true";
    var order = Number(list[i].sortOrder);
    rows.push([id, name, active, isNaN(order) ? i : order]);
  }
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, MODELS_HEADERS.length).setValues(rows);
  }
  return jsonOut({ status: "success", saved: rows.length });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
