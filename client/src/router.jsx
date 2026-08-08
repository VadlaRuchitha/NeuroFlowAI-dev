import React from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';
import { useAuthStore } from './store/authStore.js';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { LoginPage, RegisterPage } from './pages/AuthPages.jsx';
import { WorkspacesPage } from './pages/WorkspacesPage.jsx';
import { WorkspacePage } from './pages/WorkspacePage.jsx';

function Protected({ children }) { return useAuthStore((state) => state.token) ? children : <Navigate to="/login" replace/>; }
export const router = createBrowserRouter([{ path: '/login', element: <LoginPage/> }, { path: '/register', element: <RegisterPage/> }, { path: '/', element: <Protected><DashboardPage/></Protected> }, { path: '/workspaces', element: <Protected><WorkspacesPage/></Protected> }, { path: '/workspaces/:workspaceId', element: <Protected><WorkspacePage/></Protected> }, { path: '*', element: <Navigate to="/" replace/> }]);
