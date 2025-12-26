const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    // Получаем токен из заголовка
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Требуется аутентификация. Пожалуйста, войдите в систему.'
      });
    }

    // Верифицируем токен
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Находим пользователя
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Пользователь не найден'
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        error: 'Ваш аккаунт деактивирован'
      });
    }

    // Добавляем пользователя и токен в запрос
    req.user = user;
    req.token = token;
    
    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Недействительный токен'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Срок действия токена истек'
      });
    }
    
    res.status(500).json({
      success: false,
      error: 'Ошибка аутентификации'
    });
  }
};

const checkRole = (roles) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Требуется аутентификация'
        });
      }

      if (!roles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          error: 'Недостаточно прав для выполнения этого действия'
        });
      }

      next();
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Ошибка проверки прав'
      });
    }
  };
};

module.exports = { auth, checkRole };