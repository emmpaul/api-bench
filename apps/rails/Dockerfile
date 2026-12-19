FROM ruby:4.0.10-slim AS base
WORKDIR /app
RUN apt-get update -qq \
    && apt-get install --no-install-recommends -y libjemalloc2 \
    && ln -s /usr/lib/$(uname -m)-linux-gnu/libjemalloc.so.2 /usr/local/lib/libjemalloc.so \
    && rm -rf /var/lib/apt/lists/*
ENV RAILS_ENV=production \
    BUNDLE_DEPLOYMENT=1 \
    BUNDLE_PATH=/usr/local/bundle \
    BUNDLE_WITHOUT=development:test

FROM base AS build
RUN apt-get update -qq \
    && apt-get install --no-install-recommends -y build-essential libyaml-dev pkg-config
COPY .ruby-version Gemfile Gemfile.lock ./
RUN bundle install \
    && rm -rf ~/.bundle "$BUNDLE_PATH"/ruby/*/cache \
    && bundle exec bootsnap precompile -j 1 --gemfile
COPY . .
RUN bundle exec bootsnap precompile -j 1 app/ config/

FROM base
RUN useradd --system --create-home app
COPY --from=build /usr/local/bundle /usr/local/bundle
COPY --from=build --chown=app /app ./
ENV LD_PRELOAD=/usr/local/lib/libjemalloc.so \
    FREETDSCONF=/app/config/freetds.conf
USER app
EXPOSE 5006
CMD ["bundle", "exec", "puma", "-C", "config/puma.rb"]
