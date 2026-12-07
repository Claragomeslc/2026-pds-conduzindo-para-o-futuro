import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import recovery from "models/recovery.js";
import user from "models/user.js";
import { ValidationError } from "infra/errors.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .patch(controller.canRequest("update:recovery_token"), patchHandler)
  .handler(controller.errorHandlers);

async function patchHandler(request, response) {
  const recoveryTokenId = request.query.token_id;
  const userInputValues = request.body;

  if (
    !userInputValues?.password ||
    typeof userInputValues.password !== "string"
  ) {
    throw new ValidationError({
      message: "A nova senha é obrigatória.",
      action: "Informe a nova senha para a sua conta.",
    });
  }

  const validRecoveryToken = await recovery.findOneValidById(recoveryTokenId);

  const userToUpdate = await user.findOneById(validRecoveryToken.user_id);

  await user.update(userToUpdate.username, {
    password: userInputValues.password,
  });

  await recovery.markTokenAsUsed(recoveryTokenId);

  return response.status(200).json({
    message: "Senha alterada com sucesso.",
  });
}
