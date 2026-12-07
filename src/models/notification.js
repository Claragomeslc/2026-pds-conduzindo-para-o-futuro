import email from "infra/email.js";

const FROM = "Conduzindo Para O Futuro <contato@conduzindoparaofuturo.com.br>";

function formatDateTime(dateInput) {
  return new Date(dateInput).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "full",
    timeStyle: "short",
  });
}

function formatTime(dateInput) {
  return new Date(dateInput).toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    timeStyle: "short",
  });
}

async function sendAppointmentConfirmation(
  appointmentObject,
  studentUser,
  instructorUser,
) {
  const startsAt = formatDateTime(appointmentObject.starts_at);
  const endsAt = formatTime(appointmentObject.ends_at);

  await sendSafely({
    to: studentUser.email,
    subject: "Sua aula foi agendada no Conduzindo Para O Futuro!",
    text: `${studentUser.username}, sua aula com ${instructorUser.fullname} foi agendada com sucesso.

Início: ${startsAt}
Término: ${endsAt}
Valor: R$ ${appointmentObject.price}

Atenciosamente,
Equipe Conduzindo Para O Futuro`,
  });

  await sendSafely({
    to: instructorUser.email,
    subject: "Você tem um novo agendamento no Conduzindo Para O Futuro!",
    text: `${instructorUser.username}, ${studentUser.fullname} agendou uma aula com você.

Início: ${startsAt}
Término: ${endsAt}
Valor: R$ ${appointmentObject.price}

Atenciosamente,
Equipe Conduzindo Para O Futuro`,
  });
}

// RF13: lembrete enviado ao aluno e ao instrutor de uma aula paga que está
// perto de começar.
async function sendAppointmentReminder(
  appointmentObject,
  studentUser,
  instructorUser,
) {
  const startsAt = formatDateTime(appointmentObject.starts_at);
  const endsAt = formatTime(appointmentObject.ends_at);

  await sendSafely({
    to: studentUser.email,
    subject: "Lembrete: você tem uma aula no Conduzindo Para O Futuro!",
    text: `${studentUser.username}, não esqueça: sua aula com ${instructorUser.fullname} está chegando.

Início: ${startsAt}
Término: ${endsAt}

Atenciosamente,
Equipe Conduzindo Para O Futuro`,
  });

  await sendSafely({
    to: instructorUser.email,
    subject: "Lembrete: você tem uma aula no Conduzindo Para O Futuro!",
    text: `${instructorUser.username}, não esqueça: sua aula com ${studentUser.fullname} está chegando.

Início: ${startsAt}
Término: ${endsAt}

Atenciosamente,
Equipe Conduzindo Para O Futuro`,
  });
}

// RF23: aviso enviado à equipe (SUPPORT_EMAIL) quando um aluno ou um
// instrutor abre um chamado de suporte.
async function sendSupportTicketAlert(ticketObject, openerUser, reportedUser) {
  const supportEmail = process.env.SUPPORT_EMAIL;

  if (!supportEmail) {
    console.error(
      "SUPPORT_EMAIL não configurado: aviso do chamado de suporte não enviado.",
    );
    return;
  }

  const typeLabel = ticketObject.type === "report" ? "Denúncia" : "Bug";
  const openerRole = openerUser.role === "student" ? "aluno" : "instrutor";
  const openedAt = formatDateTime(ticketObject.created_at);

  const reportedLine = reportedUser
    ? `\nUsuário denunciado: ${reportedUser.username} (${reportedUser.email})`
    : "";

  await sendSafely({
    to: supportEmail,
    subject: `Novo chamado de suporte (${typeLabel}): ${ticketObject.subject}`,
    text: `Um novo chamado de suporte foi aberto no Conduzindo Para O Futuro.

Tipo: ${typeLabel}
Aberto por: ${openerUser.username} (${openerRole}, ${openerUser.email})${reportedLine}
Data: ${openedAt}
Id do chamado: ${ticketObject.id}

Assunto: ${ticketObject.subject}

Descrição:
${ticketObject.description}`,
  });
}

// O registro (aula ou chamado) já foi gravado quando o e-mail é enviado.
// Se o envio falhar, o erro só é registrado, para a operação não aparecer
// como falha.
async function sendSafely({ to, subject, text }) {
  try {
    await email.send({ from: FROM, to, subject, text });
  } catch (error) {
    console.error("Falha ao enviar e-mail de aviso:", error);
  }
}

const notification = {
  sendAppointmentConfirmation,
  sendAppointmentReminder,
  sendSupportTicketAlert,
};

export default notification;
