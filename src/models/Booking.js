const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Пользователь обязателен']
  },
  resource: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Resource',
    required: [true, 'Ресурс обязателен']
  },
  title: {
    type: String,
    required: [true, 'Название бронирования обязательно'],
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  startTime: {
    type: Date,
    required: [true, 'Время начала обязательно']
  },
  endTime: {
    type: Date,
    required: [true, 'Время окончания обязательно']
  },
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    email: {
      type: String,
      lowercase: true,
      trim: true
    },
    name: {
      type: String,
      trim: true
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'tentative'],
      default: 'pending'
    }
  }],
  // Статус бронирования
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'],
    default: 'confirmed'
  },
  // Причина отмены (если статус cancelled)
  cancellationReason: {
    type: String,
    trim: true
  },
  // Настройки повторения
  recurrence: {
    pattern: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly', 'custom'],
      default: 'none'
    },
    interval: {
      type: Number,
      default: 1
    },
    endDate: {
      type: Date
    },
    occurrences: {
      type: Number
    },
    daysOfWeek: [{
      type: Number // 0-6 (воскресенье-суббота)
    }]
  },
  // Метод уведомления о бронировании
  notifiedVia: [{
    type: String,
    enum: ['email', 'calendar', 'push']
  }],
  // Внешние идентификаторы для синхронизации с календарями
  externalIds: {
    googleCalendar: String,
    outlookCalendar: String,
    icsUid: String
  },
  metadata: {
    ipAddress: String,
    userAgent: String,
    createdVia: {
      type: String,
      enum: ['web', 'mobile', 'api', 'import'],
      default: 'web'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Индексы для оптимизации поиска и предотвращения конфликтов
bookingSchema.index({ resource: 1, startTime: 1, endTime: 1 });
bookingSchema.index({ user: 1, startTime: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ startTime: 1 });
bookingSchema.index({ 'participants.user': 1 });

// Составной индекс для проверки пересечений бронирований
bookingSchema.index({ 
  resource: 1, 
  startTime: 1, 
  endTime: 1, 
  status: { $in: ['confirmed', 'pending'] } 
});

// Предварительная валидация для проверки конфликтов
bookingSchema.pre('save', async function(next) {
  // Проверяем, что время окончания позже времени начала
  if (this.endTime <= this.startTime) {
    return next(new Error('Время окончания должно быть позже времени начала'));
  }

  // Проверяем длительность бронирования
  const durationMinutes = (this.endTime - this.startTime) / (1000 * 60);
  const resource = await mongoose.model('Resource').findById(this.resource);
  
  if (resource) {
    if (durationMinutes < resource.availability.minBookingDuration) {
      return next(new Error(`Минимальная длительность бронирования: ${resource.availability.minBookingDuration} минут`));
    }
    
    const durationHours = durationMinutes / 60;
    if (durationHours > resource.availability.maxBookingDuration) {
      return next(new Error(`Максимальная длительность бронирования: ${resource.availability.maxBookingDuration} часов`));
    }
  }

  next();
});

// Статический метод для проверки доступности
bookingSchema.statics.checkAvailability = async function(resourceId, startTime, endTime, excludeBookingId = null) {
  const query = {
    resource: resourceId,
    status: { $in: ['confirmed', 'pending'] },
    $or: [
      // Существующее бронирование начинается во время запрашиваемого
      { startTime: { $gte: startTime, $lt: endTime } },
      // Существующее бронирование заканчивается во время запрашиваемого
      { endTime: { $gt: startTime, $lte: endTime } },
      // Существующее бронирование полностью содержит запрашиваемое
      { startTime: { $lte: startTime }, endTime: { $gte: endTime } },
      // Запрашиваемое бронирование полностью содержит существующее
      { startTime: { $gte: startTime }, endTime: { $lte: endTime } }
    ]
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  const conflictingBookings = await this.find(query);
  return conflictingBookings.length === 0;
};

// Виртуальное поле для длительности
bookingSchema.virtual('duration').get(function() {
  return this.endTime - this.startTime;
});

// Виртуальное поле для форматированной длительности
bookingSchema.virtual('durationFormatted').get(function() {
  const durationMs = this.endTime - this.startTime;
  const hours = Math.floor(durationMs / (1000 * 60 * 60));
  const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours === 0) {
    return `${minutes} мин`;
  } else if (minutes === 0) {
    return `${hours} ч`;
  }
  return `${hours} ч ${minutes} мин`;
});

module.exports = mongoose.model('Booking', bookingSchema);