import os
import sys

os.environ.setdefault("CORS_ORIGINS", "http://localhost,capacitor://localhost,http://127.0.0.1")
os.environ.setdefault("APP_TIMEZONE", "UTC")
os.environ.setdefault("APP_ACCESS_TOKEN", "")

# Make sure 'app' package is importable.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import uvicorn

_server = None


def start(data_dir=None):
    global _server
    if data_dir:
        os.environ["MOODTRACER_DATA_DIR"] = str(data_dir)
    dd = os.environ.get("MOODTRACER_DATA_DIR", os.getcwd())
    os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(dd, "moodtracer.db")
    config = uvicorn.Config(
        "app.main:app",
        host="127.0.0.1",
        port=8000,
        loop="asyncio",
        http="h11",
        log_level="warning",
        access_log=False,
        timeout_keep_alive=5,
    )
    _server = uvicorn.Server(config)
    _server.run()


def stop():
    global _server
    if _server is not None:
        _server.should_exit = True


if __name__ == "__main__":
    start()
