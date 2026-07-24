from django.contrib import admin
from .models import DownloadHistory

@admin.register(DownloadHistory)
class DownloadHistoryAdmin(admin.ModelAdmin):
    list_display = ('user', 'video_title', 'format_type', 'downloaded_at')
    list_filter = ('format_type', 'user', 'downloaded_at')
    search_fields = ('video_title', 'youtube_url', 'user__username')