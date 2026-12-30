import { defineConfig } from "vite";

// relative asset paths: the same build works at a domain root and in a sub-folder such as github.io/labweb27/
export default defineConfig({
  base: "./",
  build: { rolldownOptions: { input: { main: "index.html", approach: "domrf_tender_approach/index.html" } } },
});
