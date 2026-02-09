# Use an official lightweight Python image.
# https://hub.docker.com/_/python
FROM python:3.11-slim

# Allow statements and log messages to immediately appear in the logs
ENV PYTHONUNBUFFERED True
ENV DOCKER_ENV True

# Copy local code to the container image.
ENV APP_HOME /app
WORKDIR $APP_HOME
COPY . ./

# Install production dependencies if you had any (e.g. requirements.txt)
# RUN pip install --no-cache-dir -r requirements.txt

# Run the web service on container startup.
# The default port is 8080, but can be overridden by the PORT env var.
CMD ["python", "server.py"]
