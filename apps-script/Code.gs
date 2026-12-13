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
  return jsonOut({
    status: "success",
    ordersOpen: ordersOpen,
    closedMessage: closedMessage,
  });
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
  ];
  sheet.getRange(2, 1, rows.length, SETTINGS_HEADERS.length).setValues(rows);
  return jsonOut({ status: "success" });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
