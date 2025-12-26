const express = require('express');
const router = express.Router();

// Тестовые пользователи (временное хранилище в памяти)
const users = [
  { 
    id: 1, 
    email: 'test@example.com', 
    password: '123456', 
    fullName: 'Тестовый Пользователь',
    role: 'admin',
    department: 'IT',
    createdAt: new Date().toISOString()
  }
];

// Главная страница аутентификации
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'API аутентификации работает!',
    endpoints: {
      register: 'POST /register',
      login: 'POST /login',
      profile: 'GET /profile (нужен токен в заголовке Authorization: Bearer <token>)'
    },
    test_user: {
      email: 'test@example.com',
      password: '123456'
    }
  });
});

// Регистрация пользователя
router.post('/register', (req, res) => {
  try {
    const { email, password, fullName, department, position } = req.body;
    
    // Валидация
    if (!email || !password || !fullName) {
      return res.status(400).json({
        success: false,
        error: 'Email, пароль и имя обязательны'
      });
    }
    
    // Проверка, существует ли пользователь
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: 'Пользователь с таким email уже существует'
      });
    }
    
    // Создание нового пользователя
    const newUser = {
      id: users.length + 1,
      email,
      password, // ВНИМАНИЕ: В реальном приложении нужно хэшировать пароль!
      fullName,
      role: 'user',
      department: department || '',
      position: position || '',
      createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    
    // Простой токен (в реальном приложении используйте JWT)
    const token = `user-token-${newUser.id}`;
    
    res.status(201).json({
      success: true,
      message: 'Пользователь успешно зарегистрирован',
      data: {
        user: {
          id: newUser.id,
          email: newUser.email,
          fullName: newUser.fullName,
          role: newUser.role,
          department: newUser.department
        },
        token
      }
    });
  } catch (error) {
    console.error('Ошибка регистрации:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при регистрации'
    });
  }
});

// Вход в систему
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email и пароль обязательны'
      });
    }
    
    // Поиск пользователя
    const user = users.find(u => u.email === email && u.password === password);
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Неверный email или пароль'
      });
    }
    
    // Простой токен (в реальном приложении используйте JWT)
    const token = `user-token-${user.id}`;
    
    res.json({
      success: true,
      message: 'Вход выполнен успешно',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          department: user.department,
          position: user.position
        }
      }
    });
  } catch (error) {
    console.error('Ошибка входа:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при входе в систему'
    });
  }
});

// Получение профиля (требуется токен)
router.get('/profile', (req, res) => {
  try {
    // Простая проверка токена (в реальном приложении проверяйте JWT)
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Требуется авторизация. Добавьте заголовок Authorization: Bearer <token>'
      });
    }
    
    const token = authHeader.split(' ')[1];
    const userId = parseInt(token.replace('user-token-', ''));
    
    const user = users.find(u => u.id === userId);
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Недействительный токен'
      });
    }
    
    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          department: user.department,
          position: user.position,
          createdAt: user.createdAt
        }
      }
    });
  } catch (error) {
    console.error('Ошибка получения профиля:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении профиля'
    });
  }
});

// Выход (в JWT выход происходит на клиенте)
router.post('/logout', (req, res) => {
  res.json({
    success: true,
    message: 'Выход выполнен успешно (удалите токен на клиенте)'
  });
});

module.exports = router;