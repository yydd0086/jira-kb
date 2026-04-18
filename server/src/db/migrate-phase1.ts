/**
 * Phase 1 Migration Script
 * Run: npx tsx src/db/migrate-phase1.ts
 */
import { getOne, run, query } from './database.js';
import { phase1Schema, systemTemplates } from './schema-additions.js';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';

async function migrate() {
  console.log('🚀 Starting Phase 1 migration...');

  for (const [table, sql] of Object.entries(phase1Schema)) {
    try {
      console.log(`  Creating table: ${table}`);
      run(sql, []);
      console.log(`  ✅ ${table}`);
    } catch (err: any) {
      if (err.message?.includes('already exists')) {
        console.log(`  ⏭️  ${table} already exists, skipping`);
      } else {
        console.error(`  ❌ ${table}: ${err.message}`);
      }
    }
  }

  // Seed system templates
  console.log('\n📋 Seeding system templates...');
  for (const tpl of systemTemplates) {
    try {
      // Check if already exists
      const existing = getOne('SELECT id FROM page_templates WHERE id = ?', [tpl.id]);
      if (existing) {
        console.log(`  ⏭️  ${tpl.name} already exists`);
        continue;
      }
      // Get a valid user as creator (first admin)
      const admin = getOne("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1");
      const creatorId = admin?.id || 'system';
      run(
        `INSERT INTO page_templates (id, space_id, name, description, icon, content, created_by, is_system, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [tpl.id, null, tpl.name, tpl.description, tpl.icon, tpl.content, creatorId, tpl.is_system]
      );
      console.log(`  ✅ Seeded: ${tpl.name}`);
    } catch (err: any) {
      console.error(`  ❌ ${tpl.name}: ${err.message}`);
    }
  }

  console.log('\n✅ Phase 1 migration complete!');
  console.log('\nNew tables:');
  console.log('  - page_templates');
  console.log('  - page_comments');
  console.log('  - notifications');
  console.log('  - page_views');
  console.log('  - page_stats');
}

migrate().catch(console.error);
