export default defineBackground(() => {
  if (browser.sidePanel?.setPanelBehavior) {
    browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {
      // Ignorar si el navegador no soporta sidePanel.setPanelBehavior
    });
  }
});
