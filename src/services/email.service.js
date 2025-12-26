const nodemailer = require('nodemailer');

class EmailService {
    constructor() {
        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT,
            secure: false,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });
    }
    
    async sendBookingConfirmation(booking, userEmails = []) {
        const { resource_name, start_time, end_time, title, user_name } = booking;
        
        const startDate = new Date(start_time).toLocaleString();
        const endDate = new Date(end_time).toLocaleString();
        
        const html = `
            <h2>Бронирование подтверждено</h2>
            <p><strong>Ресурс:</strong> ${resource_name}</p>
            <p><strong>Время:</strong> ${startDate} - ${endDate}</p>
            <p><strong>Название:</strong> ${title}</p>
            <p><strong>Забронировал:</strong> ${user_name}</p>
            <p>Пожалуйста, добавьте это событие в свой календарь.</p>
        `;
        
        const emails = [...new Set([...userEmails, booking.user_email])];
        
        for (const email of emails) {
            await this.transporter.sendMail({
                from: `"Booking Service" <${process.env.SMTP_USER}>`,
                to: email,
                subject: `Подтверждение бронирования: ${resource_name}`,
                html
            });
        }
    }
    
    async sendBookingCancellation(booking, userEmails = []) {
        const { resource_name, start_time, title } = booking;
        
        const html = `
            <h2>Бронирование отменено</h2>
            <p><strong>Ресурс:</strong> ${resource_name}</p>
            <p><strong>Время:</strong> ${new Date(start_time).toLocaleString()}</p>
            <p><strong>Название:</strong> ${title}</p>
        `;
        
        const emails = [...new Set([...userEmails, booking.user_email])];
        
        for (const email of emails) {
            await this.transporter.sendMail({
                from: `"Booking Service" <${process.env.SMTP_USER}>`,
                to: email,
                subject: `Отмена бронирования: ${resource_name}`,
                html
            });
        }
    }
}

module.exports = new EmailService();