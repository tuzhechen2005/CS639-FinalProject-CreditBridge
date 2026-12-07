"""Administrator endpoints: catalog, flagged output, rules, audit log."""

from __future__ import annotations

from conftest import ADMIN, DEPARTMENT, STAFF, STUDENT, make_request, sign_in, sign_out


def _decide(client, rid: str | int, course: str, *, save_rule: bool = False) -> dict:
    """Walk one request all the way to a decision."""
    sign_in(client, STAFF)
    client.post(f"/api/requests/{rid}/forward", json={"note": "Please confirm."})
    sign_out(client)
    sign_in(client, DEPARTMENT)
    body = client.post(f"/api/requests/{rid}/decision", json={
        "outcome": "equivalent", "uw_course_ids": [course], "note": "Accepted.", "save_rule": save_rule,
    }).json()
    sign_out(client)
    return body


def test_the_catalog_is_loaded_at_startup(client):
    sign_in(client, ADMIN)
    catalog = client.get("/api/admin/catalog").json()
    comp_sci = next(d for d in catalog if d["code"] == "COMP SCI")
    assert comp_sci["loaded"] is True
    assert comp_sci["course_count"] == 138
    assert comp_sci["retrieved_at"] is not None


def test_reindexing_stamps_the_department(client):
    sign_in(client, ADMIN)
    assert client.get("/api/admin/catalog").json()[0]["indexed_at"] is None
    reindexed = client.post("/api/admin/catalog/COMP%20SCI/reindex").json()
    assert reindexed["indexed_at"] is not None
    assert reindexed["course_count"] == 138


def test_reindexing_an_unknown_department_is_a_404(client):
    sign_in(client, ADMIN)
    assert client.post("/api/admin/catalog/HISTORY/reindex").status_code == 404


def test_the_audit_log_records_every_step_newest_first(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    course = req["match"]["candidates"][0]["uw_course_id"]
    client.post(f"/api/requests/{req['id']}/submit")
    sign_out(client)
    _decide(client, req["id"], course)

    sign_in(client, ADMIN)
    events = client.get("/api/admin/audit").json()
    assert [e["action"] for e in events] == ["decided", "forwarded", "submitted"]
    assert all(e["request_id"] == req["id"] for e in events)
    assert all(e["course"].startswith("CSC 211") for e in events)


def test_the_audit_log_keeps_the_ai_suggestion_beside_the_human_decision(client):
    """This is what makes an override visible as an override."""
    sign_in(client, STUDENT)
    req = make_request(client)
    course = req["match"]["candidates"][0]["uw_course_id"]
    client.post(f"/api/requests/{req['id']}/submit")
    sign_out(client)
    _decide(client, req["id"], course)

    sign_in(client, ADMIN)
    decided = client.get("/api/admin/audit").json()[0]
    assert decided["ai"]["uw_course_id"] == course
    assert decided["ai"]["confidence"] is not None
    assert decided["decision"] == {"outcome": "equivalent", "uw_course_ids": [course]}


def test_rules_are_listed_and_can_be_retired(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    course = req["match"]["candidates"][0]["uw_course_id"]
    client.post(f"/api/requests/{req['id']}/submit")
    sign_out(client)
    _decide(client, req["id"], course, save_rule=True)

    sign_in(client, ADMIN)
    rules = client.get("/api/admin/rules").json()
    assert len(rules) == 1
    assert rules[0]["outside_code"] == "CSC 211"
    assert rules[0]["uw_course_ids"] == [course]
    assert rules[0]["saved_by"] == "department"

    assert client.delete(f"/api/admin/rules/{rules[0]['id']}").status_code == 204
    assert client.get("/api/admin/rules").json() == []


def test_deleting_a_rule_leaves_decisions_already_made_from_it_alone(client):
    """Retiring precedent must not rewrite history."""
    sign_in(client, STUDENT)
    first = make_request(client)
    course = first["match"]["candidates"][0]["uw_course_id"]
    client.post(f"/api/requests/{first['id']}/submit")
    sign_out(client)
    _decide(client, first["id"], course, save_rule=True)

    sign_in(client, STUDENT)
    second = make_request(client)
    reused = client.post(f"/api/requests/{second['id']}/submit").json()
    assert reused["decision"]["reused"] is True
    sign_out(client)

    sign_in(client, ADMIN)
    rule_id = client.get("/api/admin/rules").json()[0]["id"]
    client.delete(f"/api/admin/rules/{rule_id}")
    still_decided = client.get(f"/api/requests/{second['id']}").json()
    assert still_decided["status"] == "decided"
    assert still_decided["decision"]["reused"] is True


def test_deleting_a_rule_that_does_not_exist_is_a_404(client):
    sign_in(client, ADMIN)
    assert client.delete("/api/admin/rules/9999").status_code == 404


def test_flagged_lists_requests_whose_ai_output_tripped_a_guardrail(client):
    sign_in(client, STUDENT)
    req = make_request(client)
    sign_out(client)

    from app.db import SessionLocal
    from app.models import MatchRecord

    with SessionLocal() as db:
        row = db.query(MatchRecord).filter(MatchRecord.request_id == req["id"]).one()
        row.needs_manual_review = True
        db.commit()

    sign_in(client, ADMIN)
    flagged = client.get("/api/admin/flagged").json()
    assert [r["id"] for r in flagged] == [req["id"]]
