const { Client } = require('ssh2');
const fs = require('fs');
const http = require('http');

const localYaml = '0728_香港单节点精简_v5.yaml';
const remotePath = '/etc/openclash/config/0728_香港单节点精简_v5.yaml';

const routerConfig = {
  host: '10.0.0.1',
  port: 22,
  username: 'root',
  password: 'LztuwzR9F9YzT.t'
};

const conn = new Client();

conn.on('ready', async () => {
  console.log('Router SSH connection established.');
  
  conn.sftp((err, sftp) => {
    if (err) throw err;
    console.log(`Uploading ${localYaml} to ${remotePath}...`);
    
    sftp.fastPut(localYaml, remotePath, (err) => {
      if (err) throw err;
      console.log('File upload completed successfully.');
      
      console.log('Updating UCI config and restarting OpenClash...');
      const cmd = `
        uci set openclash.config.config_path='${remotePath}'
        uci commit openclash
        /etc/init.d/openclash restart
      `;
      
      conn.exec(cmd, (err, stream) => {
        if (err) throw err;
        let out = '';
        stream.on('data', d => out += d.toString());
        stream.on('close', async (code) => {
          console.log('OpenClash restart command issued. Code:', code);
          console.log(out);
          conn.end();
          
          console.log('Waiting 45 seconds for OpenClash to restart and restore network...');
          setTimeout(verifyRuntime, 45000);
        });
      });
    });
  });
}).connect(routerConfig);

function checkApi(path) {
  return new Promise((resolve) => {
    const options = {
      hostname: '10.0.0.1',
      port: 9090,
      path: path,
      method: 'GET',
      headers: {
        'Authorization': 'Bearer 123456'
      }
    };
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', (e) => resolve({ status: 500, error: e.message }));
    req.end();
  });
}

async function verifyRuntime() {
  console.log('\n--- Verifying OpenClash Runtime State ---');
  let proxiesRes = await checkApi('/proxies');
  console.log('Proxies API status:', proxiesRes.status);
  if (proxiesRes.status === 200) {
    try {
      const data = JSON.parse(proxiesRes.body);
      const groupNames = Object.keys(data.proxies || {});
      console.log('Active Proxy Groups/Nodes count:', groupNames.length);
      console.log('Sample Groups:', groupNames.filter(n => n.includes('香港') || n.includes('美国') || n.includes('极速')));
    } catch(e) {
      console.log('Error parsing proxies response');
    }
  }
  
  let rulesRes = await checkApi('/rules');
  console.log('Rules API status:', rulesRes.status);
  
  console.log('Router deployment and runtime verification finished!');
}
