# ESP32 external LED blink

This is a minimal PlatformIO project for an original ESP32 development board.
It uses the Arduino framework and blinks an external LED once per second.

## Project result

![Completed ESP32 external LED circuit](assets/esp32-led-project.jpg)

The completed physical prototype uses an ESP32 development board, a breadboard,
a current-limiting resistor, jumper wires, and an external blue LED.

## Expected wiring

Disconnect the ESP32 from USB before changing the circuit.

```text
ESP32 header labeled 23 or IO23
  -> 220-330 ohm resistor
  -> LED anode (long leg, +)
  -> LED cathode (short leg / flat side, -)
  -> ESP32 GND
```

The resistor can be placed on either side of the LED, but it must be in series
with the LED. Never connect the LED directly between a GPIO pin and GND.

The lesson screenshot uses GPIO 2. This project deliberately defaults to GPIO
23 because GPIO 2 is an ESP32 strapping pin involved in boot mode selection. If
your physical wire is already connected to a header labeled `2` or `IO2`, either
move it to `23`/`IO23`, or change `kLedPin` in `src/main.cpp` from `23` to `2`.

## Open, build, and upload

1. Connect the ESP32 to the Mac with a USB cable that supports data.
2. In VS Code, choose **File > Open Folder...** and open this
   `examples/esp32-led-blink` folder directly.
3. Wait for PlatformIO to finish installing the Espressif platform and indexing
   the project on the first run.
4. Click the PlatformIO checkmark (**Build**).
5. Click the PlatformIO right arrow (**Upload**).
6. The external LED should turn on for one second and off for one second
   repeatedly.
7. Optionally click the plug icon (**Serial Monitor**) to see `LED ON` and
   `LED OFF` at 115200 baud.

## If upload does not start

- Confirm that the cable carries data; some USB cables supply power only.
- In PlatformIO, use **Devices** to check that a serial port appears when the
  board is connected and disappears when it is disconnected.
- If the terminal shows `Connecting...` repeatedly, hold the board's **BOOT**
  button, start **Upload**, and release **BOOT** when writing begins.
- If no serial port appears, identify the small USB-to-serial chip on the board
  (commonly CP210x or CH340) before installing its manufacturer's macOS driver.
- Close Serial Monitor before uploading if PlatformIO does not close it
  automatically.

## If the LED does not blink

1. Disconnect USB power.
2. Confirm the GPIO wire is on the same pin used by `kLedPin`.
3. Confirm the LED's long leg is toward the resistor/GPIO and its short leg or
   flat side is toward GND.
4. Confirm the resistor is 220-330 ohms and is in series with the LED.
5. Reconnect USB and upload again.

If the LED is constantly on or constantly off, reverse only the LED after
disconnecting USB power, then retry.

## Project learnings

This project successfully turned on and blinked an external LED. The first
physical connection did not work even though the code was correct. Testing with
a different jumper wire and another LED helped isolate the problem to the
physical circuit. After carefully checking every connection a second time, the
LED worked as expected.

The main lesson is to debug software and hardware separately. A successful
firmware upload and correct Serial Monitor messages can confirm that the program
is running, but they do not prove that every breadboard connection is making
electrical contact. Check the GPIO pin, breadboard rows, resistor, LED polarity,
jumper wires, and GND connection methodically.
