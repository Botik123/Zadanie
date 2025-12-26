const Resource = require('../models/Resource');
const Booking = require('../models/Booking');

class ResourceController {
  // Создание ресурса
  async createResource(req, res) {
    try {
      const resourceData = {
        ...req.body,
        metadata: {
          createdBy: req.user._id,
          createdAt: new Date()
        }
      };

      const resource = await Resource.create(resourceData);

      res.status(201).json({
        success: true,
        message: 'Ресурс успешно создан',
        data: { resource }
      });
    } catch (error) {
      console.error('Create resource error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при создании ресурса'
      });
    }
  }

  // Получение списка ресурсов
  async getResources(req, res) {
    try {
      const { 
        type, 
        location, 
        availableFrom, 
        availableTo,
        search,
        page = 1,
        limit = 10
      } = req.query;

      const query = { isActive: true };

      // Фильтрация по типу
      if (type) {
        query.type = type;
      }

      // Фильтрация по местоположению
      if (location) {
        query.location = new RegExp(location, 'i');
      }

      // Поиск по названию или описанию
      if (search) {
        query.$or = [
          { name: new RegExp(search, 'i') },
          { description: new RegExp(search, 'i') }
        ];
      }

      // Пагинация
      const skip = (parseInt(page) - 1) * parseInt(limit);

      // Поиск ресурсов
      const resources = await Resource.find(query)
        .skip(skip)
        .limit(parseInt(limit))
        .populate('managers', 'fullName email')
        .sort({ name: 1 });

      // Общее количество ресурсов
      const total = await Resource.countDocuments(query);

      // Если указаны даты для проверки доступности
      if (availableFrom && availableTo) {
        const startTime = new Date(availableFrom);
        const endTime = new Date(availableTo);

        // Для каждого ресурса проверяем доступность
        const resourcesWithAvailability = await Promise.all(
          resources.map(async (resource) => {
            const isAvailable = await Booking.checkAvailability(
              resource._id,
              startTime,
              endTime
            );
            
            return {
              ...resource.toObject(),
              available: isAvailable
            };
          })
        );

        return res.json({
          success: true,
          data: {
            resources: resourcesWithAvailability,
            pagination: {
              page: parseInt(page),
              limit: parseInt(limit),
              total,
              pages: Math.ceil(total / limit)
            }
          }
        });
      }

      res.json({
        success: true,
        data: {
          resources,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total,
            pages: Math.ceil(total / limit)
          }
        }
      });
    } catch (error) {
      console.error('Get resources error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при получении ресурсов'
      });
    }
  }

  // Получение ресурса по ID
  async getResource(req, res) {
    try {
      const resource = await Resource.findById(req.params.id)
        .populate('managers', 'fullName email position')
        .populate({
          path: 'bookings',
          match: { 
            status: { $in: ['confirmed', 'pending'] },
            startTime: { $gte: new Date() }
          },
          select: 'title startTime endTime user status',
          options: { sort: { startTime: 1 }, limit: 10 },
          populate: {
            path: 'user',
            select: 'fullName email'
          }
        });

      if (!resource) {
        return res.status(404).json({
          success: false,
          error: 'Ресурс не найден'
        });
      }

      res.json({
        success: true,
        data: { resource }
      });
    } catch (error) {
      console.error('Get resource error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при получении ресурса'
      });
    }
  }

  // Обновление ресурса
  async updateResource(req, res) {
    try {
      const updates = req.body;
      
      // Добавляем информацию об обновлении
      updates.metadata = {
        ...updates.metadata,
        updatedBy: req.user._id,
        updatedAt: new Date()
      };

      const resource = await Resource.findByIdAndUpdate(
        req.params.id,
        updates,
        { new: true, runValidators: true }
      );

      if (!resource) {
        return res.status(404).json({
          success: false,
          error: 'Ресурс не найден'
        });
      }

      res.json({
        success: true,
        message: 'Ресурс успешно обновлен',
        data: { resource }
      });
    } catch (error) {
      console.error('Update resource error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при обновлении ресурса'
      });
    }
  }

  // Удаление ресурса (мягкое удаление)
  async deleteResource(req, res) {
    try {
      const resource = await Resource.findById(req.params.id);

      if (!resource) {
        return res.status(404).json({
          success: false,
          error: 'Ресурс не найден'
        });
      }

      // Проверяем, есть ли активные бронирования
      const activeBookings = await Booking.findOne({
        resource: resource._id,
        status: { $in: ['confirmed', 'pending'] },
        endTime: { $gte: new Date() }
      });

      if (activeBookings) {
        return res.status(400).json({
          success: false,
          error: 'Нельзя удалить ресурс с активными бронированиями'
        });
      }

      // Мягкое удаление
      resource.isActive = false;
      await resource.save();

      res.json({
        success: true,
        message: 'Ресурс успешно удален'
      });
    } catch (error) {
      console.error('Delete resource error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при удалении ресурса'
      });
    }
  }

  // Получение расписания ресурса
  async getResourceSchedule(req, res) {
    try {
      const { id } = req.params;
      const { startDate, endDate } = req.query;

      // Определяем период для выборки
      const start = startDate ? new Date(startDate) : new Date();
      const end = endDate ? new Date(endDate) : new Date(start);
      end.setDate(end.getDate() + 30); // По умолчанию на 30 дней вперед

      // Получаем ресурс
      const resource = await Resource.findById(id);
      if (!resource) {
        return res.status(404).json({
          success: false,
          error: 'Ресурс не найден'
        });
      }

      // Получаем бронирования в указанный период
      const bookings = await Booking.find({
        resource: id,
        status: { $in: ['confirmed', 'pending'] },
        $or: [
          { startTime: { $gte: start, $lte: end } },
          { endTime: { $gte: start, $lte: end } },
          { startTime: { $lte: start }, endTime: { $gte: end } }
        ]
      })
      .populate('user', 'fullName email')
      .populate('participants.user', 'fullName email')
      .sort({ startTime: 1 });

      // Формируем расписание с доступными слотами
      const schedule = this.generateSchedule(resource, start, end, bookings);

      res.json({
        success: true,
        data: {
          resource: {
            id: resource._id,
            name: resource.name,
            type: resource.type,
            location: resource.location,
            availability: resource.availability
          },
          bookings,
          schedule
        }
      });
    } catch (error) {
      console.error('Get resource schedule error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при получении расписания'
      });
    }
  }

  // Генерация расписания с доступными слотами
  generateSchedule(resource, startDate, endDate, bookings) {
    const schedule = [];
    const currentDate = new Date(startDate);
    
    // Проходим по всем дням в периоде
    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay();
      
      // Проверяем, рабочий ли это день для ресурса
      if (resource.availability.workingDays.includes(dayOfWeek)) {
        const daySchedule = {
          date: new Date(currentDate),
          slots: []
        };

        // Разбиваем день на слоты (например, каждые 30 минут)
        const slotDuration = 30; // минут
        const workStart = resource.availability.workingHours.start.split(':');
        const workEnd = resource.availability.workingHours.end.split(':');
        
        let currentSlot = new Date(currentDate);
        currentSlot.setHours(parseInt(workStart[0]), parseInt(workStart[1]), 0, 0);
        
        const endSlot = new Date(currentDate);
        endSlot.setHours(parseInt(workEnd[0]), parseInt(workEnd[1]), 0, 0);

        while (currentSlot < endSlot) {
          const slotEnd = new Date(currentSlot.getTime() + slotDuration * 60000);
          
          // Проверяем, не занят ли слот
          const isBooked = bookings.some(booking => {
            return booking.startTime < slotEnd && booking.endTime > currentSlot;
          });

          daySchedule.slots.push({
            start: new Date(currentSlot),
            end: new Date(slotEnd),
            available: !isBooked
          });

          currentSlot = slotEnd;
        }

        schedule.push(daySchedule);
      }

      currentDate.setDate(currentDate.getDate() + 1);
      currentDate.setHours(0, 0, 0, 0);
    }

    return schedule;
  }

  // Поиск ресурсов по различным критериям
  async searchResources(req, res) {
    try {
      const { query, type, location, capacity, features } = req.query;

      const searchQuery = { isActive: true };

      // Текстовый поиск
      if (query) {
        searchQuery.$text = { $search: query };
      }

      // Фильтрация по типу
      if (type) {
        searchQuery.type = type;
      }

      // Фильтрация по местоположению
      if (location) {
        searchQuery.location = new RegExp(location, 'i');
      }

      // Фильтрация по вместимости
      if (capacity) {
        searchQuery.capacity = { $gte: parseInt(capacity) };
      }

      // Фильтрация по особенностям
      if (features) {
        const featureList = features.split(',');
        searchQuery.features = { $all: featureList };
      }

      const resources = await Resource.find(searchQuery)
        .populate('managers', 'fullName email')
        .sort({ name: 1 })
        .limit(50);

      res.json({
        success: true,
        data: { resources }
      });
    } catch (error) {
      console.error('Search resources error:', error);
      res.status(500).json({
        success: false,
        error: 'Ошибка при поиске ресурсов'
      });
    }
  }
}

module.exports = new ResourceController();