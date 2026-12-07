import email from "infra/email.js";
import database from "infra/database.js";
import webserver from "infra/webserver.js";
import { NotFoundError } from "infra/errors.js";

const EXPIRATION_IN_MILLISECONDS = 60 * 15 * 1000; // 15 minutes

async function findOneValidById(tokenId) {
  const recoveryTokenObject = await runSelectQuery(tokenId);

  return recoveryTokenObject;

  async function runSelectQuery(tokenId) {
    const results = await database.query({
      text: `
       SELECT
         *
       FROM
         password_recovery_tokens
       WHERE
         id = $1
         AND expires_at > NOW()
         AND used_at IS NULL
       LIMIT
         1
     ;`,
      values: [tokenId],
    });

    if (results.rowCount === 0) {
      throw new NotFoundError({
        message:
          "O token de recuperação de senha utilizado não foi encontrado no sistema ou expirou.",
        action: "Solicite um novo link de recuperação de senha.",
      });
    }

    return results.rows[0];
  }
}

async function create(userId) {
  const expiresAt = new Date(Date.now() + EXPIRATION_IN_MILLISECONDS);

  const newToken = await runInsertQuery(userId, expiresAt);
  return newToken;

  async function runInsertQuery(userId, expiresAt) {
    const results = await database.query({
      text: `
        INSERT INTO
          password_recovery_tokens (user_id, expires_at)
        VALUES
          ($1, $2)
        RETURNING
          *
      ;`,
      values: [userId, expiresAt],
    });

    return results.rows[0];
  }
}

async function markTokenAsUsed(recoveryTokenId) {
  const usedRecoveryToken = await runUpdateQuery(recoveryTokenId);
  return usedRecoveryToken;

  async function runUpdateQuery(recoveryTokenId) {
    const results = await database.query({
      text: `
       UPDATE
         password_recovery_tokens
       SET
         used_at = timezone('utc', now()),
         updated_at = timezone('utc', now())
       WHERE
         id = $1
       RETURNING
         *
     `,
      values: [recoveryTokenId],
    });

    return results.rows[0];
  }
}

async function sendEmailToUser(user, recoveryToken) {
  await email.send({
    from: "Conduzindo Para O Futuro <contato@conduzindoparaofuturo.com.br>",
    to: user.email,
    subject: "Recupere sua senha no Conduzindo Para O Futuro!",
    text: `${user.username}, clique no link abaixo para criar uma nova senha no Conduzindo Para O Futuro:

${webserver.origin}/recuperar-senha/${recoveryToken.id}

Se você não pediu essa recuperação, ignore este e-mail. O link vale por 15 minutos.

Atenciosamente,
Equipe Conduzindo Para O Futuro`,
  });
}

const recovery = {
  findOneValidById,
  create,
  markTokenAsUsed,
  sendEmailToUser,
  EXPIRATION_IN_MILLISECONDS,
};

export default recovery;
