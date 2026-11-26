const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');

const projectId = 'demo-moreira';
const email = 'admin@moreira.test';
const password = 'MoreiraDev123!';
const name = 'Administrador de Teste';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';

const app = initializeApp({ projectId });
const auth = getAuth(app);

async function seedAdmin() {
  let user;

  try {
    user = await auth.getUserByEmail(email);
    user = await auth.updateUser(user.uid, { password, displayName: name });
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    user = await auth.createUser({ email, password, displayName: name });
  }

  await getFirestore(app)
    .doc(`companies/moreira/users/${user.uid}`)
    .set({
      username: email,
      name,
      role: 'admin',
      active: 1,
      createdAt: FieldValue.serverTimestamp(),
    }, { merge: true });

  await getFirestore(app)
    .doc('companies/moreira/security/finance')
    .set({
      salt: 'e7a9c4b1f2d80356a1c8e9b472d10f3a',
      pinHash: '9c5f8eb32bf9c65c18869e6f5c3d892dba2ea040ab51e7e233902a8146221a2a',
      algorithm: 'SHA-256',
      timeoutSeconds: 180,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

  console.log(`Emulator admin ready: ${email} (${user.uid})`);
}

seedAdmin()
  .catch((error) => {
    console.error('Failed to seed the local emulator admin:', error);
    process.exitCode = 1;
  })
  .finally(() => app.delete());
