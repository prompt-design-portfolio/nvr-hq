// Public halves of the alert keys (owners, 13 Dec 2026). Public by design:
// a phone needs them to sign up for alerts and to lock its push address.
// The private halves live only in GitHub's secret NVR_PUSH_KEYS, never in a
// file. Made by tools/push-keys.mjs; change both together.
export const APP_SERVER = 'BJ4y1RpttHjQzoOm8AsuInSaJdONRmRbViZio7ruDjZ6s5V9IyQI2R9M3Isq5LOzk5-ONQLDImE9fc05Uq44Dvk';
export const SEAL_TO = 'BDXMcKDZ2wadq9lL9WJYbTFQOpkzjguTI8fIzW1ELw4LrRlK1UoEkClG69ALLM7fsmpaDiPiON-7TH37OGE19dM';
export const SEAL_INFO = 'nvr-push-v1';
