import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import user from "models/user.js";
import supportTicket from "models/support-ticket.js";
import notification from "models/notification.js";
import { ForbiddenError } from "infra/errors.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .post(controller.canRequest("update:user"), postHandler)
  .handler(controller.errorHandlers);

async function postHandler(request, response) {
  const inputValues = request.body;

  const userTryingToPost = request.context.user;
  if (
    userTryingToPost.role !== "student" &&
    userTryingToPost.role !== "instructor"
  ) {
    throw new ForbiddenError({
      message: "Você não possui permissão para abrir um chamado.",
      action: "Somente alunos e instrutores podem abrir chamados de suporte.",
    });
  }

  let targetUserReported = null;

  if (inputValues.type === "report" && inputValues.reported_user_id) {
    targetUserReported = await user.findOneById(inputValues.reported_user_id);

    if (
      userTryingToPost.role === "student" &&
      targetUserReported.role !== "instructor"
    ) {
      throw new ForbiddenError({
        message: "Você não possui permissão para denunciar este usuário.",
        action: "Alunos só podem denunciar usuários com perfil de instrutor.",
      });
    }

    if (
      userTryingToPost.role === "instructor" &&
      targetUserReported.role !== "student"
    ) {
      throw new ForbiddenError({
        message: "Você não possui permissão para denunciar este usuário.",
        action: "Instrutores só podem denunciar usuários com perfil de aluno.",
      });
    }
  }

  const newTicket = await supportTicket.create(
    userTryingToPost.id,
    inputValues,
  );

  await notification.sendSupportTicketAlert(
    newTicket,
    userTryingToPost,
    targetUserReported,
  );

  return response.status(201).json(newTicket);
}
