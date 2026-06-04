/**
 * Script to fix the email index on the users collection
 * This makes the email index sparse so it allows multiple null values
 * 
 * Run with: node scripts/fix-email-index.js
 * 
 * Note: Make sure MongoDB is running and MONGODB_URI is set in .env.local
 */

require('dotenv').config({ path: '.env.local' });
const mongoose = require('mongoose');

async function fixEmailIndex() {
  try {
    console.log('Connecting to MongoDB...');
    
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      console.error('Error: MONGODB_URI not found in environment variables');
      process.exit(1);
    }

    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB');

    // Get the collection
    const collection = mongoose.connection.db.collection('users');

    // Drop the existing email index if it exists
    try {
      console.log('Dropping existing email index...');
      await collection.dropIndex('email_1');
      console.log('✅ Dropped existing email index');
    } catch (error) {
      if (error.code === 27 || error.message.includes('index not found')) {
        console.log('ℹ️  No existing email index found (this is okay)');
      } else {
        throw error;
      }
    }

    // Create a new sparse unique index on email
    console.log('Creating new sparse unique index on email...');
    await collection.createIndex(
      { email: 1 },
      { 
        unique: true,
        sparse: true, // This allows multiple null values
        name: 'email_1'
      }
    );
    console.log('✅ Created sparse unique index on email');

    // Verify the index
    const indexes = await collection.indexes();
    const emailIndex = indexes.find(idx => idx.name === 'email_1');
    
    if (emailIndex && emailIndex.sparse) {
      console.log('✅ Verification: Email index is now sparse');
      console.log('   Index details:', {
        name: emailIndex.name,
        unique: emailIndex.unique,
        sparse: emailIndex.sparse,
        key: emailIndex.key,
      });
    } else {
      console.error('❌ Verification failed: Email index is not sparse');
      console.log('   Index details:', emailIndex);
    }

    console.log('\n✅ Email index fix completed successfully!');
    console.log('   You can now register multiple users without email addresses.');
    
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error fixing email index:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
}

fixEmailIndex();

