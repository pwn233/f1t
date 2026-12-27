import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("renders the panel grid in StrictMode", async () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    expect(screen.getByRole("heading", { name: "f1t" })).toBeTruthy();
    expect(await screen.findByText(/Distance 47.14 km · Moving 1:48:29/)).toBeTruthy();
    expect(screen.getByRole("region", { name: "Route map" })).toBeTruthy();
  });
});
