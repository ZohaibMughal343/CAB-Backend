const { secret } = require('./secret.cjs');
const allowedOrigins =
  secret.env === 'production'
    ? ['https://admin.createabutton.com', 'https://app.createabutton.com', 'https://create-a-button-wvig.vercel.app']
    : ['http://localhost:3000', 'http://localhost:3001','https://create-a-button-wvig.vercel.app'];

module.exports = allowedOrigins;
