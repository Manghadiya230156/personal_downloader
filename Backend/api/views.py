import os
import glob
import random
import yt_dlp
from django.conf import settings
from django.core.mail import send_mail
from django.http import FileResponse
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from .models import DownloadHistory, OTPRecord

# --- 1. STANDARD LOGIN ---
@api_view(['POST'])
def login_view(request):
    email = request.data.get('email')
    password = request.data.get('password')
    
    # In Django, standard auth uses 'username'. We save the email as the username.
    user = authenticate(username=email, password=password)
    if user:
        if not user.is_active:
            return Response({"error": "Account not verified. Please sign up again."}, status=400)
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key})
    return Response({"error": "Invalid email or password"}, status=400)

# --- 2. SIGNUP (Sends OTP) ---
@api_view(['POST'])
def signup(request):
    email = request.data.get('email')
    password = request.data.get('password')
    
    if not email or not password:
        return Response({"error": "Email and password are required"}, status=400)
    
    if User.objects.filter(username=email, is_active=True).exists():
        return Response({"error": "Account already exists. Please log in."}, status=400)

    # Create an INACTIVE user for now (or fetch if they tried before but didn't verify)
    user, created = User.objects.get_or_create(username=email, email=email)
    user.set_password(password)
    user.is_active = False 
    user.save()

    # Generate and save OTP
    otp_code = str(random.randint(100000, 999999))
    OTPRecord.objects.update_or_create(email=email, defaults={'otp': otp_code})
    
    try:
        send_mail(
            'Verify your Downloader Pro account',
            f'Your signup verification code is: {otp_code}\n\nDo not share this code with anyone.',
            settings.EMAIL_HOST_USER,
            [email],
            fail_silently=False,
        )
        return Response({"message": "OTP sent"})
    except Exception as e:
        return Response({"error": "Failed to send email. Check your Google App Password."}, status=500)

# --- 3. VERIFY SIGNUP OTP ---
@api_view(['POST'])
def verify_signup(request):
    email = request.data.get('email')
    otp = request.data.get('otp')
    
    try:
        record = OTPRecord.objects.get(email=email, otp=otp)
        user = User.objects.get(username=email)
        
        # Activate account and delete OTP
        user.is_active = True
        user.save()
        record.delete()
        
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key})
    except (OTPRecord.DoesNotExist, User.DoesNotExist):
        return Response({"error": "Invalid code"}, status=400)

# --- 4. GOOGLE AUTH ---
@api_view(['POST'])
def google_login(request):
    token = request.data.get('credential')
    try:
        idinfo = id_token.verify_oauth2_token(
            token, 
            google_requests.Request(), 
            '1035311679494-tv1cpt4matpc8419sphkhlo8urtc6ie4.apps.googleusercontent.com'
        )
        email = idinfo['email']
        
        user, created = User.objects.get_or_create(username=email, email=email)
        user.is_active = True # Google users are instantly verified
        user.save()
        
        django_token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": django_token.key})
    except ValueError:
        return Response({"error": "Invalid Google token"}, status=400)

# --- 5. HISTORY VIEW ---
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_history(request):
    history = DownloadHistory.objects.filter(user=request.user).order_by('-downloaded_at')
    data = [
        {
            "title": item.video_title,
            "url": item.youtube_url,
            "format": item.format_type,
            "date": item.downloaded_at.strftime("%Y-%m-%d %H:%M")
        } for item in history
    ]
    return Response(data)

# --- 6. DOWNLOADER VIEWS ---
class DeleteOnCloseFile:
    def __init__(self, file_path):
        self.file = open(file_path, 'rb')
        self.file_path = file_path
    def read(self, *args, **kwargs):
        return self.file.read(*args, **kwargs)
    def close(self):
        self.file.close()
        if os.path.exists(self.file_path):
            os.remove(self.file_path)

def cleanup_old_files():
    os.makedirs('downloads', exist_ok=True)
    files = glob.glob('downloads/*')
    for f in files:
        try:
            os.remove(f)
        except OSError:
            pass

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def download_video(request):
    cleanup_old_files()

    url = request.data.get('url')
    format_type = request.data.get('format')
    
    if not url:
        return Response({"error": "URL is required"}, status=400)

    ydl_opts = {'outtmpl': 'downloads/%(title)s.%(ext)s'}

    if format_type == 'mp3':
        ydl_opts.update({
            'format': 'bestaudio/best',
            'postprocessors': [{'key': 'FFmpegExtractAudio', 'preferredcodec': 'mp3', 'preferredquality': '192'}],
        })
    else:
        ydl_opts.update({
            'format': 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
            'merge_output_format': 'mp4',
        })

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            file_path = ydl.prepare_filename(info)
            title = info.get('title', 'Unknown Video')
            
            if format_type == 'mp3':
                file_path = file_path.rsplit('.', 1)[0] + '.mp3'

            DownloadHistory.objects.create(
                user=request.user,
                youtube_url=url,
                video_title=title,
                format_type=format_type.upper()
            )

            file_wrapper = DeleteOnCloseFile(file_path)
            filename = os.path.basename(file_path)
            return FileResponse(file_wrapper, as_attachment=True, filename=filename)
            
    except Exception as e:
        return Response({"error": str(e)}, status=500)