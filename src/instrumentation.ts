/** Runs once when a server instance starts. Serverless hosts cannot keep a sync running, so they use the scheduled workflow. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.AUTO_SYNC !== "off" && !process.env.AWS_LAMBDA_FUNCTION_NAME && !process.env.VERCEL) {
    (await import("./lib/auto-sync.ts")).startAutoSync();
  }
}
