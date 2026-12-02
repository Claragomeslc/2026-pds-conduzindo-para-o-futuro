import database from "infra/database.js";
import { ValidationError, NotFoundError } from "infra/errors.js";

async function findOneById(ticketId) {
  const results = await database.query({
    text: `
      SELECT
        *
      FROM
        support_tickets
      WHERE
        id = $1
      LIMIT
        1
      ;`,
    values: [ticketId],
  });

  if (results.rowCount === 0) {
    throw new NotFoundError({
      message: "O chamado informado não foi encontrado no sistema.",
      action: "Verifique se o id do chamado está digitado corretamente.",
    });
  }

  return results.rows[0];
}

async function create(userId, inputValues) {
  validateType(inputValues.type);
  validateText(inputValues.subject, "assunto", 150);
  validateText(inputValues.description, "descrição");

  if (inputValues.type === "report" && !inputValues.reported_user_id) {
    throw new ValidationError({
      message: "Na denúncia, é preciso informar o usuário denunciado.",
      action: "Informe o campo reported_user_id.",
    });
  }

  if (inputValues.type === "bug") {
    inputValues.reported_user_id = null;
  }

  const results = await database.query({
    text: `
      INSERT INTO support_tickets (
          user_id, type, reported_user_id, subject, description
        )
      VALUES
        ($1, $2, $3, $4, $5)
      RETURNING
        *
      ;`,
    values: [
      userId,
      inputValues.type,
      inputValues.reported_user_id,
      inputValues.subject.trim(),
      inputValues.description.trim(),
    ],
  });

  return results.rows[0];
}

async function updateStatus(ticketId, inputValues) {
  await findOneById(ticketId);
  validateStatus(inputValues.status);

  const results = await database.query({
    text: `
      UPDATE
        support_tickets
      SET
        status = $2,
        resolved_at = CASE WHEN $3 THEN timezone('utc', now()) ELSE NULL END,
        updated_at = timezone('utc', now())
      WHERE
        id = $1
      RETURNING
        *
      ;`,
    values: [ticketId, inputValues.status, inputValues.status === "resolved"],
  });

  return results.rows[0];
}

async function queryAll(inputParams) {
  let sqlQuery = `
    FROM
      support_tickets
    WHERE
      1 = 1
  `;
  let sqlSort = "";
  let sqlPagination = "";
  let values = [];
  let countValues = [];
  const filters = inputParams.filters || {};

  if (filters.user_id) {
    values.push(filters.user_id);
    countValues.push(filters.user_id);
    sqlQuery += ` AND user_id = $${values.length} `;
  }
  if (filters.type) {
    validateType(filters.type);
    values.push(filters.type);
    countValues.push(filters.type);
    sqlQuery += ` AND type = $${values.length} `;
  }
  if (filters.status) {
    validateStatus(filters.status);
    values.push(filters.status);
    countValues.push(filters.status);
    sqlQuery += ` AND status = $${values.length} `;
  }

  const sort = inputParams.sort || {};
  const sortFields = [];
  Object.keys(sort).forEach((chave) => {
    const direction = String(sort[chave]).toUpperCase();
    const allowedFields = ["created_at", "status"];

    if (
      !allowedFields.includes(chave) ||
      !["ASC", "DESC"].includes(direction)
    ) {
      throw new ValidationError({
        message: "O campo ou a direção de ordenação informados são inválidos.",
        action: "Utilize um dos campos de ordenação permitidos e ASC ou DESC.",
      });
    }

    sortFields.push(`${chave} ${direction}`);
  });
  if (sortFields.length > 0) {
    sqlSort += ` ORDER BY ${sortFields.join(", ")} `;
  }

  const pagination = inputParams.pagination || {};
  if (pagination.page && pagination.limit) {
    const offset = (pagination.page - 1) * pagination.limit;
    values.push(pagination.limit, offset);
    sqlPagination += ` LIMIT $${values.length - 1} OFFSET $${values.length} `;
  }

  const count = await database.query({
    text: `SELECT COUNT(*) ${sqlQuery}`,
    values: countValues,
  });

  const results = await database.query({
    text: `SELECT * ${sqlQuery} ${sqlSort} ${sqlPagination}`,
    values: values,
  });

  return {
    total: parseInt(count.rows[0].count),
    support_tickets: results.rows,
  };
}

function validateType(type) {
  const validTypes = ["report", "bug"];
  if (!validTypes.includes(type)) {
    throw new ValidationError({
      message: "O tipo do chamado informado é inválido.",
      action: 'Utilize "report" para denúncia ou "bug" para erro no sistema.',
    });
  }

  return true;
}

function validateStatus(status) {
  const validStatus = ["open", "in_review", "resolved"];
  if (!validStatus.includes(status)) {
    throw new ValidationError({
      message: "O status do chamado informado é inválido.",
      action: 'Utilize "open", "in_review" ou "resolved".',
    });
  }

  return true;
}

function validateText(text, fieldName, maxLength) {
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new ValidationError({
      message: `O campo ${fieldName} é obrigatório.`,
      action: `Preencha o campo ${fieldName}.`,
    });
  }

  if (maxLength && text.trim().length > maxLength) {
    throw new ValidationError({
      message: `O campo ${fieldName} pode ter no máximo ${maxLength} caracteres.`,
      action: `Diminua o texto do campo ${fieldName}.`,
    });
  }

  return true;
}

const supportTicket = {
  findOneById,
  create,
  updateStatus,
  queryAll,
};

export default supportTicket;
