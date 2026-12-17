/**
 * Features the connected glasses' firmware leaves out. A lite Faceclaw build
 * ("Faceclaw/<n> lite", see firmware-compat.ts) has no mic control, Bluetooth
 * keyboard, R1 ring relay, iPhone notification relay, ambient light sensor or
 * compass report, so the app falls back to what stock firmware offers.
 *
 * Set from each firmware report (DashboardController); until one arrives, the
 * full feature set is assumed.
 */

let lite = false;

export function setLiteFirmware(value: boolean): void {
  lite = value;
}

/** True when the connected glasses run a lite Faceclaw firmware build. */
export function liteFirmware(): boolean {
  return lite;
}
