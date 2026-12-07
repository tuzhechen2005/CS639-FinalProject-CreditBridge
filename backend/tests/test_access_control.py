"""Role and per-row access control (T8.3).

These are the tests that matter most for the threat model: a role check alone
is not access control, so each one asks whether a signed-in user of the wrong
kind can reach a *particular* row.
"""

from __future__ import annotations

from conftest import (
    ADMIN,
    DEPARTMENT,
    STAFF,
    STUDENT,
    STUDENT2,
    make_request,
    sign_in,
    sign_out,
)


def test_a_student_cannot_read_another_students_request(client):
    sign_in(client, STUDENT)
    mine = make_request(client)
    sign_out(client)

    sign_in(client, STUDENT2)
    response = client.get(f"/api/requests/{mine['id']}")
    # 404, not 403: a 403 would confirm the id exists.
    assert response.status_code == 404


def test_a_students_list_contains_only_their_own(client):
    sign_in(client, STUDENT)
    make_request(client)
    sign_out(client)

    sign_in(client, STUDENT2)
    assert client.get("/api/requests").json() == []


def test_staff_cannot_read_a_draft_the_student_has_not_sent(client):
    sign_in(client, STUDENT)
    draft = make_request(client)
    assert draft["status"] == "draft"
    sign_out(client)

    sign_in(client, STAFF)
    assert client.get(f"/api/requests/{draft['id']}").status_code == 404
    assert client.get("/api/staff/requests").json() == []


def test_a_department_approver_cannot_read_another_departments_request(client):
    """The approver's department comes from their account, so the only way to
    test this is to move the request to a department they do not own."""
    sign_in(client, STUDENT)
    req = make_request(client)
    client.post(f"/api/requests/{req['id']}/submit")
    sign_out(client)

    sign_in(client, STAFF)
    client.post(f"/api/requests/{req['id']}/forward", json={"note": "Please confirm."})
    sign_out(client)

    # Move it out from under the COMP SCI approver.
    from app.db import SessionLocal
    from app.models import TransferRequest

    with SessionLocal() as db:
        row = db.get(TransferRequest, req["id"])
        row.department = "MATH"
        db.commit()

    sign_in(client, DEPARTMENT)
    assert client.get(f"/api/requests/{req['id']}").status_code == 404
    assert client.get("/api/department/requests").json() == []


def test_a_student_cannot_use_staff_or_department_or_admin_endpoints(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    rid = req["id"]
    assert client.get("/api/staff/requests").status_code == 403
    assert client.get("/api/department/requests").status_code == 403
    assert client.get("/api/admin/audit").status_code == 403
    assert client.post(f"/api/requests/{rid}/forward", json={"note": "x"}).status_code == 403
    assert client.post(f"/api/requests/{rid}/decision", json={
        "outcome": "equivalent", "uw_course_ids": ["COMP SCI 300"], "note": "x", "save_rule": False,
    }).status_code == 403


def test_staff_cannot_decide_a_request(client):
    """Staff route; departments decide. The split is the whole point of the workflow."""
    sign_in(client, STUDENT)
    req = make_request(client)
    client.post(f"/api/requests/{req['id']}/submit")
    sign_out(client)

    sign_in(client, STAFF)
    response = client.post(f"/api/requests/{req['id']}/decision", json={
        "outcome": "equivalent", "uw_course_ids": ["COMP SCI 300"], "note": "x", "save_rule": False,
    })
    assert response.status_code == 403


def test_an_admin_can_read_any_request(client):
    sign_in(client, STUDENT)
    draft = make_request(client)
    sign_out(client)

    sign_in(client, ADMIN)
    assert client.get(f"/api/requests/{draft['id']}").status_code == 200


def test_a_student_cannot_edit_a_request_under_review(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    client.post(f"/api/requests/{req['id']}/submit")
    from conftest import REQUEST_BODY

    response = client.put(f"/api/requests/{req['id']}", json=REQUEST_BODY)
    assert response.status_code == 409
