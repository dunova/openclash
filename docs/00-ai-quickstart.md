# AI 快速接手指南 (最新最强版)

更新时间：2026-07-29

本文件是后续 AI 操作员的最高优先级入口。在接手任何 VPS 搭建或 YAML 维护任务前，先阅读本指南及 [`YAML构建圣经.md`](YAML构建圣经.md)。

---

## 当前唯一目标与部署标准

维护一套可直接上传并切换到路由器 OpenClash 的最新版 YAML 文件：

当前路由器运行版本：`0728_香港单节点精简_v5.yaml`

> **AI 交付铁律**：当用户要求“更新最新版 / 部署 VPS / 切换配置”时，默认交付标准并非“本地文件已生成”，而是**“已通过 SSH/SFTP 推送到路由器，切换 UCI 路径，OpenClash 重启平滑恢复，且 9090 REST API 与 delay 运行态实测通过”**。

---

## 终极 VPS 架构与协议方案 (香港商用 VPS)

| 层级 | 当前标准做法 |
| --- | --- |
| 服务器 | 香港商用 VPS `103.158.117.59` (`hk.880199.xyz`) |
| **主协议 1** | **VLESS-Reality** (TCP 443, 伪装 `itunes.apple.com`, 流控 `xtls-rprx-vision`, 抗封锁第一) |
| **备用协议 2** | **AnyTLS** (TCP 8443, 绑定 `hk.880199.xyz`, `acme.sh` 签发 ZeroSSL ECC 证书) |
| **高速协议 3** | **Hysteria2 / HY2** (UDP 4443, 绑定 `hk.880199.xyz`, `salamander` 混淆, ALPN `h3`, 4K/8K 极速首选) |
| DNS | Cloudflare `880199.xyz` Zone，A 记录灰云 (DNS Only) |
| Mihomo 内核 | `geodata-mode: true` \| `respect-rules: true` \| `fake-ip` \| `global-client-fingerprint: chrome` |
| 流媒体解锁 | `sing-box` 侧精准域名匹配转发给 **Akile 台湾智能 DNS (`154.83.83.86`)** 解锁 |
| 内核网络加速 | **TCP BBR** + **128MB UDP/TCP 缓冲区** + **TCP MTU Probing** + **网卡 10000 队列/Offloads** |
| OpenClash 策略 | **所有业务组默认香港 (`🇭🇰 香港` / `HK-HY2`)**；`🎮 Steam下载` / `🎮 Steam商店` 独立设置；`☁️ Cloudflare` 作为灾备 |
| 美国住宅主链 | 以 HK 3 协议前置连接 Webshare 美国住宅出口 (`HK-HY2-住宅`, `HK-Reality-住宅`, `HK-AnyTLS-住宅`) |

---

## 绝对纠偏与淘汰结论 (旧经验清理)

1. ❌ **已废除“HY2 容易触发滥用不能用”的旧结论**：
   - 早期 GCP 防火墙对 UDP 检测严格；但在商用 VPS 上，**Hysteria2 (UDP 4443)** 是性能最强、延迟最低、看 4K/8K 视频最稳的主力协议，必须作为三大协议之一部署。
2. ❌ **已废除“通用流量走解锁 DNS 导致污染”的疑虑**：
   - VPS 系统 `/etc/resolv.conf` 保持 `1.1.1.1`。只有在 `sing-box` 中匹配流媒体域名时，才单流定向送往 Akile 台湾解锁 DNS (`154.83.83.86`)。
3. ❌ **已清理海豚湾及旧 GCP 节点**：
   - 当前配置已 100% 剔除“海豚湾”（Dolphin Bay）及已释放的旧 GCP 节点 (`US02`、旧 `HK01`)，切勿在 YAML 或文档中恢复。

---

## 路由器自动化切换与闭环 SOP

1. **密钥读取**：
   优先读取本地已保存凭据，严禁向用户重复索要：
   - 路由器 SSH 密码：`.secrets/router_ssh_password`
   - 环境参数：`.secrets/router.env` (`ROUTER_HOST=10.0.0.1`, `SECRET=123456`)
   - VPS SSH 凭据：`103.158.117.59` (`root` / `wBy4xcBWZq4l5fX@vQ`)

2. **本地 YAML 生成与严格校验**：
   - 生成格式统一为 `MMDD_描述_vX.yaml`。
   - 运行校验脚本：
     `node validate_new_yaml.js`
     `ruby scripts/validate_openclash_rules.rb <YAML_FILE>`
   - **校验要求**：YAML 语法合法、规则中所有目标策略组必须在 `proxy-groups` 存在、无残留海豚湾节点。

3. **SFTP 上传与热切换**：
   - 使用 SSH2/SFTP 将 YAML 上传至 `/etc/openclash/config/`
   - 执行 UCI 切换并重启命令：
     ```bash
     uci set openclash.config.config_path='/etc/openclash/config/<NEW_YAML>.yaml'
     uci commit openclash
     /etc/init.d/openclash restart
     ```
   - 静默等待 45 秒网络平滑恢复。

4. **运行态 REST API 验证**：
   - 请求 `http://10.0.0.1:9090/proxies` 确认返回 HTTP 200。
   - 请求 `http://10.0.0.1:9090/rules` 确认返回 HTTP 200。
   - 请求 `/proxies/HK-HY2/delay` 确认节点测速延迟在 60ms 左右。
