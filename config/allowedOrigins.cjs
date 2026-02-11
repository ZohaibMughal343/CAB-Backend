const { secret } = require('./secret.cjs');
const allowedOrigins =
  secret.env === 'production'
    ? [
      'https://admin.createabutton.com',
      'https://app.createabutton.com',
      'https://create-a-button-editor-panel.vercel.app',
      'http://localhost:3000',
      'http://localhost:3001',
    ]
    : ['http://localhost:3000', 'http://localhost:3001'];

module.exports = allowedOrigins;
