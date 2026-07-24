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
COPY backend/requirements.txt ./backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
RUN pip install gunicorn

# Build the React frontend
COPY frontend/ ./frontend/
WORKDIR /app/frontend
RUN npm install
RUN npm run build

# Move back to root and copy the rest of the backend code
WORKDIR /app
COPY backend/ ./backend/

# Expose Render's required port (Render automatically sets PORT, but 7860/8000 works for container mapping)
EXPOSE 8000

# Run migrations and start Gunicorn
CMD python backend/manage.py migrate && \
    cd backend && \
    gunicorn core.wsgi:application --bind 0.0.0.0:8000 --workers 2