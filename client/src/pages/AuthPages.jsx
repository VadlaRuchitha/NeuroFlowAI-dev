import React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BrainCircuit, LoaderCircle } from 'lucide-react';
import { authApi } from '../api/neuroflow.js';
import { useAuthStore } from '../store/authStore.js';

export function LoginPage() { return <AuthForm mode="login"/>; }
export function RegisterPage() { return <AuthForm mode="register"/>; }
function AuthForm({ mode }) {
  const { token, setSession } = useAuthStore(); const nav = useNavigate(); const location = useLocation(); const { register, handleSubmit, formState: { errors } } = useForm(); const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  if (token) return <Navigate to="/" replace/>; const isLogin = mode === 'login';
  const submit = async (values) => { setLoading(true); setError(''); try { const session = await (isLogin ? authApi.login(values) : authApi.register(values)); setSession(session); nav(location.state?.from?.pathname || '/'); } catch (e) { setError(e.response?.data?.message || 'Unable to continue. Please try again.'); } finally { setLoading(false); } };
  return <div className="auth-page"><div className="auth-card"><div className="auth-brand"><span className="brand-mark"><BrainCircuit size={23}/></span>NeuroFlow<span>AI</span></div><p className="eyebrow">Document intelligence workspace</p><h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1><p className="auth-subtitle">{isLogin ? 'Continue working with your knowledge.' : 'Start turning documents into decisions.'}</p><form onSubmit={handleSubmit(submit)}>{!isLogin && <label>Name<input {...register('name', { required: 'Name is required' })} placeholder="Your name"/>{errors.name && <small>{errors.name.message}</small>}</label>}<label>Email<input type="email" {...register('email', { required: 'Email is required' })} placeholder="you@company.com"/>{errors.email && <small>{errors.email.message}</small>}</label><label>Password<input type="password" {...register('password', { required: 'Password is required', minLength: { value: 6, message: 'Use at least 6 characters' } })} placeholder="••••••••"/>{errors.password && <small>{errors.password.message}</small>}</label>{error && <p className="inline-error">{error}</p>}<button className="primary-button full" disabled={loading}>{loading && <LoaderCircle className="spin" size={17}/>}{isLogin ? 'Sign in' : 'Create account'}</button></form><p className="auth-switch">{isLogin ? 'New to NeuroFlow?' : 'Already have an account?'} <Link to={isLogin ? '/register' : '/login'}>{isLogin ? 'Create an account' : 'Sign in'}</Link></p></div></div>;
}
