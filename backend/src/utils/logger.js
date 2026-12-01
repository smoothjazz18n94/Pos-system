const winston = require('winston');

const { combine, timestamp, errors, json, colorize, simple } = winston.format;

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    errors({ stack: true }),
    timestamp(),
    json()
  ),
  transports: [],
});

if (process.env.NODE_ENV === 'production') {
  // Hosts such as Render only show stdout/stderr in their log viewer, and their
  // disks are temporary, so in production we log JSON to the console only.
  logger.add(new winston.transports.Console());
} else {
  logger.add(new winston.transports.File({ filename: 'logs/error.log', level: 'error' }));
  logger.add(new winston.transports.File({ filename: 'logs/combined.log' }));
  logger.add(new winston.transports.Console({
    format: combine(colorize(), simple()),
  }));
}

module.exports = logger;
