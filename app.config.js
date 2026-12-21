// Lê o app.json e liga o Firebase (push FCM) só quando google-services.json existe na raiz do app.
// Sem ele o app funciona normalmente; os avisos ficam só na aba Avisos.
const { existsSync } = require('node:fs');

module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(existsSync('./google-services.json') ? { googleServicesFile: './google-services.json' } : {}),
  },
});
