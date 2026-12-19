import datetime
import re

from rest_framework import serializers

SQL_INT_MAX = 2147483647


class StrictCharField(serializers.CharField):
    def __init__(self, **kwargs):
        super().__init__(trim_whitespace=False, **kwargs)

    def to_internal_value(self, data):
        if not isinstance(data, str):
            self.fail("invalid")
        return super().to_internal_value(data)


class StrictIntegerField(serializers.IntegerField):
    def to_internal_value(self, data):
        if type(data) is not int:
            self.fail("invalid")
        return data


class QueryIntegerField(serializers.IntegerField):
    def to_internal_value(self, data):
        if not re.fullmatch(r"[0-9]+", data):
            self.fail("invalid")
        return super().to_internal_value(data)


class QueryPriceField(serializers.DecimalField):
    def __init__(self, **kwargs):
        super().__init__(max_digits=12, decimal_places=2, **kwargs)

    def to_internal_value(self, data):
        if not re.fullmatch(r"[0-9]{1,10}(\.[0-9]{1,2})?", data):
            self.fail("invalid")
        return super().to_internal_value(data)


class IsoDateTextField(serializers.DateField):
    def to_internal_value(self, data):
        if not isinstance(data, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", data):
            self.fail("invalid", format="AAAA-MM-JJ")
        try:
            datetime.date.fromisoformat(data)
        except ValueError:
            self.fail("invalid", format="AAAA-MM-JJ")
        return data
