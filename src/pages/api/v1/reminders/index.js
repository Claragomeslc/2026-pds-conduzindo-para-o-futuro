import crypto from "node:crypto";
import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import user from "models/user.js";
import appointment from "models/appointment.js";
import notification from "models/notification.js";
import { UnauthorizedError } from "infra/errors.js";

export default createRouter()
  .post(postHandler)
  .handler(controller.errorHandlers);

function isValidCronSecret(authorizationHeader) {
  const secret = process.env.CRON_SECRET;

  if (!secret || !authorizationHeader) {
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorizationHeader);

  if (expected.length !== received.length) {
    return false;
  }

  return crypto.timingSafeEqual(expected, received);
}

async function postHandler(request, response) {
  if (!isValidCronSecret(request.headers.authorization)) {
    throw new UnauthorizedError({
      message: "Chave de acesso inválida para enviar lembretes.",
      action: "Informe a chave correta no cabeçalho Authorization.",
    });
  }

  const dueAppointments = await appointment.findDueForReminder();

  let remindersSent = 0;

  for (const dueAppointment of dueAppointments) {
    try {
      // Marca primeiro: se outra chamada já marcou esta aula, ela é pulada.
      const markedAppointment = await appointment.markReminderSent(
        dueAppointment.id,
      );

      if (!markedAppointment) {
        continue;
      }

      const studentUser = await user.findOneById(dueAppointment.student_id);
      const instructorUser = await user.findOneById(
        dueAppointment.instructor_id,
      );

      await notification.sendAppointmentReminder(
        dueAppointment,
        studentUser,
        instructorUser,
      );

      remindersSent++;
    } catch (error) {
      console.error("Falha ao enviar lembrete da aula:", error);
    }
  }

  return response.status(200).json({ reminders_sent: remindersSent });
}
