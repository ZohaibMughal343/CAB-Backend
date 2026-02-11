require('dotenv').config({ path: '.env' }); 
const http = require('node:http');
const app = require('./app');
const ConnectionDB = require('./config/dbConnect.cjs');

if (!process.env.MONGO_URI) {
  throw new Error('🔴 MONGO_URI is not defined in .env file 🔴');
}

let httpServer;

// Connect to Mongodb database
ConnectionDB(`${process.env.MONGO_URI}`)
  .then(() => {
    console.log('🟢 MongoDB connected successfully. 🟢');

    httpServer = http.createServer(app);
    const PORT = process.env.PORT || 8080;
    httpServer.listen(PORT, () => {
      console.log(
        `Server is running on port http://localhost:${httpServer.address().port}`
      );
    });


  })
  .catch((err) => {
    console.error('🔴 MongoDB connection error:', err);
    process.exit(1);
  });

process.on('SIGTERM', () => {
  if (httpServer) {
    httpServer.close(() => console.log('🟡 Server gracefully terminated 🟡'));
  }
});
