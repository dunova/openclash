const { Client } = require('ssh2');

const conn = new Client();

const vpsConfig = {
  host: '103.158.117.59',
  port: 22,
  username: 'root',
  password: 'wBy4xcBWZq4l5fX@vQ'
};

function runExec(command) {
  return new Promise((resolve, reject) => {
    conn.exec(command, (err, stream) => {
      if (err) return reject(err);
      let stdout = '';
      let stderr = '';
      stream.on('close', (code, signal) => {
        resolve({ code, stdout, stderr });
      }).on('data', (data) => {
        stdout += data.toString();
      }).stderr.on('data', (data) => {
        stderr += data.toString();
      });
    });
  });
}

conn.on('ready', async () => {
  console.log('SSH connected to HK VPS for Ultimate Network Tuning.');
  try {
    console.log('Step 1: Installing ethtool & network tools...');
    let res = await runExec('apt-get update && apt-get install -y ethtool iproute2 net-tools');

    console.log('Step 2: Detecting default network interface...');
    res = await runExec("ip route show default | awk '/default/ {print $5}'");
    const iface = res.stdout.trim() || 'eth0';
    console.log(`Default interface: ${iface}`);

    console.log(`Step 3: Setting txqueuelen to 10000 on ${iface}...`);
    await runExec(`ip link set dev ${iface} txqueuelen 10000 || true`);

    console.log(`Step 4: Ensuring GRO/GSO NIC offloads on ${iface}...`);
    await runExec(`ethtool -K ${iface} gro on gso on tso on sg on tx on rx on || true`);

    console.log('Step 5: Writing 128MB Buffer & Advanced TCP/UDP sysctl tuning...');
    const sysctlContent = `
# BBR Congestion Control & FQ Pacing Qdisc
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr

# TCP MTU Probing (Critical for Hysteria2 / QUIC & cross-border path MTU)
net.ipv4.tcp_mtu_probing = 1

# Maximize UDP & TCP Socket Buffers (128MB max)
net.core.rmem_max = 134217728
net.core.wmem_max = 134217728
net.core.rmem_default = 67108864
net.core.wmem_default = 67108864

# TCP Read/Write Memory
net.ipv4.tcp_rmem = 4096 87380 134217728
net.ipv4.tcp_wmem = 4096 65536 134217728

# Connection Backlog & Queues
net.core.netdev_max_backlog = 100000
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 65535

# Fast Connection Recovery & Timeouts
net.ipv4.tcp_fin_timeout = 15
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_max_tw_buckets = 2000000
net.ipv4.tcp_keepalive_time = 60
net.ipv4.tcp_keepalive_intvl = 10
net.ipv4.tcp_keepalive_probes = 6
net.ipv4.tcp_syn_retries = 2
net.ipv4.tcp_synack_retries = 2

# Port Range, Fast Open & Latency Optimization
net.ipv4.ip_local_port_range = 1024 65535
net.ipv4.tcp_fastopen = 3
net.ipv4.tcp_slow_start_after_idle = 0
net.ipv4.tcp_notsent_lowat = 16384
net.ipv4.tcp_window_scaling = 1
fs.file-max = 2097152
`;
    res = await runExec(`cat << 'EOF' > /etc/sysctl.d/99-network-tuning.conf\n${sysctlContent}\nEOF && sysctl --system`);
    console.log('Sysctl apply code:', res.code);

    console.log('Step 6: Restarting sing-box...');
    res = await runExec('systemctl restart sing-box');
    res = await runExec('systemctl is-active sing-box');
    console.log('Sing-box status:', res.stdout.trim());

    console.log('Ultimate VPS Network Tuning completed successfully!');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    conn.end();
  }
}).connect(vpsConfig);
