FROM python:3.11-slim@sha256:07d4824036af339fa1b6ef769cc99d9c10a141769538b52b3b597c84f7a7b535

ARG INSTALL_MODEL_DEPENDENCIES=false

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV MODEL_CONFIG_PATH=/workspace/configs/models.json
ENV MODEL_CACHE_DIR=/models/cache

WORKDIR /workspace/model-service

COPY model-service/requirements.lock ./requirements.lock
COPY model-service/requirements-fake.lock ./requirements-fake.lock

RUN if [ "$INSTALL_MODEL_DEPENDENCIES" = "true" ]; then \
        pip install --no-cache-dir --default-timeout=300 --retries=10 \
        --require-hashes -r requirements.lock; \
    else \
        pip install --no-cache-dir --default-timeout=300 --retries=10 \
        --require-hashes -r requirements-fake.lock; \
    fi

COPY model-service/app ./app
COPY configs /workspace/configs

RUN mkdir -p /models/cache

EXPOSE 8001

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
