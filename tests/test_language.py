import unittest

from eyecare.core.engine import validate
from eyecare.core.live import defaults, upgrade


class LanguageTests(unittest.TestCase):
    def test_new_users_follow_the_system_and_see_the_tour(self):
        c = defaults()
        self.assertEqual((c["lang"], c["toured"]), ("", False))
        validate(c)

    def test_people_who_used_it_before_keep_chinese_and_are_not_toured(self):
        old = {k: v for k, v in defaults().items() if k not in ("lang", "toured")}
        c = upgrade(old)
        self.assertEqual((c["lang"], c["toured"]), ("zh", True))
        self.assertEqual(upgrade(c | dict(lang="en"))["lang"], "en")

    def test_unknown_language_is_refused(self):
        with self.assertRaises(ValueError):
            validate(defaults() | dict(lang="fr"))


if __name__ == "__main__":
    unittest.main()
