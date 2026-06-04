const mongoose = require('mongoose');

// Connect to MongoDB - Update with your connection string
// The MONGODB_URI should be set in your environment or .env.local file
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://splitzyuser:bhavay1007@cluster0.d69lncp.mongodb.net/project?retryWrites=true&w=majority&appName=Cluster0';

const PlanSchema = new mongoose.Schema({
  service: { type: String, required: true },
  type: { type: String, required: true },
  originalPrice: { type: Number, required: true },
  groupPrice: { type: Number, required: true },
  maxMembers: { type: Number, required: true },
  currentMembers: { type: Number, required: true, default: 0 },
  timeLeft: { type: String, required: true },
  savings: { type: String, required: true },
  logo: { type: String, required: true },
  color: { type: String, required: true },
  bgColor: { type: String, required: true },
  textColor: { type: String, required: true },
  borderColor: { type: String, required: true },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const Plan = mongoose.models.Plan || mongoose.model('Plan', PlanSchema);

const defaultPlans = [
  {
    service: "Spotify Premium",
    type: "Family Plan",
    originalPrice: 15.99,
    groupPrice: 2.67,
    maxMembers: 6,
    currentMembers: 4,
    timeLeft: "2 days",
    savings: "83%",
    logo: "/icons/spotify.svg",
    color: "from-green-500 to-emerald-500",
    bgColor: "from-green-100 to-emerald-100",
    textColor: "text-green-800",
    borderColor: "border-green-200",
    isActive: true,
  },
  {
    service: "Netflix Premium",
    type: "Family Plan",
    originalPrice: 19.99,
    groupPrice: 5.0,
    maxMembers: 4,
    currentMembers: 2,
    timeLeft: "5 days",
    savings: "75%",
    logo: "/icons/netflix.svg",
    color: "from-red-500 to-red-600",
    bgColor: "from-red-100 to-red-200",
    textColor: "text-red-800",
    borderColor: "border-red-200",
    isActive: true,
  },
  {
    service: "YouTube Premium",
    type: "Family Plan",
    originalPrice: 17.99,
    groupPrice: 3.0,
    maxMembers: 6,
    currentMembers: 5,
    timeLeft: "1 day",
    savings: "83%",
    logo: "/icons/youtube.svg",
    color: "from-red-500 to-red-600",
    bgColor: "from-red-100 to-red-200",
    textColor: "text-red-800",
    borderColor: "border-red-200",
    isActive: true,
  },
  {
    service: "Disney+ Bundle",
    type: "Family Plan",
    originalPrice: 19.99,
    groupPrice: 4.0,
    maxMembers: 5,
    currentMembers: 3,
    timeLeft: "3 days",
    savings: "80%",
    logo: "/icons/disney-plus.svg",
    color: "from-blue-500 to-blue-600",
    bgColor: "from-blue-100 to-blue-200",
    textColor: "text-blue-800",
    borderColor: "border-blue-200",
    isActive: true,
  },
];

async function seedPlans() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Check if plans already exist
    const existingPlans = await Plan.find({});
    
    if (existingPlans.length > 0) {
      console.log(`⚠️  Found ${existingPlans.length} existing plans in database.`);
      console.log('   To seed plans, please delete existing plans first or use the update option.');
      console.log('   Run: node scripts/seed-plans.js --update to update existing plans.');
      process.exit(0);
    }

    // Insert default plans
    const insertedPlans = await Plan.insertMany(defaultPlans);
    console.log(`✅ Successfully seeded ${insertedPlans.length} plans:`);
    insertedPlans.forEach((plan, index) => {
      console.log(`   ${index + 1}. ${plan.service} - ${plan.type}`);
    });

    console.log('\n✅ Seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding plans:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('📦 Database connection closed');
  }
}

// Handle update flag
if (process.argv.includes('--update')) {
  async function updatePlans() {
    try {
      await mongoose.connect(MONGODB_URI);
      console.log('✅ Connected to MongoDB');

      // Delete existing plans and insert new ones
      await Plan.deleteMany({});
      console.log('🗑️  Deleted existing plans');

      const insertedPlans = await Plan.insertMany(defaultPlans);
      console.log(`✅ Successfully updated with ${insertedPlans.length} plans:`);
      insertedPlans.forEach((plan, index) => {
        console.log(`   ${index + 1}. ${plan.service} - ${plan.type}`);
      });

      console.log('\n✅ Update completed successfully!');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error updating plans:', error);
      process.exit(1);
    } finally {
      await mongoose.connection.close();
      console.log('📦 Database connection closed');
    }
  }
  updatePlans();
} else {
  seedPlans();
}

