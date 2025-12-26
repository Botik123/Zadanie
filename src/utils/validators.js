const { body, param, query } = require('express-validator');

// Сначала объявляем все валидаторы для аутентификации
const authValidators = {
  register: [
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Пожалуйста, введите корректный email'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Пароль должен содержать минимум 6 символов'),
    body('fullName')
      .trim()
      .notEmpty()
      .withMessage('Имя обязательно')
      .isLength({ min: 2 })
      .withMessage('Имя должно содержать минимум 2 символа')
  ],
  
  login: [
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Пожалуйста, введите корректный email'),
    body('password')
      .notEmpty()
      .withMessage('Пароль обязателен')
  ],
  
  updateProfile: [
    body('fullName')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Имя не может быть пустым'),
    body('department')
      .optional()
      .trim(),
    body('position')
      .optional()
      .trim()
  ]
};

// ВАЖНО: Сначала создаем базовые валидаторы для ресурсов
// которые потом будем использовать в updateResource
const createResourceValidators = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Название ресурса обязательно')
    .isLength({ min: 3, max: 100 })
    .withMessage('Название должно быть от 3 до 100 символов'),
  body('type')
    .isIn(['conference_room', 'photographer', 'equipment', 'vehicle', 'other'])
    .withMessage('Неверный тип ресурса'),
  body('location')
    .optional()
    .trim(),
  body('capacity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Вместимость должна быть положительным числом'),
  body('description')
    .optional()
    .trim(),
  body('availability.workingHours.start')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Неверный формат времени начала (HH:mm)'),
  body('availability.workingHours.end')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Неверный формат времени окончания (HH:mm)')
];

// Теперь объявляем resourceValidators, используя createResourceValidators
const resourceValidators = {
  createResource: createResourceValidators,
  
  updateResource: [
    param('id')
      .isMongoId()
      .withMessage('Неверный формат идентификатора ресурса'),
    // Используем ранее объявленные валидаторы
    ...createResourceValidators.map(validator => validator.optional())
  ],
  
  getResources: [
    query('type')
      .optional()
      .isIn(['conference_room', 'photographer', 'equipment', 'vehicle', 'other']),
    query('location')
      .optional()
      .trim(),
    query('availableFrom')
      .optional()
      .isISO8601()
      .withMessage('Неверный формат даты (используйте ISO формат)'),
    query('availableTo')
      .optional()
      .isISO8601()
      .withMessage('Неверный формат даты (используйте ISO формат)')
  ]
};

// Аналогично для bookingValidators
const createBookingValidators = [
  body('resourceId')
    .isMongoId()
    .withMessage('Неверный формат идентификатора ресурса'),
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Название бронирования обязательно')
    .isLength({ min: 3, max: 100 })
    .withMessage('Название должно быть от 3 до 100 символов'),
  body('startTime')
    .isISO8601()
    .withMessage('Неверный формат даты начала (используйте ISO формат)')
    .custom((value) => {
      const date = new Date(value);
      return date > new Date();
    })
    .withMessage('Дата начала должна быть в будущем'),
  body('endTime')
    .isISO8601()
    .withMessage('Неверный формат даты окончания (используйте ISO формат)')
    .custom((value, { req }) => {
      return new Date(value) > new Date(req.body.startTime);
    })
    .withMessage('Дата окончания должна быть позже даты начала'),
  body('description')
    .optional()
    .trim(),
  body('participants')
    .optional()
    .isArray()
    .withMessage('Участники должны быть массивом'),
  body('participants.*.email')
    .optional()
    .isEmail()
    .withMessage('Неверный формат email участника')
];

const bookingValidators = {
  createBooking: createBookingValidators,
  
  updateBooking: [
    param('id')
      .isMongoId()
      .withMessage('Неверный формат идентификатора бронирования'),
    body('title')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Название не может быть пустым'),
    body('startTime')
      .optional()
      .isISO8601()
      .withMessage('Неверный формат даты начала'),
    body('endTime')
      .optional()
      .isISO8601()
      .withMessage('Неверный формат даты окончания')
  ],
  
  checkAvailability: [
    query('resourceId')
      .isMongoId()
      .withMessage('Неверный формат идентификатора ресурса'),
    query('startTime')
      .isISO8601()
      .withMessage('Неверный формат даты начала'),
    query('endTime')
      .isISO8601()
      .withMessage('Неверный формат даты окончания')
  ]
};

module.exports = {
  authValidators,
  resourceValidators,
  bookingValidators
};