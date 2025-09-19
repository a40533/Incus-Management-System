from django.core.management.base import BaseCommand
from django.contrib.sites.models import Site
from allauth.socialaccount.models import SocialApp
from django.conf import settings
import os


class Command(BaseCommand):
    help = 'Set up OAuth providers (Google and GitHub) for django-allauth'

    def handle(self, *args, **options):
        try:
            # Get or create the default site
            site, created = Site.objects.get_or_create(
                id=1,
                defaults={
                    'domain': 'localhost:8000',
                    'name': 'Incus Management Development'
                }
            )

            if created:
                self.stdout.write(
                    self.style.SUCCESS(f'Created default site: {site.domain}')
                )

            # Set up Google OAuth
            google_client_id = os.getenv('GOOGLE_OAUTH2_CLIENT_ID')
            google_client_secret = os.getenv('GOOGLE_OAUTH2_CLIENT_SECRET')
            
            if google_client_id and google_client_secret:
                google_app, created = SocialApp.objects.get_or_create(
                    provider='google',
                    name='Google OAuth',
                    defaults={
                        'client_id': google_client_id,
                        'secret': google_client_secret,
                    }
                )
                
                if not created:
                    # Update existing app
                    google_app.client_id = google_client_id
                    google_app.secret = google_client_secret
                    google_app.save()
                
                google_app.sites.add(site)
                
                self.stdout.write(
                    self.style.SUCCESS(f'{"Created" if created else "Updated"} Google OAuth app')
                )
            else:
                self.stdout.write(
                    self.style.WARNING('Google OAuth credentials not found in environment variables')
                )

            # Set up GitHub OAuth
            github_client_id = os.getenv('GITHUB_CLIENT_ID')
            github_client_secret = os.getenv('GITHUB_CLIENT_SECRET')
            
            if github_client_id and github_client_secret:
                github_app, created = SocialApp.objects.get_or_create(
                    provider='github',
                    name='GitHub OAuth',
                    defaults={
                        'client_id': github_client_id,
                        'secret': github_client_secret,
                    }
                )
                
                if not created:
                    # Update existing app
                    github_app.client_id = github_client_id
                    github_app.secret = github_client_secret
                    github_app.save()
                
                github_app.sites.add(site)
                
                self.stdout.write(
                    self.style.SUCCESS(f'{"Created" if created else "Updated"} GitHub OAuth app')
                )
            else:
                self.stdout.write(
                    self.style.WARNING('GitHub OAuth credentials not found in environment variables')
                )

            self.stdout.write(
                self.style.SUCCESS('\nOAuth setup complete!')
            )
            self.stdout.write(
                self.style.SUCCESS('You can now use Google and GitHub OAuth login.')
            )
            
            # Display OAuth redirect URLs
            self.stdout.write('\n' + '='*50)
            self.stdout.write('IMPORTANT: Configure these redirect URLs in your OAuth apps:')
            self.stdout.write('='*50)
            
            if google_client_id:
                self.stdout.write(f'Google OAuth Redirect URI:')
                self.stdout.write(f'  http://localhost:8000/accounts/google/login/callback/')
                self.stdout.write(f'  http://127.0.0.1:8000/accounts/google/login/callback/')
            
            if github_client_id:
                self.stdout.write(f'\nGitHub OAuth Callback URL:')
                self.stdout.write(f'  http://localhost:8000/accounts/github/login/callback/')
                self.stdout.write(f'  http://127.0.0.1:8000/accounts/github/login/callback/')
            
            self.stdout.write('\n' + '='*50)

        except Exception as e:
            self.stdout.write(
                self.style.ERROR(f'Error setting up OAuth: {str(e)}')
            )
from django.contrib.sites.models import Site
from allauth.socialaccount.models import SocialApp
from django.conf import settings


class Command(BaseCommand):
    help = 'Setup OAuth applications for Google and GitHub'

    def add_arguments(self, parser):
        parser.add_argument(
            '--google-client-id',
            type=str,
            help='Google OAuth2 Client ID'
        )
        parser.add_argument(
            '--google-client-secret',
            type=str,
            help='Google OAuth2 Client Secret'
        )
        parser.add_argument(
            '--github-client-id',
            type=str,
            help='GitHub Client ID'
        )
        parser.add_argument(
            '--github-client-secret',
            type=str,
            help='GitHub Client Secret'
        )

    def handle(self, *args, **options):
        # Get or create the default site
        site, created = Site.objects.get_or_create(
            id=1,
            defaults={
                'domain': 'localhost:8000',
                'name': 'Incus Management Local'
            }
        )
        
        if created:
            self.stdout.write(
                self.style.SUCCESS(f'Created site: {site.domain}')
            )
        
        # Setup Google OAuth
        google_client_id = options.get('google_client_id') or getattr(settings, 'SOCIALACCOUNT_PROVIDERS_GOOGLE_OAUTH2_KEY', '')
        google_client_secret = options.get('google_client_secret') or getattr(settings, 'SOCIALACCOUNT_PROVIDERS_GOOGLE_OAUTH2_SECRET', '')
        
        if google_client_id and google_client_secret:
            google_app, created = SocialApp.objects.get_or_create(
                provider='google',
                name='Google OAuth2',
                defaults={
                    'client_id': google_client_id,
                    'secret': google_client_secret,
                }
            )
            
            if not created:
                google_app.client_id = google_client_id
                google_app.secret = google_client_secret
                google_app.save()
            
            google_app.sites.add(site)
            
            self.stdout.write(
                self.style.SUCCESS(f'{"Created" if created else "Updated"} Google OAuth app')
            )
        else:
            self.stdout.write(
                self.style.WARNING('Google OAuth credentials not provided, skipping...')
            )
        
        # Setup GitHub OAuth
        github_client_id = options.get('github_client_id') or getattr(settings, 'SOCIALACCOUNT_PROVIDERS_GITHUB_KEY', '')
        github_client_secret = options.get('github_client_secret') or getattr(settings, 'SOCIALACCOUNT_PROVIDERS_GITHUB_SECRET', '')
        
        if github_client_id and github_client_secret:
            github_app, created = SocialApp.objects.get_or_create(
                provider='github',
                name='GitHub OAuth',
                defaults={
                    'client_id': github_client_id,
                    'secret': github_client_secret,
                }
            )
            
            if not created:
                github_app.client_id = github_client_id
                github_app.secret = github_client_secret
                github_app.save()
            
            github_app.sites.add(site)
            
            self.stdout.write(
                self.style.SUCCESS(f'{"Created" if created else "Updated"} GitHub OAuth app')
            )
        else:
            self.stdout.write(
                self.style.WARNING('GitHub OAuth credentials not provided, skipping...')
            )
        
        self.stdout.write(
            self.style.SUCCESS('OAuth setup completed!')
        )
        
        # Provide setup instructions
        self.stdout.write('\n' + '='*50)
        self.stdout.write('SETUP INSTRUCTIONS:')
        self.stdout.write('='*50)
        self.stdout.write('1. For Google OAuth:')
        self.stdout.write('   - Go to https://console.developers.google.com/')
        self.stdout.write('   - Create/select a project')
        self.stdout.write('   - Enable Google+ API')
        self.stdout.write('   - Create OAuth 2.0 credentials')
        self.stdout.write('   - Add authorized redirect URI: http://localhost:8000/accounts/google/login/callback/')
        self.stdout.write('')
        self.stdout.write('2. For GitHub OAuth:')
        self.stdout.write('   - Go to https://github.com/settings/applications/new')
        self.stdout.write('   - Create a new OAuth App')
        self.stdout.write('   - Set Authorization callback URL: http://localhost:8000/accounts/github/login/callback/')
        self.stdout.write('')
        self.stdout.write('3. Set environment variables:')
        self.stdout.write('   - GOOGLE_OAUTH2_CLIENT_ID=your_google_client_id')
        self.stdout.write('   - GOOGLE_OAUTH2_CLIENT_SECRET=your_google_client_secret')
        self.stdout.write('   - GITHUB_CLIENT_ID=your_github_client_id')
        self.stdout.write('   - GITHUB_CLIENT_SECRET=your_github_client_secret')
