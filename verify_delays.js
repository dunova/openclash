const http = require('http');

function testDelay(nodeName) {
  return new Promise((resolve) => {
    const encName = encodeURIComponent(nodeName);
    const options = {
      hostname: '10.0.0.1',
      port: 9090,
      path: `/proxies/${encName}/delay?timeout=5000&url=https://www.gstatic.com/generate_204`,
      method: 'GET',
      headers: {
        'Authorization': 'Bearer 123456'
      }
    };
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch(e) {
          resolve({ error: body });
        }
      });
    });
    req.on('error', (e) => resolve({ error: e.message }));
    req.end();
  });
}

async function run() {
  const nodes = ['HK-Reality', 'HK-AnyTLS', 'HK-HY2', 'HK-Reality-住宅', 'HK-AnyTLS-住宅', 'HK-HY2-住宅'];
  console.log('--- Testing HK Nodes Latency via Router OpenClash ---');
  for (const n of nodes) {
    const res = await testDelay(n);
    console.log(`Node [${n}]:`, res.delay ? `${res.delay} ms` : JSON.stringify(res));
  }
}

run();
