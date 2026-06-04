import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { profileUpdateSchema } from '@/lib/validations';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { z } from 'zod';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const user = await User.findOne({ email: session.user.email });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Return user profile without password
    return NextResponse.json(
      {
        success: true,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
          phone: user.phone,
          phoneVerified: user.phoneVerified,
          bio: user.bio,
          isVerified: user.isVerified,
          createdAt: user.createdAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json(
      { error: 'An error occurred while fetching profile' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const body = await request.json();

    // Filter out fields that shouldn't be updated via profile update
    const { username, role, ...allowedFields } = body;

    // Validate input (only allowed fields)
    const validatedData = profileUpdateSchema.parse(allowedFields);

    // Find user
    const user = await User.findOne({ email: session.user.email });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Check if email is being changed and if it's already taken
    if (validatedData.email && validatedData.email !== user.email) {
      const existingUser = await User.findOne({ email: validatedData.email });
      if (existingUser) {
        return NextResponse.json(
          { error: 'Email is already in use' },
          { status: 400 }
        );
      }
    }

    // Check if phone is being changed and if it's already taken by another user
    if (validatedData.phone !== undefined && validatedData.phone !== '') {
      // Normalize phone number for comparison
      let normalizedPhone = validatedData.phone.replace(/[\s\-\(\)]/g, '');
      if (!normalizedPhone.startsWith('+')) {
        normalizedPhone = '+' + normalizedPhone;
      }
      
      // Only check for duplicates if phone is actually being changed
      const currentPhone = user.phone ? user.phone.replace(/[\s\-\(\)]/g, '') : '';
      const normalizedCurrentPhone = currentPhone.startsWith('+') ? currentPhone : (currentPhone ? '+' + currentPhone : '');
      
      if (normalizedPhone !== normalizedCurrentPhone) {
        // Check if this phone number is already used by another user
        // Phone numbers should be stored in normalized format (with +), but check both formats
        const existingPhoneUser = await User.findOne({ 
          $or: [
            { phone: normalizedPhone },
            { phone: normalizedPhone.replace(/^\+/, '') } // Check without + too (in case of old data)
          ],
          _id: { $ne: user._id } // Exclude current user
        });
        
        if (existingPhoneUser) {
          return NextResponse.json(
            { 
              error: 'This phone number is already registered with another account',
              details: 'Each phone number can only be associated with one account. Please use a different phone number.'
            },
            { status: 400 }
          );
        }
      }
    }

    // Validate existing username before saving (if it's invalid, fix it)
    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    if (!user.username || user.username.length < 3 || !usernameRegex.test(user.username)) {
      // Generate a valid username from email if username is invalid
      const emailPrefix = (user.email?.split('@')[0] || 'user').replace(/[^a-zA-Z0-9_]/g, '').substring(0, 20);
      let newUsername = `${emailPrefix}${Math.random().toString(36).substring(2, 6)}`.toLowerCase();
      
      // Ensure username is at least 3 characters
      if (newUsername.length < 3) {
        newUsername = `user${Math.random().toString(36).substring(2, 6)}`.toLowerCase();
      }
      
      // Ensure it matches the pattern (should already match, but double-check)
      newUsername = newUsername.replace(/[^a-zA-Z0-9_]/g, '');
      if (newUsername.length < 3) {
        newUsername = `user${Math.random().toString(36).substring(2, 6)}`.toLowerCase();
      }
      
      // Check for uniqueness
      let isUnique = false;
      let attempts = 0;
      while (!isUnique && attempts < 10) {
        const existing = await User.findOne({ username: newUsername });
        if (!existing || existing._id.toString() === user._id.toString()) {
          isUnique = true;
        } else {
          newUsername = `${emailPrefix}${Math.random().toString(36).substring(2, 8)}`.toLowerCase().replace(/[^a-zA-Z0-9_]/g, '');
          if (newUsername.length < 3) {
            newUsername = `user${Math.random().toString(36).substring(2, 6)}`.toLowerCase();
          }
          attempts++;
        }
      }
      
      user.username = newUsername.substring(0, 30);
    }

    // Ensure role is valid (should only be 'user' or 'admin')
    if (user.role && !['user', 'admin'].includes(user.role)) {
      user.role = 'user';
    }

    // Update user profile (only allowed fields)
    if (validatedData.name !== undefined) {
      user.name = validatedData.name || '';
    }
    if (validatedData.email !== undefined) {
      user.email = validatedData.email || '';
    }
    if (validatedData.phone !== undefined) {
      // Normalize phone number before saving (to match format from verification)
      let phoneToSave = validatedData.phone || '';
      if (phoneToSave && phoneToSave !== '') {
        // Normalize: remove spaces, dashes, parentheses
        phoneToSave = phoneToSave.replace(/[\s\-\(\)]/g, '');
        // Ensure it starts with +
        if (!phoneToSave.startsWith('+')) {
          phoneToSave = '+' + phoneToSave;
        }
      }
      
      // If phone number is being changed, mark as unverified
      if (phoneToSave !== user.phone) {
        user.phoneVerified = false;
      }
      user.phone = phoneToSave;
    }
    if (validatedData.bio !== undefined) {
      user.bio = validatedData.bio || '';
    }
    if (validatedData.image !== undefined) {
      user.image = validatedData.image || '';
    }

    await user.save();

    return NextResponse.json(
      {
        success: true,
        message: 'Profile updated successfully',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
          phone: user.phone,
          bio: user.bio,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Update profile error:', error);

    // Handle validation errors
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: 'Validation error',
          details: error.errors.map((err) => ({
            field: err.path.join('.'),
            message: err.message,
          })),
        },
        { status: 400 }
      );
    }

    // Handle MongoDB errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map((err: any) => ({
        field: err.path,
        message: err.message,
      }));
      return NextResponse.json(
        {
          error: 'Validation error',
          details: validationErrors,
        },
        { status: 400 }
      );
    }

    // Handle duplicate key errors
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return NextResponse.json(
        {
          error: `${field} is already in use`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'An error occurred while updating profile' },
      { status: 500 }
    );
  }
}

