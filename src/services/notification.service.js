const EmailService = require('./email.service');

class NotificationService {
  constructor() {
    this.emailService = EmailService;
  }

  async sendBookingNotification(booking, resource, user, participants = []) {
    try {
      // Отправляем подтверждение пользователю
      await this.emailService.sendBookingConfirmation(booking, resource, user);

      // Отправляем приглашения участникам
      for (const participant of participants) {
        if (participant.email) {
          await this.emailService.sendParticipantInvitation(
            booking,
            resource,
            participant.email,
            participant.name
          );
        }
      }

      // Здесь можно добавить отправку push-уведомлений
      // или интеграцию с мессенджерами

      console.log(`Уведомления отправлены для бронирования ${booking._id}`);
    } catch (error) {
      console.error('Ошибка отправки уведомлений:', error);
      // Не прерываем процесс из-за ошибки уведомлений
    }
  }

  async sendCancellationNotification(booking, resource, user, reason = '') {
    try {
      await this.emailService.sendBookingCancellation(booking, resource, user, reason);
      
      console.log(`Уведомление об отмене отправлено для бронирования ${booking._id}`);
    } catch (error) {
      console.error('Ошибка отправки уведомления об отмене:', error);
    }
  }

  async sendReminderNotification(booking, resource, user) {
    // Отправка напоминания о предстоящем бронировании
    // Можно реализовать с помощью планировщика задач
  }

  async sendResourceUpdateNotification(resource, changes, updatedBy) {
    // Уведомление об изменениях ресурса
    // Отправляется менеджерам ресурса
  }
}

module.exports = new NotificationService();