const { Pool } = require("pg");

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }, // Render / Neon 都適用
    })
  : {
      async query() {
        throw new Error("DATABASE_URL not set");
      },
    };

if (process.env.DATABASE_URL) {
  // pg removes a failed idle client before emitting this background error.
  // Handle it here so a transient disconnect does not terminate every game.
  // Do not log the Error/client object: it contains connection/auth details.
  pool.on("error", (error) => {
    const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(error.code)
      ? error.code : "POOL_BACKGROUND_ERROR";
    console.error("[db] background connection error; failed idle connection removed", code);
  });
} else {
  console.warn("[db] DATABASE_URL not set; static pages can run, DB-backed features are disabled.");
}

module.exports = { pool };
