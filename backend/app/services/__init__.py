"""Business logic shared by the routers.

Routers stay thin: they check the role, call one of these functions, and
serialise. Anything that two roles both need to do correctly lives here, so the
two paths cannot drift apart.
"""
