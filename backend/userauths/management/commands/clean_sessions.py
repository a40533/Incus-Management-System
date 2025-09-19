"""
Management command to clean up corrupted sessions
"""
from django.core.management.base import BaseCommand
from django.contrib.sessions.models import Session
from django.utils import timezone
import logging

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Clean up corrupted and expired sessions'
    
    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Show what would be deleted without actually deleting',
        )
    
    def handle(self, *args, **options):
        dry_run = options['dry_run']
        
        self.stdout.write('Checking sessions for corruption...')
        
        # Get all sessions
        all_sessions = Session.objects.all()
        total_sessions = all_sessions.count()
        
        corrupted_sessions = []
        expired_sessions = []
        valid_sessions = 0
        
        for session in all_sessions:
            # Check if expired
            if session.expire_date <= timezone.now():
                expired_sessions.append(session)
                continue
                
            # Check if corrupted
            try:
                session.get_decoded()
                valid_sessions += 1
            except Exception as e:
                corrupted_sessions.append((session, str(e)))
        
        # Report findings
        self.stdout.write(f'Total sessions: {total_sessions}')
        self.stdout.write(f'Valid sessions: {valid_sessions}')
        self.stdout.write(f'Expired sessions: {len(expired_sessions)}')
        self.stdout.write(f'Corrupted sessions: {len(corrupted_sessions)}')
        
        # Delete expired sessions
        if expired_sessions:
            if not dry_run:
                for session in expired_sessions:
                    session.delete()
                self.stdout.write(
                    self.style.SUCCESS(f'Deleted {len(expired_sessions)} expired sessions')
                )
            else:
                self.stdout.write(f'Would delete {len(expired_sessions)} expired sessions')
        
        # Delete corrupted sessions
        if corrupted_sessions:
            if not dry_run:
                for session, error in corrupted_sessions:
                    self.stdout.write(f'Deleting corrupted session {session.session_key}: {error}')
                    session.delete()
                self.stdout.write(
                    self.style.SUCCESS(f'Deleted {len(corrupted_sessions)} corrupted sessions')
                )
            else:
                for session, error in corrupted_sessions:
                    self.stdout.write(f'Would delete corrupted session {session.session_key}: {error}')
        
        if not corrupted_sessions and not expired_sessions:
            self.stdout.write(self.style.SUCCESS('No corrupted or expired sessions found'))
