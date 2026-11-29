const esbuild = require("esbuild");

esbuild.build({
  entryPoints: ["src/aws-auth-entry.js"],
  bundle: true,
  minify: true,
  format: "iife",
  globalName: "AWSAuthExport",
  outfile: "frontend/js/aws-auth-bundle.js",
  banner: {
    js: 'var global = typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this; if (typeof window !== "undefined" && !window.global) window.global = window;'
  },
  define: {
    "process.env.NODE_ENV": '"production"'
  }
}).then(() => {
  console.log("✅ AWS Auth & DynamoDB bundle built successfully into frontend/js/aws-auth-bundle.js");
}).catch((err) => {
  console.error("❌ Build error:", err);
  process.exit(1);
});
