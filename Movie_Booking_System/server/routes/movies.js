// Movie routes for Movie Booking System
// Author: Vikram Kumar

const express = require('express');
const Movie = require('../models/Movie');
const { auth, adminAuth, optionalAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// @route   GET /api/movies
// @desc    Get all movies with filtering, sorting, and pagination
// @access  Public
router.get('/', asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 20,
        genre,
        search,
        sortBy = 'title',
        sortOrder = 'asc',
        minRating = 0,
        maxPrice,
        isActive = true
    } = req.query;

    const options = {
        genre: genre !== 'all' ? genre : undefined,
        minRating: parseFloat(minRating),
        maxPrice: maxPrice ? parseFloat(maxPrice) : undefined,
        sortBy,
        sortOrder,
        limit: parseInt(limit),
        skip: (parseInt(page) - 1) * parseInt(limit)
    };

    const movies = await Movie.searchMovies(search, options);
    const totalMovies = await Movie.countDocuments({ 
        isActive: isActive === 'true',
        ...(genre && genre !== 'all' && { genre }),
        ...(search && { $text: { $search: search } }),
        ...(minRating > 0 && { rating: { $gte: minRating } }),
        ...(maxPrice && { price: { $lte: maxPrice } })
    });

    res.json({
        success: true,
        data: movies,
        pagination: {
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalMovies / parseInt(limit)),
            totalMovies,
            hasNext: parseInt(page) < Math.ceil(totalMovies / parseInt(limit)),
            hasPrev: parseInt(page) > 1
        }
    });
}));

// @route   GET /api/movies/now-showing
// @desc    Get currently showing movies
// @access  Public
router.get('/now-showing', asyncHandler(async (req, res) => {
    const { limit = 20 } = req.query;
    
    const movies = await Movie.getNowShowingMovies(parseInt(limit));
    
    res.json({
        success: true,
        data: movies,
        count: movies.length
    });
}));

// @route   GET /api/movies/upcoming
// @desc    Get upcoming movies
// @access  Public
router.get('/upcoming', asyncHandler(async (req, res) => {
    const { limit = 10 } = req.query;
    
    const movies = await Movie.getUpcomingMovies(parseInt(limit));
    
    res.json({
        success: true,
        data: movies,
        count: movies.length
    });
}));

// @route   GET /api/movies/popular
// @desc    Get popular movies
// @access  Public
router.get('/popular', asyncHandler(async (req, res) => {
    const { limit = 10 } = req.query;
    
    const movies = await Movie.getPopularMovies(parseInt(limit));
    
    res.json({
        success: true,
        data: movies,
        count: movies.length
    });
}));

// @route   GET /api/movies/stats
// @desc    Get movie statistics
// @access  Public
router.get('/stats', asyncHandler(async (req, res) => {
    const stats = await Movie.getMovieStats();
    
    res.json({
        success: true,
        data: stats
    });
}));

// @route   GET /api/movies/:id
// @desc    Get single movie by ID
// @access  Public
router.get('/:id', asyncHandler(async (req, res) => {
    const movie = await Movie.findById(req.params.id)
        .populate('reviews.user', 'name');
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    if (!movie.isActive) {
        return res.status(404).json({
            success: false,
            message: 'Movie is not currently available'
        });
    }
    
    res.json({
        success: true,
        data: movie
    });
}));

// @route   POST /api/movies
// @desc    Create new movie
// @access  Private/Admin
router.post('/', adminAuth, asyncHandler(async (req, res) => {
    const movieData = req.body;
    
    // Validate required fields
    const requiredFields = ['title', 'synopsis', 'genre', 'director', 'duration', 'language', 'releaseDate', 'poster', 'price'];
    const missingFields = requiredFields.filter(field => !movieData[field]);
    
    if (missingFields.length > 0) {
        return res.status(400).json({
            success: false,
            message: `Missing required fields: ${missingFields.join(', ')}`
        });
    }
    
    const movie = new Movie(movieData);
    await movie.save();
    
    res.status(201).json({
        success: true,
        message: 'Movie created successfully',
        data: movie
    });
}));

// @route   PUT /api/movies/:id
// @desc    Update movie
// @access  Private/Admin
router.put('/:id', adminAuth, asyncHandler(async (req, res) => {
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    // Update allowed fields
    const allowedUpdates = [
        'title', 'synopsis', 'genre', 'director', 'cast', 'duration', 
        'language', 'releaseDate', 'poster', 'trailer', 'price', 
        'isActive', 'showtimes', 'metadata'
    ];
    
    allowedUpdates.forEach(field => {
        if (req.body[field] !== undefined) {
            movie[field] = req.body[field];
        }
    });
    
    await movie.save();
    
    res.json({
        success: true,
        message: 'Movie updated successfully',
        data: movie
    });
}));

// @route   DELETE /api/movies/:id
// @desc    Delete movie (soft delete by setting isActive to false)
// @access  Private/Admin
router.delete('/:id', adminAuth, asyncHandler(async (req, res) => {
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    movie.isActive = false;
    await movie.save();
    
    res.json({
        success: true,
        message: 'Movie deleted successfully'
    });
}));

// @route   POST /api/movies/:id/reviews
// @desc    Add review to movie
// @access  Private
router.post('/:id/reviews', auth, asyncHandler(async (req, res) => {
    const { rating, comment } = req.body;
    
    if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({
            success: false,
            message: 'Rating must be between 1 and 5'
        });
    }
    
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    if (!movie.isActive) {
        return res.status(400).json({
            success: false,
            message: 'Cannot review inactive movie'
        });
    }
    
    await movie.addReview(req.user.userId, rating, comment);
    
    // Return updated movie with populated reviews
    const updatedMovie = await Movie.findById(req.params.id)
        .populate('reviews.user', 'name');
    
    res.json({
        success: true,
        message: 'Review added successfully',
        data: updatedMovie
    });
}));

// @route   DELETE /api/movies/:id/reviews
// @desc    Remove user's review from movie
// @access  Private
router.delete('/:id/reviews', auth, asyncHandler(async (req, res) => {
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    const reviewIndex = movie.reviews.findIndex(
        review => review.user.toString() === req.user.userId
    );
    
    if (reviewIndex === -1) {
        return res.status(404).json({
            success: false,
            message: 'Review not found'
        });
    }
    
    await movie.removeReview(req.user.userId);
    
    res.json({
        success: true,
        message: 'Review removed successfully'
    });
}));

// @route   GET /api/movies/:id/showtimes
// @desc    Get movie showtimes
// @access  Public
router.get('/:id/showtimes', asyncHandler(async (req, res) => {
    const { date } = req.query;
    
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    if (!movie.isActive) {
        return res.status(404).json({
            success: false,
            message: 'Movie is not currently available'
        });
    }
    
    let showtimes = movie.showtimes;
    
    // Filter by date if provided
    if (date) {
        // In a real implementation, you would filter by date
        // For now, we'll return all showtimes
    }
    
    res.json({
        success: true,
        data: {
            movieId: movie._id,
            movieTitle: movie.title,
            showtimes: showtimes.filter(st => st.available)
        }
    });
}));

// @route   POST /api/movies/:id/showtimes
// @desc    Add showtime to movie
// @access  Private/Admin
router.post('/:id/showtimes', adminAuth, asyncHandler(async (req, res) => {
    const { time, theater, capacity = 200 } = req.body;
    
    if (!time || !theater) {
        return res.status(400).json({
            success: false,
            message: 'Time and theater are required'
        });
    }
    
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    // Check if showtime already exists
    const existingShowtime = movie.showtimes.find(
        st => st.time === time && st.theater === theater
    );
    
    if (existingShowtime) {
        return res.status(400).json({
            success: false,
            message: 'Showtime already exists for this theater'
        });
    }
    
    movie.showtimes.push({
        time,
        theater,
        capacity,
        available: true,
        bookedSeats: []
    });
    
    await movie.save();
    
    res.status(201).json({
        success: true,
        message: 'Showtime added successfully',
        data: movie
    });
}));

// @route   PUT /api/movies/:id/showtimes/:showtimeIndex
// @desc    Update movie showtime
// @access  Private/Admin
router.put('/:id/showtimes/:showtimeIndex', adminAuth, asyncHandler(async (req, res) => {
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    const showtimeIndex = parseInt(req.params.showtimeIndex);
    
    if (showtimeIndex < 0 || showtimeIndex >= movie.showtimes.length) {
        return res.status(404).json({
            success: false,
            message: 'Showtime not found'
        });
    }
    
    const allowedUpdates = ['time', 'theater', 'capacity', 'available'];
    allowedUpdates.forEach(field => {
        if (req.body[field] !== undefined) {
            movie.showtimes[showtimeIndex][field] = req.body[field];
        }
    });
    
    await movie.save();
    
    res.json({
        success: true,
        message: 'Showtime updated successfully',
        data: movie
    });
}));

// @route   DELETE /api/movies/:id/showtimes/:showtimeIndex
// @desc    Remove movie showtime
// @access  Private/Admin
router.delete('/:id/showtimes/:showtimeIndex', adminAuth, asyncHandler(async (req, res) => {
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
        return res.status(404).json({
            success: false,
            message: 'Movie not found'
        });
    }
    
    const showtimeIndex = parseInt(req.params.showtimeIndex);
    
    if (showtimeIndex < 0 || showtimeIndex >= movie.showtimes.length) {
        return res.status(404).json({
            success: false,
            message: 'Showtime not found'
        });
    }
    
    movie.showtimes.splice(showtimeIndex, 1);
    await movie.save();
    
    res.json({
        success: true,
        message: 'Showtime removed successfully'
    });
}));

module.exports = router;
