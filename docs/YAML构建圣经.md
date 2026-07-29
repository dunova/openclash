# OpenClash 终极 YAML 构建指南

更新时间：2026-07-29 | 基于 v5 实战经验

> 所有 AI 或人类在修改 YAML 前**必须**通读本文。每一条都是血泪教训。

---

## 一、全局设置（必须项）

```yaml
port: 7890
socks-port: 7891
allow-lan: true
bind-address: '*'
mode: rule
log-level: warning
ipv6: false
geodata-mode: true              # ⚠️ 必须！使用 .dat 格式 geosite/geoip
global-client-fingerprint: chrome  # ⚠️ 必须！统一 TLS 指纹
geodata-loader: standard        # 明确 GEO 数据加载方式
unified-delay: true
tcp-concurrent: true
find-process-mode: 'off'        # 路由器无进程检测
keep-alive-interval: 15
keep-alive-idle: 180            # 不要超过 300，路由器内存有限
```

### 🔴 致命教训：`geodata-mode: true`
**没有这个设置，所有 `GEOSITE,cn`、`GEOIP,CN` 等规则都不生效。国内外分流形同虚设。** 因为配置使用 `.dat` 格式的 geoip/geosite 文件，但 Mihomo 默认使用 mmdb 格式。

---

## 二、DNS 架构

```yaml
dns:
  enable: true
  enhanced-mode: fake-ip
  respect-rules: true           # 核心：DNS 查询跟随路由规则
  cache-algorithm: arc
  use-hosts: true
  use-system-hosts: true
  listen: 0.0.0.0:7874
  ipv6: false
  fake-ip-range: 198.18.0.1/16

  # 引导 DNS（纯 IP，无需递归，用于启动时解析 DoH 服务器）
  default-nameserver:
    - 223.5.5.5
    - 223.6.6.6

  # 代理域名 DNS（走代理隧道，防污染）
  nameserver:
    - https://8.8.8.8/dns-query
    - https://1.1.1.1/dns-query

  # 直连域名 DNS（国内 DoH，CDN 就近命中）
  direct-nameserver:
    - https://223.5.5.5/dns-query
    - https://223.6.6.6/dns-query

  # 代理服务器自身域名解析（必须直连，避免循环依赖）
  proxy-server-nameserver:
    - https://223.5.5.5/dns-query
    - https://223.6.6.6/dns-query
```

### 🔴 致命教训：不要给 DNS 服务器 IP 添加 DIRECT 规则
```yaml
# ❌ 错误！这会导致 DoH 流量直连，ISP 可劫持/阻断
- IP-CIDR,1.1.1.1/32,DIRECT,no-resolve
- IP-CIDR,8.8.8.8/32,DIRECT,no-resolve
```
`respect-rules: true` 模式下，`nameserver` 的 DoH 流量应走代理以获得干净 DNS。`proxy-server-nameserver` 已处理代理服务器自身域名解析，不存在循环依赖。

### fake-ip-filter 必须包含的域名

```yaml
  fake-ip-filter:
    - '*.lan'
    - '*.local'
    - '*.arpa'
    - time.*.com
    - time.*.apple.com
    - ntp.*.com
    - +.pool.ntp.org
    - +.localhost
    - +.local
    # Steam（必须返回真实 IP 才能正确连接 CDN）
    - +.cm.steampowered.com
    - +.steamserver.net
    - +.steamcontent.com
    - +.steamusercontent.com
    - +.valvesoftware.com
    # 交易软件
    - +.metaquotes.net
    - +.mql5.com
    - +.metatrader5.com
    - +.exness.com
    - +.exness.link
    # 国内
    - +.linuxdo.org
    - geosite:cn
```

---

## 三、Sniffer 配置

```yaml
sniffer:
  enable: true
  force-dns-mapping: true       # ⚠️ 必须！fake-ip 模式需要正确映射
  override-destination: true    # 全局设置一次即可
  sniff:
    QUIC:
      ports: [443]
    TLS:
      ports: [443, 8443]
    HTTP:
      ports: [80, 8080-8880]
      # ❌ 不要在这里重复 override-destination
  force-domain:
    - +.netflix.com
    - +.nflxvideo.net
    - +.amazonaws.com
    - +.media.dssott.com
  skip-domain:
    - Mijia Cloud
    - dlg.io.mi.com
    - +.oray.com
    - +.sunlogin.net
    - +.push.apple.com
    # ⚠️ Steam CDN 必须跳过 sniffer，防止目标地址被重写
    - +.cm.steampowered.com
    - +.steamserver.net
    - +.steamcontent.com
  parse-pure-ip: true
```

---

## 四、QUIC (UDP/443) 阻断策略

### 原理
阻断 QUIC 强制浏览器/应用回退到 TCP，TCP 更容易被代理稳定转发。但必须为需要 QUIC 的服务添加白名单。

### 🔴 致命教训：QUIC REJECT 白名单必须覆盖所有 CDN 域名

```yaml
rules:
  # 中国 QUIC 放行
  - AND,((NETWORK,UDP),(DST-PORT,443),(GEOIP,CN,no-resolve)),DIRECT

  # Steam QUIC 白名单 —— 包括 Akamai CDN！
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,steampowered.com)),🎮 Steam商店
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,steamcontent.com)),🎮 Steam下载
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,steamserver.net)),🎮 Steam下载
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,valvesoftware.com)),🎮 Steam下载
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,steamcommunity.com)),🎮 Steam商店
  # ⚠️ 下面 3 条是 Akamai CDN 域名！不在 steampowered.com 下！
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN,steamcloud-a.akamaihd.net)),DIRECT
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN,steamcdn-a.akamaihd.net)),DIRECT
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN,steambroadcast.akamaized.net)),DIRECT

  # YouTube QUIC 白名单
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,youtube.com)),🔴 YouTube
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,googlevideo.com)),🔴 YouTube
  - AND,((NETWORK,UDP),(DST-PORT,443),(DOMAIN-SUFFIX,googleapis.com)),🔎 Google

  # 全局 QUIC 阻断（此规则必须在所有白名单之后）
  - AND,((NETWORK,UDP),(DST-PORT,443)),REJECT
```

**教训**：Steam 使用 Akamai CDN（`akamaihd.net`、`akamaized.net`），域名后缀和 Steam 自有域名完全不同。如果只给 `steampowered.com` 等加白名单，Akamai CDN 的 QUIC 仍然会被 REJECT，导致下载断流和云存档同步失败。

---

## 五、Steam 专项规则（血泪总结）

### 🔴 教训 1：云存档 CDN 必须硬编码 DIRECT
```yaml
# ⚠️ 绝对不能走代理组！必须硬编码 DIRECT
- DOMAIN,steamcloud-a.akamaihd.net,DIRECT
- DOMAIN,steamcdn-a.akamaihd.net,DIRECT
- DOMAIN,steambroadcast.akamaized.net,DIRECT
```
**原因**：Steam 云存档同步需要 API 和数据传输的 IP 一致。如果 API 走代理（显示 HK IP）但数据走直连（显示 CN IP），Steam 服务器会因为 IP 不一致拒绝同步。

### 🔴 教训 2：Steam 商店不要用 fallback 类型
```yaml
# ❌ 错误！fallback 会自动切换，导致连接反复跳跃
- name: 🎮 Steam商店
  type: fallback
  url: https://store.steampowered.com/api/featured/  # 返回巨大 JSON，不适合健康检查

# ✅ 正确！用 select，需要时手动切换
- name: 🎮 Steam商店
  type: select
  proxies:
    - DIRECT
    - 🇭🇰 香港
    - ☁️ Cloudflare
```

### 🔴 教训 3：不要用重量级 URL 做健康检查
`store.steampowered.com/api/featured/` 返回几百 KB 的 JSON。正确做法是用 `generate_204` 端点：
```yaml
url: https://cp.cloudflare.com/generate_204
expected-status: '204'
```

### Steam 完整域名清单
```yaml
# 下载/CDN（默认 DIRECT）
- DOMAIN,steamcloud-a.akamaihd.net,DIRECT      # 云存档
- DOMAIN,steamcdn-a.akamaihd.net,DIRECT         # 游戏下载
- DOMAIN,steambroadcast.akamaized.net,DIRECT    # 直播
- DOMAIN-SUFFIX,cm.steampowered.com,🎮 Steam下载   # Connection Manager
- DOMAIN-SUFFIX,steamserver.net,🎮 Steam下载
- DOMAIN-SUFFIX,steamcontent.com,🎮 Steam下载
- DOMAIN-SUFFIX,steamusercontent.com,🎮 Steam下载
- DOMAIN-SUFFIX,valvesoftware.com,🎮 Steam下载
- DOMAIN-SUFFIX,steamchina.com,🎮 Steam下载
- DOMAIN-KEYWORD,steamcontent,🎮 Steam下载
- DOMAIN-KEYWORD,steamcdn,🎮 Steam下载

# 商店/社区（可选代理）
- DOMAIN-SUFFIX,steampowered.com,🎮 Steam商店
- DOMAIN-SUFFIX,steamcommunity.com,🎮 Steam商店
- DOMAIN-SUFFIX,steamstatic.com,🎮 Steam商店
- DOMAIN-SUFFIX,steam-chat.com,🎮 Steam商店
- DOMAIN-SUFFIX,steamgames.com,🎮 Steam商店
- DOMAIN-SUFFIX,steamstat.us,🎮 Steam商店

# Valve 服务器 IP 段
- IP-CIDR,45.121.184.0/24         # 亚太
- IP-CIDR,103.10.124.0/23
- IP-CIDR,103.28.54.0/24
- IP-CIDR,146.66.152.0/24         # 欧洲
- IP-CIDR,146.66.155.0/24
- IP-CIDR,155.133.224.0/22        # 全球
- IP-CIDR,155.133.228.0/23
- IP-CIDR,155.133.230.0/24
- IP-CIDR,155.133.232.0/23
- IP-CIDR,155.133.234.0/24
- IP-CIDR,155.133.236.0/22
- IP-CIDR,155.133.240.0/23
- IP-CIDR,155.133.244.0/24
- IP-CIDR,155.133.246.0/24
- IP-CIDR,155.133.248.0/22
- IP-CIDR,155.133.252.0/24
- IP-CIDR,155.133.254.0/23
- IP-CIDR,162.254.192.0/21        # 北美
- IP-CIDR,185.25.182.0/23
- IP-CIDR,192.69.96.0/22
- IP-CIDR,205.196.6.0/24
- IP-CIDR,208.64.200.0/22
- IP-CIDR,208.78.164.0/22
```

---

## 六、代理组设计原则

### 必须有 DIRECT 选项的组
- `⚡ 极速`（Apple/Microsoft 走直连更快）
- `🧪 测速`（测真实宽带需要直连）
- `🎮 Steam商店` / `🎮 Steam下载`

### 健康检查 URL 标准
```yaml
# ✅ 正确：轻量 204 响应
url: https://cp.cloudflare.com/generate_204
expected-status: '204'

# ❌ 错误：返回大量数据的 API
url: https://store.steampowered.com/api/featured/
url: https://api.ipify.org  # 返回 body，延迟不准
```

### 组类型选择
| 类型 | 适用场景 | 风险 |
|------|---------|------|
| `select` | 用户手动选择，最稳定 | 节点挂了需手动切 |
| `fallback` | 自动故障切换 | **只用 204 URL**，否则反复跳跃 |
| `url-test` | 自动选最快节点 | 需设 `tolerance` 防频繁切换 |

---

## 七、DOMAIN-KEYWORD 规则安全准则

### 🔴 绝对禁止的 KEYWORD
- 3 字符以下：`htx`, `okx` 等（误杀面太广）
- 通用英文词：`grok`, `kiro`, `xai` 等
- 无差别前缀：`byapi`, `byapps`

### ✅ 安全的 KEYWORD（≥5字符且足够独特）
`binance`, `bybit`, `huobi`, `kucoin`, `bitget`, `metamask`, `youtube`, `twitter`, `telegram`, `netflix`, `steamcontent`, `steamcdn`

### 原则
如果已有 `DOMAIN-SUFFIX` 覆盖主域名，就不需要 `DOMAIN-KEYWORD`。KEYWORD 只用于该服务使用大量不可预测子域名的场景。

---

## 八、规则排序优先级

```
1. 私有地址（127.0.0.0/8, 192.168.0.0/16 等）— 最高优先级
2. Steam CDN（下载/云存档，硬编码 DIRECT）
3. Steam 商店/社区
4. YouTube / 流媒体
5. QUIC 白名单 + REJECT
6. 即时通讯（WeChat DIRECT, Telegram 代理）
7. 国内 AI（DeepSeek/Kimi 等 DIRECT）
8. 国外 AI（OpenAI/Claude 等代理）
9. 金融交易（美股/币圈）
10. Google / Twitter / GitHub
11. 流媒体（Netflix/Disney+/Spotify）
12. GEOSITE 兜底（google, github, apple, microsoft, cn）
13. GEOIP,CN → DIRECT
14. MATCH → 全球兜底
```

---

## 九、TUN 配置（OpenWrt 路由器）

```yaml
tun:
  enable: true
  stack: mixed
  device: utun
  dns-hijack:
    - any:53
  endpoint-independent-nat: true
  auto-route: true
  auto-detect-interface: true
  auto-redirect: true
  strict-route: false
  disable-icmp-forwarding: false
```

---

## 十、文件结构（当前仓库）

```
openclash/
├── 0728_香港单节点精简_v5.yaml   # 🟢 当前活跃配置
├── deploy_router.js              # 一键推送到路由器
├── hk_vps_credentials.json       # VPS 凭证（.gitignore）
├── valid_cf_nodes.json           # CF 优选节点列表
├── setup_vps.js                  # VPS 从零安装 sing-box
├── advanced_optimize_vps.js      # VPS BBR/Socket Buffer 调优
├── peak_stability_vps.js         # VPS Swap/峰值稳定性
├── update_strict_dns.js          # VPS 流媒体 DNS 解锁
├── verify_delays.js              # 节点延迟测试
├── check_router_log.js           # 路由器日志查看
├── check_status.js               # VPS sing-box 状态检查
├── diag_router.js                # 路由器诊断
├── vps_status_check.js           # VPS 全面健康检查
├── vps_diag2.js                  # VPS 内核诊断
├── debug_acme.js / test_acme.js  # SSL 证书调试
├── filter_cf_nodes.js            # CF 节点测速筛选
├── scripts/
│   └── validate_openclash_rules.rb  # YAML 规则校验器
├── docs/                         # 文档目录
├── router_backups/               # 路由器灾备备份
└── benchmarks/                   # CF 节点测速历史数据
```
