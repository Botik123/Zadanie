const express = require('express');
const router = express.Router();

// Тестовые ресурсы (временное хранилище в памяти)
const resources = [
  { 
    id: 1, 
    name: 'Конференц-зал A', 
    type: 'conference_room', 
    description: 'Большой конференц-зал с проектором',
    location: '3 этаж, кабинет 301',
    capacity: 20,
    features: ['проектор', 'кондиционер', 'флипчарт'],
    isActive: true,
    createdAt: '2024-01-01T10:00:00Z'
  },
  { 
    id: 2, 
    name: 'Фотоаппарат Canon EOS R6', 
    type: 'equipment', 
    description: 'Профессиональная зеркальная камера',
    location: 'Склад оборудования',
    capacity: 1,
    features: ['объектив 24-70mm', 'карта памяти 64GB', 'зарядное устройство'],
    isActive: true,
    createdAt: '2024-01-01T11:00:00Z'
  },
  { 
    id: 3, 
    name: 'Проектор Epson', 
    type: 'equipment', 
    description: 'Проектор высокой четкости',
    location: 'Конференц-зал A',
    capacity: 1,
    features: ['Full HD', 'Wi-Fi', 'портативный'],
    isActive: true,
    createdAt: '2024-01-01T12:00:00Z'
  },
  { 
    id: 4, 
    name: 'Фотограф Иванов', 
    type: 'photographer', 
    description: 'Профессиональный фотограф для мероприятий',
    location: 'Офис 205',
    capacity: 1,
    features: ['портретная съемка', 'репортажная съемка', 'обработка фото'],
    isActive: true,
    createdAt: '2024-01-02T09:00:00Z'
  }
];

// Получить все ресурсы
router.get('/', (req, res) => {
  try {
    const { type, location, search } = req.query;
    
    let filteredResources = [...resources];
    
    // Фильтрация по типу
    if (type) {
      filteredResources = filteredResources.filter(r => r.type === type);
    }
    
    // Фильтрация по местоположению
    if (location) {
      filteredResources = filteredResources.filter(r => 
        r.location.toLowerCase().includes(location.toLowerCase())
      );
    }
    
    // Поиск по названию или описанию
    if (search) {
      filteredResources = filteredResources.filter(r => 
        r.name.toLowerCase().includes(search.toLowerCase()) ||
        (r.description && r.description.toLowerCase().includes(search.toLowerCase()))
      );
    }
    
    // Только активные ресурсы
    filteredResources = filteredResources.filter(r => r.isActive);
    
    res.json({
      success: true,
      data: {
        resources: filteredResources,
        count: filteredResources.length,
        filters: {
          type: type || 'все',
          location: location || 'все',
          search: search || 'нет'
        }
      }
    });
  } catch (error) {
    console.error('Ошибка получения ресурсов:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении ресурсов'
    });
  }
});

// Получить конкретный ресурс
router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const resource = resources.find(r => r.id === id && r.isActive);
    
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
    console.error('Ошибка получения ресурса:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении ресурса'
    });
  }
});

// Создать новый ресурс
router.post('/', (req, res) => {
  try {
    const { name, type, description, location, capacity, features } = req.body;
    
    // Валидация
    if (!name || !type) {
      return res.status(400).json({
        success: false,
        error: 'Название и тип ресурса обязательны'
      });
    }
    
    // Проверка типа
    const validTypes = ['conference_room', 'photographer', 'equipment', 'vehicle', 'other'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        error: `Неверный тип ресурса. Допустимые типы: ${validTypes.join(', ')}`
      });
    }
    
    // Создание нового ресурса
    const newResource = {
      id: resources.length + 1,
      name,
      type,
      description: description || '',
      location: location || '',
      capacity: capacity || 1,
      features: features || [],
      isActive: true,
      createdAt: new Date().toISOString()
    };
    
    resources.push(newResource);
    
    res.status(201).json({
      success: true,
      message: 'Ресурс успешно создан',
      data: { resource: newResource }
    });
  } catch (error) {
    console.error('Ошибка создания ресурса:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при создании ресурса'
    });
  }
});

// Обновить ресурс
router.put('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;
    
    const resourceIndex = resources.findIndex(r => r.id === id);
    
    if (resourceIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Ресурс не найден'
      });
    }
    
    // Обновление ресурса
    resources[resourceIndex] = {
      ...resources[resourceIndex],
      ...updates,
      id // Не позволяем менять ID
    };
    
    res.json({
      success: true,
      message: 'Ресурс успешно обновлен',
      data: { resource: resources[resourceIndex] }
    });
  } catch (error) {
    console.error('Ошибка обновления ресурса:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при обновлении ресурса'
    });
  }
});

// Удалить ресурс (мягкое удаление)
router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    const resourceIndex = resources.findIndex(r => r.id === id);
    
    if (resourceIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Ресурс не найден'
      });
    }
    
    // Мягкое удаление
    resources[resourceIndex].isActive = false;
    
    res.json({
      success: true,
      message: 'Ресурс успешно удален'
    });
  } catch (error) {
    console.error('Ошибка удаления ресурса:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при удалении ресурса'
    });
  }
});

// Поиск ресурсов
router.get('/search/:query', (req, res) => {
  try {
    const query = req.params.query.toLowerCase();
    
    const foundResources = resources.filter(r => 
      r.isActive && (
        r.name.toLowerCase().includes(query) ||
        (r.description && r.description.toLowerCase().includes(query)) ||
        r.location.toLowerCase().includes(query) ||
        r.features.some(feature => feature.toLowerCase().includes(query))
      )
    );
    
    res.json({
      success: true,
      data: {
        resources: foundResources,
        count: foundResources.length,
        query
      }
    });
  } catch (error) {
    console.error('Ошибка поиска ресурсов:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка при поиске ресурсов'
    });
  }
});

module.exports = router;