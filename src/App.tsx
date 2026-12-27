import { Responsive, useContainerWidth } from "react-grid-layout";
import type { Layout } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { formatDuration, formatKm } from "./lib/format";

// Spike: proves react-grid-layout 3.1 renders under React 19 StrictMode, in tests and in the browser.
const layouts: Record<string, Layout> = {
  lg: [
    { i: "summary", x: 0, y: 0, w: 2, h: 3 },
    { i: "map", x: 2, y: 0, w: 2, h: 5 },
    { i: "speed", x: 0, y: 3, w: 2, h: 2 },
  ],
  sm: [
    { i: "summary", x: 0, y: 0, w: 2, h: 3 },
    { i: "map", x: 0, y: 3, w: 2, h: 3 },
    { i: "speed", x: 0, y: 6, w: 2, h: 2 },
  ],
};

export default function App() {
  const { width, containerRef, mounted } = useContainerWidth();
  return (
    <main>
      <h1>f1t</h1>
      <div ref={containerRef}>
        {mounted && (
          <Responsive
            width={width}
            breakpoints={{ lg: 1000, sm: 0 }}
            cols={{ lg: 4, sm: 2 }}
            layouts={layouts}
            rowHeight={72}
            dragConfig={{ enabled: false }}
            resizeConfig={{ enabled: false }}
          >
            <section key="summary" aria-label="Summary">
              <h2>Summary</h2>
              <p>
                Distance {formatKm(47141.06)} km · Moving {formatDuration(6509)}
              </p>
            </section>
            <section key="map" aria-label="Route map">
              <h2>Route map</h2>
            </section>
            <section key="speed" aria-label="Speed">
              <h2>Speed</h2>
            </section>
          </Responsive>
        )}
      </div>
    </main>
  );
}
