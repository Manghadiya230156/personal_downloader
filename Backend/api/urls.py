from django.urls import path
from . import views

urlpatterns = [
    path('login/', views.login_view, name='login'),
    path('signup/', views.signup, name='signup'),
    path('verify-signup/', views.verify_signup, name='verify_signup'),
    path('google-login/', views.google_login, name='google_login'),
    path('history/', views.get_history, name='history'),
    path('download/', views.download_video, name='download'),
]