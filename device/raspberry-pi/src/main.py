import argparse
import time
import serial


# Simulate Arduino Mega 2560 without connecting real hardware.
def simulate_arduino_mega(command):
    if command == "PING":
        return "PONG"
    return "UNKNOWN COMMAND"


# Communicate with the real Arduino Mega 2560 over USB Serial.
def send_to_arduino_mega(command, port):
    with serial.Serial(port, 115200, timeout=3) as mega:
        # Opening the serial port may reset the Arduino Mega.
        time.sleep(2)

        # Ignore any startup message, e.g. "PERFUMIA MEGA READY".
        mega.reset_input_buffer()

        # The Arduino firmware expects a command ending in '\n'.
        mega.write((command + "\n").encode("utf-8"))
        mega.flush()

        response = mega.readline().decode("utf-8", errors="replace").strip()
        if not response:
            raise TimeoutError("No response from Arduino Mega")
        return response


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--mode",
        choices=["simulation", "hardware"],
        default="simulation",
    )
    parser.add_argument("--port", help="USB serial port for Arduino Mega (hardware mode)")
    args = parser.parse_args()

    print("PERFUMIA Raspberry Pi service started")
    command = "PING"
    print("Raspberry Pi sends:", command)

    if args.mode == "simulation":
        response = simulate_arduino_mega(command)
        print("Arduino Mega simulated response:", response)
    else:
        if not args.port:
            parser.error("--port is required in hardware mode")

        try:
            response = send_to_arduino_mega(command, args.port)
            print("Arduino Mega response:", response)
        except (serial.SerialException, TimeoutError) as error:
            print("Communication error:", error)


if __name__ == "__main__":
    main()
