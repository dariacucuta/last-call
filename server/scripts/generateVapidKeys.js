// Creates server/.env with a fresh pair of VAPID keys (needed for push notifications).
// Run with: npm run vapid   (it also runs automatically after npm install)
//
// VAPID keys prove to the browser's push service (Google, Microsoft, Mozilla...)
// that the notifications really come from OUR server. The private key is a
// secret, so .env is in .gitignore and never committed.
//
// If .env already has keys, nothing changes: regenerating them would break
// every subscription that was made with the old keys.
//
// For the internet (Render): run  npm --prefix server run vapid:print
// It only PRINTS a new pair; paste them into Render's environment variables.
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');

if (process.argv.includes('--print')) {
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  console.log('Paste these into Render -> Environment (keep the private key secret!):');
  console.log('');
  console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
  console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
  process.exit(0);
}

// On a server like Render the keys are environment variables: no .env file needed
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  console.log('VAPID keys come from the environment variables, no server/.env needed.');
  process.exit(0);
}

const envPath = path.join(__dirname, '..', '.env');
const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

if (/^VAPID_PUBLIC_KEY=.+/m.test(existing) && /^VAPID_PRIVATE_KEY=.+/m.test(existing)) {
  console.log('VAPID keys already exist in server/.env, keeping them.');
  process.exit(0);
}

const { publicKey, privateKey } = webpush.generateVAPIDKeys();

// Keep any other lines the file already had, replace the VAPID ones
const otherLines = existing
  .split(/\r?\n/)
  .filter((line) => line.trim() !== '' && !line.startsWith('VAPID_'));

const lines = [
  ...(otherLines.length ? otherLines : ['PORT=3000']),
  `VAPID_PUBLIC_KEY=${publicKey}`,
  `VAPID_PRIVATE_KEY=${privateKey}`,
  // The push services want a way to contact the app's owner. Any mailto: works for a demo.
  'VAPID_SUBJECT=mailto:admin@example.com'
];

fs.writeFileSync(envPath, lines.join('\n') + '\n');
console.log('Created VAPID keys in server/.env');
