"""Exercise the real dashboard route using synthetic entries, without external services."""
import unittest
from datetime import datetime
from itertools import count
from types import ModuleType
from unittest.mock import Mock, patch

# Dashboard does not use NLP. Avoid loading optional models or contacting model APIs.
nlp = ModuleType("app.services.nlp_service")
nlp.extract_habits = Mock()
nlp.generate_insights = Mock()
nlp.calculate_score = Mock()
nlp.chat_with_assistant = Mock()
# No real collection is needed or opened; fixtures replace these in each request.
database = ModuleType("app.database")
database.collection = Mock()
database.users_collection = Mock()
with patch.dict("sys.modules", {
    "app.services.nlp_service": nlp,
    "app.database": database,
}):
    from app import main

from fastapi.testclient import TestClient


class FrozenDatetime(datetime):
    @classmethod
    def now(cls, tz=None):
        return cls(2026, 12, 28, 12, 0, tzinfo=tz)


entry_ids = count()

def entry(day, study=True):
    return {"_id": f"entry-{next(entry_ids)}", "date": day,
            "analysis": {"study": study}, "score": 50}


class DashboardStreakTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        main.app.dependency_overrides[main.get_current_user] = lambda: "test-user"
        self.addCleanup(main.app.dependency_overrides.pop, main.get_current_user)
        self.addCleanup(self.client.close)

    def dashboard(self, entries):
        records = Mock()
        records.find.return_value = entries
        users = Mock()
        users.find_one.return_value = {}
        with patch.object(main, "collection", records), \
             patch.object(main, "users_collection", users), \
             patch.object(main, "datetime", FrozenDatetime):
            response = self.client.get("/dashboard")
        self.assertEqual(response.status_code, 200, response.text)
        records.find.assert_called_once_with({"user_id": "test-user"})
        return response.json()

    def test_consecutive_study_days(self):
        self.assertEqual(self.dashboard([entry("2026-12-28"), entry("2026-12-27")])["streak"], 2)

    def test_duplicate_logs_count_as_one_day(self):
        self.assertEqual(self.dashboard([entry("2026-12-28"), entry("2026-12-28"),
                                         entry("2026-12-27")])["streak"], 2)

    def test_non_study_entry_does_not_invalidate_study_on_same_day(self):
        entries = [entry("2026-12-28", False), entry("2026-12-27"),
                   entry("2026-12-28")]
        self.assertEqual(self.dashboard(entries)["streak"], 2)

    def test_yesterday_streak_remains_active_until_today_ends(self):
        data = self.dashboard([entry("2026-12-28", False), entry("2026-12-27"),
                               entry("2026-12-26")])
        self.assertEqual(data["streak"], 2)
        self.assertFalse(any("streak broke" in alert for alert in data["risk_alerts"]))

    def test_stale_streak_is_not_active(self):
        data = self.dashboard([entry("2026-12-26"), entry("2026-12-25")])
        self.assertEqual(data["streak"], 0)
        self.assertTrue(any("streak broke" in alert for alert in data["risk_alerts"]))

    def test_gap_ends_streak(self):
        self.assertEqual(self.dashboard([entry("2026-12-25"), entry("2026-12-28"),
                                         entry("2026-12-27")])["streak"], 2)

    def test_no_study(self):
        for entries in ([], [entry("2026-12-28", False)]):
            with self.subTest(entries=entries):
                self.assertEqual(self.dashboard(entries)["streak"], 0)

    def test_future_log_does_not_increase_current_streak(self):
        self.assertEqual(self.dashboard([entry("2026-12-29"),
                                         entry("2026-12-28")])["streak"], 1)


if __name__ == "__main__":
    unittest.main()
