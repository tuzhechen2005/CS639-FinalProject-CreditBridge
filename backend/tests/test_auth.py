"""Sign-in, sign-out and session behaviour."""

from __future__ import annotations

from conftest import ADMIN, PASSWORD, STUDENT, sign_in


def test_login_sets_a_session_and_me_returns_the_user(client):
    sign_in(client, STUDENT)
    body = client.get("/api/auth/me").json()
    assert body["email"] == STUDENT
    assert body["role"] == "student"
    assert body["student_id"] == "S-20931"


def test_a_wrong_password_is_rejected(client):
    response = client.post("/api/auth/login", json={"email": STUDENT, "password": "not-it"})
    assert response.status_code == 401


def test_an_unknown_email_gives_the_same_answer_as_a_wrong_password(client):
    """The two must be indistinguishable, or the endpoint enumerates accounts."""
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.edu", "password": PASSWORD})
    wrong = client.post("/api/auth/login", json={"email": STUDENT, "password": "not-it"})
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json()["detail"] == wrong.json()["detail"]


def test_the_session_cookie_is_http_only(client):
    """A stored syllabus that ever managed to inject a script must not be able
    to read the session token."""
    response = client.post("/api/auth/login", json={"email": STUDENT, "password": PASSWORD})
    cookie_header = response.headers["set-cookie"].lower()
    assert "httponly" in cookie_header
    assert "samesite=lax" in cookie_header


def test_every_endpoint_needs_a_session(client):
    for method, path in [
        ("get", "/api/requests"),
        ("get", "/api/staff/requests"),
        ("get", "/api/department/requests"),
        ("get", "/api/admin/audit"),
        ("get", "/api/auth/me"),
    ]:
        assert getattr(client, method)(path).status_code == 401, path


def test_health_is_the_only_endpoint_that_does_not(client):
    assert client.get("/api/health").status_code == 200


def test_logout_ends_the_session(client):
    sign_in(client, ADMIN)
    assert client.get("/api/auth/me").status_code == 200
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401
