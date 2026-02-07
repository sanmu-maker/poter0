const controllers = new Map();

chrome.action.onClicked.addListener((tab) => {
  if (tab && tab.id != null) {
    chrome.tabs.sendMessage(tab.id, { type: 'OPEN_SETTINGS' }, () => {
      void chrome.runtime.lastError;
    });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'GM_XHR') {
    (async () => {
      const id = msg.id;
      const details = msg.details || {};

      if (!details.url) {
        sendResponse({ type: 'error', error: { error: 'Missing url' } });
        return;
      }

      const controller = new AbortController();
      controllers.set(id, controller);

      let timeoutId = null;
      const timeoutMs = Number(details.timeout);
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        timeoutId = setTimeout(() => {
          try {
            controller.abort('timeout');
          } catch (e) {
          }
        }, timeoutMs);
      }

      try {
        const res = await fetch(details.url, {
          method: details.method || 'GET',
          headers: details.headers || {},
          body: details.data,
          signal: controller.signal
        });

        const text = await res.text();
        sendResponse({ status: res.status, responseText: text });
      } catch (e) {
        if (controller.signal.aborted) {
          if (controller.signal.reason === 'timeout') {
            sendResponse({ type: 'timeout' });
          } else {
            sendResponse({ type: 'abort' });
          }
        } else {
          sendResponse({ type: 'error', error: { error: e?.message || String(e) } });
        }
      } finally {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        controllers.delete(id);
      }
    })();

    return true;
  }

  if (msg.type === 'GM_XHR_ABORT') {
    const id = msg.id;
    const controller = controllers.get(id);
    if (controller) {
      try {
        controller.abort('abort');
      } catch (e) {
      }
      controllers.delete(id);
    }
    sendResponse({ ok: true });
    return;
  }
});
