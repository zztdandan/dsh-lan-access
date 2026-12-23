# DSH LAN access / 家庭局域网访问

[![CI](https://github.com/zztdandan/dsh-lan-access/actions/workflows/ci.yml/badge.svg)](https://github.com/zztdandan/dsh-lan-access/actions/workflows/ci.yml)

在同一个家庭网络中，使用普通浏览器访问正在运行的 DSH Desktop。无需 Nginx，不另起一个 DSH 实例，保留原生 Token 和配对认证。

**兼容性：仅验证 DSH `0.3.0-rc.4`，Node.js ≥22。** 插件复用当前版本内部 `WebServer.server`，升级 DSH 后应重新验证，而非放宽版本限制。

## 安装

在 DSH「插件 → 添加插件」输入 GitHub 安装源：

```text
github:zztdandan/dsh-lan-access#v1.1.0
```

此版本以 `192.168.3.10`、`6469` 作为初始家庭部署示例。不在该 IP 的机器不会开放入口。其他环境需配置监听 `host`，并在 Connection 的 `trustedHosts` 加入相应 **IP（不带端口）**，同时保留已有可信主机。包补丁提供此部署的默认可信 IP；不要只改监听 IP 而漏掉可信列表。插件仅支持 `192.168.*.*`、子网掩码 `/24` 的具体网卡，不监听 `0.0.0.0` 或 VPN 网卡。

首次安装或迁移旧版时，可信主机配置变化可能使 DSH Connection 热重载、短暂断线。日后在配置页只调整 LAN 端口，不需要重启 Desktop，也不改 Connection 配置。

## 配置端口与复制完整登录链接

1. 在 **已登录** 的 DSH Desktop 或浏览器版打开「设置 → 家庭局域网访问」。
2. 修改「局域网端口」，点击「保存端口」。范围为 `1024–65535`。
3. 点击「刷新状态和链接」，页面显示配置地址及完整 Token 登录网址。
4. 点击「复制完整网址」，在同一家庭 Wi-Fi 的另一台设备中打开。

Token 只从 DSH 原生 owner-only `remoteConnection.loginUrl()` 读取，再换成配置的 LAN authority。只存于本页内存；离开页面、断线后清除，不写入配置、日志或仓库。Host 重启后刷新链接。复制失败时可选中输入框手动复制，HTTP 浏览器可能禁用 Clipboard API。

保存端口会断开旧端口的浏览器连接；请使用新地址重连。防火墙规则也需同步更改。端口被占用或网卡不匹配时，配置保存不代表监听成功，应实际打开新地址验证。主机的回环监听端口不受影响。

## 原生配对登录（无需分享 Token）

在另一台设备打开不含凭据的地址，选择「申请配对」。在主机 **已登录的浏览器版** DSH → 设置 → 远程连接 → 配对申请，核对两端代码后批准。Desktop 原生窗口隐藏的是内置远程连接页，**不是**本插件新增的设置页。第三方 Remote 插件与本插件无关。

## 安全与关闭

- HTTP 无加密，仅限可信家庭网，不映射公网。Token 链接等同主机访问密码，不贴到聊天、截图或 GitHub issue。
- 只接收指定网卡上同一 `/24` 的客户端，保留 Host、Origin、原始 peer IP 和 DSH 身份校验；不会把远端伪装成本机。
- 停用**整个插件包**即可关闭入口并撤回包提供的可信地址。停用不会撤销已签发 Cookie，撤销设备请用 DSH 原生退出登录。
- 端口不可达时检查 Windows 防火墙及 Wi-Fi 客户端隔离。无需关闭防火墙，只为对应 IP、端口和家庭子网添加窄范围规则。

## 开发与发布

```sh
npm ci --ignore-scripts
npm run check
npm test
npm pack --dry-run
```

`main` 为开发分支，稳定版使用 `vX.Y.Z` 标签和 GitHub Release。安装建议固定 release 标签，不跟踪不稳定分支。使用 GitHub Issues/PR 记录问题与变更；提交时遵循 CONTRIBUTING.md，安全事项见 SECURITY.md。

## English summary

Expose the existing DSH Desktop Host to a trusted home `/24`, preserving native authentication. Open **Settings → Home LAN access** to change the port and copy the complete native Token login URL. No extra DSH process or nginx is required. The default deployment uses `192.168.3.10`; other deployments must update both the listener host and Connection trusted hosts. HTTP is unencrypted: never expose it to the Internet. Tested only on DSH `0.3.0-rc.4`; the listener uses a private API. MIT licensed.
