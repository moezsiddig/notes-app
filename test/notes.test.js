// Automated end-to-end tests for the Notes App.
// Run them with:  npm test
//
// They start the app on a free port, talk to it over HTTP like a browser
// (with cookies), and check the pages, redirects and messages.
//
// Database:
// - On GitHub Actions, TEST_MONGO_URI points to a MongoDB container (see .github/workflows/ci.yml)
// - On your computer, a temporary in-memory MongoDB is started and deleted afterwards
// The real database in .env is never used.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let app, server, base, memoryServer, mongoose;

before(async () => {
    let uri = process.env.TEST_MONGO_URI;
    if (!uri) {
        const { MongoMemoryServer } = require('mongodb-memory-server-core');
        memoryServer = await MongoMemoryServer.create();
        uri = memoryServer.getUri('notes-test');
    }
    // Safety: never run the tests against a cloud (Atlas) database
    assert.ok(!uri.includes('mongodb.net'), 'Refusing to run tests on an Atlas database');

    // Set these BEFORE loading the app, so dotenv (.env) cannot override them
    process.env.MONGO_URI = uri;
    process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret';

    mongoose = require('mongoose');
    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();   // start from an empty database

    app = require('../index');
    server = app.listen(0);                      // 0 = any free port
    base = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
    if (server) server.close();
    if (mongoose) await mongoose.disconnect();
    if (memoryServer) await memoryServer.stop();
});

// A tiny "browser": remembers the session cookie and can follow one redirect
function browser() {
    let cookie = '';
    async function request(method, path, form) {
        const options = { method, redirect: 'manual', headers: {} };
        if (cookie) options.headers.cookie = cookie;
        if (form) {
            options.body = new URLSearchParams(form).toString();
            options.headers['content-type'] = 'application/x-www-form-urlencoded';
        }
        const res = await fetch(base + path, options);
        const setCookie = res.headers.get('set-cookie');
        if (setCookie) cookie = setCookie.split(';')[0];
        return { status: res.status, location: res.headers.get('location'), html: await res.text() };
    }
    async function go(method, path, form) {
        const first = await request(method, path, form);
        if (first.status >= 300 && first.status < 400) {
            return { first, page: await request('GET', first.location) };
        }
        return { first, page: first };
    }
    return { request, go };
}

// Helpers to read parts of a page
const nav = (html) => (html.match(/<nav class="navigation">([\s\S]*?)<\/nav>/) || ['', ''])[1];
const flash = (html) => {
    const m = html.match(/class="flash flash-(\w+)"[^>]*>\s*([\s\S]*?)\s*<\/div>/);
    return m ? { type: m[1], text: m[2].replace(/&#34;/g, '"').trim() } : null;
};
const noteId = (html) => (html.match(/\/notes\/([a-f0-9]{24})\/edit/) || [])[1];

// Logged-in users (created in the first tests, reused by later ones)
const alice = browser();
const bob = browser();

test('visitors see Login and Register in the navigation', async () => {
    const { page } = await alice.go('GET', '/login');
    assert.match(nav(page.html), /Login/);
    assert.match(nav(page.html), /Register/);
    assert.doesNotMatch(nav(page.html), /Logout/);
});

test('register, then log in', async () => {
    let r = await alice.go('POST', '/register', { username: 'alice', password: 'secret123' });
    assert.equal(r.first.location, '/login');
    assert.equal(flash(r.page.html).text, 'Your account was created. Please log in.');

    r = await alice.go('POST', '/login', { username: 'alice', password: 'secret123' });
    assert.equal(r.first.location, '/notes');
    assert.match(nav(r.page.html), /Hi, alice/);
    assert.match(nav(r.page.html), /Logout/);
});

test('a logged-in user who opens /login is sent to their notes', async () => {
    const r = await alice.request('GET', '/login');
    assert.equal(r.status, 302);
    assert.equal(r.location, '/notes');
});

test('create a note, and refuse an empty title while keeping what was typed', async () => {
    let r = await alice.go('POST', '/notes', { title: 'First note', content: 'Hello world' });
    assert.deepEqual(flash(r.page.html), { type: 'success', text: 'Your note "First note" was saved.' });

    r = await alice.go('POST', '/notes', { title: '   ', content: 'Only content' });
    assert.equal(r.first.status, 400);
    assert.match(r.page.html, /Both the title and the content are required/);
    assert.match(r.page.html, /Only content/);
});

test('update a note with PUT', async () => {
    const id = noteId((await alice.request('GET', '/notes')).html);
    const edit = await alice.request('GET', '/notes/' + id + '/edit');
    assert.match(edit.html, new RegExp('action="/notes/' + id + '\\?_method=PUT"'));

    const r = await alice.go('POST', '/notes/' + id + '?_method=PUT', { title: 'Updated title', content: 'New content' });
    assert.deepEqual(flash(r.page.html), { type: 'success', text: 'Your note "Updated title" was updated.' });
    assert.match(r.page.html, /Updated title/);
});

test('clear errors when an update fails', async () => {
    const id = noteId((await alice.request('GET', '/notes')).html);

    let r = await alice.go('POST', '/notes/' + id + '?_method=PUT', { title: 'Kept title', content: '' });
    assert.equal(r.first.status, 400);
    assert.match(r.page.html, /Your changes were not saved/);
    assert.match(r.page.html, /value="Kept title"/);

    r = await alice.go('POST', '/notes/not-a-real-id?_method=PUT', { title: 'x', content: 'y' });
    assert.equal(flash(r.page.html).text, 'The note could not be updated: the link is not valid.');

    r = await alice.go('POST', '/notes/0123456789abcdef01234567?_method=PUT', { title: 'x', content: 'y' });
    assert.equal(flash(r.page.html).text, 'The note could not be updated: it no longer exists or it is not yours.');
});

test("another user cannot change or delete alice's note", async () => {
    const id = noteId((await alice.request('GET', '/notes')).html);
    await bob.go('POST', '/register', { username: 'bob', password: 'secret123' });
    await bob.go('POST', '/login', { username: 'bob', password: 'secret123' });

    let r = await bob.go('POST', '/notes/' + id + '?_method=PUT', { title: 'Hacked', content: 'by bob' });
    assert.match(flash(r.page.html).text, /not yours/);

    r = await bob.go('POST', '/notes/' + id + '?_method=DELETE');
    assert.match(flash(r.page.html).text, /not yours/);

    assert.match((await alice.request('GET', '/notes')).html, /Updated title/);
});

test('delete a note with DELETE, then get a clear error the second time', async () => {
    const list = (await alice.request('GET', '/notes')).html;
    const id = noteId(list);
    assert.ok(list.includes('action="/notes/' + id + '?_method=DELETE"'));

    let r = await alice.go('POST', '/notes/' + id + '?_method=DELETE');
    assert.deepEqual(flash(r.page.html), { type: 'success', text: 'Your note "Updated title" was deleted.' });

    r = await alice.go('POST', '/notes/' + id + '?_method=DELETE');
    assert.equal(flash(r.page.html).text, 'The note could not be deleted: it no longer exists or it is not yours.');
});

test('the old POST routes for update and delete no longer exist', async () => {
    assert.equal((await alice.request('POST', '/notes/0123456789abcdef01234567/delete')).status, 404);
    assert.equal((await alice.request('POST', '/notes/0123456789abcdef01234567')).status, 404);
});

test('a message is shown only once', async () => {
    await alice.go('POST', '/notes', { title: 'Once', content: 'Message test' });
    const reload = await alice.request('GET', '/notes');
    assert.equal(flash(reload.html), null);
});

test('log out, then the notes page asks to log in', async () => {
    let r = await alice.go('GET', '/logout');
    assert.equal(flash(r.page.html).text, 'You have logged out.');
    assert.match(nav(r.page.html), /Register/);

    r = await alice.go('GET', '/notes');
    assert.equal(r.first.location, '/login');
    assert.equal(flash(r.page.html).text, 'Please log in to see your notes.');
});

test('the home page sends visitors to login without an error message', async () => {
    const visitor = browser();
    const r = await visitor.go('GET', '/');
    assert.equal(r.first.location, '/login');
    assert.equal(flash(r.page.html), null);
});
