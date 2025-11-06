// Movie model for Movie Booking System
// Author: Vikram Kumar

const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Movie title is required'],
        trim: true,
        maxlength: [200, 'Title cannot exceed 200 characters']
    },
    synopsis: {
        type: String,
        required: [true, 'Synopsis is required'],
        maxlength: [2000, 'Synopsis cannot exceed 2000 characters']
    },
    genre: {
        type: String,
        required: [true, 'Genre is required'],
        enum: ['action', 'comedy', 'drama', 'horror', 'romance', 'thriller', 'sci-fi', 'animation', 'documentary', 'musical'],
        lowercase: true
    },
    director: {
        type: String,
        required: [true, 'Director is required'],
        trim: true,
        maxlength: [100, 'Director name cannot exceed 100 characters']
    },
    cast: [{
        type: String,
        trim: true,
        maxlength: [100, 'Cast member name cannot exceed 100 characters']
    }],
    duration: {
        type: Number,
        required: [true, 'Duration is required'],
        min: [1, 'Duration must be at least 1 minute'],
        max: [600, 'Duration cannot exceed 600 minutes']
    },
    rating: {
        type: Number,
        min: [0, 'Rating cannot be less than 0'],
        max: [5, 'Rating cannot exceed 5'],
        default: 0
    },
    ratingCount: {
        type: Number,
        default: 0
    },
    language: {
        type: String,
        required: [true, 'Language is required'],
        trim: true,
        maxlength: [50, 'Language cannot exceed 50 characters']
    },
    releaseDate: {
        type: Date,
        required: [true, 'Release date is required']
    },
    poster: {
        type: String,
        required: [true, 'Poster URL is required'],
        trim: true
    },
    trailer: {
        type: String,
        trim: true
    },
    price: {
        type: Number,
        required: [true, 'Price is required'],
        min: [0, 'Price cannot be negative']
    },
    isActive: {
        type: Boolean,
        default: true
    },
    showtimes: [{
        time: {
            type: String,
            required: true,
            match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)']
        },
        theater: {
            type: String,
            required: true,
            trim: true
        },
        available: {
            type: Boolean,
            default: true
        },
        capacity: {
            type: Number,
            default: 200
        },
        bookedSeats: [{
            type: String
        }]
    }],
    reviews: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5
        },
        comment: {
            type: String,
            maxlength: [500, 'Review comment cannot exceed 500 characters']
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    metadata: {
        country: String,
        awards: [String],
        boxOffice: Number,
        budget: Number,
        imdbId: String,
        tmdbId: String
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes
movieSchema.index({ title: 'text', synopsis: 'text', director: 'text', cast: 'text' });
movieSchema.index({ genre: 1 });
movieSchema.index({ rating: -1 });
movieSchema.index({ releaseDate: -1 });
movieSchema.index({ isActive: 1 });
movieSchema.index({ createdAt: -1 });

// Virtual for formatted duration
movieSchema.virtual('formattedDuration').get(function() {
    const hours = Math.floor(this.duration / 60);
    const minutes = this.duration % 60;
    
    if (hours === 0) {
        return `${minutes}m`;
    } else if (minutes === 0) {
        return `${hours}h`;
    } else {
        return `${hours}h ${minutes}m`;
    }
});

// Virtual for available showtimes
movieSchema.virtual('availableShowtimes').get(function() {
    return this.showtimes.filter(showtime => showtime.available);
});

// Virtual for total bookings
movieSchema.virtual('totalBookings').get(function() {
    return this.showtimes.reduce((total, showtime) => {
        return total + (showtime.bookedSeats ? showtime.bookedSeats.length : 0);
    }, 0);
});

// Pre-save middleware to calculate average rating
movieSchema.pre('save', function(next) {
    if (this.reviews && this.reviews.length > 0) {
        const totalRating = this.reviews.reduce((sum, review) => sum + review.rating, 0);
        this.rating = Math.round((totalRating / this.reviews.length) * 10) / 10;
        this.ratingCount = this.reviews.length;
    }
    next();
});

// Instance method to add review
movieSchema.methods.addReview = async function(userId, rating, comment) {
    // Check if user already reviewed this movie
    const existingReview = this.reviews.find(review => review.user.toString() === userId.toString());
    
    if (existingReview) {
        existingReview.rating = rating;
        existingReview.comment = comment;
        existingReview.createdAt = new Date();
    } else {
        this.reviews.push({
            user: userId,
            rating,
            comment,
            createdAt: new Date()
        });
    }
    
    return this.save();
};

// Instance method to remove review
movieSchema.methods.removeReview = async function(userId) {
    this.reviews = this.reviews.filter(review => review.user.toString() !== userId.toString());
    return this.save();
};

// Instance method to book seats
movieSchema.methods.bookSeats = async function(showtimeIndex, seats) {
    if (showtimeIndex < 0 || showtimeIndex >= this.showtimes.length) {
        throw new Error('Invalid showtime');
    }
    
    const showtime = this.showtimes[showtimeIndex];
    
    // Check if seats are already booked
    const alreadyBooked = seats.some(seat => showtime.bookedSeats.includes(seat));
    if (alreadyBooked) {
        throw new Error('Some seats are already booked');
    }
    
    // Add seats to booked seats
    showtime.bookedSeats.push(...seats);
    
    // Check if showtime is full
    if (showtime.bookedSeats.length >= showtime.capacity) {
        showtime.available = false;
    }
    
    return this.save();
};

// Static method to search movies
movieSchema.statics.searchMovies = function(query, options = {}) {
    const {
        genre,
        minRating = 0,
        maxPrice,
        sortBy = 'title',
        sortOrder = 'asc',
        limit = 20,
        skip = 0
    } = options;
    
    const searchQuery = { isActive: true };
    
    // Text search
    if (query) {
        searchQuery.$text = { $search: query };
    }
    
    // Genre filter
    if (genre && genre !== 'all') {
        searchQuery.genre = genre;
    }
    
    // Rating filter
    if (minRating > 0) {
        searchQuery.rating = { $gte: minRating };
    }
    
    // Price filter
    if (maxPrice) {
        searchQuery.price = { $lte: maxPrice };
    }
    
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
    
    return this.find(searchQuery)
        .sort(sort)
        .limit(limit)
        .skip(skip)
        .populate('reviews.user', 'name');
};

// Static method to get movie stats
movieSchema.statics.getMovieStats = async function() {
    const stats = await this.aggregate([
        {
            $group: {
                _id: null,
                totalMovies: { $sum: 1 },
                activeMovies: {
                    $sum: {
                        $cond: [{ $eq: ['$isActive', true] }, 1, 0]
                    }
                },
                averageRating: { $avg: '$rating' },
                totalBookings: { $sum: { $size: { $ifNull: ['$reviews', []] } } }
            }
        }
    ]);
    
    const genreStats = await this.aggregate([
        { $match: { isActive: true } },
        {
            $group: {
                _id: '$genre',
                count: { $sum: 1 },
                averageRating: { $avg: '$rating' }
            }
        },
        { $sort: { count: -1 } }
    ]);
    
    return {
        ...stats[0],
        genreStats
    };
};

// Static method to get popular movies
movieSchema.statics.getPopularMovies = function(limit = 10) {
    return this.find({ isActive: true })
        .sort({ rating: -1, ratingCount: -1 })
        .limit(limit)
        .populate('reviews.user', 'name');
};

// Static method to get upcoming movies
movieSchema.statics.getUpcomingMovies = function(limit = 10) {
    return this.find({
        isActive: true,
        releaseDate: { $gt: new Date() }
    })
        .sort({ releaseDate: 1 })
        .limit(limit);
};

// Static method to get now showing movies
movieSchema.statics.getNowShowingMovies = function(limit = 20) {
    return this.find({
        isActive: true,
        releaseDate: { $lte: new Date() }
    })
        .sort({ releaseDate: -1 })
        .limit(limit)
        .populate('reviews.user', 'name');
};

module.exports = mongoose.model('Movie', movieSchema);
