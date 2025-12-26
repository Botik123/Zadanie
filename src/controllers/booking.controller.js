const Booking = require('../models/Booking');
const Resource = require('../models/Resource');
const User = require('../models/User');
const NotificationService = require('../services/notification.service');

class BookingController {
  // Создание бронирования
  async createBooking(req, res) {
    try {
      const { resourceId, title, description, startTime, endTime, participants = [] } = req.body;

      // Проверяем существование ресурса
      const resource = await Resource.findById(resourceId);
      if (!resource || !resource.isActive) {
        return res.status(404).json({
          success: false,
          error: 'Ресурс не найден или недоступен'
        });
      }

      // Проверяем доступность ресурса
      const isAvailable = await Booking.checkAvailability(resourceId, startTime, endTime);
      if (!isAvailable) {
        return res.status(409).json({
          success: false,
          error: 'Ресурс уже занят в указанное время'
        });
      }

      // Проверяем соответствие рабочему времени ресурса
      if (!this.isWithinWorkingHours(resource, startTime, endTime)) {
        return res.status(400).json({
          success: false,
          error: 'Бронирование выходит за рамки рабочего времени ресурса'
        });
      }

      // Проверяем максимальную длительность бронирования
      const durationHours = (new Date(endTime) - new Date(startTime)) / (1000 * 60 * 60);
      if (durationHours > resource.availability.maxBookingDuration) {
        return res.status(400).json({
          success: false,
          error: `Превышена максимальная длительность бронирования (${resource.availability.maxBookingDuration} часов)`
        });
      }

      // Создаем бронирование
      const booking = await Booking.create({
        user: req.user._id,
        resource: resourceId,
        title,
        description,
        startTime,
        endTime,
        participants: this.processParticipants(participants),
        metadata: {
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          createdVia: 'web'
        }
      });

      // Загружаем связанные данные
      await booking.populate([
        { path: 'resource', select: 'name type location availability' },
        { path: 'user', select: 'fullName email' },
        { path: 'participants.user', select: 'fullName email' }
      ]);

      // Отправляем уведомления
      await NotificationService.sendBookingNotification(
        booking,
        booking.resource,
        booking.user,
        participants
      );

      res.status(201).json({
        success: true,
        message: 'Бронирование успешно создано',
        data: { booking }
      });
    } catch (error) {
      console.error('Create booking error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при создании бронирования'
      });
    }
  }

  // Получение списка бронирований
  async getBookings(req, res) {
    try {
      const { 
        status, 
        resourceId, 
        userId,
        startDate,
        endDate,
        page = 1,
        limit = 20
      } = req.query;

      const query = {};

      // Фильтрация по статусу
      if (status) {
        query.status = status;
      }

      // Фильтрация по ресурсу
      if (resourceId) {
        query.resource = resourceId;
      }

      // Фильтрация по пользователю
      if (userId) {
        query.user = userId;
      } else if (req.user.role !== 'admin') {
        // Для не-админов показываем только их бронирования
        query.user = req.user._id;
      }

      // Фильтрация по дате
      if (startDate && endDate) {
        query.startTime = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      // Пагинация
      const skip = (parseInt(page) - 1) * parseInt(limit);

      // Поиск бронирований
      const bookings = await Booking.find(query)
        .skip(skip)
        .limit(parseInt(limit))
        .populate('resource', 'name type location')
        .populate('user', 'fullName email')
        .populate('participants.user', 'fullName email')
        .sort({ startTime: -1 });

      // Общее количество
      const total = await Booking.countDocuments(query);

      res.json({
        success: true,
        data: {
          bookings,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get bookings error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при получении бронирований'
      });
    }
  }

  // Получение бронирования по ID
  async getBooking(req, res) {
    try {
      const booking = await Booking.findById(req.params.id)
        .populate('resource', 'name type location availability managers')
        .populate('user', 'fullName email department position')
        .populate('participants.user', 'fullName email');

      if (!booking) {
        return res.status(404).json({
          success: false,
          error: 'Бронирование не найдено'
        });
      }

      // Проверяем права доступа
      if (!this.hasBookingAccess(req.user, booking)) {
        return res.status(403).json({
          success: false,
          error: 'Недостаточно прав для просмотра этого бронирования'
        });
      }

      res.json({
        success: true,
        data: { booking }
      });
    } catch (error) {
      console.error('Get booking error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при получении бронирования'
      });
    }
  }

  // Обновление бронирования
  async updateBooking(req, res) {
    try {
      const { id } = req.params;
      const updates = req.body;

      // Находим бронирование
      const booking = await Booking.findById(id);
      if (!booking) {
        return res.status(404).json({
          success: false,
          error: 'Бронирование не найдено'
        });
      }

      // Проверяем права доступа
      if (!this.hasBookingAccess(req.user, booking, true)) {
        return res.status(403).json({
          success: false,
          error: 'Недостаточно прав для редактирования этого бронирования'
        });
      }

      // Проверяем, можно ли редактировать бронирование
      if (booking.status === 'cancelled') {
        return res.status(400).json({
          success: false,
          error: 'Нельзя редактировать отмененное бронирование'
        });
      }

      // Если меняется время, проверяем доступность
      if (updates.startTime || updates.endTime) {
        const newStartTime = updates.startTime || booking.startTime;
        const newEndTime = updates.endTime || booking.endTime;

        const isAvailable = await Booking.checkAvailability(
          booking.resource,
          newStartTime,
          newEndTime,
          booking._id
        );

        if (!isAvailable) {
          return res.status(409).json({
            success: false,
            error: 'Ресурс уже занят в указанное время'
          });
        }
      }

      // Обновляем бронирование
      Object.assign(booking, updates);
      await booking.save();

      // Загружаем связанные данные
      await booking.populate([
        { path: 'resource', select: 'name type location' },
        { path: 'user', select: 'fullName email' },
        { path: 'participants.user', select: 'fullName email' }
      ]);

      res.json({
        success: true,
        message: 'Бронирование успешно обновлено',
        data: { booking }
      });
    } catch (error) {
      console.error('Update booking error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при обновлении бронирования'
      });
    }
  }

  // Отмена бронирования
  async cancelBooking(req, res) {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      // Находим бронирование
      const booking = await Booking.findById(id)
        .populate('resource', 'name type location')
        .populate('user', 'fullName email');

      if (!booking) {
        return res.status(404).json({
          success: false,
          error: 'Бронирование не найдено'
        });
      }

      // Проверяем права доступа
      if (!this.hasBookingAccess(req.user, booking, true)) {
        return res.status(403).json({
          success: false,
          error: 'Недостаточно прав для отмены этого бронирования'
        });
      }

      // Проверяем, можно ли отменить бронирование
      if (booking.status === 'cancelled') {
        return res.status(400).json({
          success: false,
          error: 'Бронирование уже отменено'
        });
      }

      // Проверяем, не слишком ли поздно отменять
      const timeUntilStart = booking.startTime - new Date();
      const minCancelTime = 30 * 60 * 1000; // 30 минут
      
      if (timeUntilStart < minCancelTime && req.user.role !== 'admin') {
        return res.status(400).json({
          success: false,
          error: 'Отмена возможна не менее чем за 30 минут до начала'
        });
      }

      // Отменяем бронирование
      booking.status = 'cancelled';
      booking.cancellationReason = reason;
      await booking.save();

      // Отправляем уведомление об отмене
      await NotificationService.sendCancellationNotification(
        booking,
        booking.resource,
        booking.user,
        reason
      );

      res.json({
        success: true,
        message: 'Бронирование успешно отменено',
        data: { booking }
      });
    } catch (error) {
      console.error('Cancel booking error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при отмене бронирования'
      });
    }
  }

  // Проверка доступности ресурса
  async checkAvailability(req, res) {
    try {
      const { resourceId, startTime, endTime, excludeBookingId } = req.query;

      if (!resourceId || !startTime || !endTime) {
        return res.status(400).json({
          success: false,
          error: 'Необходимо указать resourceId, startTime и endTime'
        });
      }

      const isAvailable = await Booking.checkAvailability(
        resourceId,
        new Date(startTime),
        new Date(endTime),
        excludeBookingId
      );

      res.json({
        success: true,
        data: { available: isAvailable }
      });
    } catch (error) {
      console.error('Check availability error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при проверке доступности'
      });
    }
  }

  // Вспомогательные методы

  // Проверка рабочего времени ресурса
  isWithinWorkingHours(resource, startTime, endTime) {
    const start = new Date(startTime);
    const end = new Date(endTime);

    // Проверяем день недели
    const dayOfWeek = start.getDay();
    if (!resource.availability.workingDays.includes(dayOfWeek)) {
      return false;
    }

    // Проверяем время начала
    const workStart = resource.availability.workingHours.start.split(':');
    const startHour = start.getHours();
    const startMinute = start.getMinutes();
    
    if (startHour < parseInt(workStart[0]) || 
        (startHour === parseInt(workStart[0]) && startMinute < parseInt(workStart[1]))) {
      return false;
    }

    // Проверяем время окончания
    const workEnd = resource.availability.workingHours.end.split(':');
    const endHour = end.getHours();
    const endMinute = end.getMinutes();
    
    if (endHour > parseInt(workEnd[0]) || 
        (endHour === parseInt(workEnd[0]) && endMinute > parseInt(workEnd[1]))) {
      return false;
    }

    return true;
  }

  // Обработка участников
  processParticipants(participants) {
    return participants.map(participant => ({
      email: participant.email,
      name: participant.name,
      status: 'pending'
    }));
  }

  // Проверка прав доступа к бронированию
  hasBookingAccess(user, booking, requireEdit = false) {
    // Администраторы имеют полный доступ
    if (user.role === 'admin') {
      return true;
    }

    // Создатель бронирования имеет доступ
    if (booking.user && booking.user._id.toString() === user._id.toString()) {
      return true;
    }

    // Менеджеры ресурса имеют доступ на чтение
    if (!requireEdit && booking.resource && booking.resource.managers) {
      const isManager = booking.resource.managers.some(
        manager => manager._id.toString() === user._id.toString()
      );
      if (isManager) {
        return true;
      }
    }

    // Участники бронирования имеют доступ на чтение
    if (!requireEdit) {
      const isParticipant = booking.participants.some(
        participant => participant.user && participant.user._id.toString() === user._id.toString()
      );
      if (isParticipant) {
        return true;
      }
    }

    return false;
  }
}

module.exports = new BookingController();