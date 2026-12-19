<?php

namespace App\Actions\Catalog;

use Closure;
use Illuminate\Container\Attributes\Config;
use Illuminate\Contracts\Cache\Repository;

class CatalogCache
{
    public function __construct(
        private readonly Repository $cache,
        #[Config('portal.catalog_cache_seconds')] private readonly int $seconds,
    ) {}

    /**
     * @template T
     *
     * @param  list<mixed>  $key
     * @param  Closure(): T  $load
     * @return T
     */
    public function remember(array $key, Closure $load): mixed
    {
        return $this->seconds > 0
            ? $this->cache->remember(hash('xxh128', serialize($key)), $this->seconds, $load)
            : $load();
    }
}
