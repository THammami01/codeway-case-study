// Usage: npm run create-admin -- <email> <password>
import { getFirebase } from '@codeway/server';
import { ensureAdmin } from '../admins.ts';

const [email, password] = process.argv.slice(2);
if (email === undefined || password === undefined) {
  console.error('Usage: npm run create-admin -- <email> <password>');
  process.exit(1);
}

const admin = await ensureAdmin(getFirebase().auth, email, password);
console.log(`${admin.email ?? email} can now sign in to the panel as an admin.`);
