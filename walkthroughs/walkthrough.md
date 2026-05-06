# Google OAuth Implementation Walkthrough

I have integrated Google OAuth into the AcademicHub platform. Users can now sign in using their Google accounts, providing a more seamless experience.

## Changes Made

### 1. Backend Verification
I added a new controller and route to handle Google authentication. The backend receives an `idToken` from the frontend, verifies it using `google-auth-library`, and then either finds the existing user or creates a new one.

- **File**: `backend/auth/google.controller.js`
- **File**: `backend/auth/google.routes.js`

### 2. Frontend Integration
The frontend is now wrapped with the `GoogleOAuthProvider`. The login page includes the official Google Login button, which handles the popup flow and returns the credential token to our backend.

- **File**: `src/App.tsx` (Provider setup)
- **File**: `src/pages/Login.tsx` (Login button and handler)
- **File**: `src/services/auth.service.ts` (API communication)

### 3. Database Updates
I updated the `users` table to include a `google_id` field and made the `password` field nullable. This allows users who sign up via Google to exist in the database without a local password.

- **Action**: Ran a migration script to update the PostgreSQL schema.
- **File**: `backend/prisma/schema.prisma` (Updated model)

## How to Test

1.  Ensure you have your **Google Client ID**.
2.  Add it to both `.env` files as described in the previous message.
3.  Go to the `/login` page.
4.  Click the "Sign in with Google" button.
5.  After successful authentication, you should be redirected to the dashboard.

## Security Notes
- The `idToken` is verified on every login to ensure it is authentic and has not expired.
- We use the `sub` (Subject) field from Google as the unique `google_id` to prevent account spoofing.
