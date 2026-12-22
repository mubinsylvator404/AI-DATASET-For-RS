// Runs before the first paint, so a dark-mode visitor never sees a white flash.
try {
  var saved = localStorage.getItem("hv-theme");
  if (saved === "dark" || (!saved && matchMedia("(prefers-color-scheme: dark)").matches)) document.documentElement.classList.add("dark");
} catch (e) {}
