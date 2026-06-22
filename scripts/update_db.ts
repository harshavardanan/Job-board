import { Client } from 'pg';

async function run() {
  // Replace the @ in the password with %40
  const connectionString = (process.env.DATABASE_URL || "").replace("HarshBubby@2209", "HarshBubby%402209");
  
  const client = new Client({
    connectionString,
  });
  
  await client.connect();
  console.log('Connected to DB');

  try {
    await client.query(`
      ALTER TABLE profile ADD COLUMN IF NOT EXISTS date_posted text not null default 'any';
      ALTER TABLE profile ADD COLUMN IF NOT EXISTS seniority text not null default 'any';
      ALTER TABLE profile DROP COLUMN IF EXISTS experience_level;
      ALTER TABLE profile DROP COLUMN IF EXISTS job_type;
      ALTER TABLE profile DROP COLUMN IF EXISTS work_mode;
    `);
    console.log('Schema updated successfully.');

    // Update the profile to set default region to UK
    await client.query(`
      UPDATE profile SET preferred_regions = ARRAY['UK'] WHERE id = 1;
    `);
    console.log('Profile region set to UK.');

    // Force Supabase API to reload schema cache
    await client.query(`NOTIFY pgrst, 'reload schema'`);
    console.log('Supabase API schema cache reloaded.');

  } catch (err) {
    console.error('Error updating DB:', err);
  } finally {
    await client.end();
  }
}

run();
