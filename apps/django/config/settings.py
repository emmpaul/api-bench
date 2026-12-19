from config import environment

DEBUG = False
ALLOWED_HOSTS = ["*"]

PORT = environment.integer("PORT", minimum=1, maximum=65535, default=5005)
CORE_DB_POOL = environment.integer("CORE_DB_POOL", minimum=3, maximum=1000, default=20)
PAYMENT_URL = environment.text("PAYMENT_URL").rstrip("/")
CHECKOUT_MODE = environment.choice("CHECKOUT_MODE", allowed=("hold", "lock"), default="hold")
CATALOG_CACHE_SECONDS = environment.integer(
    "CATALOG_CACHE_SECONDS", minimum=0, maximum=86400, default=0
)

INSTALLED_APPS = [
    "rest_framework",
    "portal",
]

MIDDLEWARE = [
    "django.middleware.common.CommonMiddleware",
]
APPEND_SLASH = False

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

DATABASE_CONNECTION_POOLING = False
DATABASES = {
    "default": {
        "ENGINE": "mssql",
        "HOST": environment.text("CORE_DB_HOST"),
        "PORT": environment.integer("CORE_DB_PORT", minimum=1, maximum=65535, default=1433),
        "USER": environment.text("CORE_DB_USER"),
        "PASSWORD": environment.text("CORE_DB_PASSWORD"),
        "NAME": environment.text("CORE_DB_DATABASE"),
        "CONN_MAX_AGE": None,
        "CONN_HEALTH_CHECKS": False,
        "OPTIONS": {
            "python_driver": "mssql_python",
            "extra_params": "TrustServerCertificate=yes",
        },
    }
}

if CATALOG_CACHE_SECONDS > 0:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "TIMEOUT": CATALOG_CACHE_SECONDS,
            "OPTIONS": {"MAX_ENTRIES": 5000},
        }
    }
else:
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.dummy.DummyCache"}}

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["portal.authentication.SessionTokenAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_PARSER_CLASSES": ["portal.parsers.BoundedDepthJSONParser"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_CONTENT_NEGOTIATION_CLASS": "portal.negotiation.JsonOnlyNegotiation",
    "EXCEPTION_HANDLER": "portal.errors.exception_handler",
    "UNAUTHENTICATED_USER": None,
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "WARNING"},
    "loggers": {
        "django": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "django.request": {"level": "ERROR"},
    },
}

LANGUAGE_CODE = "fr"
USE_I18N = False
TIME_ZONE = "UTC"
USE_TZ = True
