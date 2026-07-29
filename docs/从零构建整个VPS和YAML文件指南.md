# 从零构建整个 VPS 和 YAML 文件指南

---

## ⚠️ 阅读须知：本指南是写给 AI 的

**你不需要自己读懂每一行。**

把本文档完整复制给 AI（Claude、ChatGPT、Gemini 均可），然后告诉 AI：

> "请按照这份指南，帮我从零搭建整套代理基础设施，一步一步带我操作。"

AI 会主动问你需要提供的信息，你只需要回答就行。

---

## AI 会问你哪些问题？

在开始之前，AI 会向你确认以下内容。你可以提前准备好：

### 必须提供给 AI 的

| AI 会问你 | 你需要准备的 |
|-----------|-------------|
| GCP 登录权限 | 告诉 AI 你的 GCP 项目 ID，或者直接在终端里登录好 `gcloud` |
| 服务器要搭建哪些地区 | 美国 / 台湾 / 香港，或只选其中几个 |
| 住宅代理账号 | Webshare 的用户名 + 密码（或其他服务商的凭据） |
| 是否有域名 | 有 → 告诉 AI 你的域名；没有 → 告诉 AI 走"无域名方案" |
| 是否用 Cloudflare | 用 → AI 会帮你配 DNS 和 Worker；不用 → 告诉 AI 走"无 Cloudflare 方案" |
| 客户端类型 | 路由器（OpenClash）/ 桌面客户端（Clash Verge Rev 等）|

### 不需要给 AI 的

- 服务器密码（AI 通过 `gcloud` 命令 SSH，不需要密码）
- 信用卡信息（GCP 注册需要，但只在浏览器里操作，不告诉 AI）

---

## 方案选择

本指南提供三条路径，根据你的情况选一条：

| 方案 | 需要域名？ | 需要 Cloudflare？ | 复杂度 | 功能完整度 |
|------|-----------|-------------------|--------|-----------|
| **A：完整方案** | ✅ 需要 | ✅ 需要 | 高 | 最完整（Reality + AnyTLS + CF优选 + 住宅链） |
| **B：无 Cloudflare 方案** | ✅ 需要 | ❌ 不需要 | 中 | Reality + AnyTLS + 住宅链 |
| **C：无域名方案** | ❌ 不需要 | ❌ 不需要 | 低 | 仅 Reality + 住宅链（最精简） |

> **推荐**：如果只是个人使用，**方案 C（无域名）** 足够用，Reality 不需要域名和证书，直接用 IP 就能跑。如果还想要 AnyTLS 备用协议，则需要域名（方案 B）。CF 优选节点主要用于看视频（YouTube 等），如果不需要，方案 B 即可。

---

## 第一部分：你需要准备什么

### 1.1 所有方案都需要

| 需要 | 说明 |
|------|------|
| Google 账号（1-2 个） | 用于注册和管理 GCP 项目。建议两个账号，分别管理不同地区服务器 |
| GCP 项目 | 激活 $300 免费额度后创建（见 1.2） |
| 本地安装 gcloud CLI | AI 通过命令行帮你管理服务器，必须先装好 |

### 1.2 GCP 免费额度激活（新账号必看）

1. 访问 [https://cloud.google.com/free](https://cloud.google.com/free)
2. 用 Google 账号登录，点击"开始免费使用"
3. 填入信用卡（用于验证身份，**新账号 90 天内不会扣款**）
4. 激活后获得 **$300 免费额度 / 90 天**
5. 进入 [GCP Console](https://console.cloud.google.com)，创建一个"项目"（Project）
6. 记录下项目 ID：`<YOUR_GCP_PROJECT_ID>`

> **关于永久免费**：美国区域的 `e2-micro` 实例**永久免费**（超出 $300 额度后仍不收费），只收流量费。台湾、香港节点约每台 $5-7/月。

### 1.3 本地安装 gcloud CLI

```bash
# Mac 安装
curl https://sdk.cloud.google.com | bash
exec -l $SHELL
gcloud init

# 验证
gcloud --version
```

### 1.4 住宅代理（构建美国住宅 IP 链必须）

推荐服务商：**Webshare**

🔗 注册链接（含优惠）：https://www.webshare.io/?referral_code=gpowszvs52bx

注册后，在控制台找到你的代理凭据：
- 服务器地址：`<RESIDENTIAL_PROXY_HOST>`
- 端口：`<RESIDENTIAL_PROXY_PORT>`
- 用户名：`<RESIDENTIAL_PROXY_USERNAME>`
- 密码：`<RESIDENTIAL_PROXY_PASSWORD>`

---

## 第二部分：GCP 服务器搭建

### 2.1 架构规划

本套方案搭建最多 3 个 GCP 节点（按需选择）：

| 节点代号 | GCP 区域 | 用途 |
|----------|----------|------|
| `US-SERVER` | `us-central1-a`（美国爱荷华） | 美国出口；美国住宅链入口；**永久免费** |
| `TW-SERVER` | `asia-east1-b`（台湾彰化） | 台湾出口；低延迟亚太节点；约 $5/月 |
| `HK-SERVER` | `asia-east2-c`（香港） | 香港出口；约 $5/月 |

### 2.2 创建 GCP 实例

#### 美国节点（永久免费层）

```bash
gcloud compute instances create us-server \
  --project=<YOUR_GCP_PROJECT_ID> \
  --account=<YOUR_GOOGLE_ACCOUNT@gmail.com> \
  --zone=us-central1-a \
  --machine-type=e2-micro \
  --image-family=debian-12 \
  --image-project=debian-cloud \
  --boot-disk-size=10GB \
  --boot-disk-type=pd-standard \
  --network=default \
  --tags=proxy-server \
  --network-tier=STANDARD
```

#### 台湾节点

```bash
gcloud compute instances create tw-server \
  --project=<YOUR_GCP_PROJECT_ID> \
  --account=<YOUR_GOOGLE_ACCOUNT@gmail.com> \
  --zone=asia-east1-b \
  --machine-type=e2-micro \
  --image-family=debian-12 \
  --image-project=debian-cloud \
  --boot-disk-size=10GB \
  --boot-disk-type=pd-standard \
  --network=default \
  --tags=proxy-server \
  --network-tier=PREMIUM
```

#### 香港节点

```bash
gcloud compute instances create hk-server \
  --project=<YOUR_GCP_PROJECT_ID_2> \
  --account=<YOUR_SECOND_GOOGLE_ACCOUNT@gmail.com> \
  --zone=asia-east2-c \
  --machine-type=e2-micro \
  --image-family=debian-12 \
  --image-project=debian-cloud \
  --boot-disk-size=10GB \
  --boot-disk-type=pd-standard \
  --network=default \
  --tags=proxy-server \
  --network-tier=PREMIUM
```

> **为什么用两个项目？** 用独立 GCP 项目隔离香港节点，方便独立管理，避免配额互相影响。

### 2.3 获取实例外部 IP

```bash
gcloud compute instances list \
  --project=<YOUR_GCP_PROJECT_ID> \
  --format="table(name,zone,EXTERNAL_IP)"
```

记录下：
- `US-SERVER` 外部 IP：`<US_SERVER_IP>`
- `TW-SERVER` 外部 IP：`<TW_SERVER_IP>`
- `HK-SERVER` 外部 IP：`<HK_SERVER_IP>`

### 2.4 配置防火墙规则

```bash
# TCP 443（Reality 主协议）
gcloud compute firewall-rules create allow-proxy-443 \
  --project=<YOUR_GCP_PROJECT_ID> \
  --network=default \
  --direction=INGRESS \
  --priority=1000 \
  --action=ALLOW \
  --rules=tcp:443 \
  --source-ranges=0.0.0.0/0 \
  --target-tags=proxy-server

# TCP 8443（AnyTLS 备用协议，无域名方案可跳过）
gcloud compute firewall-rules create allow-proxy-8443 \
  --project=<YOUR_GCP_PROJECT_ID> \
  --network=default \
  --direction=INGRESS \
  --priority=1000 \
  --action=ALLOW \
  --rules=tcp:8443 \
  --source-ranges=0.0.0.0/0 \
  --target-tags=proxy-server
```

> 香港节点在第二个项目里，需要把 `--project` 换成第二个项目 ID 再执行一遍。

> **不要开放 UDP 4443**（Hysteria2 端口），GCP 上 HY2 容易触发滥用检测，见第十部分。

---

## 第三部分：DNS 配置

### 方案 A / B（有域名）：Cloudflare DNS

#### 3.1 添加域名到 Cloudflare

1. 登录 [https://dash.cloudflare.com](https://dash.cloudflare.com)
2. "Add a Site" → 输入你的域名 → 选 Free 套餐
3. 按提示修改域名注册商的 NS 指向 Cloudflare
4. 等待生效（5-30 分钟）

#### 3.2 创建 A 记录（必须灰云）

进入 Cloudflare DNS 管理页，添加：

| 记录名 | 类型 | 内容 | 代理状态 |
|--------|------|------|----------|
| `us.YOUR_DOMAIN.xyz` | A | `<US_SERVER_IP>` | ⬜ **灰云（DNS only）** |
| `tw.YOUR_DOMAIN.xyz` | A | `<TW_SERVER_IP>` | ⬜ **灰云（DNS only）** |
| `hk.YOUR_DOMAIN.xyz` | A | `<HK_SERVER_IP>` | ⬜ **灰云（DNS only）** |

> **⚠️ 关键**：Reality 和 AnyTLS 节点的 DNS 记录**绝对不能开橙云**。开橙云会导致 TLS 握手失败，节点直接不可用。

#### 3.3 验证 DNS

```bash
dig us.<YOUR_DOMAIN.xyz> +short
# 应直接返回 GCP 实例 IP，不是 Cloudflare 的 IP
```

---

### 方案 C（无域名）：直接用 IP

Reality 协议**不需要域名和证书**，直接用服务器 IP 作为 `server` 字段即可。

AnyTLS 需要域名（因为要签发真实 TLS 证书），所以无域名方案不包含 AnyTLS。

无域名时 YAML 节点配置示例：

```yaml
- name: US-Reality
  type: vless
  server: <US_SERVER_IP>   # ← 直接填 IP，不用域名
  port: 443
  # 其余字段不变...
```

**无域名方案的限制**：
- 无法使用 AnyTLS 备用协议
- 无法部署 Cloudflare Worker 和 CF 优选节点
- IP 被封后需要手动更新 YAML 中的 server 字段

---

## 第四部分：服务端 sing-box 安装与配置

### 4.1 SSH 登录到服务器

```bash
# 登录美国服务器
gcloud compute ssh us-server \
  --zone=us-central1-a \
  --project=<YOUR_GCP_PROJECT_ID> \
  --account=<YOUR_GOOGLE_ACCOUNT@gmail.com>

# 登录台湾服务器
gcloud compute ssh tw-server \
  --zone=asia-east1-b \
  --project=<YOUR_GCP_PROJECT_ID> \
  --account=<YOUR_GOOGLE_ACCOUNT@gmail.com>

# 登录香港服务器
gcloud compute ssh hk-server \
  --zone=asia-east2-c \
  --project=<YOUR_GCP_PROJECT_ID_2> \
  --account=<YOUR_SECOND_GOOGLE_ACCOUNT@gmail.com>
```

### 4.2 安装 sing-box（每台服务器都要执行）

```bash
sudo apt update && sudo apt install -y curl wget

# 官方安装脚本（推荐）
bash <(curl -fsSL https://sing-box.app/deb-install.sh)

# 验证安装
sing-box version
```

### 4.3 生成密钥材料（每台独立生成，不要复用）

**在服务器上执行**，把结果记到本地安全的地方（密码管理器）：

```bash
# Reality 密钥对（公钥给客户端YAML，私钥留在服务器）
sing-box generate reality-keypair

# 用户 UUID（用于 VLESS 认证）
sing-box generate uuid

# Reality short-id（8字节随机hex）
openssl rand -hex 8

# AnyTLS 密码（24字节随机hex，无域名方案可跳过）
openssl rand -hex 24
```

**记录格式**（每台服务器独立填写）：

```
US-SERVER:
  UUID:              <US_UUID>
  Reality 私钥:     <US_REALITY_PRIVATE_KEY>
  Reality 公钥:     <US_REALITY_PUBLIC_KEY>
  Reality ShortID:  <US_SHORT_ID>
  AnyTLS 密码:      <US_ANYTLS_PASSWORD>（无域名方案留空）
  迷惑域名:         addons.mozilla.org

TW-SERVER:
  UUID:              <TW_UUID>
  Reality 私钥:     <TW_REALITY_PRIVATE_KEY>
  Reality 公钥:     <TW_REALITY_PUBLIC_KEY>
  Reality ShortID:  <TW_SHORT_ID>
  迷惑域名:         itunes.apple.com

HK-SERVER:
  UUID:              <HK_UUID>
  Reality 私钥:     <HK_REALITY_PRIVATE_KEY>
  Reality 公钥:     <HK_REALITY_PUBLIC_KEY>
  Reality ShortID:  <HK_SHORT_ID>
  AnyTLS 密码:      <HK_ANYTLS_PASSWORD>（无域名方案留空）
  迷惑域名:         itunes.apple.com
```

> **迷惑域名选择原则**：选择全球知名、本身就在 443 端口提供真实 TLS 服务的大网站。`addons.mozilla.org` 和 `itunes.apple.com` 都是经过验证的稳定选择。Reality 会借用这个域名的 TLS 证书特征来伪装流量，实际上流量并不会经过这些网站。

### 4.4 签发 TLS 证书（仅方案 A/B，无域名跳过）

```bash
# 安装 acme.sh
curl https://get.acme.sh | sh -s email=<YOUR_EMAIL>
source ~/.bashrc

# 使用 Cloudflare DNS API 签发（不需要开放 80 端口）
export CF_Token="<YOUR_CLOUDFLARE_API_TOKEN>"
export CF_Zone_ID="<YOUR_CLOUDFLARE_ZONE_ID>"

~/.acme.sh/acme.sh --issue \
  --dns dns_cf \
  -d us.<YOUR_DOMAIN.xyz> \
  --keylength ec-256

# 安装证书
sudo mkdir -p /etc/sing-box/cert
~/.acme.sh/acme.sh --install-cert \
  -d us.<YOUR_DOMAIN.xyz> --ecc \
  --fullchain-file /etc/sing-box/cert/us-fullchain.crt \
  --key-file /etc/sing-box/cert/us.key \
  --reloadcmd "systemctl reload sing-box"
```

> **如何获取 Cloudflare API Token**：Cloudflare 仪表板 → "我的个人资料" → "API 令牌" → "创建令牌" → 选"编辑区域 DNS"模板 → 指定你的域名区域。

### 4.5 服务端配置文件

**方案 C（无域名）—— 最简配置，仅 Reality**

在服务器上创建 `/etc/sing-box/config.json`：

```json
{
  "log": {
    "level": "info",
    "timestamp": true
  },
  "inbounds": [
    {
      "type": "vless",
      "tag": "reality-in",
      "listen": "::",
      "listen_port": 443,
      "users": [
        {
          "uuid": "<US_UUID>",
          "flow": "xtls-rprx-vision"
        }
      ],
      "tls": {
        "enabled": true,
        "server_name": "addons.mozilla.org",
        "reality": {
          "enabled": true,
          "handshake": {
            "server": "addons.mozilla.org",
            "server_port": 443
          },
          "private_key": "<US_REALITY_PRIVATE_KEY>",
          "short_id": ["<US_SHORT_ID>"]
        }
      }
    }
  ],
  "outbounds": [
    { "type": "direct", "tag": "direct" }
  ]
}
```

**方案 A/B（有域名）—— Reality + AnyTLS 双协议**

```json
{
  "log": {
    "level": "info",
    "timestamp": true
  },
  "inbounds": [
    {
      "type": "vless",
      "tag": "reality-in",
      "listen": "::",
      "listen_port": 443,
      "users": [
        {
          "uuid": "<US_UUID>",
          "flow": "xtls-rprx-vision"
        }
      ],
      "tls": {
        "enabled": true,
        "server_name": "addons.mozilla.org",
        "reality": {
          "enabled": true,
          "handshake": {
            "server": "addons.mozilla.org",
            "server_port": 443
          },
          "private_key": "<US_REALITY_PRIVATE_KEY>",
          "short_id": ["<US_SHORT_ID>"]
        }
      }
    },
    {
      "type": "anytls",
      "tag": "anytls-in",
      "listen": "::",
      "listen_port": 8443,
      "users": [
        {
          "password": "<US_ANYTLS_PASSWORD>"
        }
      ],
      "tls": {
        "enabled": true,
        "server_name": "us.<YOUR_DOMAIN.xyz>",
        "certificate_path": "/etc/sing-box/cert/us-fullchain.crt",
        "key_path": "/etc/sing-box/cert/us.key",
        "alpn": ["h2", "http/1.1"]
      }
    }
  ],
  "outbounds": [
    { "type": "direct", "tag": "direct" }
  ]
}
```

台湾和香港服务器：结构完全相同，替换对应的 UUID、私钥、ShortID、迷惑域名即可。

### 4.6 启动 sing-box

```bash
# 验证配置语法（必须先验证）
sudo sing-box check -c /etc/sing-box/config.json

# 创建 systemd 服务（如果安装脚本未自动创建）
sudo tee /etc/systemd/system/sing-box.service > /dev/null <<'EOF'
[Unit]
Description=sing-box service
After=network.target

[Service]
User=root
WorkingDirectory=/etc/sing-box
ExecStart=/usr/local/bin/sing-box run -c /etc/sing-box/config.json
Restart=on-failure
RestartSec=10s
LimitNOFILE=infinity

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable sing-box
sudo systemctl start sing-box

# 确认状态
sudo systemctl status sing-box --no-pager
sudo ss -tulpen | grep -E ':(443|8443)'
```

---

## 第五部分：美国住宅 IP 链

### 5.1 为什么需要住宅链

GCP IP 是数据中心 IP，美股券商、Google 等平台会识别并限制。住宅链让流量路径变为：

```
本地 → GCP节点（加密）→ 美国住宅代理 → 目标网站
```

目标网站看到的是真实美国住宅 IP。

### 5.2 购买住宅代理

推荐服务商：**Webshare**

🔗 https://www.webshare.io/?referral_code=gpowszvs52bx

注册后在控制台获取你的代理凭据（Host、Port、Username、Password）。

### 5.3 YAML 中的串联写法（dialer-proxy）

```yaml
# 第一层：GCP 节点（已在 proxies 中定义）
- name: US-Reality
  type: vless
  # ... Reality 配置 ...

# 第二层：住宅代理，通过 dialer-proxy 串联
- name: US-Reality-住宅
  type: http
  server: <RESIDENTIAL_PROXY_HOST>
  port: <RESIDENTIAL_PROXY_PORT>
  username: <RESIDENTIAL_PROXY_USERNAME>
  password: <RESIDENTIAL_PROXY_PASSWORD>
  dialer-proxy: US-Reality   # ← 指定上层节点
```

**流量路径**：本地 → US-Reality（加密） → GCP美国节点 → Webshare住宅代理 → 目标网站

---

## 第六部分：Cloudflare 优选节点（仅方案 A，可选）

### 6.1 用途

用于访问 YouTube、Netflix 等视频服务，找延迟最低的 Cloudflare 边缘 IP。如果不需要看视频，可以跳过本部分。

### 6.2 部署 EdgeTunnel Worker

项目：[https://github.com/cmliu/edgetunnel](https://github.com/cmliu/edgetunnel)

1. Cloudflare 仪表板 → "Workers & Pages" → "创建 Worker"
2. 把 `_worker.js` 内容粘贴进去
3. 修改脚本开头的变量：

```javascript
let userID = '<NEW_UUID_FOR_CF>';   // 新生成一个 UUID，不要和 GCP 节点用同一个
```

4. 部署后绑定自定义域名（例如 `et.<YOUR_DOMAIN.xyz>`）

### 6.3 获取订阅链接

```
https://et.<YOUR_DOMAIN.xyz>/<YOUR_CF_UUID>/sub?target=clash
```

这就是 OpenClash 的 proxy-provider 订阅 URL。

### 6.4 CF 优选（可选）

访问 `https://et.<YOUR_DOMAIN.xyz>/admin`，运行优选，只保留延迟最低的 1-2 个节点。

---

## 第七部分：构建 YAML 配置文件

### 7.1 整体结构

```
YAML 文件
├── 全局配置（端口、模式）
├── sniffer（协议嗅探）
├── dns（fake-ip 模式）
├── proxies（节点列表）
│   ├── Reality 节点（每台服务器一个）
│   ├── AnyTLS 节点（有域名时）
│   ├── 住宅链节点（GCP节点 × 住宅代理组合）
│   └── ET2-* 节点（当前方案：从 EdgeTunnel2.0 Clash 订阅导入）
├── proxy-providers（当前不使用 CF优选订阅）
├── proxy-groups（策略组）
│   ├── 国家组（香港/台湾/美国）← 自动故障转移
│   └── 业务组（极速/智能/Google等）← 手动选择
└── rules（分流规则）
    ├── UDP控制 → 直连/拒绝
    ├── 进程名 → 交易组
    ├── 国内域名/IP → 直连
    ├── 业务域名 → 对应业务组
    └── 兜底 → 全球组
```

### 7.2 完整 YAML 模板

将以下内容保存为 `my-config.yaml`，替换所有 `<>` 占位符：

```yaml
---
# ============================================================
# 全局配置
# ============================================================
port: 7890
socks-port: 7891
redir-port: 7892
tproxy-port: 7895
mixed-port: 7893
allow-lan: true
bind-address: "*"
mode: rule
log-level: info
ipv6: false

profile:
  store-selected: true
  store-fake-ip: true

unified-delay: true
tcp-concurrent: true

external-controller: 0.0.0.0:9090
secret: '<YOUR_API_SECRET>'   # 自定义一个密码

external-ui: "/usr/share/openclash/ui"
external-ui-name: metacubexd
external-ui-url: https://codeload.github.com/MetaCubeX/metacubexd/zip/refs/heads/gh-pages

keep-alive-interval: 15
keep-alive-idle: 600

geox-url:
  mmdb: https://testingcf.jsdelivr.net/gh/alecthw/mmdb_china_ip_list@release/lite/Country.mmdb
  geoip: https://testingcf.jsdelivr.net/gh/Loyalsoldier/v2ray-rules-dat@release/geoip.dat
  geosite: https://testingcf.jsdelivr.net/gh/Loyalsoldier/v2ray-rules-dat@release/geosite.dat
  asn: https://fastly.jsdelivr.net/gh/xishang0128/geoip@release/GeoLite2-ASN.mmdb

# 路由器透明代理用；桌面客户端可删除此段
tun:
  enable: true
  stack: mixed
  device: utun
  dns-hijack:
    - 127.0.0.1:53
  endpoint-independent-nat: true
  auto-route: false
  auto-detect-interface: false

ntp:
  enable: true
  server: time.apple.com
  port: 123
  interval: 30
  write-to-system: true

# ============================================================
# 协议嗅探
# ============================================================
sniffer:
  enable: true
  override-destination: true
  sniff:
    QUIC:
      ports: [443]
    TLS:
      ports: [443, 8443]
    HTTP:
      ports: [80, 8080-8880]
      override-destination: true
  skip-domain:
    - Mijia Cloud
    - "+.oray.com"
    - "+.push.apple.com"
  parse-pure-ip: true

# ============================================================
# DNS（fake-ip 模式）
# ============================================================
dns:
  enable: true
  enhanced-mode: fake-ip
  respect-rules: true
  proxy-server-nameserver:
    - 223.5.5.5
    - 119.29.29.29
  cache-algorithm: arc
  prefer-h3: true
  use-hosts: true
  use-system-hosts: true
  listen: 0.0.0.0:7874
  ipv6: false
  default-nameserver:
    - 223.5.5.5
    - 119.29.29.29
    - 8.8.8.8
    - 1.1.1.1
  nameserver:
    - 223.5.5.5
    - 119.29.29.29
    - https://dns.alidns.com/dns-query
    - https://doh.pub/dns-query
  nameserver-policy:
    geosite:cn:
      - 223.5.5.5
      - 119.29.29.29
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    - "*.lan"
    - "*.local"
    - "*.arpa"
    - time.*.com
    - ntp.*.com
    - "+.pool.ntp.org"
    - geosite:cn

# ============================================================
# 单节点定义
# ============================================================
proxies:

  # ---------- Reality 节点（主协议）----------
  # 无域名方案：server 填 IP；有域名方案：server 填域名

  - name: US-Reality
    type: vless
    server: <US_SERVER_IP_OR_DOMAIN>   # 无域名填IP，有域名填 us.YOUR_DOMAIN.xyz
    port: 443
    uuid: <US_UUID>
    network: tcp
    tls: true
    udp: true
    flow: xtls-rprx-vision
    servername: addons.mozilla.org
    client-fingerprint: chrome
    reality-opts:
      public-key: <US_REALITY_PUBLIC_KEY>
      short-id: <US_SHORT_ID>

  - name: TW-Reality
    type: vless
    server: <TW_SERVER_IP_OR_DOMAIN>
    port: 443
    uuid: <TW_UUID>
    network: tcp
    tls: true
    udp: true
    flow: xtls-rprx-vision
    servername: itunes.apple.com
    client-fingerprint: chrome
    reality-opts:
      public-key: <TW_REALITY_PUBLIC_KEY>
      short-id: <TW_SHORT_ID>

  - name: HK-Reality
    type: vless
    server: <HK_SERVER_IP_OR_DOMAIN>
    port: 443
    uuid: <HK_UUID>
    network: tcp
    tls: true
    udp: true
    flow: xtls-rprx-vision
    servername: itunes.apple.com
    client-fingerprint: chrome
    reality-opts:
      public-key: <HK_REALITY_PUBLIC_KEY>
      short-id: <HK_SHORT_ID>

  # ---------- AnyTLS 节点（备用协议，有域名才填）----------
  # 无域名方案：删除这两段

  - name: US-AnyTLS
    type: anytls
    server: us.<YOUR_DOMAIN.xyz>
    port: 8443
    password: <US_ANYTLS_PASSWORD>
    client-fingerprint: chrome
    udp: true
    sni: us.<YOUR_DOMAIN.xyz>
    alpn: [h2, http/1.1]

  - name: HK-AnyTLS
    type: anytls
    server: hk.<YOUR_DOMAIN.xyz>
    port: 8443
    password: <HK_ANYTLS_PASSWORD>
    client-fingerprint: chrome
    udp: true
    sni: hk.<YOUR_DOMAIN.xyz>
    alpn: [h2, http/1.1]

  # ---------- 美国住宅链节点 ----------
  # 通过 dialer-proxy 串联：GCP节点 → Webshare住宅代理

  - name: US-Reality-住宅
    type: http
    server: <RESIDENTIAL_PROXY_HOST>
    port: <RESIDENTIAL_PROXY_PORT>
    username: <RESIDENTIAL_PROXY_USERNAME>
    password: <RESIDENTIAL_PROXY_PASSWORD>
    dialer-proxy: US-Reality

  - name: US-AnyTLS-住宅      # 无域名方案删除此节点
    type: http
    server: <RESIDENTIAL_PROXY_HOST>
    port: <RESIDENTIAL_PROXY_PORT>
    username: <RESIDENTIAL_PROXY_USERNAME>
    password: <RESIDENTIAL_PROXY_PASSWORD>
    dialer-proxy: US-AnyTLS

  - name: HK-Reality-住宅
    type: http
    server: <RESIDENTIAL_PROXY_HOST>
    port: <RESIDENTIAL_PROXY_PORT>
    username: <RESIDENTIAL_PROXY_USERNAME>
    password: <RESIDENTIAL_PROXY_PASSWORD>
    dialer-proxy: HK-Reality

  - name: HK-AnyTLS-住宅      # 无域名方案删除此节点
    type: http
    server: <RESIDENTIAL_PROXY_HOST>
    port: <RESIDENTIAL_PROXY_PORT>
    username: <RESIDENTIAL_PROXY_USERNAME>
    password: <RESIDENTIAL_PROXY_PASSWORD>
    dialer-proxy: HK-AnyTLS

  - name: TW-Reality-住宅
    type: http
    server: <RESIDENTIAL_PROXY_HOST>
    port: <RESIDENTIAL_PROXY_PORT>
    username: <RESIDENTIAL_PROXY_USERNAME>
    password: <RESIDENTIAL_PROXY_PASSWORD>
    dialer-proxy: TW-Reality

  # ---------- Cloudflare ET2 订阅节点 ----------
  # 从 et.<YOUR_DOMAIN.xyz> 的 Clash 订阅导入，不手写 CF-VLESS。
  # 必须保留订阅里的 chrome 指纹、/ 路径和 ECH 参数。

  - name: ET2-HK-01 <LATENCY>
    type: vless
    server: <CF_PREFERRED_IP>
    port: 443
    uuid: <YOUR_CF_UUID>
    network: ws
    tls: true
    udp: true
    servername: et.<YOUR_DOMAIN.xyz>
    client-fingerprint: chrome
    ws-opts:
      path: "/"
      headers:
        Host: et.<YOUR_DOMAIN.xyz>
    ech-opts:
      enable: true
      query-server-name: cloudflare-ech.com

# ============================================================
# Proxy Providers
# ============================================================
proxy-providers: {}

# ============================================================
# 策略组
# ============================================================
proxy-groups:

  # ---------- 业务组（手动切换）----------

  - name: "⚡ 极速"
    type: select
    proxies: ["🇭🇰 香港", "🏝 台湾", "🇺🇸 美国"]

  - name: "🤖 智能AI"
    type: select
    proxies: ["🇺🇸 美国", "🏝 台湾"]

  - name: "🔎 Google"
    type: select
    proxies: ["🏝 台湾", "🇭🇰 香港", "🇺🇸 美国"]

  - name: "📱 媒体社交"
    type: select
    proxies: ["🏝 台湾", "🇭🇰 香港", "🇺🇸 美国"]

  - name: "📈 美股交易"
    type: select
    proxies: ["🏝 台湾", "🇭🇰 香港"]

  - name: "🪙 币圈交易"
    type: select
    proxies: ["🏝 台湾", "🇺🇸 美国", "🇭🇰 香港"]

  - name: "🎬 影音"
    type: select
    # 无 Cloudflare 方案删除 "☁️ Cloudflare"
    proxies: ["☁️ Cloudflare", "🇭🇰 香港", "🏝 台湾"]

  - name: "🐙 GitHub"
    type: select
    proxies: ["🇭🇰 香港", "🏝 台湾", "🇺🇸 美国"]

  - name: "🌍 全球"
    type: select
    proxies: ["🏝 台湾", "🇭🇰 香港", "🇺🇸 美国"]

  - name: "🧪 测速"
    type: select
    proxies: ["🇺🇸 美国", "US-Reality", "🇭🇰 香港", "🏝 台湾"]

  # ---------- Cloudflare 组 ----------

  - name: "☁️ Cloudflare"
    type: url-test
    proxies: [ET2-HK-01 <LATENCY>]
    url: https://www.gstatic.com/generate_204
    interval: 120
    lazy: false
    tolerance: 0

  # ---------- 国家组（自动测速/故障转移）----------

  - name: "🇭🇰 香港"
    type: fallback
    # 无域名方案：proxies 只留 HK-Reality
    proxies: [HK-AnyTLS, HK-Reality]
    url: https://www.gstatic.com/generate_204
    interval: 120
    lazy: false
    tolerance: 150

  - name: "🏝 台湾"
    type: fallback
    proxies: [TW-Reality]
    url: https://www.gstatic.com/generate_204
    interval: 120
    lazy: false
    tolerance: 150

  - name: "🇺🇸 美国"
    type: url-test
    # 无域名方案：只保留带 Reality 的住宅链节点
    proxies:
      - US-Reality-住宅
      - US-AnyTLS-住宅
      - HK-Reality-住宅
      - HK-AnyTLS-住宅
      - TW-Reality-住宅
    url: https://www.gstatic.com/generate_204
    interval: 120
    lazy: false
    tolerance: 80

# ============================================================
# 规则
# ============================================================
rules:
  # UDP/QUIC 控制
  - AND,((NETWORK,UDP),(DST-PORT,443),(GEOIP,CN,no-resolve)),DIRECT
  - AND,((NETWORK,UDP),(DST-PORT,443)),REJECT

  # 交易软件进程
  - "PROCESS-NAME,MetaTrader 5,📈 美股交易"
  - "PROCESS-NAME,terminal.exe,📈 美股交易"
  - "PROCESS-NAME,terminal64.exe,📈 美股交易"
  - "PROCESS-NAME,NinjaTrader.exe,📈 美股交易"
  - "PROCESS-NAME,TradingView,📈 美股交易"

  # 直连：国内和局域网
  - PROCESS-NAME,WeChat,DIRECT
  - DOMAIN-SUFFIX,weixin.qq.com,DIRECT
  - DOMAIN-SUFFIX,qq.com,DIRECT
  - DOMAIN-SUFFIX,localhost,DIRECT
  - IP-CIDR,127.0.0.0/8,DIRECT
  - IP-CIDR,192.168.0.0/16,DIRECT
  - IP-CIDR,10.0.0.0/8,DIRECT
  - IP-CIDR,172.16.0.0/12,DIRECT
  - DOMAIN-SUFFIX,pool.ntp.org,DIRECT
  - DOMAIN-SUFFIX,time.apple.com,DIRECT

  # 测速
  - "DOMAIN-SUFFIX,ip.sb,🧪 测速"
  - "DOMAIN-SUFFIX,speedtest.net,🧪 测速"
  - "DOMAIN-SUFFIX,fast.com,🧪 测速"

  # AI 工具
  - "DOMAIN-SUFFIX,openai.com,🤖 智能AI"
  - "DOMAIN-SUFFIX,chatgpt.com,🤖 智能AI"
  - "DOMAIN-SUFFIX,anthropic.com,🤖 智能AI"
  - "DOMAIN-SUFFIX,claude.ai,🤖 智能AI"
  - "DOMAIN-SUFFIX,gemini.google.com,🤖 智能AI"
  - "DOMAIN-SUFFIX,generativelanguage.googleapis.com,🤖 智能AI"
  - "DOMAIN-SUFFIX,amazonaws.com,🤖 智能AI"
  - "GEOSITE,openai,🤖 智能AI"

  # Google
  - "DOMAIN-SUFFIX,google.com,🔎 Google"
  - "DOMAIN-SUFFIX,googleapis.com,🔎 Google"
  - "DOMAIN-SUFFIX,gstatic.com,🔎 Google"
  - "DOMAIN-SUFFIX,googleusercontent.com,🔎 Google"
  - "GEOSITE,google,🔎 Google"

  # 媒体社交
  - "DOMAIN-SUFFIX,twitter.com,📱 媒体社交"
  - "DOMAIN-SUFFIX,x.com,📱 媒体社交"
  - "DOMAIN-SUFFIX,t.me,📱 媒体社交"
  - "DOMAIN-SUFFIX,discord.com,📱 媒体社交"
  - "GEOSITE,telegram,📱 媒体社交"

  # 美国业务
  - "DOMAIN,gmail.com,🇺🇸 美国"

  # 美股交易
  - "DOMAIN-SUFFIX,interactivebrokers.com,📈 美股交易"
  - "DOMAIN-SUFFIX,ibkr.com,📈 美股交易"
  - "DOMAIN-SUFFIX,schwab.com,📈 美股交易"
  - "DOMAIN-SUFFIX,tradingview.com,📈 美股交易"
  - "DOMAIN-SUFFIX,tradovate.com,📈 美股交易"
  - "DOMAIN-SUFFIX,ninjatrader.com,📈 美股交易"
  - "DOMAIN-SUFFIX,metaquotes.net,📈 美股交易"
  - "DOMAIN-SUFFIX,nasdaq.com,📈 美股交易"
  - "DOMAIN-SUFFIX,cmegroup.com,📈 美股交易"

  # 币圈交易
  - "DOMAIN-KEYWORD,binance,🪙 币圈交易"
  - "DOMAIN-KEYWORD,okx,🪙 币圈交易"
  - "DOMAIN-KEYWORD,bybit,🪙 币圈交易"
  - "DOMAIN-SUFFIX,coinbase.com,🪙 币圈交易"
  - "DOMAIN-SUFFIX,coinmarketcap.com,🪙 币圈交易"
  - "DOMAIN-SUFFIX,coingecko.com,🪙 币圈交易"

  # 影音
  - "DOMAIN-SUFFIX,youtube.com,🎬 影音"
  - "DOMAIN-SUFFIX,youtu.be,🎬 影音"
  - "DOMAIN-SUFFIX,googlevideo.com,🎬 影音"
  - "DOMAIN-KEYWORD,netflix,🎬 影音"
  - "DOMAIN-SUFFIX,spotify.com,🎬 影音"
  - "GEOSITE,youtube,🎬 影音"

  # GitHub
  - "DOMAIN-SUFFIX,github.com,🐙 GitHub"
  - "DOMAIN-SUFFIX,githubusercontent.com,🐙 GitHub"
  - "GEOSITE,github,🐙 GitHub"

  # 国内直连
  - GEOSITE,cn,DIRECT
  - GEOIP,CN,DIRECT,no-resolve

  # 兜底
  - "MATCH,🌍 全球"
```

---

## 第八部分：部署到客户端

### 8.1 路由器（OpenClash）

1. 访问路由器管理页，通常是 `http://192.168.1.1`
2. 进入 LuCI → 服务 → OpenClash → 配置文件管理
3. 上传 YAML 文件
4. 手动选择该配置并启用
5. 等待 OpenClash 重启（约 30 秒）
6. 访问 `http://192.168.1.1:9090` 查看面板，触发各组测速

### 8.2 桌面客户端（无路由器时）

| 客户端 | 平台 | 地址 |
|--------|------|------|
| Clash Verge Rev | Mac/Win/Linux | https://github.com/clash-verge-rev/clash-verge-rev |
| Mihomo Party | Mac/Win/Linux | https://github.com/mihomo-party-org/mihomo-party |

操作：配置 → 导入 → 选择本地 YAML → 启用 → 开启系统代理

> 桌面客户端可以用图形界面控制 TUN 开关，YAML 里的 `tun:` 段可以删掉，由客户端自己管理。

---

## 第九部分：各方案 YAML 差异对照

| YAML 段落 | 当前完整方案 | 无CF方案 | 无域名方案 |
|-----------|-------------|-------------|---------------|
| Reality 节点 | ✅ 域名 | ✅ 域名 | ✅ 直接填IP |
| AnyTLS 节点 | ✅ | ✅ | ❌ 删除 |
| 住宅链（Reality） | ✅ | ✅ | ✅ |
| 住宅链（AnyTLS） | ✅ | ✅ | ❌ 删除 |
| ET2-* 订阅节点 | ✅ | ❌ 删除 | ❌ 删除 |
| CF优选订阅 provider | ❌ 不使用 | ❌ 删除 | ❌ 删除 |
| ☁️ Cloudflare 策略组 | ✅ | ❌ 删除 | ❌ 删除 |
| 🎬 影音 中的 CF | ✅ | ❌ 删除 | ❌ 删除 |
| 🇭🇰 香港组 | AnyTLS + Reality | AnyTLS + Reality | 仅 Reality |
| 🇺🇸 美国组 | 3个住宅链节点 | 3个住宅链节点 | 3个住宅链节点 |

---

## 第十部分：经验教训与踩坑总结

### 10.1 Hysteria2 在 GCP 上风险高

- HY2 使用 UDP，GCP 对大量 UDP 流量有检测机制
- 长期使用容易触发 Google 的滥用/DDoS 提醒，严重时整个实例被终止
- **结论**：GCP 上只用 Reality（TCP 443）和 AnyTLS（TCP 8443），不用 HY2

### 10.2 DNS 记录必须灰云

- Reality 和 AnyTLS 节点的 DNS **绝对不能开橙云（CF Proxy）**
- 开了橙云会让 Cloudflare 代理 TLS 连接，导致握手失败
- 修改 DNS 后用 `dig` 验证，确认返回的是 GCP 实例 IP

### 10.3 美国组不能用 GCP 直连

- GCP 美国节点跨洋直连延迟不稳定（波动大，高峰期 200-400ms）
- 美股交易软件对稳定性要求极高，直连不可靠
- **解决**：美国组全部用住宅链；GCP 直连节点只放进测速组做排障

### 10.4 进程识别在 TUN 模式下可能失败

- OpenClash TUN 透明代理模式下，`PROCESS-NAME` 规则有时无法识别进程
- 交易软件有时直接用 IP 连接，不走域名规则
- **解决**：同时写进程名规则 + 域名规则 + 交易所原始 IP 段

### 10.5 AnyTLS 必须先有证书才能启用

严格顺序：
1. Reality 先跑通（不需要证书）
2. DNS 灰云指向新 IP
3. 签发 TLS 证书（DNS-01，不开 80 端口）
4. 证书就位 → 启用 AnyTLS
5. 更新 YAML → 验证 → 上传并切换路由器 → 等待断网恢复 → 查日志闭环

### 10.6 换 IP 不如重建实例

- 节点被污染（持续高延迟/连接失败）时，只换 IP 效果有限
- 直接重建实例 + 生成全新密钥材料更干净
- 重建后：更新 DNS → 更新 YAML → 本地验证 → 上传并切换路由器 → 等待断网恢复 → 查日志闭环

### 10.7 Cloudflare 优选节点用 ET2 订阅原样导入

- 从 EdgeTunnel2.0 Clash 订阅导入 `ET2-*`，保留 `chrome` 指纹、`/` 路径和 ECH 参数
- `☁️ Cloudflare` 使用 `url-test` + `tolerance: 0`
- 优先按路由器 OpenClash delay 实测排序，不按网站裸延迟排序

### 10.8 业务组不要直接引用单节点

```
正确：业务组 → 国家组 → 单节点
错误：业务组 → 单节点（直接）
```

只有测速组才暴露单节点，维护更简单，出问题时换服务器只改国家组即可。

---

## 第十一部分：从零重建完整检查表

按顺序操作，每步完成后打勾：

- [ ] **1.** 确认 GCP 账号、项目 ID 有效
- [ ] **2.** 创建 GCP 实例：US / TW / HK
- [ ] **3.** 添加 `proxy-server` 防火墙规则（TCP 443；有 AnyTLS 加 TCP 8443）
- [ ] **4.** 记录三台服务器外部 IP
- [ ] **5.** 注册 Webshare，获取代理凭据
- [ ] **6.**（方案A/B）更新 Cloudflare DNS：三条 A 记录，全部灰云
- [ ] **7.**（方案A/B）验证 DNS：`dig us.YOUR_DOMAIN +short` 返回 GCP IP
- [ ] **8.** 每台服务器安装 sing-box
- [ ] **9.** 每台服务器独立生成密钥材料（UUID / Reality keypair / ShortID）
- [ ] **10.** 写入服务端 config.json，验证语法：`sing-box check -c config.json`
- [ ] **11.** 启动 sing-box，确认端口监听正常
- [ ] **12.** Reality 连通性测试（用临时 YAML 或客户端测试单节点）
- [ ] **13.**（方案A/B）签发 AnyTLS 证书，启用 AnyTLS
- [ ] **14.**（方案A）部署 CF EdgeTunnel Worker，获取订阅链接
- [ ] **15.** 构建完整 YAML，填入所有节点参数
- [ ] **16.** 本地验证 YAML 语法：`python3 -c "import yaml; yaml.safe_load(open('my-config.yaml'))"`
- [ ] **17.** 上传到路由器并切换 `openclash.config.config_path`
- [ ] **18.** 重启 OpenClash，等待约 60-90 秒断网恢复
- [ ] **19.** 查 `9090/proxies`、`/rules` 和日志，逐一确认各组节点可用
- [ ] **20.** 保存所有密钥材料到 `.secrets/` 或密码管理器

---

## 附录 A：协议对比

| 协议 | 端口 | 需要证书？ | 需要域名？ | 抗封锁 | 适用场景 |
|------|------|-----------|-----------|--------|---------|
| Reality (VLESS) | TCP 443 | ❌ | ❌（可用IP） | ⭐⭐⭐⭐⭐ | 主协议，所有场景 |
| AnyTLS | TCP 8443 | ✅ | ✅ | ⭐⭐⭐⭐ | 备用协议 |
| VLESS+WS+TLS | TCP 443 | ✅ | ✅ | ⭐⭐⭐ | Cloudflare 节点 |
| Hysteria2 | UDP 4443 | ✅ | ✅ | ⭐⭐⭐ | **GCP上不推荐** |

---

## 附录 B：常用命令速查

```bash
# 检查 sing-box 状态
sudo systemctl status sing-box --no-pager

# 检查端口
sudo ss -tulpen | grep -E ':(443|8443)'

# 验证配置语法
sudo sing-box check -c /etc/sing-box/config.json

# 查看日志
sudo journalctl -u sing-box -n 100 --no-pager

# 重启服务
sudo systemctl restart sing-box

# SSH 到 GCP 实例
gcloud compute ssh <INSTANCE_NAME> --zone=<ZONE> --project=<PROJECT_ID>

# 验证 DNS
dig <YOUR_NODE_DOMAIN> +short

# 验证 YAML 语法
python3 -c "import yaml; yaml.safe_load(open('my-config.yaml')); print('yaml-ok')"
ruby -ryaml -e 'YAML.load_file(ARGV[0]); puts "yaml-ok"' my-config.yaml

# 生成 Reality 密钥对
sing-box generate reality-keypair

# 生成 UUID
sing-box generate uuid

# 生成随机 short-id
openssl rand -hex 8

# 生成 AnyTLS 密码
openssl rand -hex 24
```

---

## 附录 C：故障排查

```
节点连接失败？
├── 看 OpenClash 日志（优先）
├── 检查 GCP 防火墙规则（TCP 443 / 8443 是否开放）
├── SSH 到服务器：sudo systemctl status sing-box
├── 检查 DNS 解析是否正确（必须是灰云，返回 GCP IP）
├── AnyTLS 失败：检查证书是否有效、路径是否正确
└── 所有检查正常但仍失败 → 重建实例

美股交易软件掉线？
├── 看 OpenClash 日志中命中的规则
├── 找出软件连接的域名/IP
├── 补充到 📈 美股交易 规则中
└── 不要先重启路由器

Cloudflare 节点高延迟？
├── 去 EdgeTunnel 管理面板重新优选
├── 只保留 1-2 个低延迟节点
└── 确认 filter 只放出 优选域名-01
```

---

*本指南最后更新：2026-06-07。所有密钥、域名、IP、账号均为占位符，使用前替换为真实值。本指南面向 AI 操作，直接交给 AI 即可执行。*
