const express = require('express');
const router = express.Router();

// Тестовые бронирования (временное хранилище в памяти)
const bookings = [
  { 
    id: 1, 
    userId: 1, 
    resourceId: 1, 
    title: 'Совещание по проекту',
    description: 'Еженедельное совещание команды разработки',
    startTime: '2024-01-15T10:00:00Z',
    endTime: '2024-01-15T11:00:00Z',
    status: 'confirmed',
    participants: [
      { email: 'test@example.com', name: 'Тестовый Пользователь', status: 'accepted' }
    ],
    createdAt: '2024-01-10T09:00:00Z'
  },
  { 
    id: 2, 
    userId: 1, 
    resourceId: 2, 
    title: 'Фотосессия для сайта',
    description: 'Съемка фотографий для нового сайта компании',
    startTime: '2024-01-16T14:00:00Z',
    endTime: '2024-01-16T16:00:00Z',
    status: 'confirmed',
    participants: [],
    createdAt: '2024-01-11T10:00:00Z'
  }
];

// Тестовые пользователи (для демонстрации)
const users = [
  { id: 1, email: 'test@example.com', fullName: 'Тестовый Пользователь' }
];

// Тестовые ресурсы (для демонстрации)
const resources = [
  { id: 1, name: 'Конференц-зал A', type: 'conference_room' },
  { id: 2, name: 'Фотоаппарат Canon', type: 'equipment' }
];

// Проверка доступности ресурса
const checkResourceAvailability = (resourceId, startTime, endTime, excludeBookingId = null) => {
  const conflictingBookings = bookings.filter(booking => {
    if (booking.resourceId !== resourceId) return false;
    if (excludeBookingId && booking.id === excludeBookingId) return false;
    if (booking.status !== 'confirmed') return false;
    
    // Проверка пересечения временных интервалов
    const bookingStart = new Date(booking.startTime);
    const bookingEnd = new Date(booking.endTime);
    const newStart = new Date(startTime);
    const newEnd = new Date(endTime);
    
    return (
      (newStart >= bookingStart && newStart < bookingEnd) ||
      (newEnd > bookingStart && newEnd <= bookingEnd) ||
      (newStart <= bookingStart && newEnd >= bookingEnd)
    );
  });
  
  return conflictingBookings.length === 0;
};

// Получить все бронирования
router.get('/', (req, res) => {
  try {
    const { userId, resourceId, status, startDate, endDate } = req.query;
    
    let filteredBookings = [...bookings];
    
    // Фильтрация по пользователю
    if (userId) {
      filteredBookings = filteredBookings.filter(b => b.userId === parseInt(userId));
    }
    
    // Фильтрация по ресурсу
    if (resourceId) {
      filteredBookings = filteredBookings.filter(b => b.resourceId === parseInt(resourceId));
    }
    
    // Фильтрация по статусу
    if (status) {
      filteredBookings = filteredBookings.filter(b => b.status === status);
    }
    
    // Фильтрация по дате
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      filteredBookings = filteredBookings.filter(b => {
        const bookingStart = new Date(b.startTime);
        return bookingStart >= start && bookingStart <= end;
      });
    }
    
    // Добавляем информацию о пользователе и ресурсе
    const bookingsWithDetails = filteredBookings.map(booking => {
      const user = users.find(u => u.id === booking.userId);
      const resource = resources.find(r => r.id === booking.resourceId);
      
      return {
        ...booking,
        user: user ? { id: user.id, fullName: user.fullName, email: user.email } : null,
        resource: resource ? { id: resource.id, name: resource.name, type: resource.type } : null
      };
    });
    
    res.json({
      success: true,
      data: {
        bookings: bookingsWithDetails,
        count: bookingsWithDetails.length
      }
    });
  } catch (error) {
    console.error('Ошибка получения бронирований:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении бронирований'
    });
  }
});

// Получить конкретное бронирование
router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const booking = bookings.find(b => b.id === id);
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        error: 'Бронирование не найдено'
      });
    }
    
    // Добавляем информацию о пользователе и ресурсе
    const user = users.find(u => u.id === booking.userId);
    const resource = resources.find(r => r.id === booking.resourceId);
    
    const bookingWithDetails = {
      ...booking,
      user: user ? { id: user.id, fullName: user.fullName, email: user.email } : null,
      resource: resource ? { id: resource.id, name: resource.name, type: resource.type } : null
    };
    
    res.json({
      success: true,
      data: { booking: bookingWithDetails }
    });
  } catch (error) {
    console.error('Ошибка получения бронирования:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении бронирования'
    });
  }
});

// Создать новое бронирование
router.post('/', (req, res) => {
  try {
    const { resourceId, title, description, startTime, endTime, participants } = req.body;
    
    // Валидация
    if (!resourceId || !title || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: 'ID ресурса, название, время начала и окончания обязательны'
      });
    }
    
    const resourceIdNum = parseInt(resourceId);
    const start = new Date(startTime);
    const end = new Date(endTime);
    
    // Проверка времени
    if (start >= end) {
      return res.status(400).json({
        success: false,
        error: 'Время окончания должно быть позже времени начала'
      });
    }
    
    if (start < new Date()) {
      return res.status(400).json({
        success: false,
        error: 'Нельзя бронировать ресурс на прошедшее время'
      });
    }
    
    // Проверка доступности ресурса
    const isAvailable = checkResourceAvailability(resourceIdNum, startTime, endTime);
    
    if (!isAvailable) {
      return res.status(409).json({
        success: false,
        error: 'Ресурс уже занят в указанное время'
      });
    }
    
    // Создание нового бронирования
    const newBooking = {
      id: bookings.length + 1,
      userId: 1, // Временное значение (в реальном приложении берется из токена)
      resourceId: resourceIdNum,
      title,
      description: description || '',
      startTime,
      endTime,
      status: 'confirmed',
      participants: participants || [],
      createdAt: new Date().toISOString()
    };
    
    bookings.push(newBooking);
    
    // Добавляем информацию о ресурсе
    const resource = resources.find(r => r.id === resourceIdNum);
    
    res.status(201).json({
      success: true,
      message: 'Бронирование успешно создано',
      data: {
        booking: newBooking,
        resource: resource ? { id: resource.id, name: resource.name } : null
      }
    });
  } catch (error) {
    console.error('Ошибка создания бронирования:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при создании бронирования'
    });
  }
});

// Обновить бронирование
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;
    
    const bookingIndex = bookings.findIndex(b => b.id === id);
    
    if (bookingIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Бронирование не найдено'
      });
    }
    
    // Если меняется время, проверяем доступность
    if (updates.startTime || updates.endTime) {
      const newStartTime = updates.startTime || bookings[bookingIndex].startTime;
      const newEndTime = updates.endTime || bookings[bookingIndex].endTime;
      
      const isAvailable = checkResourceAvailability(
        bookings[bookingIndex].resourceId,
        newStartTime,
        newEndTime,
        id
      );
      
      if (!isAvailable) {
        return res.status(409).json({
          success: false,
          error: 'Ресурс уже занят в указанное время'
        });
      }
    }
    
    // Обновление бронирования
    bookings[bookingIndex] = {
      ...bookings[bookingIndex],
      ...updates,
      id // Не позволяем менять ID
    };
    
    res.json({
      success: true,
      message: 'Бронирование успешно обновлено',
      data: { booking: bookings[bookingIndex] }
    });
  } catch (error) {
    console.error('Ошибка обновления бронирования:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при обновлении бронирования'
    });
  }
});

// Отменить бронирование
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { reason } = req.body;
    
    const bookingIndex = bookings.findIndex(b => b.id === id);
    
    if (bookingIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Бронирование не найдено'
      });
    }
    
    // Отмена бронирования (меняем статус)
    bookings[bookingIndex].status = 'cancelled';
    if (reason) {
      bookings[bookingIndex].cancellationReason = reason;
    }
    
    res.json({
      success: true,
      message: 'Бронирование успешно отменено',
      data: { 
        bookingId: id,
        status: 'cancelled',
        cancellationReason: reason || 'Не указана'
      }
    });
  } catch (error) {
    console.error('Ошибка отмены бронирования:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при отмене бронирования'
    });
  }
});

// Проверить доступность ресурса
router.get('/availability/check', (req, res) => {
  try {
    const { resourceId, startTime, endTime } = req.query;
    
    if (!resourceId || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: 'Необходимо указать resourceId, startTime и endTime'
      });
    }
    
    const isAvailable = checkResourceAvailability(
      parseInt(resourceId),
      startTime,
      endTime
    );
    
    res.json({
      success: true,
      data: { 
        available: isAvailable,
        resourceId: parseInt(resourceId),
        timeRange: { startTime, endTime }
      }
    });
  } catch (error) {
    console.error('Ошибка проверки доступности:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при проверке доступности'
    });
  }
});

module.exports = router;