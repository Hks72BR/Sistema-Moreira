const admin = require('firebase-admin');
const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

// Try to initialize admin or use the existing firebase config
const app = admin.initializeApp({
  projectId: 'moreira-direcoes-app'
});

const db = admin.firestore();

async function inspect() {
  const budgetsSnap = await db.collection('companies').doc('moreira-direcoes').collection('budgets').limit(5).get();
  console.log(`Found ${budgetsSnap.size} budgets.`);
  for (const doc of budgetsSnap.docs) {
    const data = doc.data();
    console.log('Budget:', doc.id, {
      code: data.code,
      client_name: data.client_name,
      client_id: data.client_id || data.clientId,
      client_address: data.client_address,
      client_neighborhood: data.client_neighborhood,
      client_city: data.client_city,
      client_state: data.client_state,
    });
    const cid = data.client_id || data.clientId;
    if (cid) {
      const cDoc = await db.collection('companies').doc('moreira-direcoes').collection('clients').doc(cid).get();
      if (cDoc.exists) {
        const cd = cDoc.data();
        console.log('  -> Client Doc:', cid, {
          name: cd.name,
          address: cd.address,
          neighborhood: cd.neighborhood,
          city: cd.city,
          state: cd.state,
          phone: cd.phone
        });
      } else {
        console.log('  -> Client Doc DOES NOT EXIST:', cid);
      }
    }
  }
}

inspect().then(() => process.exit(0)).catch(e => {
  console.error(e);
  process.exit(1);
});

