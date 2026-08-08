import React from 'react';
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BrainCircuit, FolderKanban, LayoutDashboard, LogOut, Menu, Plus, X } from 'lucide-react';
import { useAuthStore } from '../store/authStore.js';

export function AppShell({ children, action }) {
  const [open, setOpen] = useState(false); const navigate = useNavigate(); const { user, logout } = useAuthStore();
  const close = () => setOpen(false);
  return <div className="shell"><aside className={`sidebar ${open ? 'open' : ''}`}><div className="brand"><span className="brand-mark"><BrainCircuit size={22}/></span><span>NeuroFlow<span>AI</span></span><button className="mobile-close" onClick={close}><X size={20}/></button></div><nav><NavLink to="/" end onClick={close}><LayoutDashboard size={18}/>Overview</NavLink><NavLink to="/workspaces" onClick={close}><FolderKanban size={18}/>Workspaces</NavLink></nav><div className="sidebar-bottom"><div className="profile"><span>{user?.name?.slice(0, 1)?.toUpperCase() || 'U'}</span><div><strong>{user?.name || 'User'}</strong><small>{user?.email}</small></div></div><button className="logout" onClick={() => { logout(); navigate('/login'); }}><LogOut size={17}/>Sign out</button></div></aside><main className="main"><header className="topbar"><button className="menu-button" onClick={() => setOpen(true)}><Menu size={22}/></button><div className="topbar-title">Document intelligence, grounded in your workspace.</div>{action}</header><div className="page-content">{children}</div></main></div>;
}

export function PrimaryButton({ children, onClick, type = 'button', disabled, className = '' }) { return <button type={type} disabled={disabled} onClick={onClick} className={`primary-button ${className}`}>{children}</button>; }
