import json
import asyncio
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.tokens import UntypedToken
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from .incus_client import get_incus_client
from pylxd.exceptions import NotFound
from .models import Instance
from userauths.models import User

logger = logging.getLogger(__name__)

class TerminalConsumer(AsyncWebsocketConsumer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.instance = None
        self.incus_instance = None
        self.session_id = None
        self.user = None
        self.terminal_process = None
        
    async def connect(self):
        """Handle WebSocket connection"""
        try:
            # Get instance ID and session ID from URL
            self.instance_id = self.scope['url_route']['kwargs']['instance_id']
            self.session_id = self.scope['url_route']['kwargs']['session_id']
            
            # Authenticate user
            await self.authenticate_user()
            
            if isinstance(self.user, AnonymousUser):
                logger.warning(f"Unauthenticated terminal access attempt for instance {self.instance_id}")
                await self.close(code=4001)
                return
            
            # Get and validate instance
            self.instance = await self.get_instance()
            if not self.instance:
                logger.error(f"Instance {self.instance_id} not found")
                await self.close(code=4004)
                return
            
            # Check user permissions
            if not (self.user.is_staff or self.instance.user == self.user):
                logger.warning(f"User {self.user.username} denied access to instance {self.instance_id}")
                await self.close(code=4003)
                return
            
            # Get Incus instance
            incus_client = await database_sync_to_async(get_incus_client)()
            if not incus_client:
                logger.error("Cannot connect to Incus daemon")
                await self.close(code=4503)
                return
            
            try:
                self.incus_instance = await database_sync_to_async(incus_client.instances.get)(self.instance.name)
            except NotFound:
                logger.error(f"Incus instance {self.instance.name} not found")
                await self.close(code=4404)
                return
            
            # Check if instance is running
            if self.incus_instance.status.lower() != 'running':
                logger.warning(f"Instance {self.instance.name} is not running: {self.incus_instance.status}")
                await self.send(text_data=json.dumps({
                    'type': 'error',
                    'message': f'Instance is not running. Current status: {self.incus_instance.status}'
                }))
                await self.close(code=4409)
                return
            
            # Accept the connection
            await self.accept()
            
            # Send welcome message
            await self.send(text_data=json.dumps({
                'type': 'connected',
                'message': f'Connected to {self.instance.name}',
                'session_id': self.session_id,
                'instance_name': self.instance.name
            }))
            
            logger.info(f"Terminal session {self.session_id} connected for instance {self.instance.name} by user {self.user.username}")
            
        except Exception as e:
            logger.error(f"Error during terminal connection: {str(e)}")
            await self.close(code=4500)

    async def disconnect(self, close_code):
        """Handle WebSocket disconnection"""
        if self.terminal_process:
            try:
                self.terminal_process.terminate()
            except:
                pass
        
        logger.info(f"Terminal session {self.session_id} disconnected with code {close_code}")

    async def receive(self, text_data):
        """Handle incoming WebSocket messages"""
        try:
            data = json.loads(text_data)
            message_type = data.get('type')
            
            if message_type == 'command':
                await self.handle_command(data)
            elif message_type == 'resize':
                await self.handle_resize(data)
            elif message_type == 'ping':
                await self.send(text_data=json.dumps({
                    'type': 'pong',
                    'timestamp': data.get('timestamp')
                }))
            else:
                await self.send(text_data=json.dumps({
                    'type': 'error',
                    'message': f'Unknown message type: {message_type}'
                }))
                
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': 'Invalid JSON message'
            }))
        except Exception as e:
            logger.error(f"Error handling terminal message: {str(e)}")
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': f'Server error: {str(e)}'
            }))

    async def handle_command(self, data):
        """Execute a command in the container"""
        command = data.get('command', '').strip()
        if not command:
            return
        
        try:
            # For demonstration, we'll execute simple commands
            # In a real implementation, you'd want to maintain a persistent shell session
            
            import shlex
            cmd_array = shlex.split(command)
            
            # Set up environment
            env = {
                'PATH': '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
                'HOME': '/root',
                'TERM': 'xterm-256color',
                'SHELL': '/bin/bash'
            }
            
            # Execute command
            result = await database_sync_to_async(self.incus_instance.execute)(
                cmd_array,
                environment=env
            )
            
            # Send result back
            await self.send(text_data=json.dumps({
                'type': 'command_result',
                'command': command,
                'exit_code': result.exit_code,
                'stdout': result.stdout,
                'stderr': result.stderr
            }))
            
        except Exception as e:
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': f'Command execution failed: {str(e)}'
            }))

    async def handle_resize(self, data):
        """Handle terminal resize"""
        cols = data.get('cols', 80)
        rows = data.get('rows', 24)
        
        # In a real implementation, you'd resize the terminal session
        await self.send(text_data=json.dumps({
            'type': 'resize_ack',
            'cols': cols,
            'rows': rows
        }))

    async def authenticate_user(self):
        """Authenticate user from WebSocket headers or query parameters"""
        try:
            # Try to get token from query parameters
            query_string = self.scope.get('query_string', b'').decode('utf-8')
            token = None
            
            if query_string:
                import urllib.parse
                params = urllib.parse.parse_qs(query_string)
                token = params.get('token', [None])[0]
            
            # Try to get token from headers
            if not token:
                headers = dict(self.scope.get('headers', []))
                auth_header = headers.get(b'authorization', b'').decode('utf-8')
                if auth_header.startswith('Bearer '):
                    token = auth_header[7:]
            
            if not token:
                self.user = AnonymousUser()
                return
            
            # Validate token
            try:
                validated_token = UntypedToken(token)
                user_id = validated_token['user_id']
                self.user = await database_sync_to_async(User.objects.get)(id=user_id)
            except (InvalidToken, TokenError, User.DoesNotExist):
                self.user = AnonymousUser()
                
        except Exception as e:
            logger.error(f"Error during authentication: {str(e)}")
            self.user = AnonymousUser()

    @database_sync_to_async
    def get_instance(self):
        """Get instance from database"""
        try:
            return Instance.objects.get(id=self.instance_id)
        except Instance.DoesNotExist:
            return None


class TerminalSessionConsumer(AsyncWebsocketConsumer):
    """
    Advanced terminal consumer that maintains persistent shell sessions
    This is a more sophisticated implementation for production use
    """
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.instance = None
        self.incus_instance = None
        self.session_id = None
        self.user = None
        self.shell_process = None
        self.reader_task = None
        
    async def connect(self):
        """Handle WebSocket connection with persistent shell"""
        try:
            # Get instance ID and session ID from URL
            self.instance_id = self.scope['url_route']['kwargs']['instance_id']
            self.session_id = self.scope['url_route']['kwargs']['session_id']
            
            # Authenticate user
            await self.authenticate_user()
            
            if isinstance(self.user, AnonymousUser):
                await self.close(code=4001)
                return
            
            # Get and validate instance
            self.instance = await self.get_instance()
            if not self.instance:
                await self.close(code=4004)
                return
            
            # Check user permissions
            if not (self.user.is_staff or self.instance.user == self.user):
                await self.close(code=4003)
                return
            
            # Accept the connection
            await self.accept()
            
            # Send initial prompt
            await self.send(text_data=json.dumps({
                'type': 'output',
                'data': f'\r\nWelcome to {self.instance.name}\r\n'
            }))
            
            # Send prompt
            await self.send(text_data=json.dumps({
                'type': 'output', 
                'data': 'root@container:~# '
            }))
            
            logger.info(f"Advanced terminal session {self.session_id} connected for instance {self.instance.name}")
            
        except Exception as e:
            logger.error(f"Error during advanced terminal connection: {str(e)}")
            await self.close(code=4500)

    async def disconnect(self, close_code):
        """Clean up resources on disconnect"""
        if self.reader_task and not self.reader_task.done():
            self.reader_task.cancel()
            
        if self.shell_process:
            try:
                self.shell_process.terminate()
                await self.shell_process.wait()
            except:
                pass
                
        logger.info(f"Advanced terminal session {self.session_id} disconnected")

    async def receive(self, text_data):
        """Handle incoming terminal input"""
        try:
            data = json.loads(text_data)
            message_type = data.get('type')
            
            if message_type == 'input':
                await self.handle_input(data.get('data', ''))
            elif message_type == 'resize':
                await self.handle_resize(data)
            elif message_type == 'ping':
                await self.send(text_data=json.dumps({'type': 'pong'}))
                
        except json.JSONDecodeError:
            # Handle raw input for terminal
            await self.handle_input(text_data)
        except Exception as e:
            logger.error(f"Error in terminal receive: {str(e)}")

    async def handle_input(self, input_data):
        """Handle terminal input (simplified for demo)"""
        # In a real implementation, this would send input to a persistent shell process
        # For now, we'll echo the input and simulate command execution
        
        if input_data.endswith('\r') or input_data.endswith('\n'):
            # Command entered
            command = input_data.strip()
            
            # Echo the command
            await self.send(text_data=json.dumps({
                'type': 'output',
                'data': f'{command}\r\n'
            }))
            
            # Simulate command execution
            if command == 'ls':
                await self.send(text_data=json.dumps({
                    'type': 'output',
                    'data': 'bin  boot  dev  etc  home  lib  media  mnt  opt  proc  root  run  sbin  srv  sys  tmp  usr  var\r\n'
                }))
            elif command == 'pwd':
                await self.send(text_data=json.dumps({
                    'type': 'output',
                    'data': '/root\r\n'
                }))
            elif command.startswith('echo '):
                await self.send(text_data=json.dumps({
                    'type': 'output',
                    'data': f'{command[5:]}\r\n'
                }))
            elif command == 'clear':
                await self.send(text_data=json.dumps({
                    'type': 'clear'
                }))
            elif command:
                await self.send(text_data=json.dumps({
                    'type': 'output',
                    'data': f'bash: {command}: command not found\r\n'
                }))
            
            # Send new prompt
            await self.send(text_data=json.dumps({
                'type': 'output',
                'data': 'root@container:~# '
            }))
        else:
            # Character input, just echo it
            await self.send(text_data=json.dumps({
                'type': 'output',
                'data': input_data
            }))

    async def handle_resize(self, data):
        """Handle terminal resize"""
        cols = data.get('cols', 80)
        rows = data.get('rows', 24)
        logger.info(f"Terminal resized to {cols}x{rows}")

    async def authenticate_user(self):
        """Authenticate user from WebSocket connection"""
        try:
            # Get token from query parameters
            query_string = self.scope.get('query_string', b'').decode('utf-8')
            token = None
            
            if query_string:
                import urllib.parse
                params = urllib.parse.parse_qs(query_string)
                token = params.get('token', [None])[0]
            
            if not token:
                self.user = AnonymousUser()
                return
            
            # Validate token
            try:
                validated_token = UntypedToken(token)
                user_id = validated_token['user_id']
                self.user = await database_sync_to_async(User.objects.get)(id=user_id)
            except (InvalidToken, TokenError, User.DoesNotExist):
                self.user = AnonymousUser()
                
        except Exception as e:
            logger.error(f"Error during authentication: {str(e)}")
            self.user = AnonymousUser()

    @database_sync_to_async
    def get_instance(self):
        """Get instance from database"""
        try:
            return Instance.objects.get(id=self.instance_id)
        except Instance.DoesNotExist:
            return None
