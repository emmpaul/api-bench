from rest_framework.exceptions import ParseError
from rest_framework.parsers import JSONParser


class BoundedDepthJSONParser(JSONParser):
    def parse(self, stream, media_type=None, parser_context=None):
        try:
            return super().parse(stream, media_type, parser_context)
        except RecursionError as error:
            raise ParseError("JSON trop imbriqué.") from error
