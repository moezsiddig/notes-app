# Notes App

[![CI](https://github.com/moezsiddig/notes-app/actions/workflows/ci.yml/badge.svg)](https://github.com/moezsiddig/notes-app/actions/workflows/ci.yml)

A simple note-taking app where users can register, login, and manage their own notes.

Built with Node.js, Express, MongoDB, and EJS for my Software Development Bootcamp midterm project.

## Technologies Used

- Node.js
- Express.js
- MongoDB + Mongoose
- EJS (view engine)
- Passport.js (for login)
- bcryptjs (for password hashing)
- method-override (lets HTML forms send PUT and DELETE)

## How to Run

1. Clone the repository:
   ```
   git clone https://github.com/moezsiddig/notes-app.git
   cd notes-app
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. A `.env` file is already included in this repository with the required environment variables:
   ```
   PORT=3000
   MONGO_URI=mongodb://localhost:27017/notes-app
   SESSION_SECRET=any_secret_string_here
   ```

   > **Note:** A working `.env` file is included in this repository as requested by
   > the instructor, to allow direct grading without extra setup. In a real-world
   > project this file would be excluded via `.gitignore`, with only
   > `.env.example` shared publicly.

4. Start the server:
   ```
   node index.js
   ```

5. Open your browser at:
   ```
   http://localhost:3000
   ```

## Project Structure

```
notes-app/
📁 config/
   📄 connectionDB.js
📁 models/
   📄 User.js
   📄 Note.js
📁 public/
   📁 css/
      📄 style.css
📁 routes/
   📄 auth.js
   📄 notes.js
📁 views/
   📁 notes/
      📄 index.ejs
      📄 new.ejs
      📄 edit.ejs
   📁 partials/
      📄 header.ejs
      📄 footer.ejs
      📄 flash.ejs
      📄 login.ejs
      📄 register.ejs
📄 .env
📄 .env.example
📄 .gitignore
📄 index.js
📄 passportConfig.js
📄 package.json
📁 test/
   📄 notes.test.js
📁 .github/workflows/
   📄 ci.yml
📄 README.md
📄 REFLECTION.md
```

## API Endpoints

This app is server-rendered (EJS), so successful requests respond with an HTML
page (`render`) or a `302` redirect rather than JSON. Validation errors are
returned by re-rendering the same form with an `error` message.

After a redirect, a one-time **flash message** (success or error) is shown on the
next page. It is stored in the session (`req.session.flash`), passed to every view
through `res.locals.flash`, displayed by `views/partials/flash.ejs`, and then removed.

HTML forms can only send `GET` and `POST`, so the app uses
[method-override](https://www.npmjs.com/package/method-override): the edit form posts to
`/notes/:id?_method=PUT` and the delete button posts to `/notes/:id?_method=DELETE`.

### Auth Routes

#### `GET /register`
Renders the registration page.

#### `POST /register`
Creates a new user account.

**Request body (form-encoded):**
```json
{ "username": "string (min 3 chars)", "password": "string (min 6 chars)" }
```
**Response (success):** `302` redirect to `/login` with the flash message
`Your account was created. Please log in.`
**Response (error):** re-renders `register` with one of:
`All fields are required` · `Username must be at least 3 characters` ·
`Password must be at least 6 characters` · `Username already exists`

#### `GET /login`
Renders the login page.

#### `POST /login`
Authenticates a user via Passport's local strategy.

**Request body (form-encoded):**
```json
{ "username": "string", "password": "string" }
```
**Response (success):** `302` redirect to `/notes`, session cookie set
**Response (error):** re-renders `login` with an authentication error message

#### `GET /logout`
Ends the session. **Response:** `302` redirect to `/login` with the flash message `You have logged out.`

> `GET /login`, `POST /login`, `GET /register` and `POST /register` are for visitors
> only: a user who is already logged in is redirected to `/notes`.

### Notes Routes
All routes below require an authenticated session (`checkAuth` middleware) and
only ever read or modify notes owned by `req.user`.

#### `GET /notes`
Lists the logged-in user's notes, newest first.
**Response (success):** renders `notes/index` with `{ notes, user }`
**Response (error):** renders `notes/index` with `{ notes: [], error: "Something went wrong" }`

#### `GET /notes/new`
Renders the "create note" form.

#### `POST /notes`
Creates a new note for the logged-in user.

**Request body (form-encoded):**
```json
{ "title": "string", "content": "string" }
```
**Response (success):** `302` redirect to `/notes` with `Your note "…" was saved.`
**Response (error):** `400`, re-renders `notes/new` with
`{ error: "Both the title and the content are required.", title, content }`
(the typed values are kept)

#### `GET /notes/:id/edit`
Renders the edit form for one of the user's own notes.
**Response:** renders `notes/edit` with `{ note }`, or redirects to `/notes` with the error
`That note could not be found. It may have been deleted.` if not found/not owned

#### `PUT /notes/:id`
Updates a note's `title` and `content`. (From the browser: `POST /notes/:id?_method=PUT`.)

**Request body (form-encoded):**
```json
{ "title": "string", "content": "string" }
```
**Response (success):** `302` redirect to `/notes` with `Your note "…" was updated.`
**Response (empty field):** `400`, re-renders `notes/edit` with the typed values and
`Both the title and the content are required. Your changes were not saved.`
**Response (not found / not owned):** `302` to `/notes` with
`The note could not be updated: it no longer exists or it is not yours.`
**Response (invalid id):** `302` to `/notes` with `The note could not be updated: the link is not valid.`
**Response (server error):** `500`, re-renders `notes/edit` with the typed values and a "please try again" message

#### `DELETE /notes/:id`
Deletes a note owned by the logged-in user. (From the browser: `POST /notes/:id?_method=DELETE`.)
**Response (success):** `302` redirect to `/notes` with `Your note "…" was deleted.`
**Response (not found / not owned):** `302` to `/notes` with
`The note could not be deleted: it no longer exists or it is not yours.`
**Response (invalid id or server error):** `302` to `/notes` with a clear error message

### Data Models

**User**
```json
{ "username": "String, required, unique", "password": "String, required (bcrypt hash)" }
```

**Note**
```json
{
  "title": "String, required",
  "content": "String, required",
  "user": "ObjectId, required (ref: User)",
  "createdAt": "Date (auto, via timestamps)",
  "updatedAt": "Date (auto, via timestamps)"
}
```

## Tests and Continuous Integration

The app has automated end-to-end tests in `test/notes.test.js`, written with
Node's built-in test runner. They start the app, act like a browser (register,
log in, create, update with PUT, delete with DELETE, try to change another
user's note) and check the pages, redirects and messages.

```
npm test
```

On your computer the tests use a temporary in-memory MongoDB, so your real
database is never touched.

**GitHub Actions** (`.github/workflows/ci.yml`) runs the same tests on every
push to `master` and on every pull request, on a fresh Ubuntu machine with a
MongoDB Docker container. The badge at the top of this page shows whether the
latest run passed.

## Notes

- All passwords are hashed using bcrypt before saving
- Each user can only see and edit their own notes
- The app uses sessions to keep users logged in
- The navigation changes when you log in or out (`currentUser` in `res.locals`)
- Clear success and error messages after saving, updating or deleting a note
- EJS partials for the header, footer and messages (`views/partials/`)

## Author

ABDEL MOEZ MOHAMMED

Circuit Stream — Software Development Bootcamp

**Live repository:** https://github.com/moezsiddig/notes-app
