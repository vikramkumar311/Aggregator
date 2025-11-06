// Theater model for Movie Booking System
// Author: Vikram Kumar

const mongoose = require('mongoose');

const theaterSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Theater name is required'],
        trim: true,
        maxlength: [100, 'Theater name cannot exceed 100 characters']
    },
    location: {
        address: {
            type: String,
            required: [true, 'Address is required'],
            trim: true,
            maxlength: [200, 'Address cannot exceed 200 characters']
        },
        city: {
            type: String,
            required: [true, 'City is required'],
            trim: true,
            maxlength: [50, 'City name cannot exceed 50 characters']
        },
        state: {
            type: String,
            required: [true, 'State is required'],
            trim: true,
            maxlength: [50, 'State name cannot exceed 50 characters']
        },
        zipCode: {
            type: String,
            required: [true, 'ZIP code is required'],
            trim: true,
            match: [/^\d{5}(-\d{4})?$/, 'Invalid ZIP code format']
        },
        coordinates: {
            latitude: {
                type: Number,
                min: [-90, 'Latitude must be between -90 and 90'],
                max: [90, 'Latitude must be between -90 and 90']
            },
            longitude: {
                type: Number,
                min: [-180, 'Longitude must be between -180 and 180'],
                max: [180, 'Longitude must be between -180 and 180']
            }
        }
    },
    contact: {
        phone: {
            type: String,
            required: [true, 'Phone number is required'],
            trim: true,
            match: [/^[\+]?[1-9][\d]{0,15}$/, 'Invalid phone number format']
        },
        email: {
            type: String,
            required: [true, 'Email is required'],
            lowercase: true,
            trim: true,
            match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Invalid email format']
        },
        website: {
            type: String,
            trim: true
        }
    },
    screens: [{
        screenNumber: {
            type: Number,
            required: [true, 'Screen number is required'],
            min: [1, 'Screen number must be at least 1']
        },
        name: {
            type: String,
            required: [true, 'Screen name is required'],
            trim: true,
            maxlength: [50, 'Screen name cannot exceed 50 characters']
        },
        capacity: {
            type: Number,
            required: [true, 'Screen capacity is required'],
            min: [1, 'Capacity must be at least 1'],
            max: [1000, 'Capacity cannot exceed 1000']
        },
        type: {
            type: String,
            enum: ['standard', 'imax', '4dx', 'dolby', 'vip'],
            default: 'standard'
        },
        features: [{
            type: String,
            enum: ['dolby_atmos', '4k_projection', 'recliner_seats', 'premium_sound', 'air_conditioning', 'wheelchair_accessible']
        }],
        seatLayout: {
            rows: {
                type: Number,
                required: [true, 'Number of rows is required'],
                min: [1, 'Must have at least 1 row'],
                max: [50, 'Cannot exceed 50 rows']
            },
            seatsPerRow: {
                type: Number,
                required: [true, 'Seats per row is required'],
                min: [1, 'Must have at least 1 seat per row'],
                max: [50, 'Cannot exceed 50 seats per row']
            },
            seatTypes: {
                regular: { type: Number, default: 0 },
                premium: { type: Number, default: 0 },
                vip: { type: Number, default: 0 }
            },
            pricing: {
                regular: {
                    type: Number,
                    required: [true, 'Regular seat price is required'],
                    min: [0, 'Price cannot be negative']
                },
                premium: {
                    type: Number,
                    required: [true, 'Premium seat price is required'],
                    min: [0, 'Price cannot be negative']
                },
                vip: {
                    type: Number,
                    required: [true, 'VIP seat price is required'],
                    min: [0, 'Price cannot be negative']
                }
            }
        },
        isActive: {
            type: Boolean,
            default: true
        }
    }],
    amenities: [{
        type: String,
        enum: [
            'parking',
            'food_court',
            'restroom',
            'wheelchair_access',
            'elevators',
            'air_conditioning',
            'security',
            'gift_shop',
            'arcade',
            'bar',
            'restaurant',
            'valet_parking'
        ]
    }],
    operatingHours: {
        monday: { open: String, close: String },
        tuesday: { open: String, close: String },
        wednesday: { open: String, close: String },
        thursday: { open: String, close: String },
        friday: { open: String, close: String },
        saturday: { open: String, close: String },
        sunday: { open: String, close: String }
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
    isActive: {
        type: Boolean,
        default: true
    },
    metadata: {
        establishedYear: Number,
        totalCapacity: Number,
        parkingSpaces: Number,
        accessibility: {
            wheelchairAccessible: { type: Boolean, default: false },
            hearingAssistive: { type: Boolean, default: false },
            visuallyImpairedSupport: { type: Boolean, default: false }
        }
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes
theaterSchema.index({ name: 'text', 'location.city': 'text', 'location.address': 'text' });
theaterSchema.index({ 'location.city': 1 });
theaterSchema.index({ 'location.state': 1 });
theaterSchema.index({ 'location.coordinates': '2dsphere' });
theaterSchema.index({ rating: -1 });
theaterSchema.index({ isActive: 1 });
theaterSchema.index({ createdAt: -1 });

// Virtual for total screens
theaterSchema.virtual('totalScreens').get(function() {
    return this.screens.length;
});

// Virtual for active screens
theaterSchema.virtual('activeScreens').get(function() {
    return this.screens.filter(screen => screen.isActive).length;
});

// Virtual for total capacity
theaterSchema.virtual('totalCapacity').get(function() {
    return this.screens.reduce((total, screen) => total + screen.capacity, 0);
});

// Virtual for full address
theaterSchema.virtual('fullAddress').get(function() {
    const { address, city, state, zipCode } = this.location;
    return `${address}, ${city}, ${state} ${zipCode}`;
});

// Pre-save middleware to calculate average rating
theaterSchema.pre('save', function(next) {
    if (this.reviews && this.reviews.length > 0) {
        const totalRating = this.reviews.reduce((sum, review) => sum + review.rating, 0);
        this.rating = Math.round((totalRating / this.reviews.length) * 10) / 10;
        this.ratingCount = this.reviews.length;
    }
    
    // Calculate total capacity
    this.metadata.totalCapacity = this.totalCapacity;
    
    next();
});

// Instance method to add review
theaterSchema.methods.addReview = async function(userId, rating, comment) {
    // Check if user already reviewed this theater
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
theaterSchema.methods.removeReview = async function(userId) {
    this.reviews = this.reviews.filter(review => review.user.toString() !== userId.toString());
    return this.save();
};

// Instance method to add screen
theaterSchema.methods.addScreen = async function(screenData) {
    const maxScreenNumber = Math.max(...this.screens.map(s => s.screenNumber), 0);
    screenData.screenNumber = maxScreenNumber + 1;
    
    this.screens.push(screenData);
    return this.save();
};

// Instance method to update screen
theaterSchema.methods.updateScreen = async function(screenNumber, updateData) {
    const screen = this.screens.find(s => s.screenNumber === screenNumber);
    if (!screen) {
        throw new Error('Screen not found');
    }
    
    Object.assign(screen, updateData);
    return this.save();
};

// Instance method to remove screen
theaterSchema.methods.removeScreen = async function(screenNumber) {
    this.screens = this.screens.filter(s => s.screenNumber !== screenNumber);
    return this.save();
};

// Instance method to get available seats for screen
theaterSchema.methods.getAvailableSeats = function(screenNumber, bookedSeats = []) {
    const screen = this.screens.find(s => s.screenNumber === screenNumber);
    if (!screen) {
        throw new Error('Screen not found');
    }
    
    const totalSeats = screen.seatLayout.rows * screen.seatLayout.seatsPerRow;
    const availableSeats = [];
    
    for (let row = 1; row <= screen.seatLayout.rows; row++) {
        const rowLabel = String.fromCharCode(64 + row); // A, B, C, etc.
        for (let seat = 1; seat <= screen.seatLayout.seatsPerRow; seat++) {
            const seatId = `${rowLabel}${seat}`;
            if (!bookedSeats.includes(seatId)) {
                availableSeats.push({
                    id: seatId,
                    row: rowLabel,
                    number: seat,
                    type: this.getSeatType(row, seat, screen),
                    price: this.getSeatPrice(row, seat, screen)
                });
            }
        }
    }
    
    return availableSeats;
};

// Instance method to get seat type
theaterSchema.methods.getSeatType = function(row, seat, screen) {
    const totalRows = screen.seatLayout.rows;
    
    // First 2 rows are VIP
    if (row <= 2) return 'vip';
    
    // Middle rows are premium
    if (row > 2 && row <= Math.floor(totalRows * 0.6)) return 'premium';
    
    // Rest are regular
    return 'regular';
};

// Instance method to get seat price
theaterSchema.methods.getSeatPrice = function(row, seat, screen) {
    const seatType = this.getSeatType(row, seat, screen);
    return screen.seatLayout.pricing[seatType];
};

// Static method to find theaters by location
theaterSchema.statics.findByLocation = function(city, state = null) {
    const query = { 
        'location.city': new RegExp(city, 'i'),
        isActive: true 
    };
    
    if (state) {
        query['location.state'] = new RegExp(state, 'i');
    }
    
    return this.find(query).sort({ rating: -1, name: 1 });
};

// Static method to find nearby theaters
theaterSchema.statics.findNearby = function(longitude, latitude, maxDistance = 50000) {
    return this.find({
        'location.coordinates': {
            $near: {
                $geometry: {
                    type: 'Point',
                    coordinates: [longitude, latitude]
                },
                $maxDistance: maxDistance
            }
        },
        isActive: true
    }).sort({ rating: -1 });
};

// Static method to search theaters
theaterSchema.statics.searchTheaters = function(query, options = {}) {
    const {
        city,
        minRating = 0,
        amenities = [],
        sortBy = 'rating',
        sortOrder = 'desc',
        limit = 20,
        skip = 0
    } = options;
    
    const searchQuery = { isActive: true };
    
    // Text search
    if (query) {
        searchQuery.$text = { $search: query };
    }
    
    // City filter
    if (city) {
        searchQuery['location.city'] = new RegExp(city, 'i');
    }
    
    // Rating filter
    if (minRating > 0) {
        searchQuery.rating = { $gte: minRating };
    }
    
    // Amenities filter
    if (amenities.length > 0) {
        searchQuery.amenities = { $in: amenities };
    }
    
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
    
    return this.find(searchQuery)
        .sort(sort)
        .limit(limit)
        .skip(skip)
        .populate('reviews.user', 'name');
};

// Static method to get theater stats
theaterSchema.statics.getTheaterStats = async function() {
    const stats = await this.aggregate([
        {
            $group: {
                _id: null,
                totalTheaters: { $sum: 1 },
                activeTheaters: {
                    $sum: {
                        $cond: [{ $eq: ['$isActive', true] }, 1, 0]
                    }
                },
                totalScreens: { $sum: { $size: '$screens' } },
                averageRating: { $avg: '$rating' },
                totalCapacity: { $sum: '$metadata.totalCapacity' }
            }
        }
    ]);
    
    const cityStats = await this.aggregate([
        { $match: { isActive: true } },
        {
            $group: {
                _id: '$location.city',
                count: { $sum: 1 },
                averageRating: { $avg: '$rating' }
            }
        },
        { $sort: { count: -1 } }
    ]);
    
    return {
        ...stats[0],
        cityStats
    };
};

module.exports = mongoose.model('Theater', theaterSchema);
