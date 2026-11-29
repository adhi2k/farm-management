/**
 * Farm Manager - API & Offline Sync Engine
 * Handles Google Apps Script Web App sync (7 Google Sheets tabs)
 * with optimistic updates and offline retry queue.
 */

let SCRIPT_URL = localStorage.getItem('farm_script_url') || '';

const QUEUE_STORAGE_KEY = 'farm_sync_queue';
const LAST_SYNC_KEY = 'farm_last_sync';

let syncListeners = [];
let isSyncing = false;

export const Api = {
  getScriptUrl() {
    return SCRIPT_URL;
  },

  setScriptUrl(url) {
    SCRIPT_URL = (url || '').trim();
    if (SCRIPT_URL) {
      localStorage.setItem('farm_script_url', SCRIPT_URL);
    } else {
      localStorage.removeItem('farm_script_url');
      localStorage.removeItem(LAST_SYNC_KEY);
    }
    this.notifyStatus();
  },

  isConfigured() {
    return Boolean(SCRIPT_URL && SCRIPT_URL.startsWith('https://script.google.com'));
  },

  isOnline() {
    return navigator.onLine;
  },

  onStatusChange(callback) {
    syncListeners.push(callback);
    this.notifyStatus();
    return () => {
      syncListeners = syncListeners.filter(cb => cb !== callback);
    };
  },

  notifyStatus(customStatus = null) {
    const queue = this.getQueue();
    const count = queue.length;
    let status = 'online';
    let message = 'Local Mode (No Sheet Linked)';

    if (customStatus) {
      status = customStatus.status;
      message = customStatus.message;
    } else if (isSyncing) {
      status = 'syncing';
      message = 'Syncing with Google Sheets...';
    } else if (!this.isOnline()) {
      status = 'offline';
      message = count > 0 ? `Offline (${count} queued)` : 'Offline mode';
    } else if (!this.isConfigured()) {
      status = 'offline';
      message = 'Sheet Not Linked (Local Only)';
    } else if (count > 0) {
      status = 'pending';
      message = `${count} pending sync`;
    } else {
      const lastSync = localStorage.getItem(LAST_SYNC_KEY);
      status = 'online';
      message = lastSync ? `Synced ${new Date(Number(lastSync)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Sheets Connected';
    }

    const payload = {
      status,
      message,
      queueCount: count,
      isConfigured: this.isConfigured(),
      isOnline: this.isOnline()
    };

    syncListeners.forEach(cb => {
      try { cb(payload); } catch (e) { console.error('Sync listener error:', e); }
    });
  },

  getQueue() {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_STORAGE_KEY)) || [];
    } catch (e) {
      return [];
    }
  },

  saveQueue(queue) {
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch (e) {
      console.error('Failed to save sync queue:', e);
    }
    this.notifyStatus();
  },

  clearQueue() {
    localStorage.removeItem(QUEUE_STORAGE_KEY);
    this.notifyStatus();
  },

  /**
   * Enqueue an operation to sync when online
   */
  enqueue(actionType, entityType, item) {
    const queue = this.getQueue();
    const queueItem = {
      id: 'q_' + Math.random().toString(36).slice(2, 9),
      action: actionType,
      entity: entityType,
      data: item,
      timestamp: Date.now()
    };

    queue.push(queueItem);
    this.saveQueue(queue);

    if (this.isOnline() && this.isConfigured()) {
      this.processQueue();
    }
  },

  /**
   * Test connection to Google Apps Script Web App
   */
  async testConnection() {
    if (!this.isConfigured()) {
      return { ok: false, message: 'No Google Apps Script URL has been saved yet.' };
    }
    if (!this.isOnline()) {
      return { ok: false, message: 'You are currently offline. Check your internet connection.' };
    }

    try {
      const url = SCRIPT_URL + (SCRIPT_URL.includes('?') ? '&' : '?') + 'action=pull';
      const response = await fetch(url, { method: 'GET', redirect: 'follow' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data && data.status === 'success') {
        localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
        this.notifyStatus({ status: 'online', message: 'Sheets Connected' });
        return { ok: true, message: 'Connection successful! Google Sheet linked.', data: data.data };
      } else {
        return { ok: false, message: data.message || 'Script responded with an error.' };
      }
    } catch (err) {
      return { ok: false, message: 'Connection failed: ' + err.message };
    }
  },

  /**
   * Process offline queue
   */
  async processQueue() {
    if (isSyncing) return;
    if (!this.isOnline() || !this.isConfigured()) {
      this.notifyStatus();
      return;
    }

    const queue = this.getQueue();
    if (queue.length === 0) {
      this.notifyStatus();
      return;
    }

    isSyncing = true;
    this.notifyStatus();

    try {
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'batch_sync',
          items: queue
        }),
        redirect: 'follow'
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const res = await response.json();
      if (res && res.status === 'success') {
        this.clearQueue();
        localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
        isSyncing = false;
        this.notifyStatus({ status: 'online', message: 'Sync complete' });
        return { success: true, count: queue.length };
      } else {
        throw new Error(res.message || 'Server error during batch sync');
      }
    } catch (err) {
      console.warn('Queue sync paused:', err.message);
      isSyncing = false;
      this.notifyStatus({ status: 'pending', message: `${queue.length} pending sync` });
      return { success: false, error: err.message };
    }
  },

  /**
   * Pull entire state from Google Sheets
   */
  async pullFromSheets() {
    if (!this.isConfigured()) {
      throw new Error('Google Apps Script URL is not configured yet. Paste it in Settings.');
    }
    if (!this.isOnline()) {
      throw new Error('Device is offline. Cannot reach Google Sheets.');
    }

    isSyncing = true;
    this.notifyStatus();

    try {
      const response = await fetch(SCRIPT_URL + (SCRIPT_URL.includes('?') ? '&' : '?') + 'action=pull', {
        method: 'GET',
        redirect: 'follow'
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const res = await response.json();
      isSyncing = false;

      if (res && res.status === 'success' && res.data) {
        localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
        this.notifyStatus({ status: 'online', message: 'Updated from Sheets' });
        return { success: true, data: res.data };
      } else {
        throw new Error(res.message || 'Invalid data returned from Google Sheets');
      }
    } catch (err) {
      isSyncing = false;
      this.notifyStatus({ status: 'offline', message: 'Sync failed' });
      throw err;
    }
  },

  /**
   * Full push of complete state to Google Sheets
   */
  async pushAllToSheets(fullState) {
    if (!this.isConfigured()) {
      throw new Error('Google Apps Script URL is not configured yet. Paste it in Settings.');
    }
    if (!this.isOnline()) {
      throw new Error('Device is currently offline.');
    }

    isSyncing = true;
    this.notifyStatus();

    try {
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'push_all',
          data: fullState
        }),
        redirect: 'follow'
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const res = await response.json();
      isSyncing = false;

      if (res && res.status === 'success') {
        this.clearQueue();
        localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
        this.notifyStatus({ status: 'online', message: 'All 7 tabs synced to Sheets' });
        return { success: true };
      } else {
        throw new Error(res.message || 'Push failed');
      }
    } catch (err) {
      isSyncing = false;
      this.notifyStatus({ status: 'pending', message: 'Push failed' });
      throw err;
    }
  }
};

window.addEventListener('online', () => {
  Api.notifyStatus();
  if (Api.isConfigured()) {
    setTimeout(() => Api.processQueue(), 1200);
  }
});

window.addEventListener('offline', () => {
  Api.notifyStatus();
});
