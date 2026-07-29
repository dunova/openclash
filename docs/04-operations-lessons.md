# 运维经验与排障指南 (最新最强版)

更新时间：2026-07-23

本文件记录最新实测固化的运维经验、网络优化全套参数及排障路径。

---

## 终极 VPS 一键构建与内核优化

### 1. 协议三大件部署
在全新 Linux VPS（Debian 12）上，固定部署以下三个协议：
- **VLESS-Reality** (TCP 443, 伪装 `itunes.apple.com`, `xtls-rprx-vision`) -> 主力抗封锁协议
- **AnyTLS** (TCP 8443, 绑定节点域名, `acme.sh` 签发 ECC 证书) -> 备用 TLS 伪装
- **Hysteria2 / HY2** (UDP 4443, 绑定节点域名, `salamander` 混淆, `h3`) -> 4K/8K 高吞吐极速首选

> **修正经验**：商用 VPS 完全不受 GCP UDP 限制影响。Hysteria2 (UDP 4443) 是看 YouTube 4K/8K 视频和高丢包网络提速最强协议，**必须默认启用**。

### 2. 内核与网络全套加速配置 (`/etc/sysctl.d/99-network-tuning.conf`)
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

# 连接队列与端口范围
net.core.netdev_max_backlog = 100000
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 65535
net.ipv4.ip_local_port_range = 1024 65535

# TCP 快速回收与低延迟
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

### 3. 网卡与句柄优化
- 执行 `ip link set dev <iface> txqueuelen 10000` 调大网卡队列。
- 执行 `ethtool -K <iface> gro on gso on tso on sg on` 开启 NIC 硬件批量发包加速。
- `/etc/security/limits.d/99-limits.conf` 设置句柄上限为 `1048576`。

---

## 精准流媒体 DNS 解锁机制

- **常规网络流量**：VPS `/etc/resolv.conf` 保持 `1.1.1.1` 和 `8.8.8.8`。访问 Google、GitHub、AI、美股/币圈等所有常规网站，**100% 走公共官方 DNS 直连，绝对不经过任何解锁 DNS**。
- **流媒体流量**：在 VPS `sing-box` 侧配置 `dns.rules`，仅当匹配流媒体域名（Netflix, Disney+, HBO Max, 巴哈姆特/动画疯, YouTube, Spotify, Hulu 等）时，才单流定向转发给 **Akile 台湾智能 DNS (`154.83.83.86`)** 触发台湾影音解锁。

---

## OpenClash YAML 策略组配置准则

1. **全组默认香港**：所有业务组（`⚡ 极速`、`🤖 智能`、`🔎 Google`、`𝕏 X`、`📱 媒体`、`📈 美股交易`、`🪙 币圈交易`、`🎬 影音` 等）必须**默认首选 `🇭🇰 香港` / `HK-HY2`**。
2. **YouTube 专属默认 HY2**：创建 **`🔴 YouTube`** 策略组，默认节点为 **`HK-HY2`**，所有 YouTube 规则分流至此。
3. **完全无海豚湾**：配置文件中不保留任何海豚湾 (Dolphin Bay) 节点、订阅及规则引用。
4. **规则一致性校验**：每次生成 YAML 后，必须校验 `rules` 中的所有目标组在 `proxy-groups` 中 100% 存在，防止解析失败导致 OpenClash 崩溃。

---

## 路由器部署闭环流程

| 阶段 | 标准动作 | 禁忌 |
| --- | --- | --- |
| 密钥 | 读取 `.secrets/router.env` 和 `.secrets/router_ssh_password` | 索要已存在的密码 |
| 校验 | 运行 `node validate_new_yaml.js` 验证规则目标匹配 | 只看 YAML 语法 |
| 上传 | SSH2 SFTP 上传到 `/etc/openclash/config/` | 手动粘贴 |
| 切换 | `uci set openclash.config.config_path` & `/etc/init.d/openclash restart` | 怕断网而不切 |
| 验证 | 查 `10.0.0.1:9090/proxies` 与 `/proxies/HK-HY2/delay` 实测 | 未验证运行态即宣告完成 |
