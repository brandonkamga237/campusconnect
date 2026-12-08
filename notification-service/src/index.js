import { start } from 'campus-kit';
import nodemailer from 'nodemailer';

import { notificationService } from './service.js';

const transport = nodemailer.createTransport({
  host: process.env.MAIL_HOST ?? 'localhost',
  port: Number(process.env.MAIL_PORT ?? 1026),
  secure: false,
});
const from = process.env.MAIL_FROM ?? 'CampusConnect <no-reply@campusconnect.local>';

await start(notificationService((to, subject, text) => transport.sendMail({ from, to, subject, text })));
