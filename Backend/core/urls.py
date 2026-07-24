from django.contrib import admin
from django.urls import path
from api import views
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.http import HttpResponse, Http404
import os
import mimetypes

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # --- The New 3-Way Authentication Routes ---
    path('api/login/', views.login_view),
    path('api/signup/', views.signup),
    path('api/verify-signup/', views.verify_signup),
    path('api/google-login/', views.google_login),
    
    # --- App Routes ---
    path('api/history/', views.get_history),
    path('api/download/', views.download_video),
]

def serve_react(request, path=''):
    dist_dir = os.path.join(settings.BASE_DIR, '../frontend/dist')
    file_path = os.path.join(dist_dir, path)
    
    # Serve static assets (JS, CSS, images) if they exist, otherwise fallback to index.html
    if path and os.path.exists(file_path) and os.path.isfile(file_path):
        pass
    else:
        file_path = os.path.join(dist_dir, 'index.html')
        
    if os.path.exists(file_path):
        content_type, _ = mimetypes.guess_type(file_path)
        with open(file_path, 'rb') as f:
            return HttpResponse(f.read(), content_type=content_type or 'text/html')
    raise Http404("Frontend build not found")

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),  # Keep all your API routes intact
    
    # Catch-all route to serve the React frontend (must be at the very bottom)
    re_path(r'^(?P<path>.*)$', serve_react),
]