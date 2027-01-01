import tailwind from "@tailwindcss/vite";
export default ({ mode }: { mode: string }) => ({
  base: mode === "admin" ? "/admin/" : "/",
  publicDir: mode === "admin" ? false : "public",
  plugins: [tailwind()],
  build: {
    outDir: mode === "admin" || mode === "game" ? "release/" + mode : "dist",
    rollupOptions: {
      input:
        mode === "admin"
          ? ["admin.html"]
          : mode === "game"
            ? ["index.html"]
            : ["index.html", "admin.html"],
    },
  },
});
