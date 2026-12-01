import recovery from "models/recovery.js";
import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function patchRecovery(tokenId, body) {
  return await fetch(`${webserver.origin}/api/v1/recovery/${tokenId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/v1/recovery/[token_id]", () => {
  describe("Usuário anônimo", () => {
    test("Com token inexistente", async () => {
      const response = await patchRecovery(
        "256bc49a-132a-42e4-8334-998fd17ee71e",
        { password: "novaSenha123" },
      );

      expect(response.status).toBe(404);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "NotFoundError",
        message:
          "O token de recuperação de senha utilizado não foi encontrado no sistema ou expirou.",
        action: "Solicite um novo link de recuperação de senha.",
        status_code: 404,
      });
    });

    test("Com token expirado", async () => {
      jest.useFakeTimers({
        now: new Date(Date.now() - recovery.EXPIRATION_IN_MILLISECONDS),
      });

      const createdUser = await orchestrator.createUser();
      const expiredToken = await recovery.create(createdUser.id);

      jest.useRealTimers();

      const response = await patchRecovery(expiredToken.id, {
        password: "novaSenha123",
      });

      expect(response.status).toBe(404);

      const responseBody = await response.json();

      expect(responseBody.name).toBe("NotFoundError");
    });

    test("Com token válido, mas sem informar a nova senha", async () => {
      const createdUser = await orchestrator.createUser();
      const recoveryToken = await recovery.create(createdUser.id);

      const response = await patchRecovery(recoveryToken.id, {});

      expect(response.status).toBe(400);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        name: "ValidationError",
        message: "A nova senha é obrigatória.",
        action: "Informe a nova senha para a sua conta.",
        status_code: 400,
      });
    });

    test("Com token válido e nova senha", async () => {
      const createdUser = await orchestrator.createUser();
      await orchestrator.activateUser(createdUser);
      const recoveryToken = await recovery.create(createdUser.id);

      const response = await patchRecovery(recoveryToken.id, {
        password: "novaSenha123",
      });

      expect(response.status).toBe(200);

      const responseBody = await response.json();

      expect(responseBody).toEqual({
        message: "Senha alterada com sucesso.",
      });

      const loginResponse = await fetch(`${webserver.origin}/api/v1/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: createdUser.email,
          password: "novaSenha123",
        }),
      });

      expect(loginResponse.status).toBe(201);
    });

    test("Com token já utilizado", async () => {
      const createdUser = await orchestrator.createUser();
      const recoveryToken = await recovery.create(createdUser.id);

      const response1 = await patchRecovery(recoveryToken.id, {
        password: "novaSenha123",
      });

      expect(response1.status).toBe(200);

      const response2 = await patchRecovery(recoveryToken.id, {
        password: "outraSenha456",
      });

      expect(response2.status).toBe(404);

      const response2Body = await response2.json();

      expect(response2Body.name).toBe("NotFoundError");
    });
  });
});
