const { Client } = require('ssh2');
const fs = require('fs');

const src = fs.readFileSync('deploy_router.js', 'utf8');
const m = src.match(/password:\s*'([^']+)'/);
if (!m) { console.log('Cannot extract password'); process.exit(1); }

const c = new Client();
c.on('ready', () => {
  console.log('SSH connected');
  const cmd = [
    'tail -80 /etc/openclash/openclash.log 2>/dev/null',
    'echo "=== PS ==="',
    'ps w | grep -i clash | grep -v grep',
    'echo "=== CONFIG ==="',
    'head -5 /etc/openclash/config/0724_*.yaml 2>/dev/null',
    'echo "=== UCI ==="',
    'uci get openclash.config.config_path 2>/dev/null',
    'echo "=== LISTEN ==="',
    'netstat -tlnp 2>/dev/null | grep -E "9090|7890"'
  ].join('; ');
  c.exec(cmd, (e, s) => {
    if (e) { console.log('exec err:', e); c.end(); return; }
    let o = '';
    s.on('data', d => o += d).stderr.on('data', d => o += d);
    s.on('close', () => { console.log(o); c.end(); });
  });
}).on('error', e => console.log('SSH error:', e.message))
  .connect({ host: '10.0.0.1', port: 22, username: 'root', password: m[1], readyTimeout: 15000 });
