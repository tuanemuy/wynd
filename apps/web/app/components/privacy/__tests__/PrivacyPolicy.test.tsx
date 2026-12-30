import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PrivacyPolicy } from "../PrivacyPolicy";

afterEach(cleanup);

it("opens the contact form in a new tab", () => {
  render(<PrivacyPolicy />);
  const link = screen.getByRole("link", { name: "お問い合わせフォーム" });
  expect(link.getAttribute("href")).toBe("https://www.suiro.ink/contact");
  expect(link.getAttribute("target")).toBe("_blank");
});
