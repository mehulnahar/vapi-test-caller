const express = require('express');
const path = require('path');
const app = express();

const PORT           = process.env.PORT           || 3000;
const BACKEND_URL    = process.env.BACKEND_URL    || 'https://backend-api-production-990c.up.railway.app';
const ADMIN_EMAIL    = process.env.ADMIN_EMAIL    || 'admin@mindcrew.tech';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Mindcrew@2026!';
const VAPI_PRIVATE_KEY = process.env.VAPI_PRIVATE_KEY || 'c640cc8d-fd5c-4dd8-a29f-537d89beb9d8';
const VAPI_PUBLIC_KEY  = process.env.VAPI_PUBLIC_KEY  || '0725b2dd-f1b6-47a8-b309-d1a30ee355c4';
const ASSISTANT_ID     = process.env.ASSISTANT_ID     || '1bb4bc33-1605-44ee-87a3-259bee1a50e9';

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
  tokenExpiry = Date.now() + 25 * 60 * 1000;
  return cachedToken;
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Config: exposes non-secret keys to frontend ───────────────────────────────
app.get('/api/config', (req, res) => {
  res.json({ vapiPublicKey: VAPI_PUBLIC_KEY, assistantId: ASSISTANT_ID });
});

// ── Latest calls from AI receptionist backend ─────────────────────────────────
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

// ── List Vapi phone numbers ────────────────────────────────────────────────────
app.get('/api/vapi/phone-numbers', async (req, res) => {
  try {
    const resp = await fetch('https://api.vapi.ai/phone-number', {
      headers: { Authorization: `Bearer ${VAPI_PRIVATE_KEY}` },
    });
    const data = await resp.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Initiate outbound phone call via Vapi REST API ────────────────────────────
app.post('/api/call', async (req, res) => {
  try {
    const { phoneNumberId, toNumber, assistantId } = req.body;
    if (!phoneNumberId || !toNumber || !assistantId) {
      return res.status(400).json({ error: 'phoneNumberId, toNumber, and assistantId are required' });
    }
    const resp = await fetch('https://api.vapi.ai/call/phone', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${VAPI_PRIVATE_KEY}`,
      },
      body: JSON.stringify({
        phoneNumberId,
        customer: { number: toNumber },
        assistantId,
      }),
    });
    const data = await resp.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Get Vapi call status by call ID ───────────────────────────────────────────
app.get('/api/call/:callId', async (req, res) => {
  try {
    const resp = await fetch(`https://api.vapi.ai/call/${req.params.callId}`, {
      headers: { Authorization: `Bearer ${VAPI_PRIVATE_KEY}` },
    });
    const data = await resp.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🏥 AI Receptionist Test Caller running on http://localhost:${PORT}`);
});
