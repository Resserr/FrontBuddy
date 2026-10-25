import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * PrimeNG theme built from docs/design/tokens.md.
 * Theme v3 resolves light/dark with CSS `light-dark()`; `.fb-dark` sets `color-scheme: dark`.
 * Surface scales map the design neutrals onto the indexes Aura reads:
 * light 0 surface · 50 bg · 100 surface-2 · 200 border · 300 border-strong · 400 text-3 · 500 text-2 · 800 text
 * dark 950 bg · 900 surface · 800 surface-2 · 700 border · 600 border-strong · 500 text-3 · 400 text-2 · 100 text
 */
export const FrontBuddyPreset = definePreset(Aura, {
  semantic: {
    focusRing: { width: '2px', style: 'solid', color: '{primary.color}', offset: '2px' },
    primary: {
      50: '#e6f6f3',
      100: '#c9ebe4',
      200: '#9ed8cd',
      300: '#5fcfbe',
      400: '#2ec4b0',
      500: '#0e9f8e',
      600: '#0c8e7f',
      700: '#0a7d6f',
      800: '#0a5c52',
      900: '#074a42',
      950: '#03201c',
      color: 'light-dark({primary.700}, #27b8a5)',
      contrastColor: 'light-dark(#ffffff, {primary.950})',
      hoverColor: 'light-dark({primary.800}, {primary.400})',
      activeColor: 'light-dark({primary.900}, {primary.300})',
    },
    surface: {
      0: 'light-dark(#ffffff, #ffffff)',
      50: 'light-dark(#f7f9fa, #f1f5f8)',
      100: 'light-dark(#f3f6f8, #e6edf2)',
      200: 'light-dark(#e5eaef, #ced7de)',
      300: 'light-dark(#d4dbe2, #b8c4ce)',
      400: 'light-dark(#8e99a5, #9dabb8)',
      500: 'light-dark(#5f6b79, #6e7c8a)',
      600: 'light-dark(#46525f, #2c3a47)',
      700: 'light-dark(#2d3946, #202c37)',
      800: 'light-dark(#17212b, #162029)',
      900: 'light-dark(#111920, #111920)',
      950: 'light-dark(#0b1116, #0b1116)',
    },
    highlight: {
      background: 'light-dark(#e6f6f3, rgba(46, 196, 176, 0.12))',
      focusBackground: 'light-dark(#c9ebe4, rgba(46, 196, 176, 0.28))',
      color: '{primary.color}',
      focusColor: '{primary.color}',
    },
    text: {
      color: 'light-dark({surface.800}, {surface.100})',
      hoverColor: 'light-dark({surface.800}, {surface.100})',
      mutedColor: 'light-dark({surface.500}, {surface.400})',
      hoverMutedColor: 'light-dark({surface.800}, {surface.100})',
    },
    formField: {
      // min-height 38: 21px line + 2 × 7.5px + 2px border
      paddingY: '0.46875rem',
      borderRadius: '10px',
      background: 'light-dark({surface.0}, {surface.900})',
      filledBackground: 'light-dark({surface.100}, {surface.800})',
      borderColor: 'light-dark({surface.300}, {surface.600})',
      hoverBorderColor: 'light-dark({surface.400}, {surface.500})',
      color: '{text.color}',
      placeholderColor: 'light-dark({surface.400}, {surface.500})',
      focusRing: {
        width: '0',
        style: 'none',
        color: 'transparent',
        offset: '0',
        shadow: '0 0 0 3px {highlight.background}',
      },
      shadow: 'none',
    },
    content: {
      borderRadius: '10px',
      background: 'light-dark({surface.0}, {surface.900})',
      hoverBackground: 'light-dark({surface.100}, {surface.800})',
      borderColor: 'light-dark({surface.200}, {surface.700})',
    },
    navigation: {
      item: {
        borderRadius: '8px',
        focusBackground: 'light-dark({surface.100}, {surface.800})',
        activeBackground: '{highlight.background}',
        activeColor: '{highlight.color}',
      },
    },
    overlay: {
      select: { borderRadius: '10px', shadow: 'var(--fb-shadow)' },
      popover: { borderRadius: '14px', shadow: 'var(--fb-shadow)' },
      modal: { borderRadius: '18px', shadow: 'var(--fb-shadow-pop)' },
      navigation: { shadow: 'var(--fb-shadow)' },
    },
    mask: {
      background: 'light-dark(rgba(23, 33, 43, 0.34), rgba(0, 0, 0, 0.55))',
    },
  },
  components: {
    button: {
      root: {
        // md height 36: 21px line + 2 × 6.5px + 2px border
        paddingY: '0.40625rem',
        paddingX: '0.875rem',
        iconOnlyWidth: '2.25rem',
        sm: { paddingY: '0.21875rem', paddingX: '0.625rem', iconOnlyWidth: '1.875rem' },
        lg: { paddingY: '0.65625rem', paddingX: '1.125rem', iconOnlyWidth: '2.875rem' },
        label: { fontWeight: '600' },
      },
    },
    card: {
      root: { borderRadius: '14px', shadow: 'var(--fb-shadow-sm)' },
    },
    drawer: {
      root: { shadow: 'var(--fb-shadow-pop)' },
    },
    // Status pills: 22/24px, 12px/500, pill radius. Colour plus text, never colour alone.
    tag: {
      root: {
        fontSize: '12px',
        fontWeight: '500',
        padding: '0.1875rem 0.625rem',
        gap: '0.4375rem',
        borderRadius: '999px',
        roundedBorderRadius: '999px',
      },
      info: {
        background: 'light-dark(#eaf2fe, rgba(91, 155, 255, 0.15))',
        color: 'light-dark(#1c5bc2, #9cc2ff)',
      },
      success: {
        background: 'light-dark(#e6f5eb, rgba(76, 196, 129, 0.15))',
        color: 'light-dark(#1d743b, #8cddae)',
      },
      warn: {
        background: 'light-dark(#fdf1db, rgba(240, 170, 50, 0.15))',
        color: 'light-dark(#875405, #f5c875)',
      },
      danger: {
        background: 'light-dark(#fbecea, rgba(230, 100, 92, 0.15))',
        color: 'light-dark(#a13a34, #f4a7a1)',
      },
      secondary: {
        background: 'light-dark(#eef1f4, rgba(150, 165, 180, 0.14))',
        color: 'light-dark(#56616d, #b0bbc6)',
      },
    },
    // Counters: `info` is the blue inbox count, `danger` is the coral "needs attention" count.
    badge: {
      root: {
        borderRadius: '999px',
        padding: '0 6px',
        fontSize: '11.5px',
        fontWeight: '600',
        minWidth: '22px',
        height: '20px',
      },
      sm: { fontSize: '10px', minWidth: '15px', height: '15px' },
      info: {
        background: 'light-dark(#eaf2fe, rgba(91, 155, 255, 0.15))',
        color: 'light-dark(#1c5bc2, #9cc2ff)',
      },
      danger: {
        background: 'light-dark(#f2754e, #ff805a)',
        color: '#ffffff',
      },
    },
    selectbutton: {
      root: { borderRadius: '10px' },
    },
    togglebutton: {
      root: {
        padding: '3px',
        fontSize: '12px',
        fontWeight: '600',
        background: 'light-dark({surface.100}, {surface.800})',
        checkedBackground: 'light-dark({surface.100}, {surface.800})',
        hoverBackground: 'light-dark({surface.100}, {surface.800})',
        borderColor: 'light-dark({surface.200}, {surface.700})',
        checkedBorderColor: 'light-dark({surface.200}, {surface.700})',
        color: '{text.muted.color}',
        hoverColor: '{text.color}',
        checkedColor: '{text.color}',
      },
      content: {
        padding: '0.25rem 0.5625rem',
        borderRadius: '7px',
        checkedBackground: 'light-dark({surface.0}, {surface.900})',
        checkedShadow: 'var(--fb-shadow-sm)',
      },
    },
  },
});
