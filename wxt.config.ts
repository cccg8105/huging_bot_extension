import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "huging_bot_extension",
    description: "Plataforma de automatizacion web con editor visual y ejecucion desacoplada.",
    permissions: ["storage", "activeTab", "sidePanel", "tabs"],
  },
});
