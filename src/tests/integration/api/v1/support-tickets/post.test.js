import { version as uuidVersion } from "uuid";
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
  const headers = { "Content-Type": "application/json" };
  if (sessionToken) {
    headers.Cookie = `session_id=${sessionToken}`;
  }

  return fetch(`${webserver.origin}/api/v1/support-tickets`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("POST /api/v1/support-tickets", () => {
  describe("Usuário anônimo", () => {
    test("Tentando abrir um chamado", async () => {
      const response = await postTicket(null, {
        type: "bug",
        subject: "Erro na agenda",
        description: "A agenda não carrega.",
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

  describe("Usuário logado", () => {
    test("Admin tentando abrir um chamado", async () => {
      const admin = await createUserWithSession("admin");

      const response = await postTicket(admin.session.token, {
        type: "bug",
        subject: "Erro na agenda",
        description: "A agenda não carrega.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(403);
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para abrir um chamado.",
        action: "Somente alunos e instrutores podem abrir chamados de suporte.",
        status_code: 403,
      });
    });

    test("Aluno abrindo chamado de bug", async () => {
      const student = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "bug",
        subject: "Erro na agenda",
        description: "A agenda não carrega quando escolho um instrutor.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(201);
      expect(responseBody).toEqual({
        id: responseBody.id,
        user_id: student.user.id,
        type: "bug",
        reported_user_id: null,
        subject: "Erro na agenda",
        description: "A agenda não carrega quando escolho um instrutor.",
        status: "open",
        resolved_at: null,
        created_at: responseBody.created_at,
        updated_at: responseBody.updated_at,
      });

      expect(uuidVersion(responseBody.id)).toBe(4);
      expect(Date.parse(responseBody.created_at)).not.toBeNaN();
      expect(Date.parse(responseBody.updated_at)).not.toBeNaN();
    });

    test("Aluno denunciando instrutor", async () => {
      const student = await createUserWithSession("student");
      const instructor = await createUserWithSession("instructor");

      const response = await postTicket(student.session.token, {
        type: "report",
        reported_user_id: instructor.user.id,
        subject: "Instrutor faltou",
        description: "O instrutor não apareceu na aula marcada.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(201);
      expect(responseBody.user_id).toBe(student.user.id);
      expect(responseBody.type).toBe("report");
      expect(responseBody.reported_user_id).toBe(instructor.user.id);
      expect(responseBody.status).toBe("open");
    });

    test("Instrutor denunciando aluno", async () => {
      const instructor = await createUserWithSession("instructor");
      const student = await createUserWithSession("student");

      const response = await postTicket(instructor.session.token, {
        type: "report",
        reported_user_id: student.user.id,
        subject: "Aluno desrespeitoso",
        description: "O aluno foi desrespeitoso durante a aula.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(201);
      expect(responseBody.user_id).toBe(instructor.user.id);
      expect(responseBody.type).toBe("report");
      expect(responseBody.reported_user_id).toBe(student.user.id);
    });

    test("Aluno tentando denunciar outro aluno", async () => {
      const student = await createUserWithSession("student");
      const student2 = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "report",
        reported_user_id: student2.user.id,
        subject: "Denúncia",
        description: "Denúncia de outro aluno.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(403);
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para denunciar este usuário.",
        action: "Alunos só podem denunciar usuários com perfil de instrutor.",
        status_code: 403,
      });
    });

    test("Instrutor tentando denunciar outro instrutor", async () => {
      const instructor = await createUserWithSession("instructor");
      const instructor2 = await createUserWithSession("instructor");

      const response = await postTicket(instructor.session.token, {
        type: "report",
        reported_user_id: instructor2.user.id,
        subject: "Denúncia",
        description: "Denúncia de outro instrutor.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(403);
      expect(responseBody).toEqual({
        name: "ForbiddenError",
        message: "Você não possui permissão para denunciar este usuário.",
        action: "Instrutores só podem denunciar usuários com perfil de aluno.",
        status_code: 403,
      });
    });

    test("Denúncia sem informar o usuário denunciado", async () => {
      const student = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "report",
        subject: "Denúncia",
        description: "Esqueci de informar quem.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(400);
      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "Na denúncia, é preciso informar o usuário denunciado.",
        action: "Informe o campo reported_user_id.",
        status_code: 400,
      });
    });

    test("Com tipo inválido", async () => {
      const student = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "elogio",
        subject: "Elogio",
        description: "Gostei muito do sistema.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(400);
      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "O tipo do chamado informado é inválido.",
        action: 'Utilize "report" para denúncia ou "bug" para erro no sistema.',
        status_code: 400,
      });
    });

    test("Sem assunto", async () => {
      const student = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "bug",
        subject: "   ",
        description: "A agenda não carrega.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(400);
      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "O campo assunto é obrigatório.",
        action: "Preencha o campo assunto.",
        status_code: 400,
      });
    });

    test("Com assunto maior que 150 caracteres", async () => {
      const student = await createUserWithSession("student");

      const response = await postTicket(student.session.token, {
        type: "bug",
        subject: "a".repeat(151),
        description: "A agenda não carrega.",
      });

      const responseBody = await response.json();
      expect(response.status).toBe(400);
      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "O campo assunto pode ter no máximo 150 caracteres.",
        action: "Diminua o texto do campo assunto.",
        status_code: 400,
      });
    });
  });
});
