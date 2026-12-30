"""Exercise the real lightweight deployment entrypoint in an isolated process."""

import os
import subprocess
import sys
import textwrap
import unittest


class VercelBackendTests(unittest.TestCase):
    def run_isolated(self, code, extra_env=None):
        # No inherited credentials or configuration.
        env = {k: v for k, v in os.environ.items() if k in {"PATH", "SYSTEMROOT", "WINDIR"}}
        env.update(extra_env or {})
        result = subprocess.run(
            [sys.executable, "-c", textwrap.dedent(code)],
            cwd=os.path.dirname(os.path.dirname(__file__)),
            env=env, capture_output=True, text=True, timeout=30,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_serverless_config_fails_closed(self):
        self.run_isolated("""
            import os
            from app.settings import allowed_origins, mongo_url, secret_key
            os.environ["HABIT_REQUIRE_CONFIG"] = "1"
            for func in (allowed_origins, mongo_url, secret_key):
                try:
                    func()
                except RuntimeError:
                    pass
                else:
                    raise AssertionError(f"{func.__name__} accepted missing config")
            for value in ("*", "http://localhost:3000", "https://*.vercel.app",
                          "https://example.invalid/path"):
                os.environ["ALLOWED_ORIGINS"] = value
                try:
                    allowed_origins()
                except RuntimeError:
                    pass
                else:
                    raise AssertionError("accepted unsafe origin")
            os.environ["SECRET_KEY"] = "secret123"
            try:
                secret_key()
            except RuntimeError:
                pass
            else:
                raise AssertionError("accepted default JWT secret")
        """)

    def test_actual_entrypoint_with_local_fallback_and_authentication(self):
        self.run_isolated("""
            import sys
            from unittest.mock import patch
            import mongomock
            from fastapi.testclient import TestClient
            with patch("pymongo.MongoClient", return_value=mongomock.MongoClient()) as mongo:
                from main import app
            from app.services import nlp_service
            from app.auth import SECRET_KEY
            assert SECRET_KEY == "synthetic-test-only-secret-0123456789abcdef"
            assert mongo.call_args.args == ("mongodb+srv://synthetic.invalid",)
            assert mongo.call_args.kwargs["connect"] is False
            assert nlp_service.nlp is None and nlp_service._sentiment_pipeline is None
            assert nlp_service._openai_client is None
            for name in ("spacy", "torch", "transformers", "openai"):
                assert name not in sys.modules, name
            origin = "https://example.invalid"
            with TestClient(app) as client:
                assert client.get("/").status_code == 200
                allowed = client.options("/login", headers={
                    "Origin": origin, "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "content-type,authorization",
                })
                assert allowed.status_code == 200, allowed.text
                assert allowed.headers["access-control-allow-origin"] == origin
                denied = client.options("/login", headers={
                    "Origin": "https://unapproved.invalid",
                    "Access-Control-Request-Method": "POST",
                })
                assert denied.status_code == 400
                assert "access-control-allow-origin" not in denied.headers

                credentials = {"username": "synthetic", "password": "synthetic-pass"}
                reg = client.post("/register", json=credentials, headers={"Origin": origin})
                assert reg.status_code == 200, reg.text
                assert reg.json()["message"] == "User created successfully"
                assert reg.headers["access-control-allow-origin"] == origin
                assert client.post("/register", json=credentials).status_code == 400
                bad = client.post("/login", json={**credentials, "password": "wrong"})
                assert bad.status_code == 401, bad.text
                login = client.post("/login", json=credentials)
                assert login.status_code == 200, login.text
                headers = {"Authorization": "Bearer " + login.json()["access_token"]}
                assert client.get("/dashboard").status_code in (401, 403)
                assert client.get("/dashboard", headers=headers).status_code == 200
                log = client.post("/analyze", headers=headers, json={
                    "text": "Slept 8 hours, studied 2 hours and walked. I felt happy!",
                    "mood": "good",
                })
                assert log.status_code == 200, log.text
                record = log.json()["data"]
                analysis = record["analysis"]
                assert analysis["sleep"] and analysis["study"] and analysis["exercise"], analysis
                assert analysis["study_hours"] == 2, analysis
                assert analysis["sentiment"] == "POSITIVE", analysis
                assert record["score"] > 0 and record["insights"]
                dashboard = client.get("/dashboard", headers=headers)
                assert dashboard.status_code == 200, dashboard.text
                assert dashboard.json()["summary"]["total_entries"] == 1, dashboard.text
                updated = client.put("/entry/" + record["_id"], headers=headers,
                                     json={"text": "I drank water and meditated. Tired."})
                assert updated.status_code == 200, updated.text
                assert updated.json()["data"]["analysis"]["sentiment"] == "NEGATIVE"
                assert updated.json()["data"]["analysis"]["water"]
                assert updated.json()["data"]["analysis"]["meditation"]
                assert client.post("/chat", headers=headers, json={"message": "study"}).status_code == 200
                assert client.delete("/entry/" + record["_id"], headers=headers).status_code == 200
            assert nlp_service.extract_habits("Slept 8 hours.")["study_hours"] == 0
            assert not nlp_service.extract_habits("I am a beginner.").get("exercise")
        """, {
            "MONGO_URL": "mongodb+srv://synthetic.invalid",
            "SECRET_KEY": "synthetic-test-only-secret-0123456789abcdef",
            "ALLOWED_ORIGINS": "https://example.invalid",
        })


if __name__ == "__main__":
    unittest.main()
