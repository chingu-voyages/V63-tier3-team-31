import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from "react-router";
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './features/auth/context/AuthContext.tsx';
import { SignUpModalProvider } from "@/features/auth/context/SignUpModalContext";

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SignUpModalProvider>
          <App />
        </SignUpModalProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)