// Booking model for Movie Booking System
// Author: Vikram Kumar

const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User is required']
    },
    movie: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Movie',
        required: [true, 'Movie is required']
    },
    theater: {
        type: String,
        required: [true, 'Theater is required'],
        trim: true
    },
    showtime: {
        time: {
            type: String,
            required: [true, 'Showtime is required'],
            match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)']
        },
        date: {
            type: Date,
            required: [true, 'Show date is required']
        }
    },
    seats: [{
        seatId: {
            type: String,
            required: [true, 'Seat ID is required']
        },
        type: {
            type: String,
            enum: ['Regular', 'Premium', 'VIP'],
            default: 'Regular'
        },
        price: {
            type: Number,
            required: [true, 'Seat price is required'],
            min: [0, 'Price cannot be negative']
        }
    }],
    totalAmount: {
        type: Number,
        required: [true, 'Total amount is required'],
        min: [0, 'Total amount cannot be negative']
    },
    bookingStatus: {
        type: String,
        enum: ['pending', 'confirmed', 'cancelled', 'refunded'],
        default: 'pending'
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'completed', 'failed', 'refunded'],
        default: 'pending'
    },
    paymentMethod: {
        type: String,
        enum: ['credit_card', 'debit_card', 'paypal', 'stripe', 'cash'],
        default: 'credit_card'
    },
    paymentId: {
        type: String,
        trim: true
    },
    transactionId: {
        type: String,
        trim: true,
        unique: true,
        sparse: true
    },
    bookingReference: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    qrCode: {
        type: String,
        trim: true
    },
    metadata: {
        userAgent: String,
        ipAddress: String,
        discountCode: String,
        discountAmount: {
            type: Number,
            default: 0
        },
        notes: String
    },
    cancelledAt: {
        type: Date
    },
    refundedAt: {
        type: Date
    },
    refundAmount: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ movie: 1 });
bookingSchema.index({ bookingReference: 1 });
bookingSchema.index({ bookingStatus: 1 });
bookingSchema.index({ paymentStatus: 1 });
bookingSchema.index({ 'showtime.date': 1 });
bookingSchema.index({ createdAt: -1 });

// Virtual for total seats
bookingSchema.virtual('totalSeats').get(function() {
    return this.seats.length;
});

// Virtual for seat numbers
bookingSchema.virtual('seatNumbers').get(function() {
    return this.seats.map(seat => seat.seatId).join(', ');
});

// Virtual for is cancelled
bookingSchema.virtual('isCancelled').get(function() {
    return this.bookingStatus === 'cancelled';
});

// Virtual for is refundable
bookingSchema.virtual('isRefundable').get(function() {
    const showDateTime = new Date(this.showtime.date);
    const now = new Date();
    const timeDiff = showDateTime.getTime() - now.getTime();
    const hoursDiff = timeDiff / (1000 * 3600);
    
    return hoursDiff > 24 && this.bookingStatus === 'confirmed' && this.paymentStatus === 'completed';
});

// Pre-save middleware to generate booking reference
bookingSchema.pre('save', function(next) {
    if (this.isNew && !this.bookingReference) {
        const prefix = 'BOOK';
        const timestamp = Date.now().toString().slice(-8);
        const random = Math.random().toString(36).substr(2, 4).toUpperCase();
        this.bookingReference = `${prefix}${timestamp}${random}`;
    }
    next();
});

// Pre-save middleware to generate transaction ID
bookingSchema.pre('save', function(next) {
    if (this.isNew && !this.transactionId && this.paymentId) {
        const prefix = 'TXN';
        const timestamp = Date.now().toString();
        const random = Math.random().toString(36).substr(2, 6).toUpperCase();
        this.transactionId = `${prefix}${timestamp}${random}`;
    }
    next();
});

// Instance method to cancel booking
bookingSchema.methods.cancelBooking = async function(reason = '') {
    if (this.bookingStatus === 'cancelled') {
        throw new Error('Booking is already cancelled');
    }
    
    if (this.bookingStatus === 'refunded') {
        throw new Error('Booking is already refunded');
    }
    
    this.bookingStatus = 'cancelled';
    this.cancelledAt = new Date();
    
    if (reason) {
        this.metadata.notes = reason;
    }
    
    return this.save();
};

// Instance method to process refund
bookingSchema.methods.processRefund = async function(refundAmount = null) {
    if (this.paymentStatus === 'refunded') {
        throw new Error('Booking is already refunded');
    }
    
    if (!this.isRefundable && refundAmount === null) {
        throw new Error('Booking is not eligible for refund');
    }
    
    this.bookingStatus = 'refunded';
    this.paymentStatus = 'refunded';
    this.refundedAt = new Date();
    this.refundAmount = refundAmount || this.totalAmount;
    
    return this.save();
};

// Instance method to confirm booking
bookingSchema.methods.confirmBooking = async function() {
    if (this.bookingStatus !== 'pending') {
        throw new Error('Only pending bookings can be confirmed');
    }
    
    this.bookingStatus = 'confirmed';
    return this.save();
};

// Instance method to complete payment
bookingSchema.methods.completePayment = async function(paymentId, transactionId = null) {
    this.paymentStatus = 'completed';
    this.paymentId = paymentId;
    
    if (transactionId) {
        this.transactionId = transactionId;
    }
    
    // Auto-confirm booking when payment is completed
    if (this.bookingStatus === 'pending') {
        this.bookingStatus = 'confirmed';
    }
    
    return this.save();
};

// Instance method to generate QR code
bookingSchema.methods.generateQRCode = async function() {
    const QRCode = require('qrcode');
    
    const qrData = {
        bookingReference: this.bookingReference,
        movie: this.movie.title,
        theater: this.theater,
        showtime: this.showtime,
        seats: this.seatNumbers,
        user: this.user.name
    };
    
    try {
        this.qrCode = await QRCode.toDataURL(JSON.stringify(qrData));
        return this.save();
    } catch (error) {
        throw new Error('Failed to generate QR code');
    }
};

// Static method to find bookings by user
bookingSchema.statics.findByUser = function(userId, options = {}) {
    const {
        status,
        limit = 20,
        skip = 0,
        sortBy = 'createdAt',
        sortOrder = 'desc'
    } = options;
    
    const query = { user: userId };
    
    if (status) {
        query.bookingStatus = status;
    }
    
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
    
    return this.find(query)
        .populate('movie', 'title poster duration genre rating')
        .populate('user', 'name email phone')
        .sort(sort)
        .limit(limit)
        .skip(skip);
};

// Static method to find booking by reference
bookingSchema.statics.findByReference = function(bookingReference) {
    return this.findOne({ bookingReference })
        .populate('movie', 'title poster duration genre rating director cast')
        .populate('user', 'name email phone');
};

// Static method to get booking stats
bookingSchema.statics.getBookingStats = async function(options = {}) {
    const {
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
        endDate = new Date()
    } = options;
    
    const stats = await this.aggregate([
        {
            $match: {
                createdAt: { $gte: startDate, $lte: endDate }
            }
        },
        {
            $group: {
                _id: null,
                totalBookings: { $sum: 1 },
                totalRevenue: { $sum: '$totalAmount' },
                confirmedBookings: {
                    $sum: {
                        $cond: [{ $eq: ['$bookingStatus', 'confirmed'] }, 1, 0]
                    }
                },
                cancelledBookings: {
                    $sum: {
                        $cond: [{ $eq: ['$bookingStatus', 'cancelled'] }, 1, 0]
                    }
                },
                totalSeatsBooked: { $sum: { $size: '$seats' } },
                averageBookingAmount: { $avg: '$totalAmount' }
            }
        }
    ]);
    
    const movieStats = await this.aggregate([
        {
            $match: {
                createdAt: { $gte: startDate, $lte: endDate },
                bookingStatus: 'confirmed'
            }
        },
        {
            $group: {
                _id: '$movie',
                bookings: { $sum: 1 },
                revenue: { $sum: '$totalAmount' }
            }
        },
        {
            $lookup: {
                from: 'movies',
                localField: '_id',
                foreignField: '_id',
                as: 'movieDetails'
            }
        },
        { $unwind: '$movieDetails' },
        {
            $project: {
                title: '$movieDetails.title',
                bookings: 1,
                revenue: 1
            }
        },
        { $sort: { bookings: -1 } },
        { $limit: 10 }
    ]);
    
    return {
        ...stats[0],
        popularMovies: movieStats
    };
};

// Static method to get daily booking stats
bookingSchema.statics.getDailyStats = async function(days = 30) {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    
    return this.aggregate([
        {
            $match: {
                createdAt: { $gte: startDate },
                bookingStatus: 'confirmed'
            }
        },
        {
            $group: {
                _id: {
                    year: { $year: '$createdAt' },
                    month: { $month: '$createdAt' },
                    day: { $dayOfMonth: '$createdAt' }
                },
                bookings: { $sum: 1 },
                revenue: { $sum: '$totalAmount' },
                seats: { $sum: { $size: '$seats' } }
            }
        },
        {
            $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 }
        }
    ]);
};

module.exports = mongoose.model('Booking', bookingSchema);
