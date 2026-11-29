/**
 * Farm Manager — Core Application Logic
 * Balance-inspired Minimalist & Premium UI
 * Ultra-Resilient Engine with Google Sheets Linking & Error Boundaries
 */

import { Api } from './api.js';
import { Icons, CROP_ICON_MAP, EXP_ICON_MAP } from './icons.js';

// --- Global Utilities & Constants ---
export const $ = id => document.getElementById(id);
export const KEY = 'farmmgr2';
export const USER_KEY = 'farm_user';
export const COL = ['#10b981', '#f43f5e', '#fbbf24', '#a855f7', '#06b6d4', '#f97316'];

export const T = () => new Date().toISOString().slice(0, 10);

// Resilient Date utility: NEVER throws RangeError
export const D = (s, n = 0) => {
  if (!s) return T();
  try {
    const cleanStr = String(s).split('T')[0].trim();
    if (!cleanStr) return T();
    const d = new Date(cleanStr + 'T00:00:00Z');
    if (isNaN(d.getTime())) return T();
    d.setUTCDate(d.getUTCDate() + (Number(n) || 0));
    return d.toISOString().slice(0, 10);
  } catch (e) {
    return T();
  }
};

export const uid = () => Math.random().toString(36).slice(2, 9);
export const fm = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

export const PRE = {
  Palak: [40, 202, 15, 15],
  Tomato: [120, 300, 40, 50],
  Radish: [45, 180, 30, 10],
  'Snake gourd': [120, 135, 40, 45]
};

export const CATS = ['Seed', 'Manure', 'Labour', 'Water', 'Pesticide', 'Transport', 'Equipment', 'Other'];
export const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// --- Application State ---
let S = null;
let currentTab = 'dash';
let HD = T();
let ALLT = false;
let currentUser = null;
let HR = [];
let quickLogType = 'harvest';
let harvestFilter = 'all';
let selectedQuickCategory = 'Tomato';

export const cropIcon = (c, size = 20) => (CROP_ICON_MAP[c] || Icons.cropDefault)(size);
export const expIcon = (cat, size = 20) => (EXP_ICON_MAP[cat] || Icons.box)(size);

// Resilient Staggered batch calculation
export const batches = p => {
  if (!p) return [];
  const beds = Number(p.beds) || 0;
  const bpb = Math.max(1, Number(p.bpb) || 1);
  const days = Math.max(1, Number(p.days) || 1);
  const hw = Math.max(1, Number(p.hw) || 1);
  const gap = Math.max(0, Number(p.gap) || 0);
  const start = p.start || T();

  if (beds <= 0) return [];
  const n = Math.ceil(beds / bpb);
  const a = [];
  for (let i = 0; i < n; i++) {
    const sow = D(start, i * gap);
    const hs = D(sow, days);
    a.push({
      i,
      beds: Math.min(bpb, beds - i * bpb),
      sow,
      hs,
      he: D(hs, hw - 1)
    });
  }
  return a;
};

export const lf = () => 1 - (Number(S?.set?.loss) || 0) / 100;

export const pend = p => {
  const b = batches(p);
  if (!b || b.length === 0) return p?.start || T();
  return b[b.length - 1].he;
};

export const pfirst = p => {
  const b = batches(p);
  if (!b || b.length === 0) return p?.start || T();
  return b[0].hs;
};

export const pk = p => (Number(p?.beds) || 0) * (Number(p?.y) || 0) * lf();
export const prev = p => pk(p) * (Number(p?.p) || 0);

export function addPlan(o, p) {
  p.id = p.id || uid();
  p.crop = p.crop || 'Crop';
  p.beds = Number(p.beds) || 80;
  p.bpb = Number(p.bpb) || 3;
  p.gap = Number(p.gap) || 3;
  p.start = p.start || D(T(), 2);
  p.days = Number(p.days) || 60;
  p.hw = Number(p.hw) || 20;
  p.y = Number(p.y) || 100;
  p.p = Number(p.p) || 30;
  p.cb = Number(p.cb) || 0;

  o.plans = o.plans || [];
  o.tasks = o.tasks || [];
  o.plans.push(p);

  batches(p).forEach(b => {
    o.tasks.push({
      id: uid(),
      pid: p.id,
      title: `Sow ${b.beds} beds – ${p.crop}`,
      date: b.sow,
      done: false
    });
    o.tasks.push({
      id: uid(),
      pid: p.id,
      title: `Harvest starts (${b.beds} beds) – ${p.crop}`,
      date: b.hs,
      done: false
    });
  });
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    console.error('Storage quota exceeded:', e);
  }
}

export const cur = () => (S?.plans || []).map(p => p.crop).filter((v, i, a) => v && a.indexOf(v) === i);
export const colr = c => COL[Math.max(0, cur().indexOf(c)) % 6];

// Expected harvest on a given day
export const expOn = d => {
  const m = {};
  (S?.plans || []).forEach(p => {
    if (!p || !p.crop) return;
    const hw = Math.max(1, Number(p.hw) || 1);
    const y = Number(p.y) || 0;
    const pr = Number(p.p) || 0;
    batches(p).forEach(b => {
      if (b.hs <= d && d <= b.he) {
        const o = (m[p.crop] = m[p.crop] || { pick: 0, pr, bd: 0 });
        o.pick += (b.beds * y) / hw;
        o.bd += b.beds;
      }
    });
  });
  return m;
};

// Iterate future expected sales
export const fut = cb => {
  const t = T();
  (S?.plans || []).forEach(p => {
    if (!p) return;
    const hw = Math.max(1, Number(p.hw) || 1);
    const y = Number(p.y) || 0;
    const pr = Number(p.p) || 0;
    batches(p).forEach(b => {
      for (let j = 0; j < hw; j++) {
        const d = D(b.hs, j);
        if (d >= t) {
          cb(d, ((b.beds * y) / hw) * lf() * pr);
        }
      }
    });
  });
};

export const sum = (a, k = 'amt') => (Array.isArray(a) ? a : []).reduce((s, x) => s + (Number(x?.[k]) || 0), 0);
export const kgOn = (d, c) => sum((S?.harv || []).filter(x => x && x.date === d && x.crop === c), 'kg');
export const soldOn = (d, c) => sum((S?.inc || []).filter(x => x && x.date === d && x.crop === c), 'kg');
export const lastPr = c => {
  const x = (S?.inc || []).filter(y => y && y.crop === c && y.pr).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (x && x.pr) return Number(x.pr);
  const p = (S?.plans || []).find(y => y && y.crop === c);
  return p ? Number(p.p) : 0;
};

// Seed default plans
function seedDefaults(state) {
  state.set = { acre: 1, bw: 3, bl: 100, pw: 1.5, nb: 80, loss: 30, lab: 30000 };
  state.plans = [];
  state.tasks = [];
  state.inc = [];
  state.exp = [];
  state.harv = [];
  state.users = state.users && state.users.length > 0 ? state.users : [
    { id: 'u1', username: 'admin', pin: '1234', name: 'Farmer', role: 'admin' }
  ];

  Object.entries(PRE).forEach(([c, v]) =>
    addPlan(state, {
      crop: c,
      beds: 80,
      bpb: 3,
      gap: 3,
      start: D(T(), 2),
      days: v[0],
      hw: v[3],
      y: v[1],
      p: v[2],
      cb: Math.round(v[1] * v[2] * 0.15)
    })
  );
  save();
}

// --- Initializing State ---
export function initState() {
  try {
    S = JSON.parse(localStorage.getItem(KEY));
  } catch (e) {
    S = null;
  }

  if (!S || typeof S !== 'object') S = {};
  if (!S.set) S.set = { acre: 1, bw: 3, bl: 100, pw: 1.5, nb: 80, loss: 30, lab: 30000 };
  if (!Array.isArray(S.inc)) S.inc = [];
  if (!Array.isArray(S.exp)) S.exp = [];
  if (!Array.isArray(S.tasks)) S.tasks = [];
  if (!Array.isArray(S.harv)) S.harv = [];
  if (!Array.isArray(S.users) || S.users.length === 0) {
    S.users = [{ id: 'u1', username: 'admin', pin: '1234', name: 'Farmer', role: 'admin' }];
  }

  // Ensure plans exist
  if (!Array.isArray(S.plans) || S.plans.length === 0) {
    seedDefaults(S);
  } else {
    // Validate each plan object
    S.plans.forEach(p => {
      if (!p.start) p.start = T();
      p.beds = Number(p.beds) || 80;
      p.bpb = Number(p.bpb) || 3;
      p.days = Number(p.days) || 60;
      p.hw = Number(p.hw) || 15;
      p.y = Number(p.y) || 100;
      p.p = Number(p.p) || 30;
    });
  }

  // Restore current user session
  try {
    currentUser = JSON.parse(localStorage.getItem(USER_KEY));
  } catch (e) {
    currentUser = null;
  }

  // If session exists, sync with latest user attributes in S.users
  if (currentUser && Array.isArray(S.users)) {
    const fresh = S.users.find(u => String(u.id) === String(currentUser.id) || String(u.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase());
    if (fresh) {
      currentUser = { ...currentUser, ...fresh };
      localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    }
  }
}

// --- Navigation Tabs ---
const TABS = [
  { id: 'dash', name: 'Home', icon: () => Icons.home(17) },
  { id: 'harv', name: 'Harvest', icon: () => Icons.harvest(17) },
  { id: 'plans', name: 'Schedule', icon: () => Icons.schedule(17) },
  { id: 'tasks', name: 'Tasks', icon: () => Icons.tasks(17) },
  { id: 'fc', name: 'Analytics', icon: () => Icons.analytics(17) },
  { id: 'farm', name: 'Settings', icon: () => Icons.settings(17) }
];

export function go(t) {
  currentTab = t;

  // Desktop Nav Pills
  const deskNav = $('nav-desktop');
  if (deskNav) {
    deskNav.innerHTML = TABS.map(
      x => `<button class="nav-pill ${x.id === t ? 'active' : ''}" onclick="window.app.go('${x.id}')"><span>${x.icon()}</span><span>${x.name}</span></button>`
    ).join('');
  }

  // Floating Dock Items
  const dock = $('floating-dock');
  if (dock) {
    dock.querySelectorAll('.dock-item').forEach(el => {
      const tabId = el.getAttribute('data-tab');
      if (tabId === t) el.classList.add('active');
      else el.classList.remove('active');
    });
  }

  // Render View with Error Boundary
  const views = {
    dash: viewDash,
    harv: viewHarv,
    plans: viewPlans,
    tasks: viewTasks,
    fc: viewFc,
    farm: viewFarm
  };

  const vEl = $('v');
  if (vEl) {
    try {
      vEl.innerHTML = (views[t] || viewDash)();
    } catch (err) {
      console.error(`View render error on '${t}':`, err);
      vEl.innerHTML = `
        <div class="card" style="text-align:center;padding:36px 20px;">
          <div style="font-size:36px;margin-bottom:12px;">🌱</div>
          <h2>Page display issue detected</h2>
          <p class="mu" style="margin:8px auto 20px auto;max-width:440px;">
            Some crop dates or settings were empty or formatted differently.
          </p>
          <div style="display:flex;gap:10px;justify-content:center;">
            <button class="btn btn-primary" onclick="window.app.repairData()">Restore Default Crops</button>
            <button class="btn" onclick="window.app.go('farm')">Open Settings</button>
          </div>
        </div>
      `;
    }
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Form helper
const f = (id, l, v, t = 'text', x = '') =>
  `<div class="form-group"><label>${l}</label><input id="${id}" type="${t}" value="${v ?? ''}" ${x}></div>`;
const g = id => {
  const el = $(id);
  return el ? el.value : '';
};

// --- Toast notification ---
export function showToast(message, duration = 2800) {
  let toastEl = $('app-toast');
  if (!toastEl) {
    const container = document.createElement('div');
    container.className = 'toast-container';
    container.innerHTML = `<div id="app-toast" class="toast"></div>`;
    document.body.appendChild(container);
    toastEl = $('app-toast');
  }
  toastEl.innerHTML = `<span style="color:var(--ac-text);">${Icons.check(16)}</span> <span>${message}</span>`;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), duration);
}

// --- Modals / Bottom Sheets ---
let pendingRerender = false;

export function openModal(id) {
  const m = $(id);
  if (m) {
    m.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

export function closeModal(id) {
  const m = $(id);
  if (m) {
    m.classList.remove('active');
    document.body.style.overflow = '';
  }
  if (pendingRerender && !document.querySelector('.modal-overlay.active')) {
    pendingRerender = false;
    go(currentTab);
  }
}

// Live Bi-Directional Sheet Update Handler
export function handleLiveSheetUpdate(remoteData) {
  if (!remoteData) return;

  // Don't overwrite if local offline queue has in-flight updates
  if (Api.getQueue().length > 0) return;

  let hasChanges = false;

  // 1. Compare Plans
  if (Array.isArray(remoteData.plans) && remoteData.plans.length > 0) {
    if (JSON.stringify(remoteData.plans) !== JSON.stringify(S.plans)) {
      S.plans = remoteData.plans;
      // Validate plan objects
      S.plans.forEach(p => {
        if (!p.start) p.start = T();
        p.beds = Number(p.beds) || 80;
        p.bpb = Number(p.bpb) || 3;
        p.days = Number(p.days) || 60;
        p.hw = Number(p.hw) || 15;
        p.y = Number(p.y) || 100;
        p.p = Number(p.p) || 30;
      });
      hasChanges = true;
    }
  }

  // 2. Compare Harvest
  if (Array.isArray(remoteData.harv)) {
    if (JSON.stringify(remoteData.harv) !== JSON.stringify(S.harv)) {
      S.harv = remoteData.harv;
      hasChanges = true;
    }
  }

  // 3. Compare Income
  if (Array.isArray(remoteData.inc)) {
    if (JSON.stringify(remoteData.inc) !== JSON.stringify(S.inc)) {
      S.inc = remoteData.inc;
      hasChanges = true;
    }
  }

  // 4. Compare Expenses
  if (Array.isArray(remoteData.exp)) {
    if (JSON.stringify(remoteData.exp) !== JSON.stringify(S.exp)) {
      S.exp = remoteData.exp;
      hasChanges = true;
    }
  }

  // 5. Compare Tasks
  if (Array.isArray(remoteData.tasks)) {
    if (JSON.stringify(remoteData.tasks) !== JSON.stringify(S.tasks)) {
      S.tasks = remoteData.tasks;
      hasChanges = true;
    }
  }

  // 6. Compare Users
  if (Array.isArray(remoteData.users) && remoteData.users.length > 0) {
    if (JSON.stringify(remoteData.users) !== JSON.stringify(S.users)) {
      S.users = remoteData.users;
      hasChanges = true;
      if (currentUser) {
        const freshUser = S.users.find(u => String(u.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase());
        if (freshUser) {
          currentUser = { ...currentUser, ...freshUser };
          localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
        }
      }
    }
  }

  // 7. Compare Settings
  if (remoteData.set && Object.keys(remoteData.set).length > 0) {
    if (JSON.stringify(remoteData.set) !== JSON.stringify(S.set)) {
      S.set = remoteData.set;
      hasChanges = true;
    }
  }

  if (hasChanges) {
    save();

    const isModalOpen = Boolean(document.querySelector('.modal-overlay.active'));
    if (isModalOpen) {
      pendingRerender = true;
    } else {
      go(currentTab);
    }

    // Flash visual confirmation on sync pill
    const pill = $('sync-status-pill');
    const label = $('sync-status-label');
    if (pill && label) {
      pill.classList.add('updated');
      label.textContent = 'Updated from Sheet';
      setTimeout(() => {
        pill.classList.remove('updated');
        Api.notifyStatus();
      }, 2500);
    }
  }
}

// Restore / Repair data
export function repairData() {
  seedDefaults(S);
  showToast('Restored default crop schedule!');
  go('dash');
}

// Edit Profile Name
export function editProfileName() {
  const current = currentUser?.name || 'Farmer';
  const name = prompt('Enter your name to display on the dashboard:', current);
  if (name && name.trim()) {
    currentUser.name = name.trim();
    localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    if (S?.users) {
      const u = S.users.find(x => String(x.id) === String(currentUser.id) || String(x.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase());
      if (u) {
        u.name = currentUser.name;
        Api.enqueue('update', 'users', u);
      }
      save();
    }
    renderAppShell();
    showToast(`Name updated to ${currentUser.name}`);
  }
}

// Change User PIN
export function changeUserPin() {
  const newPin = prompt('Enter a new 4-digit security PIN:');
  if (newPin && newPin.trim()) {
    const cleanPin = newPin.trim();
    currentUser.pin = cleanPin;
    localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    if (S?.users) {
      const u = S.users.find(x => String(x.id) === String(currentUser.id) || String(x.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase());
      if (u) {
        u.pin = cleanPin;
        Api.enqueue('update', 'users', u);
      }
      save();
    }
    showToast('PIN successfully updated and queued for Google Sheets!');
    go('farm');
  }
}

// Open modal to add a new user
export function addUserModal() {
  const idEl = $('modal-u-id');
  const nameEl = $('modal-u-name');
  const userEl = $('modal-u-user');
  const pinEl = $('modal-u-pin');
  const roleEl = $('modal-u-role');
  const titleEl = $('modal-u-title');

  if (idEl) idEl.value = '';
  if (nameEl) nameEl.value = '';
  if (userEl) userEl.value = '';
  if (pinEl) pinEl.value = '';
  if (roleEl) roleEl.value = 'farmer';
  if (titleEl) titleEl.textContent = 'Add Authorized Sheet User';

  openModal('modal-user-edit');
}

// Open modal to edit an existing user
export function editUserModal(userId) {
  const user = (S?.users || []).find(u => String(u.id) === String(userId));
  if (!user) return;

  const idEl = $('modal-u-id');
  const nameEl = $('modal-u-name');
  const userEl = $('modal-u-user');
  const pinEl = $('modal-u-pin');
  const roleEl = $('modal-u-role');
  const titleEl = $('modal-u-title');

  if (idEl) idEl.value = user.id;
  if (nameEl) nameEl.value = user.name || '';
  if (userEl) userEl.value = user.username || '';
  if (pinEl) pinEl.value = user.pin || '';
  if (roleEl) roleEl.value = user.role || 'farmer';
  if (titleEl) titleEl.textContent = 'Edit Sheet User';

  openModal('modal-user-edit');
}

// Save user from modal
export function saveUserModal() {
  const id = ($('modal-u-id')?.value || '').trim();
  const name = ($('modal-u-name')?.value || '').trim();
  const username = ($('modal-u-user')?.value || '').trim();
  const pin = ($('modal-u-pin')?.value || '').trim();
  const role = ($('modal-u-role')?.value || 'farmer').trim();

  if (!name || !username || !pin) {
    alert('Please fill in Name, Username, and Security PIN.');
    return;
  }

  if (!Array.isArray(S.users)) S.users = [];

  if (id) {
    // Update existing user
    const idx = S.users.findIndex(u => String(u.id) === String(id));
    if (idx !== -1) {
      S.users[idx] = { ...S.users[idx], name, username, pin, role };
      Api.enqueue('update', 'users', S.users[idx]);
      if (currentUser && (String(currentUser.id) === String(id) || String(currentUser.username).toLowerCase() === username.toLowerCase())) {
        currentUser = { ...currentUser, name, username, pin, role };
        localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
      }
    }
  } else {
    // Check if username already exists
    const exists = S.users.some(u => String(u.username || '').toLowerCase() === username.toLowerCase());
    if (exists) {
      alert(`Username "${username}" is already taken. Please choose another username.`);
      return;
    }
    const newUser = {
      id: 'u_' + uid(),
      username,
      pin,
      name,
      role
    };
    S.users.push(newUser);
    Api.enqueue('add', 'users', newUser);
  }

  save();
  closeModal('modal-user-edit');
  showToast('User saved and synced to Google Sheet!');
  go('farm');
}

// Delete user
export function deleteUser(userId) {
  const user = (S?.users || []).find(u => String(u.id) === String(userId));
  if (!user) return;

  if (currentUser && (String(currentUser.id) === String(user.id) || String(currentUser.username).toLowerCase() === String(user.username).toLowerCase())) {
    alert('You cannot delete your own currently logged-in account.');
    return;
  }

  if (!confirm(`Are you sure you want to remove user "${user.name || user.username}"?\nThis will delete them from your Google Sheet Users tab as well.`)) {
    return;
  }

  S.users = S.users.filter(u => String(u.id) !== String(userId));
  Api.enqueue('delete', 'users', { id: userId });
  save();
  showToast('User removed from sheet.');
  go('farm');
}

// Sync users specifically from Google Sheets
export async function syncUsersFromGoogleSheets() {
  if (!Api.isConfigured()) {
    alert('Google Apps Script URL is not configured yet. Paste your URL in Settings.');
    return;
  }
  try {
    showToast('Syncing users with Google Sheet...');
    const result = await Api.pullFromSheets();
    if (result?.data?.users && Array.isArray(result.data.users)) {
      S.users = result.data.users;
      save();
      // If current user is in the sheet, update their profile
      if (currentUser) {
        const matching = S.users.find(u => String(u.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase());
        if (matching) {
          currentUser = { ...currentUser, ...matching };
          localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
        }
      }
      showToast(`Updated ${result.data.users.length} users from Google Sheet!`);
      go('farm');
    }
  } catch (err) {
    alert('User sync failed: ' + err.message);
  }
}

// --- VIEWS IMPLEMENTATION ---

// 1. Dashboard View
function viewDash() {
  const ti = sum(S?.inc);
  const te = sum(S?.exp);
  const net = ti - te;
  const now = T();
  let f90 = 0;
  fut((d, v) => {
    if (d <= D(now, 90)) f90 += v;
  });

  const ex = expOn(now);
  const sow = {};
  (S?.plans || []).forEach(p =>
    batches(p).forEach(b => {
      if (b.sow === now) sow[p.crop] = (sow[p.crop] || 0) + b.beds;
    })
  );

  const overdue = (S?.tasks || []).filter(t => t && !t.done && t.date < now).length;
  const upTasks = (S?.tasks || [])
    .filter(t => t && !t.done && t.date <= D(now, 7))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, 5);

  const recentHarvest = (S?.harv || []).slice(-3).reverse();
  const recentSales = (S?.inc || []).slice(-3).reverse();

  return `
    <!-- Balance Signature Hero Balance Card -->
    <div class="hero-card">
      <div class="hero-label">
        <span>FARM NET WORTH</span>
        <span style="opacity:0.4;">•</span>
        <span>RECORDED PROFIT</span>
      </div>
      <div class="hero-amount">${fm(net)}</div>
      
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <div class="hero-pill">
          ${Icons.arrowUpRight(13)}
          <span>${fm(f90)} expected sales in next 90 days</span>
        </div>
      </div>

      <!-- Twin Split Flow Cards -->
      <div class="flow-grid">
        <div class="flow-card">
          <div class="flow-card-label">Recorded Sales</div>
          <div class="flow-card-amount pos">${fm(ti)}</div>
          <div class="flow-card-sub">${(S?.inc || []).length} sales recorded</div>
        </div>
        <div class="flow-card flow-dark">
          <div class="flow-card-label">Recorded Expenses</div>
          <div class="flow-card-amount neg">${fm(te)}</div>
          <div class="flow-card-sub">${(S?.exp || []).length} expense entries</div>
        </div>
      </div>
    </div>

    <!-- Balance Smart Insight Card -->
    <div class="insight-card">
      <div class="insight-tag">
        ${Icons.sparkle(13, 'var(--ac-text)')}
        <span>AI FARM INSIGHT</span>
      </div>
      <div class="insight-text">
        ${
          overdue > 0
            ? `You have <b>${overdue} overdue farm task(s)</b>. Timely weeding and irrigation can protect up to 15% of your staggered crop yield.`
            : `Crop rotation is on schedule across <b>${(S?.plans || []).length} active crop plans</b> on ${S?.set?.nb || 80} beds. Projected 12-month net cashflow is healthy.`
        }
      </div>
      <div class="insight-actions">
        <button class="btn btn-sm btn-primary" onclick="window.app.openQuickLog('harvest')">+ Record Harvest</button>
        <button class="btn btn-sm btn-dark" onclick="window.app.go('plans')">View Schedule</button>
      </div>
    </div>

    <!-- Today's Field Operations Summary -->
    <div class="card">
      <div class="card-header">
        <h2>Field Operations Today (${now})</h2>
        <button class="btn btn-sm btn-primary" onclick="window.app.goHarvestToday()">Daily Harvest Form</button>
      </div>
      <div class="grid-2">
        <div class="kpi">
          <span>Sowing Today</span>
          <b>${Object.entries(sow).map(([c, n]) => `${c}: ${n} beds`).join(', ') || 'No sowing scheduled'}</b>
        </div>
        <div class="kpi">
          <span>Harvest Today</span>
          <b>${Object.entries(ex).map(([c, x]) => `${c} ~${Math.round(x.pick)} kg`).join(', ') || 'No picking due today'}</b>
        </div>
      </div>
    </div>

    <!-- Balance Style Activity Stream -->
    <div class="date-section-header">Recent Activity</div>
    <div class="activity-list">
      ${
        recentHarvest.length === 0 && recentSales.length === 0
          ? '<div class="card" style="text-align:center;padding:24px;color:var(--tx-muted);">No activity logged yet. Tap "+" below to record a harvest or sale!</div>'
          : ''
      }
      ${recentHarvest
        .map(
          h => `
        <div class="activity-item" onclick="window.app.editHarvestModal('${h.id}')">
          <div class="activity-left">
            <div class="activity-icon" style="background:var(--ac-soft);border-color:rgba(16,185,129,0.3);color:var(--ac-text);">${cropIcon(h.crop, 22)}</div>
            <div class="activity-info">
              <div class="activity-title">${h.crop} Harvest</div>
              <div class="activity-subtitle">${h.date} • ${h.note || 'Picked from field'}</div>
            </div>
          </div>
          <div class="activity-right">
            <div class="activity-amount pos">+${h.kg} kg</div>
            <span class="activity-badge badge-paid">Picked</span>
          </div>
        </div>
      `
        )
        .join('')}
      ${recentSales
        .map(
          s => `
        <div class="activity-item" onclick="window.app.editSaleModal('${s.id}')">
          <div class="activity-left">
            <div class="activity-icon" style="background:var(--ac-soft);color:var(--ac-text);">${Icons.sale(20)}</div>
            <div class="activity-info">
              <div class="activity-title">${s.crop || 'Crop'} Sale</div>
              <div class="activity-subtitle">${s.date} • ${s.buyer || 'Direct Market'}</div>
            </div>
          </div>
          <div class="activity-right">
            <div class="activity-amount pos">+${fm(s.amt)}</div>
            <span class="activity-badge ${s.paid ? 'badge-paid' : 'badge-pending'}">${s.paid ? 'Paid' : 'Pending'}</span>
          </div>
        </div>
      `
        )
        .join('')}
    </div>

    <!-- Upcoming Tasks -->
    ${
      upTasks.length > 0
        ? `
      <div class="date-section-header" style="margin-top:24px;">Tasks (Next 7 Days)</div>
      <div class="activity-list">
        ${upTasks
          .map(
            t => `
          <div class="activity-item">
            <div class="activity-left">
              <input type="checkbox" style="width:20px;height:20px;cursor:pointer;" onchange="window.app.tg('${t.id}')">
              <div class="activity-info">
                <div class="activity-title">${t.title}</div>
                <div class="activity-subtitle ${t.date < now ? 'neg' : ''}">Due ${t.date} ${t.date < now ? '• Overdue' : ''}</div>
              </div>
            </div>
            <button class="btn btn-sm" onclick="window.app.tg('${t.id}')">Done</button>
          </div>
        `
          )
          .join('')}
      </div>
    `
        : ''
    }
  `;
}

// 2. Daily Harvest & Sales
function viewHarv() {
  const d = HD;
  const e = expOn(d);
  const pks = (S?.harv || []).filter(x => x && x.date === d);
  const sl = (S?.inc || []).filter(x => x && x.date === d);

  HR = [...new Set([...Object.keys(e), ...pks.map(x => x.crop), ...sl.map(x => x.crop).filter(Boolean)])];

  const tp = sum(pks, 'kg');
  const ts = sum(sl, 'kg');
  const ti = sum(sl, 'amt');

  return `
    <div class="card" style="padding:16px 20px;">
      <div class="card-header" style="margin-bottom:0;">
        <h2>Activity for ${d === T() ? 'Today' : d}</h2>
        <div style="display:flex;gap:6px;align-items:center;">
          <button class="btn btn-sm" onclick="window.app.setHarvestDate(window.app.D('${d}', -1))">${Icons.chevronLeft(14)}</button>
          <input type="date" value="${d}" style="width:auto;padding:6px 10px;font-size:12px;" onchange="window.app.setHarvestDate(this.value)">
          <button class="btn btn-sm" onclick="window.app.setHarvestDate(window.app.D('${d}', 1))">${Icons.chevronRight(14)}</button>
          <button class="btn btn-sm btn-primary" onclick="window.app.setHarvestDate(window.app.T())">Today</button>
        </div>
      </div>
    </div>

    <!-- Flow Cards -->
    <div class="flow-grid" style="margin-top:0;margin-bottom:18px;">
      <div class="flow-card">
        <div class="flow-card-label">Sales Recorded</div>
        <div class="flow-card-amount pos">${fm(ti)}</div>
        <div class="flow-card-sub">${Math.round(ts)} kg sold</div>
      </div>
      <div class="flow-card flow-dark">
        <div class="flow-card-label">Picked vs Left</div>
        <div class="flow-card-amount">${Math.round(tp)} kg</div>
        <div class="flow-card-sub ${tp - ts < 0 ? 'neg' : ''}">${Math.round(tp - ts)} kg unsold/left</div>
      </div>
    </div>

    <!-- Crops in Harvest Window Today -->
    <div class="card scroll">
      <div class="card-header">
        <h2>Crops In Harvest Window</h2>
        <button class="btn btn-sm btn-primary" onclick="window.app.openQuickLog('harvest')">+ Record Pick</button>
      </div>
      <table>
        <thead>
          <tr>
            <th>Crop</th>
            <th>Beds</th>
            <th>Expected Pick</th>
            <th>Picked</th>
            <th>Sold</th>
            <th>Left</th>
            <th>Quick Actions</th>
          </tr>
        </thead>
        <tbody>
          ${
            HR.map((c, i) => {
              const x = e[c] || { pick: 0, bd: 0 };
              const p = kgOn(d, c);
              const sd = soldOn(d, c);
              return `
              <tr>
                <td><b><span style="display:inline-block;margin-right:6px;vertical-align:middle;color:var(--ac-text);">${cropIcon(c, 16)}</span> ${c}</b></td>
                <td>${x.bd || '–'}</td>
                <td>${Math.round(x.pick)} kg</td>
                <td><b>${Math.round(p)} kg</b></td>
                <td>${Math.round(sd)} kg</td>
                <td class="${p - sd < 0 ? 'neg' : ''}"><b>${Math.round(p - sd)} kg</b></td>
                <td>
                  <div class="btn-group">
                    ${x.pick && !p ? `<button class="btn btn-sm" onclick="window.app.pickQ(${i})">Pick Expected</button>` : ''}
                    <button class="btn btn-sm btn-primary" onclick="window.app.quickSellCrop('${c}')">Sell</button>
                  </div>
                </td>
              </tr>
            `;
            }).join('') ||
            '<tr><td colspan="7" class="mu" style="text-align:center;padding:16px;">No crops currently in their harvest window for this date.</td></tr>'
          }
        </tbody>
      </table>
    </div>

    <!-- Segmented Filter -->
    <div class="segmented-control" style="margin-top:20px;">
      <button class="segment-btn ${harvestFilter === 'all' ? 'active' : ''}" onclick="window.app.setHarvFilter('all')">All Activity</button>
      <button class="segment-btn ${harvestFilter === 'pick' ? 'active' : ''}" onclick="window.app.setHarvFilter('pick')">Pickings (${pks.length})</button>
      <button class="segment-btn ${harvestFilter === 'sale' ? 'active' : ''}" onclick="window.app.setHarvFilter('sale')">Sales (${sl.length})</button>
    </div>

    <!-- Today's Activity Stream -->
    <div class="activity-list">
      ${
        pks.length === 0 && sl.length === 0
          ? '<div class="card" style="text-align:center;padding:24px;color:var(--tx-muted);">No entries recorded for this date. Tap "+ Log" to add!</div>'
          : ''
      }
      ${(harvestFilter === 'all' || harvestFilter === 'pick')
        ? pks.map(
            x => `
        <div class="activity-item" onclick="window.app.editHarvestModal('${x.id}')">
          <div class="activity-left">
            <div class="activity-icon" style="background:var(--ac-soft);border-color:rgba(16,185,129,0.3);color:var(--ac-text);">${cropIcon(x.crop, 22)}</div>
            <div class="activity-info">
              <div class="activity-title">${x.crop} Picking</div>
              <div class="activity-subtitle">${x.note || 'Harvested from beds'}</div>
            </div>
          </div>
          <div class="activity-right">
            <div class="activity-amount pos">+${x.kg} kg</div>
            <div class="btn-group" style="margin-top:4px;" onclick="event.stopPropagation();">
              <button class="btn btn-sm btn-danger" onclick="window.app.delH('${x.id}')">${Icons.close(12)}</button>
            </div>
          </div>
        </div>
      `
          ).join('')
        : ''}

      ${(harvestFilter === 'all' || harvestFilter === 'sale')
        ? sl.map(
            x => `
        <div class="activity-item" onclick="window.app.editSaleModal('${x.id}')">
          <div class="activity-left">
            <div class="activity-icon" style="background:var(--ac-soft);color:var(--ac-text);">${Icons.sale(20)}</div>
            <div class="activity-info">
              <div class="activity-title">${x.crop || 'Crop'} Sale</div>
              <div class="activity-subtitle">${x.kg} kg @ ₹${x.pr}/kg • ${x.buyer || 'Local Market'}</div>
            </div>
          </div>
          <div class="activity-right">
            <div class="activity-amount pos">+${fm(x.amt)}</div>
            <span class="activity-badge ${x.paid ? 'badge-paid' : 'badge-pending'}" onclick="event.stopPropagation(); window.app.payS('${x.id}');">
              ${x.paid ? 'Paid' : 'Pending (Tap)'}
            </span>
          </div>
        </div>
      `
          ).join('')
        : ''}
    </div>
  `;
}

// 3. Crop Plans View
function viewPlans() {
  const now = T();
  const a = now.slice(0, 7) + '-01';
  const span = 365;

  const gt = (S?.plans || [])
    .map(p => {
      const s = new Date(p.start || now);
      const l = Math.max(0, ((s - new Date(a)) / 864e5 / span) * 100);
      const w = ((new Date(pend(p)) - s) / 864e5 / span) * 100;
      return `<div class="gt" title="${p.crop}: sow ${p.start} → last harvest ${pend(p)}">
        <i style="left:${l}%;width:${Math.max(1, Math.min(w, 100 - l))}%;background:${colr(p.crop)}">
          ${p.crop} (${p.beds} beds)
        </i>
      </div>`;
    })
    .join('');

  return `
    <div class="card">
      <div class="card-header">
        <h2>Crop Schedule & Batches</h2>
        <div class="btn-group">
          <button class="btn btn-sm btn-primary" onclick="window.app.openModal('modal-add-plan')">+ New Plan</button>
          <button class="btn btn-sm" onclick="window.app.repairData()">Reset Defaults</button>
        </div>
      </div>
      <p class="mu" style="font-size:13px;margin:0 0 14px 0;">
        Staggered sowing spaces batches every gap days, calculating continuous daily harvest windows and cashflow.
      </p>
      <div class="card-header" style="margin-top:14px;">
        <h3>12-Month Schedule Timeline</h3>
      </div>
      ${gt || '<span class="mu">No crop plans scheduled</span>'}
    </div>

    <div class="card scroll">
      <div class="card-header">
        <h2>Active & Upcoming Batches</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th>Crop</th>
            <th>Beds</th>
            <th>Batches</th>
            <th>Sowing Dates</th>
            <th>Harvest Window</th>
            <th>Yield kg</th>
            <th>Expected Revenue</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${
            (S?.plans || [])
              .slice()
              .sort((x, y) => (x.start < y.start ? -1 : 1))
              .map(p => {
                const b = batches(p);
                return `
                <tr>
                  <td><b><span style="display:inline-block;margin-right:6px;vertical-align:middle;color:var(--ac-text);">${cropIcon(p.crop, 16)}</span> ${p.crop}</b></td>
                  <td>${p.beds}</td>
                  <td>${b.length} × ${p.bpb} beds</td>
                  <td>${p.start} → ${b[b.length - 1]?.sow || p.start}</td>
                  <td>${pfirst(p)} → ${pend(p)} ${pend(p) < now ? 'Completed' : ''}</td>
                  <td>${Math.round(pk(p))} kg</td>
                  <td><b>${fm(prev(p))}</b></td>
                  <td>
                    <button class="btn btn-sm btn-danger" onclick="window.app.delP('${p.id}')">${Icons.close(12)}</button>
                  </td>
                </tr>
              `;
              })
              .join('')
          }
        </tbody>
      </table>
    </div>
  `;
}

// 4. Tasks View
function viewTasks() {
  const now = T();
  const lim = D(now, 14);
  const L = (S?.tasks || []).filter(
    t => t && (ALLT || (!t.done && t.date <= lim) || (t.done && t.date >= D(now, -3) && t.date <= lim))
  );

  return `
    <div class="card">
      <div class="card-header">
        <h2>Farm Tasks</h2>
        <div class="btn-group">
          <button class="btn btn-sm" onclick="window.app.toggleAllTasks()">${ALLT ? 'Next 14 Days' : 'Show All (' + (S?.tasks || []).length + ')'}</button>
          <button class="btn btn-sm btn-primary" onclick="window.app.openQuickLog('task')">+ New Task</button>
        </div>
      </div>
    </div>

    <div class="activity-list">
      ${
        L.length === 0
          ? '<div class="card" style="text-align:center;padding:24px;color:var(--tx-muted);">No pending tasks. Great job!</div>'
          : ''
      }
      ${L.sort((a, b) => a.done - b.done || (a.date < b.date ? -1 : 1))
        .map(
          t => `
        <div class="activity-item" style="${t.done ? 'opacity:0.4;text-decoration:line-through;' : ''}">
          <div class="activity-left">
            <input type="checkbox" style="width:22px;height:22px;cursor:pointer;" ${t.done ? 'checked' : ''} onchange="window.app.tg('${t.id}')">
            <div class="activity-info">
              <div class="activity-title">${t.title}</div>
              <div class="activity-subtitle ${!t.done && t.date < now ? 'neg' : ''}">Due ${t.date} ${!t.done && t.date < now ? '• Overdue' : ''}</div>
            </div>
          </div>
          <button class="btn btn-sm btn-danger" onclick="window.app.delT('${t.id}')">${Icons.close(12)}</button>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

// 5. Analytics & Forecast
function viewFc() {
  const now = T();
  const m0 = new Date(now.slice(0, 7) + '-01T00:00:00Z');
  const rows = [];
  let cum = 0;
  const pin = {};
  const pex = {};

  fut((d, v) => {
    const k = d.slice(0, 7);
    pin[k] = (pin[k] || 0) + v;
  });

  (S?.plans || []).forEach(p =>
    batches(p).forEach(b => {
      if (b.sow >= now) {
        const k = b.sow.slice(0, 7);
        pex[k] = (pex[k] || 0) + b.beds * (Number(p.cb) || 0);
      }
    })
  );

  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(m0.getUTCFullYear(), m0.getUTCMonth() + i, 1));
    const k = d.toISOString().slice(0, 7);
    const ai = sum((S?.inc || []).filter(x => x && x.date && x.date.startsWith(k)), 'amt');
    const ae = sum((S?.exp || []).filter(x => x && x.date && x.date.startsWith(k)), 'amt');
    const pi = pin[k] || 0;
    const pe = pex[k] || 0;
    const hasLab = (S?.exp || []).some(x => x && x.date && x.date.startsWith(k) && x.cat === 'Labour');
    const lab = hasLab ? 0 : Number(S?.set?.lab) || 0;
    const I = ai + pi;
    const E = ae + pe + lab;
    cum += I - E;
    rows.push({
      l: MN[d.getUTCMonth()] + ' ' + String(d.getUTCFullYear()).slice(2),
      ai,
      ae,
      pi,
      pe,
      lab,
      I,
      E,
      n: I - E,
      cum
    });
  }

  const mx = Math.max(1, ...rows.map(r => Math.max(r.I, r.E, r.cum)));
  const mn = Math.min(0, ...rows.map(r => r.cum));
  const W = 720;
  const H = 250;
  const Lf = 50;
  const y = v => 10 + (H - 45) * (1 - (v - mn) / (mx - mn || 1));
  const bw = (W - Lf) / 12;

  let s = '';
  for (let q = 0; q <= 4; q++) {
    const v = mn + ((mx - mn) * q) / 4;
    s += `<line x1="${Lf}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--bd)" stroke-dasharray="2,2"/>
          <text x="2" y="${y(v) + 3}">${(v / 1000).toFixed(0)}k</text>`;
  }

  rows.forEach((r, i) => {
    const x = Lf + i * bw + 3;
    const z = y(0);
    s += `<rect x="${x}" y="${y(r.I)}" width="${bw / 2 - 4}" height="${Math.max(1, z - y(r.I))}" fill="var(--c1)" rx="3"/>
          <rect x="${x + bw / 2 - 3}" y="${y(r.E)}" width="${bw / 2 - 4}" height="${Math.max(1, z - y(r.E))}" fill="var(--c2)" rx="3"/>
          <text x="${x + 2}" y="${H - 12}">${r.l}</text>`;
  });

  s +=
    '<polyline fill="none" stroke="var(--c3)" stroke-width="3" stroke-linecap="round" points="' +
    rows.map((r, i) => `${Lf + i * bw + bw / 2},${y(r.cum)}`).join(' ') +
    '"/>';

  const tI = sum(rows, 'I');
  const tE = sum(rows, 'E');
  const low = Math.min(...rows.map(r => r.cum));

  return `
    <div class="grid">
      <div class="kpi"><span>12M Projected Sales</span><b class="pos">${fm(tI)}</b></div>
      <div class="kpi"><span>12M Farm Expenses</span><b class="neg">${fm(tE)}</b></div>
      <div class="kpi"><span>Net 12M Cashflow</span><b class="${tI - tE < 0 ? 'neg' : 'pos'}">${fm(tI - tE)}</b></div>
      <div class="kpi"><span>Peak Working Capital</span><b class="${low < 0 ? 'neg' : ''}">${low < 0 ? fm(-low) : '₹0'}</b></div>
    </div>

    <div class="card" style="margin-top:18px;">
      <div class="card-header">
        <h2>12-Month Financial Cashflow</h2>
      </div>
      <div class="scroll">
        <svg viewBox="0 0 720 250" width="100%" style="min-width: 620px;">${s}</svg>
      </div>
      <div style="display:flex;gap:14px;align-items:center;font-size:12px;color:var(--tx-secondary);margin-top:10px;">
        <span><i class="dot" style="background:var(--c1);"></i> Money In</span>
        <span><i class="dot" style="background:var(--c2);"></i> Money Out</span>
        <span><i class="dot" style="background:var(--c3);"></i> Cumulative Balance</span>
      </div>
    </div>

    <!-- Monthly Breakdown Table -->
    <div class="card scroll">
      <div class="card-header">
        <h2>Monthly Ledger Breakdown</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th>Month</th>
            <th>Money In</th>
            <th>Money Out</th>
            <th>Labour</th>
            <th>Net Cashflow</th>
            <th>Cumulative Balance</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              r => `
            <tr>
              <td><b>${r.l}</b></td>
              <td>${fm(r.I)}</td>
              <td>${fm(r.E)}</td>
              <td>${fm(r.lab)}</td>
              <td class="${r.n < 0 ? 'neg' : 'pos'}"><b>${fm(r.n)}</b></td>
              <td class="${r.cum < 0 ? 'neg' : ''}"><b>${fm(r.cum)}</b></td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

// 6. Farm Settings & Integration
function viewFarm() {
  const s = S?.set || { acre: 1, bw: 3, bl: 100, pw: 1.5, nb: 80, loss: 30, lab: 30000 };
  const a = (Number(s.acre) || 1) * 43560;
  const ba = (Number(s.bw) || 3) * (Number(s.bl) || 100) * (Number(s.nb) || 80);
  const pa = (Number(s.pw) || 1.5) * (Number(s.bl) || 100) * ((Number(s.nb) || 80) + 1);
  const mb = Math.floor((a - (Number(s.pw) || 1.5) * (Number(s.bl) || 100)) / (((Number(s.bw) || 3) + (Number(s.pw) || 1.5)) * (Number(s.bl) || 100)));
  const now = T();
  const act = (S?.plans || []).filter(p => p && p.start && p.start <= now && pend(p) >= now);
  const n = Math.min(Number(s.nb) || 80, 300);
  const isLinked = Api.isConfigured();

  return `
    <!-- User Profile Card -->
    <div class="card">
      <div class="card-header">
        <h2>Active User Profile</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-sm btn-primary" onclick="window.app.editProfileName()">Edit Name</button>
          <button class="btn btn-sm" onclick="window.app.changeUserPin()">Change PIN</button>
        </div>
      </div>
      <div class="grid-2">
        <div class="kpi">
          <span>Active User</span>
          <b>${currentUser?.name || 'Farmer'}</b>
        </div>
        <div class="kpi">
          <span>Login Username</span>
          <b>@${currentUser?.username || 'admin'}</b>
        </div>
        <div class="kpi">
          <span>Role</span>
          <b style="text-transform:capitalize;">${currentUser?.role || 'Admin'}</b>
        </div>
        <div class="kpi">
          <span>Status</span>
          <b style="color:var(--ac-primary);">Active Session</b>
        </div>
      </div>
    </div>

    <!-- Team & Sheet Users Management -->
    <div class="card">
      <div class="card-header">
        <h2>Authorized Users (Google Sheet "Users" Tab)</h2>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-sm btn-primary" onclick="window.app.addUserModal()">+ Add User</button>
          <button class="btn btn-sm" onclick="window.app.syncUsersFromGoogleSheets()">Sync Sheet Users</button>
        </div>
      </div>
      <p class="mu" style="font-size:13px;line-height:1.5;margin:0 0 16px 0;">
        Users listed in your Google Sheet <b>Users</b> tab can log into Farm Manager from any mobile device or laptop with their Username and PIN.
      </p>

      <div style="display:flex;flex-direction:column;gap:10px;">
        ${(S?.users || []).map(u => {
          const isCurrent = currentUser && (String(currentUser.id) === String(u.id) || String(currentUser.username || '').toLowerCase() === String(u.username || '').toLowerCase());
          const initial = (u.name || u.username || 'FM').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'FM';
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:var(--surface-muted);border:1px solid var(--border);border-radius:12px;">
              <div style="display:flex;align-items:center;gap:12px;">
                <div style="width:38px;height:38px;border-radius:50%;background:var(--ac-soft);color:var(--ac-text);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">
                  ${initial}
                </div>
                <div>
                  <div style="font-weight:600;font-size:14px;display:flex;align-items:center;gap:6px;">
                    ${u.name || u.username}
                    ${isCurrent ? '<span class="badge badge-paid" style="font-size:10px;padding:2px 6px;">You</span>' : ''}
                  </div>
                  <div style="font-size:12px;color:var(--tx-secondary);margin-top:2px;">
                    Username: <span style="color:var(--tx-primary);font-weight:500;">@${u.username}</span> • PIN: <span style="letter-spacing:1.5px;font-family:monospace;">${u.pin}</span> • <span style="text-transform:capitalize;">${u.role || 'farmer'}</span>
                  </div>
                </div>
              </div>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-sm" onclick="window.app.editUserModal('${u.id}')" title="Edit User">Edit</button>
                ${!isCurrent ? `<button class="btn btn-sm btn-danger" onclick="window.app.deleteUser('${u.id}')" title="Delete User">${Icons.trash ? Icons.trash(14) : (Icons.close ? Icons.close(14) : 'Delete')}</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Google Apps Script Web App Integration -->
    <div class="card">
      <div class="card-header">
        <h2>Google Sheets Integration</h2>
        <span class="badge ${isLinked ? 'badge-paid' : 'badge-pending'}">
          ${isLinked ? 'Google Sheet Configured' : 'Sheet Not Linked (Local Mode)'}
        </span>
      </div>
      
      <p class="mu" style="font-size:13.5px;line-height:1.5;margin:0 0 14px 0;">
        ${
          isLinked
            ? 'Your Google Apps Script Web App URL is saved. Use <b>Push All to Sheets</b> to upload all 7 tabs to your spreadsheet, or <b>Test Connection</b> to verify.'
            : 'To connect your 7-tab Google Sheet, paste your deployed Apps Script Web App URL below and click <b>Save URL</b>.'
        }
      </p>

      <div class="form-group">
        <label>Google Apps Script Web App URL</label>
        <input id="script_url_input" type="url" placeholder="https://script.google.com/macros/s/.../exec" value="${Api.getScriptUrl()}">
      </div>

      <div class="btn-group" style="margin-top:14px;">
        <button class="btn btn-primary" onclick="window.app.saveScriptUrl()">Save URL</button>
        <button class="btn" onclick="window.app.testGoogleSheetsConnection()">Test Connection</button>
        <button class="btn btn-dark" onclick="window.app.pushAllToGoogleSheets()">Push All to Sheets</button>
        <button class="btn" onclick="window.app.pullFromGoogleSheets()">Pull from Sheets</button>
      </div>
    </div>

    <!-- Farm Layout Settings -->
    <div class="card">
      <div class="card-header">
        <h2>Farm Layout & Geometry</h2>
      </div>
      <div class="grid">
        ${[
          ['acre', 'Total Acres'],
          ['bw', 'Bed Width (ft)'],
          ['bl', 'Bed Length (ft)'],
          ['pw', 'Pathway Width (ft)'],
          ['nb', 'Total Beds'],
          ['loss', 'Expected Crop Loss %'],
          ['lab', 'Monthly Labour Cost (₹)']
        ]
          .map(x => f('s_' + x[0], x[1], s[x[0]], 'number'))
          .join('')}
      </div>
      <div style="margin-top: 16px;">
        <button class="btn btn-primary" onclick="window.app.saveFarmSettings()">Save Layout</button>
      </div>

      <div class="grid" style="margin-top: 18px;">
        <div class="kpi"><span>Cultivated Bed Area</span><b>${ba.toLocaleString('en-IN')} sq ft</b></div>
        <div class="kpi"><span>Pathway Area</span><b>${pa.toLocaleString('en-IN')} sq ft</b></div>
        <div class="kpi"><span>Remaining Land</span><b>${Math.max(0, Math.round(a - ba - pa)).toLocaleString('en-IN')} sq ft</b></div>
        <div class="kpi"><span>Max Capacity</span><b>${mb} beds</b></div>
      </div>
    </div>

    <!-- Bed Map Today -->
    <div class="card">
      <div class="card-header">
        <h2>Bed Map (Crops Growing Now)</h2>
      </div>
      <div class="beds">
        ${Array.from(
          { length: n },
          (_, i) =>
            `<div class="bed">${act.map(p => `<div style="flex:${i < p.beds ? 1 : 0};background:${colr(p.crop)};"></div>`).join('')}</div>`
        ).join('')}
      </div>
      <div style="display:flex;gap:12px;margin-top:10px;flex-wrap:wrap;font-size:12px;">
        ${
          act
            .map(p => `<span><i class="dot" style="background:${colr(p.crop)}"></i><span style="display:inline-block;vertical-align:middle;margin-right:4px;">${cropIcon(p.crop, 14)}</span> ${p.crop} (${p.beds} beds)</span>`)
            .join('') || '<span class="mu">No crops actively occupying beds today</span>'
        }
      </div>
    </div>

    <!-- Backup & JSON Snapshot -->
    <div class="card">
      <div class="card-header">
        <h2>Backup & System Maintenance</h2>
      </div>
      <div class="btn-group" style="align-items:center;">
        <button class="btn" onclick="window.app.exportData()">Export JSON Snapshot</button>
        <label class="btn" style="cursor:pointer;margin:0;">
          Import JSON <input type="file" accept=".json" onchange="window.app.importData(this)" style="display:none;">
        </label>
        <button class="btn btn-primary" onclick="window.app.repairData()">Restore Default Crops</button>
        <button class="btn btn-danger" onclick="window.app.resetAllData()">Reset All Data</button>
        <button class="btn" onclick="window.app.logout()">Log Out</button>
      </div>
    </div>
  `;
}

// --- UNIVERSAL "LOG IN SECONDS" MODAL HANDLER ---
export function openQuickLog(type = 'harvest') {
  quickLogType = type;
  updateQuickLogUI();
  openModal('modal-quick-log');
}

export function setQuickLogType(type) {
  quickLogType = type;
  updateQuickLogUI();
}

function updateQuickLogUI() {
  const modal = $('modal-quick-log');
  if (!modal) return;

  modal.querySelectorAll('.segment-btn').forEach(btn => {
    const t = btn.getAttribute('data-type');
    if (t === quickLogType) btn.classList.add('active');
    else btn.classList.remove('active');
  });

  const unitLabel = $('ql-unit-label');
  const amountInput = $('ql-amount');
  const noteInput = $('ql-note');
  const catGrid = $('ql-cat-grid');
  const extraRow = $('ql-extra-row');

  amountInput.value = '';

  const activeCrops = cur().length > 0 ? cur() : Object.keys(PRE);

  if (quickLogType === 'harvest') {
    if (unitLabel) unitLabel.textContent = 'kg';
    amountInput.placeholder = '0';
    noteInput.placeholder = 'Note (e.g. Grade A, Bed 1-5)';
    catGrid.innerHTML = activeCrops.map(
      (c, i) => `
      <div class="category-tile ${c === selectedQuickCategory ? 'active' : ''}" onclick="window.app.selectQuickCrop('${c}', this)">
        <span class="category-tile-icon" style="color:var(--ac-text);">${cropIcon(c, 24)}</span>
        <span class="category-tile-name">${c}</span>
      </div>
    `
    ).join('');
    extraRow.style.display = 'none';
  } else if (quickLogType === 'sale') {
    if (unitLabel) unitLabel.textContent = '₹';
    amountInput.placeholder = '0';
    noteInput.placeholder = 'Sold to / Buyer (e.g. City Market)';
    catGrid.innerHTML = activeCrops.map(
      (c, i) => `
      <div class="category-tile ${c === selectedQuickCategory ? 'active' : ''}" onclick="window.app.selectQuickCrop('${c}', this)">
        <span class="category-tile-icon" style="color:var(--ac-text);">${cropIcon(c, 24)}</span>
        <span class="category-tile-name">${c}</span>
      </div>
    `
    ).join('');
    extraRow.style.display = 'flex';
  } else if (quickLogType === 'expense') {
    if (unitLabel) unitLabel.textContent = '₹';
    amountInput.placeholder = '0';
    noteInput.placeholder = 'Description (e.g. Seeds, Labour, Drip)';
    catGrid.innerHTML = CATS.map(
      (c, i) => `
      <div class="category-tile ${i === 0 ? 'active' : ''}" onclick="window.app.selectQuickCat('${c}', this)">
        <span class="category-tile-icon" style="color:var(--tx-secondary);">${expIcon(c, 22)}</span>
        <span class="category-tile-name">${c}</span>
      </div>
    `
    ).join('');
    extraRow.style.display = 'none';
  } else if (quickLogType === 'task') {
    if (unitLabel) unitLabel.innerHTML = Icons.tasks(26);
    amountInput.placeholder = 'Task description';
    noteInput.placeholder = 'Crop / Bed tag (optional)';
    catGrid.innerHTML = activeCrops.map(
      (c, i) => `
      <div class="category-tile ${c === selectedQuickCategory ? 'active' : ''}" onclick="window.app.selectQuickCrop('${c}', this)">
        <span class="category-tile-icon" style="color:var(--ac-text);">${cropIcon(c, 24)}</span>
        <span class="category-tile-name">${c}</span>
      </div>
    `
    ).join('');
    extraRow.style.display = 'none';
  }
}

export function selectQuickCrop(crop, el) {
  selectedQuickCategory = crop;
  const grid = $('ql-cat-grid');
  if (grid) {
    grid.querySelectorAll('.category-tile').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');
  }
}

export function selectQuickCat(cat, el) {
  selectedQuickCategory = cat;
  const grid = $('ql-cat-grid');
  if (grid) {
    grid.querySelectorAll('.category-tile').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');
  }
}

export function submitQuickLog() {
  const amountStr = $('ql-amount').value.trim();
  const note = $('ql-note').value.trim();
  const date = $('ql-date').value || T();

  if (quickLogType === 'harvest') {
    const kg = +amountStr;
    if (!(kg > 0)) return alert('Please enter picked kg amount.');
    const item = { id: uid(), date, crop: selectedQuickCategory, kg, note };
    S.harv.push(item);
    save();
    Api.enqueue('add', 'harvest', item);
    showToast(`Logged ${kg} kg of ${selectedQuickCategory}`);
  } else if (quickLogType === 'sale') {
    const amt = +amountStr;
    if (!(amt > 0)) return alert('Please enter total sale amount.');
    const kg = +$('ql-kg').value || 1;
    const pr = Math.round(amt / kg);
    const buyer = note || 'Market';
    const paid = $('ql-paid').value === 'Paid';
    const item = { id: uid(), date, crop: selectedQuickCategory, cat: 'Sale', kg, pr, amt, buyer, paid };
    S.inc.push(item);
    save();
    Api.enqueue('add', 'income', item);
    showToast(`Saved sale: ${fm(amt)}`);
  } else if (quickLogType === 'expense') {
    const amt = +amountStr;
    if (!(amt > 0)) return alert('Please enter expense amount.');
    const item = { id: uid(), date, cat: selectedQuickCategory, amt, note };
    S.exp.push(item);
    save();
    Api.enqueue('add', 'expense', item);
    showToast(`Saved ${selectedQuickCategory} expense: ${fm(amt)}`);
  } else if (quickLogType === 'task') {
    if (!amountStr) return alert('Please enter task description.');
    const item = { id: uid(), title: amountStr + (note ? ` – ${note}` : ''), date, done: false };
    S.tasks.push(item);
    save();
    Api.enqueue('add', 'tasks', item);
    showToast('Task added');
  }

  closeModal('modal-quick-log');
  go(currentTab);
}

// Quick Sell from Harvest table
export function quickSellCrop(crop) {
  selectedQuickCategory = crop;
  openQuickLog('sale');
  setTimeout(() => {
    const left = Math.max(0, Math.round(kgOn(HD, crop) - soldOn(HD, crop)));
    const pr = lastPr(crop) || 40;
    if (left > 0) {
      const qlKg = $('ql-kg');
      const qlAmt = $('ql-amount');
      if (qlKg) qlKg.value = left;
      if (qlAmt) qlAmt.value = left * pr;
    }
  }, 50);
}

// Filter Harvest Activity
export function setHarvFilter(f) {
  harvestFilter = f;
  go('harv');
}

export function setHarvestDate(dateStr) {
  HD = dateStr || T();
  go('harv');
}

export function goHarvestToday() {
  HD = T();
  go('harv');
}

export function pickQ(i) {
  const c = HR[i];
  const x = expOn(HD)[c];
  const item = {
    id: uid(),
    date: HD,
    crop: c,
    kg: Math.round(x.pick),
    note: 'Expected pick'
  };
  S.harv.push(item);
  save();
  Api.enqueue('add', 'harvest', item);
  showToast(`Recorded ${item.kg} kg of ${c}`);
  go('harv');
}

// Harvest / Sale Edit Modals
export function editHarvestModal(id) {
  const x = S.harv.find(y => y.id === id);
  if (!x) return;
  $('modal-edit-h-id').value = x.id;
  $('modal-edit-h-crop').value = x.crop;
  $('modal-edit-h-date').value = x.date;
  $('modal-edit-h-kg').value = x.kg;
  $('modal-edit-h-note').value = x.note || '';
  openModal('modal-edit-harvest');
}

export function saveEditedHarvest() {
  const id = $('modal-edit-h-id').value;
  const x = S.harv.find(y => y.id === id);
  if (!x) return;
  const k = +$('modal-edit-h-kg').value;
  if (!(k > 0)) return alert('Please enter valid kg.');
  x.kg = k;
  x.note = $('modal-edit-h-note').value.trim();
  x.date = $('modal-edit-h-date').value;
  save();
  Api.enqueue('update', 'harvest', x);
  closeModal('modal-edit-harvest');
  showToast('Harvest record updated');
  go('harv');
}

export function editSaleModal(id) {
  const x = S.inc.find(y => y.id === id);
  if (!x) return;
  $('modal-edit-s-id').value = x.id;
  $('modal-edit-s-crop').value = x.crop || '';
  $('modal-edit-s-date').value = x.date;
  $('modal-edit-s-kg').value = x.kg || '';
  $('modal-edit-s-pr').value = x.pr || '';
  $('modal-edit-s-buyer').value = x.buyer || x.note || '';
  $('modal-edit-s-paid').value = x.paid === false ? 'Pending' : 'Paid';
  openModal('modal-edit-sale');
}

export function saveEditedSale() {
  const id = $('modal-edit-s-id').value;
  const x = S.inc.find(y => y.id === id);
  if (!x) return;
  const k = +$('modal-edit-s-kg').value;
  const p = +$('modal-edit-s-pr').value;
  if (!(k > 0) || !(p >= 0)) return alert('Please enter valid kg and rate.');
  x.kg = k;
  x.pr = p;
  x.amt = k * p;
  x.buyer = $('modal-edit-s-buyer').value.trim();
  x.paid = $('modal-edit-s-paid').value === 'Paid';
  x.date = $('modal-edit-s-date').value;
  save();
  Api.enqueue('update', 'income', x);
  closeModal('modal-edit-sale');
  showToast('Sale record updated');
  go('harv');
}

export function delH(id) {
  if (confirm('Delete this harvest entry?')) {
    const item = S.harv.find(x => x.id === id);
    S.harv = S.harv.filter(x => x.id !== id);
    save();
    if (item) Api.enqueue('delete', 'harvest', item);
    showToast('Picking deleted');
    go('harv');
  }
}

export function delS(id) {
  if (confirm('Delete this sale record?')) {
    const item = S.inc.find(x => x.id === id);
    S.inc = S.inc.filter(x => x.id !== id);
    save();
    if (item) Api.enqueue('delete', 'income', item);
    showToast('Sale deleted');
    go('harv');
  }
}

export function payS(id) {
  const item = S.inc.find(x => x.id === id);
  if (item) {
    item.paid = !item.paid;
    save();
    Api.enqueue('update', 'income', item);
    showToast(item.paid ? 'Marked as Paid!' : 'Marked as Pending');
    go('harv');
  }
}

// Plan Creation
export function addP() {
  const c = g('p_c').trim();
  if (!c) return alert('Enter crop name');
  const plan = {
    crop: c,
    beds: +g('p_b') || 80,
    bpb: Math.max(1, +g('p_bp') || 3),
    gap: Math.max(0, +g('p_gp') || 3),
    start: g('p_s') || D(T(), 2),
    days: +g('p_d') || 60,
    hw: Math.max(1, +g('p_hw') || 15),
    y: +g('p_y') || 100,
    p: +g('p_p') || 30,
    cb: +g('p_cb') || 0
  };
  addPlan(S, plan);
  save();
  Api.enqueue('add', 'plans', plan);
  closeModal('modal-add-plan');
  showToast(`Plan created for ${c}`);
  go('plans');
}

export function delP(id) {
  if (!confirm('Delete plan and all associated tasks?')) return;
  const plan = S.plans.find(p => p.id === id);
  S.plans = S.plans.filter(p => p.id !== id);
  S.tasks = S.tasks.filter(t => t.pid !== id);
  save();
  if (plan) Api.enqueue('delete', 'plans', plan);
  showToast('Plan deleted');
  go('plans');
}

// Tasks
export function tg(id) {
  const t = S.tasks.find(x => x.id === id);
  if (t) {
    t.done = !t.done;
    save();
    Api.enqueue('update', 'tasks', t);
    go(currentTab);
  }
}

export function delT(id) {
  const item = S.tasks.find(x => x.id === id);
  S.tasks = S.tasks.filter(x => x.id !== id);
  save();
  if (item) Api.enqueue('delete', 'tasks', item);
  showToast('Task removed');
  go('tasks');
}

export function toggleAllTasks() {
  ALLT = !ALLT;
  go('tasks');
}

// Settings & Sync
export function saveFarmSettings() {
  ['acre', 'bw', 'bl', 'pw', 'nb', 'loss', 'lab'].forEach(k => {
    S.set[k] = +g('s_' + k);
  });
  save();
  Api.enqueue('settings', 'settings', S.set);
  showToast('Farm settings saved');
  go('farm');
}

export function saveScriptUrl() {
  const url = g('script_url_input').trim();
  Api.setScriptUrl(url);
  showToast(url ? 'Google Apps Script URL saved' : 'Script URL cleared');
  if (url && Api.isConfigured()) {
    Api.startLivePolling(handleLiveSheetUpdate, 4000);
  } else {
    Api.stopLivePolling();
  }
  go('farm');
}

export async function testGoogleSheetsConnection() {
  showToast('Testing Google Sheets connection...');
  const res = await Api.testConnection();
  if (res.ok) {
    alert('✅ Connection Successful!\nYour Google Apps Script Web App is live and responding.');
  } else {
    alert('❌ Connection Failed:\n' + res.message + '\n\nPlease ensure you deployed as Web App with "Who has access: Anyone".');
  }
}

export async function pullFromGoogleSheets() {
  try {
    showToast('Pulling from Google Sheets...');
    const result = await Api.pullFromSheets();
    if (result && result.data) {
      // If sheet returned 0 plans but local has plans, ask before overwriting
      if (Array.isArray(result.data.plans) && result.data.plans.length === 0 && S.plans.length > 0) {
        if (!confirm('The Google Sheet currently has 0 crop plans.\nWould you like to overwrite your local crop schedule with empty data?\n\nTip: Click "Cancel" and tap "Push All to Sheets" first to populate your spreadsheet.')) {
          return;
        }
      }

      if (result.data.set && Object.keys(result.data.set).length > 0) S.set = result.data.set;
      if (Array.isArray(result.data.plans)) S.plans = result.data.plans;
      if (Array.isArray(result.data.harv)) S.harv = result.data.harv;
      if (Array.isArray(result.data.inc)) S.inc = result.data.inc;
      if (Array.isArray(result.data.exp)) S.exp = result.data.exp;
      if (Array.isArray(result.data.tasks)) S.tasks = result.data.tasks;
      if (Array.isArray(result.data.users) && result.data.users.length > 0) S.users = result.data.users;

      // Validate all collections
      if (!Array.isArray(S.plans) || S.plans.length === 0) seedDefaults(S);

      save();
      showToast('Successfully updated from Google Sheets!');
      go(currentTab);
    }
  } catch (err) {
    alert('Pull failed: ' + err.message);
  }
}

export async function pushAllToGoogleSheets() {
  if (!Api.isConfigured()) {
    alert('Please enter your Google Apps Script Web App URL first and click "Save URL".');
    return;
  }
  if (!confirm('This will upload all 7 tabs (Users, Settings, Plans, Harvest, Income, Expenses, Tasks) to your Google Sheet. Proceed?')) {
    return;
  }

  try {
    showToast('Pushing 7 tabs to Google Sheets...');
    await Api.pushAllToSheets(S);
    showToast('Push complete! All 7 tabs synced.');
    go('farm');
  } catch (err) {
    alert('Push failed: ' + err.message);
  }
}

export async function syncOfflineQueue() {
  try {
    showToast('Processing offline queue...');
    const res = await Api.processQueue();
    if (res && res.success) {
      showToast('All queued changes synced!');
      go(currentTab);
    } else {
      showToast(Api.isConfigured() ? 'Sync queued' : 'Sheet not linked yet');
    }
  } catch (err) {
    showToast('Sync paused: ' + err.message);
  }
}

export function exportData() {
  const a = document.createElement('a');
  a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(S, null, 2));
  a.download = `farm-backup-${T()}.json`;
  a.click();
}

export function importData(el) {
  if (!el.files || !el.files[0]) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      if (data && data.set && Array.isArray(data.plans)) {
        S = data;
        save();
        showToast('Backup restored successfully');
        go('farm');
      } else {
        alert('Invalid farm backup file format.');
      }
    } catch (e) {
      alert('Error parsing JSON file.');
    }
  };
  r.readAsText(el.files[0]);
}

export function resetAllData() {
  if (confirm('Are you sure you want to delete all local data? This cannot be undone.')) {
    localStorage.removeItem(KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem('farm_script_url');
    localStorage.removeItem('farm_sync_queue');
    location.reload();
  }
}

// Authentication - Supports dynamic Google Sheet users
export async function login(username, pin) {
  const normUser = String(username || '').trim().toLowerCase();
  const normPin = String(pin || '').trim();

  if (!normUser || !normPin) return false;

  let users = Array.isArray(S?.users) ? S.users : [];

  // Helper matcher
  const matchUser = list =>
    list.find(
      u =>
        String(u.username || '').trim().toLowerCase() === normUser &&
        String(u.pin || '').trim() === normPin
    );

  let found = matchUser(users);

  // If not found in local cache and Google Sheet is configured, pull fresh users from Google Sheet
  if (!found && Api.isConfigured() && Api.isOnline()) {
    try {
      const result = await Api.pullFromSheets();
      if (result?.data?.users && Array.isArray(result.data.users) && result.data.users.length > 0) {
        S.users = result.data.users;
        save();
        users = S.users;
        found = matchUser(users);
      }
    } catch (err) {
      console.warn('Could not refresh users from Google Sheet during login:', err);
    }
  }

  // Fallback: If no users configured in sheet or local yet, allow initial admin / 1234
  if (!found && (!users || users.length === 0) && normUser === 'admin' && (normPin === '1234' || normPin === 'admin')) {
    found = { id: 'u1', username: 'admin', pin: '1234', name: 'Farmer', role: 'admin' };
    if (!S.users) S.users = [];
    S.users.push(found);
    save();
  }

  if (found) {
    currentUser = {
      id: found.id || ('u_' + uid()),
      username: found.username,
      name: found.name || found.username,
      role: found.role || 'farmer',
      pin: found.pin
    };
    localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    renderAppShell();
    if (Api.isConfigured()) {
      Api.startLivePolling(handleLiveSheetUpdate, 4000);
    }
    showToast(`Welcome back, ${currentUser.name}!`);
    return true;
  }

  return false;
}

export function demoLogin() {
  const users = Array.isArray(S?.users) && S.users.length > 0 ? S.users : null;
  currentUser = users
    ? { ...users[0] }
    : { id: 'u1', username: 'admin', name: 'Farmer', role: 'admin', pin: '1234' };
  localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
  renderAppShell();
  if (Api.isConfigured()) {
    Api.startLivePolling(handleLiveSheetUpdate, 4000);
  }
  showToast(`Signed in as ${currentUser.name}`);
}

export function logout() {
  Api.stopLivePolling();
  localStorage.removeItem(USER_KEY);
  currentUser = null;
  renderLoginScreen();
}

// Theme
export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('farm_theme', next);
  updateThemeIcon();
}

function updateThemeIcon() {
  const btn = $('theme-toggle-btn');
  if (btn) {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    btn.innerHTML = isLight ? Icons.moon(17) : Icons.sun(17);
  }
}

// Sync Pill UI binder
function bindSyncStatus() {
  Api.onStatusChange(state => {
    const pill = $('sync-status-pill');
    const label = $('sync-status-label');
    if (!pill || !label) return;

    pill.className = `sync-pill ${state.status}`;
    label.textContent = state.message;
  });
}

// Login Screen
export function renderLoginScreen() {
  const appRoot = $('app-root');
  if (!appRoot) return;

  const isConfigured = Api.isConfigured();
  const scriptUrl = Api.getScriptUrl();

  appRoot.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--bg);">
      <div class="card" style="width:100%;max-width:400px;padding:36px 28px;text-align:center;">
        <div style="width:58px;height:58px;border-radius:50%;background:var(--ac-soft);color:var(--ac-text);display:flex;align-items:center;justify-content:center;margin:0 auto 16px auto;">
          ${Icons.sprout(30, 'var(--ac-text)')}
        </div>
        <h1 style="font-size:22px;margin-bottom:6px;font-weight:700;">Farm Manager</h1>
        <p style="font-size:13px;color:var(--tx-secondary);margin-bottom:24px;">Balance-Inspired Crop & Financial Dashboard</p>

        <form onsubmit="event.preventDefault(); window.app.handleLoginSubmit();" style="text-align:left;">
          <div class="form-group">
            <label>Username</label>
            <input id="login-user" type="text" placeholder="Enter username (from Google Sheet)" required autofocus autocomplete="username">
          </div>
          <div class="form-group">
            <label>Security PIN</label>
            <input id="login-pin" type="password" placeholder="Enter PIN" required autocomplete="current-password">
          </div>

          <div id="login-msg" style="display:none;margin-top:12px;padding:10px 14px;border-radius:10px;font-size:12.5px;text-align:left;line-height:1.4;"></div>

          <div style="margin-top:20px;">
            <button id="login-submit-btn" type="submit" class="btn btn-primary" style="width:100%;padding:12px;font-size:14px;font-weight:600;">Sign In</button>
          </div>
        </form>

        <div style="margin-top:14px;">
          <button type="button" class="btn btn-dark" style="width:100%;font-size:13px;" onclick="window.app.demoLogin()">Quick Demo Access</button>
        </div>

        <!-- Google Sheet Connection Footer -->
        <div style="margin-top:24px;padding-top:18px;border-top:1px solid var(--border);text-align:center;">
          <div style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:12px;flex-wrap:wrap;">
            <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${isConfigured ? 'var(--c-pos)' : 'var(--tx-muted)'};"></span>
            <span style="color:${isConfigured ? 'var(--ac-primary)' : 'var(--tx-secondary)'};">
              ${isConfigured ? 'Google Sheet Connected' : 'No Sheet Connected (Local)'}
            </span>
            ${
              isConfigured
                ? `<button type="button" onclick="window.app.syncUsersFromLogin()" style="background:none;border:none;color:var(--tx-secondary);cursor:pointer;text-decoration:underline;padding:0 2px;font-size:11.5px;">↻ Refresh Users</button>`
                : ''
            }
            <button type="button" onclick="window.app.toggleLoginSheetConfig()" style="background:none;border:none;color:var(--ac-primary);cursor:pointer;text-decoration:underline;padding:0 2px;font-size:11.5px;">
              ${isConfigured ? 'Change Sheet URL' : 'Link Google Sheet'}
            </button>
          </div>

          <div id="login-sheet-box" style="display:none;margin-top:14px;text-align:left;padding:14px;border-radius:12px;background:var(--surface-muted);border:1px solid var(--border);">
            <label style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:var(--tx-secondary);display:block;margin-bottom:6px;">Google Apps Script Web App URL</label>
            <input id="login-sheet-url" type="url" placeholder="https://script.google.com/macros/s/.../exec" value="${scriptUrl}" style="font-size:12px;padding:8px 10px;width:100%;margin-bottom:10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--tx-primary);">
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-primary" style="flex:1;" onclick="window.app.saveSheetUrlFromLogin()">Save & Fetch Users</button>
              <button type="button" class="btn btn-sm" onclick="window.app.toggleLoginSheetConfig()">Cancel</button>
            </div>
          </div>

          <p style="font-size:11.5px;color:var(--tx-muted);margin:14px 0 0 0;line-height:1.4;">
            Any user listed in your Google Sheet <b>Users</b> tab can log in here with their registered username & PIN.
          </p>
        </div>
      </div>
    </div>
  `;
}

export async function handleLoginSubmit() {
  const u = g('login-user').trim();
  const p = g('login-pin').trim();
  const msgEl = $('login-msg');
  const btn = $('login-submit-btn');

  if (!u || !p) {
    if (msgEl) {
      msgEl.style.display = 'block';
      msgEl.style.background = 'rgba(244, 63, 94, 0.15)';
      msgEl.style.color = '#f43f5e';
      msgEl.textContent = 'Please enter both Username and Security PIN.';
    }
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Verifying credentials...';
  }
  if (msgEl) {
    msgEl.style.display = 'none';
  }

  try {
    const success = await login(u, p);
    if (!success) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Sign In';
      }
      if (msgEl) {
        msgEl.style.display = 'block';
        msgEl.style.background = 'rgba(244, 63, 94, 0.15)';
        msgEl.style.color = '#f43f5e';
        msgEl.textContent = 'Invalid username or PIN. Please check your credentials in the Google Sheet Users tab.';
      }
    }
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
    if (msgEl) {
      msgEl.style.display = 'block';
      msgEl.style.background = 'rgba(244, 63, 94, 0.15)';
      msgEl.style.color = '#f43f5e';
      msgEl.textContent = 'Login error: ' + err.message;
    }
  }
}

export function toggleLoginSheetConfig() {
  const box = $('login-sheet-box');
  if (box) {
    box.style.display = box.style.display === 'none' ? 'block' : 'none';
  }
}

export async function saveSheetUrlFromLogin() {
  const urlInput = $('login-sheet-url');
  if (!urlInput) return;
  const url = urlInput.value.trim();
  if (!url) {
    alert('Please enter your Google Apps Script Web App URL.');
    return;
  }

  Api.setScriptUrl(url);
  const msgEl = $('login-msg');
  if (msgEl) {
    msgEl.style.display = 'block';
    msgEl.style.background = 'rgba(16, 185, 129, 0.15)';
    msgEl.style.color = '#10b981';
    msgEl.textContent = 'Connecting and fetching sheet users...';
  }

  try {
    const test = await Api.testConnection();
    if (test.ok) {
      const pull = await Api.pullFromSheets();
      if (pull?.data?.users && Array.isArray(pull.data.users)) {
        S.users = pull.data.users;
        save();
      }
      renderLoginScreen();
      showToast(`Connected! Loaded ${(S.users || []).length} users from Google Sheet.`);
    } else {
      if (msgEl) {
        msgEl.style.background = 'rgba(244, 63, 94, 0.15)';
        msgEl.style.color = '#f43f5e';
        msgEl.textContent = 'Connection test failed: ' + test.message;
      }
    }
  } catch (err) {
    if (msgEl) {
      msgEl.style.background = 'rgba(244, 63, 94, 0.15)';
      msgEl.style.color = '#f43f5e';
      msgEl.textContent = 'Error: ' + err.message;
    }
  }
}

export async function syncUsersFromLogin() {
  const msgEl = $('login-msg');
  if (!Api.isConfigured()) {
    alert('Please link your Google Sheet URL first.');
    return;
  }
  if (!Api.isOnline()) {
    alert('Device is currently offline.');
    return;
  }

  if (msgEl) {
    msgEl.style.display = 'block';
    msgEl.style.background = 'rgba(16, 185, 129, 0.15)';
    msgEl.style.color = '#10b981';
    msgEl.textContent = 'Refreshing users from Google Sheet...';
  }

  try {
    const result = await Api.pullFromSheets();
    if (result?.data?.users && Array.isArray(result.data.users)) {
      S.users = result.data.users;
      save();
      if (msgEl) {
        msgEl.textContent = `Refreshed ${result.data.users.length} users from Google Sheet!`;
      }
      setTimeout(() => {
        if (msgEl) msgEl.style.display = 'none';
      }, 3000);
    }
  } catch (err) {
    if (msgEl) {
      msgEl.style.background = 'rgba(244, 63, 94, 0.15)';
      msgEl.style.color = '#f43f5e';
      msgEl.textContent = 'Failed to fetch users: ' + err.message;
    }
  }
}

// App Shell
export function renderAppShell() {
  const appRoot = $('app-root');
  if (!appRoot) return;

  const displayName = currentUser?.name || 'Farmer';
  const userInitial = displayName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'FM';
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';

  appRoot.innerHTML = `
    <!-- Balance Style App Header -->
    <header class="app-header">
      <div class="user-profile" onclick="window.app.go('farm')" title="Open Settings & Profile" role="button" aria-label="Open Settings">
        <div class="user-avatar">${userInitial}</div>
        <div class="user-greeting">
          <span class="user-sub">${new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          <span class="user-name">Hi, ${displayName}</span>
        </div>
      </div>

      <div class="header-tools">
        <!-- Live Sync Pill -->
        <div id="sync-status-pill" class="sync-pill online" onclick="window.app.go('farm')" title="Click to view Google Sheets sync settings">
          <span class="sync-dot"></span>
          <span id="sync-status-label">Local Mode</span>
        </div>

        <!-- Theme Toggle -->
        <button id="theme-toggle-btn" class="icon-btn" onclick="window.app.toggleTheme()" title="Toggle Dark/Light Mode">
          ${isLight ? Icons.moon(17) : Icons.sun(17)}
        </button>
      </div>
    </header>

    <!-- Desktop Pill Navigation -->
    <nav class="desktop-nav">
      <div id="nav-desktop" class="nav-pills"></div>
    </nav>

    <!-- Main Content Area -->
    <main class="container">
      <div id="v"></div>
    </main>

    <!-- Balance Style Floating Bottom Dock -->
    <div class="floating-dock-container">
      <div id="floating-dock" class="floating-dock">
        <button class="dock-item active" data-tab="dash" onclick="window.app.go('dash')">
          <span class="dock-icon">${Icons.home(19)}</span>
          <span class="dock-label">Home</span>
        </button>
        <button class="dock-item" data-tab="harv" onclick="window.app.go('harv')">
          <span class="dock-icon">${Icons.harvest(19)}</span>
          <span class="dock-label">Harvest</span>
        </button>
        <!-- Center Floating Action Button -->
        <button class="dock-add-btn" onclick="window.app.openQuickLog('harvest')" title="Log Entry in Seconds">
          ${Icons.plus(22, '#000000')}
        </button>
        <button class="dock-item" data-tab="plans" onclick="window.app.go('plans')">
          <span class="dock-icon">${Icons.schedule(19)}</span>
          <span class="dock-label">Crops</span>
        </button>
        <button class="dock-item" data-tab="fc" onclick="window.app.go('fc')">
          <span class="dock-icon">${Icons.analytics(19)}</span>
          <span class="dock-label">Finance</span>
        </button>
      </div>
    </div>

    <!-- Modals & Slide-Up Sheets -->
    <div id="modals-container">
      <!-- Universal "Log in Seconds" Bottom Sheet -->
      <div id="modal-quick-log" class="modal-overlay" onclick="if(event.target===this)window.app.closeModal('modal-quick-log')">
        <div class="modal-sheet">
          <div class="sheet-drag-handle"></div>
          
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <button class="btn btn-sm" onclick="window.app.closeModal('modal-quick-log')" style="border:none;background:transparent;padding:4px;">
              ${Icons.close(18)}
            </button>
            <h3 style="font-size:16px;">New Entry</h3>
            <div style="width:24px;"></div>
          </div>

          <!-- Segment Tabs: Harvest | Sale | Expense | Task -->
          <div class="segmented-control">
            <button class="segment-btn active" data-type="harvest" onclick="window.app.setQuickLogType('harvest')">Harvest</button>
            <button class="segment-btn" data-type="sale" onclick="window.app.setQuickLogType('sale')">Sale</button>
            <button class="segment-btn" data-type="expense" onclick="window.app.setQuickLogType('expense')">Expense</button>
            <button class="segment-btn" data-type="task" onclick="window.app.setQuickLogType('task')">Task</button>
          </div>

          <!-- Center Stage Giant Amount -->
          <div class="quick-amount-stage">
            <div class="quick-amount-display">
              <span id="ql-unit-label" class="quick-amount-currency">kg</span>
              <input id="ql-amount" class="quick-amount-input" type="number" step="any" placeholder="0" autofocus>
            </div>
            <input id="ql-note" class="quick-note-input" type="text" placeholder="Note (e.g. Grade A, Bed 1-5)">
          </div>

          <!-- Category Tiles Grid -->
          <div id="ql-cat-grid" class="category-tiles-grid"></div>

          <!-- Extra Metadata Chips -->
          <div class="meta-chips-row">
            <div class="meta-chip">
              <label>Date</label>
              <input id="ql-date" type="date" value="${T()}">
            </div>
            <div id="ql-extra-row" class="meta-chip" style="display:none;">
              <label>Quantity (kg)</label>
              <input id="ql-kg" type="number" step="any" placeholder="kg" value="1">
            </div>
            <div class="meta-chip">
              <label>Payment / Status</label>
              <select id="ql-paid">
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>

          <!-- Big Save Button -->
          <button class="btn btn-primary" style="width:100%;padding:14px;font-size:15px;" onclick="window.app.submitQuickLog()">Save Entry</button>
        </div>
      </div>

      <!-- Add Crop Plan Modal -->
      <div id="modal-add-plan" class="modal-overlay" onclick="if(event.target===this)window.app.closeModal('modal-add-plan')">
        <div class="modal-sheet">
          <div class="sheet-drag-handle"></div>
          <div class="card-header">
            <h3>New Staggered Crop Plan</h3>
            <button class="btn btn-sm" onclick="window.app.closeModal('modal-add-plan')">${Icons.close(16)}</button>
          </div>
          <div class="grid">
            <div class="form-group">
              <label>Crop</label>
              <input id="p_c" list="pl_list" placeholder="Crop name">
              <datalist id="pl_list">${Object.keys(PRE).map(k => `<option value="${k}">${k}</option>`).join('')}</datalist>
            </div>
            ${f('p_b', 'Total Beds', 80, 'number')}
            ${f('p_bp', 'Beds per Sowing', 3, 'number')}
            ${f('p_gp', 'Gap Days', 3, 'number')}
            ${f('p_s', 'First Sowing', D(T(), 2), 'date')}
            ${f('p_d', 'Days to First Harvest', 90, 'number')}
            ${f('p_hw', 'Harvest Days / Batch', 20, 'number')}
            ${f('p_y', 'Yield kg / Bed', 100, 'number')}
            ${f('p_p', 'Rate ₹/kg', 30, 'number')}
            ${f('p_cb', 'Input Cost ₹/Bed', 0, 'number')}
          </div>
          <div style="margin-top:16px;">
            <button class="btn btn-primary" style="width:100%;" onclick="window.app.addP()">Create Crop Schedule</button>
          </div>
        </div>
      </div>

      <!-- Edit Harvest Modal -->
      <div id="modal-edit-harvest" class="modal-overlay" onclick="if(event.target===this)window.app.closeModal('modal-edit-harvest')">
        <div class="modal-sheet">
          <div class="sheet-drag-handle"></div>
          <div class="card-header">
            <h3>Edit Picking Record</h3>
            <button class="btn btn-sm" onclick="window.app.closeModal('modal-edit-harvest')">${Icons.close(16)}</button>
          </div>
          <input type="hidden" id="modal-edit-h-id">
          <div class="form-group">
            <label>Crop</label>
            <input type="text" id="modal-edit-h-crop" readonly style="opacity:0.8;">
          </div>
          <div class="form-group">
            <label>Date</label>
            <input type="date" id="modal-edit-h-date">
          </div>
          <div class="form-group">
            <label>Picked kg</label>
            <input type="number" step="any" id="modal-edit-h-kg">
          </div>
          <div class="form-group">
            <label>Note</label>
            <input type="text" id="modal-edit-h-note">
          </div>
          <div style="display:flex;gap:10px;margin-top:18px;">
            <button class="btn" style="flex:1;" onclick="window.app.closeModal('modal-edit-harvest')">Cancel</button>
            <button class="btn btn-primary" style="flex:1;" onclick="window.app.saveEditedHarvest()">Save</button>
          </div>
        </div>
      </div>

      <!-- Edit Sale Modal -->
      <div id="modal-edit-sale" class="modal-overlay" onclick="if(event.target===this)window.app.closeModal('modal-edit-sale')">
        <div class="modal-sheet">
          <div class="sheet-drag-handle"></div>
          <div class="card-header">
            <h3>Edit Sale Record</h3>
            <button class="btn btn-sm" onclick="window.app.closeModal('modal-edit-sale')">${Icons.close(16)}</button>
          </div>
          <input type="hidden" id="modal-edit-s-id">
          <div class="form-group">
            <label>Crop</label>
            <input type="text" id="modal-edit-s-crop">
          </div>
          <div class="form-group">
            <label>Date</label>
            <input type="date" id="modal-edit-s-date">
          </div>
          <div class="form-group">
            <label>Sold kg</label>
            <input type="number" step="any" id="modal-edit-s-kg">
          </div>
          <div class="form-group">
            <label>Price ₹/kg</label>
            <input type="number" step="any" id="modal-edit-s-pr">
          </div>
          <div class="form-group">
            <label>Sold To / Buyer</label>
            <input type="text" id="modal-edit-s-buyer">
          </div>
          <div class="form-group">
            <label>Payment</label>
            <select id="modal-edit-s-paid">
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
          <div style="display:flex;gap:10px;margin-top:18px;">
            <button class="btn" style="flex:1;" onclick="window.app.closeModal('modal-edit-sale')">Cancel</button>
            <button class="btn btn-primary" style="flex:1;" onclick="window.app.saveEditedSale()">Save</button>
          </div>
        </div>
      </div>

      <!-- Add / Edit User Modal -->
      <div id="modal-user-edit" class="modal-overlay" onclick="if(event.target===this)window.app.closeModal('modal-user-edit')">
        <div class="modal-sheet">
          <div class="sheet-drag-handle"></div>
          <div class="card-header">
            <h3 id="modal-u-title">Add / Edit Sheet User</h3>
            <button class="btn btn-sm" onclick="window.app.closeModal('modal-user-edit')">${Icons.close(16)}</button>
          </div>
          <input type="hidden" id="modal-u-id">
          <div class="form-group">
            <label>Full Display Name</label>
            <input type="text" id="modal-u-name" placeholder="e.g. Adhithya">
          </div>
          <div class="form-group">
            <label>Login Username</label>
            <input type="text" id="modal-u-user" placeholder="e.g. adhit (unique)">
          </div>
          <div class="form-group">
            <label>Security PIN</label>
            <input type="text" id="modal-u-pin" placeholder="e.g. 1234">
          </div>
          <div class="form-group">
            <label>Account Role</label>
            <select id="modal-u-role">
              <option value="admin">Admin (Full Control)</option>
              <option value="manager">Manager (Operations & Harvest)</option>
              <option value="worker">Worker (Field Logging)</option>
            </select>
          </div>
          <div style="display:flex;gap:10px;margin-top:18px;">
            <button class="btn" style="flex:1;" onclick="window.app.closeModal('modal-user-edit')">Cancel</button>
            <button class="btn btn-primary" style="flex:1;" onclick="window.app.saveUserModal()">Save & Sync to Sheet</button>
          </div>
        </div>
      </div>
    </div>
  `;

  bindSyncStatus();
  go(currentTab);
}

// App Initialization
export function init() {
  initState();

  const savedTheme = localStorage.getItem('farm_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);

  if (currentUser) {
    renderAppShell();
  } else {
    renderLoginScreen();
  }

  // Start continuous bi-directional background sync
  if (Api.isConfigured()) {
    Api.startLivePolling(handleLiveSheetUpdate, 4000);
  }
}

// Expose handlers globally
window.app = {
  go,
  goHarvestToday,
  setHarvestDate,
  setHarvFilter,
  pickQ,
  quickSellCrop,
  openQuickLog,
  setQuickLogType,
  selectQuickCrop,
  selectQuickCat,
  submitQuickLog,
  editHarvestModal,
  saveEditedHarvest,
  editSaleModal,
  saveEditedSale,
  delH,
  delS,
  payS,
  addP,
  delP,
  tg,
  delT,
  toggleAllTasks,
  saveFarmSettings,
  saveScriptUrl,
  testGoogleSheetsConnection,
  pullFromGoogleSheets,
  pushAllToGoogleSheets,
  syncOfflineQueue,
  exportData,
  importData,
  resetAllData,
  repairData,
  editProfileName,
  changeUserPin,
  addUserModal,
  editUserModal,
  saveUserModal,
  deleteUser,
  syncUsersFromGoogleSheets,
  toggleLoginSheetConfig,
  saveSheetUrlFromLogin,
  syncUsersFromLogin,
  login,
  demoLogin,
  logout,
  toggleTheme,
  handleLoginSubmit,
  openModal,
  closeModal,
  D,
  T
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
