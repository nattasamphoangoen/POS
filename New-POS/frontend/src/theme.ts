import { createTheme } from '@mui/material/styles';

export const coffeeTheme = createTheme({
  palette: {
    primary: {
      main: '#5D4037', // Rich Espresso Brown
      light: '#8B6B61',
      dark: '#321911',
    },
    secondary: {
      main: '#D84315', // Warm Caramel/Terracotta Accent
    },
    background: {
      default: '#F5F2EF',
      paper: '#FFFFFF',
    },
  },
  typography: {
    fontFamily: '"Noto Sans Thai", "Inter", "Roboto", sans-serif',
    fontSize: 13,
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      defaultProps: { size: 'small' },
    },
    MuiTextField: {
      defaultProps: { size: 'small' },
    },
    MuiSelect: {
      defaultProps: { size: 'small' },
    },
    MuiFormControl: {
      defaultProps: { size: 'small' },
    },
    MuiChip: {
      defaultProps: { size: 'small' },
    },
    MuiTable: {
      defaultProps: { size: 'small' },
    },
    MuiIconButton: {
      defaultProps: { size: 'small' },
    },
  },
});
