import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "huging_bot_extension",
    description: "Plataforma de automatizacion web con editor visual y ejecucion desacoplada.",
    key:
      process.env.WXT_EXTENSION_KEY ??
      "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuldkUgQGnt58m2o4lnuO4q76e47MYCFwtAQAKhHnJnlq2psH99wFJhKD6+KPwYASfUz+kYGFeu/16cnuDrztgbuS3m3/y1N09EjPEymEiu29zkAVRSci0jo8SXAPmtNTLoOPL8AAKPooNE7SKMm8Omq+5RRVWV2n9bW4EtThXQJkwHvrHGskCysQTK8UHHuKSMFMc7pthOapveGMAuMX0TkQPreQdF+1EIiAqzPKEu4VwUDvApCvV3LWRgK+qNqQi8lJc0q5p+tdjLBo1Ee7VPeYmJfgFkMvPrGhESX2e7V2PAyyp7cBasY6sBv7jS0HEqPNGfLpM5GjfpUY9S5Z0wIDAQAB",
    permissions: ["storage", "activeTab", "sidePanel", "tabs"],
  },
});
