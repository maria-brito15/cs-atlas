const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Next inlines its bootstrap scripts, so script-src needs 'unsafe-inline' without a nonce setup
  { key: "Content-Security-Policy", value: `default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn-api.pandascore.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` },
];
export default { poweredByHeader: false, headers: async () => [{ source: "/:path*", headers }] };
