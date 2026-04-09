const bcrypt = require('bcryptjs');

(async () => {
  const plain = process.argv[2] || 'Password@123';
  const hash = await bcrypt.hash(plain, 10);
  console.log(hash);
})();
