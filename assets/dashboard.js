(function () {
  var lastState = null;
  var busy = false;
  var prevAlarm = {1: false, 2: false};

  if (!GasAuth.requireLogin()) return;

  function $(id) { return document.getElementById(id); }

  function toast(msg, type) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'toast show ' + (type || '');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { el.className = 'toast'; }, 2800);
  }

  function fmtTime(ts) {
    if (!ts) return '--';
    try { return new Date(ts * 1000).toLocaleTimeString(); } catch (e) { return '--'; }
  }

  function setStatus(id, text, cls) {
    var el = $(id);
    if (!el) return;
    el.textContent = text;
    el.className = 'status-pill ' + (cls || '');
  }

  function renderZone(z, online) {
    var id = z.id;
    var card = $('zone-card-' + id);
    var valueEl = $('value-' + id);
    var bar = $('bar-' + id);
    var baseEl = $('base-' + id);
    var thrStat = $('thr-stat-' + id);
    var input = $('thr-input-' + id);
    var small = $('small-status-' + id);
    if (!card) return;

    var hasValue = z.value !== null && typeof z.value !== 'undefined';
    var alarm = !!(online && z.alarm);
    var bad = !!(online && z.sensor_bad);

    card.classList.toggle('alarm', alarm);
    card.classList.toggle('offline', !online);
    valueEl.textContent = hasValue ? String(z.value) : '--';
    baseEl.textContent = (z.baseline !== null && typeof z.baseline !== 'undefined') ? String(z.baseline) : '--';
    thrStat.textContent = (z.threshold !== null && typeof z.threshold !== 'undefined') ? String(z.threshold) : '--';
    if (input && document.activeElement !== input) {
      input.value = (z.threshold !== null && typeof z.threshold !== 'undefined') ? String(z.threshold) : '';
    }

    var pct = 0;
    if (hasValue && z.threshold && z.threshold > 0) {
      pct = Math.max(0, Math.min(100, (z.value / z.threshold) * 100));
    }
    bar.style.width = pct.toFixed(1) + '%';

    var text, cls;
    if (!online) {
      text = '离线'; cls = '';
    } else if (alarm) {
      text = '报警'; cls = 'alarm';
    } else if (bad) {
      text = '传感器异常'; cls = 'warn';
    } else {
      text = '正常'; cls = 'ok';
    }
    setStatus('status-' + id, text, cls);
    if (small) small.textContent = text;
  }

  function drawChart(canvasId, metaId, zone, color, online) {
    var canvas = $(canvasId);
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    if (rect.width < 5 || rect.height < 5) return;
    var dpr = window.devicePixelRatio || 1;
    var cw = Math.max(1, Math.floor(rect.width * dpr));
    var ch = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas._cw !== cw || canvas._ch !== ch) {
      canvas.width = cw;
      canvas.height = ch;
      canvas._cw = cw;
      canvas._ch = ch;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var w = rect.width, h = rect.height;
    ctx.clearRect(0, 0, w, h);

    var data = (zone.history || []).slice(-120);
    var thr = (zone.threshold === null || typeof zone.threshold === 'undefined') ? 0 : Number(zone.threshold);
    var maxVal = Math.max(100, thr * 1.1);
    for (var i = 0; i < data.length; i++) {
      if (Number(data[i]) > maxVal) maxVal = Number(data[i]);
    }
    maxVal = Math.ceil(maxVal / 100) * 100;
    var padL = 34, padR = 8, padT = 10, padB = 18;
    var cw = w - padL - padR, ch = h - padT - padB;

    ctx.font = '10px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(139,176,214,.14)';
    ctx.fillStyle = 'rgba(141,166,194,.8)';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var gy = padT + (ch * g / 4);
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
      var label = Math.round(maxVal * (4 - g) / 4);
      ctx.fillText(String(label), 2, gy + 3);
    }

    function yOf(v) {
      return padT + ch - (Math.max(0, Math.min(maxVal, Number(v))) / maxVal) * ch;
    }

    if (thr > 0) {
      var ty = yOf(thr);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(255, 107, 107, .8)';
      ctx.beginPath();
      ctx.moveTo(padL, ty);
      ctx.lineTo(w - padR, ty);
      ctx.stroke();
      ctx.restore();
    }

    if (data.length > 1) {
      ctx.beginPath();
      for (var j = 0; j < data.length; j++) {
        var x = padL + cw * (j / (data.length - 1));
        var y = yOf(data[j]);
        if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      var lastX = padL + cw;
      var lastY = yOf(data[data.length - 1]);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(lastX, lastY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(141,166,194,.7)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(online ? '暂无历史数据' : '离线 / 等待数据', padL + 8, padT + ch / 2);
    }

    var meta = $(metaId);
    if (meta) {
      var cur = (zone.value === null || typeof zone.value === 'undefined') ? '--' : zone.value;
      meta.textContent = '当前 ' + cur + ' · 阈值 ' + (thr || '--') + ' · ' + data.length + ' 点';
    }
  }

  function updatePublicUrl(url) {
    var a = $('publicUrlLink');
    if (!a) return;
    if (url) {
      a.href = url;
      a.textContent = url;
    } else {
      a.removeAttribute('href');
      a.textContent = '尚未就绪';
    }
  }

  function render(data) {
    lastState = data;
    var u = data.user || {};
    var isAdmin = u.role === 'admin';
    if ($('usernameText')) $('usernameText').textContent = u.username || '--';
    if ($('roleText')) $('roleText').textContent = isAdmin ? '管理员' : '普通用户';
    if ($('roleChip')) {
      $('roleChip').textContent = isAdmin ? '管理员' : '普通用户';
      $('roleChip').className = 'role-chip' + (isAdmin ? ' admin' : '');
    }
    if ($('adminLink')) $('adminLink').style.display = isAdmin ? '' : 'none';
    var online = !!data.online;
    var zones = {};
    (data.zones || []).forEach(function (z) { zones[z.id] = z; });
    var z1 = zones[1] || {id: 1, value: null, threshold: null, baseline: null, alarm: false, sensor_bad: false, history: []};
    var z2 = zones[2] || {id: 2, value: null, threshold: null, baseline: null, alarm: false, sensor_bad: false, history: []};

    renderZone(z1, online);
    renderZone(z2, online);

    var a1 = !!(online && z1.alarm);
    var a2 = !!(online && z2.alarm);
    $('alarm1').style.display = a1 ? 'flex' : 'none';
    $('alarm2').style.display = a2 ? 'flex' : 'none';
    if (a1 && !prevAlarm[1]) toast('区域一报警', 'err');
    if (a2 && !prevAlarm[2]) toast('区域二报警', 'err');
    prevAlarm[1] = a1;
    prevAlarm[2] = a2;

    var offlineBar = $('offlineBar');
    if (online) {
      offlineBar.style.display = 'none';
    } else {
      offlineBar.style.display = 'block';
      var err = data.error ? data.error : '正在连接监测板...';
      $('offlineText').textContent = err + (data.updated ? '（最后更新 ' + fmtTime(data.updated) + '）' : '');
    }

    drawChart('chart-1', 'chart-meta-1', z1, '#38bdf8', online);
    drawChart('chart-2', 'chart-meta-2', z2, '#fbbf24', online);

    var lastEl = $('lastUpdateText');
    if (lastEl) lastEl.textContent = fmtTime(data.updated);
    var boardEl = $('boardStateText');
    if (boardEl) boardEl.textContent = online ? '在线' : '离线';
    var boardUrlEl = $('boardUrlText');
    if (boardUrlEl) boardUrlEl.textContent = data.board_url || '未设置';
    updatePublicUrl(data.public_url || '');
    var tunnelEl = $('tunnelStatus');
    if (tunnelEl && data.tunnel_status) tunnelEl.textContent = data.tunnel_status;
    if (data.lan_url) {
      // 局域网地址在模板中已渲染，运行期无需替换
    }
  }

  async function poll() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      var data = await GasAuth.api('/api/state', {timeout: 9000});
      render(data);
    } catch (e) {
      var bar = $('offlineBar');
      if (bar) {
        bar.style.display = 'block';
        $('offlineText').textContent = '无法连接服务器：' + (e.message || e);
      }
    } finally {
      busy = false;
    }
  }

  async function postJSON(url, payload) {
    return GasAuth.api(url, {method: 'POST', body: payload || {}, timeout: 10000});
  }

  async function setThreshold(zone, value) {
    try {
      var data = await postJSON('/api/zone/' + zone + '/threshold', {value: value});
      toast(data.message || '阈值已发送', 'ok');
      setTimeout(poll, 500);
    } catch (e) { toast(e.message || String(e), 'err'); }
  }

  async function resetZone(zone) {
    var label = zone === 1 ? '区域一' : '区域二';
    if (!confirm('确定重置' + label + '的基线？会重新采集当前浓度作为基准。')) return;
    try {
      var data = await postJSON('/api/zone/' + zone + '/reset', {});
      toast(data.message || '重置指令已发送', 'ok');
      setTimeout(poll, 700);
    } catch (e) { toast(e.message || String(e), 'err'); }
  }

  function bind() {
    var logoutEl = $('logoutLink');
    if (logoutEl) {
      logoutEl.addEventListener('click', function (ev) {
        ev.preventDefault();
        GasAuth.logout();
      });
    }
    [1, 2].forEach(function (zone) {
      var setBtn = $('set-thr-' + zone);
      var autoBtn = $('auto-thr-' + zone);
      var resetBtn = $('reset-' + zone);
      var input = $('thr-input-' + zone);
      if (setBtn) setBtn.addEventListener('click', function () {
        var v = parseInt(input.value, 10);
        if (isNaN(v) || v < 0 || v > 4095) { toast('阈值范围 0-4095', 'err'); return; }
        setThreshold(zone, v);
      });
      if (autoBtn) autoBtn.addEventListener('click', function () { setThreshold(zone, 0); });
      if (resetBtn) resetBtn.addEventListener('click', function () { resetZone(zone); });
      if (input) input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); setBtn.click(); }
      });
    });
  }

  window.addEventListener('resize', function () {
    if (lastState) render(lastState);
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) poll();
  });

  bind();
  poll();
  setInterval(poll, 2000);
})();
