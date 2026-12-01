import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import user from "models/user.js";
import recovery from "models/recovery.js";
import { NotFoundError, ValidationError } from "infra/errors.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .post(controller.canRequest("create:recovery_token"), postHandler)
  .handler(controller.errorHandlers);

async function postHandler(request, response) {
  const userInputValues = request.body;

  if (!userInputValues?.email || typeof userInputValues.email !== "string") {
    throw new ValidationError({
      message: "O email é obrigatório.",
      action: "Informe o email da sua conta.",
    });
  }

  let userFound = null;

  try {
    userFound = await user.findOneByEmail(userInputValues.email);
  } catch (error) {
    if (!(error instanceof NotFoundError)) {
      throw error;
    }
  }

  if (userFound && userFound.status === "active") {
    const recoveryToken = await recovery.create(userFound.id);
    await recovery.sendEmailToUser(userFound, recoveryToken);
  }

  return response.status(202).json({
    message:
      "Se o email informado estiver cadastrado, enviaremos um link para recuperar a senha.",
  });
}
