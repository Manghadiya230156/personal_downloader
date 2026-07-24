from django.contrib import admin
from django.urls import path
from api import views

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