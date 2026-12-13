import localFont from "next/font/local";

export const inter = localFont({
  src: "./font-assets/inter-latin-variable.woff2",
  weight: "100 900",
  display: "swap",
});

export const instrumentSerif = localFont({
  src: "./og-assets/InstrumentSerif-Regular.ttf",
  weight: "400",
  display: "swap",
});

// The Now section carries what is happening right now, so it is set apart from
// the body face rather than merely bolded. Exported under a role name, not a
// typeface name, so trying a different one is a single-line change here rather
// than a hunt through the components.
export const nowFont = localFont({
  src: "./font-assets/plus-jakarta-sans-latin-variable.woff2",
  weight: "500 700",
  display: "swap",
});
