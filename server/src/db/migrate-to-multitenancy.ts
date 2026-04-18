/**
 * Migration: Add multi-tenancy support (current_space_id on users)
 * Run this once: npx ts-node src/db/migrate-to-multitenancy.ts
 */
import { getOne, run } from './database.js';

console.log('🔄 Running multi-tenancy migration...');

// Add current_space_id column if it doesn't exist
try {
  const result = getOne("SELECT current_space_id FROM users LIMIT 1");
  console.log('  current_space_id column already exists');
} catch {
  console.log('  Adding current_space_id column to users table...');
  run('ALTER TABLE users ADD COLUMN current_space_id TEXT');
  console.log('  ✅ Column added');
}

// For users who are members of exactly one space, set that as their current_space
const usersWithOneSpace = getOne(`
  SELECT user_id, space_id FROM space_members
  GROUP BY user_id HAVING COUNT(*) = 1
`) as any;

if (usersWithOneSpace) {
  // Migrate single-space users
  const allSingleSpaceUsers = getOne(`
    SELECT user_id, space_id FROM space_members
    GROUP BY user_id HAVING COUNT(*) = 1
  `, []) as any[];
  
  if (Array.isArray(allSingleSpaceUsers) && allSingleSpaceUsers.length > 0) {
    for (const row of allSingleSpaceUsers) {
      run('UPDATE users SET current_space_id = ? WHERE id = ?', [row.space_id, row.user_id]);
    }
    console.log(`  ✅ Set current_space_id for ${allSingleSpaceUsers.length} single-space users`);
  }
} else {
  // Get unique user-space pairs
  try {
    const singleSpaceUsers = getOne(`
      SELECT user_id, space_id FROM space_members
      GROUP BY user_id HAVING COUNT(*) = 1
    `, []) as any[];
    
    if (Array.isArray(singleSpaceUsers) && singleSpaceUsers.length > 0) {
      for (const row of singleSpaceUsers) {
        run('UPDATE users SET current_space_id = ? WHERE id = ?', [row.space_id, row.user_id]);
      }
      console.log(`  ✅ Set current_space_id for ${singleSpaceUsers.length} single-space users`);
    }
  } catch {
    // No single-space users, that's fine
  }
}

console.log('✅ Migration complete!');
