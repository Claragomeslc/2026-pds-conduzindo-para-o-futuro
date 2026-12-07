import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function createUserWithSession(role) {
  const createdUser = await orchestrator.createUser({ role });
  const activatedUser = await orchestrator.activateUser(createdUser);
  const sessionObject = await orchestrator.createSession(activatedUser);
  return { user: createdUser, session: sessionObject };
}

async function createTicket(sessionToken) {
  const response = await fetch(`${webserver.origin}/api/v1/support-tickets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `session_id=${sessionToken}`,
    },
    body: JSON.stringify({
      type: "bug",
      subject: "Erro na agenda",
      description: "A agenda não carrega.",
    }),
  });
  return response.json();
}

async function patchTicket(sessionToken, ticketId, body) {
  const headers = { "Content-Type": "application/json" };
  if (sessionToken) {
    headers.Cookie = `session_id=${sessionToken}`;
  }

  return fetch(`${webserver.origin}/api/v1/support-tickets/${ticketId}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/v1/support-tickets/[ticket_id]", () => {
  describe("Usuário anônimo", () => {
    test("Tentando mudar o status", async () => {
      const student = await createUserWithSession("student");
      const ticket = await createTicket(student.session.token);

      const response = await patchTicket(null, ticket.id, {
        status: "resolved",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(403);
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para executar esta ação.",
        action: 'Verifique se o seu usuário possui a feature "update:user"',
        status_code: 403,
      });
    });
  });

  describe("Aluno", () => {
    test("Aluno tentando mudar o status do próprio chamado", async () => {
      const student = await createUserWithSession("student");
      const ticket = await createTicket(student.session.token);

      const response = await patchTicket(student.session.token, ticket.id, {
        status: "resolved",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(403);
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para alterar um chamado.",
        action: "Somente administradores podem alterar o status de um chamado.",
        status_code: 403,
      });
    });
  });

  describe("Admin", () => {
    test("Admin muda o status para em análise", async () => {
      const student = await createUserWithSession("student");
      const admin = await createUserWithSession("admin");
      const ticket = await createTicket(student.session.token);

      const response = await patchTicket(admin.session.token, ticket.id, {
        status: "in_review",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.id).toBe(ticket.id);
      expect(responseBody.status).toBe("in_review");
      expect(responseBody.resolved_at).toBeNull();
      expect(responseBody.updated_at > ticket.updated_at).toBe(true);
    });

    test("Admin muda o status para resolvido", async () => {
      const student = await createUserWithSession("student");
      const admin = await createUserWithSession("admin");
      const ticket = await createTicket(student.session.token);

      const response = await patchTicket(admin.session.token, ticket.id, {
        status: "resolved",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.status).toBe("resolved");
      expect(Date.parse(responseBody.resolved_at)).not.toBeNaN();
    });

    test("Admin com status inválido", async () => {
      const student = await createUserWithSession("student");
      const admin = await createUserWithSession("admin");
      const ticket = await createTicket(student.session.token);

      const response = await patchTicket(admin.session.token, ticket.id, {
        status: "fechado",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(400);
      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "O status do chamado informado é inválido.",
        action: 'Utilize "open", "in_review" ou "resolved".',
        status_code: 400,
      });
    });

    test("Admin com chamado inexistente", async () => {
      const admin = await createUserWithSession("admin");

      const response = await patchTicket(
        admin.session.token,
        "01234567-8910-aaaa-bbbb-cccdddeeefff",
        { status: "resolved" },
      );

      const responseBody = await response.json();
      expect(response.status).toBe(404);
      expect(responseBody).toEqual({
        name: "NotFoundError",
        message: "O chamado informado não foi encontrado no sistema.",
        action: "Verifique se o id do chamado está digitado corretamente.",
        status_code: 404,
      });
    });
  });
});
