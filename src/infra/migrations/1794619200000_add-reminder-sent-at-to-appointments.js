exports.up = (pgm) => {
  pgm.addColumns("appointments", {
    reminder_sent_at: {
      type: "timestamptz",
      notNull: false,
    },
  });
};

exports.down = false;
