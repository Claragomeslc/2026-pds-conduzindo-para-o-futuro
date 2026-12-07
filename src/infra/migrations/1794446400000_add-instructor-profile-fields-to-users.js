exports.up = (pgm) => {
  pgm.addColumns("users", {
    lesson_price: {
      type: "numeric(10,2)",
      notNull: false,
    },

    service_city: {
      type: "varchar(100)",
      notNull: false,
    },

    service_neighborhood: {
      type: "varchar(100)",
      notNull: false,
    },

    description: {
      type: "text",
      notNull: false,
    },
  });
};

exports.down = false;
