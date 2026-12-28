import postgres from "postgres";

export const DATABASE_URL = process.env.DATABASE_URL ?? "postgres://postgres:atlas@127.0.0.1:5433/atlas";

// serverless hosts run many short-lived instances behind a pooled connection
const serverless = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);

const g = globalThis as unknown as { __sql?: postgres.Sql };
export const sql = (g.__sql ??= postgres(DATABASE_URL, {
  max: serverless ? 3 : 8,
  prepare: !serverless,
  onnotice: () => {},
  // keep DATE as 'YYYY-MM-DD' text so no timezone can shift a day
  types: { date: { to: 1082, from: [1082], serialize: (v: string) => v, parse: (v: string) => v } },
}));
