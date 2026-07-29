const { Client } = require('ssh2');
const fs = require('fs');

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
  console.log('SSH connection established successfully.');
  try {
    console.log('Step 1: Installing base tools...');
    let res = await runExec('export DEBIAN_FRONTEND=noninteractive && apt-get update && apt-get install -y curl wget socat cron tar jq openssl systemd');
    console.log('Apt update/install code:', res.code);

    console.log('Step 2: Checking sing-box...');
    res = await runExec('sing-box version');
    console.log('Sing-box version:', res.stdout.trim());

    const cfToken = process.env.CF_TOKEN || "YOUR_CF_TOKEN";
    const cfAccount = process.env.CF_ACCOUNT_ID || "YOUR_CF_ACCOUNT_ID";
    const cfZone = process.env.CF_ZONE_ID || "YOUR_CF_ZONE_ID";
    const cfEmail = process.env.CF_EMAIL || "YOUR_CF_EMAIL";

    console.log('Step 3: Installing acme.sh and issuing SSL cert...');
    res = await runExec(`
      curl https://get.acme.sh | sh -s email=${cfEmail}
      export CF_Token="${cfToken}"
      export CF_Account_ID="${cfAccount}"
      export CF_Zone_ID="${cfZone}"
      ~/.acme.sh/acme.sh --issue --dns dns_cf -d hk.880199.xyz --keylength ec-256 --force
      mkdir -p /etc/sing-box/cert
      ~/.acme.sh/acme.sh --install-cert -d hk.880199.xyz --ecc \\
        --fullchain-file /etc/sing-box/cert/hk-fullchain.crt \\
        --key-file /etc/sing-box/cert/hk.key
    `);
    console.log('Acme.sh stdout:', res.stdout);
    console.log('Acme.sh stderr:', res.stderr);

    console.log('Step 4: Generating credentials...');
    const uuidRes = await runExec('sing-box generate uuid');
    const uuid = uuidRes.stdout.trim();

    const realityRes = await runExec('sing-box generate reality-keypair');
    const realityLines = realityRes.stdout.trim().split('\n');
    let privateKey = '', publicKey = '';
    realityLines.forEach(l => {
      if (l.includes('PrivateKey:')) privateKey = l.split('PrivateKey:')[1].trim();
      if (l.includes('PublicKey:')) publicKey = l.split('PublicKey:')[1].trim();
    });

    const shortIdRes = await runExec('openssl rand -hex 8');
    const shortId = shortIdRes.stdout.trim();

    const anytlsPassRes = await runExec('openssl rand -hex 24');
    const anytlsPassword = anytlsPassRes.stdout.trim();

    const obfsPassRes = await runExec('openssl rand -hex 16');
    const obfsPassword = obfsPassRes.stdout.trim();

    const creds = { uuid, privateKey, publicKey, shortId, anytlsPassword, obfsPassword, host: vpsConfig.host };
    console.log('Generated Credentials:', creds);
    fs.writeFileSync('hk_vps_credentials.json', JSON.stringify(creds, null, 2));

    console.log('Step 5: Writing /etc/sing-box/config.json...');
    const singboxConfig = {
      log: {
        level: "info",
        timestamp: true
      },
      inbounds: [
        {
          type: "vless",
          tag: "reality-in",
          listen: "::",
          listen_port: 443,
          users: [
            {
              uuid: uuid,
              flow: "xtls-rprx-vision"
            }
          ],
          tls: {
            enabled: true,
            server_name: "itunes.apple.com",
            reality: {
              enabled: true,
              handshake: {
                server: "itunes.apple.com",
                server_port: 443
              },
              private_key: privateKey,
              short_id: [shortId]
            }
          }
        },
        {
          type: "anytls",
          tag: "anytls-in",
          listen: "::",
          listen_port: 8443,
          users: [
            {
              password: anytlsPassword
            }
          ],
          tls: {
            enabled: true,
            server_name: "hk.880199.xyz",
            certificate_path: "/etc/sing-box/cert/hk-fullchain.crt",
            key_path: "/etc/sing-box/cert/hk.key",
            alpn: ["h2", "http/1.1"]
          }
        },
        {
          type: "hysteria2",
          tag: "hy2-in",
          listen: "::",
          listen_port: 4443,
          users: [
            {
              password: uuid
            }
          ],
          tls: {
            enabled: true,
            server_name: "hk.880199.xyz",
            certificate_path: "/etc/sing-box/cert/hk-fullchain.crt",
            key_path: "/etc/sing-box/cert/hk.key"
          },
          obfs: {
            type: "salamander",
            password: obfsPassword
          }
        }
      ],
      outbounds: [
        {
          type: "direct",
          tag: "direct"
        }
      ]
    };

    const configJsonStr = JSON.stringify(singboxConfig, null, 2);
    res = await runExec(`cat << 'EOF' > /etc/sing-box/config.json\n${configJsonStr}\nEOF`);
    console.log('Config write code:', res.code);

    console.log('Step 6: Checking sing-box configuration syntax...');
    res = await runExec('sing-box check -c /etc/sing-box/config.json');
    console.log('Check stdout:', res.stdout, 'stderr:', res.stderr);

    console.log('Step 7: Starting sing-box service...');
    res = await runExec(`
      tee /etc/systemd/system/sing-box.service > /dev/null << 'EOF'
[Unit]
Description=sing-box service
After=network.target

[Service]
User=root
WorkingDirectory=/etc/sing-box
ExecStart=/usr/bin/sing-box run -c /etc/sing-box/config.json
Restart=on-failure
RestartSec=10s
LimitNOFILE=infinity

[Install]
WantedBy=multi-user.target
EOF
      systemctl daemon-reload
      systemctl enable sing-box
      systemctl restart sing-box
    `);
    console.log('Systemd setup code:', res.code);

    res = await runExec('systemctl is-active sing-box');
    console.log('Sing-box status:', res.stdout.trim());

    res = await runExec('ss -tulpen | grep -E ":(443|8443|4443)"');
    console.log('Port listening status:\n', res.stdout);

  } catch (err) {
    console.error('Error during execution:', err);
  } finally {
    conn.end();
  }
}).connect(vpsConfig);
