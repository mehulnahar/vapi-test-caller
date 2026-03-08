const express = require('express');
const path = require('path');
const app = express();

const PORT = process.env.PORT || 3000;
const BACKEND_URL = process.env.BACKEND_URL || 'https://backend-api-production-990c.up.railway.app';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@mindcrew.tech';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Mindcrew@2026!';

let cachedToken = null;
let tokenExpiry = 0;

async function getAdminToken() {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const resp = await fetch(`${BACKEND_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  const data = await resp.json();
  if (!data.access_token) throw new Error('Login failed: ' + JSON.stringify(data));
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + 25 * 60 * 1000; // cache 25 min
  return cachedToken;
}

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

// Proxy: latest calls from AI receptionist backend
app.get('/api/latest-calls', async (req, res) => {
  try {
    const token = await getAdminToken();
    const resp = await fetch(`${BACKEND_URL}/api/webhooks/calls?per_page=5&page=1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json();
    res.json(data);
  } catch (err) {
    console.error('Error fetching calls:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🏥 AI Receptionist Test Caller running on http://localhost:${PORT}`);
});
