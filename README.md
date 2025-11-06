# Movie Booking System

A comprehensive full-stack web application for movie booking with modern features and responsive design.

## 🎬 Features

### User Features
- **User Authentication**: Secure signup, login, and profile management
- **Movie Browsing**: Browse movies with advanced filtering and search
- **Seat Selection**: Interactive seat selection with real-time availability
- **Booking Management**: Create, view, and manage bookings
- **Payment Integration**: Multiple payment methods with secure processing
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile

### Admin Features
- **Movie Management**: Add, update, and manage movie listings
- **Theater Management**: Configure theaters, screens, and seat layouts
- **Booking Analytics**: Comprehensive booking statistics and reports
- **User Management**: View and manage user accounts
- **Payment Tracking**: Monitor payments and process refunds

### Technical Features
- **RESTful API**: Well-structured API endpoints
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT-based secure authentication
- **Error Handling**: Comprehensive error handling and logging
- **Data Validation**: Input validation and sanitization
- **Security**: Rate limiting, CORS, and security headers

## 🚀 Tech Stack

### Frontend
- **HTML5**: Semantic markup and accessibility
- **CSS3**: Modern styling with CSS Grid and Flexbox
- **JavaScript ES6+**: Modular JavaScript architecture
- **Responsive Design**: Mobile-first approach

### Backend
- **Node.js**: Runtime environment
- **Express.js**: Web framework
- **MongoDB**: NoSQL database
- **Mongoose**: ODM for MongoDB

### Authentication & Security
- **JWT**: JSON Web Tokens for authentication
- **bcryptjs**: Password hashing
- **CORS**: Cross-origin resource sharing
- **Rate Limiting**: Request rate limiting

### Payment Integration
- **Stripe**: Primary payment gateway
- **Razorpay**: Alternative payment method
- **PayTM**: Additional payment option

## 📁 Project Structure

```
Movie_Booking_System/
├── public/                 # Frontend files
│   ├── css/               # Stylesheets
│   │   ├── style.css      # Main styles
│   │   └── responsive.css # Mobile responsiveness
│   ├── js/                # JavaScript modules
│   │   ├── main.js        # Core functionality
│   │   ├── auth.js        # Authentication
│   │   ├── movies.js      # Movie management
│   │   ├── booking.js     # Booking system
│   │   └── utils.js       # Utility functions
│   └── index.html         # Main HTML file
├── server/                # Backend files
│   ├── config/            # Configuration
│   │   ├── database.js    # Database connection
│   │   └── jwt.js         # JWT configuration
│   ├── middleware/        # Express middleware
│   │   ├── auth.js        # Authentication middleware
│   │   ├── errorHandler.js # Error handling
│   │   └── logger.js      # Request logging
│   ├── models/            # Database models
│   │   ├── User.js        # User model
│   │   ├── Movie.js       # Movie model
│   │   ├── Booking.js     # Booking model
│   │   ├── Theater.js     # Theater model
│   │   └── Payment.js     # Payment model
│   ├── routes/            # API routes
│   │   ├── auth.js        # Authentication routes
│   │   ├── movies.js      # Movie routes
│   │   ├── bookings.js    # Booking routes
│   │   ├── theaters.js    # Theater routes
│   │   └── payments.js    # Payment routes
│   └── app.js             # Express server setup
├── .env.example           # Environment variables template
├── .gitignore             # Git ignore rules
├── package.json           # Dependencies and scripts
└── README.md              # Documentation
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn package manager

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Movie_Booking_System
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Configuration**
   ```bash
   cp .env.example .env
   ```
   Update the `.env` file with your configuration:
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/movie_booking_system
   JWT_SECRET=your_jwt_secret_here
   STRIPE_SECRET_KEY=your_stripe_secret_key
   EMAIL_USER=your_email@gmail.com
   EMAIL_PASS=your_email_password
   ```

4. **Start MongoDB**
   ```bash
   # Using MongoDB service
   sudo systemctl start mongod
   
   # Or using Docker
   docker run -d -p 27017:27017 --name mongodb mongo:latest
   ```

5. **Run the application**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - API: http://localhost:5000/api

## 📖 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile

### Movie Endpoints
- `GET /api/movies` - Get all movies
- `GET /api/movies/:id` - Get movie by ID
- `POST /api/movies` - Create movie (Admin)
- `PUT /api/movies/:id` - Update movie (Admin)
- `DELETE /api/movies/:id` - Delete movie (Admin)

### Booking Endpoints
- `GET /api/bookings` - Get user bookings
- `POST /api/bookings` - Create new booking
- `GET /api/bookings/:id` - Get booking details
- `PUT /api/bookings/:id/cancel` - Cancel booking

### Theater Endpoints
- `GET /api/theaters` - Get all theaters
- `GET /api/theaters/:id` - Get theater details
- `POST /api/theaters` - Create theater (Admin)

### Payment Endpoints
- `POST /api/payments/initiate` - Initiate payment
- `POST /api/payments/:id/confirm` - Confirm payment
- `GET /api/payments/history` - Payment history

## 🎯 Usage Examples

### User Registration
```javascript
const response = await fetch('/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'John Doe',
    email: 'john@example.com',
    password: 'securePassword123',
    phone: '+1234567890'
  })
});
```

### Movie Booking
```javascript
const booking = await fetch('/api/bookings', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify({
    movieId: '60d5ecb54b24a0001f5e4e5a',
    theater: 'PVR Cinemas',
    showtime: { time: '19:00', date: '2024-01-15' },
    seats: [
      { seatId: 'A1', price: 250 },
      { seatId: 'A2', price: 250 }
    ]
  })
});
```

## 🔧 Configuration

### Database Configuration
The application uses MongoDB with the following collections:
- `users` - User accounts and profiles
- `movies` - Movie information and showtimes
- `bookings` - Booking records
- `theaters` - Theater and screen information
- `payments` - Payment transactions

### Payment Gateway Setup
1. **Stripe Integration**
   - Get API keys from Stripe Dashboard
   - Add keys to `.env` file
   - Configure webhook endpoints

2. **Alternative Payment Methods**
   - Razorpay: Add key ID and secret
   - PayTM: Configure merchant ID and key

## 🚀 Deployment

### Production Deployment

1. **Environment Setup**
   ```bash
   NODE_ENV=production
   PORT=80
   MONGODB_URI=mongodb://your-production-db
   ```

2. **Build and Start**
   ```bash
   npm install --production
   npm start
   ```

3. **Using PM2 (Recommended)**
   ```bash
   npm install -g pm2
   pm2 start server/app.js --name "movie-booking"
   pm2 startup
   pm2 save
   ```

### Docker Deployment
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 🔐 Security Features

- **Authentication**: JWT-based secure authentication
- **Password Security**: bcrypt hashing with salt rounds
- **Rate Limiting**: Prevents brute force attacks
- **Input Validation**: Comprehensive data validation
- **CORS Protection**: Configured cross-origin policies
- **Security Headers**: Helmet.js for security headers

## 🧪 Testing

### Running Tests
```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Coverage report
npm run test:coverage
```

### Test Environment Setup
```bash
cp .env.example .env.test
# Update test database URI
MONGODB_URI=mongodb://localhost:27017/movie_booking_test
```

## 📊 Monitoring & Analytics

### Logging
- Application logs: `logs/app.log`
- Error logs: `logs/error.log`
- Access logs: Combined format

### Health Checks
- Endpoint: `GET /health`
- Database connectivity check
- Service status monitoring

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow ESLint configuration
- Write comprehensive tests
- Update documentation
- Use conventional commit messages

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👥 Support

For support and questions:
- Email: support@moviebooking.com
- Documentation: See API docs
- Issues: GitHub Issues tab

## 🚧 Roadmap

### Upcoming Features
- [ ] Mobile app development
- [ ] Advanced analytics dashboard
- [ ] Social media integration
- [ ] Loyalty program
- [ ] Multi-language support
- [ ] Push notifications
- [ ] Advanced seat selection
- [ ] Group booking features

### Version History
- **v1.0.0** - Initial release with core features
- **v1.1.0** - Payment integration and booking system
- **v1.2.0** - Admin dashboard and analytics
- **v2.0.0** - Mobile responsiveness and PWA features

---

**Built with ❤️ by Vikram Kumar**

*A modern, scalable movie booking system designed for the digital age.*
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

6. Open your browser and visit `http://localhost:3000`

## Project Structure

```
Movie_Booking_System/
├── public/                 # Static files
│   ├── css/               # Stylesheets
│   ├── js/                # Client-side JavaScript
│   ├── images/            # Images and assets
│   └── index.html         # Main HTML file
├── server/                # Backend code
│   ├── models/            # Database models
│   ├── routes/            # API routes
│   ├── middleware/        # Custom middleware
│   ├── config/            # Configuration files
│   └── app.js             # Main server file
├── .env                   # Environment variables
├── .gitignore            # Git ignore file
├── package.json          # Node.js dependencies
└── README.md             # Project documentation
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user

### Movies
- `GET /api/movies` - Get all movies
- `GET /api/movies/:id` - Get movie by ID
- `POST /api/movies` - Add new movie (Admin)
- `PUT /api/movies/:id` - Update movie (Admin)
- `DELETE /api/movies/:id` - Delete movie (Admin)

### Bookings
- `GET /api/bookings` - Get user bookings
- `POST /api/bookings` - Create new booking
- `GET /api/bookings/:id` - Get booking by ID
- `DELETE /api/bookings/:id` - Cancel booking

### Theaters
- `GET /api/theaters` - Get all theaters
- `GET /api/theaters/:id/seats` - Get seat layout for theater

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Author

**Vikram Kumar**
- GitHub: [@vikramkumar311](https://github.com/vikramkumar311)

## Acknowledgments

- Thanks to all contributors who helped build this project
- Inspired by modern cinema booking systems
- Built with love for movie enthusiasts
