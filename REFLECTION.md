# Reflection

## Overview

This midterm project was a challenging but valuable experience. I built a
note-taking app using Node.js, Express, MongoDB, and EJS. The most important
lesson I learned is that starting with authentication first was the right
decision, as Carlos (our instructor) recommended.

## What I Learned

**1. Authentication is the hardest part**

At first, I thought the CRUD operations (Create, Read, Update, Delete) would
be the hardest. But authentication was the real challenge. Understanding
Passport.js, serializeUser, deserializeUser, and how sessions work took me a
lot of time. I had to read the official Passport documentation more than once.

**2. Small mistakes cause big problems**

I made many small mistakes that took me a long time to fix. For example:
- I typed `reguire` instead of `require`
- I named a folder `view` instead of `views`
- I wrote `name=" username"` (with an extra space) in an HTML form

These small mistakes taught me to check every character carefully, and to
use the browser's Developer Tools for debugging.

**3. Filtering by user is critical**

The requirement "each user should only see their own notes" was very important.
I learned to always filter by `user: req.user._id` in every database query.
This is a simple line, but it is essential for security.

**4. The importance of reading error messages carefully**

At the beginning, when I saw a long error message in the terminal, I would
get worried. But by the end, I learned to read the error carefully. Usually,
the error tells you exactly what the problem is, and in which file and line.

**5. EJS partials keep the views clean**

I used EJS partials for the parts that repeat on every page. `views/partials/header.ejs`
holds the page head and the navigation bar, and `views/partials/footer.ejs` holds the
footer. Every page includes them with `<%- include('partials/header') %>` (or
`'../partials/header'` from the `notes` folder). Because the navigation lives in one
file, I only had to change that one file to make it show different links when a user
is logged in or logged out. Later I added a third partial, `views/partials/flash.ejs`,
for the success and error messages.

## Challenges

**Challenge 1: Passport Configuration**

The `passportConfig.js` file was confusing at first. I did not understand why
we needed both `serializeUser` and `deserializeUser`. After reading the
documentation and asking questions, I understood that:
- `serializeUser` saves only the user ID in the session
- `deserializeUser` gets the full user object back in each request

**Challenge 2: Route Organization**

At first, I put all my routes in `index.js`. But as the project grew, the
file became messy. I learned to separate routes into `routes/auth.js` and
`routes/notes.js`. This made the code much cleaner.

**Challenge 3: Form Field Names**

I learned the hard way that Passport expects specific field names
(`username` and `password`). When I wrote a space in `name=" username"`,
the form was submitting an empty value, and I did not understand why
Passport was failing. It took me a long time to find this mistake.

## What I Would Do Differently

If I started over, I would:

1. **Start with authentication first** — which is what I did, but I would
   tell other students to do the same. Adding authentication to a finished
   app is much harder.

2. **Test each feature before moving on** — sometimes I wrote multiple
   features and then tested them all at once, which made debugging harder.

3. **Plan the partials from the start** — I did use EJS partials (header and
   footer), and they saved me from repeating HTML on every page. Next time I
   would plan them from the beginning, for example a partial for messages,
   instead of adding them as the project grows.

4. **Commit to Git more often** — I should have made small commits after
   each working feature, instead of one big commit at the end.

## Improvements After Instructor Feedback

After my instructor's review, I improved the app in four ways:

1. **PUT and DELETE methods** — updating a note now uses `PUT /notes/:id` and
   deleting uses `DELETE /notes/:id`, which match what each operation does.
   HTML forms can only send GET or POST, so I used the `method-override`
   package: the form posts to `/notes/:id?_method=PUT` (or `DELETE`) and
   Express handles it as the right method.
2. **Clear error messages** — if an update or delete fails, the user now sees
   why: the note no longer exists or is not theirs, the link is not valid,
   a field is empty, or there was a server problem. When an update fails, the
   form keeps what the user typed. Successful actions show a short confirmation.
3. **Navigation based on login** — the navigation bar shows "Login" and
   "Register" to visitors, and "My Notes", "Add Note" and "Logout" (with a
   greeting) to logged-in users. Logged-in users who open the login or
   register page are sent to their notes.
4. **This reflection** — I corrected it to describe the EJS partials I used.

## Tools I Used

- **Class recordings and transcripts** — to review what Carlos explained
  in class
- **Official documentation** for Passport, Express, and Mongoose
- **AI tools** — for clarifying concepts and finding typos in the code
- **Postman** — for sending test requests directly to the `/notes` and
  `/register` endpoints while building them, before the front-end forms
  were ready, learned from the instructor's example

## Conclusion

This project taught me that building a full-stack application is not just
about writing code. It is about understanding how different parts work
together: routes, controllers, models, views, sessions, and databases.
I feel much more confident now about Node.js and Express than I was at the
beginning of this unit.
