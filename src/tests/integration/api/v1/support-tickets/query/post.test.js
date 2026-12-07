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

async function postTicket(sessionToken, body) {
  const response = await fetch(`${webserver.origin}/api/v1/support-tickets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `session_id=${sessionToken}`,
    },
    body: JSON.stringify(body),
  });
  return response.json();
}

async function queryTickets(sessionToken, body) {
  const headers = { "Content-Type": "application/json" };
  if (sessionToken) {
    headers.Cookie = `session_id=${sessionToken}`;
  }

  return fetch(`${webserver.origin}/api/v1/support-tickets/query`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/support-tickets/query", () => {
  let studentA;
  let studentB;
  let instructor;
  let admin;

  beforeAll(async () => {
    studentA = await createUserWithSession("student");
    studentB = await createUserWithSession("student");
    instructor = await createUserWithSession("instructor");
    admin = await createUserWithSession("admin");

    // Aluno A: 1 bug e 1 denúncia
    await postTicket(studentA.session.token, {
      type: "bug",
      subject: "Erro na agenda",
      description: "A agenda não carrega.",
    });
    await postTicket(studentA.session.token, {
      type: "report",
      reported_user_id: instructor.user.id,
      subject: "Instrutor faltou",
      description: "O instrutor não apareceu.",
    });

    // Aluno B: 1 bug
    await postTicket(studentB.session.token, {
      type: "bug",
      subject: "Erro no login",
      description: "Não consigo entrar.",
    });

    // Instrutor: 1 denúncia
    await postTicket(instructor.session.token, {
      type: "report",
      reported_user_id: studentA.user.id,
      subject: "Aluno desrespeitoso",
      description: "O aluno foi desrespeitoso.",
    });
  });

  describe("Usuário anônimo", () => {
    test("Tentando listar chamados", async () => {
      const response = await queryTickets(null, {});

      const responseBody = await response.json();
      expect(response.status).toBe(403);
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para executar esta ação.",
        action: 'Verifique se o seu usuário possui a feature "read:session"',
        status_code: 403,
      });
    });
  });

  describe("Aluno e instrutor", () => {
    test("Aluno vê só os próprios chamados", async () => {
      const response = await queryTickets(studentA.session.token, {});

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.total).toBe(2);
      responseBody.support_tickets.forEach((ticket) => {
        expect(ticket.user_id).toBe(studentA.user.id);
      });
    });

    test("Aluno tentando ver os chamados de outro aluno", async () => {
      const response = await queryTickets(studentA.session.token, {
        filters: { user_id: studentB.user.id },
      });

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.total).toBe(2);
      responseBody.support_tickets.forEach((ticket) => {
        expect(ticket.user_id).toBe(studentA.user.id);
      });
    });

    test("Instrutor vê só os próprios chamados", async () => {
      const response = await queryTickets(instructor.session.token, {});

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.total).toBe(1);
      expect(responseBody.support_tickets[0].user_id).toBe(instructor.user.id);
    });
  });

  describe("Admin", () => {
    test("Admin vê todos os chamados", async () => {
      const response = await queryTickets(admin.session.token, {});

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.total).toBe(4);
      expect(responseBody.support_tickets.length).toBe(4);
    });

    test("Admin filtrando por tipo bug", async () => {
      const response = await queryTickets(admin.session.token, {
        filters: { type: "bug" },
      });

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.total).toBe(2);
      responseBody.support_tickets.forEach((ticket) => {
        expect(ticket.type).toBe("bug");
      });
    });

    test("Admin filtrando pelo usuário que abriu", async () => {
      const response = await queryTickets(admin.session.token, {
        filters: { user_id: studentB.user.id },
      });

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.total).toBe(1);
      expect(responseBody.support_tickets[0].user_id).toBe(studentB.user.id);
    });

    test("Admin com paginação", async () => {
      const response = await queryTickets(admin.session.token, {
        sort: { created_at: "DESC" },
        pagination: { page: 1, limit: 3 },
      });

      const responseBody = await response.json();
      expect(response.status).toBe(200);
      expect(responseBody.total).toBe(4);
      expect(responseBody.support_tickets.length).toBe(3);
    });

    test("Admin com status inválido no filtro", async () => {
      const response = await queryTickets(admin.session.token, {
        filters: { status: "fechado" },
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
  });
});
