// Booking routes for Movie Booking System
// Author: Vikram Kumar

const express = require('express');
const Booking = require('../models/Booking');
const Movie = require('../models/Movie');
const User = require('../models/User');
const { auth, adminAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// @route   GET /api/bookings
// @desc    Get user's bookings
// @access  Private
router.get('/', auth, asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 10,
        status,
        sortBy = 'createdAt',
        sortOrder = 'desc'
    } = req.query;

    const options = {
        status,
        limit: parseInt(limit),
        skip: (parseInt(page) - 1) * parseInt(limit),
        sortBy,
        sortOrder
    };

    const bookings = await Booking.findByUser(req.user.userId, options);
    const totalBookings = await Booking.countDocuments({ 
        user: req.user.userId,
        ...(status && { bookingStatus: status })
    });

    res.json({
        success: true,
        data: bookings,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalBookings / parseInt(limit)),
            totalBookings,
            hasNext: parseInt(page) < Math.ceil(totalBookings / parseInt(limit)),
            hasPrev: parseInt(page) > 1
        }
    });
}));

// @route   GET /api/bookings/stats
// @desc    Get booking statistics (admin only)
// @access  Private/Admin
router.get('/stats', adminAuth, asyncHandler(async (req, res) => {
    const { startDate, endDate, days = 30 } = req.query;
    
    const options = {};
    
    if (startDate && endDate) {
        options.startDate = new Date(startDate);
        options.endDate = new Date(endDate);
    } else {
        options.startDate = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);
        options.endDate = new Date();
    }
    
    const stats = await Booking.getBookingStats(options);
    const dailyStats = await Booking.getDailyStats(parseInt(days));
    
    res.json({
        success: true,
        data: {
            overview: stats,
            dailyStats
        }
    });
}));

// @route   GET /api/bookings/:id
// @desc    Get single booking by ID
// @access  Private
router.get('/:id', auth, asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id)
        .populate('movie', 'title poster duration genre rating director cast')
        .populate('user', 'name email phone');
    
    if (!booking) {
        return res.status(404).json({
            success: false,
            message: 'Booking not found'
        });
    }
    
    // Check if user owns this booking or is admin
    if (booking.user._id.toString() !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }
    
    res.json({
        success: true,
        data: booking
    });
}));

// @route   GET /api/bookings/reference/:reference
// @desc    Get booking by reference number
// @access  Private
router.get('/reference/:reference', auth, asyncHandler(async (req, res) => {
    const booking = await Booking.findByReference(req.params.reference);
    
    if (!booking) {
        return res.status(404).json({
            success: false,
            message: 'Booking not found'
        });
    }
    
    // Check if user owns this booking or is admin
    if (booking.user._id.toString() !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }
    
    res.json({
        success: true,
        data: booking
    });
}));

// @route   POST /api/bookings
// @desc    Create new booking
// @access  Private
router.post('/', auth, asyncHandler(async (req, res) => {
    const {
        movieId,
        theater,
        showtime,
        seats,
        paymentMethod = 'credit_card',
        paymentId,
        metadata = {}
    } = req.body;

    // Validation
    if (!movieId || !theater || !showtime || !seats || !Array.isArray(seats) || seats.length === 0) {
        return res.status(400).json({
            success: false,
            message: 'Please provide all required booking details'
        });
    }

    // Validate movie exists and is active
    const movie = await Movie.findById(movieId);
    if (!movie || !movie.isActive) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found or not available'
        });
    }

    // Validate showtime exists
    const selectedShowtime = movie.showtimes.find(
        st => st.time === showtime.time && st.theater === theater
    );

    if (!selectedShowtime || !selectedShowtime.available) {
        return res.status(400).json({
            success: false,
            message: 'Selected showtime is not available'
        });
    }

    // Check if seats are available
    const seatIds = seats.map(seat => seat.seatId);
    const alreadyBooked = seatIds.some(seatId => 
        selectedShowtime.bookedSeats.includes(seatId)
    );

    if (alreadyBooked) {
        return res.status(400).json({
            success: false,
            message: 'Some of the selected seats are already booked'
        });
    }

    // Calculate total amount
    const totalAmount = seats.reduce((sum, seat) => sum + seat.price, 0);

    // Create booking
    const booking = new Booking({
        user: req.user.userId,
        movie: movieId,
        theater,
        showtime: {
            time: showtime.time,
            date: showtime.date || new Date()
        },
        seats,
        totalAmount,
        paymentMethod,
        paymentId,
        metadata: {
            ...metadata,
            userAgent: req.get('User-Agent'),
            ipAddress: req.ip
        }
    });

    await booking.save();

    // Book seats in movie
    const showtimeIndex = movie.showtimes.findIndex(
        st => st.time === showtime.time && st.theater === theater
    );

    if (showtimeIndex !== -1) {
        await movie.bookSeats(showtimeIndex, seatIds);
    }

    // Add booking to user's history
    const user = await User.findById(req.user.userId);
    user.bookingHistory.push(booking._id);
    await user.save();

    // Populate booking data for response
    const populatedBooking = await Booking.findById(booking._id)
        .populate('movie', 'title poster duration genre rating')
        .populate('user', 'name email phone');

    res.status(201).json({
        success: true,
        message: 'Booking created successfully',
        data: populatedBooking
    });
}));

// @route   PUT /api/bookings/:id/confirm
// @desc    Confirm booking
// @access  Private
router.put('/:id/confirm', auth, asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id);
    
    if (!booking) {
        return res.status(404).json({
            success: false,
            message: 'Booking not found'
        });
    }
    
    // Check if user owns this booking or is admin
    if (booking.user.toString() !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }
    
    await booking.confirmBooking();
    
    res.json({
        success: true,
        message: 'Booking confirmed successfully',
        data: booking
    });
}));

// @route   PUT /api/bookings/:id/cancel
// @desc    Cancel booking
// @access  Private
router.put('/:id/cancel', auth, asyncHandler(async (req, res) => {
    const { reason } = req.body;
    
    const booking = await Booking.findById(req.params.id)
        .populate('movie', 'title');
    
    if (!booking) {
        return res.status(404).json({
            success: false,
            message: 'Booking not found'
        });
    }
    
    // Check if user owns this booking or is admin
    if (booking.user.toString() !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }
    
    if (booking.bookingStatus === 'cancelled') {
        return res.status(400).json({
            success: false,
            message: 'Booking is already cancelled'
        });
    }
    
    await booking.cancelBooking(reason);
    
    // Free up the seats in movie
    const movie = await Movie.findById(booking.movie._id);
    if (movie) {
        const showtimeIndex = movie.showtimes.findIndex(
            st => st.time === booking.showtime.time && st.theater === booking.theater
        );
        
        if (showtimeIndex !== -1) {
            const seatIds = booking.seats.map(seat => seat.seatId);
            movie.showtimes[showtimeIndex].bookedSeats = 
                movie.showtimes[showtimeIndex].bookedSeats.filter(
                    seatId => !seatIds.includes(seatId)
                );
            
            // Make showtime available again if it was full
            if (!movie.showtimes[showtimeIndex].available) {
                movie.showtimes[showtimeIndex].available = true;
            }
            
            await movie.save();
        }
    }
    
    res.json({
        success: true,
        message: 'Booking cancelled successfully',
        data: booking
    });
}));

// @route   POST /api/bookings/:id/refund
// @desc    Process refund for booking
// @access  Private/Admin
router.post('/:id/refund', adminAuth, asyncHandler(async (req, res) => {
    const { refundAmount, reason } = req.body;
    
    const booking = await Booking.findById(req.params.id);
    
    if (!booking) {
        return res.status(404).json({
            success: false,
            message: 'Booking not found'
        });
    }
    
    if (booking.paymentStatus === 'refunded') {
        return res.status(400).json({
            success: false,
            message: 'Booking is already refunded'
        });
    }
    
    // Process refund
    await booking.processRefund(refundAmount);
    
    if (reason) {
        booking.metadata.refundReason = reason;
        await booking.save();
    }
    
    res.json({
        success: true,
        message: 'Refund processed successfully',
        data: booking
    });
}));

// @route   POST /api/bookings/:id/payment/complete
// @desc    Complete payment for booking
// @access  Private
router.post('/:id/payment/complete', auth, asyncHandler(async (req, res) => {
    const { paymentId, transactionId } = req.body;
    
    if (!paymentId) {
        return res.status(400).json({
            success: false,
            message: 'Payment ID is required'
        });
    }
    
    const booking = await Booking.findById(req.params.id);
    
    if (!booking) {
        return res.status(404).json({
            success: false,
            message: 'Booking not found'
        });
    }
    
    // Check if user owns this booking
    if (booking.user.toString() !== req.user.userId) {
        return res.status(403).json({
            success: false,
            message: 'Access denied'
        });
    }
    
    if (booking.paymentStatus === 'completed') {
        return res.status(400).json({
            success: false,
            message: 'Payment is already completed'
        });
    }
    
    await booking.completePayment(paymentId, transactionId);
    
    res.json({
        success: true,
        message: 'Payment completed successfully',
        data: booking
    });
}));

// @route   POST /api/bookings/:id/qr-code
// @desc    Generate QR code for booking
// @access  Private
router.post('/:id/qr-code', auth, asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id)
        .populate('movie', 'title')
        .populate('user', 'name');
    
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
    
    if (booking.bookingStatus !== 'confirmed') {
        return res.status(400).json({
            success: false,
            message: 'QR code can only be generated for confirmed bookings'
        });
    }
    
    await booking.generateQRCode();
    
    res.json({
        success: true,
        message: 'QR code generated successfully',
        data: {
            bookingId: booking._id,
            qrCode: booking.qrCode
        }
    });
}));

// @route   GET /api/bookings/admin/all
// @desc    Get all bookings (admin only)
// @access  Private/Admin
router.get('/admin/all', adminAuth, asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 20,
        status,
        paymentStatus,
        sortBy = 'createdAt',
        sortOrder = 'desc',
        search
    } = req.query;

    const query = {};
    
    if (status) query.bookingStatus = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;
    
    if (search) {
        query.$or = [
            { bookingReference: new RegExp(search, 'i') },
            { theater: new RegExp(search, 'i') }
        ];
    }

    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const bookings = await Booking.find(query)
        .populate('movie', 'title poster genre')
        .populate('user', 'name email phone')
        .sort(sort)
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit));

    const totalBookings = await Booking.countDocuments(query);

    res.json({
        success: true,
        data: bookings,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalBookings / parseInt(limit)),
            totalBookings,
            hasNext: parseInt(page) < Math.ceil(totalBookings / parseInt(limit)),
            hasPrev: parseInt(page) > 1
        }
    });
}));

module.exports = router;
