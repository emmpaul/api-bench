from config import settings

WORKERS = 2
RECOVERY_CONNECTIONS = 1 if settings.CHECKOUT_MODE == "hold" else 0

bind = f"0.0.0.0:{settings.PORT}"
worker_class = "gthread"
workers = WORKERS
threads = (settings.CORE_DB_POOL - RECOVERY_CONNECTIONS) // WORKERS
keepalive = 75
limit_request_line = 8190
worker_tmp_dir = "/dev/shm"
control_socket_disable = True
loglevel = "warning"


def post_worker_init(worker):
    if settings.CHECKOUT_MODE == "hold":
        from portal.recovery import OrderRecovery

        worker.order_recovery = OrderRecovery()
        worker.order_recovery.start()


def worker_exit(server, worker):
    if hasattr(worker, "order_recovery"):
        worker.order_recovery.stop()
