(function () {
  var DEFAULT_BASE = (window.GAS_API_BASE || '').replace(/\/+$/, '');

  function cleanBase(u) {
    return String(u || '').replace(/\/+$/, '');
  }

  function apiBase() {
    return cleanBase(localStorage.getItem('gas_api_base') || DEFAULT_BASE);
  }

  function setApiBase(u) {
    var b = cleanBase(u);
    if (!b) {
      localStorage.removeItem('gas_api_base');
    } else {
      localStorage.setItem('gas_api_base', b);
    }
  }

  function token() {
    return localStorage.getItem('gas_token') || '';
  }

  function setToken(t) {
    if (t) localStorage.setItem('gas_token', t);
    else localStorage.removeItem('gas_token');
  }

  async function api(path, options) {
    var opts = options || {};
    var headers = {};
    if (opts.headers) {
      Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
    }
    if (opts.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    var t = token();
    if (t) headers['Authorization'] = 'Bearer ' + t;

    var ctrl = new AbortController();
    var timeout = setTimeout(function () { ctrl.abort(); }, opts.timeout || 15000);
    try {
      var resp = await fetch(apiBase() + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: ctrl.signal,
        cache: 'no-store',
        credentials: 'omit'
      });
      var data = {};
      try { data = await resp.json(); } catch (e) {}
      if (resp.status === 401) {
        setToken('');
        if (path !== '/api/login') {
          location.href = 'login.html';
        }
        throw new Error(data.error || '登录已失效');
      }
      if (!resp.ok) throw new Error(data.error || ('HTTP ' + resp.status));
      if (data && data.ok === false) throw new Error(data.error || '操作失败');
      return data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('请求超时');
      throw e;
    } finally {
      clearTimeout(timeout);
    }
  }

  function requireLogin() {
    if (!token()) {
      location.href = 'login.html';
      return false;
    }
    return true;
  }

  function logout() {
    var p = api('/api/logout', {method: 'POST', body: {}}).catch(function () {});
    setToken('');
    setTimeout(function () { location.href = 'login.html'; }, 100);
  }

  window.GasAuth = {
    defaultBase: DEFAULT_BASE,
    apiBase: apiBase,
    setApiBase: setApiBase,
    token: token,
    setToken: setToken,
    api: api,
    requireLogin: requireLogin,
    logout: logout
  };
})();
