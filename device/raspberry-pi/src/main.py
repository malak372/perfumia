import argparse
import time
import serial


# Simulate ESP32 without hardware
def simulate_esp32(command):
    if command == "PING":
        return "PONG"
    else:
        return "UNKNOWN COMMAND"


# Communicate with real ESP32 using USB Serial
def send_to_esp32(command, port):
    with serial.Serial(port, 115200, timeout=3) as esp32:

        # Give ESP32 time to initialize
        time.sleep(2)

        # Clear old startup messages
        esp32.reset_input_buffer()

        # Send command
        esp32.write((command + "\n").encode())
        esp32.flush()

        # Receive response
        response = esp32.readline().decode(
            errors="replace"
        ).strip()

        if not response:
            raise TimeoutError("No response from ESP32")

        return response


# Program configuration
parser = argparse.ArgumentParser()
parser.add_argument(
    "--mode",
    choices=["simulation", "hardware"],
    default="simulation"
)
parser.add_argument("--port")

args = parser.parse_args()

print("PERFUMIA Raspberry Pi service started")

command = "PING"

print("Raspberry Pi sends:", command)

if args.mode == "simulation":
    response = simulate_esp32(command)
    print("ESP32 simulated response:", response)

else:
    if not args.port:
        parser.error("--port is required in hardware mode")

    try:
        response = send_to_esp32(command, args.port)
        print("ESP32 response:", response)

    except (serial.SerialException, TimeoutError) as error:
        print("Communication error:", error)