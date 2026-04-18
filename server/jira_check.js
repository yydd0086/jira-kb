// Check if there's any way to get the full content
// Try the Railway deployment or backup
const Database = require('better-sqlite3');
const db = new Database('./data/jira-kb.db');
const page = db.prepare('SELECT * FROM pages WHERE id = ?').get('776cd551-e6a2-4d67-b303-9c67ddce12e7');
const c = page.content;
console.log('Content length:', c.length, 'chars');
// Try to see if there's a newer version in page_versions
const versions = db.prepare('SELECT * FROM page_versions WHERE page_id = ? ORDER BY created_at DESC').all('776cd551-e6a2-4d67-b303-9c67ddce12e7');
console.log('Versions:', versions.length);
versions.forEach((v, i) => {
  console.log('Version', i, '- content len:', v.content ? v.content.length : 'null', v.created_at);
  if (v.content) {
    try { JSON.parse(v.content); console.log('  Valid JSON!'); } catch(e) { console.log('  Invalid:', e.message.slice(0,60)); }
  }
});
// Check the page_versions table structure
const vSchema = db.prepare("PRAGMA table_info(page_versions)").all();
console.log('page_versions columns:', vSchema.map(c=>c.name));
