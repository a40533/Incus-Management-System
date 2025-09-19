from django.core.management.base import BaseCommand
from django.core.mail import send_mail
from django.conf import settings
from django.template.loader import render_to_string
from django.utils.html import strip_tags

class Command(BaseCommand):
    help = 'Test email sending functionality'

    def add_arguments(self, parser):
        parser.add_argument('--to', type=str, help='Email address to send test email to')

    def handle(self, *args, **options):
        to_email = options.get('to') or 'test@example.com'
        
        # Test 1: Simple email
        try:
            send_mail(
                subject='Test Email from Django',
                message='This is a test email to verify SMTP configuration.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[to_email],
                fail_silently=False,
            )
            self.stdout.write(
                self.style.SUCCESS(f'✅ Simple test email sent successfully to {to_email}')
            )
        except Exception as e:
            self.stdout.write(
                self.style.ERROR(f'❌ Failed to send simple email: {e}')
            )
            return

        # Test 2: HTML email verification template
        try:
            verification_link = f"{settings.FRONTEND_URL}/verify-email?token=test-token-123"
            html_message = render_to_string('email/email_verification.html', {
                'verification_link': verification_link,
                'user_name': 'Test User'
            })
            plain_message = strip_tags(html_message)
            
            send_mail(
                subject='Email Verification - Test',
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[to_email],
                html_message=html_message,
                fail_silently=False,
            )
            self.stdout.write(
                self.style.SUCCESS(f'✅ HTML verification email sent successfully to {to_email}')
            )
        except Exception as e:
            self.stdout.write(
                self.style.ERROR(f'❌ Failed to send HTML email: {e}')
            )

        self.stdout.write(
            self.style.SUCCESS('Email test completed!')
        )
