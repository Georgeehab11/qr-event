const express = require('express');
const bodyParser = require('body-parser');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const { kv } = require('@vercel/kv');

const app = express();
app.set('view engine', 'ejs');
app.set('views', './views');
app.use(bodyParser.urlencoded({ extended: true, charset: 'utf-8' }));
app.use(express.json({ charset: 'utf-8' }));
app.use(express.static('public'));

async function getGuests() {
  const guests = await kv.get('guests');
  return guests || [];
}

async function saveGuests(guests) {
  await kv.set('guests', guests);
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
  const guests = await getGuests();
  const guest = guests.find(g => g.id === req.params.id);
  if (!guest) {
    return res.status(404).render('404');
  }
  res.render('guest', { guest });
});

module.exports = app;