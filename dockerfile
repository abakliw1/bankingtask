# ---------- 1. build stage ----------
FROM python:3.11-slim AS build

ENV PYTHONUNBUFFERED=1 \
    POETRY_VERSION=1.8.2 \
    # install Poetry under /opt/poetry and expose it on the PATH
    POETRY_HOME=/opt/poetry \
    PATH="/opt/poetry/bin:${PATH}"

# Install Poetry at build time (no virtualenvs inside container)
RUN apt-get update -qq && apt-get install --no-install-recommends -y curl build-essential \
    && curl -sSL https://install.python-poetry.org | python - \
    && apt-get purge -y curl build-essential && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY . .

# Tell Poetry to put packages in the global site-packages (no nested venv)
RUN poetry config virtualenvs.create false

# Install deps only once; will be cached unless pyproject/lock changes
RUN poetry install --no-interaction --no-ansi --no-root      

# ---------- 2. runtime stage ----------
FROM python:3.11-slim AS runtime

WORKDIR /app
COPY --from=build /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=build /usr/local/bin/ /usr/local/bin/
COPY --from=build /opt/poetry /opt/poetry
COPY --from=build /app /app

# Add Poetry to PATH
ENV PATH="/opt/poetry/bin:${PATH}"

# create receipts directory so the container always has a target volume
RUN mkdir -p /app/receipts

# default command: run the Python script directly
CMD [ "python", "server/readpdfReciets.py" ]