# 商用 VPS / GCP 服务器构建与三协议部署指南

更新时间：2026-07-23

本文件说明如何在全新的 Linux VPS（Debian 12）上从零构建最新最强的 **sing-box 三协议**（VLESS-Reality、AnyTLS、Hysteria2），配置全套 Linux 内核加速，以及接入 AkileCloud 智能 DNS 流媒体解锁。

---

## 协议三大件标准规格

| 协议 | 监听端口 | 伪装 / 域名 / SNI | 认证 / 密钥 | 适用场景 |
| --- | --- | --- | --- | --- |
| **VLESS-Reality** | TCP `443` | `itunes.apple.com` | UUID + Reality Keypair + ShortID | 主力抗封锁 / 无域名即可用 |
| **AnyTLS** | TCP `8443` | `hk.880199.xyz` | 随机 24 字节 hex 密码 + ZeroSSL ECC 证书 | 真实 TLS 伪装备用 |
| **Hysteria2 (HY2)** | UDP `4443` | `hk.880199.xyz` | UUID 密码 + `salamander` 混淆密码 + ALPN `h3` | 4K/8K 视频 / 高丢包极速首选 |

---

## 一键部署与全套内核加速 SOP

### 1. 一键部署工具
使用仓库中提供的脚本实现自动化安装：
```bash
# 1. 部署 sing-box 三协议与 acme.sh 证书
node setup_vps.js

# 2. 开启全套 BBR + 128MB 缓冲区 + 网卡硬件 Offload
node advanced_optimize_vps.js

# 3. 部署流媒体单流精准域名级解锁
node update_strict_dns.js
```

### 2. 内核网络加速配置 (`/etc/sysctl.d/99-network-tuning.conf`)
```ini
# BBR 拥塞控制与 FQ 队列
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr

# TCP Path MTU Probing (解决 UDP/QUIC/HY2 跨国大包分片断流)
net.ipv4.tcp_mtu_probing = 1

# 128MB UDP/TCP 极速 Socket 缓冲区
net.core.rmem_max = 134217728
net.core.wmem_max = 134217728
net.core.rmem_default = 67108864
net.core.wmem_default = 67108864
net.ipv4.tcp_rmem = 4096 87380 134217728
net.ipv4.tcp_wmem = 4096 65536 134217728

# 连接队列与句柄
net.core.netdev_max_backlog = 100000
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 65535
net.ipv4.ip_local_port_range = 1024 65535

# TCP 低延迟与快速回收
net.ipv4.tcp_fin_timeout = 15
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_max_tw_buckets = 2000000
net.ipv4.tcp_keepalive_time = 60
net.ipv4.tcp_keepalive_intvl = 10
net.ipv4.tcp_keepalive_probes = 6
net.ipv4.tcp_fastopen = 3
net.ipv4.tcp_slow_start_after_idle = 0
net.ipv4.tcp_notsent_lowat = 16384
net.ipv4.tcp_window_scaling = 1
fs.file-max = 2097152
```

---

## 检查与验证

在 VPS 上运行以下命令确认服务正常：

```bash
# 1. 检查 sing-box 服务状态
systemctl status sing-box --no-pager

# 2. 检查 443 / 8443 / 4443 端口监听
ss -tulpen | grep -E ':(443|8443|4443)'

# 3. 检查配置语法
sing-box check -c /etc/sing-box/config.json

# 4. 检查 BBR 拥塞控制
sysctl net.ipv4.tcp_congestion_control
```
