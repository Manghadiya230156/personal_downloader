# Use a lightweight Python image
FROM python:3.12-slim

# Install system dependencies including FFmpeg for yt-dlp
RUN apt-get update && apt-get install -y \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js (needed to build the React frontend)
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs

# Set working directory
WORKDIR /app

# Install Python backend dependencies
COPY Backend/requirements.txt ./Backend/
RUN pip install --no-cache-dir -r Backend/requirements.txt
RUN pip install gunicorn

# Build the React frontend
COPY frontend/ ./frontend/
WORKDIR /app/frontend
RUN npm install
RUN npm run build

# Move back to root and copy the rest of the backend code
WORKDIR /app
COPY Backend/ ./Backend/

# Expose Render's required port
EXPOSE 8000

# Run migrations and start Gunicorn
CMD python Backend/manage.py migrate && \
    cd Backend && \
    gunicorn core.wsgi:application --bind 0.0.0.0:8000 --workers 2git add Dockerfile