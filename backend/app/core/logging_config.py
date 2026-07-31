# ============================================================
# logging_config.py
# Central logging setup.
#
# FIX (L-4): the backend used bare print() calls in eleven places. On Render
# (and under gunicorn/uvicorn generally) those bypass the logging pipeline
# entirely - no level, no timestamp, no module name, and no way to filter or
# raise/lower verbosity per environment. Everything now routes through the
# stdlib logging module.
# ============================================================

import logging
import os
import sys


def configure_logging() -> None:
    """
    Configure root logging once, at application startup.

    Level is read from LOG_LEVEL (default INFO) so production can be quieted
    or a specific deploy can be turned up to DEBUG without a code change.
    """

    level_name = os.getenv("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)

    root = logging.getLogger()

    # Uvicorn installs its own handlers; adding ours unconditionally would
    # double every line. Only configure if nothing is set up yet.
    if not root.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(
            logging.Formatter(
                "%(asctime)s %(levelname)-8s %(name)s - %(message)s",
                datefmt="%Y-%m-%dT%H:%M:%S%z",
            )
        )
        root.addHandler(handler)

    root.setLevel(level)
