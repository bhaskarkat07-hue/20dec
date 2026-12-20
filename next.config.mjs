export default {
  devIndicators: false,
  distDir: process.env.LOCAL_DEMO === "1" ? ".demo-next" : ".next",
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: { cpus: 2 },
};
