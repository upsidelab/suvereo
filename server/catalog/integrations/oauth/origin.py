import ipaddress
import re
from urllib.parse import urlsplit

from django.core.exceptions import ImproperlyConfigured

_DEFAULT_PORTS = {"http": 80, "https": 443}

_NETLOC = re.compile(r"(?P<host>\[[0-9a-f:.]+\]|[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.?)(?::(?P<port>[0-9]{0,5}))?")


# Written as browsers send the Origin header it is compared with.
def panel_origin(value: str) -> str:
    if not value:
        return ""
    try:
        origin = _origin(value)
    except ValueError:
        origin = ""
    if not origin:
        raise ImproperlyConfigured(
            "ECL_OAUTH_FRONTEND_URL must be the panel's origin as browsers write it, such as "
            "https://suvereo.example.com: an ASCII host (a non-ASCII domain in its xn-- form), "
            "IPv4 as four numbers, IPv6 in brackets."
        )
    return origin


def _origin(value: str) -> str:
    if not (value.isascii() and value.isprintable()):
        return ""
    parts = urlsplit(value)
    scheme = parts.scheme.lower()
    netloc = _NETLOC.fullmatch(parts.netloc.lower())
    if scheme not in _DEFAULT_PORTS or not netloc or parts.path not in ("", "/") or parts.query or parts.fragment:
        return ""
    host = _browser_host(netloc["host"])
    port = int(netloc["port"] or _DEFAULT_PORTS[scheme])
    if port > 65535:
        return ""
    return f"{scheme}://{host}" if port == _DEFAULT_PORTS[scheme] else f"{scheme}://{host}:{port}"


def _browser_host(host: str) -> str:
    if host.startswith("["):
        return f"[{_ipv6_in_hex(ipaddress.IPv6Address(host[1:-1]))}]"
    last_label = host.rstrip(".").rpartition(".")[2]
    if last_label.isdigit() or last_label.startswith("0x"):
        ipaddress.IPv4Address(host)
    return host


def _ipv6_in_hex(address: ipaddress.IPv6Address) -> str:
    pieces = [f"{int.from_bytes(address.packed[i : i + 2], 'big'):x}" for i in range(0, 16, 2)]
    zero_runs = [
        (start, end)
        for start in range(8)
        for end in range(start + 2, 9)
        if all(piece == "0" for piece in pieces[start:end])
    ]
    if not zero_runs:
        return ":".join(pieces)
    start, end = max(zero_runs, key=lambda run: (run[1] - run[0], -run[0]))
    return ":".join(pieces[:start]) + "::" + ":".join(pieces[end:])
