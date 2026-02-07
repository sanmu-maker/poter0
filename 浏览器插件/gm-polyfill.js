(async () => {
  const storageGetAll = () => new Promise((resolve) => {
    try {
      chrome.storage.local.get(null, (items) => resolve(items || {}));
    } catch (e) {
      resolve({});
    }
  });

  const storageSet = (obj) => new Promise((resolve) => {
    try {
      chrome.storage.local.set(obj, () => resolve());
    } catch (e) {
      resolve();
    }
  });

  const storageRemove = (keys) => new Promise((resolve) => {
    try {
      chrome.storage.local.remove(keys, () => resolve());
    } catch (e) {
      resolve();
    }
  });

  const store = {
    data: {},
    ready: false
  };

  globalThis.unsafeWindow = globalThis.unsafeWindow || window;

  globalThis.__GM_READY__ = (async () => {
    store.data = await storageGetAll();
    store.ready = true;
  })();

  const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  globalThis.GM_getValue = (key, defaultValue) => {
    if (!store.ready) return defaultValue;
    return hasOwn(store.data, key) ? store.data[key] : defaultValue;
  };

  globalThis.GM_setValue = (key, value) => {
    store.data[key] = value;
    void storageSet({ [key]: value });
  };

  globalThis.GM_deleteValue = (key) => {
    delete store.data[key];
    void storageRemove([key]);
  };

  const menuCommands = new Map();

  globalThis.GM_registerMenuCommand = (caption, commandFunc) => {
    if (typeof caption === 'string' && typeof commandFunc === 'function') {
      menuCommands.set(caption, commandFunc);
    }
  };

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'OPEN_SETTINGS') return;
    const cmd = menuCommands.get('⚙️ 打开设置面板') || menuCommands.values().next().value;
    if (typeof cmd === 'function') {
      try {
        cmd();
      } catch (e) {
      }
    }
  });

  const runtimeSendMessage = (message) => new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(message, (response) => {
        const err = chrome.runtime.lastError;
        if (err) {
          reject(err);
          return;
        }
        resolve(response);
      });
    } catch (e) {
      reject(e);
    }
  });

  const genId = () => `${Date.now()}_${Math.random().toString(16).slice(2)}`;

  globalThis.GM_xmlhttpRequest = (details) => {
    const id = genId();
    let aborted = false;

    const safeDetails = {
      method: details?.method || 'GET',
      url: details?.url,
      headers: details?.headers || {},
      data: details?.data,
      timeout: details?.timeout
    };

    (async () => {
      try {
        const resp = await runtimeSendMessage({
          type: 'GM_XHR',
          id,
          details: safeDetails
        });

        if (aborted) return;

        if (resp?.type === 'timeout') {
          details?.ontimeout?.();
          return;
        }

        if (resp?.type === 'abort') {
          details?.onabort?.();
          return;
        }

        if (resp?.type === 'error') {
          details?.onerror?.(resp.error);
          return;
        }

        details?.onload?.({
          status: resp?.status ?? 0,
          responseText: resp?.responseText ?? ''
        });
      } catch (e) {
        if (aborted) return;
        details?.onerror?.({ error: e?.message || String(e) });
      }
    })();

    return {
      abort: () => {
        if (aborted) return;
        aborted = true;
        try {
          details?.onabort?.();
        } catch (e) {
        }
        try {
          chrome.runtime.sendMessage({ type: 'GM_XHR_ABORT', id }, () => {
            void chrome.runtime.lastError;
          });
        } catch (e) {
        }
      }
    };
  };
})();
