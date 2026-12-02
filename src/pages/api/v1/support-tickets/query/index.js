import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import supportTicket from "models/support-ticket.js";
import { ForbiddenError } from "infra/errors.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .post(controller.canRequest("read:session"), postHandler)
  .handler(controller.errorHandlers);

async function postHandler(request, response) {
  const inputParams = request.body || {};
  inputParams.filters = inputParams.filters || {};

  const userTryingToQuery = request.context.user;

  if (userTryingToQuery.role === "admin") {
    // O admin vê todos os chamados.
  } else if (
    userTryingToQuery.role === "student" ||
    userTryingToQuery.role === "instructor"
  ) {
    // Aluno e instrutor veem só os chamados que eles abriram.
    inputParams.filters.user_id = userTryingToQuery.id;
  } else {
    throw new ForbiddenError({
      message: "Você não possui permissão para buscar chamados.",
      action:
        "Verifique se você possui a feature necessária para buscar chamados.",
    });
  }

  const results = await supportTicket.queryAll(inputParams);

  return response.status(200).json(results);
}
