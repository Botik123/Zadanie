const { body, param, validationResult } = require('express-validator');

// Middleware для обработки ошибок валидации
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }
  
  const extractedErrors = [];
  errors.array().map(err => extractedErrors.push({ [err.path]: err.msg }));

  return res.status(422).json({
    success: false,
    errors: extractedErrors,
  });
};

// Валидация для пользователей
const userValidationRules = () => {
  return [
    body('username')
      .notEmpty().withMessage('Имя пользователя обязательно')
      .isLength({ min: 3, max: 30 }).withMessage('Имя пользователя должно быть от 3 до 30 символов')
      .matches(/^[a-zA-Z0-9_]+$/).withMessage('Имя пользователя может содержать только буквы, цифры и подчеркивания'),
    
    body('email')
      .notEmpty().withMessage('Email обязателен')
      .isEmail().withMessage('Неверный формат email')
      .normalizeEmail(),
    
    body('password')
      .notEmpty().withMessage('Пароль обязателен')
      .isLength({ min: 6 }).withMessage('Пароль должен быть минимум 6 символов')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Пароль должен содержать хотя бы одну заглавную букву, одну строчную букву и одну цифру'),
  ];
};

// Валидация для задач
const taskValidationRules = () => {
  return [
    body('title')
      .notEmpty().withMessage('Заголовок обязателен')
      .isLength({ min: 3, max: 100 }).withMessage('Заголовок должен быть от 3 до 100 символов'),
    
    body('description')
      .optional()
      .isLength({ max: 500 }).withMessage('Описание не должно превышать 500 символов'),
    
    body('status')
      .optional()
      .isIn(['pending', 'in_progress', 'completed']).withMessage('Неверный статус'),
    
    body('priority')
      .optional()
      .isIn(['low', 'medium', 'high']).withMessage('Неверный приоритет'),
  ];
};

// Валидация для проектов
const projectValidationRules = () => {
  return [
    body('name')
      .notEmpty().withMessage('Название проекта обязательно')
      .isLength({ min: 3, max: 50 }).withMessage('Название должно быть от 3 до 50 символов'),
    
    body('description')
      .optional()
      .isLength({ max: 300 }).withMessage('Описание не должно превышать 300 символов'),
  ];
};

// Валидация ID
const idValidationRules = () => {
  return [
    param('id')
      .isInt({ min: 1 }).withMessage('ID должен быть положительным числом')
      .toInt(),
  ];
};

module.exports = {
  validate,
  userValidationRules,
  taskValidationRules,
  projectValidationRules,
  idValidationRules,
};