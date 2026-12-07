"""Graceful model failure (B15, T4.4).

The requirement is that the application "shows a useful message, it does not
crash". The stronger property these tests pin down is that it does not lose the
student's work either: a request typed out and submitted while the model is
down is still saved, still reaches staff, and can still be decided by hand.
"""

from __future__ import annotations

import pytest
from conftest import (
    ADMIN,
    REQUEST_BODY,
    STAFF,
    STUDENT,
    sign_in,
    sign_out,
)

from app.matching.errors import MatchingUnavailable
from app.services import matching as matching_service


@pytest.fixture
def model_down(monkeypatch):
    """Make every call into the matching module fail the way a timeout does."""

    def boom(*_args, **_kwargs):
        raise MatchingUnavailable("the model timed out after one retry")

    monkeypatch.setattr(matching_service, "match_course", boom)


@pytest.fixture
def model_broken(monkeypatch):
    """Make the matching module raise something nobody planned for."""

    def boom(*_args, **_kwargs):
        raise RuntimeError("an unanticipated bug inside the matching module")

    monkeypatch.setattr(matching_service, "match_course", boom)


def test_an_unavailable_model_still_saves_the_request(client, model_down):
    sign_in(client, STUDENT)
    response = client.post("/api/requests", json=REQUEST_BODY)
    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "ai_pending"
    assert body["match"] is None
    assert body["syllabus_text"] == REQUEST_BODY["syllabus_text"]


def test_an_unexpected_error_is_handled_the_same_way(client, model_broken):
    """A bug inside the matching module must not cost the student their typing."""
    sign_in(client, STUDENT)
    response = client.post("/api/requests", json=REQUEST_BODY)
    assert response.status_code == 201
    assert response.json()["status"] == "ai_pending"


def test_an_ai_pending_request_reaches_staff_without_being_submitted(client, model_down):
    """It is already in the staff queue: there is no AI suggestion for the
    student to review first, so waiting on them would strand it."""
    sign_in(client, STUDENT)
    req = client.post("/api/requests", json=REQUEST_BODY).json()
    sign_out(client)

    sign_in(client, STAFF)
    queue = client.get("/api/staff/requests").json()
    assert [r["id"] for r in queue] == [req["id"]]
    assert queue[0]["match"] is None


def test_staff_can_route_an_ai_pending_request_by_hand(client, model_down):
    sign_in(client, STUDENT)
    rid = client.post("/api/requests", json=REQUEST_BODY).json()["id"]
    sign_out(client)

    sign_in(client, STAFF)
    forwarded = client.post(f"/api/requests/{rid}/forward", json={"note": "No AI result; please read it."})
    assert forwarded.status_code == 200
    assert forwarded.json()["status"] == "with_department"


def test_the_audit_log_records_that_there_was_no_suggestion(client, model_down):
    """`null` and "the model was unsure" are different facts for an auditor.

    An `ai_pending` request is already with staff, so the first event on it is
    staff routing it, not the student submitting it.
    """
    sign_in(client, STUDENT)
    rid = client.post("/api/requests", json=REQUEST_BODY).json()["id"]
    sign_out(client)

    sign_in(client, STAFF)
    client.post(f"/api/requests/{rid}/forward", json={"note": "No AI result; please read it."})
    sign_out(client)

    sign_in(client, ADMIN)
    events = client.get("/api/admin/audit").json()
    assert [e["action"] for e in events] == ["forwarded"]
    assert events[0]["ai"] is None


def test_a_student_cannot_edit_or_submit_a_pending_request(client, model_down):
    """It is in the staff queue, so it is out of the student's hands, exactly
    like one they sent for review themselves."""
    sign_in(client, STUDENT)
    rid = client.post("/api/requests", json=REQUEST_BODY).json()["id"]
    assert client.put(f"/api/requests/{rid}", json=REQUEST_BODY).status_code == 409
    assert client.post(f"/api/requests/{rid}/submit").status_code == 409


def test_the_recovery_path_puts_a_pending_request_back_on_track(client, monkeypatch):
    """Staff hand it back, the student revises, and by then the model answers."""

    def boom(*_args, **_kwargs):
        raise MatchingUnavailable("down")

    monkeypatch.setattr(matching_service, "match_course", boom)
    sign_in(client, STUDENT)
    rid = client.post("/api/requests", json=REQUEST_BODY).json()["id"]
    sign_out(client)

    sign_in(client, STAFF)
    sent_back = client.post(f"/api/requests/{rid}/request-info", json={"message": "Resend the syllabus."})
    assert sent_back.json()["status"] == "needs_info"
    sign_out(client)

    monkeypatch.undo()
    sign_in(client, STUDENT)
    revised = client.put(f"/api/requests/{rid}", json=REQUEST_BODY).json()
    assert revised["status"] == "draft"
    assert revised["match"] is not None
