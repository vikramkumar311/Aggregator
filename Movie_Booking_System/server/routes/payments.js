// Payment routes for Movie Booking System
// Author: Vikram Kumar

const express = require('express');
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
const { auth, adminAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// Simulated payment gateway configuration
const PAYMENT_CONFIG = {
    STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_demo',
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || 'rzp_test_demo',
    PAYTM_MID: process.env.PAYTM_MID || 'DEMO123456789',
    SUCCESS_URL: process.env.SUCCESS_URL || 'http://localhost:3000/payment/success',
    CANCEL_URL: process.env.CANCEL_URL || 'http://localhost:3000/payment/cancel'
};

// @route   GET /api/payments/config
// @desc    Get payment configuration
// @access  Private
router.get('/config', auth, asyncHandler(async (req, res) => {
    res.json({
        success: true,
        data: {
            stripePublishableKey: PAYMENT_CONFIG.STRIPE_PUBLISHABLE_KEY,
            razorpayKeyId: PAYMENT_CONFIG.RAZORPAY_KEY_ID,
            paytmMid: PAYMENT_CONFIG.PAYTM_MID,
            supportedMethods: [
                'credit_card',
                'debit_card',
                'net_banking',
                'upi',
                'wallet',
                'emi'
            ]
        }
    });
}));

// @route   POST /api/payments/initiate
// @desc    Initiate payment for booking
// @access  Private
router.post('/initiate', auth, asyncHandler(async (req, res) => {
    const {
        bookingId,
        paymentMethod = 'credit_card',
        cardDetails,
        billingAddress
    } = req.body;

    if (!bookingId) {
        return res.status(400).json({
            success: false,
            message: 'Booking ID is required'
        });
    }

    const booking = await Booking.findById(bookingId)
        .populate('movie', 'title poster')
        .populate('user', 'name email phone');

    if (!booking) {
        return res.status(404).json({
            success: false,
            message: 'Booking not found'
        });
    }

    // Check if user owns this booking
    if (booking.user._id.toString() !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }

    if (booking.paymentStatus === 'completed') {
        return res.status(400).json({
            success: false,
            message: 'Payment already completed for this booking'
        });
    }

    // Create payment record
    const payment = new Payment({
        booking: bookingId,
        user: req.user.userId,
        amount: booking.totalAmount,
        currency: 'INR',
        paymentMethod,
        billingAddress,
        metadata: {
            movieTitle: booking.movie.title,
            theater: booking.theater,
            showtime: booking.showtime,
            seats: booking.seats.length,
            userAgent: req.get('User-Agent'),
            ipAddress: req.ip
        }
    });

    await payment.save();

    // Simulate payment gateway response
    const paymentGatewayResponse = await simulatePaymentGateway(
        payment,
        paymentMethod,
        cardDetails
    );

    res.json({
        success: true,
        message: 'Payment initiated successfully',
        data: {
            paymentId: payment._id,
            transactionId: payment.transactionId,
            amount: payment.amount,
            currency: payment.currency,
            paymentMethod: payment.paymentMethod,
            ...paymentGatewayResponse
        }
    });
}));

// @route   POST /api/payments/:id/confirm
// @desc    Confirm payment
// @access  Private
router.post('/:id/confirm', auth, asyncHandler(async (req, res) => {
    const { gatewayTransactionId, signature } = req.body;

    const payment = await Payment.findById(req.params.id)
        .populate('booking');

    if (!payment) {
        return res.status(404).json({
            success: false,
            message: 'Payment not found'
        });
    }

    // Check if user owns this payment
    if (payment.user.toString() !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }

    if (payment.status === 'completed') {
        return res.status(400).json({
            success: false,
            message: 'Payment already confirmed'
        });
    }

    // Simulate payment verification
    const isVerified = await verifyPayment(payment, gatewayTransactionId, signature);

    if (!isVerified) {
        payment.status = 'failed';
        payment.failureReason = 'Payment verification failed';
        await payment.save();

        return res.status(400).json({
            success: false,
            message: 'Payment verification failed'
        });
    }

    // Update payment status
    payment.status = 'completed';
    payment.gatewayTransactionId = gatewayTransactionId;
    payment.signature = signature;
    payment.completedAt = new Date();
    await payment.save();

    // Update booking payment status
    const booking = await Booking.findById(payment.booking._id);
    booking.paymentStatus = 'completed';
    booking.paymentId = payment._id;
    await booking.save();

    res.json({
        success: true,
        message: 'Payment confirmed successfully',
        data: payment
    });
}));

// @route   POST /api/payments/:id/refund
// @desc    Process refund
// @access  Private/Admin
router.post('/:id/refund', adminAuth, asyncHandler(async (req, res) => {
    const { refundAmount, reason } = req.body;

    const payment = await Payment.findById(req.params.id)
        .populate('booking');

    if (!payment) {
        return res.status(404).json({
            success: false,
            message: 'Payment not found'
        });
    }

    if (payment.status !== 'completed') {
        return res.status(400).json({
            success: false,
            message: 'Cannot refund incomplete payment'
        });
    }

    if (payment.refundStatus === 'completed') {
        return res.status(400).json({
            success: false,
            message: 'Payment already refunded'
        });
    }

    const refundAmountToProcess = refundAmount || payment.amount;

    if (refundAmountToProcess > payment.amount) {
        return res.status(400).json({
            success: false,
            message: 'Refund amount cannot exceed payment amount'
        });
    }

    // Simulate refund processing
    const refundResult = await processRefund(payment, refundAmountToProcess, reason);

    if (!refundResult.success) {
        return res.status(400).json({
            success: false,
            message: refundResult.message
        });
    }

    // Update payment record
    payment.refundStatus = 'completed';
    payment.refundAmount = refundAmountToProcess;
    payment.refundTransactionId = refundResult.refundTransactionId;
    payment.refundedAt = new Date();
    payment.metadata.refundReason = reason;
    await payment.save();

    // Update booking
    const booking = await Booking.findById(payment.booking._id);
    booking.paymentStatus = 'refunded';
    await booking.save();

    res.json({
        success: true,
        message: 'Refund processed successfully',
        data: {
            paymentId: payment._id,
            refundTransactionId: payment.refundTransactionId,
            refundAmount: payment.refundAmount
        }
    });
}));

// @route   GET /api/payments/:id
// @desc    Get payment details
// @access  Private
router.get('/:id', auth, asyncHandler(async (req, res) => {
    const payment = await Payment.findById(req.params.id)
        .populate('booking')
        .populate('user', 'name email');

    if (!payment) {
        return res.status(404).json({
            success: false,
            message: 'Payment not found'
        });
    }

    // Check if user owns this payment or is admin
    if (payment.user._id.toString() !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }

    res.json({
        success: true,
        data: payment
    });
}));

// @route   GET /api/payments/user/history
// @desc    Get user's payment history
// @access  Private
router.get('/user/history', auth, asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 10,
        status,
        startDate,
        endDate,
        sortBy = 'createdAt',
        sortOrder = 'desc'
    } = req.query;

    const query = { user: req.user.userId };

    if (status) query.status = status;

    if (startDate && endDate) {
        query.createdAt = {
            $gte: new Date(startDate),
            $lte: new Date(endDate)
        };
    }

    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const payments = await Payment.find(query)
        .populate('booking', 'bookingReference movie theater showtime seats')
        .sort(sort)
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit));

    const totalPayments = await Payment.countDocuments(query);

    res.json({
        success: true,
        data: payments,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalPayments / parseInt(limit)),
            totalPayments,
            hasNext: parseInt(page) < Math.ceil(totalPayments / parseInt(limit)),
            hasPrev: parseInt(page) > 1
        }
    });
}));

// @route   GET /api/payments/admin/all
// @desc    Get all payments (admin only)
// @access  Private/Admin
router.get('/admin/all', adminAuth, asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 20,
        status,
        paymentMethod,
        startDate,
        endDate,
        sortBy = 'createdAt',
        sortOrder = 'desc'
    } = req.query;

    const query = {};

    if (status) query.status = status;
    if (paymentMethod) query.paymentMethod = paymentMethod;

    if (startDate && endDate) {
        query.createdAt = {
            $gte: new Date(startDate),
            $lte: new Date(endDate)
        };
    }

    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const payments = await Payment.find(query)
        .populate('booking', 'bookingReference')
        .populate('user', 'name email')
        .sort(sort)
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit));

    const totalPayments = await Payment.countDocuments(query);

    // Calculate statistics
    const stats = await Payment.aggregate([
        { $match: query },
        {
            $group: {
                _id: null,
                totalAmount: { $sum: '$amount' },
                totalRefunded: { $sum: '$refundAmount' },
                avgAmount: { $avg: '$amount' },
                totalTransactions: { $sum: 1 }
            }
        }
    ]);

    res.json({
        success: true,
        data: payments,
        statistics: stats[0] || {
            totalAmount: 0,
            totalRefunded: 0,
            avgAmount: 0,
            totalTransactions: 0
        },
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalPayments / parseInt(limit)),
            totalPayments,
            hasNext: parseInt(page) < Math.ceil(totalPayments / parseInt(limit)),
            hasPrev: parseInt(page) > 1
        }
    });
}));

// @route   POST /api/payments/webhook
// @desc    Handle payment gateway webhooks
// @access  Public (but validated)
router.post('/webhook', asyncHandler(async (req, res) => {
    const { event, data, signature } = req.body;

    // Validate webhook signature (simplified for demo)
    if (!validateWebhookSignature(signature, req.body)) {
        return res.status(401).json({
            success: false,
            message: 'Invalid webhook signature'
        });
    }

    switch (event) {
        case 'payment.completed':
            await handlePaymentCompleted(data);
            break;
        case 'payment.failed':
            await handlePaymentFailed(data);
            break;
        case 'refund.completed':
            await handleRefundCompleted(data);
            break;
        default:
            console.log('Unhandled webhook event:', event);
    }

    res.json({ success: true, message: 'Webhook processed' });
}));

// Helper functions (simulated for demo)
async function simulatePaymentGateway(payment, paymentMethod, cardDetails) {
    // Simulate different payment methods
    const responses = {
        credit_card: {
            redirectUrl: `${PAYMENT_CONFIG.SUCCESS_URL}?payment_id=${payment._id}`,
            requiresAction: false,
            clientSecret: `pi_${payment._id}_secret_demo`
        },
        upi: {
            qrCode: `upi://pay?pa=merchant@upi&pn=MovieBooking&am=${payment.amount}&cu=INR&tn=${payment.transactionId}`,
            deepLink: `paytm://pay?pa=merchant@upi&pn=MovieBooking&am=${payment.amount}`,
            requiresAction: true
        },
        net_banking: {
            redirectUrl: `https://gateway.demo.com/netbanking?txn=${payment.transactionId}`,
            requiresAction: true
        },
        wallet: {
            redirectUrl: `https://wallet.demo.com/pay?txn=${payment.transactionId}`,
            requiresAction: true
        }
    };

    return responses[paymentMethod] || responses.credit_card;
}

async function verifyPayment(payment, gatewayTransactionId, signature) {
    // Simulate payment verification
    return gatewayTransactionId && signature && Math.random() > 0.1; // 90% success rate
}

async function processRefund(payment, amount, reason) {
    // Simulate refund processing
    const success = Math.random() > 0.05; // 95% success rate
    
    if (success) {
        return {
            success: true,
            refundTransactionId: `rfnd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        };
    } else {
        return {
            success: false,
            message: 'Refund processing failed at gateway'
        };
    }
}

function validateWebhookSignature(signature, payload) {
    // Simplified webhook validation for demo
    return signature && signature.startsWith('whsec_');
}

async function handlePaymentCompleted(data) {
    const payment = await Payment.findById(data.paymentId);
    if (payment && payment.status === 'pending') {
        payment.status = 'completed';
        payment.completedAt = new Date();
        await payment.save();

        const booking = await Booking.findById(payment.booking);
        if (booking) {
            booking.paymentStatus = 'completed';
            booking.bookingStatus = 'confirmed';
            await booking.save();
        }
    }
}

async function handlePaymentFailed(data) {
    const payment = await Payment.findById(data.paymentId);
    if (payment && payment.status === 'pending') {
        payment.status = 'failed';
        payment.failureReason = data.reason || 'Payment failed at gateway';
        await payment.save();
    }
}

async function handleRefundCompleted(data) {
    const payment = await Payment.findById(data.paymentId);
    if (payment) {
        payment.refundStatus = 'completed';
        payment.refundTransactionId = data.refundTransactionId;
        payment.refundedAt = new Date();
        await payment.save();
    }
}

module.exports = router;
