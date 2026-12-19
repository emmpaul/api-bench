<?php

namespace App\Database;

use Illuminate\Container\Attributes\Database;
use stdClass;

class CoreProcedures
{
    public function __construct(#[Database] private readonly CoreConnection $connection) {}

    /**
     * @param  array<string, mixed>  $parameters
     * @return list<stdClass>
     */
    public function read(string $procedure, array $parameters): array
    {
        return $this->connection->select($this->statement($procedure, $parameters), array_values($parameters));
    }

    /**
     * @param  array<string, mixed>  $parameters
     * @return list<stdClass>
     */
    public function write(string $procedure, array $parameters = []): array
    {
        return $this->connection->selectWithoutReplay($this->statement($procedure, $parameters), array_values($parameters));
    }

    /**
     * @param  array<string, mixed>  $parameters
     */
    private function statement(string $procedure, array $parameters): string
    {
        $assignments = array_map(fn (string $name): string => "@{$name} = ?", array_keys($parameters));

        return rtrim("EXEC app.{$procedure} ".implode(', ', $assignments));
    }
}
