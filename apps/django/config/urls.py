from django.urls import path

from portal import errors, views

urlpatterns = [
    path("ping", views.PingView.as_view()),
    path("sessions", views.SessionsView.as_view()),
    path("categories", views.CategoriesView.as_view()),
    path("products", views.ProductsView.as_view()),
    path("products/<str:product_id>", views.ProductView.as_view()),
    path("cart", views.CartView.as_view()),
    path("checkout", views.CheckoutView.as_view()),
    path("orders/<str:number>", views.OrderView.as_view()),
    path("bookings", views.BookingsView.as_view()),
]

handler400 = errors.bad_request
handler404 = errors.route_not_found
handler500 = errors.server_error
