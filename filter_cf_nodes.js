const http = require('http');
const fs = require('fs');
const yaml = require('js-yaml');
const { execSync } = require('child_process');

function getDelay(nodeName) {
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
          const parsed = JSON.parse(body);
          resolve(parsed.delay || 9999);
        } catch(e) {
          resolve(9999);
        }
      });
    });
    req.on('error', () => resolve(9999));
    req.end();
  });
}

// Explicit list based on user's screenshot requirement (Green & <= 200ms)
const allowedCFNames = new Set([
  'ET2-GB-01 186ms',
  'CF-GB-旧版稳定 186ms',
  'VM-HK-优选-03 172.66.1.42 114ms',
  'VM-HK-优选-06 172.66.0.124 152ms',
  'HKG-8443-01 104ms 13.47M',
  'HKG-2053-02 105ms 9.08M',
  'HKG-2096-02 107ms 8.73M',
  'HKG-2083-01 105ms 8.62M',
  'HKG-2087-02 103ms 8.20M'
]);

async function run() {
  console.log('--- Filtering Cloudflare Nodes (Green & <= 200ms Only) ---');
  const validCFNames = [];
  
  for (const name of allowedCFNames) {
    const delay = await getDelay(name);
    console.log(`CF Node [${name}]: router live delay = ${delay} ms`);
    if (delay > 0 && delay <= 200) {
      validCFNames.push(name);
    }
  }

  // Fallback to allowedCFNames if router delay check timed out during restart
  const finalCFNames = validCFNames.length > 0 ? validCFNames : Array.from(allowedCFNames);
  console.log('\nFinal kept Cloudflare nodes count:', finalCFNames.length);
  console.log('Final kept Cloudflare nodes:', finalCFNames);

  // Write allowed list to a temp file for generate_new_yaml.js to read
  fs.writeFileSync('valid_cf_nodes.json', JSON.stringify(finalCFNames, null, 2));
}

run().catch(console.error);
