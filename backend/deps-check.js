const required = [
  'express',
  'cors',
  'bcryptjs',
  'jsonwebtoken',
  'xlsx',
  'nodemailer'
];

const missing = [];
for (const pkg of required) {
  try {
    require.resolve(pkg);
  } catch {
    missing.push(pkg);
  }
}

if (missing.length) {
  console.error('\n[Dependency Error] Missing backend packages:');
  for (const pkg of missing) console.error(` - ${pkg}`);
  console.error('\nRun these commands from the backend folder:');
  console.error('  npm install');
  console.error('  npm start');
  process.exit(1);
}

console.log('Dependency check passed.');
 