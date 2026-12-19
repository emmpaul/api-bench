<?php

namespace Tests\Feature;

use App\Actions\Checkout\PlaceLockedOrder;
use App\Auth\PortalSession;
use App\Database\CoreConnection;
use App\Database\CoreProcedures;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use PDO;
use PDOException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class LostConnectionTest extends TestCase
{
    private int $calls = 0;

    /**
     * @return array<string, array{string, string}>
     */
    public static function losses(): array
    {
        return [
            'connexion TCP coupée' => ['08S01', 'SQLSTATE[08S01]: [Microsoft][ODBC Driver 18 for SQL Server]TCP Provider: Error code 0x2746'],
            'session tuée' => ['HY000', 'SQLSTATE[HY000]: [Microsoft][ODBC Driver 18 for SQL Server]Unspecified error occurred on SQL Server. Connection may have been terminated by the server.'],
        ];
    }

    #[DataProvider('losses')]
    public function test_a_lost_write_is_never_sent_twice(string $state, string $message): void
    {
        $this->failEveryCallWith($state, $message);

        $this->assertThrows(fn () => $this->app->make(CoreProcedures::class)->write('HoldOrder', ['token' => 't']), QueryException::class);

        $this->assertSame(1, $this->calls);
    }

    #[DataProvider('losses')]
    public function test_a_lost_read_is_sent_once_more(string $state, string $message): void
    {
        $this->failEveryCallWith($state, $message);

        $this->assertThrows(fn () => $this->app->make(CoreProcedures::class)->read('GetBalance', ['token' => 't']), QueryException::class);

        $this->assertSame(2, $this->calls);
    }

    public function test_a_deadlock_never_replays_a_locked_purchase(): void
    {
        $this->failEveryCallWith('40001', 'SQLSTATE[40001]: Transaction (Process ID 60) was deadlocked on lock resources with another process and has been chosen as the deadlock victim. Rerun the transaction.');

        $this->assertThrows(
            fn () => $this->app->make(PlaceLockedOrder::class)->handle(new PortalSession('1', 't', 3, '0.00'), 'essai-0001', 'tok_ok'),
            QueryException::class,
        );

        $this->assertSame(1, $this->calls);
    }

    private function failEveryCallWith(string $state, string $message): void
    {
        $pdo = $this->createStub(PDO::class);
        $pdo->method('beginTransaction')->willReturn(true);
        $pdo->method('inTransaction')->willReturn(true);
        $pdo->method('prepare')->willReturnCallback(function () use ($state, $message): never {
            $this->calls++;
            $failure = new PDOException($message);
            $failure->errorInfo = [$state, 0, $message];

            throw $failure;
        });

        DB::extend('core', fn (): CoreConnection => new CoreConnection($pdo, 'bench_core', '', ['driver' => 'sqlsrv', 'name' => 'core']));
    }
}
