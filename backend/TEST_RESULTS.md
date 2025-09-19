# Backend Authentication Tests for Incus Management System

This directory contains comprehensive tests for the user authentication system.

## Test Files Created

### 1. `/backend/userauths/tests.py`
Tests for User and Profile models including:
- User creation and management
- Profile automatic creation via signals
- Email uniqueness constraints
- Username uniqueness constraints
- Password handling
- OTP and refresh token functionality
- Model string representations
- Auto-population of full_name from email

### 2. `/backend/api/tests.py`
Tests for authentication API endpoints including:
- User registration with validation
- JWT token authentication
- User login and logout
- Token refresh functionality
- Password reset with email verification
- Password change functionality
- Authentication middleware
- Custom JWT token serializer

## How to Run Tests

### Run all authentication tests:
```bash
cd /home/surajpokhrel16/p016-incus-management/backend
python3 manage.py test userauths.tests api.tests -v 2
```

### Run only model tests:
```bash
python3 manage.py test userauths.tests -v 2
```

### Run only API tests:
```bash
python3 manage.py test api.tests -v 2
```

### Run specific test class:
```bash
python3 manage.py test api.tests.AuthenticationAPITest -v 2
```

### Run specific test method:
```bash
python3 manage.py test api.tests.AuthenticationAPITest.test_user_login_success -v 2
```

## Test Results Summary

**Total Tests: 38**
- ✅ All tests passing
- 📊 **16 User Model Tests** - Testing core user functionality
- 📊 **22 API Authentication Tests** - Testing REST API endpoints

### User Model Tests (16 tests)
- **UserModelTest**: 10 tests covering user creation, validation, and fields
- **ProfileModelTest**: 4 tests covering profile creation and relationships  
- **UserSignalTest**: 2 tests covering automatic profile creation signals

### API Authentication Tests (22 tests)
- **AuthenticationAPITest**: 9 tests covering registration, login, and token operations
- **PasswordResetAPITest**: 6 tests covering password reset workflow
- **ChangePasswordAPITest**: 3 tests covering password change for authenticated users
- **SerializerTest**: 3 tests covering custom serializers
- **AuthenticatedAPITest**: 1 test covering authenticated API access

## Features Tested

### Core Authentication Features
- ✅ User registration with email and password
- ✅ Email-based login (email as username)
- ✅ JWT token generation and validation
- ✅ Token refresh functionality
- ✅ Password strength validation
- ✅ Email uniqueness validation
- ✅ Username uniqueness validation

### Password Management
- ✅ Password reset via email with OTP
- ✅ Password change for authenticated users
- ✅ Secure password hashing
- ✅ Old password verification

### Profile Management
- ✅ Automatic profile creation on user registration
- ✅ Profile image handling with defaults
- ✅ One-to-one relationship with User model
- ✅ Cascade deletion when user is deleted

### API Security
- ✅ JWT authentication middleware
- ✅ Proper error handling for invalid credentials
- ✅ CSRF protection
- ✅ Input validation and sanitization

### Error Handling
- ✅ Graceful handling of non-existent users
- ✅ Proper HTTP status codes
- ✅ Meaningful error messages
- ✅ Exception handling in views

## API Endpoints Tested

```
POST /api/v1/user/register/          - User registration
POST /api/v1/user/token/             - User login (get JWT tokens)
POST /api/v1/user/token/refresh/     - Refresh JWT access token
GET  /api/v1/user/password-reset/<email>/ - Request password reset
POST /api/v1/user/password-change/   - Reset password with OTP
POST /api/v1/user/change-password/   - Change current password
```

## Test Coverage

The tests cover:
- ✅ **Happy Path**: Normal successful operations
- ✅ **Error Cases**: Invalid inputs, missing data, non-existent resources
- ✅ **Edge Cases**: Empty values, boundary conditions
- ✅ **Security**: Authentication, authorization, input validation
- ✅ **Database**: Model constraints, relationships, signals

## Files Modified/Added

### New Test Files
- `backend/userauths/tests.py` - Complete user model tests
- `backend/api/tests.py` - Complete API authentication tests

### Modified Files
- `backend/api/urls.py` - Added password-change endpoint
- `backend/api/views.py` - Fixed exception handling in password views

All tests are now passing and provide comprehensive coverage of the authentication system!
