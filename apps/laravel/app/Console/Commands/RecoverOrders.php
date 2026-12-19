<?php

namespace App\Console\Commands;

use App\Actions\Checkout\RecoverOpenOrders;
use App\Enums\CheckoutMode;
use Illuminate\Console\Command;
use Illuminate\Container\Attributes\Config;
use Illuminate\Support\Sleep;
use Throwable;

class RecoverOrders extends Command
{
    private const int INTERVAL_SECONDS = 5;

    protected $signature = 'orders:recover';

    protected $description = 'Tranche les commandes restées en attente, toutes les 5 secondes, en mode hold';

    private bool $isRunning = true;

    public function handle(RecoverOpenOrders $recoverOpenOrders, #[Config('portal.checkout_mode')] CheckoutMode $mode): int
    {
        if ($mode !== CheckoutMode::Hold) {
            return self::SUCCESS;
        }

        $this->trap([SIGTERM, SIGINT, SIGQUIT], function (): void {
            $this->isRunning = false;
        });

        while ($this->isRunning) {
            try {
                $recoverOpenOrders->handle();
            } catch (Throwable $exception) {
                report($exception);
            }

            Sleep::for(self::INTERVAL_SECONDS)->seconds();
        }

        return self::SUCCESS;
    }
}
