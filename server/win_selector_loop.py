"""Uvicorn loop factory for Windows local development.

psycopg's async driver requires SelectorEventLoop, but uvicorn >= 0.36's
built-in asyncio factory hard-codes ProactorEventLoop on Windows before the
app imports. Run with: uvicorn main:app --loop win_selector_loop:loop_factory
"""
import asyncio


def loop_factory():
    return asyncio.SelectorEventLoop()
