const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Название ресурса обязательно'],
    trim: true
  },
  type: {
    type: String,
    required: [true, 'Тип ресурса обязателен'],
    enum: ['conference_room', 'photographer', 'equipment', 'vehicle', 'other'],
    default: 'other'
  },
  description: {
    type: String,
    trim: true
  },
  location: {
    type: String,
    trim: true
  },
  capacity: {
    type: Number,
    min: [1, 'Вместимость должна быть не менее 1']
  },
  features: [{
    type: String,
    trim: true
  }],
  images: [{
    url: String,
    alt: String
  }],
  // Настройки доступности
  availability: {
    workingHours: {
      start: { type: String, default: '09:00' }, // HH:mm формат
      end: { type: String, default: '18:00' }
    },
    workingDays: {
      type: [Number], // 0 - воскресенье, 1 - понедельник и т.д.
      default: [1, 2, 3, 4, 5] // Пн-Пт
    },
    maxBookingDuration: { // Максимальная длительность брони в часах
      type: Number,
      default: 24
    },
    minBookingDuration: { // Минимальная длительность брони в минутах
      type: Number,
      default: 30
    },
    advanceBooking: { // На сколько дней вперед можно бронировать
      type: Number,
      default: 30
    },
    bufferTime: { // Время между бронированиями в минутах
      before: { type: Number, default: 15 },
      after: { type: Number, default: 15 }
    }
  },
  // Ответственные лица
  managers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  // Настройки уведомлений для ресурса
  notifications: {
    onBooking: { type: Boolean, default: true },
    onCancellation: { type: Boolean, default: true },
    onUpdate: { type: Boolean, default: true }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  metadata: {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Индексы для оптимизации поиска
resourceSchema.index({ name: 1 });
resourceSchema.index({ type: 1 });
resourceSchema.index({ location: 1 });
resourceSchema.index({ isActive: 1 });

// Виртуальное поле для бронирований ресурса
resourceSchema.virtual('bookings', {
  ref: 'Booking',
  localField: '_id',
  foreignField: 'resource'
});

// Виртуальное поле для проверки доступности (можно расширить)
resourceSchema.virtual('isAvailable').get(function() {
  return this.isActive;
});

module.exports = mongoose.model('Resource', resourceSchema);