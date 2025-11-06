// Theater routes for Movie Booking System
// Author: Vikram Kumar

const express = require('express');
const Theater = require('../models/Theater');
const { adminAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// @route   GET /api/theaters
// @desc    Get all theaters
// @access  Public
router.get('/', asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 10,
        city,
        isActive,
        search,
        sortBy = 'name',
        sortOrder = 'asc'
    } = req.query;

    const query = {};
    
    if (city) query.location.city = new RegExp(city, 'i');
    if (isActive !== undefined) query.isActive = isActive === 'true';
    
    if (search) {
        query.$or = [
            { name: new RegExp(search, 'i') },
            { 'location.address': new RegExp(search, 'i') },
            { 'location.city': new RegExp(search, 'i') }
        ];
    }

    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const theaters = await Theater.find(query)
        .sort(sort)
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit));

    const totalTheaters = await Theater.countDocuments(query);

    res.json({
        success: true,
        data: theaters,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalTheaters / parseInt(limit)),
            totalTheaters,
            hasNext: parseInt(page) < Math.ceil(totalTheaters / parseInt(limit)),
            hasPrev: parseInt(page) > 1
        }
    });
}));

// @route   GET /api/theaters/cities
// @desc    Get all cities with theaters
// @access  Public
router.get('/cities', asyncHandler(async (req, res) => {
    const cities = await Theater.distinct('location.city', { isActive: true });
    
    res.json({
        success: true,
        data: cities.sort()
    });
}));

// @route   GET /api/theaters/:id
// @desc    Get single theater by ID
// @access  Public
router.get('/:id', asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }
    
    res.json({
        success: true,
        data: theater
    });
}));

// @route   GET /api/theaters/:id/screens
// @desc    Get all screens for a theater
// @access  Public
router.get('/:id/screens', asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }
    
    res.json({
        success: true,
        data: theater.screens
    });
}));

// @route   GET /api/theaters/:id/screens/:screenId/layout
// @desc    Get seat layout for a specific screen
// @access  Public
router.get('/:id/screens/:screenId/layout', asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }
    
    const screen = theater.screens.id(req.params.screenId);
    
    if (!screen) {
        return res.status(404).json({
            success: false,
            message: 'Screen not found'
        });
    }
    
    res.json({
        success: true,
        data: {
            screenId: screen._id,
            name: screen.name,
            capacity: screen.capacity,
            seatLayout: screen.seatLayout,
            features: screen.features
        }
    });
}));

// @route   POST /api/theaters
// @desc    Create new theater
// @access  Private/Admin
router.post('/', adminAuth, asyncHandler(async (req, res) => {
    const {
        name,
        location,
        amenities = [],
        screens = [],
        contactInfo,
        metadata = {}
    } = req.body;

    // Validation
    if (!name || !location || !location.address || !location.city) {
        return res.status(400).json({
            success: false,
            message: 'Please provide theater name and complete location details'
        });
    }

    // Check if theater with same name exists in the same city
    const existingTheater = await Theater.findOne({
        name: new RegExp(`^${name}$`, 'i'),
        'location.city': new RegExp(`^${location.city}$`, 'i')
    });

    if (existingTheater) {
        return res.status(400).json({
            success: false,
            message: 'Theater with this name already exists in this city'
        });
    }

    const theater = new Theater({
        name,
        location,
        amenities,
        screens,
        contactInfo,
        metadata
    });

    await theater.save();

    res.status(201).json({
        success: true,
        message: 'Theater created successfully',
        data: theater
    });
}));

// @route   PUT /api/theaters/:id
// @desc    Update theater
// @access  Private/Admin
router.put('/:id', adminAuth, asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }

    const updateFields = {};
    const allowedFields = [
        'name', 'location', 'amenities', 'contactInfo', 
        'isActive', 'metadata'
    ];

    allowedFields.forEach(field => {
        if (req.body[field] !== undefined) {
            updateFields[field] = req.body[field];
        }
    });

    // Update lastModified
    updateFields.lastModified = new Date();

    const updatedTheater = await Theater.findByIdAndUpdate(
        req.params.id,
        { $set: updateFields },
        { new: true, runValidators: true }
    );

    res.json({
        success: true,
        message: 'Theater updated successfully',
        data: updatedTheater
    });
}));

// @route   DELETE /api/theaters/:id
// @desc    Delete theater (soft delete)
// @access  Private/Admin
router.delete('/:id', adminAuth, asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }

    theater.isActive = false;
    theater.lastModified = new Date();
    theater.metadata.deletedAt = new Date();
    await theater.save();

    res.json({
        success: true,
        message: 'Theater deleted successfully'
    });
}));

// @route   POST /api/theaters/:id/screens
// @desc    Add screen to theater
// @access  Private/Admin
router.post('/:id/screens', adminAuth, asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }

    const {
        name,
        capacity,
        screenType = 'Standard',
        soundSystem = 'Dolby Digital',
        features = [],
        seatLayout
    } = req.body;

    if (!name || !capacity || !seatLayout) {
        return res.status(400).json({
            success: false,
            message: 'Please provide screen name, capacity, and seat layout'
        });
    }

    // Check if screen with same name exists in this theater
    const existingScreen = theater.screens.find(
        screen => screen.name.toLowerCase() === name.toLowerCase()
    );

    if (existingScreen) {
        return res.status(400).json({
            success: false,
            message: 'Screen with this name already exists in this theater'
        });
    }

    const newScreen = {
        name,
        capacity,
        screenType,
        soundSystem,
        features,
        seatLayout
    };

    theater.screens.push(newScreen);
    await theater.save();

    res.status(201).json({
        success: true,
        message: 'Screen added successfully',
        data: theater.screens[theater.screens.length - 1]
    });
}));

// @route   PUT /api/theaters/:id/screens/:screenId
// @desc    Update screen in theater
// @access  Private/Admin
router.put('/:id/screens/:screenId', adminAuth, asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }

    const screen = theater.screens.id(req.params.screenId);
    
    if (!screen) {
        return res.status(404).json({
            success: false,
            message: 'Screen not found'
        });
    }

    const updateFields = {};
    const allowedFields = [
        'name', 'capacity', 'screenType', 'soundSystem', 
        'features', 'seatLayout', 'isActive'
    ];

    allowedFields.forEach(field => {
        if (req.body[field] !== undefined) {
            updateFields[field] = req.body[field];
        }
    });

    Object.assign(screen, updateFields);
    await theater.save();

    res.json({
        success: true,
        message: 'Screen updated successfully',
        data: screen
    });
}));

// @route   DELETE /api/theaters/:id/screens/:screenId
// @desc    Remove screen from theater
// @access  Private/Admin
router.delete('/:id/screens/:screenId', adminAuth, asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }

    const screen = theater.screens.id(req.params.screenId);
    
    if (!screen) {
        return res.status(404).json({
            success: false,
            message: 'Screen not found'
        });
    }

    screen.remove();
    await theater.save();

    res.json({
        success: true,
        message: 'Screen removed successfully'
    });
}));

// @route   POST /api/theaters/:id/amenities
// @desc    Add amenity to theater
// @access  Private/Admin
router.post('/:id/amenities', adminAuth, asyncHandler(async (req, res) => {
    const { name, description, icon } = req.body;
    
    if (!name) {
        return res.status(400).json({
            success: false,
            message: 'Amenity name is required'
        });
    }

    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }

    // Check if amenity already exists
    const existingAmenity = theater.amenities.find(
        amenity => amenity.name.toLowerCase() === name.toLowerCase()
    );

    if (existingAmenity) {
        return res.status(400).json({
            success: false,
            message: 'Amenity already exists'
        });
    }

    theater.amenities.push({ name, description, icon });
    await theater.save();

    res.json({
        success: true,
        message: 'Amenity added successfully',
        data: theater.amenities[theater.amenities.length - 1]
    });
}));

// @route   DELETE /api/theaters/:id/amenities/:amenityId
// @desc    Remove amenity from theater
// @access  Private/Admin
router.delete('/:id/amenities/:amenityId', adminAuth, asyncHandler(async (req, res) => {
    const theater = await Theater.findById(req.params.id);
    
    if (!theater) {
        return res.status(404).json({
            success: false,
            message: 'Theater not found'
        });
    }

    const amenity = theater.amenities.id(req.params.amenityId);
    
    if (!amenity) {
        return res.status(404).json({
            success: false,
            message: 'Amenity not found'
        });
    }

    amenity.remove();
    await theater.save();

    res.json({
        success: true,
        message: 'Amenity removed successfully'
    });
}));

// @route   GET /api/theaters/search/nearby
// @desc    Search theaters by location
// @access  Public
router.get('/search/nearby', asyncHandler(async (req, res) => {
    const { lat, lng, radius = 10, limit = 10 } = req.query;
    
    if (!lat || !lng) {
        return res.status(400).json({
            success: false,
            message: 'Latitude and longitude are required'
        });
    }

    const theaters = await Theater.find({
        isActive: true,
        'location.coordinates': {
            $near: {
                $geometry: {
                    type: 'Point',
                    coordinates: [parseFloat(lng), parseFloat(lat)]
                },
                $maxDistance: parseFloat(radius) * 1000 // Convert km to meters
            }
        }
    }).limit(parseInt(limit));

    res.json({
        success: true,
        data: theaters
    });
}));

module.exports = router;
