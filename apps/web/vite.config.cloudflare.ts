import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import rsc from "@vitejs/plugin-rsc";
import { defineConfig } from "vite";
import { previewFonts } from "./vite/previewFonts.ts";
import { serverFnDiscovery } from "./vite/serverFnDiscovery.ts";

// The deploy scripts name the stage's config here: `wrangler deploy`
// ships the config this build emits, not one passed with `--config`.
const { WRANGLER_CONFIG } = process.env;

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    previewFonts(),
    tailwindcss(),
    cloudflare({
      ...(WRANGLER_CONFIG ? { configPath: WRANGLER_CONFIG } : {}),
      // Declare `rsc` as a child of the workerd-backed `ssr` env so the
      // RSC plugin's module runner is initialised inside the worker.
      viteEnvironment: { name: "ssr", childEnvironments: ["rsc"] },
    }),
    tanstackStart({
      srcDirectory: "app",
      // Path is resolved relative to `srcDirectory`; an `app/` prefix
      // makes the plugin silently fall back to the default CF entry.
      server: { entry: "server.cloudflare.ts" },
      rsc: { enabled: true },
      // No route is split. A split part is fetched when it is needed, and what
      // shows a failure must not need the connection that just failed. A heavy
      // part is imported lazily by the component that shows it, which also says
      // what to do without it.
      router: { codeSplittingOptions: { defaultBehavior: [] } },
    }),
    rsc(),
    serverFnDiscovery({ srcDirectory: "app" }),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
  server: {
    port: 3000,
    host: true,
    watch: {
      ignored: ["**/.direnv/**"],
    },
  },
});
