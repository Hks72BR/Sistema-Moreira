const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');

const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const refreshToken = cfg.tokens.refresh_token;

function getFreshAccessToken() {
  return new Promise((resolve, reject) => {
    const postData = new URLSearchParams({
      refresh_token: refreshToken,
      client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
      client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
      grant_type: 'refresh_token',
    }).toString();

    const req = https.request('https://www.googleapis.com/oauth2/v3/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data).access_token));
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

function queryBudgets(token) {
  return new Promise((resolve, reject) => {
    const url = `https://firestore.googleapis.com/v1/projects/moreira-direcoes/databases/(default)/documents/companies/moreira/budgets?pageSize=10`;
    const req = https.request(url, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.end();
  });
}

function getClientDoc(token, clientId) {
  return new Promise((resolve, reject) => {
    const url = `https://firestore.googleapis.com/v1/projects/moreira-direcoes/databases/(default)/documents/companies/moreira/clients/${clientId}`;
    const req = https.request(url, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  const token = await getFreshAccessToken();
  const res = await queryBudgets(token);
  console.log('Budgets found:', res.documents ? res.documents.length : 0);
  if (!res.documents) {
    console.log(res);
    return;
  }
  for (const doc of res.documents) {
    const fields = doc.fields || {};
    const id = doc.name.split('/').pop();
    const code = fields.code?.stringValue;
    const client_name = fields.client_name?.stringValue || fields.clientName?.stringValue;
    const client_id = fields.client_id?.stringValue || fields.clientId?.stringValue;
    const client_address = fields.client_address?.stringValue;
    console.log(`\nBudget [${id}] Code: ${code}`);
    console.log(` - client_name: ${client_name}`);
    console.log(` - client_id: ${client_id}`);
    console.log(` - client_address in budget: "${client_address}"`);

    if (client_id) {
      const cRes = await getClientDoc(token, client_id);
      if (cRes.fields) {
        console.log(` - Client doc [${client_id}]:`);
        console.log(`    name: ${cRes.fields.name?.stringValue}`);
        console.log(`    address: ${cRes.fields.address?.stringValue}`);
        console.log(`    neighborhood: ${cRes.fields.neighborhood?.stringValue}`);
        console.log(`    city: ${cRes.fields.city?.stringValue}`);
        console.log(`    state: ${cRes.fields.state?.stringValue}`);
        console.log(`    phone: ${cRes.fields.phone?.stringValue}`);
      } else {
        console.log(` - Client doc [${client_id}] NOT FOUND:`, cRes.error?.message);
      }
    }
  }
}

main().catch(console.error);
