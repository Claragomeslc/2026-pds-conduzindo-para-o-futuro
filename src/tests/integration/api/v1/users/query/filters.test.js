import orchestrator from "tests/orchestrator.js";
import webserver from "infra/webserver.js";

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.clearDatabase();
  await orchestrator.runPendingMigrations();
});

async function createActiveInstructor(data) {
  const instructor = await orchestrator.createUser({
    role: "instructor",
    ...data,
  });
  await orchestrator.activateUser(instructor);
  return instructor;
}

async function queryUsers(token, filters) {
  const response = await fetch(`${webserver.origin}/api/v1/users/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `session_id=${token}`,
    },
    body: JSON.stringify({ filters: { role: "instructor", ...filters } }),
  });

  return { response, responseBody: await response.json() };
}

function sortedUsernames(users) {
  return users.map((user) => user.username).sort();
}

describe("POST /api/v1/users/query (filtros por cidade, bairro e preço)", () => {
  let sessionToken;
  let centro;
  let batel;
  let aguaVerde;
  let saoJose;

  beforeAll(async () => {
    centro = await createActiveInstructor({
      service_city: "Curitiba",
      service_neighborhood: "Centro",
      lesson_price: 80,
    });
    batel = await createActiveInstructor({
      service_city: "Curitiba",
      service_neighborhood: "Batel",
      lesson_price: 120,
      description: "Aulas de direção defensiva",
    });
    aguaVerde = await createActiveInstructor({
      service_city: "curitiba ",
      service_neighborhood: "Água Verde",
      lesson_price: 60,
    });
    saoJose = await createActiveInstructor({
      service_city: "São José dos Pinhais",
      service_neighborhood: "Centro",
      lesson_price: 100,
    });
    // Instrutor sem cidade, bairro nem preço: não pode aparecer nos filtros
    await createActiveInstructor({});

    const loggedUser = await orchestrator.createUser();
    await orchestrator.activateUser(loggedUser);
    const sessionObject = await orchestrator.createSession(loggedUser);
    sessionToken = sessionObject.token;
  });

  test("Filtrando por cidade, ignorando maiúsculas e espaços", async () => {
    const { response, responseBody } = await queryUsers(sessionToken, {
      service_city: "CURITIBA",
    });

    expect(response.status).toBe(200);
    expect(responseBody.total).toBe(3);
    responseBody.users.forEach((user) => {
      expect(user.service_city.trim().toLowerCase()).toBe("curitiba");
    });
  });

  test("Filtrando por cidade sem acento", async () => {
    const { response, responseBody } = await queryUsers(sessionToken, {
      service_city: "sao jose dos pinhais",
    });

    expect(response.status).toBe(200);
    expect(responseBody.total).toBe(1);
    expect(responseBody.users[0].username).toBe(saoJose.username);
  });

  test("Filtrando por cidade e bairro", async () => {
    const byBatel = await queryUsers(sessionToken, {
      service_city: "Curitiba",
      service_neighborhood: "batel",
    });

    expect(byBatel.response.status).toBe(200);
    expect(byBatel.responseBody.total).toBe(1);
    expect(byBatel.responseBody.users[0].username).toBe(batel.username);

    const byAguaVerde = await queryUsers(sessionToken, {
      service_city: "Curitiba",
      service_neighborhood: "agua verde",
    });

    expect(byAguaVerde.response.status).toBe(200);
    expect(byAguaVerde.responseBody.total).toBe(1);
    expect(byAguaVerde.responseBody.users[0].username).toBe(
      aguaVerde.username,
    );
  });

  test("Filtrando por faixa de preço", async () => {
    const { response, responseBody } = await queryUsers(sessionToken, {
      lesson_price: { min: 70, max: 110 },
    });

    expect(response.status).toBe(200);
    expect(responseBody.total).toBe(2);
    expect(sortedUsernames(responseBody.users)).toEqual(
      [centro.username, saoJose.username].sort(),
    );
  });

  test("Filtrando só pelo preço mínimo", async () => {
    const { response, responseBody } = await queryUsers(sessionToken, {
      lesson_price: { min: 100 },
    });

    expect(response.status).toBe(200);
    expect(responseBody.total).toBe(2);
    expect(sortedUsernames(responseBody.users)).toEqual(
      [batel.username, saoJose.username].sort(),
    );
  });

  test("Filtrando por cidade e preço máximo", async () => {
    const { response, responseBody } = await queryUsers(sessionToken, {
      service_city: "Curitiba",
      lesson_price: { max: 80 },
    });

    expect(response.status).toBe(200);
    expect(responseBody.total).toBe(2);
    expect(sortedUsernames(responseBody.users)).toEqual(
      [centro.username, aguaVerde.username].sort(),
    );
  });

  test("A resposta traz preço, cidade, bairro e descrição, e não traz CNH nem CRV", async () => {
    const { response, responseBody } = await queryUsers(sessionToken, {
      service_city: "Curitiba",
      service_neighborhood: "Batel",
    });

    expect(response.status).toBe(200);

    const user = responseBody.users[0];
    expect(Number(user.lesson_price)).toBe(120);
    expect(user.service_city).toBe("Curitiba");
    expect(user.service_neighborhood).toBe("Batel");
    expect(user.description).toBe("Aulas de direção defensiva");
    expect(user.cnh).toBeUndefined();
    expect(user.crv).toBeUndefined();
  });

  test("Com preço inválido no filtro", async () => {
    const invalidMin = await queryUsers(sessionToken, {
      lesson_price: { min: "abc" },
    });

    expect(invalidMin.response.status).toBe(400);
    expect(invalidMin.responseBody.message).toBe(
      "O valor de preço informado para o filtro é inválido.",
    );

    const negativeMax = await queryUsers(sessionToken, {
      lesson_price: { max: -5 },
    });

    expect(negativeMax.response.status).toBe(400);
  });
});
