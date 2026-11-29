/**
 * Farm Manager - API & Real-Time Bi-Directional Sync Engine
 * Handles Google Apps Script Web App sync (7 Google Sheets tabs)
 * with instant push updates, resilient offline queue, and live background polling.
 */

/**
 * Built-in default Google Apps Script Web App URL.
 * When set, any device or phone connects to your Google Sheet automatically out-of-the-box.
 */
export const DEFAULT_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzKFP4ovd4ePGXVrN25ch_EEGvUnARJOUSKed7pNMkSv-fM6dIX5DZYiD9Y5WquC1tHjg/exec';

let SCRIPT_URL = localStorage.getItem('farm_script_url') || DEFAULT_SCRIPT_URL;

const QUEUE_STORAGE_KEY = 'farm_sync_queue';
const LAST_SYNC_KEY = 'farm_last_sync';
const LAST_MODIFIED_KEY = 'farm_sheet_last_mod';

let syncListeners = [];
let isSyncing = false;
let hasPendingSyncRequest = false;
let syncDebounceTimer = null;
let pollTimer = null;
let liveUpdateCallback = null;
let isPolling = false;
let supportsPollAction = true; // Tracks if remote Code.gs supports fast action=poll

export const Api = {
  getScriptUrl() {
    return SCRIPT_URL;
  },

  getDefaultScriptUrl() {
    return DEFAULT_SCRIPT_URL;
  },

  isDefaultUrl() {
    return Boolean(DEFAULT_SCRIPT_URL && SCRIPT_URL === DEFAULT_SCRIPT_URL);
  },

  setScriptUrl(url) {
    const clean = (url || '').trim();
    if (clean) {
      SCRIPT_URL = clean;
      localStorage.setItem('farm_script_url', clean);
    } else {
      localStorage.removeItem('farm_script_url');
      SCRIPT_URL = DEFAULT_SCRIPT_URL;
      localStorage.removeItem(LAST_SYNC_KEY);
      localStorage.removeItem(LAST_MODIFIED_KEY);
    }
    this.notifyStatus();
  },

  resetToDefault() {
    localStorage.removeItem('farm_script_url');
    SCRIPT_URL = DEFAULT_SCRIPT_URL;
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
      message = lastSync
        ? `Live Synced (${new Date(Number(lastSync)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
        : 'Live Connected';
    }

    const payload = {
      status,
      message,
      queueCount: count,
      isConfigured: this.isConfigured(),
      isOnline: this.isOnline()
    };

    syncListeners.forEach(cb => {
      try {
        cb(payload);
      } catch (e) {
        console.error('Sync listener error:', e);
      }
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
   * Enqueue an operation to push to Google Sheet immediately (or when online)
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

    // Trigger immediate debounced push
    if (this.isOnline() && this.isConfigured()) {
      this.triggerQueueSync();
    }
  },

  triggerQueueSync() {
    if (syncDebounceTimer) clearTimeout(syncDebounceTimer);
    // 120ms debounce to batch closely-spaced user interactions into a single network call
    syncDebounceTimer = setTimeout(() => {
      this.processQueue();
    }, 120);
  },

  /**
   * Process offline/pending queue in batches with atomic item removal
   */
  async processQueue() {
    if (isSyncing) {
      hasPendingSyncRequest = true;
      return;
    }
    if (!this.isOnline() || !this.isConfigured()) {
      this.notifyStatus();
      return;
    }

    const currentQueue = this.getQueue();
    if (currentQueue.length === 0) {
      this.notifyStatus();
      return;
    }

    // Capture the batch in flight
    const batch = [...currentQueue];
    const batchIds = new Set(batch.map(item => item.id));

    isSyncing = true;
    this.notifyStatus({ status: 'syncing', message: 'Saving to Google Sheet...' });

    try {
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'batch_sync',
          items: batch
        }),
        redirect: 'follow'
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const res = await response.json();
      if (res && res.status === 'success') {
        // Atomic removal: remove ONLY the items that were in this batch
        const freshQueue = this.getQueue().filter(item => !batchIds.has(item.id));
        this.saveQueue(freshQueue);

        const now = Date.now();
        localStorage.setItem(LAST_SYNC_KEY, String(now));
        localStorage.setItem(LAST_MODIFIED_KEY, String(now));
        isSyncing = false;

        this.notifyStatus({ status: 'online', message: 'Live Synced' });

        // If new actions were enqueued while the request was in flight, process immediately
        if (freshQueue.length > 0 || hasPendingSyncRequest) {
          hasPendingSyncRequest = false;
          this.triggerQueueSync();
        }
        return { success: true, count: batch.length };
      } else {
        throw new Error(res.message || 'Server error during batch sync');
      }
    } catch (err) {
      console.warn('Queue sync paused:', err.message);
      isSyncing = false;
      this.notifyStatus({ status: 'pending', message: `${this.getQueue().length} pending sync` });

      // Auto-retry in 3 seconds if still online
      if (this.isOnline() && this.isConfigured()) {
        setTimeout(() => this.processQueue(), 3000);
      }
      return { success: false, error: err.message };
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
   * Check for remote modifications in Google Sheets.
   * If remote changed, returns { modified: true, data }.
   * If no change, returns { modified: false }.
   */
  async checkRemoteUpdates() {
    if (!this.isConfigured() || !this.isOnline() || isSyncing || isPolling) {
      return null;
    }

    isPolling = true;
    const lastMod = Number(localStorage.getItem(LAST_MODIFIED_KEY) || 0);

    try {
      const actionName = supportsPollAction ? 'poll' : 'pull';
      const query = supportsPollAction ? `action=poll&since=${lastMod}` : 'action=pull';
      const url = SCRIPT_URL + (SCRIPT_URL.includes('?') ? '&' : '?') + query;

      const response = await fetch(url, { method: 'GET', redirect: 'follow' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const res = await response.json();
      isPolling = false;

      if (res && res.status === 'success') {
        if (res.modified === false) {
          // No changes detected in Google Sheets
          return { modified: false };
        }

        // Changes detected or full pull returned
        if (res.data) {
          const newMod = res.lastModified ? Number(res.lastModified) : Date.now();
          localStorage.setItem(LAST_MODIFIED_KEY, String(newMod));
          localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
          return { modified: true, data: res.data };
        }
      } else if (res && res.status === 'error' && supportsPollAction) {
        // Remote script is older and does not know action=poll; fall back to action=pull
        supportsPollAction = false;
        return this.checkRemoteUpdates();
      }

      return null;
    } catch (err) {
      isPolling = false;
      return null;
    }
  },

  /**
   * Start live background polling for Sheet edits
   * Automatically adjusts frequency based on tab visibility.
   */
  startLivePolling(callback, intervalMs = 4000) {
    liveUpdateCallback = callback;
    if (pollTimer) clearInterval(pollTimer);

    const runPoll = async () => {
      // Don't poll while an outgoing push is in flight
      if (isSyncing || this.getQueue().length > 0) return;

      const update = await this.checkRemoteUpdates();
      if (update && update.modified && update.data && liveUpdateCallback) {
        liveUpdateCallback(update.data);
      }
    };

    // Active polling interval
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        runPoll();
      }
    }, intervalMs);

    // Immediate sync when tab becomes visible or receives focus
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        runPoll();
      }
    });

    window.addEventListener('focus', () => {
      runPoll();
    });

    // Also trigger initial poll after 1s
    setTimeout(runPoll, 1000);
  },

  stopLivePolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
    liveUpdateCallback = null;
  },

  /**
   * Pull entire state from Google Sheets on demand
   */
  async pullFromSheets() {
    if (!this.isConfigured()) {
      throw new Error('Google Apps Script URL is not configured yet. Paste it in Settings.');
    }
    if (!this.isOnline()) {
      throw new Error('Device is offline. Cannot reach Google Sheets.');
    }

    isSyncing = true;
    this.notifyStatus({ status: 'syncing', message: 'Pulling from Google Sheets...' });

    try {
      const response = await fetch(SCRIPT_URL + (SCRIPT_URL.includes('?') ? '&' : '?') + 'action=pull', {
        method: 'GET',
        redirect: 'follow'
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const res = await response.json();
      isSyncing = false;

      if (res && res.status === 'success' && res.data) {
        const now = Date.now();
        localStorage.setItem(LAST_SYNC_KEY, String(now));
        localStorage.setItem(LAST_MODIFIED_KEY, String(res.lastModified || now));
        this.notifyStatus({ status: 'online', message: 'Live Synced' });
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
    this.notifyStatus({ status: 'syncing', message: 'Uploading all 7 tabs to Sheets...' });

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
        const now = Date.now();
        localStorage.setItem(LAST_SYNC_KEY, String(now));
        localStorage.setItem(LAST_MODIFIED_KEY, String(now));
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
    setTimeout(() => Api.processQueue(), 800);
  }
});

window.addEventListener('offline', () => {
  Api.notifyStatus();
});
