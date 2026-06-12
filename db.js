const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'blog.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    content TEXT NOT NULL,
    summary TEXT DEFAULT '',
    tags TEXT DEFAULT '',
    published INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tech_stack TEXT DEFAULT '',
    url TEXT DEFAULT '',
    github_url TEXT DEFAULT '',
    sort_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
if (!adminExists) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)').run('admin', hash, '管理员');
}

const postCount = db.prepare('SELECT COUNT(*) as c FROM posts').get();
if (postCount.c === 0) {
  db.prepare('INSERT INTO posts (title, slug, content, summary, tags, published) VALUES (?, ?, ?, ?, ?, 1)').run(
    '我的第一篇博客',
    'my-first-post',
    '欢迎来到我的个人博客！这里我会分享我的技术学习经历和项目心得。\n\n## 关于我\n\n我是电子信息科学与技术专业的一名学生，目前正在学习 Web 开发、嵌入式系统等相关技术。\n\n## 这个博客\n\n这个博客会记录我的学习历程，包括：\n\n- 技术学习笔记\n- 项目开发心得\n- 面试准备经验\n- 实习求职记录',
    '这是我的第一篇博客，欢迎来到我的个人网站！',
    '个人,学习'
  );

  db.prepare('INSERT INTO projects (title, description, tech_stack, url, github_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)').run(
    '个人博客网站',
    '基于 Node.js + Express 构建的个人博客系统，支持 Markdown 文章发布、项目展示、后台管理等功能。',
    'Node.js, Express, SQLite, EJS, CSS',
    '',
    '',
    1
  );
}

module.exports = db;
