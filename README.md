# GitHub Pages 静态前端

这个目录是给 GitHub Pages 用的纯静态前端：

- 账号登录 / 注册申请
- 普通用户监测页
- 管理员控制台
- 通过 `Authorization: Bearer <token>` 调用电脑上的本地后端
- **数据不存 GitHub，仍保存在电脑 `E:\GasMonitorServer\data.db`**

## 目录结构

```text
github-pages/
  index.html
  login.html
  register.html
  dashboard.html
  admin.html
  assets/
    auth.js
    config.js
    dashboard.js
    admin.js
    style.css
```

## 先决条件：稳定后端地址

GitHub Pages 只能放静态文件，必须有一个稳定的公网地址转发到你在电脑上运行的 Python 后端。

### 推荐：Serveo 免费账号固定子域名

当前使用的是 Serveo 匿名隧道，**匿名 HTTP 隧道 10 分钟后会过期，地址会变化**，只适合临时测试。正式使用：

1. 打开 https://console.serveo.net/ 使用 Google 或 GitHub 账号登录
   添加这个公钥的直接链接：
   https://console.serveo.net/ssh/keys?add=SHA256%3AYCNq0fDdlAelwAXHipkdDX6xcNetAthlmzpA8x6lir8
2. 添加上面生成的专用公钥：
   ```text
   E:\GasMonitorServer\serveo_key.pub
   ```
   公钥内容：
   ```text
   ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEJyqIC2YknWJBwY5phLuYPTdGs/CITCKbHEjeyMMUcu nnq@DELL
   ```
3. 在 Serveo 控制台申请/选择一个子域名，例如 `nnqgas`
4. 修改电脑 `E:\GasMonitorServer\config.json`：
   ```json
   {
     "serveo_subdomain": "nnqgas",
     "serveo_key": "E:\\GasMonitorServer\\serveo_key"
   }
   ```
5. 重启电脑上的服务器；固定后端地址将是：
   ```text
   https://nnqgas.serveo.net
   ```
   把 `assets/config.js` 改成同一个地址：
   ```js
   window.GAS_API_BASE = "https://nnqgas.serveo.net";
   ```
6. 免费账号仍有浏览器中转提示页，但地址固定、隧道可长期保持在线。

### 其他固定地址方案

- **Cloudflare Named Tunnel + 自己的域名**：最稳定，但通常需要一个已购买/托管的域名
- **Tailscale Funnel**：需要 Tailscale 账号，生成固定 `*.ts.net` 地址
- **路由器端口转发 + DuckDNS**：需要公网 IP，遇到 CGNAT 不可用

## 发布到 GitHub Pages

1. 在 GitHub 新建一个仓库，例如 `gas-monitor-web`
2. 把本目录中的全部文件上传到仓库根目录
3. 仓库 Settings → Pages → Build and deployment：
   - Source：Deploy from a branch
   - Branch：`main`
   - Folder：`/(root)`
4. 等待 1～2 分钟，访问：
   ```text
   https://你的GitHub用户名.github.io/gas-monitor-web/
   ```
   如果仓库名是 `你的用户名.github.io`，访问：
   ```text
   https://你的用户名.github.io/
   ```
5. 打开 `assets/config.js`，确认 `GAS_API_BASE` 指向固定后端地址。

## 前端与后端如何通信

前端登录成功后把后端返回的 token 存在浏览器 `localStorage`，之后所有 API 请求都带：

```text
Authorization: Bearer <token>
```

后端对 `/api/*` 启用了 CORS，并强制管理员 API 校验角色。

普通用户只能：

- 登录监测页
- 查看区域一/区域二
- 设置阈值、恢复自动阈值、重置基线

管理员额外可以：

- 审核注册申请
- 添加/删除用户、强制下线
- 修改设备设置和管理员密码
- 查看操作日志

## 注意事项

- **不要把 `data.db`、`config.json`、SSH 私钥提交到 GitHub**
- 前端公开在 GitHub Pages 上，用户数据只存在你的电脑 E 盘
- 电脑需要保持开机并运行 `E:\GasMonitorServer\server.py`，否则网页只能显示离线
- 一个账号在同一时间只允许一个活跃会话
- `assets/config.js` 不要填临时隧道地址后长期使用；临时地址会过期换址
