import { act } from "@testing-library/react";
import { vi } from "vitest";

export const HERE = { lat: 35, lng: 139 };

/** Stands for the device. `answer(n)` answers the request with that number. */
export function stubGeolocation() {
  const requests: { succeed: () => void; fail: () => void }[] = [];
  vi.stubGlobal("navigator", {
    geolocation: {
      getCurrentPosition: (
        succeed: (position: {
          coords: { latitude: number; longitude: number };
        }) => void,
        fail: () => void,
      ) => {
        const coords = { latitude: HERE.lat, longitude: HERE.lng };
        requests.push({ succeed: () => succeed({ coords }), fail });
      },
    },
  });
  return {
    count: () => requests.length,
    answer: (n: number, how: "succeed" | "fail") => {
      const request = requests[n];
      if (!request) throw new Error(`No request ${n}`);
      act(() => request[how]());
    },
  };
}
