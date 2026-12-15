import asyncio
import json
import unittest

import main


class FakeFailingRunner:
    def __init__(self, exc: BaseException, delay: float = 0.0) -> None:
        self.exc = exc
        self.delay = delay

    def run_async(self, **_kwargs):
        async def gen():
            if self.delay:
                await asyncio.sleep(self.delay)
            if False:  # pragma: no cover - makes this an async generator
                yield None
            raise self.exc

        return gen()


def parse_frames(frames: list[str]) -> list[dict]:
    parsed = []
    for frame in frames:
        line = next((l for l in frame.splitlines() if l.startswith("data:")), None)
        if line:
            parsed.append(json.loads(line[5:].strip()))
    return parsed


class ClassifyErrorTests(unittest.TestCase):
    def test_rate_limit_maps_to_retryable_code(self):
        code, message, retryable = main.classify_ai_error(
            RuntimeError("429 RESOURCE_EXHAUSTED quota exceeded")
        )
        self.assertEqual(code, "AI_RATE_LIMITED")
        self.assertTrue(retryable)
        self.assertNotIn("RESOURCE_EXHAUSTED", message)

    def test_timeout_maps_to_retryable_code(self):
        code, _message, retryable = main.classify_ai_error(TimeoutError("deadline"))
        self.assertEqual(code, "AI_TIMEOUT")
        self.assertTrue(retryable)

    def test_auth_failure_is_not_retryable(self):
        code, message, retryable = main.classify_ai_error(
            RuntimeError("401 invalid api key sk-secret")
        )
        self.assertEqual(code, "AI_UNAVAILABLE")
        self.assertFalse(retryable)
        self.assertNotIn("sk-secret", message)

    def test_safety_block_is_not_retryable(self):
        code, _message, retryable = main.classify_ai_error(
            RuntimeError("candidate blocked by safety policy")
        )
        self.assertEqual(code, "AI_POLICY_BLOCKED")
        self.assertFalse(retryable)

    def test_unknown_error_hides_provider_details(self):
        code, message, retryable = main.classify_ai_error(
            RuntimeError("provider internal trace XYZ")
        )
        self.assertEqual(code, "AI_ERROR")
        self.assertFalse(retryable)
        self.assertNotIn("XYZ", message)


class StreamReplyTests(unittest.IsolatedAsyncioTestCase):
    async def test_provider_error_emits_stable_error_event_and_done(self):
        original_runner = main.runner
        main.runner = FakeFailingRunner(RuntimeError("429 quota exceeded: secret-detail"))
        try:
            frames = [
                frame
                async for frame in main.stream_reply(
                    "user-1", "session-1", "hello", request_id="req-1"
                )
            ]
        finally:
            main.runner = original_runner

        events = parse_frames(frames)
        self.assertEqual(events[0], {"type": "session", "session_id": "session-1"})
        error = next(ev for ev in events if ev["type"] == "error")
        self.assertEqual(error["code"], "AI_RATE_LIMITED")
        self.assertTrue(error["retryable"])
        self.assertNotIn("secret-detail", json.dumps(events))
        self.assertEqual(events[-1], {"type": "done"})

    async def test_stream_idle_timeout_emits_retryable_timeout(self):
        original_runner = main.runner
        original_timeout = main.STREAM_IDLE_TIMEOUT_SECONDS
        main.runner = FakeFailingRunner(RuntimeError("unused"), delay=1.0)
        main.STREAM_IDLE_TIMEOUT_SECONDS = 0.01
        try:
            frames = [
                frame
                async for frame in main.stream_reply(
                    "user-1", "session-1", "hello", request_id="req-2"
                )
            ]
        finally:
            main.runner = original_runner
            main.STREAM_IDLE_TIMEOUT_SECONDS = original_timeout

        events = parse_frames(frames)
        error = next(ev for ev in events if ev["type"] == "error")
        self.assertEqual(error["code"], "AI_TIMEOUT")
        self.assertTrue(error["retryable"])
        self.assertEqual(events[-1], {"type": "done"})


if __name__ == "__main__":
    unittest.main()
