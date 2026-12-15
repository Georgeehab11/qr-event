const express = require('express');
const bodyParser = require('body-parser');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.set('view engine', 'ejs');
app.set('views', __dirname.replace('/api', '') + '/views');
app.use(bodyParser.urlencoded({ extended: true, charset: 'utf-8' }));
app.use(express.json({ charset: 'utf-8' }));
app.use(express.static('public'));

const KV_REST_API_URL = process.env.KV_REST_API_URL;
const KV_REST_API_TOKEN = process.env.KV_REST_API_TOKEN;

async function kvGet(key) {
  try {
    const res = await fetch(`${KV_REST_API_URL}/get/${key}`, {
      headers: { Authorization: `Bearer ${KV_REST_API_TOKEN}` }
    });
    const data = await res.json();
    if (!data.result) return [];
    return typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
  } catch (e) {
    console.error('kvGet error:', e);
    return [];
  }
}

async function kvSet(key, value) {
  try {
    const res = await fetch(`${KV_REST_API_URL}/set/${key}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${KV_REST_API_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(typeof value === 'string' ? value : JSON.stringify(value))
    });
    return res.json();
  } catch (e) {
    console.error('kvSet error:', e);
  }
}

async function getGuests() {
  try {
    const guests = await kvGet('guests');
    if (!guests) return [];
    const parsed = typeof guests === 'string' ? JSON.parse(guests) : guests;
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('getGuests error:', e);
    return [];
  }
}

async function saveGuests(guests) {
  await kvSet('guests', guests);
}

app.get('/', (req, res) => {
  res.render('index');
});

app.post('/generate', async (req, res) => {
  const name = req.body.name?.trim();
  if (!name) return res.redirect('/');

  const id = uuidv4();
  const guests = await getGuests();
  guests.push({ id, name, createdAt: new Date().toISOString() });
  await saveGuests(guests);

  const protocol = req.protocol;
  const host = req.get('host');
  const url = `${protocol}://${host}/guest/${id}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(url);
    res.render('generate', { name, url, qrDataUrl });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error generating QR code');
  }
});

app.get('/guest/:id', async (req, res) => {
  try {
    const guests = await getGuests();
    const guest = guests.find(g => g.id === req.params.id);
    if (!guest) {
      return res.status(404).render('404');
    }
    res.render('guest', { guest });
  } catch (e) {
    console.error('Guest route error:', e);
    res.status(500).send('Internal Error');
  }
});

app.get('/guests', async (req, res) => {
  try {
    const guests = await getGuests();
    res.json(guests);
  } catch (e) {
    console.error('Guests route error:', e);
    res.status(500).json({ error: 'Failed to fetch guests' });
  }
});

module.exports = app;