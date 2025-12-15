'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';
import { Profile } from '@/lib/supabase/types';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  configError: boolean;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setConfigError(true);
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    }).catch(() => {
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        setUser(session?.user ?? null);
        if (session?.user) {
          await fetchProfile(session.user.id);
        } else {
          setProfile(null);
          setLoading(false);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user) {
          const username = userData.user.user_metadata?.username ||
                          userData.user.email?.split('@')[0] ||
                          'user';

          const { error: profileError } = await supabase
            .from('profiles')
            .insert({
              id: userId,
              username: username,
              full_name: username
            });

          if (profileError && !profileError.message.includes('duplicate')) {
            console.error('Error creating profile:', profileError);
          } else {
            const accountNumber = 'AT' + new Date().toISOString().split('T')[0].replace(/-/g, '') + '-' + Math.random().toString(36).substring(2, 10);

            const { error: accountError } = await supabase
              .from('accounts')
              .insert({
                user_id: userId,
                account_number: accountNumber,
                account_type: 'PAPER',
                balance: 100000.00,
                initial_balance: 100000.00
              });

            if (accountError && !accountError.message.includes('duplicate')) {
              console.error('Error creating account:', accountError);
            }

            const { data: newProfile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userId)
              .maybeSingle();

            setProfile(newProfile);
            return;
          }
        }
      }

      setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, username: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          full_name: username
        }
      }
    });

    if (error) throw error;

    if (data.user) {
      let attempts = 0;
      const maxAttempts = 10;

      while (attempts < maxAttempts) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .maybeSingle();

        if (profileData) {
          setProfile(profileData);
          break;
        }

        if (attempts === 3) {
          try {
            const { data: existingProfile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', data.user.id)
              .maybeSingle();

            if (!existingProfile) {
              const { error: profileError } = await supabase
                .from('profiles')
                .insert({
                  id: data.user.id,
                  username: username,
                  full_name: username
                });

              if (profileError && !profileError.message.includes('duplicate')) {
                console.error('Error creating profile:', profileError);
              }

              const accountNumber = 'AT' + new Date().toISOString().split('T')[0].replace(/-/g, '') + '-' + Math.random().toString(36).substring(2, 10);

              const { error: accountError } = await supabase
                .from('accounts')
                .insert({
                  user_id: data.user.id,
                  account_number: accountNumber,
                  account_type: 'PAPER',
                  balance: 100000.00,
                  initial_balance: 100000.00
                });

              if (accountError && !accountError.message.includes('duplicate')) {
                console.error('Error creating account:', accountError);
              }
            }
          } catch (manualError) {
            console.error('Error manually creating profile/account:', manualError);
          }
        }

        await new Promise(resolve => setTimeout(resolve, 500));
        attempts++;
      }

      if (attempts >= maxAttempts) {
        throw new Error('Account created but profile setup is taking longer than expected. Please try logging in.');
      }
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setProfile(null);
  };

  const value = {
    user,
    profile,
    loading,
    configError,
    signUp,
    signIn,
    signOut
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
