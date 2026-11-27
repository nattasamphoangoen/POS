import { createTheme } from "@mui/material/styles";

export const coffeeTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#4E342E",
      light: "#7B5E57",
      dark: "#260E04",
    },
    secondary: {
      main: "#C67C4E",
      light: "#FAAB7B",
      dark: "#924F24",
    },
    background: {
      default: "#F7F4F0",
      paper: "#FFFFFF",
    },
    success: {
      main: "#2E7D32",
    },
  },
  typography: {
    fontFamily: '"Prompt", "Sarabun", "Inter", "Roboto", sans-serif',
    h5: { fontWeight: 700 },
    h6: { fontWeight: 700 },
    subtitle1: { fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      defaultProps: {
        size: "small",
      },
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: "small",
      },
    },
    MuiSelect: {
      defaultProps: {
        size: "small",
      },
    },
    MuiFormControl: {
      defaultProps: {
        size: "small",
      },
    },
    MuiTable: {
      defaultProps: {
        size: "small",
      },
    },
    MuiChip: {
      defaultProps: {
        size: "small",
      },
    },
  },
});
