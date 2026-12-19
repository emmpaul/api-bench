FROM python:3.14-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.13.12 /uv /bin/
ENV UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev
COPY . .
RUN python -m compileall -q config portal

FROM python:3.14-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgssapi-krb5-2 libkrb5-3 libltdl7 libodbc2 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system app
WORKDIR /app
COPY --from=build /app ./
ENV PATH=/app/.venv/bin:$PATH PYTHONUNBUFFERED=1
USER app
EXPOSE 5005
CMD ["python", "-m", "gunicorn", "config.wsgi"]
