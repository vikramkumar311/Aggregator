// Logger middleware for Movie Booking System
// Author: Vikram Kumar

const fs = require('fs');
const path = require('path');

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

// Log levels
const LOG_LEVELS = {
    ERROR: 'ERROR',
    WARN: 'WARN',
    INFO: 'INFO',
    DEBUG: 'DEBUG'
};

// Colors for console output
const colors = {
    ERROR: '\x1b[31m', // Red
    WARN: '\x1b[33m',  // Yellow
    INFO: '\x1b[36m',  // Cyan
    DEBUG: '\x1b[35m', // Magenta
    RESET: '\x1b[0m'   // Reset color
};

// Format log message
const formatLogMessage = (level, message, metadata = {}) => {
    const timestamp = new Date().toISOString();
    const logData = {
        timestamp,
        level,
        message,
        ...metadata
    };
    
    return JSON.stringify(logData) + '\n';
};

// Write log to file
const writeToFile = (filename, message) => {
    const filepath = path.join(logsDir, filename);
    fs.appendFileSync(filepath, message);
};

// Logger class
class Logger {
    constructor(service = 'MovieBookingSystem') {
        this.service = service;
    }

    log(level, message, metadata = {}) {
        const logMetadata = {
            service: this.service,
            ...metadata
        };

        const formattedMessage = formatLogMessage(level, message, logMetadata);

        // Write to console with colors in development
        if (process.env.NODE_ENV === 'development') {
            const color = colors[level] || colors.INFO;
            console.log(`${color}[${level}] ${message}${colors.RESET}`, metadata);
        }

        // Write to file
        const date = new Date().toISOString().split('T')[0];
        
        // Write to general log file
        writeToFile(`app-${date}.log`, formattedMessage);
        
        // Write to level-specific log file for errors and warnings
        if (level === LOG_LEVELS.ERROR || level === LOG_LEVELS.WARN) {
            writeToFile(`${level.toLowerCase()}-${date}.log`, formattedMessage);
        }
    }

    error(message, metadata = {}) {
        this.log(LOG_LEVELS.ERROR, message, metadata);
    }

    warn(message, metadata = {}) {
        this.log(LOG_LEVELS.WARN, message, metadata);
    }

    info(message, metadata = {}) {
        this.log(LOG_LEVELS.INFO, message, metadata);
    }

    debug(message, metadata = {}) {
        if (process.env.NODE_ENV === 'development') {
            this.log(LOG_LEVELS.DEBUG, message, metadata);
        }
    }
}

// Create default logger instance
const logger = new Logger();

// Request logging middleware
const requestLogger = (req, res, next) => {
    const start = Date.now();
    const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Add request ID to request object
    req.requestId = requestId;

    // Log incoming request
    logger.info('Incoming request', {
        requestId,
        method: req.method,
        url: req.originalUrl,
        ip: req.ip || req.connection.remoteAddress,
        userAgent: req.get('User-Agent'),
        contentType: req.get('Content-Type'),
        contentLength: req.get('Content-Length'),
        userId: req.user ? req.user.userId : null
    });

    // Override res.json to log response
    const originalJson = res.json;
    res.json = function(body) {
        const duration = Date.now() - start;
        
        // Log response
        logger.info('Request completed', {
            requestId,
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            responseSize: JSON.stringify(body).length,
            userId: req.user ? req.user.userId : null
        });

        return originalJson.call(this, body);
    };

    // Override res.send to log response
    const originalSend = res.send;
    res.send = function(body) {
        const duration = Date.now() - start;
        
        logger.info('Request completed', {
            requestId,
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            responseSize: typeof body === 'string' ? body.length : JSON.stringify(body).length,
            userId: req.user ? req.user.userId : null
        });

        return originalSend.call(this, body);
    };

    next();
};

// Error logging middleware
const errorLogger = (err, req, res, next) => {
    logger.error('Request error', {
        requestId: req.requestId,
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        userId: req.user ? req.user.userId : null,
        error: {
            name: err.name,
            message: err.message,
            stack: err.stack,
            statusCode: err.statusCode
        }
    });

    next(err);
};

// Database operation logger
const dbLogger = {
    logQuery: (operation, model, query = {}, options = {}) => {
        logger.debug('Database query', {
            operation,
            model,
            query: JSON.stringify(query),
            options: JSON.stringify(options)
        });
    },

    logError: (operation, model, error, query = {}) => {
        logger.error('Database error', {
            operation,
            model,
            query: JSON.stringify(query),
            error: {
                name: error.name,
                message: error.message,
                stack: error.stack
            }
        });
    }
};

// Performance logger
const performanceLogger = {
    startTimer: (label) => {
        const start = process.hrtime();
        return {
            end: () => {
                const [seconds, nanoseconds] = process.hrtime(start);
                const duration = seconds * 1000 + nanoseconds / 1000000; // Convert to milliseconds
                
                logger.debug('Performance metric', {
                    label,
                    duration: `${duration.toFixed(2)}ms`
                });
                
                return duration;
            }
        };
    }
};

// Security logger
const securityLogger = {
    logFailedLogin: (email, ip, reason) => {
        logger.warn('Failed login attempt', {
            email,
            ip,
            reason,
            type: 'SECURITY_EVENT'
        });
    },

    logSuccessfulLogin: (userId, email, ip) => {
        logger.info('Successful login', {
            userId,
            email,
            ip,
            type: 'SECURITY_EVENT'
        });
    },

    logSuspiciousActivity: (description, userId, ip, metadata = {}) => {
        logger.warn('Suspicious activity detected', {
            description,
            userId,
            ip,
            type: 'SECURITY_EVENT',
            ...metadata
        });
    },

    logUnauthorizedAccess: (resource, userId, ip) => {
        logger.warn('Unauthorized access attempt', {
            resource,
            userId,
            ip,
            type: 'SECURITY_EVENT'
        });
    }
};

// Clean old log files (run daily)
const cleanOldLogs = (daysToKeep = 30) => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    fs.readdir(logsDir, (err, files) => {
        if (err) {
            logger.error('Error reading logs directory', { error: err.message });
            return;
        }

        files.forEach(file => {
            const filepath = path.join(logsDir, file);
            fs.stat(filepath, (err, stats) => {
                if (err) return;

                if (stats.mtime < cutoffDate) {
                    fs.unlink(filepath, (err) => {
                        if (!err) {
                            logger.info('Deleted old log file', { file });
                        }
                    });
                }
            });
        });
    });
};

// Schedule log cleanup (run once when module is loaded)
if (process.env.NODE_ENV === 'production') {
    cleanOldLogs();
    
    // Run cleanup daily
    setInterval(() => {
        cleanOldLogs();
    }, 24 * 60 * 60 * 1000); // 24 hours
}

module.exports = {
    Logger,
    logger,
    requestLogger,
    errorLogger,
    dbLogger,
    performanceLogger,
    securityLogger,
    LOG_LEVELS
};
