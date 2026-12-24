import math

from flask import abort, request

NESTED_FIELDS = {"recurrence", "target_days"}


def json_body():
    """Return the JSON request body, with blank text turned into None."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {}
    for key, value in data.items():
        if isinstance(value, (list, dict)) and key not in NESTED_FIELDS:
            abort(400, f"{key} has an invalid value")
        if isinstance(value, str) and not value.strip():
            data[key] = None
    return data


def number(value, name):
    try:
        result = float(value)
    except (TypeError, ValueError):
        result = math.nan
    if not math.isfinite(result):
        abort(400, f"{name} must be a number")
    return result
