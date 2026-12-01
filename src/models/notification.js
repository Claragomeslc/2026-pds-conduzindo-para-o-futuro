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

// A aula já foi gravada quando o e-mail é enviado. Se o envio falhar,
// o erro só é registrado, para o agendamento não aparecer como falho.
async function sendSafely({ to, subject, text }) {
  try {
    await email.send({ from: FROM, to, subject, text });
  } catch (error) {
    console.error("Falha ao enviar e-mail de confirmação de agendamento:", error);
  }
}

const notification = {
  sendAppointmentConfirmation,
};

export default notification;
