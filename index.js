require('dotenv').config();
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const methodOverride = require('method-override');
const connectDB = require('./config/connectionDB');

const app = express();

// Parse form data from POST requests
app.use(express.urlencoded({ extended: true }));

// HTML forms can only send GET or POST. method-override lets a form "post"
// to an address like /notes/123?_method=PUT and Express treats it as PUT,
// so update and delete use the right HTTP methods (PUT and DELETE).
app.use(methodOverride('_method'));

// Configure session for Passport
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Connect passport config
require('./passportConfig');

// Values that every page (view) can use:
// - currentUser: the logged-in user, or null, so the navigation can change
// - flash: a one-time message (success or error) saved before a redirect;
//   it is shown on the next page, then removed so it appears only once
app.use((req, res, next) => {
    res.locals.currentUser = req.user || null;
    res.locals.flash = req.session.flash || null;
    delete req.session.flash;
    next();
});

// Serve static files (CSS, images) from /public
app.use(express.static('public'));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', './views');

// Routes
const authRoutes = require('./routes/auth');
app.use('/', authRoutes);
const noteRoutes = require('./routes/notes');
app.use('/', noteRoutes);

// Home page: signed-in users go to their notes, visitors go straight to login
// (no "Please log in" message, since they didn't try to open a protected page).
app.get('/', (req, res) => {
    if (req.isAuthenticated()) {
        return res.redirect('/notes');
    }
    res.redirect('/login');
});

// Export the app so the automated tests can load it without starting the server
module.exports = app;

// Connect to the database and start the server only when this file is run
// directly (npm start / node index.js), not when a test file loads it
if (require.main === module) {
    connectDB();
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`server running on port: ${PORT}`);
    });
}

