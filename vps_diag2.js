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

const checks = [
  ['sysctl.conf content', 'grep -v "^#" /etc/sysctl.conf | grep -v "^$"'],
  ['99-bbr.conf', 'cat /etc/sysctl.d/99-bbr.conf'],
  ['99-network-tuning.conf', 'cat /etc/sysctl.d/99-network-tuning.conf'],
  ['manual sysctl --system dry', 'sysctl --system 2>&1 | grep -E "Applying|rmem_max" | head -20'],
  ['current after system', 'sysctl net.core.rmem_max net.core.wmem_max net.ipv4.tcp_mtu_probing'],
  ['sing-box config', 'cat /etc/sing-box/config.json'],
  ['latest sing-box avail', 'curl -s --max-time 10 https://api.github.com/repos/SagerNet/sing-box/releases/latest | grep -m1 tag_name'],
  ['debian backports kernel', 'apt-cache search linux-image-amd64 2>/dev/null | head -5; grep -r backports /etc/apt/sources.list /etc/apt/sources.list.d/ 2>/dev/null | head -3'],
];

conn.on('ready', async () => {
  for (const [label, cmd] of checks) {
    const res = await runExec(cmd).catch(e => ({ stdout: '', stderr: e.message }));
    console.log(`--- ${label} ---`);
    console.log((res.stdout + res.stderr).trim() || '(empty)');
    console.log();
  }
  conn.end();
}).on('error', e => console.error('SSH error:', e.message)).connect(vpsConfig);
