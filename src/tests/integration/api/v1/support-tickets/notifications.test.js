import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

const emailHttpUrl = `http://${process.env.EMAIL_HTTP_HOST}:${process.env.EMAIL_HTTP_PORT}`;
const supportEmail = process.env.SUPPORT_EMAIL;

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

async function createUserWithSession(role) {
  const createdUser = await orchestrator.createUser({ role });
  const activatedUser = await orchestrator.activateUser(createdUser);
  const sessionObject = await orchestrator.createSession(activatedUser);
  return { user: createdUser, session: sessionObject };
}

async function postTicket(sessionToken, body) {
  return fetch(`${webserver.origin}/api/v1/support-tickets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `session_id=${sessionToken}`,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/support-tickets (RF23, e-mail à equipe)", () => {
  test("SUPPORT_EMAIL está configurado", () => {
    expect(supportEmail).toBeTruthy();
  });

  describe("Usuário logado", () => {
    test("Aluno abrindo chamado de bug, equipe recebe e-mail", async () => {
      await orchestrator.deleteAllEmails();

      const student = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "bug",
        subject: "Erro na agenda",
        description: "A agenda não carrega quando escolho um instrutor.",
      });

      expect(response.status).toBe(201);
      const responseBody = await response.json();

      const supportEmails = await findEmailsSentTo(supportEmail);
      expect(supportEmails).toHaveLength(1);
      expect(supportEmails[0].subject).toBe(
        "Novo chamado de suporte (Bug): Erro na agenda",
      );
      expect(supportEmails[0].text).toContain("Tipo: Bug");
      expect(supportEmails[0].text).toContain(student.user.username);
      expect(supportEmails[0].text).toContain(student.user.email);
      expect(supportEmails[0].text).toContain(
        "A agenda não carrega quando escolho um instrutor.",
      );
      expect(supportEmails[0].text).toContain(responseBody.id);
      expect(supportEmails[0].text).not.toContain("Usuário denunciado");
    });

    test("Aluno denunciando instrutor, e-mail mostra o denunciado", async () => {
      await orchestrator.deleteAllEmails();

      const student = await createUserWithSession("student");
      const instructor = await createUserWithSession("instructor");

      const response = await postTicket(student.session.token, {
        type: "report",
        reported_user_id: instructor.user.id,
        subject: "Instrutor faltou",
        description: "O instrutor não apareceu na aula marcada.",
      });

      expect(response.status).toBe(201);

      const supportEmails = await findEmailsSentTo(supportEmail);
      expect(supportEmails).toHaveLength(1);
      expect(supportEmails[0].subject).toBe(
        "Novo chamado de suporte (Denúncia): Instrutor faltou",
      );
      expect(supportEmails[0].text).toContain("Tipo: Denúncia");
      expect(supportEmails[0].text).toContain(student.user.username);
      expect(supportEmails[0].text).toContain(
        `Usuário denunciado: ${instructor.user.username}`,
      );
    });

    test("Chamado recusado, equipe não recebe e-mail", async () => {
      await orchestrator.deleteAllEmails();

      const student = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "bug",
        subject: "   ",
        description: "A agenda não carrega.",
      });

      expect(response.status).toBe(400);
      expect(await findEmailsSentTo(supportEmail)).toHaveLength(0);
    });
  });
});
