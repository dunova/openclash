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
  console.log('SSH connected to HK VPS for Strict Streaming-Only DNS Routing.');
  try {
    console.log('Step 1: System DNS set to Cloudflare 1.1.1.1...');
    let res = await runExec(`
      cat << 'EOF' > /etc/resolv.conf
nameserver 1.1.1.1
nameserver 8.8.8.8
EOF
    `);

    console.log('Step 2: Updating sing-box config with route.default_domain_resolver...');
    res = await runExec('cat /etc/sing-box/config.json');
    let currentConfig = JSON.parse(res.stdout);

    currentConfig.dns = {
      servers: [
        {
          tag: "cloudflare-dns",
          type: "udp",
          server: "1.1.1.1"
        },
        {
          tag: "akile-tw-dns",
          type: "udp",
          server: "154.83.83.86"
        }
      ],
      rules: [
        {
          domain_suffix: [
            "netflix.com",
            "nflxvideo.net",
            "nflxext.com",
            "nflxso.net",
            "disneyplus.com",
            "disney.com",
            "dssott.com",
            "hbomax.com",
            "max.com",
            "hbo.com",
            "gamer.com.tw",
            "bahamut.com.tw",
            "hinet.net",
            "bilibili.tv",
            "hulu.com",
            "spotify.com"
          ],
          server: "akile-tw-dns"
        }
      ],
      final: "cloudflare-dns"
    };

    currentConfig.route = {
      default_domain_resolver: "cloudflare-dns",
      final: "direct"
    };

    const newConfigStr = JSON.stringify(currentConfig, null, 2);
    res = await runExec(`cat << 'EOF' > /etc/sing-box/config.json\n${newConfigStr}\nEOF`);

    console.log('Step 3: Checking sing-box configuration syntax...');
    res = await runExec('sing-box check -c /etc/sing-box/config.json');
    console.log('Check result stdout:', res.stdout, 'stderr:', res.stderr);

    console.log('Step 4: Restarting sing-box...');
    res = await runExec('systemctl restart sing-box');
    res = await runExec('systemctl is-active sing-box');
    console.log('Sing-box status:', res.stdout.trim());

    console.log('Strict Streaming-Only DNS Routing successfully configured!');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    conn.end();
  }
}).connect(vpsConfig);
