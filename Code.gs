/**
 * Farm Manager - Google Apps Script Backend (Code.gs)
 * 
 * 7 Tabs supported:
 * 1. Users      (id, username, pin, name, role)
 * 2. Settings   (key, value)
 * 3. Plans      (id, crop, beds, bpb, gap, start, days, hw, y, p, cb)
 * 4. Harvest    (id, date, crop, kg, note)
 * 5. Income     (id, date, crop, cat, kg, pr, amt, buyer, paid, note)
 * 6. Expenses   (id, date, crop, cat, amt, note)
 * 7. Tasks      (id, pid, title, date, done)
 * 
 * Deployment Instructions:
 * 1. Open Google Sheets -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs.
 * 3. Click "Deploy" -> "New deployment" -> Select type "Web app".
 * 4. Execute as: "Me" | Who has access: "Anyone".
 * 5. Copy the generated Web App URL and paste it into Farm Manager Settings!
 */

// Simple Trigger: Fires immediately whenever ANY user manually edits ANY cell in the Google Sheet.
// Sets 'last_modified' timestamp so the website discovers and applies changes within seconds.
function onEdit(e) {
  try {
    PropertiesService.getScriptProperties().setProperty('last_modified', String(Date.now()));
  } catch (err) {}
}

const SCHEMAS = {
  Users: ['id', 'username', 'pin', 'name', 'role'],
  Settings: ['key', 'value'],
  Plans: ['id', 'crop', 'beds', 'bpb', 'gap', 'start', 'days', 'hw', 'y', 'p', 'cb'],
  Harvest: ['id', 'date', 'crop', 'kg', 'note'],
  Income: ['id', 'date', 'crop', 'cat', 'kg', 'pr', 'amt', 'buyer', 'paid', 'note'],
  Expenses: ['id', 'date', 'crop', 'cat', 'amt', 'note'],
  Tasks: ['id', 'pid', 'title', 'date', 'done']
};

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    }
  }
  return sheet;
}

function readSheetData(sheet, headers) {
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  const rows = [];
  const fileHeaders = data[0].map(h => String(h).trim());

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    // Skip empty rows
    if (row.every(c => c === '' || c === null || c === undefined)) continue;
    const item = {};
    for (let c = 0; c < fileHeaders.length; c++) {
      const key = fileHeaders[c];
      let val = row[c];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      item[key] = val;
    }
    rows.push(item);
  }
  return rows;
}

function writeSheetData(sheet, headers, rows) {
  sheet.clearContents();
  sheet.appendRow(headers);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');

  if (!rows || rows.length === 0) return;

  const matrix = rows.map(item => {
    return headers.map(h => {
      const v = item[h];
      return v === undefined || v === null ? '' : v;
    });
  });

  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

function handlePull(ss) {
  const usersSheet = getOrCreateSheet(ss, 'Users', SCHEMAS.Users);
  const settingsSheet = getOrCreateSheet(ss, 'Settings', SCHEMAS.Settings);
  const plansSheet = getOrCreateSheet(ss, 'Plans', SCHEMAS.Plans);
  const harvSheet = getOrCreateSheet(ss, 'Harvest', SCHEMAS.Harvest);
  const incSheet = getOrCreateSheet(ss, 'Income', SCHEMAS.Income);
  const expSheet = getOrCreateSheet(ss, 'Expenses', SCHEMAS.Expenses);
  const tasksSheet = getOrCreateSheet(ss, 'Tasks', SCHEMAS.Tasks);

  const users = readSheetData(usersSheet, SCHEMAS.Users);
  const rawSet = readSheetData(settingsSheet, SCHEMAS.Settings);
  const plans = readSheetData(plansSheet, SCHEMAS.Plans);
  const harv = readSheetData(harvSheet, SCHEMAS.Harvest);
  const inc = readSheetData(incSheet, SCHEMAS.Income);
  const exp = readSheetData(expSheet, SCHEMAS.Expenses);
  const tasks = readSheetData(tasksSheet, SCHEMAS.Tasks);

  // Convert settings key-value rows to object
  const set = {};
  rawSet.forEach(r => {
    if (r.key) set[r.key] = isNaN(Number(r.value)) ? r.value : Number(r.value);
  });

  return {
    status: 'success',
    data: {
      users,
      set: Object.keys(set).length > 0 ? set : null,
      plans,
      harv,
      inc,
      exp,
      tasks
    }
  };
}

function handlePushAll(ss, data) {
  if (!data) throw new Error('No data provided in push_all payload');

  if (data.users) {
    const s = getOrCreateSheet(ss, 'Users', SCHEMAS.Users);
    writeSheetData(s, SCHEMAS.Users, data.users);
  }

  if (data.set) {
    const s = getOrCreateSheet(ss, 'Settings', SCHEMAS.Settings);
    const rows = Object.entries(data.set).map(([k, v]) => ({ key: k, value: v }));
    writeSheetData(s, SCHEMAS.Settings, rows);
  }

  if (data.plans) {
    const s = getOrCreateSheet(ss, 'Plans', SCHEMAS.Plans);
    writeSheetData(s, SCHEMAS.Plans, data.plans);
  }

  if (data.harv) {
    const s = getOrCreateSheet(ss, 'Harvest', SCHEMAS.Harvest);
    writeSheetData(s, SCHEMAS.Harvest, data.harv);
  }

  if (data.inc) {
    const s = getOrCreateSheet(ss, 'Income', SCHEMAS.Income);
    writeSheetData(s, SCHEMAS.Income, data.inc);
  }

  if (data.exp) {
    const s = getOrCreateSheet(ss, 'Expenses', SCHEMAS.Expenses);
    writeSheetData(s, SCHEMAS.Expenses, data.exp);
  }

  if (data.tasks) {
    const s = getOrCreateSheet(ss, 'Tasks', SCHEMAS.Tasks);
    writeSheetData(s, SCHEMAS.Tasks, data.tasks);
  }

  PropertiesService.getScriptProperties().setProperty('last_modified', String(Date.now()));
  return { status: 'success', message: 'All 7 tabs pushed successfully', lastModified: Date.now() };
}

function handleBatchSync(ss, items) {
  if (!items || !Array.isArray(items)) {
    return { status: 'success', message: 'No items in batch' };
  }

  const tableMap = {
    harvest: { name: 'Harvest', schema: SCHEMAS.Harvest },
    income: { name: 'Income', schema: SCHEMAS.Income },
    expense: { name: 'Expenses', schema: SCHEMAS.Expenses },
    plans: { name: 'Plans', schema: SCHEMAS.Plans },
    tasks: { name: 'Tasks', schema: SCHEMAS.Tasks },
    users: { name: 'Users', schema: SCHEMAS.Users }
  };

  items.forEach(qItem => {
    const { action, entity, data } = qItem;

    if (entity === 'settings') {
      const s = getOrCreateSheet(ss, 'Settings', SCHEMAS.Settings);
      const rows = Object.entries(data).map(([k, v]) => ({ key: k, value: v }));
      writeSheetData(s, SCHEMAS.Settings, rows);
      return;
    }

    const target = tableMap[entity];
    if (!target) return;

    const sheet = getOrCreateSheet(ss, target.name, target.schema);
    const existing = readSheetData(sheet, target.schema);

    if (action === 'add') {
      existing.push(data);
      writeSheetData(sheet, target.schema, existing);
    } else if (action === 'update') {
      const idx = existing.findIndex(x => String(x.id) === String(data.id));
      if (idx !== -1) {
        existing[idx] = Object.assign({}, existing[idx], data);
      } else {
        existing.push(data);
      }
      writeSheetData(sheet, target.schema, existing);
    } else if (action === 'delete') {
      const filtered = existing.filter(x => String(x.id) !== String(data.id));
      writeSheetData(sheet, target.schema, filtered);
    }
  });

  PropertiesService.getScriptProperties().setProperty('last_modified', String(Date.now()));
  return { status: 'success', message: `Processed ${items.length} queued operations`, lastModified: Date.now() };
}

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = e && e.parameter ? e.parameter.action : 'pull';
    const since = e && e.parameter && e.parameter.since ? Number(e.parameter.since) : 0;
    let result;

    if (action === 'poll' || action === 'check_updates') {
      const lastModProp = PropertiesService.getScriptProperties().getProperty('last_modified');
      const lastMod = lastModProp ? Number(lastModProp) : Date.now();

      // If client has latest version and no cell edits occurred, return fast 200 without reading sheets!
      if (since && lastMod && since >= lastMod) {
        result = { status: 'success', modified: false, lastModified: lastMod };
      } else {
        result = handlePull(ss);
        result.modified = true;
        result.lastModified = lastMod;
      }
    } else if (action === 'pull') {
      result = handlePull(ss);
      result.lastModified = Number(PropertiesService.getScriptProperties().getProperty('last_modified') || Date.now());
    } else {
      result = { status: 'error', message: 'Unknown GET action' };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let body = {};

    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }

    const action = body.action || 'pull';
    let result;

    if (action === 'pull') {
      result = handlePull(ss);
    } else if (action === 'push_all') {
      result = handlePushAll(ss, body.data);
    } else if (action === 'batch_sync') {
      result = handleBatchSync(ss, body.items);
    } else {
      result = { status: 'error', message: `Unsupported action: ${action}` };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
