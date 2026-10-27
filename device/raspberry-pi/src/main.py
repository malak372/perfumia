"""Entrypoint for PERFUMIA Raspberry Pi -> Arduino hardware bridge.

Probe only by default; explicitly run --mode live to claim PAID jobs.
"""
from hardware_agent import main

if __name__ == "__main__":
    main()
