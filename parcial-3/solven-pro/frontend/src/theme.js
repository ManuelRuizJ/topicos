import { createTheme, defaultVariantColorsResolver, parseThemeColor, rgba } from "@mantine/core"

// En Mantine 9 la variante "light" se ve sólida en modo oscuro; aquí se vuelve translúcida
function variantes(input) {
  const base = defaultVariantColorsResolver(input)
  if (input.variant !== "light") return base
  const parsed = parseThemeColor({ color: input.color || input.theme.primaryColor, theme: input.theme })
  if (!parsed.isThemeColor || parsed.color === "dark" || parsed.color === "gray") return base
  const tono = input.theme.colors[parsed.color]
  return {
    ...base,
    background: rgba(tono[5], 0.13),
    hover: rgba(tono[5], 0.2),
    color: tono[3],
    border: `1px solid ${rgba(tono[5], 0.22)}`,
  }
}

export const theme = createTheme({
  primaryColor: "cyan",
  primaryShade: { dark: 4 },
  defaultRadius: "md",
  fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif",
  fontFamilyMonospace: "JetBrains Mono, ui-monospace, monospace",
  headings: {
    fontFamily: "'Plus Jakarta Sans', Inter, system-ui, sans-serif",
    fontWeight: "700",
  },
  colors: {
    dark: [
      "#e2e8f0", "#b6c2d4", "#8b98ad", "#64718a", "#2a3550",
      "#1a2338", "#121a2b", "#0d1424", "#0a0f1c", "#070b14",
    ],
  },
  cursorType: "pointer",
  variantColorResolver: variantes,
  components: {
    Card: { defaultProps: { radius: "lg", withBorder: true } },
    Paper: { defaultProps: { radius: "lg" } },
    Modal: {
      defaultProps: {
        radius: "lg",
        centered: true,
        overlayProps: { backgroundOpacity: 0.6, blur: 6 },
        transitionProps: { transition: "pop", duration: 180 },
      },
    },
    Drawer: { defaultProps: { overlayProps: { backgroundOpacity: 0.55, blur: 4 } } },
    Tooltip: { defaultProps: { withArrow: true, openDelay: 250, color: "dark.5" } },
    Button: { defaultProps: { radius: "md" } },
    Badge: { defaultProps: { radius: "sm" } },
  },
})
