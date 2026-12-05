const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'requests.json');
const REVIEWS_FILE = path.join(DATA_DIR, 'reviews.json');

// Обеспечиваем наличие директории и файлов данных
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf-8');
}
if (!fs.existsSync(REVIEWS_FILE)) {
  // Начальные отзывы
  const initialReviews = [
    {
      id: '1',
      name: 'Елена С.',
      city: 'г. Поворино',
      rating: 5,
      text: '«Прошла продвинутый курс БЭМ. Боли в спинном отделе и пояснице ушли полностью! Удивительно, как один сеанс действительно дает ощущение, будто прошел полноценный интенсивный курс. Огромная благодарность!»',
      date: 'Ноябрь 2026',
      createdAt: new Date('2026-11-15').toISOString()
    },
    {
      id: '2',
      name: 'Михаил В.',
      city: 'г. Поворино',
      rating: 5,
      text: '«Пробовал термоинфракрасный и ревитализирующий массаж стоп. Мышечный тонус вернулся, сон стал глубоким и спокойным. Очень здорово, что у нас в Поворино есть такой уровень!»',
      date: 'Ноябрь 2026',
      createdAt: new Date('2026-11-22').toISOString()
    },
    {
      id: '3',
      name: 'Ольга П.',
      city: 'г. Поворино',
      rating: 5,
      text: '«Массаж лица дает невероятный эффект уже после первого посещения. Овал подтянулся, кожа светится! Купила сразу абонемент со скидкой. Записываюсь всегда по телефону, очень удобно.»',
      date: 'Декабрь 2026',
      createdAt: new Date('2026-12-01').toISOString()
    }
  ];
  fs.writeFileSync(REVIEWS_FILE, JSON.stringify(initialReviews, null, 2), 'utf-8');
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Статические файлы (раздача фронтенда)
app.use(express.static(__dirname));

// Хелпер отправки уведомления в Telegram
async function sendTelegramNotification(type, data) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) return;

  let message = '';
  if (type === 'booking') {
    const { name, phone, service, comment } = data;
    message = `🔔 *Новая заявка с сайта "Центр ЗдоровьЯ"*!\n\n` +
      `👤 *Имя:* ${name}\n` +
      `📞 *Телефон:* ${phone}\n` +
      `💆 *Услуга:* ${service || 'Не указана'}\n` +
      `💬 *Комментарий:* ${comment || '—'}\n` +
      `📅 *Дата:* ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}`;
  } else if (type === 'review') {
    const { name, city, rating, text } = data;
    message = `⭐ *Новый отзыв на сайте "Центр ЗдоровьЯ"*!\n\n` +
      `👤 *Имя:* ${name} (${city || 'г. Поворино'})\n` +
      `⭐ *Оценка:* ${rating}/5\n` +
      `💬 *Текст:* "${text}"\n` +
      `📅 *Дата:* ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}`;
  }

  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'Markdown' })
    });
  } catch (err) {
    console.error('Ошибка Telegram API:', err.message);
  }
}

// === ROUTES ===

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Центр ЗдоровьЯ API', timestamp: new Date().toISOString() });
});

app.get('/api/info', (req, res) => {
  res.json({
    name: 'Центр ЗдоровьЯ',
    city: 'г. Поворино',
    address: 'ул. Советская, д. 31',
    phone: '+7 (980) 340-79-15',
    discount: 'Скидка 25% на первую процедуру',
    prices: [
      { id: 'bem-base', name: 'Биоэнергетический массаж тела (базовый)', price: 2000 },
      { id: 'bem-adv', name: 'Биоэнергетический массаж всего тела (продвинутый)', price: 3000 },
      { id: 'face', name: 'Массаж лица (омоложение, выравнивание)', price: 2000 },
      { id: 'thermo', name: 'Термоинфракрасный массаж', price: 1500 },
      { id: 'revit', name: 'Ревитализирующий массаж (стопы/EMS)', price: 1500 },
      { id: 'zones', name: 'Проработка отдельных зон', price: 1500 }
    ]
  });
});

// Получение списка всех отзывов
app.get('/api/reviews', (req, res) => {
  try {
    const reviews = JSON.parse(fs.readFileSync(REVIEWS_FILE, 'utf-8'));
    // Сортируем от новых к старым
    reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, reviews });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Не удалось загрузить отзывы.' });
  }
});

// Добавление нового отзыва
app.post('/api/reviews', async (req, res) => {
  try {
    const { name, city, rating, text } = req.body;

    if (!name || !text || !rating) {
      return res.status(400).json({
        success: false,
        error: 'Пожалуйста, заполните имя, текст отзыва и поставьте оценку.'
      });
    }

    const cleanName = name.trim();
    const cleanCity = (city || 'г. Поворино').trim();
    const cleanText = text.trim();
    const numRating = parseInt(rating, 10) || 5;

    const now = new Date();
    const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    const dateStr = `${months[now.getMonth()]} ${now.getFullYear()}`;

    const newReview = {
      id: Date.now().toString(),
      name: cleanName,
      city: cleanCity,
      rating: Math.min(5, Math.max(1, numRating)),
      text: cleanText,
      date: dateStr,
      createdAt: now.toISOString()
    };

    const reviews = JSON.parse(fs.readFileSync(REVIEWS_FILE, 'utf-8'));
    reviews.push(newReview);
    fs.writeFileSync(REVIEWS_FILE, JSON.stringify(reviews, null, 2), 'utf-8');

    console.log(`[+] Новый отзыв добавлен от ${cleanName} (${numRating}★)`);
    sendTelegramNotification('review', newReview);

    return res.status(201).json({
      success: true,
      message: 'Спасибо! Ваш отзыв успешно добавлен.',
      review: newReview
    });

  } catch (error) {
    console.error('Ошибка при добавлении отзыва:', error);
    return res.status(500).json({ success: false, error: 'Ошибка сервера при сохранении отзыва.' });
  }
});

// Создание новой заявки
app.post('/api/call-request', async (req, res) => {
  try {
    const { name, phone, service, comment } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ success: false, error: 'Пожалуйста, укажите имя и номер телефона.' });
    }

    const newRequest = {
      id: Date.now().toString(),
      name: name.trim(),
      phone: phone.trim(),
      service: service || 'Консультация',
      comment: comment || '',
      createdAt: new Date().toISOString()
    };

    const fileData = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    fileData.push(newRequest);
    fs.writeFileSync(DATA_FILE, JSON.stringify(fileData, null, 2), 'utf-8');

    console.log(`[+] Новая заявка получена от ${newRequest.name} (${newRequest.phone})`);
    sendTelegramNotification('booking', newRequest);

    return res.status(201).json({
      success: true,
      message: 'Заявка успешно принята! Администратор свяжется с вами.'
    });
  } catch (error) {
    console.error('Ошибка при обработке заявки:', error);
    return res.status(500).json({ success: false, error: 'Ошибка на сервере.' });
  }
});

// Админка: заявки
app.get('/api/admin/requests', (req, res) => {
  const adminKey = req.headers['x-admin-key'] || req.query.key;
  if (adminKey !== (process.env.ADMIN_SECRET_KEY || 'admin123')) {
    return res.status(403).json({ success: false, error: 'Доступ запрещен.' });
  }
  const requests = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  res.json({ success: true, count: requests.length, requests });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 Сервер "Центр ЗдоровьЯ" запущен!`);
  console.log(`📍 Локальный адрес: http://localhost:${PORT}`);
  console.log(`📞 Поворино, ул. Советская, д. 31 | +7 (980) 340-79-15`);
  console.log(`==================================================`);
});
