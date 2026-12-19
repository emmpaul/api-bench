import datetime

from rest_framework import status
from rest_framework.exceptions import ParseError
from rest_framework.response import Response
from rest_framework.views import APIView

from portal import catalog, orders, procedures
from portal.cart import replace_cart
from portal.errors import PaymentDeclined, ProductNotFound, VoucherAlreadyBooked, refusal
from portal.fields import StrictCharField
from portal.serializers import (
    BookingRequestSerializer,
    BookingSerializer,
    CartRequestSerializer,
    CartSerializer,
    CheckoutRequestSerializer,
    LangQuerySerializer,
    OrderSerializer,
    ProductListQuerySerializer,
    ProductQuerySerializer,
    SessionRequestSerializer,
    SessionSerializer,
)


def validated(serializer_class, data):
    serializer = serializer_class(data=data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def validated_body(serializer_class, request):
    data = request.data
    if not request.body:
        raise ParseError
    return validated(serializer_class, data)


def validated_query(serializer_class, request, **path_parameters):
    return validated(serializer_class, {**request.query_params.dict(), **path_parameters})


class PublicView(APIView):
    authentication_classes = []
    permission_classes = []


class PingView(PublicView):
    def get(self, request):
        return Response({"status": "ok"})


class SessionsView(PublicView):
    client_key = StrictCharField(max_length=64)

    def post(self, request):
        client_key = self.client_key.run_validation(request.headers.get("X-Client-Key", ""))
        body = validated_body(SessionRequestSerializer, request)
        session = procedures.call_single(
            "EnterCode", code=body["code"], client_key=client_key, on_date=body["date"]
        )
        if session["outcome"] != "ok":
            raise refusal(session["outcome"])
        session["expires_at"] = session["expires_at"].replace(tzinfo=datetime.UTC)
        return Response(SessionSerializer(session).data, status=status.HTTP_201_CREATED)


class CategoriesView(PublicView):
    def get(self, request):
        query = validated_query(LangQuerySerializer, request)
        return Response(catalog.list_categories(query["lang"]))


class ProductsView(APIView):
    def get(self, request):
        query = validated_query(ProductListQuerySerializer, request)
        return Response(catalog.list_products(request.user.catalog_id, query))


class ProductView(APIView):
    def get(self, request, product_id):
        query = validated_query(ProductQuerySerializer, request, id=product_id)
        product = catalog.find_product(request.user.catalog_id, query["id"], query["lang"])
        if product is None:
            raise ProductNotFound
        return Response(product)


class CartView(APIView):
    def put(self, request):
        body = validated_body(CartRequestSerializer, request)
        return Response(CartSerializer(replace_cart(request.user, body["lines"])).data)


class CheckoutView(APIView):
    def post(self, request):
        body = validated_body(CheckoutRequestSerializer, request)
        order, is_replay = orders.checkout(
            request.user.token, body["attemptKey"], body["paymentToken"]
        )
        if order["status"] == "declined":
            raise PaymentDeclined
        if order["status"] == "pending":
            response_status = status.HTTP_202_ACCEPTED
        elif is_replay:
            response_status = status.HTTP_200_OK
        else:
            response_status = status.HTTP_201_CREATED
        return Response(OrderSerializer(order).data, status=response_status)


class OrderView(APIView):
    def get(self, request, number):
        return Response(OrderSerializer(orders.read_order(request.user.token, number)).data)


class BookingsView(APIView):
    def post(self, request):
        body = validated_body(BookingRequestSerializer, request)
        booking = procedures.call_single(
            "BookVoucher", token=request.user.token, on_date=body["date"]
        )
        match booking["outcome"]:
            case "booked":
                response_status = status.HTTP_201_CREATED
            case "replay":
                response_status = status.HTTP_200_OK
            case "refused":
                raise VoucherAlreadyBooked
            case outcome:
                raise refusal(outcome)
        return Response(BookingSerializer(booking).data, status=response_status)
