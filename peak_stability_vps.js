const { Client } = require('ssh2');
const fs = require('fs');

const conn = new Client();
const src = fs.readFileSync('optimize_vps.js', 'utf8');
const passMatch = src.match(/password:\s*'([^']+)'/);

const vpsConfig = { host: '103.158.117.59', port: 22, username: 'root', password: passMatch[1], readyTimeout: 30000 };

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

conn.on('ready', async () => {
  console.log('SSH connected. Applying peak-hour stability tuning...\n');
  try {
    // Step 1: 512MB swapfile as OOM safety net (1GB RAM VPS)
    let res = await runExec('swapon --show --noheadings');
    if (res.stdout.trim()) {
      console.log('Swap already exists:', res.stdout.trim());
    } else {
      console.log('Step 1: Creating 512MB swapfile...');
      res = await runExec(
        'fallocate -l 512M /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && ' +
        'grep -q "/swapfile" /etc/fstab || echo "/swapfile none swap sw 0 0" >> /etc/fstab'
      );
      console.log('Swap create code:', res.code, (res.stderr || '').trim());
      res = await runExec('swapon --show');
      console.log(res.stdout.trim());
    }

    // Step 2: Peak stability sysctl supplement
    console.log('\nStep 2: Writing /etc/sysctl.d/99-peak-stability.conf...');
    const sysctl = `
# Peak-hour stability supplement (2026-07-26)
# Low swappiness: swap only as OOM safety net, keep sing-box hot in RAM
vm.swappiness = 10
vm.vfs_cache_pressure = 50

# Guarantee minimum UDP socket buffers under memory pressure (Hysteria2/QUIC)
net.ipv4.udp_rmem_min = 16384
net.ipv4.udp_wmem_min = 16384

# Ancillary buffer for busy sockets
net.core.optmem_max = 65536
`;
    res = await runExec(`cat << 'EOF' > /etc/sysctl.d/99-peak-stability.conf${sysctl}EOF
sysctl --system 2>&1 | tail -3`);
    console.log('Apply code:', res.code);
    console.log(res.stdout.trim());

    // Step 3: Verify everything
    console.log('\nStep 3: Verification...');
    res = await runExec('sysctl vm.swappiness net.ipv4.udp_rmem_min net.ipv4.udp_wmem_min net.core.optmem_max net.ipv4.tcp_congestion_control net.core.default_qdisc net.ipv4.tcp_mtu_probing net.core.rmem_max; free -m | head -3; systemctl is-active sing-box');
    console.log(res.stdout.trim());

    console.log('\nPeak stability tuning DONE.');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    conn.end();
  }
}).connect(vpsConfig);
