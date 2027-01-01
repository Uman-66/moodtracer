import os
import sys

os.environ.setdefault("CORS_ORIGINS", "http://localhost,capacitor://localhost,http://127.0.0.1")
os.environ.setdefault("APP_TIMEZONE", "UTC")
os.environ.setdefault("APP_ACCESS_TOKEN", "")

# Make sure 'app' package is importable.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import uvicorn


def start(data_dir=None):
    if data_dir:
        os.environ["MOODTRACER_DATA_DIR"] = str(data_dir)
    dd = os.environ.get("MOODTRACER_DATA_DIR", os.getcwd())
    os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(dd, "moodtracer.db")
    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=8000,
        loop="asyncio",
        http="h11",
        log_level="warning",
        access_log=False,
    )


if __name__ == "__main__":
    start()
