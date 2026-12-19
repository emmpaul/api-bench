<?php

namespace App\Database;

use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Database\SqlServerConnection;
use stdClass;

class CoreConnection extends SqlServerConnection
{
    private bool $mayReplay = true;

    /**
     * @param  list<mixed>  $bindings
     * @return list<stdClass>
     */
    public function selectWithoutReplay(string $query, array $bindings): array
    {
        $this->mayReplay = false;

        try {
            return $this->select($query, $bindings);
        } finally {
            $this->mayReplay = true;
        }
    }

    protected function tryAgainIfCausedByLostConnection(QueryException $e, $query, $bindings, Closure $callback)
    {
        if ($this->mayReplay) {
            return parent::tryAgainIfCausedByLostConnection($e, $query, $bindings, $callback);
        }

        if ($this->causedByLostConnection($e->getPrevious())) {
            $this->disconnect();
        }

        throw $e;
    }
}
