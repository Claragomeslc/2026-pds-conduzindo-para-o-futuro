import database from "infra/database.js";
import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

const NEUTRAL_MESSAGE =
  "Se o email informado estiver cadastrado, enviaremos um link para recuperar a senha.";

async function postRecovery(body) {
  return await fetch(`${webserver.origin}/api/v1/recovery`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function countTokensByUserId(userId) {
  const results = await database.query({
    text: `
      SELECT
        COUNT(*)
      FROM
        password_recovery_tokens
      WHERE
        user_id = $1
      ;`,
    values: [userId],
  });

  return parseInt(results.rows[0].count);
}

describe("POST /api/v1/recovery", () => {
  describe("Usuário anônimo", () => {
    test("Sem informar o email", async () => {
      const response = await postRecovery({});

      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "O email é obrigatório.",
        action: "Informe o email da sua conta.",
        status_code: 400,
      });
    });

    test("Com email inexistente", async () => {
      const response = await postRecovery({
        email: "nao.existe@exemplo.com",
      });

      expect(response.status).toBe(202);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        message: NEUTRAL_MESSAGE,
      });
    });

    test("Com email de conta ainda não ativada", async () => {
      const createdUser = await orchestrator.createUser();

      const response = await postRecovery({
        email: createdUser.email,
      });

      expect(response.status).toBe(202);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        message: NEUTRAL_MESSAGE,
      });

      expect(await countTokensByUserId(createdUser.id)).toBe(0);
    });

    test("Com email de conta ativa", async () => {
      const createdUser = await orchestrator.createUser();
      await orchestrator.activateUser(createdUser);

      const response = await postRecovery({
        email: createdUser.email,
      });

      expect(response.status).toBe(202);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        message: NEUTRAL_MESSAGE,
      });

      expect(await countTokensByUserId(createdUser.id)).toBe(1);
    });
  });
});
