const jwt = require('jsonwebtoken');
const User = require('../models/User');

class AuthController {
  // Регистрация пользователя
  async register(req, res) {
    try {
      const { email, password, fullName, department, position } = req.body;

      // Проверяем, существует ли пользователь
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          error: 'Пользователь с таким email уже существует'
        });
      }

      // Создаем пользователя
      const user = await User.create({
        email,
        password,
        fullName,
        department,
        position
      });

      // Генерируем JWT токен
      const token = jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN }
      );

      res.status(201).json({
        success: true,
        message: 'Регистрация прошла успешно',
        data: {
          user: {
            id: user._id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            department: user.department,
            position: user.position
          },
          token
        }
      });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при регистрации'
      });
    }
  }

  // Вход в систему
  async login(req, res) {
    try {
      const { email, password } = req.body;

      // Находим пользователя
      const user = await User.findOne({ email }).select('+password');
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Неверные учетные данные'
        });
      }

      // Проверяем активность аккаунта
      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          error: 'Ваш аккаунт деактивирован'
        });
      }

      // Проверяем пароль
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          error: 'Неверные учетные данные'
        });
      }

      // Генерируем JWT токен
      const token = jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN }
      );

      res.json({
        success: true,
        message: 'Вход выполнен успешно',
        data: {
          user: {
            id: user._id,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            department: user.department,
            position: user.position
          },
          token
        }
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при входе в систему'
      });
    }
  }

  // Получение профиля пользователя
  async getProfile(req, res) {
    try {
      const user = await User.findById(req.user._id)
        .populate('bookings', 'title startTime endTime resource status')
        .select('-password');

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'Пользователь не найден'
        });
      }

      res.json({
        success: true,
        data: { user }
      });
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при получении профиля'
      });
    }
  }

  // Обновление профиля
  async updateProfile(req, res) {
    try {
      const updates = req.body;
      const allowedUpdates = ['fullName', 'department', 'position', 'notificationPreferences'];
      
      // Фильтруем разрешенные поля
      const filteredUpdates = {};
      Object.keys(updates).forEach(key => {
        if (allowedUpdates.includes(key)) {
          filteredUpdates[key] = updates[key];
        }
      });

      const user = await User.findByIdAndUpdate(
        req.user._id,
        filteredUpdates,
        { new: true, runValidators: true }
      ).select('-password');

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'Пользователь не найден'
        });
      }

      res.json({
        success: true,
        message: 'Профиль успешно обновлен',
        data: { user }
      });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при обновлении профиля'
      });
    }
  }

  // Выход из системы (на клиенте)
  async logout(req, res) {
    // В JWT нет серверного логаута, токен удаляется на клиенте
    res.json({
      success: true,
      message: 'Выход выполнен успешно'
    });
  }

  // Обновление токена
  async refreshToken(req, res) {
    try {
      const token = jwt.sign(
        { userId: req.user._id },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN }
      );

      res.json({
        success: true,
        data: { token }
      });
    } catch (error) {
      console.error('Refresh token error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка обновления токена'
      });
    }
  }
}

module.exports = new AuthController();