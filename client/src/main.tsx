import "./lib/pace"; // lo primero: marca el ritmo de todo lo que se dibuja
import "./lib/lazyMatrix";
import { createRoot } from "react-dom/client";
import "./components/game/surface";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
