const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { marked } = require('marked');
const db = require('./db');
const expressLayouts = require('express-ejs-layouts');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('layout', 'layout');
app.use(expressLayouts);
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
  secret: 'blog-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false
}));

function requireAuth(req, res, next) {
  if (!req.session.user) return res.redirect('/admin/login');
  next();
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function renderMarkdown(text) {
  return marked(text, { breaks: true });
}

// ── Public Routes ──

app.get('/', (req, res) => {
  const posts = db.prepare('SELECT id, title, slug, summary, tags, created_at FROM posts WHERE published = 1 ORDER BY created_at DESC LIMIT 3').all();
  const projects = db.prepare('SELECT * FROM projects ORDER BY sort_order ASC').all();
  res.render('index', { posts, projects, formatDate, user: req.session.user });
});

app.get('/blog', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const perPage = 6;
  const total = db.prepare('SELECT COUNT(*) as c FROM posts WHERE published = 1').get().c;
  const posts = db.prepare('SELECT id, title, slug, summary, tags, created_at FROM posts WHERE published = 1 ORDER BY created_at DESC LIMIT ? OFFSET ?').all(perPage, (page-1)*perPage);
  const totalPages = Math.ceil(total / perPage);
  res.render('blog', { posts, page, totalPages, formatDate, user: req.session.user });
});

app.get('/blog/:slug', (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!post) return res.status(404).render('404', { user: req.session.user });
  post.htmlContent = renderMarkdown(post.content);
  res.render('post', { post, formatDate, user: req.session.user });
});

app.get('/projects', (req, res) => {
  const projects = db.prepare('SELECT * FROM projects ORDER BY sort_order ASC').all();
  res.render('projects', { projects, user: req.session.user });
});

app.get('/contact', (req, res) => {
  res.render('contact', { success: null, user: req.session.user });
});

app.post('/contact', (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message) {
    return res.render('contact', { success: false, user: req.session.user });
  }
  db.prepare('INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)').run(name, email, message);
  res.render('contact', { success: true, user: req.session.user });
});

// ── Admin Routes ──

app.get('/admin/login', (req, res) => {
  if (req.session.user) return res.redirect('/admin');
  res.render('admin/login', { layout: false, error: null });
});

app.post('/admin/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.render('admin/login', { layout: false, error: '用户名或密码错误' });
  }
  req.session.user = { id: user.id, username: user.username, displayName: user.display_name };
  res.redirect('/admin');
});

app.get('/admin/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin/login');
});

app.get('/admin', requireAuth, (req, res) => {
  const postCount = db.prepare('SELECT COUNT(*) as c FROM posts').get().c;
  const draftCount = db.prepare('SELECT COUNT(*) as c FROM posts WHERE published = 0').get().c;
  const msgCount = db.prepare('SELECT COUNT(*) as c FROM contact_messages').get().c;
  const recentPosts = db.prepare('SELECT id, title, created_at, published FROM posts ORDER BY created_at DESC LIMIT 5').all();
  res.render('admin/dashboard', { layout: false, postCount, draftCount, msgCount, recentPosts, formatDate, user: req.session.user });
});

app.get('/admin/posts', requireAuth, (req, res) => {
  const posts = db.prepare('SELECT * FROM posts ORDER BY created_at DESC').all();
  res.render('admin/posts', { layout: false, posts, formatDate, user: req.session.user });
});

app.get('/admin/posts/new', requireAuth, (req, res) => {
  res.render('admin/edit-post', { layout: false, post: null, user: req.session.user });
});

app.get('/admin/posts/edit/:id', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.redirect('/admin/posts');
  res.render('admin/edit-post', { layout: false, post, user: req.session.user });
});

app.post('/admin/posts/save', requireAuth, (req, res) => {
  const { id, title, slug, content, summary, tags, published } = req.body;
  const publishedInt = published ? 1 : 0;
  const finalSlug = slug || title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '');
  
  if (id) {
    db.prepare('UPDATE posts SET title = ?, slug = ?, content = ?, summary = ?, tags = ?, published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(title, finalSlug, content, summary || '', tags || '', publishedInt, id);
  } else {
    db.prepare('INSERT INTO posts (title, slug, content, summary, tags, published) VALUES (?, ?, ?, ?, ?, ?)')
      .run(title, finalSlug, content, summary || '', tags || '', publishedInt);
  }
  res.redirect('/admin/posts');
});

app.post('/admin/posts/delete/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM posts WHERE id = ?').run(req.params.id);
  res.redirect('/admin/posts');
});

// ── Admin Projects ──

app.get('/admin/projects', requireAuth, (req, res) => {
  const projects = db.prepare('SELECT * FROM projects ORDER BY sort_order ASC').all();
  res.render('admin/projects', { layout: false, projects, user: req.session.user });
});

app.post('/admin/projects/save', requireAuth, (req, res) => {
  const { id, title, description, tech_stack, url, github_url, sort_order } = req.body;
  if (id) {
    db.prepare('UPDATE projects SET title = ?, description = ?, tech_stack = ?, url = ?, github_url = ?, sort_order = ? WHERE id = ?')
      .run(title, description, tech_stack || '', url || '', github_url || '', parseInt(sort_order) || 0, id);
  } else {
    db.prepare('INSERT INTO projects (title, description, tech_stack, url, github_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
      .run(title, description, tech_stack || '', url || '', github_url || '', parseInt(sort_order) || 0);
  }
  res.redirect('/admin/projects');
});

app.post('/admin/projects/delete/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.redirect('/admin/projects');
});

// ── Messages ──

app.get('/admin/messages', requireAuth, (req, res) => {
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all();
  res.render('admin/messages', { layout: false, messages, formatDate, user: req.session.user });
});

app.post('/admin/messages/delete/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM contact_messages WHERE id = ?').run(req.params.id);
  res.redirect('/admin/messages');
});

// ── 404 ──

app.use((req, res) => {
  res.status(404).render('404', { user: req.session.user });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

