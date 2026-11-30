import "dotenv/config";

/** Settings read from the environment, in one place. */
export const env = {
  port: Number(process.env.PORT) || 8080,
  isProduction: process.env.NODE_ENV === "production",
};
