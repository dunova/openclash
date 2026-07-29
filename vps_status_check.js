const { Client } = require('ssh2');
const fs = require('fs');

const conn = new Client();

// Reuse password from optimize_vps.js runtime (read from file to avoid hardcoding)
const src = fs.readFileSync('optimize_vps.js', 'utf8');
const passMatch = src.match(/password:\s*'([^']+)'/);

const vpsConfig = {
  host: '103.158.117.59',
  port: 22,
  username: 'root',
  password: passMatch[1],
  readyTimeout: 30000
};

function runExec(command) {
  return new Promise((resolve, reject) => {
    conn.exec(command, (err, stream) => {
      if (err) return reject(err);
      let stdout = '', stderr = '';
      stream.on('close', (code) => resolve({ code, stdout, stderr }))
        .on('data', d => stdout += d.toString())
        .stderr.on('data', d => stderr += d.toString());
    });
  });
}

const checks = [
  ['Kernel', 'uname -r'],
  ['OS', 'cat /etc/os-release | head -2'],
  ['Uptime/Load', 'uptime'],
  ['CPU', 'nproc; grep "model name" /proc/cpuinfo | head -1'],
  ['Memory', 'free -m'],
  ['Disk', 'df -h / | tail -1'],
  ['Congestion Control', 'sysctl net.ipv4.tcp_congestion_control net.core.default_qdisc'],
  ['Available CC', 'sysctl net.ipv4.tcp_available_congestion_control'],
  ['BBR module', 'lsmod | grep bbr || echo "built-in or not loaded"'],
  ['MTU probing', 'sysctl net.ipv4.tcp_mtu_probing'],
  ['UDP buffers', 'sysctl net.core.rmem_max net.core.wmem_max'],
  ['ECN', 'sysctl net.ipv4.tcp_ecn'],
  ['Interface', "ip -br link; ip route show default"],
  ['txqueuelen', "ip link show $(ip route show default | awk '/default/ {print $5}' | head -1) | grep -o 'qlen [0-9]*'"],
  ['NIC offloads', "ethtool -k $(ip route show default | awk '/default/ {print $5}' | head -1) 2>/dev/null | grep -E 'generic-receive-offload|generic-segmentation-offload|tcp-segmentation-offload' || echo no-ethtool"],
  ['sing-box version', 'sing-box version 2>/dev/null | head -2 || /usr/local/bin/sing-box version 2>/dev/null | head -2'],
  ['sing-box status', 'systemctl is-active sing-box; systemctl show sing-box -p MainPID,MemoryCurrent,CPUUsageNSec,LimitNOFILE 2>/dev/null'],
  ['sing-box recent logs', 'journalctl -u sing-box --no-pager -n 15 --output=short'],
  ['Listening ports', 'ss -tulnp | grep -E "443|8443|4443"'],
  ['Conntrack', 'sysctl net.netfilter.nf_conntrack_max 2>/dev/null; cat /proc/sys/net/netfilter/nf_conntrack_count 2>/dev/null || echo "conntrack n/a"'],
  ['Swap', 'swapon --show; sysctl vm.swappiness'],
  ['irqbalance', 'systemctl is-active irqbalance 2>/dev/null || echo not-installed'],
  ['DNS resolv', 'cat /etc/resolv.conf'],
  ['Sysctl tuning file', 'ls -la /etc/sysctl.d/ | tail -5'],
  ['Timer/clocksource', 'cat /sys/devices/system/clocksource/clocksource0/current_clocksource'],
  ['Cert expiry', 'find /root -name "*.crt" -o -name "fullchain*" 2>/dev/null | head -3; openssl x509 -enddate -noout -in $(find /root /etc/sing-box -name "*.crt" 2>/dev/null | head -1) 2>/dev/null || echo "cert check skipped"'],
  ['sing-box config summary', 'ls /etc/sing-box/ 2>/dev/null; ls /usr/local/etc/sing-box/ 2>/dev/null'],
];

conn.on('ready', async () => {
  console.log('=== VPS STATUS CHECK ===\n');
  for (const [label, cmd] of checks) {
    try {
      const res = await runExec(cmd);
      console.log(`--- ${label} ---`);
      console.log((res.stdout + res.stderr).trim() || '(empty)');
      console.log();
    } catch (e) {
      console.log(`--- ${label} --- ERROR: ${e.message}\n`);
    }
  }
  conn.end();
}).on('error', e => {
  console.error('SSH connection error:', e.message);
}).connect(vpsConfig);
