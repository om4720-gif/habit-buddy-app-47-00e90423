import { describe, expect, it } from "bun:test";

import { getAllowedPushEndpoint } from "../src/lib/push-endpoint";

describe("getAllowedPushEndpoint", () => {
  it("accepts official browser push services", () => {
    const endpoints = [
      "https://web.push.apple.com/device-token",
      "https://fcm.googleapis.com/fcm/send/device-token",
      "https://updates.push.services.mozilla.com/wpush/v2/device-token",
      "https://wns2-example.notify.windows.com/w/?token=device-token",
    ];

    for (const endpoint of endpoints) {
      expect(getAllowedPushEndpoint(endpoint)).not.toBeNull();
    }
  });

  it("rejects arbitrary hosts and unsafe URL forms", () => {
    const endpoints = [
      "http://fcm.googleapis.com/fcm/send/device-token",
      "https://fcm.googleapis.com.attacker.test/send/device-token",
      "https://notify.windows.com.attacker.test/",
      "https://user@web.push.apple.com/device-token",
      "https://web.push.apple.com:8443/device-token",
      "https://127.0.0.1/device-token",
    ];

    for (const endpoint of endpoints) {
      expect(getAllowedPushEndpoint(endpoint)).toBeNull();
    }
  });
});