const { Client } = require('ssh2');

const routerConfig = {
  host: '10.0.0.1',
  port: 22,
  username: 'root',
  password: 'LztuwzR9F9YzT.t'
};

const conn = new Client();

conn.on('ready', () => {
  conn.exec('tail -n 50 /tmp/openclash.log', (err, stream) => {
    let out = '';
    stream.on('data', d => out += d.toString());
    stream.on('close', () => {
      console.log('--- ROUTER OPENCLASH LOG (LAST 50 LINES) ---');
      console.log(out);
      conn.end();
    });
  });
}).connect(routerConfig);
