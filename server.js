const express = require('express');
const bodyParser = require('body-parser');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true, charset: 'utf-8' }));
app.use(express.json({ charset: 'utf-8' }));
app.use(express.static('public'));

const DATA_FILE = path.join(__dirname, 'guests.json');

function getGuests() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
  }
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

function saveGuests(guests) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(guests, null, 2));
}

app.get('/', (req, res) => {
  res.render('index');
});

app.post('/generate', async (req, res) => {
  const name = req.body.name?.trim();
  if (!name) return res.redirect('/');

  const id = uuidv4();
  const guests = getGuests();
  guests.push({ id, name, createdAt: new Date().toISOString() });
  saveGuests(guests);

  const host = req.get('host');
  const protocol = req.protocol;
  const url = `${protocol}://${host}/guest/${id}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(url);
    res.render('generate', { name, url, qrDataUrl });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error generating QR code');
  }
});

app.get('/guest/:id', (req, res) => {
  const guests = getGuests();
  const guest = guests.find(g => g.id === req.params.id);
  if (!guest) {
    return res.status(404).render('404');
  }
  res.render('guest', { guest });
});

const PORT = process.env.PORT || 3000;
const os = require('os');
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}
const LOCAL_IP = getLocalIP();
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  console.log(`  Network: http://${LOCAL_IP}:${PORT}`);
});
