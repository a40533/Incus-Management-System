from django.test import TestCase
from django.urls import reverse
from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase, APIClient
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken
from unittest.mock import patch
from api.serializers import RegisterSerializer, MyTokenObtainPairSerializer
import json

User = get_user_model()


class AuthenticationAPITest(APITestCase):
    """Test cases for authentication API endpoints"""
    
    def setUp(self):
        """Set up test data for each test method"""
        self.client = APIClient()
        self.user_data = {
            'email': 'testuser@example.com',
            'full_name': 'Test User',
            'password': 'testpassword123',
            'password2': 'testpassword123'
        }
        
        # Create a test user
        self.user = User.objects.create_user(
            email='existing@example.com',
            username='existing',
            full_name='Existing User',
            password='existingpassword123'
        )
    
    def test_user_registration_success(self):
        """Test successful user registration"""
        url = '/api/v1/user/register/'
        
        response = self.client.post(url, self.user_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Check if user was created
        self.assertTrue(User.objects.filter(email=self.user_data['email']).exists())
        
        # Check if username was set correctly (should be email prefix)
        user = User.objects.get(email=self.user_data['email'])
        self.assertEqual(user.username, 'testuser')
        self.assertEqual(user.full_name, self.user_data['full_name'])
    
    def test_user_registration_password_mismatch(self):
        """Test registration with password mismatch"""
        url = '/api/v1/user/register/'
        data = self.user_data.copy()
        data['password2'] = 'differentpassword'
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', response.data)
    
    def test_user_registration_duplicate_email(self):
        """Test registration with duplicate email"""
        url = '/api/v1/user/register/'
        data = self.user_data.copy()
        data['email'] = self.user.email  # Use existing user's email
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
    
    def test_user_registration_invalid_password(self):
        """Test registration with invalid password"""
        url = '/api/v1/user/register/'
        data = self.user_data.copy()
        data['password'] = '123'  # Too short
        data['password2'] = '123'
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', response.data)
    
    def test_user_login_success(self):
        """Test successful user login"""
        url = '/api/v1/user/token/'
        
        login_data = {
            'email': self.user.email,
            'password': 'existingpassword123'
        }
        
        response = self.client.post(url, login_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        
        # The custom fields are embedded in the JWT tokens, not as separate fields
        # We can verify the tokens are present and valid
        access_token = response.data['access']
        refresh_token = response.data['refresh']
        self.assertTrue(len(access_token) > 0)
        self.assertTrue(len(refresh_token) > 0)
    
    def test_user_login_invalid_credentials(self):
        """Test login with invalid credentials"""
        url = '/api/v1/user/token/'
        
        login_data = {
            'email': self.user.email,
            'password': 'wrongpassword'
        }
        
        response = self.client.post(url, login_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
    
    def test_user_login_nonexistent_user(self):
        """Test login with non-existent user"""
        url = '/api/v1/user/token/'
        
        login_data = {
            'email': 'nonexistent@example.com',
            'password': 'somepassword'
        }
        
        response = self.client.post(url, login_data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
    
    def test_token_refresh(self):
        """Test token refresh functionality"""
        # First, login to get tokens
        refresh = RefreshToken.for_user(self.user)
        
        url = '/api/v1/user/token/refresh/'
        data = {'refresh': str(refresh)}
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
    
    def test_token_refresh_invalid_token(self):
        """Test token refresh with invalid token"""
        url = '/api/v1/user/token/refresh/'
        data = {'refresh': 'invalid_token'}
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class PasswordResetAPITest(APITestCase):
    """Test cases for password reset functionality"""
    
    def setUp(self):
        """Set up test data for each test method"""
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='resettest@example.com',
            username='resettest',
            full_name='Reset Test User',
            password='originalpassword123'
        )
    
    @patch('api.views.EmailMultiAlternatives.send')
    def test_password_reset_email_verify_success(self, mock_send):
        """Test successful password reset email verification"""
        url = f'/api/v1/user/password-reset/{self.user.email}/'
        
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Check if OTP and refresh token were set
        self.user.refresh_from_db()
        self.assertIsNotNone(self.user.otp)
        self.assertIsNotNone(self.user.refresh_token)
        
        # Check if email was sent
        mock_send.assert_called_once()
    
    def test_password_reset_email_verify_nonexistent_user(self):
        """Test password reset with non-existent email"""
        url = '/api/v1/user/password-reset/nonexistent@example.com/'
        
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # The view returns 200 even for non-existent users for security
    
    def test_password_change_success(self):
        """Test successful password change"""
        # Set up user with OTP and refresh token
        self.user.otp = '1234567'
        self.user.refresh_token = 'some_token'
        self.user.save()
        
        url = '/api/v1/user/password-change/'
        data = {
            'otp': self.user.otp,
            'uuidb64': self.user.id,
            'password': 'newpassword123'
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['message'], 'Password Changed Successfully')
        
        # Verify password was changed
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('newpassword123'))
    
    def test_password_change_invalid_otp(self):
        """Test password change with invalid OTP"""
        url = '/api/v1/user/password-change/'
        data = {
            'otp': 'invalid_otp',
            'uuidb64': self.user.id,
            'password': 'newpassword123'
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(response.data['message'], 'User Does Not Exists')
    
    def test_password_change_invalid_user_id(self):
        """Test password change with invalid user ID"""
        url = '/api/v1/user/password-change/'
        data = {
            'otp': '1234567',
            'uuidb64': 99999,  # Non-existent user ID
            'password': 'newpassword123'
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class ChangePasswordAPITest(APITestCase):
    """Test cases for change password functionality (for authenticated users)"""
    
    def setUp(self):
        """Set up test data for each test method"""
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='changetest@example.com',
            username='changetest',
            full_name='Change Test User',
            password='currentpassword123'
        )
    
    def test_change_password_success(self):
        """Test successful password change for authenticated user"""
        url = '/api/v1/user/change-password/'
        data = {
            'user_id': self.user.id,
            'old_password': 'currentpassword123',
            'new_password': 'newpassword123'
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['message'], 'Password changed successfully')
        self.assertEqual(response.data['icon'], 'success')
        
        # Verify password was changed
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('newpassword123'))
    
    def test_change_password_incorrect_old_password(self):
        """Test password change with incorrect old password"""
        url = '/api/v1/user/change-password/'
        data = {
            'user_id': self.user.id,
            'old_password': 'wrongpassword',
            'new_password': 'newpassword123'
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['message'], 'Old password is incorrect')
        self.assertEqual(response.data['icon'], 'warning')
        
        # Verify password was not changed
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('currentpassword123'))
    
    def test_change_password_nonexistent_user(self):
        """Test password change for non-existent user"""
        url = '/api/v1/user/change-password/'
        data = {
            'user_id': 99999,  # Non-existent user ID
            'old_password': 'currentpassword123',
            'new_password': 'newpassword123'
        }
        
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['message'], 'User does not exists')
        self.assertEqual(response.data['icon'], 'error')


class SerializerTest(TestCase):
    """Test cases for authentication serializers"""
    
    def test_register_serializer_valid_data(self):
        """Test RegisterSerializer with valid data"""
        data = {
            'full_name': 'Test User',
            'email': 'testuser@example.com',
            'password': 'testpassword123',
            'password2': 'testpassword123'
        }
        
        serializer = RegisterSerializer(data=data)
        self.assertTrue(serializer.is_valid())
        
        user = serializer.save()
        self.assertEqual(user.email, data['email'])
        self.assertEqual(user.full_name, data['full_name'])
        self.assertEqual(user.username, 'testuser')  # Should be extracted from email
        self.assertTrue(user.check_password(data['password']))
    
    def test_register_serializer_password_mismatch(self):
        """Test RegisterSerializer with password mismatch"""
        data = {
            'full_name': 'Test User',
            'email': 'testuser@example.com',
            'password': 'testpassword123',
            'password2': 'differentpassword'
        }
        
        serializer = RegisterSerializer(data=data)
        self.assertFalse(serializer.is_valid())
        self.assertIn('password', serializer.errors)
    
    def test_my_token_obtain_pair_serializer(self):
        """Test MyTokenObtainPairSerializer custom fields"""
        user = User.objects.create_user(
            email='tokentest@example.com',
            username='tokentest',
            full_name='Token Test User',
            password='testpassword123'
        )
        
        token = MyTokenObtainPairSerializer.get_token(user)
        
        # Check custom fields in token
        self.assertEqual(token['full_name'], user.full_name)
        self.assertEqual(token['email'], user.email)
        self.assertEqual(token['username'], user.username)


class AuthenticatedAPITest(APITestCase):
    """Test cases for APIs that require authentication"""
    
    def setUp(self):
        """Set up test data for each test method"""
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='authtest@example.com',
            username='authtest',
            full_name='Auth Test User',
            password='testpassword123'
        )
        
        # Get JWT token
        refresh = RefreshToken.for_user(self.user)
        self.access_token = str(refresh.access_token)
    
    def test_authenticated_request(self):
        """Test making an authenticated request"""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.access_token}')
        
        # Test with any authenticated endpoint - you may need to adjust this
        # based on your actual authenticated endpoints
        url = '/api/v1/instances/'  # Example endpoint
        response = self.client.get(url)
        
        # The response code will depend on your implementation
        # This test mainly ensures the authentication works
        self.assertNotEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
    
    def test_unauthenticated_request(self):
        """Test making an unauthenticated request to protected endpoint"""
        # Don't set authentication credentials
        
        url = '/api/v1/instances/'  # Example protected endpoint
        response = self.client.get(url)
        
        # Should return 401 if the endpoint requires authentication
        # Note: This depends on your actual endpoint configuration
        # You may need to adjust this test based on your permission settings
