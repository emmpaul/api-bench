Rails.application.routes.draw do
  whole_segment = %r{[^/]+}

  scope format: false do
    get "ping", to: "pings#show"
    resources :sessions, only: :create
    resources :categories, only: :index
    resources :products, only: %i[ index show ], constraints: { id: whole_segment }
    put "cart", to: "carts#update"
    post "checkout", to: "checkouts#create"
    resources :orders, only: :show, param: :number, constraints: { number: whole_segment }
    resources :bookings, only: :create
  end
end
