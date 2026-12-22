(function () {
  if (!GasAuth.requireLogin()) return;

  var flashTimer = null;

  function $(id) { return document.getElementById(id); }

  function esc(v) {
    return String(v === null || typeof v === 'undefined' ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function flash(msg, ok) {
    var el = $('flash');
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'flash ' + (ok ? 'success' : 'error');
    el.style.display = 'block';
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { el.style.display = 'none'; }, 4500);
  }

  function statusLabel(s) {
    return {
      approved: '已通过', pending: '待审核', rejected: '已拒绝', disabled: '已停用'
    }[s] || s;
  }

  function roleLabel(r) {
    return r === 'admin' ? '管理员' : '普通用户';
  }

  function setValue(id, value) {
    var el = $(id);
    if (!el || document.activeElement === el) return;
    el.value = value === null || typeof value === 'undefined' ? '' : value;
  }

  function render(data) {
    var user = data.user || {};
    var counts = data.counts || {};
    var board = data.board || {};

    if ($('railUsername')) $('railUsername').textContent = user.username || '--';
    if ($('headerUsername')) $('headerUsername').textContent = user.username || '--';
    if ($('statUsers')) $('statUsers').textContent = counts.users || 0;
    if ($('statPending')) $('statPending').textContent = counts.pending || 0;
    if ($('statActive')) $('statActive').textContent = counts.active || 0;
    if ($('navPending')) $('navPending').textContent = counts.pending || 0;
    if ($('pendingCount')) $('pendingCount').textContent = (counts.pending || 0) + ' 条';

    if ($('statBoard')) {
      $('statBoard').textContent = board.online ? '在线' : '离线';
      $('statBoard').className = board.online ? 'ok' : 'warn';
    }
    if ($('boardCurrent')) $('boardCurrent').textContent = board.board_url || '--';
    if ($('publicUrl')) {
      if (data.public_url) {
        $('publicUrl').innerHTML = '<a href="' + esc(data.public_url) + '" target="_blank" rel="noreferrer">' + esc(data.public_url) + '</a>';
      } else {
        $('publicUrl').textContent = '尚未就绪';
      }
    }
    if ($('lanUrl')) $('lanUrl').textContent = data.lan_url || '--';
    if ($('tunnelStatus')) $('tunnelStatus').textContent = data.tunnel_status || '--';

    var settings = data.settings || {};
    setValue('boardUrlInput', settings.board_url || '');
    setValue('boardUserInput', settings.board_user || '');
    setValue('boardPassInput', settings.board_pass || '');
    setValue('pollIntervalInput', settings.poll_interval || '');

    var pending = data.pending || [];
    if ($('pendingRows')) {
      if (!pending.length) {
        $('pendingRows').innerHTML = '<tr><td colspan="4" class="empty">暂无待审核注册申请</td></tr>';
      } else {
        $('pendingRows').innerHTML = pending.map(function (r) {
          return '<tr><td><strong>' + esc(r.username) + '</strong></td><td>' + esc(r.created_at) +
            '</td><td>' + esc(statusLabel(r.status)) + '</td><td class="actions">' +
            '<button class="btn tiny ok" data-action="approve" data-id="' + r.id + '">通过</button> ' +
            '<button class="btn tiny danger" data-action="reject" data-id="' + r.id + '">拒绝</button>' +
            '</td></tr>';
        }).join('');
      }
    }

    var users = data.users || [];
    if ($('userRows')) {
      if (!users.length) {
        $('userRows').innerHTML = '<tr><td colspan="8" class="empty">暂无用户</td></tr>';
      } else {
        $('userRows').innerHTML = users.map(function (u) {
          var active = u.active ? '<span class="pill online">在线</span>' : '<span class="pill muted">离线</span>';
          var actions = '';
          if (u.active) {
            actions += '<button class="btn tiny" data-action="kick" data-id="' + u.id + '">强制下线</button> ';
          }
          if (u.id !== user.id) {
            actions += '<button class="btn tiny danger" data-action="delete" data-id="' + u.id + '">删除</button>';
          } else {
            actions += '<span class="muted small">当前账号</span>';
          }
          return '<tr><td>' + u.id + '</td><td><strong>' + esc(u.username) + '</strong></td><td>' +
            esc(roleLabel(u.role)) + '</td><td>' + esc(statusLabel(u.status)) + '</td><td>' +
            esc(u.created_at) + '</td><td>' + esc(u.last_login || '-') + '</td><td>' + active +
            '</td><td class="actions">' + actions + '</td></tr>';
        }).join('');
      }
    }

    var events = data.events || [];
    if ($('eventRows')) {
      if (!events.length) {
        $('eventRows').innerHTML = '<tr><td colspan="4" class="empty">暂无操作记录</td></tr>';
      } else {
        $('eventRows').innerHTML = events.map(function (ev) {
          return '<tr><td>' + esc(ev.ts) + '</td><td>' + esc(ev.username || '-') + '</td><td>' +
            esc(ev.action) + '</td><td>' + esc(ev.detail || '') + '</td></tr>';
        }).join('');
      }
    }
  }

  async function load() {
    try {
      var data = await GasAuth.api('/api/admin/state', {timeout: 12000});
      render(data);
    } catch (e) {
      if ((e.message || '').indexOf('管理员权限') >= 0) {
        location.href = 'dashboard.html';
        return;
      }
      flash(e.message || '加载失败', false);
    }
  }

  async function post(path, body, confirmText) {
    if (confirmText && !confirm(confirmText)) return;
    try {
      var data = await GasAuth.api(path, {method: 'POST', body: body || {}, timeout: 12000});
      flash(data.message || '操作成功', true);
      await load();
    } catch (e) {
      flash(e.message || '操作失败', false);
    }
  }

  function bind() {
    ['logoutLink', 'logoutLink2'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('click', function (ev) {
        ev.preventDefault();
        GasAuth.logout();
      });
    });

    if ($('pendingRows')) {
      $('pendingRows').addEventListener('click', function (ev) {
        var btn = ev.target.closest('button[data-action]');
        if (!btn) return;
        var id = btn.getAttribute('data-id');
        var action = btn.getAttribute('data-action');
        post('/api/admin/requests/' + id + '/' + action, {}, action === 'reject' ? '确定拒绝该注册申请？' : '');
      });
    }

    if ($('userRows')) {
      $('userRows').addEventListener('click', function (ev) {
        var btn = ev.target.closest('button[data-action]');
        if (!btn) return;
        var id = btn.getAttribute('data-id');
        var action = btn.getAttribute('data-action');
        if (action === 'kick') {
          post('/api/admin/users/' + id + '/kick', {}, '确定强制该用户下线？');
        } else if (action === 'delete') {
          post('/api/admin/users/' + id + '/delete', {}, '确定删除该用户？此操作不可撤销。');
        }
      });
    }

    if ($('addUserForm')) {
      $('addUserForm').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var f = ev.target;
        post('/api/admin/users/add', {
          username: f.username.value.trim(),
          password: f.password.value,
          role: f.role.value
        }).then(function () { f.reset(); });
      });
    }

    if ($('settingsForm')) {
      $('settingsForm').addEventListener('submit', function (ev) {
        ev.preventDefault();
        post('/api/admin/settings', {
          board_url: $('boardUrlInput').value.trim(),
          board_user: $('boardUserInput').value.trim(),
          board_pass: $('boardPassInput').value,
          poll_interval: $('pollIntervalInput').value
        });
      });
    }

    if ($('passwordForm')) {
      $('passwordForm').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var f = ev.target;
        post('/api/admin/password', {
          old_password: f.old_password.value,
          new_password: f.new_password.value,
          new_password2: f.new_password2.value
        }).then(function () { f.reset(); });
      });
    }
  }

  bind();
  load();
  setInterval(load, 5000);
  setInterval(function () {
    if (!document.hidden) GasAuth.api('/api/heartbeat', {timeout: 8000}).catch(function () {});
  }, 15000);
})();
