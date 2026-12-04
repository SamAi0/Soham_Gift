import { createContext, useState, useEffect, useRef } from 'react';
import api from '../api';
import { supabase } from '../lib/supabase';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const syncedTokenRef = useRef(null);

    // Fetch user profile on mount to check if already logged in via cookie
    useEffect(() => {
        const checkAuth = async () => {
            try {
                const response = await api.get('auth/profile/');
                setUser(response.data);
            } catch {
                console.log('No active session');
                setUser(null);
            } finally {
                setLoading(false);
            }
        };
        
        checkAuth();
    }, []);

    useEffect(() => {
        if (!supabase) return;
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.access_token) {
                if (syncedTokenRef.current === session.access_token) return;
                syncedTokenRef.current = session.access_token;
                try {
                    const res = await api.post('auth/supabase-login/', { access_token: session.access_token });
                    if (res.data?.access) {
                        localStorage.setItem('access_token', res.data.access);
                    }
                    const profileResponse = await api.get('auth/profile/');
                    setUser(profileResponse.data);
                } catch (err) {
                    console.error('Supabase-Django session sync failed:', err);
                } finally {
                    setLoading(false);
                }
            } else if (event === 'SIGNED_OUT') {
                syncedTokenRef.current = null;
            }
        });
        return () => subscription.unsubscribe();
    }, []);

    const logout = async () => {
        try {
            await api.post('auth/logout/');
        } catch (error) {
            console.error('Logout error', error);
        } finally {
            if (supabase) {
                await supabase.auth.signOut().catch(() => {});
            }
            localStorage.removeItem('access_token');
            syncedTokenRef.current = null;
            setUser(null);
            setLoading(false);
        }
    };

    const login = async (username, password) => {
        try {
            const loginRes = await api.post('auth/login/', { username, password });
            if (loginRes.data?.access) {
                localStorage.setItem('access_token', loginRes.data.access);
            }

            // After successful login, fetch the profile to get user data
            // This also verifies if the session cookie was correctly set and sent
            const profileResponse = await api.get('auth/profile/');
            setUser(profileResponse.data);
            setLoading(false);
            return profileResponse.data;
        } catch (error) {
            console.error('Login or session establishment failed:', error);
            
            // Extract the specific error message from the backend if possible
            let errorMessage = 'The credentials you entered do not match our records.';
            
            if (error.response && error.response.data) {
                if (error.response.data.detail) {
                    errorMessage = error.response.data.detail;
                } else if (error.response.data.message) {
                    errorMessage = error.response.data.message;
                }
            } else if (error.message === 'Network Error') {
                errorMessage = 'Connection lost. Please check if the backend server is running.';
            }

            setUser(null);
            setLoading(false);
            throw new Error(errorMessage, { cause: error });
        }
    };

    const register = async (userData) => {
        await api.post('auth/register/', userData);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, register, loading }}>
            {children}
        </AuthContext.Provider>
    );
};

export { useAuth } from './useAuth';
