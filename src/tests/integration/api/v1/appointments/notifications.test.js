import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

const emailHttpUrl = `http://${process.env.EMAIL_HTTP_HOST}:${process.env.EMAIL_HTTP_PORT}`;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function findEmailsSentTo(emailAddress) {
  const listResponse = await fetch(`${emailHttpUrl}/messages`);
  const messages = await listResponse.json();

  const messagesToAddress = messages.filter((message) =>
    message.recipients.some((recipient) =>
      recipient.toLowerCase().includes(emailAddress.toLowerCase()),
    ),
  );

  const result = [];

  for (const message of messagesToAddress) {
    const textResponse = await fetch(
      `${emailHttpUrl}/messages/${message.id}.plain`,
    );
    const text = await textResponse.text();
    result.push({ ...message, text });
  }

  return result;
}

async function createActiveStudentWithSession() {
  const student = await orchestrator.createUser({ role: "student" });
  const activatedStudent = await orchestrator.activateUser(student);
  const sessionObject = await orchestrator.createSession(activatedStudent);

  return { student, sessionObject };
}

function buildAppointmentBody(instructorId) {
  const startsAt = new Date();
  startsAt.setDate(startsAt.getDate() + 2);
  startsAt.setHours(18);
  startsAt.setMinutes(30);
  startsAt.setSeconds(0);
  startsAt.setMilliseconds(0);

  const endsAt = new Date(startsAt);
  endsAt.setHours(endsAt.getHours() + 1);

  return {
    instructor_id: instructorId,
    class_category: "B",
    duration_time: "01:00",
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    price: 100.0,
    observations: "Aula de teste",
  };
}

describe("POST /api/v1/appointments (RF12, e-mail de confirmação)", () => {
  describe("Usuário padrão", () => {
    test("Com agendamento realizado, aluno e instrutor recebem e-mail", async () => {
      await orchestrator.deleteAllEmails();

      const { student, sessionObject } = await createActiveStudentWithSession();

      const instructor = await orchestrator.createUser({ role: "instructor" });
      await orchestrator.activateUser(instructor);

      const response = await fetch(`${webserver.origin}/api/v1/appointments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${sessionObject.token}`,
        },
        body: JSON.stringify(buildAppointmentBody(instructor.id)),
      });

      expect(response.status).toBe(201);

      const studentEmails = await findEmailsSentTo(student.email);
      expect(studentEmails).toHaveLength(1);
      expect(studentEmails[0].text).toContain(instructor.fullname);
      expect(studentEmails[0].text).toContain("100.00");

      const instructorEmails = await findEmailsSentTo(instructor.email);
      expect(instructorEmails).toHaveLength(1);
      expect(instructorEmails[0].text).toContain(student.fullname);
      expect(instructorEmails[0].text).toContain("100.00");
    });

    test("Com agendamento recusado, ninguém recebe e-mail", async () => {
      await orchestrator.deleteAllEmails();

      const { student, sessionObject } = await createActiveStudentWithSession();

      const inactiveInstructor = await orchestrator.createUser({
        role: "instructor",
      });

      const response = await fetch(`${webserver.origin}/api/v1/appointments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `session_id=${sessionObject.token}`,
        },
        body: JSON.stringify(buildAppointmentBody(inactiveInstructor.id)),
      });

      expect(response.status).toBe(403);

      expect(await findEmailsSentTo(student.email)).toHaveLength(0);
      expect(await findEmailsSentTo(inactiveInstructor.email)).toHaveLength(0);
    });
  });
});
