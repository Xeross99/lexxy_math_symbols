Rails.application.routes.draw do
  resources :texts, only: [ :edit, :update ]
  root to: redirect { "/texts/#{Text.first.id}/edit" }
end
