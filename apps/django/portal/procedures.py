from django.db import connection


def call(procedure, **parameters):
    given = {name: value for name, value in parameters.items() if value is not None}
    placeholders = ", ".join(f"@{name} = %s" for name in given)
    with connection.cursor() as cursor:
        cursor.execute(f"EXEC app.{procedure} {placeholders}", list(given.values()))
        columns = [column[0] for column in cursor.description]
        return [dict(zip(columns, row)) for row in cursor.fetchall()]


def call_single(procedure, **parameters):
    [row] = call(procedure, **parameters)
    return row
