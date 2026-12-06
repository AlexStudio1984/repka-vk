window.vkBridge = (function () {
  let reqCounter = 1;
  const pending = {};

  window.addEventListener("message", function (event) {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "vk-connect" && data.data && data.data.request_id) {
      const id = String(data.data.request_id);
      if (pending[id]) {
        pending[id].resolve(data.data);
        delete pending[id];
      }
    }
  });

  function send(method, params) {
    return new Promise(function (resolve) {
      const requestId = String(reqCounter++);
      pending[requestId] = { resolve: resolve };
      const msgParams = Object.assign({}, params || {}, { request_id: requestId });
      try {
        window.parent.postMessage({
          handler: method,
          params: msgParams,
          type: "vk-connect"
        }, "*");
      } catch (e) {
        resolve({ result: false });
      }
      setTimeout(function () {
        if (pending[requestId]) {
          delete pending[requestId];
          resolve({ result: true });
        }
      }, 600);
    });
  }

  return { send: send };
})();
//
