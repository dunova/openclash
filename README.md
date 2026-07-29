# OpenClash 终极 VPS 自动化部署与配置库

更新时间：2026-07-29

本仓库包含商用 VPS 搭建方案、网络加速内核配置、流媒体精准解锁分流以及 OpenClash 自动化运维脚本。

> **⚠️ 任何 AI 或人类修改 YAML 之前，必须先阅读 [`docs/YAML构建圣经.md`](docs/YAML构建圣经.md)**

---

## 当前生效版本

- **路由器运行版本**：`0728_香港单节点精简_v5.yaml`
- **商用 VPS**：`hk.880199.xyz` (`103.158.117.59`)
- **Mihomo 内核关键设置**：`geodata-mode: true` | `respect-rules: true` | `fake-ip`

---

## 终极 VPS 协议三大件

| 节点名称 | 协议 | 端口 | 关键参数 | 适用场景 |
| --- | --- | --- | --- | --- |
| `HK-Reality` | VLESS-Reality | TCP 443 | `flow: xtls-rprx-vision`, `server_name: itunes.apple.com` | 主力抗封锁 / 无证书场景 |
| `HK-AnyTLS` | AnyTLS | TCP 8443 | `sni: hk.880199.xyz`, `alpn: [h2, http/1.1]` | 真实 TLS 证书备用协议 |
| `HK-HY2` | Hysteria2 | UDP 4443 | `sni: hk.880199.xyz`, `obfs: salamander`, `alpn: [h3]` | 4K/8K 视频 / 极速首选 |

---

## DNS 架构

| 字段 | 服务器 | 用途 |
| --- | --- | --- |
| `nameserver` | `https://8.8.8.8/dns-query`, `https://1.1.1.1/dns-query` | 代理域名解析，走代理隧道（respect-rules） |
| `direct-nameserver` | `https://223.5.5.5/dns-query`, `https://223.6.6.6/dns-query` | 直连域名解析，CDN 就近命中 |
| `proxy-server-nameserver` | 同上国内 DoH | 解析代理服务器自身域名（避免循环依赖） |
| `default-nameserver` | `223.5.5.5`, `223.6.6.6` | 引导解析（纯 IP，无需递归） |

---

## 策略组架构

| 组名 | 类型 | 默认 | 用途 |
| --- | --- | --- | --- |
| ⚡ 极速 | select | DIRECT | Apple/Microsoft，可手动切代理 |
| 🤖 智能 | select | 🇺🇸 美国 | OpenAI/Claude/Gemini 等 AI |
| 🔎 Google | select | 🇺🇸 美国 | Google 全家桶 |
| 🔴 YouTube | select | HK-HY2 | YouTube 视频 |
| 𝕏 X | select | HK-HY2 | Twitter/X |
| 📱 媒体 | select | HK-HY2 | Telegram/Discord |
| 📈 美股交易 | select | HK-HY2 | 券商/交易平台 |
| 🪙 币圈交易 | select | HK-HY2 | 交易所/钱包/DeFi |
| 🎯 Polymarket | select | HK-HY2 | 预测市场 |
| 🎬 影音 | select | HK-HY2 | Netflix/Disney+/Spotify |
| 🐙 GitHub | select | HK-HY2 | GitHub |
| 🧪 测速 | select | DIRECT | Speedtest/Fast.com |
| 🎮 Steam商店 | select | DIRECT | Steam 商店/社区 |
| 🎮 Steam下载 | select | DIRECT | Steam CDN/CM/下载 |
| ☁️ Cloudflare | url-test | 自动 | CF 优选节点池 |
| 🇭🇰 香港 | fallback | HK-HY2 | HK 直连节点容灾 |
| 🇺🇸 美国 | url-test | 自动 | 美国住宅出口 |
| 🌍 全球 | select | DIRECT | 兜底 |

---

## 核心脚本

### VPS 运维
| 脚本 | 用途 |
|------|------|
| `setup_vps.js` | VPS 从零安装 sing-box + ACME 证书 |
| `advanced_optimize_vps.js` | BBR + 128MB Socket Buffer + 网卡 Offload |
| `peak_stability_vps.js` | 512MB Swap + 峰值 UDP Buffer |
| `update_strict_dns.js` | 流媒体 DNS 解锁配置 |
| `vps_status_check.js` | 全面健康检查 |

### 路由器运维
| 脚本 | 用途 |
|------|------|
| `deploy_router.js` | 一键推送 YAML + 重启 + API 验证 |
| `verify_delays.js` | 节点延迟实测 |
| `check_router_log.js` | 查看 OpenClash 日志 |
| `diag_router.js` | 路由器诊断 |

---

## 快速运维

```bash
# 推送至路由器并热切换
node deploy_router.js

# 验证节点延迟
node verify_delays.js

# 查看路由器日志
node check_router_log.js

# VPS 全面体检
node vps_status_check.js
```

---

## 血泪教训速查

| 教训 | 说明 |
|------|------|
| 🔴 `geodata-mode: true` | 没有这个，GEOSITE/GEOIP 全部失效 |
| 🔴 DNS IP 不要 DIRECT | 1.1.1.1/8.8.8.8 的 IP-CIDR DIRECT 会让 DoH 被 ISP 劫持 |
| 🔴 Steam CDN 硬编码 DIRECT | `akamaihd.net` 域名必须 DIRECT，不能走代理组 |
| 🔴 Steam 不要用 fallback | 健康检查 URL 不可靠导致在直连和代理之间反复跳 |
| 🔴 QUIC 白名单覆盖 Akamai | Steam Akamai CDN 域名和 Steam 自有域名后缀不同 |
| 🔴 KEYWORD ≥5字符 | `htx`/`xai`/`grok` 等短关键词误杀无辜域名 |
| 🟡 `force-dns-mapping: true` | fake-ip 模式下 sniffer 必须开启 |
| 🟡 健康检查用 204 URL | 不要用返回大量数据的 API 端点 |
| 🟡 极速组加 DIRECT | Apple/Microsoft 直连更快 |

---

## 文档索引

- [`docs/YAML构建圣经.md`](docs/YAML构建圣经.md) — **核心参考：从零构建完美 YAML 的完整指南**
- [`docs/从零构建整个VPS和YAML文件指南.md`](docs/从零构建整个VPS和YAML文件指南.md) — VPS 搭建完整教程
- [`docs/00-ai-quickstart.md`](docs/00-ai-quickstart.md) — AI 快速入门
- [`docs/01-yaml-strategy-groups.md`](docs/01-yaml-strategy-groups.md) — 策略组设计
- [`docs/04-operations-lessons.md`](docs/04-operations-lessons.md) — 运维经验
