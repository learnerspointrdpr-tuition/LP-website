const fetch = global.fetch;

(async () => {
  const base = process.env.BASE_URL || 'http://localhost:3000';

  const health = await fetch(`${base}/api/health`).then(r => r.json());
  console.log('health:', health);

  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@learnerspoint.edu',
      password: 'Password@123',
      role: 'admin'
    })
  }).then(r => r.json());

  console.log('login user:', login.user);
  console.log('token present:', Boolean(login.token));
})();
