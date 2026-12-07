import { createRouter } from "next-connect";
import controller from "infra/controller.js";
import supportTicket from "models/support-ticket.js";
import { ForbiddenError } from "infra/errors.js";

export default createRouter()
  .use(controller.injectAnonymousOrUser)
  .patch(controller.canRequest("update:user"), patchHandler)
  .handler(controller.errorHandlers);

async function patchHandler(request, response) {
  const ticketId = request.query.ticket_id;
  const inputValues = request.body;

  const userTryingToPatch = request.context.user;
  if (userTryingToPatch.role !== "admin") {
    throw new ForbiddenError({
      message: "Você não possui permissão para alterar um chamado.",
      action: "Somente administradores podem alterar o status de um chamado.",
    });
  }

  const updatedTicket = await supportTicket.updateStatus(ticketId, inputValues);

  return response.status(200).json(updatedTicket);
}
