"""The core workflow end to end (B10): submit, match, route, decide."""

from __future__ import annotations

from conftest import (
    ADMIN,
    DEPARTMENT,
    REQUEST_BODY,
    STAFF,
    STUDENT,
    make_request,
    sign_in,
    sign_out,
)


def _candidate(req: dict) -> str:
    return req["match"]["candidates"][0]["uw_course_id"]


def test_creating_a_request_runs_matching_and_returns_a_draft(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    assert req["status"] == "draft"
    assert req["match"] is not None
    assert req["match"]["candidates"]
    assert req["submitted_at"] is None


def test_the_response_carries_a_catalog_entry_for_every_course_it_mentions(client):
    """The screens render a candidate's title and credits out of `uw_courses`."""
    sign_in(client, STUDENT)
    req = make_request(client)
    for candidate in req["match"]["candidates"]:
        entry = req["uw_courses"][candidate["uw_course_id"]]
        assert entry["title"]


def test_the_full_path_from_submit_to_decided(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    rid = req["id"]
    course = _candidate(req)

    sent = client.post(f"/api/requests/{rid}/submit").json()
    assert sent["status"] == "in_staff_review"
    assert sent["submitted_at"] is not None
    sign_out(client)

    sign_in(client, STAFF)
    assert [r["id"] for r in client.get("/api/staff/requests").json()] == [rid]
    forwarded = client.post(f"/api/requests/{rid}/forward", json={"note": "Confirm graph coverage."}).json()
    assert forwarded["status"] == "with_department"
    assert forwarded["forward_note"] == "Confirm graph coverage."
    sign_out(client)

    sign_in(client, DEPARTMENT)
    assert [r["id"] for r in client.get("/api/department/requests").json()] == [rid]
    decided = client.post(f"/api/requests/{rid}/decision", json={
        "outcome": "equivalent",
        "uw_course_ids": [course],
        "note": "Outcomes line up with our course.",
        "save_rule": False,
    }).json()
    assert decided["status"] == "decided"
    assert decided["decision"]["outcome"] == "equivalent"
    assert decided["decision"]["decided_by"] == "department"
    assert decided["decision"]["reused"] is False
    assert decided["uw_courses"][course]["title"]


def test_staff_can_send_a_request_back_for_more_information(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    rid = req["id"]
    client.post(f"/api/requests/{rid}/submit")
    sign_out(client)

    sign_in(client, STAFF)
    back = client.post(f"/api/requests/{rid}/request-info", json={"message": "Send the full syllabus."}).json()
    assert back["status"] == "needs_info"
    assert back["info_request"] == "Send the full syllabus."
    # It has left the staff queue until the student answers.
    assert client.get("/api/staff/requests").json() == []
    sign_out(client)

    sign_in(client, STUDENT)
    revised = client.put(f"/api/requests/{rid}", json=REQUEST_BODY).json()
    assert revised["status"] == "draft"
    assert revised["info_request"] is None


def test_an_equivalent_decision_must_name_a_course(client):
    sign_in(client, STUDENT)
    rid = make_request(client)["id"]
    client.post(f"/api/requests/{rid}/submit")
    sign_out(client)
    sign_in(client, STAFF)
    client.post(f"/api/requests/{rid}/forward", json={"note": "x"})
    sign_out(client)

    sign_in(client, DEPARTMENT)
    response = client.post(f"/api/requests/{rid}/decision", json={
        "outcome": "equivalent", "uw_course_ids": [], "note": "x", "save_rule": False,
    })
    assert response.status_code == 422


def test_a_decision_cannot_name_a_course_that_is_not_in_the_catalog(client):
    sign_in(client, STUDENT)
    rid = make_request(client)["id"]
    client.post(f"/api/requests/{rid}/submit")
    sign_out(client)
    sign_in(client, STAFF)
    client.post(f"/api/requests/{rid}/forward", json={"note": "x"})
    sign_out(client)

    sign_in(client, DEPARTMENT)
    response = client.post(f"/api/requests/{rid}/decision", json={
        "outcome": "equivalent", "uw_course_ids": ["COMP SCI 9999"], "note": "x", "save_rule": False,
    })
    assert response.status_code == 422
    assert "COMP SCI 9999" in response.json()["detail"]


def test_a_saved_rule_decides_the_next_identical_request(client):
    """The rule is precedent set by a person, reused; it is marked as reused so
    the student can see the ruling was not made fresh for them."""
    sign_in(client, STUDENT)
    first = make_request(client)
    course = _candidate(first)
    client.post(f"/api/requests/{first['id']}/submit")
    sign_out(client)
    sign_in(client, STAFF)
    client.post(f"/api/requests/{first['id']}/forward", json={"note": "x"})
    sign_out(client)
    sign_in(client, DEPARTMENT)
    client.post(f"/api/requests/{first['id']}/decision", json={
        "outcome": "equivalent", "uw_course_ids": [course], "note": "Accepted.", "save_rule": True,
    })
    sign_out(client)

    sign_in(client, STUDENT)
    second = make_request(client)
    decided = client.post(f"/api/requests/{second['id']}/submit").json()
    assert decided["status"] == "decided"
    assert decided["decision"]["reused"] is True
    assert decided["decision"]["uw_course_ids"] == [course]
    sign_out(client)

    sign_in(client, ADMIN)
    actions = [e["action"] for e in client.get("/api/admin/audit").json()]
    assert actions.count("decided") == 2


def test_an_unsupported_department_is_refused_with_a_usable_message(client):
    sign_in(client, STUDENT)
    response = client.post("/api/requests", json={**REQUEST_BODY, "department": "HISTORY"})
    assert response.status_code == 422
    assert "HISTORY" in response.json()["detail"]
