# Reading the live status summary

The header reflects the latest packet. Its gas status follows the same firmware decision and raw fallback as the alert list. The MQ-2 card still shows the individual raw reading. If that card is elevated while the firmware reports normal, check the readings. A missing gas sample or incomplete acceleration vector prevents an all-clear message.

A reported SOS takes priority over a reported fall. Both take priority over gas and motion in the header. The alert list can contain more than one event, including older events. An empty list alone does not establish safe conditions.

To reproduce, use a synthetic packet with a low MQ-2 reading, a stationary acceleration vector and a reported fall.

```json
{"isSimulated":true,"mq2":{"rawAdc":400},"mpu6050":{"accel":{"x":0,"y":0,"z":1}},"status":"FALL","fallDetected":true}
```

| Before | After |
| --- | --- |
| ![Incorrect all-clear for a reported fall](summary-before.png) | ![Critical fall in the live header](summary-after.png) |
