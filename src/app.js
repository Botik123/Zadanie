const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');

dotenv.config();

const authRoutes = require('./routes/auth.routes');
const resourceRoutes = require('./routes/resource.routes');
const bookingRoutes = require('./routes/booking.routes');

// Временно отключим подключение к БД
// const connectDB = require('./config/database');

const app = express();

// Временно не подключаем БД
// connectDB();

app.use(helmet()); 
app.use(cors({
  origin: process.env.APP_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json()); 
app.use(express.urlencoded({ extended: true })); 

// Простое логирование
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

app.get('/', (req, res) => {
  res.json({
    message: 'Добро пожаловать в API системы бронирования ресурсов',
    version: '1.0.0',
    status: 'работает без базы данных',
    endpoints: {
      auth: '/api/v1/auth',
      resources: '/api/v1/resources',
      bookings: '/api/v1/bookings'
    }
  });
});

// Маршруты API
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/resources', resourceRoutes);
app.use('/api/v1/bookings', bookingRoutes);

// Тестовый маршрут
app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: 'Тестовый маршрут работает!',
    timestamp: new Date().toISOString()
  });
});

// Обработка 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Маршрут не найден'
  });
});

// Упрощённый обработчик ошибок
app.use((err, req, res, next) => {
  console.error('Ошибка:', err);
  res.status(500).json({
    success: false,
    error: 'Внутренняя ошибка сервера',
    message: err.message
  });
});

// Запуск сервера
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`✅ Сервер запущен на порту ${PORT}`);
  console.log(`🌐 API доступно по адресу: http://localhost:${PORT}`);
  console.log(`📁 Режим: ${process.env.NODE_ENV || 'development'}`);
  console.log(`💾 База данных: отключена (тестовый режим)`);
});

process.on('unhandledRejection', (err) => {
  console.error('❌ Необработанное отклонение промиса:', err);
  server.close(() => process.exit(1));
});

module.exports = app;