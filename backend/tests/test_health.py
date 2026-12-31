from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint() -> None:
    response = TestClient(app).get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_chat_and_traces_mounted_on_main_app() -> None:
    client = TestClient(app)
    paths = app.openapi()["paths"]
    assert "/api/v1/chat/stream" in paths
    assert "/api/v1/traces/report" in paths

    traces_resp = client.get("/api/v1/traces/report")
    assert traces_resp.status_code == 200


def test_ebc_and_dnt_categories_accepted_by_eligibility() -> None:
    client = TestClient(app)
    for category in ("EBC", "DNT"):
        resp = client.post(
            "/api/v1/eligibility/evaluate",
            json={
                "scheme_ids": ["top_class_obc_college_guidelines"],
                "profile": {
                    "category": category,
                    "annual_family_income_inr": 200000,
                    "study_mode": "regular",
                    "class_level": "ug",
                },
            },
        )
        assert resp.status_code == 200
        assert resp.json()["verdicts"][0]["verdict"] == "ELIGIBLE"
