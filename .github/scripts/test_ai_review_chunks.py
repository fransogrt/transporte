"""Deterministic checks for complete and fail-closed AI diff reviews."""
import importlib.util
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location(
    "ai_review_chunks", Path(__file__).with_name("ai_review_chunks.py")
)
reviewer = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(reviewer)


def section(name: str, content: str) -> bytes:
    return f"diff --git a/{name} b/{name}\n@@ -1 +1 @@\n-{content}\n+{content}2\n".encode()


def response(file: str, severity: str = "LOW") -> dict:
    return {
        "summary": "Reviewed", "review_complete": True,
        "findings": [{"severity": severity, "file": file, "line": 1,
                      "title": "Finding", "description": "Description", "impact": "Impact",
                      "suggestion": "Suggestion"}],
        "recommended_tests": ["Run tests"],
    }


class ChunkReviewTests(unittest.TestCase):
    def test_splits_without_losing_or_partial_files(self):
        first, second, third = section("a.py", "a"), section("b.py", "b"), section("c.py", "c")
        chunks = reviewer.split_diff(first + second + third, len(first) + len(second))
        self.assertEqual(chunks, [first + second, third])
        self.assertEqual(b"".join(chunks), first + second + third)
        self.assertEqual(reviewer.paths(chunks[0]), {"a.py", "b.py"})

    def test_rejects_missing_header_and_oversize_file(self):
        with self.assertRaises(reviewer.ReviewError):
            reviewer.split_diff(b"not a diff")
        with self.assertRaises(reviewer.ReviewError):
            reviewer.split_diff(section("a.py", "long"), 4)

    def test_rejects_incomplete_or_unverifiable_findings(self):
        for change in ({"review_complete": False}, {"findings": [response("other.py")["findings"][0]]},
                       {"findings": [dict(response("a.py")["findings"][0], severity="UNKNOWN")]}):
            with self.subTest(change=change), self.assertRaises(reviewer.ReviewError):
                reviewer.validate(dict(response("a.py"), **change), {"a.py"})

    def test_rejects_invalid_json_and_reviewer_failure(self):
        chunk = section("a.py", "a")
        for run in (subprocess.CompletedProcess([], 0, "not JSON", ""),
                    subprocess.CompletedProcess([], 1, "", "failed")):
            with self.subTest(run=run), patch.object(reviewer.subprocess, "run", return_value=run):
                with self.assertRaises(reviewer.ReviewError):
                    reviewer.review(chunk, 1, 1, {"a.py"})

    def test_passes_untrusted_diff_as_attachment_not_shell(self):
        chunk = section("a.py", "$(touch /tmp/never-run)")

        def fake_run(arguments, **kwargs):
            self.assertIsInstance(arguments, list)
            self.assertIn("--file", arguments)
            self.assertEqual(Path(arguments[arguments.index("--file") + 1]).read_bytes(), chunk)
            self.assertNotIn("$(touch /tmp/never-run)", arguments[-1])
            self.assertNotIn("shell", kwargs)
            return subprocess.CompletedProcess(arguments, 0, json.dumps(response("a.py")), "")

        with patch.object(reviewer.subprocess, "run", side_effect=fake_run):
            self.assertEqual(reviewer.review(chunk, 1, 1, {"a.py"})["summary"], "Reviewed")

    def test_aggregates_all_severities_and_fails_gate(self):
        data = reviewer.aggregate([response("a.py", "HIGH"), response("b.py", "CRITICAL")])
        self.assertEqual([finding["severity"] for finding in data["findings"]], ["HIGH", "CRITICAL"])
        self.assertEqual(data["recommended_tests"], ["Run tests"])
        self.assertIn("FAILED — 2 hallazgos bloqueantes", reviewer.markdown(data, 2))

    def test_end_to_end_reviews_every_chunk(self):
        raw = section("a.py", "a") + section("b.py", "b")
        calls = []

        def fake_review(chunk, index, total, all_files):
            calls.append((index, total, all_files))
            return response(next(iter(reviewer.paths(chunk))))

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "pr.diff").write_bytes(raw)
            with patch.object(reviewer, "MAX_CHUNK_BYTES", len(section("a.py", "a"))):
                with patch.object(reviewer, "review", side_effect=fake_review):
                    code = reviewer.main(["script", str(root / "pr.diff"), str(root / "review.json"), str(root / "review.md")])
            self.assertEqual(code, 0)
            self.assertEqual(len(calls), 2)
            self.assertEqual(len(json.loads((root / "review.json").read_text())["findings"]), 2)
            self.assertIn("Reviewed 2 complete diff chunk(s)", (root / "review.md").read_text())


if __name__ == "__main__":
    unittest.main()
