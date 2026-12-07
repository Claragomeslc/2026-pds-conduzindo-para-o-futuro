exports.up = (pgm) => {
  pgm.createTable("support_tickets", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },

    // user_id uuid NOT NULL (FK: users) - quem abriu o chamado
    user_id: {
      type: "uuid",
      notNull: true,
    },

    // Why 6 in length? "report" (denúncia), "bug"
    type: {
      type: "varchar(6)",
      notNull: true,
    },

    // reported_user_id uuid (FK: users) - preenchido só em denúncias
    reported_user_id: {
      type: "uuid",
      notNull: false,
    },

    subject: {
      type: "varchar(150)",
      notNull: true,
    },

    description: {
      type: "text",
      notNull: true,
    },

    // Why 9 in length? "open", "in_review", "resolved"
    status: {
      type: "varchar(9)",
      notNull: true,
      default: "open",
    },

    resolved_at: {
      type: "timestamptz",
      notNull: false,
    },

    // Why timestamp with timezone? https://justatheory.com/2012/04/postgres-use-timestamptz/
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    },

    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("timezone('utc', now())"),
    },
  });
};

exports.down = false;
