# Cloudflare 与路由器入口指南

更新时间：2026-07-23

本文件说明 Cloudflare DNS 设置、CF 优选策略以及路由器 OpenClash 的自动化部署与运维。

---

## Cloudflare DNS

Zone：`880199.xyz`

| 记录名 | 类型 | 内容 (IP) | 代理状态 |
| --- | --- | --- | --- |
| `hk.880199.xyz` | A | `103.158.117.59` | ⬜ **灰云 (DNS Only)** |

**DNS 铁律**：
- 自建/商用代理节点 A 记录必须保持灰云 (DNS Only)。
- 严禁对 Reality (443)、AnyTLS (8443)、Hysteria2 (4443) 节点开启 Cloudflare CDN 代理 (橙云)。
- 修改 DNS 后使用 `dig hk.880199.xyz +short` 验证解析 IP 为 VPS 真实 IP。

---

## Cloudflare 节点精简与选优

- **节点筛选标准**：按用户控制面板实测结果，仅保留全绿灯且延迟 <= 200ms 的优选节点。
- **`☁️ Cloudflare` 策略组**：配置为 `url-test`，`tolerance: 0`，按路由器实际完整代理链测速动态自动选择最快节点。

---

## 路由器自动化部署与切换 SOP

路由器管理地址：`http://10.0.0.1`

密码凭据保存在 `.secrets/router_ssh_password` 及 `.secrets/router.env`。

自动化部署指令：

```bash
# 1. 自动推送与热切换
node deploy_router.js

# 2. 验证运行态 API
node verify_delays.js
```

执行流程：
1. 通过 SFTP 将最新 YAML 推送至 `/etc/openclash/config/0723_香港单节点精简_v1.yaml`。
2. 执行 `uci set openclash.config.config_path='/etc/openclash/config/0723_香港单节点精简_v1.yaml'` 和 `uci commit openclash`。
3. 执行 `/etc/init.d/openclash restart` 重启生效。
4. 静默等待 45 秒网络平滑恢复。
5. 请求 `10.0.0.1:9090/proxies` 和 `/rules` 验证 HTTP 200 及节点实时延迟。
