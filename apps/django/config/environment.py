import os

from django.core.exceptions import ImproperlyConfigured


def text(name):
    value = os.environ.get(name, "")
    if not value:
        raise ImproperlyConfigured(f"{name} est obligatoire.")
    return value


def integer(name, *, minimum, maximum, default=None):
    raw = os.environ.get(name, "")
    if not raw and default is not None:
        return default
    if not (raw.isascii() and raw.isdecimal() and minimum <= int(raw) <= maximum):
        raise ImproperlyConfigured(
            f"{name} doit être un entier de {minimum} à {maximum} : {raw!r}."
        )
    return int(raw)


def choice(name, *, allowed, default):
    value = os.environ.get(name) or default
    if value not in allowed:
        raise ImproperlyConfigured(
            f"{name} doit valoir {' ou '.join(allowed)} : {value!r}."
        )
    return value
