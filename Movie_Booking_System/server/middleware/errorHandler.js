// Error handling middleware for Movie Booking System
// Author: Vikram Kumar

// Custom error class
class AppError extends Error {
    constructor(message, statusCode, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

        Error.captureStackTrace(this, this.constructor);
    }
}

// Handle cast errors (invalid ObjectId)
const handleCastErrorDB = (err) => {
    const message = `Invalid ${err.path}: ${err.value}`;
    return new AppError(message, 400);
};

// Handle duplicate key errors
const handleDuplicateFieldsDB = (err) => {
    const duplicateFields = Object.keys(err.keyValue || {}).join(', ');
    const message = `Duplicate field value(s): ${duplicateFields}. Please use another value!`;
    return new AppError(message, 400);
};

// Handle validation errors
const handleValidationErrorDB = (err) => {
    const errors = Object.values(err.errors).map(el => el.message);
    const message = `Invalid input data. ${errors.join('. ')}`;
    return new AppError(message, 400);
};

// Handle JWT errors
const handleJWTError = () =>
    new AppError('Invalid token. Please log in again!', 401);

const handleJWTExpiredError = () =>
    new AppError('Your token has expired! Please log in again.', 401);

// Send error response for development
const sendErrorDev = (err, res) => {
    res.status(err.statusCode).json({
        success: false,
        error: err,
        message: err.message,
        stack: err.stack
    });
};

// Send error response for production
const sendErrorProd = (err, res) => {
    // Operational, trusted error: send message to client
    if (err.isOperational) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message
        });
    } else {
        // Programming or other unknown error: don't leak error details
        console.error('ERROR:', err);
        
        res.status(500).json({
            success: false,
            message: 'Something went wrong!'
        });
    }
};

// Main error handling middleware
const errorHandler = (err, req, res, next) => {
    let error = { ...err };
    error.message = err.message;
    error.statusCode = err.statusCode || 500;

    // Log error
    console.error('Error occurred:', {
        message: err.message,
        stack: err.stack,
        url: req.originalUrl,
        method: req.method,
        ip: req.ip,
        timestamp: new Date().toISOString()
    });

    // Handle specific error types
    if (err.name === 'CastError') {
        error = handleCastErrorDB(error);
    }
    
    if (err.code === 11000) {
        error = handleDuplicateFieldsDB(error);
    }
    
    if (err.name === 'ValidationError') {
        error = handleValidationErrorDB(error);
    }
    
    if (err.name === 'JsonWebTokenError') {
        error = handleJWTError();
    }
    
    if (err.name === 'TokenExpiredError') {
        error = handleJWTExpiredError();
    }

    // Send error response
    if (process.env.NODE_ENV === 'development') {
        sendErrorDev(error, res);
    } else {
        sendErrorProd(error, res);
    }
};

// 404 handler
const notFound = (req, res, next) => {
    const error = new AppError(`Not found - ${req.originalUrl}`, 404);
    next(error);
};

// Async error handler wrapper
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

// Validation error handler
const handleValidationError = (err, req, res, next) => {
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(error => ({
            field: error.path,
            message: error.message,
            value: error.value
        }));

        return res.status(400).json({
            success: false,
            message: 'Validation Error',
            errors
        });
    }
    next(err);
};

// MongoDB connection error handler
const handleMongoError = (err, req, res, next) => {
    if (err.name === 'MongoError' || err.name === 'MongooseError') {
        console.error('MongoDB Error:', err);
        
        return res.status(500).json({
            success: false,
            message: 'Database connection error'
        });
    }
    next(err);
};

// Rate limit error handler
const handleRateLimitError = (err, req, res, next) => {
    if (err.name === 'RateLimitError') {
        return res.status(429).json({
            success: false,
            message: 'Too many requests. Please try again later.',
            retryAfter: err.retryAfter
        });
    }
    next(err);
};

module.exports = {
    AppError,
    errorHandler,
    notFound,
    asyncHandler,
    handleValidationError,
    handleMongoError,
    handleRateLimitError
};
