// Authentication middleware for Movie Booking System
// Author: Vikram Kumar

const { verifyToken } = require('../config/jwt');
const User = require('../models/User');

// Middleware to authenticate user
const auth = async (req, res, next) => {
    try {
        const authHeader = req.header('Authorization');
        
        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.'
            });
        }

        // Extract token from "Bearer <token>" format
        const token = authHeader.startsWith('Bearer ') 
            ? authHeader.slice(7) 
            : authHeader;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Invalid token format.'
            });
        }

        try {
            // Verify token
            const decoded = verifyToken(token);
            
            // Check if user still exists and is active
            const user = await User.findById(decoded.userId);
            
            if (!user || !user.isActive) {
                return res.status(401).json({
                    success: false,
                    message: 'Access denied. User not found or inactive.'
                });
            }

            // Add user info to request object
            req.user = {
                userId: decoded.userId,
                email: decoded.email,
                role: decoded.role
            };

            next();
        } catch (tokenError) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Invalid token.'
            });
        }

    } catch (error) {
        console.error('Auth middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error in authentication'
        });
    }
};

// Middleware to check if user is admin
const adminAuth = async (req, res, next) => {
    try {
        // First run auth middleware
        await new Promise((resolve, reject) => {
            auth(req, res, (err) => {
                if (err) reject(err);
                else resolve();
            });
        });

        // Check if user is admin
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin privileges required.'
            });
        }

        next();
    } catch (error) {
        console.error('Admin auth middleware error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error in admin authentication'
        });
    }
};

// Middleware to optionally authenticate user (for routes that work with or without auth)
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.header('Authorization');
        
        if (!authHeader) {
            // No token provided, continue without authentication
            req.user = null;
            return next();
        }

        const token = authHeader.startsWith('Bearer ') 
            ? authHeader.slice(7) 
            : authHeader;

        if (!token) {
            req.user = null;
            return next();
        }

        try {
            const decoded = verifyToken(token);
            const user = await User.findById(decoded.userId);
            
            if (user && user.isActive) {
                req.user = {
                    userId: decoded.userId,
                    email: decoded.email,
                    role: decoded.role
                };
            } else {
                req.user = null;
            }
        } catch (tokenError) {
            req.user = null;
        }

        next();
    } catch (error) {
        console.error('Optional auth middleware error:', error);
        req.user = null;
        next();
    }
};

// Middleware to check rate limiting (simple implementation)
const rateLimiter = (maxRequests = 100, windowMs = 15 * 60 * 1000) => {
    const requests = new Map();

    return (req, res, next) => {
        const clientId = req.ip || req.connection.remoteAddress;
        const now = Date.now();
        const windowStart = now - windowMs;

        // Clean old entries
        for (const [id, data] of requests.entries()) {
            if (data.resetTime < now) {
                requests.delete(id);
            }
        }

        // Get client request data
        let clientData = requests.get(clientId);
        
        if (!clientData) {
            clientData = {
                count: 0,
                resetTime: now + windowMs
            };
            requests.set(clientId, clientData);
        }

        // Check if limit exceeded
        if (clientData.count >= maxRequests) {
            return res.status(429).json({
                success: false,
                message: 'Too many requests. Please try again later.',
                retryAfter: Math.ceil((clientData.resetTime - now) / 1000)
            });
        }

        // Increment request count
        clientData.count++;

        // Add rate limit headers
        res.set({
            'X-RateLimit-Limit': maxRequests,
            'X-RateLimit-Remaining': Math.max(0, maxRequests - clientData.count),
            'X-RateLimit-Reset': new Date(clientData.resetTime).toISOString()
        });

        next();
    };
};

// Middleware to validate request body
const validateRequest = (schema) => {
    return (req, res, next) => {
        const { error } = schema.validate(req.body);
        
        if (error) {
            return res.status(400).json({
                success: false,
                message: 'Validation error',
                details: error.details.map(detail => detail.message)
            });
        }

        next();
    };
};

// Middleware to log requests
const requestLogger = (req, res, next) => {
    const start = Date.now();
    
    // Log request
    console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl} - IP: ${req.ip}`);
    
    // Override res.json to log response
    const originalJson = res.json;
    res.json = function(body) {
        const duration = Date.now() - start;
        console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms`);
        return originalJson.call(this, body);
    };

    next();
};

module.exports = {
    auth,
    adminAuth,
    optionalAuth,
    rateLimiter,
    validateRequest,
    requestLogger
};
