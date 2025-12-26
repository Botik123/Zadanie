const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Внутренняя ошибка сервера';
  let errors = err.errors;

  // Ошибки Mongoose
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Ошибка валидации';
    errors = Object.values(err.errors).map(error => ({
      field: error.path,
      message: error.message
    }));
  }

  // Ошибка дублирования уникального поля
  if (err.code === 11000) {
    statusCode = 409;
    message = 'Конфликт: запись уже существует';
    const field = Object.keys(err.keyValue)[0];
    errors = [{ field, message: `Этот ${field} уже используется` }];
  }

  // Ошибка CastError (неверный ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Неверный формат идентификатора';
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
};

module.exports = errorHandler;