import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { registerSchema } from '@/lib/validations';
import { rateLimiter, getRateLimitHeaders, createRateLimitResponse } from '@/lib/rate-limit';
import { z } from 'zod';

export async function POST(request: NextRequest) {
  let body: any = null;
  
  try {
    // Rate limiting
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    if (!rateLimiter(`register:${ip}`)) {
      return createRateLimitResponse();
    }

    // Parse request body
    body = await request.json();

    // Connect to database
    await connectDB();

    // Validate input
    const validatedData = registerSchema.parse(body);

    // Normalize username for comparison
    const normalizedUsername = validatedData.username.toLowerCase().trim();
    
    console.log('Registration data received:', {
      originalBody: {
        name: body.name,
        username: body.username,
        email: body.email || '[NOT PROVIDED]',
        hasPassword: !!body.password,
      },
      validatedData: {
        name: validatedData.name,
        username: validatedData.username,
        email: validatedData.email || '[NOT PROVIDED]',
        hasPassword: !!validatedData.password,
      },
    });

    // Check if username already exists (with normalized comparison)
    const existingUser = await User.findOne({ 
      username: normalizedUsername
    });

    // Debug: Also check all usernames in database for troubleshooting
    const allUsers = await User.find({}, 'username name email').lean();
    const existingUsernames = allUsers.map((u: any) => u.username);
    console.log('All existing usernames in database:', existingUsernames);
    
    if (existingUser) {
      console.log('Username already exists:', {
        existingUserId: existingUser._id,
        existingUsername: existingUser.username,
        existingName: existingUser.name,
        attemptedUsername: normalizedUsername,
      });
      
      return NextResponse.json(
        { 
          error: 'Username is already taken',
          attemptedUsername: normalizedUsername,
          // Only include in development for debugging
          ...(process.env.NODE_ENV === 'development' && {
            existingUsernames: existingUsernames,
          }),
        },
        { status: 400 }
      );
    }

    // Check if email is provided and if it's already taken
    const normalizedEmail = validatedData.email 
      ? validatedData.email.trim().toLowerCase() 
      : null;
    
    if (normalizedEmail && normalizedEmail !== '') {
      const existingEmailUser = await User.findOne({ 
        email: normalizedEmail 
      });
      
      if (existingEmailUser) {
        console.log('Email already exists:', {
          existingUserId: existingEmailUser._id,
          existingEmail: existingEmailUser.email,
          attemptedEmail: normalizedEmail,
        });
        
        return NextResponse.json(
          { error: 'Email is already taken' },
          { status: 400 }
        );
      }
    }

    // Create new user
    // IMPORTANT: Only include email if it's provided and not empty
    // This prevents MongoDB unique index issues with null values
    const userData: any = {
      name: validatedData.name,
      username: normalizedUsername, // Use normalized username
      password: validatedData.password,
      role: validatedData.role || 'user',
      isVerified: false,
    };
    
    // Only set email if it's provided and not empty
    // Make sure email gets saved to database when provided
    if (normalizedEmail && normalizedEmail !== '') {
      userData.email = normalizedEmail;
      console.log('Email will be saved to database:', normalizedEmail);
    } else {
      console.log('No email provided - email will be null in database');
    }
    
    console.log('Creating user with data:', {
      ...userData,
      password: '[REDACTED]',
      email: userData.email || '[NOT SET - will default to null]',
    });
    
    // Create user - email will be saved if provided, otherwise defaults to null
    const user = await User.create(userData);
    
    // Verify email was saved correctly
    const savedUser = await User.findById(user._id).select('email');
    console.log('User created successfully. Email in database:', savedUser?.email || 'null');

    // Remove password from response
    const userResponse = {
      id: user._id,
      name: user.name,
      email: user.email || null, // Explicitly include email, even if null
      role: user.role,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
    };

    return NextResponse.json(
      {
        success: true,
        message: 'User registered successfully',
        user: userResponse,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Registration error:', error);
    console.error('Error details:', {
      code: error.code,
      keyPattern: error.keyPattern,
      keyValue: error.keyValue,
      message: error.message,
    });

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

    // Handle duplicate key error
    if (error.code === 11000) {
      // Check keyValue first to see what value was duplicated
      // This is more reliable than keyPattern for determining the actual duplicate
      const keyValue = error.keyValue || {};
      const keyPattern = error.keyPattern || {};
      
      // Log for debugging
      console.log('Duplicate key detected:', {
        keyPattern,
        keyValue,
        message: error.message,
      });
      
      // Check if username is in the keyValue - this is the most reliable indicator
      if ('username' in keyValue) {
        return NextResponse.json(
          { error: 'Username is already taken' },
          { status: 400 }
        );
      }
      
      // Check keyPattern as fallback
      const duplicateField = Object.keys(keyPattern)[0];
      
      if (duplicateField === 'username') {
        return NextResponse.json(
          { error: 'Username is already taken' },
          { status: 400 }
        );
      } else if (duplicateField === 'email') {
        // Check if this is an email: null duplicate (common issue with non-sparse indexes)
        const emailValue = keyValue?.email;
        const emailWasProvided = body && body.email && body.email.trim() !== '';
        
        if (!emailWasProvided && (emailValue === null || emailValue === undefined || emailValue === '')) {
          // This is an email: null duplicate - this shouldn't happen with sparse indexes
          // but if it does, it's likely also a username conflict or database index issue
          // Show username error as it's more user-friendly
          console.error('Email null duplicate detected - this indicates a database index issue. Username might also be taken.');
          return NextResponse.json(
            { error: 'Username is already taken' },
            { status: 400 }
          );
        } else if (emailWasProvided) {
          // Email was actually provided and is duplicate
          return NextResponse.json(
            { error: 'Email is already taken' },
            { status: 400 }
          );
        } else {
          // Email error but no email provided - show username error
          return NextResponse.json(
            { error: 'Username is already taken' },
            { status: 400 }
          );
        }
      } else {
        // Fallback for unknown duplicates
        return NextResponse.json(
          { error: 'An account with this information already exists' },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { error: 'An error occurred during registration' },
      { status: 500 }
    );
  }
}

