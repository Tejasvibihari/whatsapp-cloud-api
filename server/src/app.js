const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const routes = require('./routes');
const {
  notFoundHandler,
  errorHandler,
} = require('./middlewares/error.middleware');

const app = express();

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(
  express.json({
    limit: '1mb',
    // Keep the exact bytes: the WhatsApp webhook signature is computed over them.
    verify(req, res, buf) {
      req.rawBody = buf;
    },
  })
);

app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
