"""Exercise actual authentication routes with an isolated in-memory database."""
import os
import unittest
from types import ModuleType
from unittest.mock import Mock, patch

import mongomock
from fastapi.testclient import TestClient
from pymongo.errors import ServerSelectionTimeoutError
from google.auth.exceptions import TransportError

nlp = ModuleType("app.services.nlp_service")
nlp.extract_habits = Mock()
nlp.generate_insights = Mock()
nlp.calculate_score = Mock()
nlp.chat_with_assistant = Mock()
database = ModuleType("app.database")
database.collection = Mock()
database.users_collection = Mock()
with patch.dict("sys.modules", {"app.services.nlp_service": nlp, "app.database": database}):
    from app import main


class AuthTests(unittest.TestCase):
    def setUp(self):
        self.users = mongomock.MongoClient().habit_tracker.users
        self.collection = mongomock.MongoClient().habit_tracker.entries
        self.addCleanup(patch.stopall)
        patch.object(main, "users_collection", self.users).start()
        patch.object(main, "collection", self.collection).start()
        self.client = TestClient(main.app)
        self.addCleanup(self.client.close)

    def register(self, username="alice", password="Test-password-123"):
        return self.client.post("/register", json={"username": username, "password": password})

    def login(self, username="alice", password="Test-password-123"):
        return self.client.post("/login", json={"username": username, "password": password})

    def google(self, payload, client_id="test-client"):
        with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": client_id}), patch.object(
            main.id_token, "verify_oauth2_token", return_value=payload
        ) as verifier:
            response = self.client.post("/auth/google", json={"token": "synthetic-token"})
            if client_id:
                self.assertEqual(verifier.call_args.args[-1], client_id)
            else:
                verifier.assert_not_called()
            return response

    def test_register_then_login_and_access_protected_dashboard(self):
        self.assertEqual(self.register().status_code, 200)
        self.assertNotEqual(self.users.find_one({"username": "alice"})["password"], "Test-password-123")
        response = self.login()
        self.assertEqual(response.status_code, 200)
        token = response.json()["access_token"]
        self.assertEqual(response.json()["token_type"], "bearer")
        dashboard = self.client.get("/dashboard", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(dashboard.status_code, 200, dashboard.text)

    def test_duplicate_registration_rejected(self):
        self.assertEqual(self.register().status_code, 200)
        self.assertEqual(self.register().status_code, 400)
        self.assertEqual(self.users.count_documents({}), 1)

    def test_wrong_credentials_uniform_error(self):
        self.register()
        wrong = self.login(password="wrong")
        unknown = self.login(username="unknown")
        self.assertEqual(wrong.status_code, 401)
        self.assertEqual(unknown.status_code, 401)
        self.assertEqual(wrong.json(), unknown.json())

    def test_non_string_credential_not_interpreted_as_db_filter(self):
        self.register()
        for endpoint in ("/register", "/login"):
            for data in ({"username": {"$ne": ""}, "password": "test"}, {"username": "alice", "password": {}}, {"username": "   ", "password": "x"}):
                with self.subTest(endpoint=endpoint, data=data):
                    self.assertEqual(self.client.post(endpoint, json=data).status_code, 400)

    def test_register_rejects_overlong_bcrypt_password(self):
        self.assertEqual(self.register(password="☀" * 25).status_code, 400)
        self.assertEqual(self.users.count_documents({}), 0)

    def test_malformed_stored_password_is_not_server_error(self):
        self.users.insert_one({"username": "alice", "password": "invalid-hash"})
        self.assertEqual(self.login().status_code, 401)

    def test_database_unavailable_returns_service_unavailable(self):
        failed = Mock()
        failed.find_one.side_effect = ServerSelectionTimeoutError("synthetic timeout")
        with patch.object(main, "users_collection", failed):
            self.assertEqual(self.login().status_code, 503)
            self.assertEqual(self.register().status_code, 503)
            self.assertEqual(self.google({"email": "new@example.invalid", "sub": "g1", "email_verified": True}).status_code, 503)

    def test_google_missing_client_id_fails_closed(self):
        self.assertEqual(self.google({}, client_id="").status_code, 503)

    def test_google_transport_failure_is_service_unavailable(self):
        with patch.dict(os.environ, {"GOOGLE_CLIENT_ID": "test-client"}), patch.object(
            main.id_token, "verify_oauth2_token", side_effect=TransportError("synthetic provider timeout")
        ):
            self.assertEqual(self.client.post("/auth/google", json={"token": "synthetic-token"}).status_code, 503)

    def test_google_unverified_email_rejected(self):
        self.assertEqual(self.google({"email": "x@example.invalid", "sub": "g1", "email_verified": False}).status_code, 401)
        self.assertEqual(self.users.count_documents({}), 0)

    def test_google_identity_does_not_claim_local_username(self):
        self.register()
        response = self.google({"email": "alice@example.invalid", "sub": "g1", "email_verified": True})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(self.users.count_documents({}), 1)
        self.assertEqual(self.login().status_code, 200)

    def test_google_new_and_linked_account_preserves_username(self):
        data = {"email": "new@example.invalid", "sub": "g1", "email_verified": True}
        first = self.google(data)
        self.assertEqual(first.status_code, 200)
        again = self.google({**data, "email": "changed@example.invalid"})
        self.assertEqual(again.status_code, 200)
        decoded = main.jwt.decode(again.json()["access_token"], main.SECRET_KEY, algorithms=[main.ALGORITHM])
        self.assertEqual(decoded["sub"], "new")
        self.assertEqual(self.users.count_documents({}), 1)


if __name__ == "__main__":
    unittest.main()
