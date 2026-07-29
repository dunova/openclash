const { Client } = require('ssh2');
const conn = new Client();
conn.on('ready', () => {
  conn.exec('systemctl status sing-box --no-pager && ss -tulpen | grep -E ":(443|8443|4443)"', (err, stream) => {
    let out = '';
    let errOut = '';
    stream.on('data', d => out += d.toString());
    stream.stderr.on('data', d => errOut += d.toString());
    stream.on('close', (code) => {
      console.log('--- STDOUT ---');
      console.log(out);
      console.log('--- STDERR ---');
      console.log(errOut);
      conn.end();
    });
  });
}).connect({
  host: '103.158.117.59',
  port: 22,
  username: 'root',
  password: 'wBy4xcBWZq4l5fX@vQ'
});
