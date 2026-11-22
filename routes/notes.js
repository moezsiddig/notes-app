const express = require('express');
const router = express.Router();
const Note = require('../models/Note');

// Check if user is logged in
function checkAuth(req, res, next) {
    if (req.isAuthenticated()) {
        return next();
    }
    // Redirect to login if not authenticated
    setFlash(req, 'error', 'Please log in to see your notes.');
    res.redirect('/login');
}

// Save a one-time message to show on the next page (after a redirect).
// index.js moves it into res.locals.flash and removes it, so it shows once.
function setFlash(req, type, message) {
    req.session.flash = { type: type, message: message };
}

// Mongoose throws a "CastError" when the id in the address is not a valid
// MongoDB id (for example /notes/abc/edit). We treat it as "note not found".
function isBadId(err) {
    return err && err.name === 'CastError';
}

// Show all notes
router.get('/notes', checkAuth, async (req, res) => {
    try {
        const notes = await Note.find({ user: req.user._id }).sort({ createdAt: -1 });
        res.render('notes/index', { notes: notes, user: req.user });
    } catch (err) {
        console.log(err);
        res.render('notes/index', {
            notes: [],
            user: req.user,
            error: 'Sorry, your notes could not be loaded right now. Please refresh the page.'
        });
    }
});

// Show new note form
router.get('/notes/new', checkAuth, (req, res) => {
    res.render('notes/new');
});

// Save new note
router.post('/notes', checkAuth, async (req, res) => {
    const title = (req.body.title || '').trim();
    const content = (req.body.content || '').trim();

    if (!title || !content) {
        // Show the form again with what the user typed, so nothing is lost
        return res.status(400).render('notes/new', {
            error: 'Both the title and the content are required.',
            title: title,
            content: content
        });
    }

    try {
        await Note.create({ title: title, content: content, user: req.user._id });
        setFlash(req, 'success', 'Your note "' + title + '" was saved.');
        res.redirect('/notes');
    } catch (err) {
        console.log(err);
        res.status(500).render('notes/new', {
            error: 'Sorry, your note could not be saved because of a server problem. Please try again.',
            title: title,
            content: content
        });
    }
});

// Show edit note form
router.get('/notes/:id/edit', checkAuth, async (req, res) => {
    try {
        // Only find the note if it belongs to the logged-in user
        const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
        if (!note) {
            setFlash(req, 'error', 'That note could not be found. It may have been deleted.');
            return res.redirect('/notes');
        }
        res.render('notes/edit', { note: note });
    } catch (err) {
        console.log(err);
        setFlash(req, 'error', isBadId(err)
            ? 'That note could not be found: the link is not valid.'
            : 'Sorry, the note could not be opened because of a server problem. Please try again.');
        res.redirect('/notes');
    }
});

// Update a note: PUT /notes/:id
// (the edit form posts to /notes/:id?_method=PUT, see views/notes/edit.ejs)
router.put('/notes/:id', checkAuth, async (req, res) => {
    const title = (req.body.title || '').trim();
    const content = (req.body.content || '').trim();
    // What the user typed, to show the form again if something goes wrong
    const typedNote = { _id: req.params.id, title: title, content: content };

    if (!title || !content) {
        return res.status(400).render('notes/edit', {
            note: typedNote,
            error: 'Both the title and the content are required. Your changes were not saved.'
        });
    }

    try {
        const note = await Note.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id },   // only the owner's note
            { title: title, content: content },
            { returnDocument: 'after', runValidators: true }
        );

        // null means no note matched: it was deleted, or it is not this user's
        if (!note) {
            setFlash(req, 'error', 'The note could not be updated: it no longer exists or it is not yours.');
            return res.redirect('/notes');
        }

        setFlash(req, 'success', 'Your note "' + note.title + '" was updated.');
        res.redirect('/notes');
    } catch (err) {
        console.log(err);
        if (isBadId(err)) {
            setFlash(req, 'error', 'The note could not be updated: the link is not valid.');
            return res.redirect('/notes');
        }
        res.status(500).render('notes/edit', {
            note: typedNote,
            error: 'Sorry, your changes could not be saved because of a server problem. Please try again.'
        });
    }
});

// Delete a note: DELETE /notes/:id
// (the delete button posts to /notes/:id?_method=DELETE, see views/notes/index.ejs)
router.delete('/notes/:id', checkAuth, async (req, res) => {
    try {
        const note = await Note.findOneAndDelete({ _id: req.params.id, user: req.user._id });

        if (!note) {
            setFlash(req, 'error', 'The note could not be deleted: it no longer exists or it is not yours.');
            return res.redirect('/notes');
        }

        setFlash(req, 'success', 'Your note "' + note.title + '" was deleted.');
        res.redirect('/notes');
    } catch (err) {
        console.log(err);
        setFlash(req, 'error', isBadId(err)
            ? 'The note could not be deleted: the link is not valid.'
            : 'Sorry, the note could not be deleted because of a server problem. Please try again.');
        res.redirect('/notes');
    }
});

module.exports = router;
