const express = require('express');
const uploadRoute = require('./routes/uploadRoute');
const app = express();

app.use(express.json());
app.get('/', (req, res) => {
  res.json({
    message: 'CSV to JSON API is running',
    endpoints: {
      upload: {
        method: 'POST',
        path: '/api/upload'
      }
    }
  });
});
app.use('/api', uploadRoute);

module.exports = app;
