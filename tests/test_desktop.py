import importlib.util
import sys
import unittest
from pathlib import Path
from unittest.mock import patch, Mock

spec = importlib.util.spec_from_file_location("sat", Path(__file__).resolve().parents[1] / "SAT Questions.py")
sat = importlib.util.module_from_spec(spec)
with patch.dict(sys.modules, {"requests": Mock()}):
    spec.loader.exec_module(sat)

VALID = "QUESTION: Two plus two?\nA) 1\nB) 2\nC) 3\nD) 4\nANSWER: D\nEXPLANATION: Two pairs make four."


class DesktopTests(unittest.TestCase):
    def generate(self, section="Math"):
        return sat.generate_checked({}, section, "", Mock(), Mock(), Mock())

    def test_invalid(self):
        for value in ["", VALID.split("ANSWER")[0], VALID.replace("D)", "B)"),
                      VALID.replace("D) 4", "D) "), VALID.replace(": D", ": D or B")]:
            with self.assertRaises(sat.ApiError):
                sat.validate_question(value, False)
        with self.assertRaises(sat.ApiError):
            sat.validate_question(VALID, True)

    @patch.object(sat, "ask_ai", return_value=(VALID, False))
    def test_retries(self, ask):
        with patch.object(sat, "solve_check", side_effect=["B", None, "NONE"]):
            with self.assertRaises(sat.ApiError):
                self.generate()
        self.assertEqual(ask.call_count, 3)

    @patch.object(sat, "ask_ai", return_value=(VALID, False))
    def test_recovery(self, ask):
        with patch.object(sat, "solve_check", side_effect=["B", "D"]):
            self.assertEqual(self.generate()[1], "D")
            self.assertEqual(self.generate("Reading and Writing")[1], "D")
        self.assertEqual(ask.call_count, 3)

    def test_verifier(self):
        for answer, cutoff, expected in [("FINAL: D", True, None), ("FINAL: D", False, "D"),
                                         ("FINAL: D or B", False, None)]:
            with patch.object(sat, "ask_ai", return_value=(answer, cutoff)):
                self.assertEqual(sat.solve_check({}, ""), expected)

    def test_interrupted_stream(self):
        response = Mock(headers={"Content-Type": "text/event-stream"})
        response.iter_lines.return_value = ['data: {"choices":[]}']
        with self.assertRaises(sat.ApiError):
            sat.read_stream(response, Mock())
