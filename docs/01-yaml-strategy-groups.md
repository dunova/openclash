# YAML 策略组与分流架构

更新时间：2026-07-23

本文件说明 OpenClash YAML 配置文件、各策略组层级关系、节点精简标准及分流规则。

---

## 核心架构原则

1. **协议三大件**：自建/商用 VPS 部署 **VLESS-Reality (443)**、**AnyTLS (8443)**、**Hysteria2 / HY2 (4443)**。
2. **全组默认香港**：所有业务策略组均以香港节点（`HK-HY2` / `HK-Reality` / `HK-AnyTLS`）为默认首选。
3. **🔴 YouTube 专属默认 HY2**：为 YouTube 创建独立策略组 `🔴 YouTube`，默认首选 `HK-HY2` 协议（基于 QUIC 极速加载 4K/8K 视频）。
4. **美国住宅链前置**：`🇺🇸 美国` 策略组使用 HK 节点前置串联 Webshare 原生住宅出口（`HK-HY2-住宅` 等）。
5. **策略组精准包含**：各业务组直接放 HK 三协议节点 + `☁️ Cloudflare` 灾备；`🤖 智能` (AI) 与 `🔎 Google` 组额外包含 `🇺🇸 美国` 策略组。
6. **彻底剔除海豚湾**：清空海豚湾（Dolphin Bay）相关节点、订阅 Provider 及规则。

---

## 单节点定义

| 节点名称 | 协议 | Server / Host | Port | 用途 / 伪装 |
| --- | --- | --- | --- | --- |
| `HK-Reality` | `vless` Reality | `hk.880199.xyz` | `443` | 伪装 `itunes.apple.com`, `xtls-rprx-vision` (主力抗封锁) |
| `HK-AnyTLS` | `anytls` | `hk.880199.xyz` | `8443` | SNI `hk.880199.xyz`, `alpn: [h2, http/1.1]` (备用 TLS) |
| `HK-HY2` | `hysteria2` | `hk.880199.xyz` | `4443` | SNI `hk.880199.xyz`, `obfs: salamander` (4K/8K 极速) |
| `HK-HY2-住宅` | `http` (Webshare) | `72.1.180.98` | `5992` | `dialer-proxy: HK-HY2` (美国原生住宅出口) |
| `HK-Reality-住宅` | `http` (Webshare) | `72.1.180.98` | `5992` | `dialer-proxy: HK-Reality` (美国原生住宅出口) |
| `HK-AnyTLS-住宅` | `http` (Webshare) | `72.1.180.98` | `5992` | `dialer-proxy: HK-AnyTLS` (美国原生住宅出口) |
| `Cloudflare优选-美国住宅` | `http` (Webshare) | `72.1.180.98` | `5992` | `dialer-proxy: ☁️ Cloudflare` (Cloudflare 住宅出口) |

---

## 策略组结构与顺序 (UI 排布)

策略组必须严格按以下顺序构建，第 1 项位于 OpenClash 控制面板最顶部：

| 顺序 | 策略组 | 类型 | 包含成员 | 默认首选 |
| --- | --- | --- | --- | --- |
| **1** | **`⚡ 极速`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `☁️ Cloudflare` | `HK-HY2` |
| **2** | **`🤖 智能`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `🇺🇸 美国`, `☁️ Cloudflare` | `HK-HY2` |
| **3** | **`🔎 Google`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `🇺🇸 美国`, `☁️ Cloudflare` | `HK-HY2` |
| **4** | **`🔴 YouTube`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `☁️ Cloudflare`, `🇺🇸 美国` | **`HK-HY2`** |
| **5** | **`𝕏 X`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `🇺🇸 美国`, `☁️ Cloudflare` | `HK-HY2` |
| **6** | **`📱 媒体`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `☁️ Cloudflare`, `🇺🇸 美国` | `HK-HY2` |
| **7** | **`📈 美股交易`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `🇺🇸 美国`, `☁️ Cloudflare` | `HK-HY2` |
| **8** | **`🪙 币圈交易`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `🇺🇸 美国`, `☁️ Cloudflare` | `HK-HY2` |
| **9** | **`🎯 Polymarket`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `🇺🇸 美国`, `☁️ Cloudflare` | `HK-HY2` |
| **10** | **`🎬 影音`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `☁️ Cloudflare`, `🇺🇸 美国` | `HK-HY2` (台湾解锁) |
| **11** | **`🐙 GitHub`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `☁️ Cloudflare` | `HK-HY2` |
| **12** | **`🧪 测速`** | `select` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `🇺🇸 美国`, `☁️ Cloudflare` | `HK-HY2` |
| **13** | **`☁️ Cloudflare`** | `url-test` | 筛选后的绿灯 (<=200ms) CF 节点 | 自动最快 |
| **14** | **`🇭🇰 香港`** | `fallback` | `HK-HY2`, `HK-Reality`, `HK-AnyTLS` | `HK-HY2` |
| **15** | **`🇺🇸 美国`** | `url-test` | `HK-HY2-住宅`, `HK-Reality-住宅`, `HK-AnyTLS-住宅`, `Cloudflare优选-美国住宅` | **`HK-HY2-住宅`** |
| **16** | **`🌍 全球`** | `select` | `DIRECT`, `HK-HY2`, `HK-Reality`, `HK-AnyTLS`, `☁️ Cloudflare`, `🇺🇸 美国` | `DIRECT` |

---

## 修改与发布 SOP

```bash
# 1. 重新生成并校验最新 YAML
node generate_new_yaml.js; node validate_new_yaml.js

# 2. 推送至路由器并热切换
node deploy_router.js

# 3. 验证 OpenClash 节点连通延迟
node verify_delays.js
```
