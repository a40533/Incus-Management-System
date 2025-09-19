from django.test import TestCase
from django.contrib.auth import get_user_model
from django.db.utils import IntegrityError
from userauths.models import Profile

User = get_user_model()


class UserModelTest(TestCase):
    """Test cases for the User model"""
    
    def setUp(self):
        """Set up test data for each test method"""
        self.user_data = {
            'email': 'testuser@example.com',
            'username': 'testuser',
            'full_name': 'Test User',
            'password': 'testpassword123'
        }
    
    def test_create_user(self):
        """Test creating a user with valid data"""
        user = User.objects.create_user(
            email=self.user_data['email'],
            username=self.user_data['username'],
            full_name=self.user_data['full_name'],
            password=self.user_data['password']
        )
        
        self.assertEqual(user.email, self.user_data['email'])
        self.assertEqual(user.username, self.user_data['username'])
        self.assertEqual(user.full_name, self.user_data['full_name'])
        self.assertTrue(user.check_password(self.user_data['password']))
        self.assertTrue(user.is_active)
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)
    
    def test_create_superuser(self):
        """Test creating a superuser"""
        user = User.objects.create_superuser(
            email='admin@example.com',
            username='admin',
            password='adminpassword123'
        )
        
        self.assertEqual(user.email, 'admin@example.com')
        self.assertEqual(user.username, 'admin')
        self.assertTrue(user.is_active)
        self.assertTrue(user.is_staff)
        self.assertTrue(user.is_superuser)
    
    def test_user_string_representation(self):
        """Test the string representation of the user"""
        user = User.objects.create_user(
            email=self.user_data['email'],
            username=self.user_data['username'],
            password=self.user_data['password']
        )
        
        self.assertEqual(str(user), self.user_data['email'])
    
    def test_email_username_field(self):
        """Test that email is used as the username field"""
        self.assertEqual(User.USERNAME_FIELD, 'email')
        self.assertEqual(User.REQUIRED_FIELDS, ['username'])
    
    def test_unique_email_constraint(self):
        """Test that email must be unique"""
        User.objects.create_user(
            email=self.user_data['email'],
            username='user1',
            password='password123'
        )
        
        with self.assertRaises(IntegrityError):
            User.objects.create_user(
                email=self.user_data['email'],  # Same email
                username='user2',
                password='password123'
            )
    
    def test_unique_username_constraint(self):
        """Test that username must be unique"""
        User.objects.create_user(
            email='user1@example.com',
            username=self.user_data['username'],
            password='password123'
        )
        
        with self.assertRaises(IntegrityError):
            User.objects.create_user(
                email='user2@example.com',
                username=self.user_data['username'],  # Same username
                password='password123'
            )
    
    def test_auto_populate_full_name_from_email(self):
        """Test that full_name is auto-populated from email if not provided"""
        user = User(
            email='john.doe@example.com',
            username='johndoe'
        )
        user.set_password('password123')
        user.save()
        
        self.assertEqual(user.full_name, 'john.doe')
    
    def test_otp_and_refresh_token_fields(self):
        """Test OTP and refresh token fields"""
        user = User.objects.create_user(
            email=self.user_data['email'],
            username=self.user_data['username'],
            password=self.user_data['password']
        )
        
        # Initially should be None/blank
        self.assertIsNone(user.otp)
        self.assertIsNone(user.refresh_token)
        
        # Set values
        user.otp = '1234567'
        user.refresh_token = 'some_refresh_token'
        user.save()
        
        # Verify values are saved
        user.refresh_from_db()
        self.assertEqual(user.otp, '1234567')
        self.assertEqual(user.refresh_token, 'some_refresh_token')


class ProfileModelTest(TestCase):
    """Test cases for the Profile model"""
    
    def setUp(self):
        """Set up test data for each test method"""
        self.user = User.objects.create_user(
            email='testuser@example.com',
            username='testuser',
            full_name='Test User',
            password='testpassword123'
        )
    
    def test_profile_created_automatically(self):
        """Test that a profile is created automatically when a user is created"""
        # Profile should be created automatically via post_save signal
        self.assertTrue(hasattr(self.user, 'profile'))
        self.assertIsInstance(self.user.profile, Profile)
    
    def test_profile_string_representation(self):
        """Test the string representation of the profile"""
        profile = self.user.profile
        profile.full_name = 'Custom Full Name'
        profile.save()
        
        self.assertEqual(str(profile), 'Custom Full Name')
    
    def test_profile_string_representation_fallback(self):
        """Test profile string representation falls back to user full_name"""
        profile = self.user.profile
        profile.full_name = ''  # Empty full_name
        profile.save()
        
        # Should fall back to user's full_name
        self.assertEqual(str(profile), self.user.full_name)
    
    def test_profile_fields(self):
        """Test profile fields can be set and retrieved"""
        profile = self.user.profile
        profile.full_name = 'Updated Full Name'
        profile.country = 'USA'
        profile.about = 'This is a test about section'
        profile.save()
        
        profile.refresh_from_db()
        self.assertEqual(profile.full_name, 'Updated Full Name')
        self.assertEqual(profile.country, 'USA')
        self.assertEqual(profile.about, 'This is a test about section')
        self.assertIsNotNone(profile.date)
    
    def test_profile_default_image(self):
        """Test that profile has a default image"""
        profile = self.user.profile
        self.assertEqual(profile.image.name, 'default-user.jpg')
    
    def test_profile_one_to_one_relationship(self):
        """Test the one-to-one relationship between User and Profile"""
        profile = self.user.profile
        self.assertEqual(profile.user, self.user)
        
        # Test that deleting user deletes profile (CASCADE)
        user_id = self.user.id
        profile_id = profile.id
        
        self.user.delete()
        
        # User should be deleted
        with self.assertRaises(User.DoesNotExist):
            User.objects.get(id=user_id)
        
        # Profile should also be deleted due to CASCADE
        with self.assertRaises(Profile.DoesNotExist):
            Profile.objects.get(id=profile_id)


class UserSignalTest(TestCase):
    """Test cases for User model signals"""
    
    def test_create_user_profile_signal(self):
        """Test that profile is created when user is created"""
        user = User.objects.create_user(
            email='signaltest@example.com',
            username='signaltest',
            password='password123'
        )
        
        # Profile should be created automatically
        self.assertTrue(Profile.objects.filter(user=user).exists())
        profile = Profile.objects.get(user=user)
        self.assertEqual(profile.user, user)
    
    def test_save_user_profile_signal(self):
        """Test that profile is saved when user is saved"""
        user = User.objects.create_user(
            email='signaltest2@example.com',
            username='signaltest2',
            password='password123'
        )
        
        # Modify user and save
        user.full_name = 'Updated Name'
        user.save()
        
        # Profile should still exist and be associated with user
        self.assertTrue(Profile.objects.filter(user=user).exists())
        profile = Profile.objects.get(user=user)
        self.assertEqual(profile.user, user)
