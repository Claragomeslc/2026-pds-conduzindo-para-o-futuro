import database from "infra/database.js";
import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

const emailHttpUrl = `http://${process.env.EMAIL_HTTP_HOST}:${process.env.EMAIL_HTTP_PORT}`;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function postReminders(authorizationHeader) {
  const headers = {};

  if (authorizationHeader) {
    headers.Authorization = authorizationHeader;
  }

  return await fetch(`${webserver.origin}/api/v1/reminders`, {
    method: "POST",
    headers,
  });
}

async function countEmailsSentTo(emailAddress) {
  const listResponse = await fetch(`${emailHttpUrl}/messages`);
  const messages = await listResponse.json();

  return messages.filter((message) =>
    message.recipients.some((recipient) =>
      recipient.toLowerCase().includes(emailAddress.toLowerCase()),
    ),
  ).length;
}

async function findReminderSentAt(appointmentId) {
  const results = await database.query({
    text: `
      SELECT
        reminder_sent_at
      FROM
        appointments
      WHERE
        id = $1
      ;`,
    values: [appointmentId],
  });

  return results.rows[0].reminder_sent_at;
}

async function createStudentAndInstructor() {
  const student = await orchestrator.createUser({ role: "student" });
  const instructor = await orchestrator.createUser({ role: "instructor" });

  return { student, instructor };
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function createAppointmentIn(hours, student, instructor, status) {
  const startsAt = hoursFromNow(hours);
  const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);

  return await orchestrator.createAppointment({
    student_id: student.id,
    instructor_id: instructor.id,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    status,
  });
}

describe("POST /api/v1/reminders (RF13, lembrete 24h antes)", () => {
  describe("Sem chave de acesso válida", () => {
    test("Sem o cabeçalho Authorization", async () => {
      const response = await postReminders();

      expect(response.status).toBe(401);

      const responseBody = await response.json();

      expect(responseBody.name).toBe("UnauthorizedError");
    });

    test("Com chave incorreta", async () => {
      const response = await postReminders("Bearer chave-errada");

      expect(response.status).toBe(401);

      const responseBody = await response.json();

      expect(responseBody.name).toBe("UnauthorizedError");
    });
  });

  describe("Com chave de acesso válida", () => {
    const validAuthorization = `Bearer ${process.env.CRON_SECRET}`;

    test("Aula paga que começa em 5 horas recebe lembrete uma única vez", async () => {
      await orchestrator.deleteAllEmails();

      const { student, instructor } = await createStudentAndInstructor();
      const dueAppointment = await createAppointmentIn(
        5,
        student,
        instructor,
        "booked",
      );

      const response1 = await postReminders(validAuthorization);

      expect(response1.status).toBe(200);

      const response1Body = await response1.json();

      expect(response1Body).toEqual({ reminders_sent: 1 });

      expect(await countEmailsSentTo(student.email)).toBe(1);
      expect(await countEmailsSentTo(instructor.email)).toBe(1);
      expect(await findReminderSentAt(dueAppointment.id)).not.toBeNull();

      const response2 = await postReminders(validAuthorization);

      expect(response2.status).toBe(200);

      const response2Body = await response2.json();

      expect(response2Body).toEqual({ reminders_sent: 0 });

      expect(await countEmailsSentTo(student.email)).toBe(1);
      expect(await countEmailsSentTo(instructor.email)).toBe(1);
    });

    test("Aula paga que começa em 3 dias não recebe lembrete", async () => {
      await orchestrator.deleteAllEmails();

      const { student, instructor } = await createStudentAndInstructor();
      const farAppointment = await createAppointmentIn(
        72,
        student,
        instructor,
        "booked",
      );

      const response = await postReminders(validAuthorization);

      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({ reminders_sent: 0 });

      expect(await countEmailsSentTo(student.email)).toBe(0);
      expect(await countEmailsSentTo(instructor.email)).toBe(0);
      expect(await findReminderSentAt(farAppointment.id)).toBeNull();
    });

    test("Aula que começa em 5 horas mas ainda não foi paga não recebe lembrete", async () => {
      await orchestrator.deleteAllEmails();

      const { student, instructor } = await createStudentAndInstructor();
      const unpaidAppointment = await createAppointmentIn(
        5,
        student,
        instructor,
        "reserved",
      );

      const response = await postReminders(validAuthorization);

      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({ reminders_sent: 0 });

      expect(await countEmailsSentTo(student.email)).toBe(0);
      expect(await countEmailsSentTo(instructor.email)).toBe(0);
      expect(await findReminderSentAt(unpaidAppointment.id)).toBeNull();
    });
  });
});
