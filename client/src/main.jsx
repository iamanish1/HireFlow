import '@fontsource-variable/inter';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext.jsx';
import App from './App.jsx';

const cache = new QueryClient({
  defaultOptions: { queries: { staleTime: 15000, retry: (count, error) => (error.status ?? 503) >= 500 && count < 1 } },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={cache}>
      <BrowserRouter>
        <AuthProvider><App /></AuthProvider>
        <Toaster position="bottom-right" richColors />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
