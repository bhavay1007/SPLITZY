const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Connect to MongoDB - Update with your connection string
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://splitzyuser:bhavay1007@cluster0.d69lncp.mongodb.net/project?retryWrites=true&w=majority&appName=Cluster0';

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  username: { type: String, required: true, unique: true, lowercase: true },
  email: { type: String },
  password: { type: String },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  phone: { type: String },
  phoneVerified: { type: Boolean, default: false },
  isVerified: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Hash password before saving
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) {
    return next();
  }
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

async function createAdmin() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    const User = mongoose.models.User || mongoose.model('User', UserSchema);

    // Admin credentials - CHANGE THESE!
    const adminData = {
      name: 'Admin User',
      username: 'admin',
      email: 'admin@splitzy.com',
      password: 'admin123', // Change this password!
      role: 'admin',
      isVerified: true,
    };

    // Check if admin already exists
    const existingAdmin = await User.findOne({ username: adminData.username });
    
    if (existingAdmin) {
      console.log('Admin user already exists!');
      console.log('Username:', existingAdmin.username);
      console.log('To login: http://localhost:3000/admin/login');
      process.exit(0);
    }

    // Create admin user
    const admin = await User.create(adminData);
    console.log('\n✅ Admin user created successfully!\n');
    console.log('Username:', admin.username);
    console.log('Password: admin123');
    console.log('\n⚠️  IMPORTANT: Change the password after first login!\n');
    console.log('To login: http://localhost:3000/admin/login\n');

    process.exit(0);
  } catch (error) {
    console.error('Error creating admin:', error);
    process.exit(1);
  }
}

createAdmin();

